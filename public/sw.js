/* Keeps the app shell on the device so it opens instantly and survives a weak signal.
   Project data and photos always come live from Supabase. */
var V="southline-v14";
var SHELL=["/","/index.html","/styles.css","/app.js","/tools.js","/calendar.js","/backend.js","/config.js","/vendor/supabase.js","/vendor/jspdf.umd.min.js","/manifest.webmanifest","/icons/icon-192.png","/icons/apple-touch-icon.png"];
self.addEventListener("install",function(e){e.waitUntil(caches.open(V).then(function(c){return c.addAll(SHELL)}).then(function(){return self.skipWaiting()}))});
self.addEventListener("activate",function(e){e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==V}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}))});
self.addEventListener("fetch",function(e){
  var r=e.request,u=new URL(r.url);
  if(r.method!=="GET")return;
  if(u.origin===location.origin){
    if(u.pathname.indexOf("/api/")===0)return;
    /* network first so updates show up straight away, cache when offline */
    e.respondWith(fetch(r).then(function(res){if(res.ok){var cp=res.clone();caches.open(V).then(function(c){c.put(r,cp)})}return res}).catch(function(){return caches.match(r).then(function(m){return m||caches.match("/index.html")})}));
    return;
  }
  if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){
    e.respondWith(caches.match(r).then(function(m){return m||fetch(r).then(function(res){var cp=res.clone();caches.open(V).then(function(c){c.put(r,cp)});return res})}));
  }
});

/* Push reminders from the team calendar: shown even when the app is closed. */
self.addEventListener("push",function(e){
  var d={};try{d=e.data?e.data.json():{}}catch(_){d={title:"Southline",body:e.data&&e.data.text()}}
  e.waitUntil(self.registration.showNotification(d.title||"Southline reminder",{body:d.body||"",tag:d.tag||undefined,icon:"/icons/icon-192.png",badge:"/icons/icon-192.png",data:{url:d.url||"/#cal"},renotify:!!d.tag}));
});
self.addEventListener("notificationclick",function(e){
  e.notification.close();var url=(e.notification.data&&e.notification.data.url)||"/#cal";
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(function(cs){
    for(var i=0;i<cs.length;i++){var c=cs[i];if(new URL(c.url).origin===location.origin){c.postMessage({type:"open",url:url});return c.focus()}}
    return self.clients.openWindow(url);
  }));
});
