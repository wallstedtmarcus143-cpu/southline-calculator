/* Southline backend: a small layer over Supabase that gives app.js the same
   db / assets / downloads interface the calculator used inside Claude.
   Data lives in one table, public.docs (collection, id, data jsonb). */
(function(){
"use strict";
var CFG=window.SOUTHLINE_CONFIG||{};
/* true inside the iPhone / Android app (Capacitor), false in a browser or the installed web app */
var NATIVE=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
var WEB_URL=String(CFG.webUrl||"").replace(/\/+$/,"");
/* read the link type before Supabase tidies the address bar: invite and recovery links lead to "choose a password" */
var linkType=(String(location.hash+location.search).match(/[#&?]type=(invite|recovery|signup|magiclink)/)||[])[1]||"";
var configured=!!(CFG.supabaseUrl&&CFG.supabaseAnonKey&&!/YOUR_/.test(CFG.supabaseUrl+CFG.supabaseAnonKey));
/* "Keep me logged in": on (default) keeps the sign-in on this device until you sign out;
   off keeps it only until the app or browser is closed. */
function ls(){try{return window.localStorage}catch(_){return null}}
function ss(){try{return window.sessionStorage}catch(_){return null}}
function keep(){var l=ls();try{return !l||l.getItem("southline.keep")!=="0"}catch(_){return true}}
var mem={};
var authStore={
  getItem:function(k){try{var a=ls()&&ls().getItem(k);if(a!=null)return a;var b=ss()&&ss().getItem(k);return b!=null?b:(k in mem?mem[k]:null)}catch(_){return k in mem?mem[k]:null}},
  setItem:function(k,v){mem[k]=v;try{if(keep()){ls().setItem(k,v);if(ss())ss().removeItem(k)}else{ss().setItem(k,v);if(ls())ls().removeItem(k)}}catch(_){}},
  removeItem:function(k){delete mem[k];try{if(ls())ls().removeItem(k)}catch(_){}try{if(ss())ss().removeItem(k)}catch(_){}}
};
var sb=configured?window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:"southline.auth",storage:authStore}}):null;
var BUCKET="photos";

/* ---------- photo URLs (private bucket, signed links cached in memory) ---------- */
var signed={}, signedAt={}, SIGN_TTL=60*60*24*7, BLANK="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
function photoUrl(id){return signed[id]||BLANK}
function ensureSigned(ids){
  var now=Date.now(),need=ids.filter(function(id){return id&&(!signed[id]||now-signedAt[id]>SIGN_TTL*1000*0.7)});
  need=need.filter(function(v,i,a){return a.indexOf(v)===i});
  if(!need.length||!sb)return Promise.resolve();
  return sb.storage.from(BUCKET).createSignedUrls(need,SIGN_TTL).then(function(r){
    (r.data||[]).forEach(function(x){if(x&&x.signedUrl&&x.path){signed[x.path]=x.signedUrl;signedAt[x.path]=now}});
  }).catch(function(){});
}
function photoIds(rows){var a=[];rows.forEach(function(r){var p=r.data&&r.data.photos;if(Array.isArray(p))a=a.concat(p)});return a}

/* ---------- doc store with live updates ---------- */
var cache={}, listeners={}, channel=null;
function snapFor(col){
  var m=cache[col]||{};
  return {docs:Object.keys(m).map(function(id){var d=m[id];return {id:id,exists:true,data:function(){return JSON.parse(JSON.stringify(d))}}})};
}
function emit(col){
  var ls=listeners[col]||[];if(!ls.length)return;
  var rows=Object.keys(cache[col]||{}).map(function(id){return {data:cache[col][id]}});
  ensureSigned(photoIds(rows)).then(function(){var s=snapFor(col);ls.forEach(function(l){try{l.cb(s)}catch(e){console.error(e)}})});
}
function fetchCol(col){
  return sb.from("docs").select("id,data").eq("collection",col).then(function(r){
    if(r.error)throw r.error;
    var m={};(r.data||[]).forEach(function(row){m[row.id]=row.data||{}});cache[col]=m;return m;
  });
}
function startChannel(){
  if(channel)return;
  channel=sb.channel("docs-live").on("postgres_changes",{event:"*",schema:"public",table:"docs"},function(ev){
    var row=ev.eventType==="DELETE"?ev.old:ev.new;if(!row||!row.collection)return;
    var col=row.collection;if(!cache[col])return;
    if(ev.eventType==="DELETE")delete cache[col][row.id];else cache[col][row.id]=row.data||{};
    emit(col);
  }).subscribe();
}
/* phones pause the connection when the app is in the background: refresh on return */
function refreshAll(){
  Object.keys(listeners).forEach(function(col){if((listeners[col]||[]).length)fetchCol(col).then(function(){emit(col)}).catch(function(){})});
  if(channel&&channel.state!=="joined"){try{sb.removeChannel(channel)}catch(_){}channel=null;startChannel()}
}
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible"&&sb&&currentUser)refreshAll()});
addEventListener("online",function(){if(sb&&currentUser)refreshAll()});

function newId(){var a=new Uint8Array(10);crypto.getRandomValues(a);return Array.prototype.map.call(a,function(b){return ("0"+b.toString(36)).slice(-2)}).join("").slice(0,20)}
function docRef(col,id){
  return {id:id,
    set:function(data){
      var clean=JSON.parse(JSON.stringify(data));
      if(cache[col])cache[col][id]=clean;
      return sb.from("docs").upsert({collection:col,id:id,data:clean,updated_by:currentUser&&currentUser.id,updated_at:new Date().toISOString()}).then(function(r){if(r.error)throw r.error});
    },
    delete:function(){
      if(cache[col])delete cache[col][id];
      return sb.from("docs").delete().eq("collection",col).eq("id",id).then(function(r){if(r.error)throw r.error});
    },
    get:function(){
      return sb.from("docs").select("data").eq("collection",col).eq("id",id).maybeSingle().then(function(r){
        if(r.error)throw r.error;var d=r.data&&r.data.data;return {exists:!!r.data,data:function(){return d}};
      });
    }
  };
}
var db={
  collection:function(col){
    return {
      doc:function(id){return docRef(col,id||newId())},
      onSnapshot:function(cb,err){
        var l={cb:cb};(listeners[col]=listeners[col]||[]).push(l);
        startChannel();
        fetchCol(col).then(function(){emit(col)}).catch(function(e){if(err)err({code:e&&(e.code||e.message)||"error"})});
        return function(){listeners[col]=(listeners[col]||[]).filter(function(x){return x!==l})};
      }
    };
  },
  doc:function(path){var i=path.lastIndexOf("/");return docRef(path.slice(0,i),path.slice(i+1))}
};

/* ---------- photos ---------- */
var assets={
  upload:function(blob){
    var ext=/png/.test(blob.type)?"png":/webp/.test(blob.type)?"webp":/heic|heif/.test(blob.type)?"heic":"jpg";
    var path=(crypto.randomUUID?crypto.randomUUID():newId()+newId())+"."+ext;
    return sb.storage.from(BUCKET).upload(path,blob,{contentType:blob.type||"image/jpeg",upsert:false,cacheControl:"31536000"}).then(function(r){
      if(r.error)throw r.error;return ensureSigned([path]).then(function(){return {id:path}});
    });
  },
  delete:function(id){return sb.storage.from(BUCKET).remove([id])}
};

/* ---------- saving files (PDF, CSV) ---------- */
var isMobile=/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
function anchorSave(name,blob){
  var u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name;a.rel="noopener";document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(u)},60000);
}
/* in the phone app: write the file to the app's cache, then open the system share sheet
   (Save to Files, Mail, WhatsApp, Drive, ...) */
function blobToBase64(blob){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(String(r.result).split(",")[1]||"")};r.onerror=rej;r.readAsDataURL(blob)})}
function nativeSave(name,blob){
  var P=window.Capacitor.Plugins,FS=P.Filesystem,SH=P.Share;
  var safe=String(name).replace(/[\\/:*?"<>|]+/g,"-");
  return blobToBase64(blob).then(function(b64){return FS.writeFile({path:safe,data:b64,directory:"CACHE"})}).then(function(w){
    return SH.share({title:safe,files:[w.uri],dialogTitle:"Save or share"});
  }).catch(function(e){
    if(/cancel/i.test(String(e&&(e.message||e.errorMessage||e))||"")){var x=new Error("declined");x.code="declined";throw x}
    throw e;
  });
}
var downloads={
  save:function(o){
    var blob=o.data instanceof Blob?o.data:new Blob([o.data]);
    if(NATIVE&&window.Capacitor.Plugins&&window.Capacitor.Plugins.Filesystem)return nativeSave(o.filename,blob);
    var file;try{file=new File([blob],o.filename,{type:blob.type})}catch(_){file=null}
    if(isMobile&&file&&navigator.canShare&&navigator.canShare({files:[file]})){
      return navigator.share({files:[file],title:o.filename}).catch(function(e){
        if(e&&e.name==="AbortError"){var x=new Error("declined");x.code="declined";throw x}
        /* the share sheet needs a fresh tap after a slow PDF build */
        return new Promise(function(res,rej){
          window.SouthlineApp.offerTap("Your file is ready","Save or share",function(){
            navigator.share({files:[file],title:o.filename}).then(res).catch(function(e2){if(e2&&e2.name==="AbortError"){var y=new Error("declined");y.code="declined";rej(y)}else{anchorSave(o.filename,blob);res()}});
          });
        });
      });
    }
    anchorSave(o.filename,blob);return Promise.resolve();
  }
};

/* ---------- sign in ---------- */
var currentUser=null;
function displayName(u){return u&&u.user_metadata&&u.user_metadata.name||""}
window.SouthlineBackend={
  native:NATIVE, webUrl:WEB_URL,
  configured:configured, linkType:linkType, client:sb, db:db, assets:assets, downloads:downloads, photoUrl:photoUrl,
  user:function(){return currentUser},
  name:function(){return displayName(currentUser)},
  setName:function(n){return sb.auth.updateUser({data:{name:n}}).then(function(r){if(r.error)throw r.error;currentUser=r.data.user;return n})},
  keep:keep,
  signIn:function(email,pw,keepIn){
    try{ls().setItem("southline.keep",keepIn===false?"0":"1");if(keepIn!==false)ls().setItem("southline.email",email);else ls().removeItem("southline.email")}catch(_){}
    return sb.auth.signInWithPassword({email:email,password:pw}).then(function(r){
      if(r.error)throw r.error;currentUser=r.data.user;
      if(keepIn!==false){
        try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist()}catch(_){}
        try{if(window.PasswordCredential&&navigator.credentials)navigator.credentials.store(new PasswordCredential({id:email,password:pw})).catch(function(){})}catch(_){}
      }
      return currentUser})},
  savedEmail:function(){try{return ls().getItem("southline.email")||""}catch(_){return ""}},
  signOut:function(){return sb.auth.signOut().then(function(){location.reload()})},
  resetPassword:function(email){return sb.auth.resetPasswordForEmail(email,{redirectTo:(NATIVE&&WEB_URL?WEB_URL:location.origin)+"/"}).then(function(r){if(r.error)throw r.error})},
  newPassword:function(pw){return sb.auth.updateUser({password:pw}).then(function(r){if(r.error)throw r.error;currentUser=r.data.user})},
  session:function(){return sb.auth.getSession().then(function(r){currentUser=r.data.session?r.data.session.user:null;return currentUser})},
  onRecovery:function(cb){sb.auth.onAuthStateChange(function(ev,s){if(ev==="PASSWORD_RECOVERY"){currentUser=s&&s.user;cb()}})}
};
})();
