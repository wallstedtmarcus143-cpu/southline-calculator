(function(){
"use strict";
var STATUSES=["Evaluating","Under offer","Acquired","Renovating","For sale","Sold"];
var C={purchase:"#EFEAE2",fees:"#A9BDC8",ren:"#3E6B86",sell:"#5D6E7E",profit:"#E8CF9C",loss:"#F2917A"};
var GROUPS=[
 {g:"acq",t:"Acquisition",c:C.purchase},
 {g:"ren",t:"Renovation",c:C.ren},
 {g:"sale",t:"Sale",c:C.profit}
];
var FIELDS=[
 {g:"acq",k:"purchasePrice",l:"Purchase price",u:"€"},
 {g:"acq",k:"itpPct",l:"Transfer tax (ITP)",s:"Andalucía 7%. Registered property dealers: 2% on homes up to €500k resold within 2 years",u:"%"},
 {g:"acq",k:"legalFees",l:"Lawyer, notary and registry",u:"€"},
 {g:"acq",k:"buyFees",l:"Survey and other buying costs",u:"€"},
 {g:"ren",k:"sizeM2",l:"Built area",s:"Optional. Fill in to estimate the works by m²",u:"m²"},
 {g:"ren",k:"worksM2",l:"Works cost per m²",s:"Incl. VAT. Refresh 800–1,100, full reform 1,300–1,800, luxury 2,000+",u:"€/m²"},
 {g:"ren",k:"renovation",l:"Renovation works",s:"Total works cost, VAT included",u:"€"},
 {g:"ren",k:"professional",l:"Architect, licence and ICIO",u:"€"},
 {g:"ren",k:"holding",l:"Holding costs",u:"€"},
 {g:"sale",k:"salePrice",l:"Expected sale price",u:"€"},
 {g:"sale",k:"sellPct",l:"Selling costs",s:"Agent 5% + VAT, lawyer, certificates, plusvalía: about 6.5%",u:"%"},
 {g:"sale",k:"months",l:"Project length",s:"Purchase to completed sale",u:"mo"}
];
var DEFAULTS={name:"New project",location:"",status:"Evaluating",portfolioId:"",portfolioIds:[],mapLink:"",geo:null,createdBy:"",updatedBy:"",purchasePrice:0,itpPct:7,legalFees:0,buyFees:0,sizeM2:null,worksM2:1500,renovation:0,professional:0,holding:0,salePrice:null,sellPct:null,months:null,notes:"",photos:[],manual:{}};
/* Estimates filled from the purchase price until someone types their own figure. */
/* Marbella / Andalucía cost norms (checked December 2026). Every figure stays editable in the sheet.
   Lawyer: usually 1% of the price + 21% VAT. Notary and registry follow official scales that grow
   slowly with the price (about 0.1–0.2% each at villa prices). Works: architect project and site
   direction 6–10% and technical architect (aparejador, not included at Marcus's request) 3–5% of the builder's base cost (PEM), both
   + VAT; ICIO building tax up to 4% of PEM; licence fee about 0.5%. PEM is the builder's price
   without 21% VAT and the usual 19% overheads and margin. */
var COSTS={vat:21,lawyerPct:1,lawyerMin:1500,notaryBase:600,notaryPct:.05,registryBase:400,registryPct:.05,admin:400,survey:1500,
  archPct:8,techPct:0,icioPct:4,licencePct:.5,pemFactor:1.21*1.19,holdPctYear:.8,sellPct:6.5,worksM2:1500,renPctOfPrice:35};
function r100(n){return Math.round(n/100)*100}
function legalParts(price){
  var v=1+COSTS.vat/100;if(!(price>0))return {lawyer:0,notary:0,registry:0,admin:0,total:0};
  var o={lawyer:Math.max(COSTS.lawyerMin,price*COSTS.lawyerPct/100)*v,notary:(COSTS.notaryBase+price*COSTS.notaryPct/100)*v,registry:(COSTS.registryBase+price*COSTS.registryPct/100)*v,admin:COSTS.admin};
  o.total=o.lawyer+o.notary+o.registry+o.admin;return o;
}
function profRate(){return ((COSTS.archPct+COSTS.techPct)*(1+COSTS.vat/100)+COSTS.icioPct+COSTS.licencePct)/100/COSTS.pemFactor}
function profParts(works){var pem=works/COSTS.pemFactor;return {pem:pem,arch:pem*(COSTS.archPct+COSTS.techPct)/100*(1+COSTS.vat/100),icio:pem*COSTS.icioPct/100,licence:pem*COSTS.licencePct/100}}
function k0(n){return "€"+(n>=1e4?Math.round(n/1e3)+"k":Math.round(n).toLocaleString("en-GB"))}
/* Estimates filled in until someone types their own figure. */
var AUTO={
 legalFees:{val:function(p){return r100(legalParts(num(p.purchasePrice)).total)},short:"lawyer 1% + VAT, notary, registry",
   hint:function(p){var l=legalParts(num(p.purchasePrice));return l.total?"Lawyer "+k0(l.lawyer)+" · notary "+k0(l.notary)+" · registry "+k0(l.registry)+" · admin "+k0(l.admin)+", VAT incl.":"Lawyer 1% + VAT, notary, registry and admin"}},
 buyFees:{val:function(p){return num(p.purchasePrice)>0?COSTS.survey:0},short:"survey and valuation",
   hint:function(){return "Survey, valuation, bank costs. Sellers pay the agent in Spain; add a buying agent (2–3% + VAT) if you use one"}},
 renovation:{val:function(p){var a=num(p.sizeM2);return a>0?r100(a*(num(p.worksM2)||COSTS.worksM2)):r100(num(p.purchasePrice)*COSTS.renPctOfPrice/100)},
   short:function(p){return num(p.sizeM2)>0?"area × cost per m²":"35% of price until you add the area"}},
 professional:{val:function(p){return r100(num(p.renovation)*profRate())},short:"architects, ICIO 4%, licence",
   hint:function(p){var w=num(p.renovation),x=profParts(w);return w?"Architect "+k0(x.arch)+" · ICIO "+k0(x.icio)+" · licence "+k0(x.licence)+", VAT incl. About 9.8% of the works":"Architect, ICIO and licence: about 9.8% of the works"}},
 holding:{val:function(p){var m=num(p.months)||12;return r100(num(p.purchasePrice)*COSTS.holdPctYear/100*m/12)},short:"0.8% of price a year",
   hint:function(p){return "IBI, rubbish tax, insurance, utilities, pool and garden over "+(num(p.months)||12)+" months. Add loan interest if you borrow"}}
};
var AUTO_DEPS=["purchasePrice","renovation","months","sizeM2","worksM2"];
var BLANKABLE={salePrice:1,sellPct:1,months:1,sizeM2:1,worksM2:1};
var NEED={salePrice:1,sellPct:1,months:1};
var EXAMPLE={name:"Villa in Nueva Andalucía",location:"Marbella",status:"Evaluating",example:true,purchasePrice:1000000,itpPct:7,legalFees:0,buyFees:0,sizeM2:300,worksM2:1500,renovation:0,professional:0,holding:0,salePrice:2100000,sellPct:6.5,months:18,notes:"Example project with illustrative numbers. Edit it or delete it.",photos:[],manual:{}};

var db=null, assets=null, downloads=null, projects={}, order=[], sel=null, taxPct=25, loaded=false;
var PEOPLE=["Marcus","Emma","Yannick"], portfolios={}, portOrder=[];
function lsGet(k){try{return localStorage.getItem(k)}catch(_){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(_){}}
var me=null, signedIn=false, B=window.SouthlineBackend;
/* portfolios last seen on this device: shown straight away while the live list loads, and used to
   bring back the name of a portfolio if it ever goes missing from the database */
function cachedPorts(){try{var c=JSON.parse(lsGet("sl.ports")||"{}");return c&&typeof c==="object"?c:{}}catch(_){return {}}}
(function(){var c=cachedPorts();Object.keys(c).forEach(function(id){if(c[id]&&c[id].name&&!c[id].deleted)portfolios[id]=c[id]})})();
var portsAll={}, portsLoaded=false, projLoaded=false, restored={};
var curPort=lsGet("sl.port")||"all", ownerF="all", addingPort=false, renamingPort=false;
var pending={}, timers={}, chains={}, last={};
var reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
var $=function(id){return document.getElementById(id)};
var eur=new Intl.NumberFormat("en-GB",{style:"currency",currency:"EUR",maximumFractionDigits:0});
function money(n){return isFinite(n)?eur.format(Math.round(n)).replace("-€","−€"):"–"}
function compact(n){if(!isFinite(n))return "–";var a=Math.abs(n),s=n<0?"−":"";if(a>=1e6)return s+"€"+(a/1e6).toFixed(a>=1e7?1:2)+"m";if(a>=1e4)return s+"€"+Math.round(a/1e3)+"k";return money(n)}
function pct(n,d){return isFinite(n)?(n*100).toFixed(d==null?1:d).replace("-","−")+"%":"–"}
function num(v){if(v==null)return 0;var t=String(v).trim().toLowerCase().replace(/,/g,""),m=1;if(/m$/.test(t))m=1e6;else if(/k$/.test(t))m=1e3;var n=parseFloat(t.replace(/[^0-9.\-]/g,""));return isFinite(n)?n*m:0}
function isBlank(v){return v==null||String(v).trim()===""}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function photoUrl(id){return B?B.photoUrl(id):""}

/* animated numbers */
function tween(el,key,to,fmt){
  if(!el)return;
  var from=last[key]; last[key]=to;
  if(reduce||from==null||!isFinite(from)||!isFinite(to)||from===to){el.textContent=fmt(to);return}
  var t0=performance.now(),D=650;
  el._tok=(el._tok||0)+1;var tok=el._tok;
  (function step(t){
    if(el._tok!==tok)return;
    var k=Math.min(1,(t-t0)/D),e=1-Math.pow(1-k,4);
    el.textContent=fmt(from+(to-from)*e);
    if(k<1)requestAnimationFrame(step);
  })(t0);
}

function calc(p){
  var price=num(p.purchasePrice), itp=price*num(p.itpPct)/100;
  var fees=itp+num(p.legalFees)+num(p.buyFees);
  var acq=price+fees;
  var ren=num(p.renovation)+num(p.professional)+num(p.holding);
  var invest=acq+ren;
  var sale=num(p.salePrice), sellCosts=sale*num(p.sellPct)/100, net=sale-sellCosts;
  var profit=net-invest;
  var roi=invest>0?profit/invest:NaN;
  var m=num(p.months);
  var ann=(m>0&&invest>0&&1+roi>0)?Math.pow(1+roi,12/m)-1:NaN;
  var tax=Math.max(0,profit)*taxPct/100, after=profit-tax;
  var roiA=invest>0?after/invest:NaN;
  var annA=(m>0&&invest>0&&1+roiA>0)?Math.pow(1+roiA,12/m)-1:NaN;
  return {price:price,itp:itp,fees:fees,acq:acq,ren:ren,invest:invest,sale:sale,sellCosts:sellCosts,net:net,profit:profit,roi:roi,ann:ann,margin:sale>0?profit/sale:NaN,tax:tax,after:after,roiA:roiA,annA:annA};
}

/* ---------- list + summary ---------- */
function sortOrder(){order=Object.keys(projects).sort(function(a,b){return (projects[b].createdAt||0)-(projects[a].createdAt||0)})}
/* a project can sit in several portfolios; portfolioId keeps the first one for older copies of the app */
function pids(p){var a=Array.isArray(p&&p.portfolioIds)&&p.portfolioIds.length?p.portfolioIds.slice():(p&&p.portfolioId?[p.portfolioId]:[]);return a.filter(function(x,i){return x&&a.indexOf(x)===i})}
function setPids(p,a){p.portfolioIds=a.slice();p.portfolioId=a[0]||""}
function inPort(p,pid){return pids(p).indexOf(pid)>=0}
function portNames(p){return pids(p).filter(function(x){return portfolios[x]}).map(function(x){return portfolios[x].name})}
function visible(){return order.filter(function(id){var p=projects[id];return (curPort==="all"||inPort(p,curPort))&&(ownerF==="all"||p.createdBy===ownerF)})}
function renderList(){
  var box=$("list"), vis=visible();
  if(!vis.length){
    box.innerHTML='<p class="empty glass">'+(!loaded?'Loading projects…':order.length?'No projects match this view. Use <b>New project</b> to add one here.':'No projects yet. Use <b>New project</b> to add your first deal.')+'</p>';
  } else {
    box.innerHTML=vis.map(function(id){
      var p=projects[id], r=calc(p), cov=(p.photos&&p.photos[0]);
      var w=r.sale>0&&isFinite(r.roi)?Math.min(100,Math.abs(r.roi)/.5*100):0;
      var st=p.example?"Example":(p.status||"Evaluating");
      return '<button class="pcard glass" type="button" data-id="'+esc(id)+'" aria-current="'+(id===sel)+'">'+
        (cov?'<img class="thumb" alt="" src="'+esc(photoUrl(cov))+'">':'<span class="thumb" aria-hidden="true"></span>')+
        '<span style="min-width:0;display:block"><span class="nm">'+esc(p.name||"Untitled")+'</span>'+
        '<span class="row2"><span class="chip'+(p.example?' ex':'')+'" data-s="'+esc(st)+'">'+esc(st)+'</span>'+
        '<span class="roi '+(r.sale>0?(r.profit>=0?'pos':'neg'):'')+'">'+(r.sale>0?esc(compact(r.profit))+' · '+esc(pct(r.roi)):'<span style="color:var(--fg-3)">Add sale price</span>')+'</span></span>'+
        '<span class="row2" style="margin-top:.2rem;justify-content:flex-start;gap:.4rem;font-size:.76rem;color:var(--fg-3)">'+(p.createdBy?'<span class="mini-av" title="Added by '+esc(p.createdBy)+'">'+esc(p.createdBy[0])+'</span>':'')+(portNames(p).length?'<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(portNames(p).join(" · "))+'</span>':'')+'</span>'+
        '<span class="pbar" aria-hidden="true"><i class="'+(r.profit<0?'neg':'')+'" style="width:'+w.toFixed(1)+'%"></i></span></span></button>';
    }).join("");
  }
  var inv=0,pr=0,invS=0;
  vis.forEach(function(id){var r=calc(projects[id]);if(r.invest>0){inv+=r.invest;if(r.sale>0){pr+=r.profit;invS+=r.invest}}});
  $("sScope").textContent=curPort!=="all"&&portfolios[curPort]?"Projects in "+portfolios[curPort].name:"Projects";
  tween($("sCount"),"sCount",vis.length,function(v){return String(Math.round(v))});
  renderPorts();
  tween($("sInv"),"sInv",inv,money);
  tween($("sProfit"),"sProfit",pr,money);
  var proi=invS>0?pr/invS:NaN;
  tween($("sRoi"),"sRoi",proi,function(v){return pct(v)});
  $("sRoiBar").style.width=(isFinite(proi)?Math.min(100,Math.max(0,proi)/.5*100):0)+"%";
  try{dispatchEvent(new Event("southline:data"))}catch(_){}
}
$("list").addEventListener("click",function(e){
  var b=e.target.closest(".pcard"); if(!b)return;
  select(b.getAttribute("data-id"));
  if(innerWidth<960)$("sheet").scrollIntoView({behavior:reduce?"auto":"smooth",block:"start"});
});

/* ---------- auto estimates ---------- */
function isManual(p,k){return !!(p.manual&&p.manual[k])}
function autoVal(p,k){return AUTO[k].val(p)}
function applyAuto(p){var ch=[];["legalFees","buyFees","renovation","professional","holding"].forEach(function(k){if(!isManual(p,k)){var v=autoVal(p,k);if(v!==p[k]){p[k]=v;ch.push(k)}}});return ch}
function legacyManual(p){if(p.manual)return;p.manual={};Object.keys(AUTO).forEach(function(k){if(p.example||num(p[k])!==0)p.manual[k]=true})}

/* ---------- sheet ---------- */
function select(id){if(id!==sel){Object.keys(last).forEach(function(k){if(k.indexOf("r:")===0)delete last[k]})}sel=id;renderList();renderSheet()}
function fmtIn(v,u){if(isBlank(v))return "";var n=num(v);if(u==="€"&&n===0)return "";return u==="€"||u==="€/m²"?n.toLocaleString("en-GB"):String(n)}
var RESET='<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2.5 6a3.5 3.5 0 1 0 1-2.5M2.5 1.5v2h2"/></svg>';
function autoShort(p,k){var s=AUTO[k].short;return typeof s==="function"?s(p):s}
function hintFor(f,p){var a=AUTO[f.k];return a&&a.hint?a.hint(p):(f.s||"")}
function badgeHtml(p,k){
  if(!AUTO[k])return "";
  var est=money(autoVal(p,k));
  return isManual(p,k)?'<button type="button" class="badge" data-reset="'+k+'" title="Estimate: '+esc(est)+' ('+esc(autoShort(p,k))+')">'+RESET+'Use estimate '+esc(est)+'</button>'
                      :'<span class="badge" title="'+esc(autoShort(p,k))+'">Estimate</span>';
}
function rowHtml(f,p){
  var need=NEED[f.k]&&isBlank(p[f.k]), hint=hintFor(f,p);
  var ph=f.k==="salePrice"?"Add sale price":f.k==="sellPct"?"e.g. 6.5":f.k==="months"?"e.g. 18":f.k==="sizeM2"?"e.g. 300":"0";
  return '<div class="row"><div class="lab"><label for="f-'+f.k+'">'+esc(f.l)+'<small id="sm-'+f.k+'"'+(hint?'':' hidden')+'>'+esc(hint)+'</small></label><span id="bd-'+f.k+'">'+badgeHtml(p,f.k)+'</span></div>'+
    '<div class="fld'+(AUTO[f.k]&&!isManual(p,f.k)?' auto':'')+(need?' need':'')+'" id="fl-'+f.k+'">'+(f.u==="€"?'<span>€</span>':'')+'<input id="f-'+f.k+'" data-k="'+f.k+'" inputmode="decimal" autocomplete="off" placeholder="'+ph+'" value="'+esc(fmtIn(p[f.k],f.u))+'">'+(f.u!=="€"?'<span>'+esc(f.u)+'</span>':'')+'</div></div>';
}
function refreshAutoUi(p,keys){
  keys.forEach(function(k){
    var inp=$("f-"+k),fl=$("fl-"+k),bd=$("bd-"+k);
    if(inp&&document.activeElement!==inp){var f=FIELDS.find(function(x){return x.k===k});inp.value=fmtIn(p[k],f.u)}
    if(fl){fl.classList.toggle("auto",!!AUTO[k]&&!isManual(p,k));fl.classList.toggle("need",!!NEED[k]&&isBlank(p[k]))}
    if(bd)bd.innerHTML=badgeHtml(p,k);
    var sm=$("sm-"+k);if(sm&&AUTO[k]&&AUTO[k].hint){sm.textContent=AUTO[k].hint(p);sm.hidden=false}
  });
}
function ringSvg(id,vid){
  return '<div class="gwrap"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="trk" cx="60" cy="60" r="50"/><circle class="arc" id="'+id+'" cx="60" cy="60" r="50" stroke-dasharray="314.16" stroke-dashoffset="314.16"/></svg><div class="ctr"><div class="rv" id="'+vid+'"></div></div></div>';
}
function renderSheet(){
  var s=$("sheet"), p=projects[sel];
  if(!p){
    s.innerHTML='<div class="blank glass fade"><h2>Add your first project</h2><p>Enter the purchase price, taxes and fees, renovation costs and expected sale price. Profit, ROI and yield update as you type.</p><button class="btn btn-gold" type="button" id="blankNew"><span class="plus" aria-hidden="true"><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 1.5v9M1.5 6h9"/></svg></span>New project</button></div>';
    $("blankNew").onclick=createProject; return;
  }
  var groups=GROUPS.map(function(G){
    return '<div class="grp"><div class="grp-h"><h3><span class="dot" style="background:'+G.c+'"></span>'+G.t+'</h3><span class="n" id="t-'+G.g+'"></span></div>'+
      FIELDS.filter(function(f){return f.g===G.g}).map(function(f){return rowHtml(f,p)}).join("")+
      (G.g==="acq"?'<div class="derived"><span>Transfer tax amount</span><span id="d-itp"></span></div>':'')+
      (G.g==="sale"?'<div class="derived"><span>Net proceeds after selling costs</span><span id="d-net"></span></div>':'')+
    '</div>';
  }).join("");
  s.innerHTML=
   '<section class="hero fade" id="hero">'+
     '<div class="in">'+
       '<span class="lbl" style="color:var(--gold-hi)">'+(p.example?'Example project · illustrative numbers':'Project')+'</span>'+
       '<input class="title-in" id="f-name" data-k="name" aria-label="Project name" value="'+esc(p.name)+'">'+
       '<div class="top"><div style="display:grid;gap:.7rem;min-width:0">'+
       '<div class="meta"><input class="pill-in" id="f-location" data-k="location" placeholder="Area, e.g. Las Lomas" aria-label="Location" value="'+esc(p.location)+'">'+
       '<input class="pill-in pin-in" id="f-mapLink" data-k="mapLink" placeholder="Paste the Google Maps pin link or coordinates" aria-label="Google Maps pin" value="'+esc(p.mapLink)+'"></div>'+
       '<div class="meta"><select class="pill-in" id="f-status" data-k="status" aria-label="Status">'+STATUSES.map(function(x){return '<option'+(x===p.status?' selected':'')+'>'+x+'</option>'}).join("")+'</select>'+
       '<span class="pwrap"><button type="button" class="pill-in pbtn" id="portBtn" aria-haspopup="true" aria-expanded="false">'+portLabel(p)+'</button></span>'+
       '<span class="save" id="saveState" role="status"></span></div>'+
       (p.createdBy?'<span class="tip">Added by '+esc(p.createdBy)+(p.updatedBy&&p.updatedBy!==p.createdBy?' · last edited by '+esc(p.updatedBy):'')+'</span>':'')+
       '</div><div id="mapwin"></div></div>'+
       '<div class="strip" id="photos"></div>'+
     '</div>'+
   '</section>'+
   '<div class="cols">'+
     '<div class="console glass fade">'+groups+
       '<div class="grp"><div class="grp-h"><h3><span class="dot" style="background:var(--fg-3)"></span>Notes</h3></div><textarea id="f-notes" data-k="notes" aria-label="Notes" placeholder="Comparables, assumptions, next steps">'+esc(p.notes)+'</textarea></div>'+
     '</div>'+
     '<div class="res fade">'+
       '<div class="big"><span class="lbl" style="color:var(--mist)">Profit before tax</span><div class="val" id="r-profit">€0</div><p class="hint" id="r-hint" hidden>Enter the expected sale price, selling costs and project length to see profit, ROI and yield.</p>'+
         '<div class="sub"><span>Invested <b id="r-inv"></b></span><span>Margin on sale <b id="r-margin"></b></span></div></div>'+
       '<div class="rings">'+
         '<div class="ring glass">'+ringSvg("g-roi","r-roi")+'<div><span class="lbl">ROI before tax</span><p>Profit ÷ total invested</p></div></div>'+
         '<div class="ring glass">'+ringSvg("g-ann","r-ann")+'<div><span class="lbl">Annual yield before tax</span><p id="r-annp"></p></div></div>'+
       '</div>'+
       '<div class="card glass"><div class="card-h"><h3>Where the sale price goes</h3><span class="lbl" id="r-sale"></span></div>'+
         '<div class="flow" id="flow" role="img" aria-label="Breakdown of the sale price"><i id="b-purchase" style="background:'+C.purchase+'"></i><i id="b-fees" style="background:'+C.fees+'"></i><i id="b-ren" style="background:'+C.ren+'"></i><i id="b-sell" style="background:'+C.sell+'"></i><i id="b-profit"></i></div>'+
         '<div class="legend">'+
           '<div><span class="dot" style="background:'+C.purchase+'"></span>Purchase<b id="l-purchase"></b></div>'+
           '<div><span class="dot" style="background:'+C.fees+'"></span>Taxes and fees<b id="l-fees"></b></div>'+
           '<div><span class="dot" style="background:'+C.ren+'"></span>Renovation and holding<b id="l-ren"></b></div>'+
           '<div><span class="dot" style="background:'+C.sell+'"></span>Selling costs<b id="l-sell"></b></div>'+
           '<div><span class="dot" id="l-pdot"></span><span id="l-plbl">Profit</span><b id="l-profit"></b></div>'+
         '</div></div>'+
       '<div class="card glass"><div class="card-h"><h3>After tax, an example</h3><span class="assume">Assumption · edit</span></div>'+
         '<div class="tax"><label for="taxRange">Spanish corporate tax (Impuesto sobre Sociedades)</label>'+
           '<input type="range" id="taxRange" min="0" max="40" step="0.5" value="'+esc(taxPct)+'" aria-label="Corporate tax rate">'+
           '<div class="fld"><input id="taxIn" inputmode="decimal" value="'+esc(taxPct)+'" aria-label="Corporate tax rate, percent"><span>%</span></div></div>'+
         '<div class="cmp">'+
           '<div class="r"><span>Before tax</span><span class="t"><i id="c-before" style="background:linear-gradient(90deg,var(--gold-deep),var(--gold-hi))"></i></span><b id="c-bv"></b></div>'+
           '<div class="r"><span>Tax</span><span class="t"><i id="c-tax" style="background:var(--sea)"></i></span><b id="c-tv"></b></div>'+
           '<div class="r"><span>After tax</span><span class="t"><i id="c-after" style="background:linear-gradient(90deg,#9fdcbc,var(--good))"></i></span><b id="c-av"></b></div>'+
         '</div>'+
         '<div class="minis"><div class="mini"><span class="lbl">Profit after tax</span><b id="a-profit"></b></div><div class="mini"><span class="lbl">ROI after tax</span><b id="a-roi"></b></div><div class="mini"><span class="lbl">Yield after tax</span><b id="a-ann"></b></div></div>'+
         '<p class="note">Illustrative only. Assumes the project sits in a Spanish company, all costs above are deductible and profit is taxed in the year of sale at the general 25% rate. Reduced rates can apply to new or small companies. Losses, depreciation, VAT, plusvalía and dividends to shareholders are not modelled. Confirm with your tax adviser.</p>'+
       '</div>'+
     '</div>'+
   '</div>'+
   '<div class="foot"><span class="lbl">All figures in euros · before tax unless labelled</span><div class="pacts"><button class="btn btn-ghost btn-sm" type="button" id="expPdf">'+ICON_DL+'Download PDF</button><button class="btn btn-ghost btn-sm" type="button" id="expCsv">'+ICON_DL+'Spreadsheet (CSV)</button><button class="btn btn-ghost btn-sm" type="button" id="dupBtn">Duplicate project</button><button class="btn btn-danger btn-sm" type="button" id="delBtn">Delete project</button></div></div>';
  renderPhotos(); renderResults(); renderMap(); var pm=$("portMenu");if(pm)pm.hidden=true;
  s.onclick=(function(ev){var b=ev.target.closest("[data-reset]");if(!b)return;var p2=projects[sel],k=b.getAttribute("data-reset");if(!p2)return;p2.manual=Object.assign({},p2.manual);delete p2.manual[k];var ch=applyAuto(p2);refreshAutoUi(p2,Object.keys(AUTO));renderResults();renderList();queueSave(sel)});
  s.querySelectorAll("[data-k]").forEach(function(el){
    el.addEventListener("input",onEdit);
    el.addEventListener("change",onEdit);
    if(el.closest(".fld")){
      el.addEventListener("focus",function(){setTimeout(function(){try{el.select()}catch(_){}} ,0)});
      el.addEventListener("blur",function(){var f=FIELDS.find(function(x){return x.k===el.dataset.k});el.value=fmtIn(isBlank(el.value)?"":num(el.value),f.u)});
      el.addEventListener("keydown",function(ev){if(ev.key==="Enter"){ev.preventDefault();var all=[].slice.call(s.querySelectorAll(".fld input[data-k]"));var nx=all[all.indexOf(el)+1];if(nx)nx.focus();else el.blur()}});
    }
  });
  var tr=$("taxRange"),ti=$("taxIn");
  var setTax=function(v,save){if(!isFinite(v)||v<0||v>100)v=25;taxPct=v;tr.value=Math.min(40,v);ti.value=v;renderResults();renderList();if(save)saveTax()};
  tr.addEventListener("input",function(){setTax(num(tr.value),false)});
  tr.addEventListener("change",function(){setTax(num(tr.value),true)});
  ti.addEventListener("change",function(){setTax(num(ti.value),true)});
  $("expPdf").onclick=function(){exportProjectPdf(sel)};
  $("expCsv").onclick=function(){exportCsv([sel],(projects[sel].name||"project"))};
  $("dupBtn").onclick=function(){duplicateProject(sel)};
  $("portBtn").onclick=function(e){e.stopPropagation();togglePortMenu()};
  var del=$("delBtn");
  del.onclick=function(){
    if(!del.classList.contains("armed")){del.classList.add("armed");del.textContent="Click again to delete";setTimeout(function(){if(del.isConnected){del.classList.remove("armed");del.textContent="Delete project"}},4000);return}
    deleteProject(sel);
  };
}
function liveFormat(el){
  var v=el.value;if(/[km]\s*$/i.test(v))return;
  var pos=el.selectionStart==null?v.length:el.selectionStart;
  var digitsBefore=v.slice(0,pos).replace(/[^0-9.]/g,"").length;
  var raw=v.replace(/[^0-9.]/g,"");if(raw===""){return}
  var parts=raw.split(".");var out=Number(parts[0]||0).toLocaleString("en-GB")+(parts.length>1?"."+parts[1].slice(0,2):"");
  if(out===v)return;el.value=out;
  var c=0,i=0;while(i<out.length&&c<digitsBefore){if(/[0-9.]/.test(out[i]))c++;i++}
  try{el.setSelectionRange(i,i)}catch(_){}
}
function onEdit(e){
  var el=e.target,k=el.dataset.k,p=projects[sel];if(!p)return;
  var f=FIELDS.find(function(x){return x.k===k});
  if(f){
    if(f.u==="€"&&e.type==="input")liveFormat(el);
    var blank=isBlank(el.value);
    var v=blank&&BLANKABLE[k]?null:num(el.value);
    if(v===p[k]&&e.type==="change")return;
    p[k]=v;
    if(AUTO[k]){p.manual=Object.assign({},p.manual);p.manual[k]=true;refreshAutoUi(p,[k])}
    if(BLANKABLE[k])refreshAutoUi(p,[k]);
    if(AUTO_DEPS.indexOf(k)>=0){applyAuto(p);refreshAutoUi(p,Object.keys(AUTO))}
  } else {p[k]=el.value;if(k==="mapLink"||k==="location")renderMap()}
  renderResults(); renderList(); queueSave(sel);
}
function setRing(id,v,max){
  var el=$(id);if(!el)return;var C2=314.16;
  var f=isFinite(v)?Math.min(1,Math.abs(v)/max):0;
  el.style.strokeDashoffset=String(C2*(1-f));
  el.classList.toggle("neg",isFinite(v)&&v<0);
}
function renderResults(){
  var p=projects[sel];if(!p||!$("r-profit"))return; var r=calc(p);
  $("t-acq").textContent=money(r.acq); $("t-ren").textContent=money(r.ren); $("t-sale").textContent=r.sale>0?money(r.sale):"–";
  $("d-itp").textContent=money(r.itp); $("d-net").textContent=money(r.net);
  var hasSale=r.sale>0, hasMonths=num(p.months)>0;
  if(!hasSale){r.profit=NaN;r.roi=NaN;r.ann=NaN;r.margin=NaN;r.tax=NaN;r.after=NaN;r.roiA=NaN;r.annA=NaN}
  if(!hasMonths){r.ann=NaN;r.annA=NaN}
  var pv=$("r-profit");
  if(hasSale){pv.classList.remove("wait");tween(pv,"r:profit",r.profit,money);$("r-hint").hidden=true}
  else{delete last["r:profit"];pv.textContent="Waiting for sale price";pv.classList.add("wait");$("r-hint").hidden=false}
  pv.classList.toggle("neg",hasSale&&r.profit<0);
  tween($("r-inv"),"r:inv",r.invest,money);
  $("r-margin").textContent=pct(r.margin);
  tween($("r-roi"),"r:roi",r.roi,function(v){return pct(v)});
  tween($("r-ann"),"r:ann",r.ann,function(v){return pct(v)});
  $("r-roi").className="rv"+(r.roi<0?" neg":"");$("r-ann").className="rv"+(r.ann<0?" neg":"");
  $("r-annp").textContent=hasMonths?"ROI spread over "+num(p.months)+" months":"Add the project length";
  setRing("g-roi",r.roi,.5); setRing("g-ann",r.ann,.4);
  /* flow */
  var total=Math.max(r.sale,r.invest+r.sellCosts,1);
  var parts={purchase:r.price,fees:r.fees,ren:r.ren,sell:r.sellCosts,profit:hasSale?Math.abs(r.profit):0};
  Object.keys(parts).forEach(function(k){var el=$("b-"+k);if(el)el.style.flexBasis=(parts[k]/total*100).toFixed(2)+"%"});
  var loss=hasSale&&r.profit<0;
  $("b-profit").style.background=loss?"repeating-linear-gradient(135deg,#F2917A 0 6px,rgba(242,145,122,.45) 6px 12px)":"linear-gradient(90deg,#E8CF9C,#C6A26B)";
  $("b-profit").style.boxShadow=loss?"none":"0 0 16px rgba(232,207,156,.6)";
  $("l-pdot").style.background=loss?C.loss:C.profit;
  $("l-plbl").textContent=loss?"Loss (costs above sale)":"Profit";
  $("l-purchase").textContent=compact(r.price);$("l-fees").textContent=compact(r.fees);$("l-ren").textContent=compact(r.ren);$("l-sell").textContent=compact(r.sellCosts);$("l-profit").textContent=hasSale?compact(r.profit):"–";
  $("r-sale").textContent=hasSale?"Sale "+compact(r.sale):"Costs so far";
  /* tax */
  var tr=$("taxRange");if(tr)tr.style.setProperty("--p",(Math.min(40,taxPct)/40*100)+"%");
  var pf=hasSale?r.profit:0,tx=hasSale?r.tax:0,af=hasSale?r.after:0,mx=Math.max(Math.abs(pf),1);
  $("c-before").style.width=(Math.max(0,pf)/mx*100)+"%";
  $("c-tax").style.width=(tx/mx*100)+"%";
  $("c-after").style.width=(Math.max(0,af)/mx*100)+"%";
  $("c-bv").textContent=compact(r.profit);$("c-tv").textContent=compact(r.tax);$("c-av").textContent=compact(r.after);
  tween($("a-profit"),"r:aprofit",r.after,money);
  tween($("a-roi"),"r:aroi",r.roiA,function(v){return pct(v)});
  tween($("a-ann"),"r:aann",r.annA,function(v){return pct(v)});
}

/* ---------- photos ---------- */
/* ---------- map pin ---------- */
function parseCoords(t){
  t=String(t||"");var m;
  var pats=[/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,/[?&](?:q|query|ll|destination|center)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i,/^\s*(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)\s*$/];
  for(var i=0;i<pats.length;i++){m=t.match(pats[i]);if(m){var la=+m[1],lo=+m[2];if(Math.abs(la)<=90&&Math.abs(lo)<=180)return {lat:la,lng:lo}}}
  return null;
}
function mapLinkFor(p,c){var l=String(p.mapLink||"").trim();if(/^https:\/\//i.test(l))return l;if(c)return "https://www.google.com/maps?q="+c.lat+","+c.lng;return ""}
function placeFromLink(raw){var m=String(raw).match(/\/maps\/(?:place|search)\/([^\/@?]+)/);if(!m)return "";try{return decodeURIComponent(m[1].replace(/\+/g," "))}catch(_){return m[1].replace(/\+/g," ")}}
function isShort(u){return /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/kgs)\//i.test(String(u||"").trim())}
var resolving={}, mapSrcShown="", mapT=null, mapType=lsGet("sl.maptype")==="k"?"k":"m";
function mapTarget(p){
  var raw=String(p.mapLink||"").trim(), c=parseCoords(raw), g=p.geo&&p.geo.key===raw?p.geo:null;
  if(!c&&g&&isFinite(g.lat)&&isFinite(g.lng)&&!(g.lat===0&&g.lng===0))c={lat:+g.lat,lng:+g.lng};
  var place=(g&&g.place)||placeFromLink(raw);
  var q=c?c.lat+","+c.lng:[place,String(p.location||"").trim()].filter(Boolean).join(", ");
  return {raw:raw,c:c,q:q,href:/^https:\/\//i.test(raw)?raw:(q?"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(q):"")};
}
function resolveLink(id,raw){
  if(resolving[raw])return;resolving[raw]=1;
  fetch((B.native&&B.webUrl?B.webUrl:"")+"/api/resolve?u="+encodeURIComponent(raw)).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){
    var url=String(j&&j.url||""),c=parseCoords(url),place=placeFromLink(url),p=projects[id];
    if(!p||String(p.mapLink||"").trim()!==raw)return;
    if(!c&&!place)throw 0;
    p.geo={key:raw,lat:c?c.lat:null,lng:c?c.lng:null,place:place||"",label:place||""};
    queueSave(id,true);if(sel===id)renderMap(true);
  }).catch(function(){resolving[raw]="fail"});
}
function renderMap(force){
  var box=$("mapwin"),p=projects[sel];if(!box||!p)return;
  var t=mapTarget(p);
  if(t.raw&&!t.c&&isShort(t.raw)&&!(p.geo&&p.geo.key===t.raw))resolveLink(sel,t.raw);
  if(!t.q){mapSrcShown="";clearTimeout(mapT);
    box.innerHTML=t.raw?'<div class="mapwin nocoord"><span>'+(isShort(t.raw)&&!resolving[t.raw]||resolving[t.raw]===1?'Finding the pin on the map…':'This link doesn\'t show a location. Add the area in Location, or paste coordinates.')+'</span>'+(/^https:\/\//i.test(t.raw)?'<a href="'+esc(t.raw)+'" target="_blank" rel="noopener">Open in Google Maps ↗</a>':'')+'</div>':"";return}
  var src="https://maps.google.com/maps?q="+encodeURIComponent(t.q)+"&z="+(t.c?16:13)+"&t="+mapType+"&hl=en&output=embed";
  var hasFrame=!!box.querySelector("iframe");
  if(src===mapSrcShown&&hasFrame)return;
  clearTimeout(mapT);
  var draw=function(){
    if(!$("mapwin"))return;mapSrcShown=src;
    $("mapwin").innerHTML='<div class="mapwin"><iframe title="Map of the project location" src="'+esc(src)+'" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>'+
      '<div class="mf"><span>'+(t.c?t.c.lat.toFixed(5)+', '+t.c.lng.toFixed(5):'Approx. · '+esc(t.q))+'</span><span class="mfa"><button type="button" class="mtog" data-maptype>'+(mapType==="k"?"Map":"Satellite")+'</button><a href="'+esc(t.href)+'" target="_blank" rel="noopener">Open ↗</a></span></div></div>';
  };
  if(hasFrame&&!force)mapT=setTimeout(draw,800);else draw();
}
document.addEventListener("click",function(e){if(!e.target.closest("[data-maptype]"))return;mapType=mapType==="k"?"m":"k";lsSet("sl.maptype",mapType);renderMap(true)});

function renderPhotos(){
  var p=projects[sel], box=$("photos"), hero=$("hero"); if(!box||!p)return;
  var ph=p.photos||[];
  var old=hero.querySelector(":scope>img");if(old)old.remove();
  if(ph[0]){var im=document.createElement("img");im.alt="";im.src=photoUrl(ph[0]);hero.insertBefore(im,hero.firstChild);hero.classList.remove("nophoto")}else hero.classList.add("nophoto");
  box.innerHTML=ph.map(function(id,i){
    return '<div class="shot'+(i===0?' cov':'')+'"><img alt="Project photo '+(i+1)+'" src="'+esc(photoUrl(id))+'">'+
      '<div class="acts">'+(i>0?'<button type="button" data-cover="'+i+'">Cover</button>':'')+(assets?'<button type="button" data-rm="'+i+'" aria-label="Remove photo '+(i+1)+'">Remove</button>':'')+'</div></div>';
  }).join("")+
  (assets?'<label class="add" for="up"><span><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" style="display:block;margin:0 auto .3rem"><rect x="3" y="5" width="18" height="14" rx="4"/><circle cx="9" cy="10" r="1.6"/><path d="M21 15l-5-4-7 6"/></svg>Add photos</span><input type="file" id="up" accept="image/*" multiple></label>'
         :'<div class="add off">Photo uploads need saving access</div>');
  box.onclick=function(e){
    var c=e.target.closest("[data-cover]"),r=e.target.closest("[data-rm]");
    if(c){var a=ph.slice();var x=a.splice(+c.dataset.cover,1)[0];a.unshift(x);p.photos=a;renderPhotos();renderList();queueSave(sel,true)}
    if(r){var a2=ph.slice();var gone=a2.splice(+r.dataset.rm,1)[0];p.photos=a2;renderPhotos();renderList();queueSave(sel,true)}
  };
  var up=$("up"); if(up)up.onchange=function(){uploadFiles(Array.prototype.slice.call(up.files||[]))};
}
function shrink(file){
  return new Promise(function(res){
    if(!/^image\/(jpeg|png|webp)/.test(file.type)){res(file);return}
    var url=URL.createObjectURL(file),img=new Image();
    img.onload=function(){
      var M=1800,w=img.naturalWidth,h=img.naturalHeight,s=Math.min(1,M/Math.max(w,h));
      if(s===1&&file.size<1.5e6){URL.revokeObjectURL(url);res(file);return}
      var c=document.createElement("canvas");c.width=Math.round(w*s);c.height=Math.round(h*s);
      c.getContext("2d").drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
      c.toBlob(function(b){res(b||file)},"image/jpeg",.84);
    };
    img.onerror=function(){URL.revokeObjectURL(url);res(file)};
    img.src=url;
  });
}
function uploadFiles(files){
  if(!files.length||!assets)return;
  var id=sel;
  var go=function(i){
    if(i>=files.length){setState("Photos added","ok");return}
    setState("Uploading photo "+(i+1)+" of "+files.length+"…","busy");
    shrink(files[i]).then(function(b){return assets.upload(b)}).then(function(r){
      var p=projects[id];if(!p)return;p.photos=(p.photos||[]).concat([r.id]);
      if(sel===id)renderPhotos();renderList();queueSave(id,true);go(i+1);
    }).catch(function(err){setState("Could not upload "+(files[i].name||"photo")+": "+((err&&err.message)||"try a smaller image"));go(i+1)});
  };
  go(0);
}

/* ---------- persistence ---------- */
function body(p){var o={};Object.keys(DEFAULTS).forEach(function(k){o[k]=p[k]==null?DEFAULTS[k]:p[k]});o.example=!!p.example;o.createdBy=p.createdBy||me||"";o.updatedBy=me||p.updatedBy||"";o.manual=Object.assign({},p.manual||{});o.createdAt=p.createdAt||Date.now();o.updatedAt=Date.now();return o}
function setState(t,s){var el=$("saveState");if(el){el.textContent=t;el.setAttribute("data-s",s||"")}}
function queueSave(id,now){
  if(!db){setState("Not saved in this view");return}
  pending[id]=true;setState("Saving…","busy");
  clearTimeout(timers[id]);
  waiting[id]=true;timers[id]=setTimeout(function(){waiting[id]=false;flush(id)},now?50:700);
}
var base={}, sent={}, inflight={}, waiting={};
function flush(id){
  var p=projects[id];if(!p)return;
  var data=body(p);p.updatedAt=data.updatedAt;p.createdAt=data.createdAt;
  (sent[id]=sent[id]||[]).push(data.updatedAt);if(sent[id].length>20)sent[id].shift();
  inflight[id]=(inflight[id]||0)+1;
  var done=function(){inflight[id]--;if(!inflight[id]&&!waiting[id])pending[id]=false};
  chains[id]=(chains[id]||Promise.resolve()).then(function(){if(!projects[id])return;return db.collection("projects").doc(id).set(data)})
   .then(function(){base[id]=JSON.parse(JSON.stringify(data));done();if(sel===id&&!pending[id])showSync()},function(e){done();throw e})
   .catch(function(){if(sel===id)showSync()});
}
/* one honest save status for the whole app: saved, saving, or waiting (kept on this device until it uploads) */
function showSync(){
  var st=B&&B.sync?B.sync():{waiting:0},bar=$("syncbar");
  var anyPending=Object.keys(pending).some(function(k){return pending[k]});
  if(st.signedOut){setState("Kept on this device. Sign in to save","");}
  else if(st.waiting&&st.error){setState("Kept on this device. Upload will retry","");}
  else if(st.waiting||anyPending){setState("Saving…","busy")}
  else if(projects[sel]&&db)setState("Saved","ok");
  if(!bar)return;
  var show=!!(st.signedOut||(st.waiting&&st.error));
  if(show){
    var n=st.waiting, what=n===1?"1 change":n+" changes";
    bar.innerHTML='<span><b>'+(st.signedOut?"Not saved yet: your sign-in has run out.":"Not saved yet: the database can't be reached.")+'</b> '+esc(what)+' kept safely on this device'+(st.signedOut?'. Sign in again and '+(n===1?'it':'they')+' will save.':' and will upload automatically.')+(st.error&&!st.signedOut?' <small>('+esc(st.error)+')</small>':'')+'</span>'+
      '<button type="button" class="btn btn-gold btn-sm" id="syncGo">'+(st.signedOut?"Sign in":"Try now")+'</button>';
    $("syncGo").onclick=function(){if(st.signedOut){gate("login","Sign in again to save your changes. Nothing you entered has been lost.")}else{B.saveNow()}};
  }
  bar.classList.toggle("on",show);
}
addEventListener("southline:sync",function(){showSync()});
addEventListener("southline:signedout",function(){if(booted&&!recovering)gate("login","Your sign-in ran out. Sign in again and your changes will save. Nothing you entered has been lost.")});
/* save typing straight away when the app goes to the background or is closed */
function flushAll(){Object.keys(timers).forEach(function(id){if(waiting[id]){clearTimeout(timers[id]);waiting[id]=false;flush(id)}})}
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")flushAll()});
addEventListener("pagehide",flushAll);
function saveTax(){if(db)db.doc("settings/assumptions").set({corpTaxPct:taxPct}).catch(function(){})}
function createProject(){
  var p=Object.assign({},DEFAULTS,{sellPct:COSTS.sellPct,photos:[],manual:{},createdAt:Date.now(),createdBy:me||"",portfolioId:curPort!=="all"&&portfolios[curPort]?curPort:"",portfolioIds:curPort!=="all"&&portfolios[curPort]?[curPort]:[]});
  if(ownerF!=="all"&&ownerF!==me){ownerF="all";$("ownerF").value="all"}
  var id=db?db.collection("projects").doc().id:("local-"+Date.now());
  projects[id]=p;sortOrder();select(id);queueSave(id,true);
  setTimeout(function(){var t=$("f-name");if(t){t.focus();t.select()}},30);
}
function deleteProject(id){
  var p=projects[id];delete projects[id];sortOrder();sel=order[0]||null;renderList();renderSheet();
  if(db){clearTimeout(timers[id]);waiting[id]=false;pending[id]=false;
    /* a copy goes to the trash first (photos are kept), so a deleted project can always be brought back */
    var copy=Object.assign({},p||{},{deletedAt:Date.now(),deletedBy:me||"",fromId:id});
    chains[id]=(chains[id]||Promise.resolve()).catch(function(){}).then(function(){return db.collection("trash").doc("project-"+id).set(copy)}).then(function(){return db.collection("projects").doc(id).delete()}).catch(function(){toast("Could not delete the project. Try again.")});}
}
$("newBtn").onclick=createProject;

/* ---------- profiles ---------- */
function renderWho(){
  $("who").innerHTML=me?'<span class="lbl">You</span><button type="button" class="av" id="meBtn" title="Signed in as '+esc(me)+'. Tap to sign out" aria-label="Signed in as '+esc(me)+'. Tap to sign out">'+esc(me[0])+'</button>':'';
  $("welcome").hidden=!!me||!signedIn;
  $("welcomeOpts").innerHTML=PEOPLE.map(function(n){return '<button type="button" class="btn btn-ghost btn-sm" data-who="'+n+'">'+n+'</button>'}).join("");
}
document.addEventListener("click",function(e){
  var b=e.target.closest("[data-who]");
  if(b){var n=b.getAttribute("data-who");me=n;renderWho();B.setName(n).then(function(){toast("Hi "+n+". New projects will show your name.")}).catch(function(){toast("Could not save your name. Try again.")});return}
  var m=e.target.closest("#meBtn");if(!m)return;
  if(!m.classList.contains("armed")){m.classList.add("armed");toast("Signed in as "+me+". Tap your initial again to sign out.");setTimeout(function(){if(m.isConnected)m.classList.remove("armed")},3500);return}
  B.signOut();
});
$("ownerF").onchange=function(){ownerF=$("ownerF").value;renderList();var v=visible();if(v.length&&v.indexOf(sel)<0)select(v[0])};

/* ---------- portfolios ---------- */
function sortPorts(){portOrder=Object.keys(portfolios).sort(function(a,b){return (portfolios[a].createdAt||0)-(portfolios[b].createdAt||0)})}
function portOptions(cur){return '<option value="">No portfolio</option>'+portOrder.map(function(id){return '<option value="'+esc(id)+'"'+(id===cur?' selected':'')+'>'+esc(portfolios[id].name)+'</option>'}).join("")}
function countIn(pid){return order.filter(function(id){return pid==="all"||inPort(projects[id],pid)}).length}
var FOLDER='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h2.6l1.4 1.6h5A1.5 1.5 0 0 1 14 6.1v5.4a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 11.5z"/></svg>';
function portLabel(p){var n=portNames(p);return FOLDER+'<span>'+(n.length?esc(n.length>2?n.slice(0,2).join(", ")+" +"+(n.length-2):n.join(", ")):"Add to a portfolio")+'</span>'}
/* ---------- choosing portfolios for a project ---------- */
function renderPortMenu(){
  var m=$("portMenu"),p=projects[sel];if(!m||!p)return;var mine=pids(p);
  m.innerHTML='<p class="pm-h">Show this project in</p>'+
    (portOrder.length?portOrder.map(function(id){var on=mine.indexOf(id)>=0;return '<div class="pm-row"><button type="button" class="pm-tog" data-ptog="'+esc(id)+'" role="menuitemcheckbox" aria-checked="'+on+'"><span class="pm-box" aria-hidden="true"></span>'+esc(portfolios[id].name)+'</button>'+
      (mine.length&&!(mine.length===1&&on)?'<button type="button" class="pm-move" data-pmove="'+esc(id)+'" title="Only in '+esc(portfolios[id].name)+'">Move here</button>':'')+'</div>'}).join(""):'<p class="pm-empty">No portfolios yet.</p>')+
    '<div class="pm-new"><input id="pmNew" placeholder="New portfolio" aria-label="New portfolio name" autocomplete="off"><button type="button" class="pm-add" id="pmAdd">Add</button></div>'+
    '<p class="pm-f">All projects always shows everything.</p>';
}
function portMenuEl(){var m=$("portMenu");if(!m){m=document.createElement("div");m.className="pmenu";m.id="portMenu";m.setAttribute("role","menu");m.hidden=true;document.body.appendChild(m)}return m}
function togglePortMenu(force){
  var m=portMenuEl(),b=$("portBtn");if(!b){m.hidden=true;return}var open=force!=null?force:m.hidden;
  if(open){renderPortMenu();var r=b.getBoundingClientRect(),w=Math.min(320,innerWidth-32);m.style.left=Math.max(16,Math.min(r.left,innerWidth-w-16))+"px";m.style.top=(r.bottom+8)+"px";m.style.width=w+"px";m.style.maxHeight=Math.max(220,innerHeight-r.bottom-24)+"px";m.hidden=false;b.setAttribute("aria-expanded","true");var f=m.querySelector("button");if(f)f.focus()}else{m.hidden=true;b.setAttribute("aria-expanded","false")}
}
function applyPorts(id,a){var p=projects[id];if(!p)return;setPids(p,a);var b=$("portBtn");if(b)b.innerHTML=portLabel(p);renderPortMenu();renderList();queueSave(id,true)}
document.addEventListener("click",function(e){
  var m=$("portMenu");if(!m||m.hidden)return;
  if(!e.target.closest("#portMenu,.pwrap")){togglePortMenu(false);return}
  var p=projects[sel];if(!p)return;var mine=pids(p),t;
  if((t=e.target.closest("[data-ptog]"))){var id=t.getAttribute("data-ptog"),i=mine.indexOf(id);if(i>=0)mine.splice(i,1);else mine.push(id);applyPorts(sel,mine);toast(i>=0?"Taken out of "+portfolios[id].name:"Added to "+portfolios[id].name);return}
  if((t=e.target.closest("[data-pmove]"))){var to=t.getAttribute("data-pmove");applyPorts(sel,[to]);toast("Moved to "+portfolios[to].name);return}
  if(e.target.closest("#pmAdd")){addFromMenu()}
});
addEventListener("scroll",function(){var m=$("portMenu");if(m&&!m.hidden&&!m.contains(document.activeElement))togglePortMenu(false)},{passive:true});
document.addEventListener("keydown",function(e){var m=$("portMenu");if(!m||m.hidden)return;if(e.key==="Escape"){togglePortMenu(false);$("portBtn").focus()}if(e.key==="Enter"&&e.target.id==="pmNew"){e.preventDefault();addFromMenu()}});
function addFromMenu(){var i=$("pmNew"),v=i&&i.value.trim();if(!v)return;var keep=curPort;var id=createPortfolio(v,true);curPort=keep;lsSet("sl.port",keep);var mine=pids(projects[sel]);mine.push(id);applyPorts(sel,mine);renderPorts();toast("Added to "+v)}
function duplicateProject(id){
  var src=projects[id];if(!src)return;
  var p=JSON.parse(JSON.stringify(body(src)));
  p.name=(src.name||"Untitled")+" (copy)";p.example=false;p.createdAt=Date.now();p.createdBy=me||src.createdBy||"";
  if(curPort!=="all"&&portfolios[curPort]&&pids(p).indexOf(curPort)<0)setPids(p,pids(p).concat([curPort]));
  var nid=db?db.collection("projects").doc().id:("local-"+Date.now());
  projects[nid]=p;sortOrder();select(nid);queueSave(nid,true);
  toast("Copy made. Change its portfolios with the folder button.");
  setTimeout(function(){var t=$("f-name");if(t){t.focus();t.select()}},30);
}
var ICON_DL='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M3 13h10"/></svg>';
function renderPorts(){
  if(curPort!=="all"&&!portfolios[curPort]&&loaded)curPort="all";
  var h='<button type="button" class="ptab" data-port="all" aria-pressed="'+(curPort==="all")+'">All projects <span class="ct">'+countIn("all")+'</span></button>'+
    portOrder.map(function(id){return renamingPort&&id===curPort?'<input class="ptab-in" id="portName" value="'+esc(portfolios[id].name)+'" aria-label="Portfolio name">':'<button type="button" class="ptab" data-port="'+esc(id)+'" aria-pressed="'+(id===curPort)+'">'+esc(portfolios[id].name)+' <span class="ct">'+countIn(id)+'</span></button>'}).join("")+
    (addingPort?'<input class="ptab-in" id="portName" placeholder="Portfolio name" aria-label="New portfolio name">':'<button type="button" class="ptab addp" id="addPort">+ New portfolio</button>');
  var box=$("ports"),focused=document.activeElement&&document.activeElement.id==="portName";
  if(focused)return;
  box.innerHTML=h;
  var pi=$("portName");
  if(pi){pi.focus();pi.select();
    var done=function(save){var v=pi.value.trim();var wasAdd=addingPort;addingPort=false;renamingPort=false;if(save&&v){if(wasAdd)createPortfolio(v);else renamePortfolio(curPort,v)}renderPorts();renderList()};
    pi.addEventListener("keydown",function(e){if(e.key==="Enter")done(true);if(e.key==="Escape")done(false)});
    pi.addEventListener("blur",function(){done(true)});
  }
  var pa=$("pacts");
  var isP=curPort!=="all"&&portfolios[curPort];
  pa.innerHTML='<button class="btn btn-ghost btn-sm" type="button" id="pPdf">'+ICON_DL+(isP?'Portfolio PDF':'All projects PDF')+'</button><button class="btn btn-ghost btn-sm" type="button" id="pCsv">'+ICON_DL+'CSV</button>'+
    (isP?'<button class="btn btn-ghost btn-sm" type="button" id="pRen">Rename</button><button class="btn btn-danger btn-sm" type="button" id="pDel">Delete portfolio</button>':'');
  $("pPdf").onclick=function(){exportPortfolioPdf()};
  $("pCsv").onclick=function(){exportCsv(visible(),isP?portfolios[curPort].name:"all-projects")};
  if(isP){
    $("pRen").onclick=function(){renamingPort=true;renderPorts()};
    var d=$("pDel");d.onclick=function(){if(!d.classList.contains("armed")){d.classList.add("armed");d.textContent="Click again: projects stay, unassigned";setTimeout(function(){if(d.isConnected){d.classList.remove("armed");d.textContent="Delete portfolio"}},4000);return}deletePortfolio(curPort)};
  }
}
$("ports").addEventListener("click",function(e){
  if(e.target.closest("#addPort")){addingPort=true;renderPorts();return}
  var b=e.target.closest("[data-port]");if(!b)return;
  curPort=b.getAttribute("data-port");lsSet("sl.port",curPort);renderList();
  var v=visible();if(v.indexOf(sel)<0){sel=v[0]||null;renderList();renderSheet()}
});
function createPortfolio(name,quiet){
  var id=db?db.collection("portfolios").doc().id:("lp-"+Date.now());
  portfolios[id]={name:name,createdAt:Date.now(),createdBy:me||""};sortPorts();curPort=id;lsSet("sl.port",id);
  if(db)db.collection("portfolios").doc(id).set(portfolios[id]).catch(function(){showSync()});
  if(!quiet)toast("Portfolio created. Add projects to it with the folder button on each project.");
  refreshPortSelect();return id;
}
function renamePortfolio(id,name){if(!portfolios[id])return;portfolios[id]=Object.assign({},portfolios[id],{name:name});if(db)db.collection("portfolios").doc(id).set(portfolios[id]).catch(function(){});refreshPortSelect()}
function deletePortfolio(id){
  order.forEach(function(pid){var p=projects[pid];if(inPort(p,id)){setPids(p,pids(p).filter(function(x){return x!==id}));queueSave(pid,true)}});
  var gone=Object.assign({},portfolios[id],{deleted:true,deletedAt:Date.now(),deletedBy:me||""});
  delete portfolios[id];portsAll[id]=gone;sortPorts();curPort="all";lsSet("sl.port","all");
  /* kept in the database marked as deleted, so it can always be brought back */
  if(db)db.collection("portfolios").doc(id).set(gone).catch(function(){});
  renderList();renderSheet();toast("Portfolio deleted. Its projects are still in All projects.");
}
/* If a project still points to a portfolio that is missing from the database (and was never deleted
   in the app), put the portfolio back, with its last known name, so no folder is ever lost. */
var restoreT;
function restoreMissingPorts(){
  if(!db||!portsLoaded||!projLoaded)return;
  clearTimeout(restoreT);
  restoreT=setTimeout(function(){
    if(!portsLoaded||!projLoaded)return;
    var cache=cachedPorts(),n=0,missing=[];
    order.forEach(function(pid){pids(projects[pid]).forEach(function(x){if(x&&!portsAll[x]&&!restored[x]&&missing.indexOf(x)<0)missing.push(x)})});
    missing.forEach(function(id){
      restored[id]=true;n++;
      var c=cache[id]||{};
      var doc={name:c.name||("Restored portfolio"+(missing.length>1?" "+n:"")),createdAt:c.createdAt||Date.now(),createdBy:c.createdBy||"",restoredAt:Date.now()};
      portfolios[id]=doc;portsAll[id]=doc;
      db.collection("portfolios").doc(id).set(doc).catch(function(){restored[id]=false});
    });
    if(missing.length){sortPorts();renderList();refreshPortSelect();toast(missing.length===1?"A missing portfolio was brought back":"Brought back "+missing.length+" missing portfolios")}
  },3000);
}
function refreshPortSelect(){var b=$("portBtn");if(b&&projects[sel])b.innerHTML=portLabel(projects[sel]);var m=$("portMenu");if(m&&!m.hidden)renderPortMenu()}

/* ---------- toast ---------- */
var toastT;function toast(m){var t=$("toast");t.textContent=m;t.classList.add("on");clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove("on")},3200)}

/* ---------- exports ---------- */
function safeName(s){return String(s||"export").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\w\- ]+/g,"").trim().replace(/\s+/g,"-").slice(0,60)||"export"}
function saveFile(name,data){
  if(!downloads){toast("Saving files needs the app to be signed in.");return Promise.resolve()}
  return downloads.save({filename:name,data:data}).then(function(){toast("Saved "+name)}).catch(function(e){var c=e&&e.code;if(c==="declined")return;toast("Could not save the file ("+(c||"error")+")")});
}
function csvCell(v){v=v==null?"":String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function exportCsv(ids,label){
  if(!ids.length){toast("No projects to export");return}
  var head=["Project","Location","Status","Portfolio","Added by","Purchase price","Transfer tax %","Transfer tax","Lawyer notary registry","Survey and other buying costs","Built area m2","Works cost per m2","Renovation works","Architect licence ICIO","Holding costs","Total invested","Expected sale price","Selling costs %","Selling costs","Profit before tax","ROI before tax %","Project months","Annual yield before tax %","Corporate tax %","Profit after tax","ROI after tax %","Annual yield after tax %"];
  var rows=ids.map(function(id){var p=projects[id],r=calc(p),ok=r.sale>0,f=function(n){return isFinite(n)?(n*100).toFixed(2):""};
    return [p.name,p.location,p.status,portNames(p).join("; "),p.createdBy,r.price,num(p.itpPct),Math.round(r.itp),num(p.legalFees),num(p.buyFees),num(p.sizeM2)||"",num(p.worksM2)||"",num(p.renovation),num(p.professional),num(p.holding),Math.round(r.invest),ok?r.sale:"",isBlank(p.sellPct)?"":num(p.sellPct),ok?Math.round(r.sellCosts):"",ok?Math.round(r.profit):"",ok?f(r.roi):"",isBlank(p.months)?"":num(p.months),ok?f(r.ann):"",taxPct,ok?Math.round(r.after):"",ok?f(r.roiA):"",ok?f(r.annA):""]});
  var csv="\ufeff"+[head].concat(rows).map(function(r){return r.map(csvCell).join(",")}).join("\r\n");
  saveFile("Southline-"+safeName(label)+".csv",new Blob([csv],{type:"text/csv"}));
}
var pdfLib=null;
function loadPdf(){
  if(window.jspdf)return Promise.resolve(window.jspdf.jsPDF);
  if(pdfLib)return pdfLib;
  pdfLib=new Promise(function(res,rej){var sc=document.createElement("script");sc.src="/vendor/jspdf.umd.min.js";sc.onload=function(){res(window.jspdf.jsPDF)};sc.onerror=function(){pdfLib=null;rej(new Error("load"))};document.head.appendChild(sc)});
  return pdfLib;
}
function imgData(id){
  return fetch(photoUrl(id)).then(function(r){if(!r.ok)throw 0;return r.blob()}).then(function(b){return new Promise(function(res){var u=URL.createObjectURL(b),im=new Image();im.onload=function(){var M=1400,s2=Math.min(1,M/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=im.width*s2;c.height=im.height*s2;c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res({d:c.toDataURL("image/jpeg",.85),w:c.width,h:c.height})};im.onerror=function(){res(null)};im.src=u})}).catch(function(){return null});
}
function pm(n){return isFinite(n)?money(n).replace("−","-"):"-"}
function pp(n){return isFinite(n)?(n*100).toFixed(1)+"%":"-"}
function today(){return new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"})}
var NAVY=[3,32,61],DEEP=[2,21,41],GOLD=[198,162,107],INK=[11,27,43],MUTED=[93,104,115],LINE=[216,207,193],SAND=[239,234,226];
function pdfHeader(doc,title,sub){
  var W=doc.internal.pageSize.getWidth();
  doc.setFillColor.apply(doc,DEEP);doc.rect(0,0,W,34,"F");
  doc.setDrawColor.apply(doc,GOLD);doc.setLineWidth(.4);doc.circle(20,17,6,"S");
  doc.setTextColor(241,238,232);doc.setFont("times","normal");doc.setFontSize(17);doc.text("Southline Capital",30,15.5);
  doc.setFont("helvetica","normal");doc.setFontSize(8.5);doc.setTextColor(232,207,156);doc.text(sub.toUpperCase(),30,22,{charSpace:.6});
  doc.setTextColor(169,189,200);doc.text(today(),W-15,22,{align:"right"});
  doc.setTextColor.apply(doc,INK);doc.setFont("times","normal");doc.setFontSize(24);
  var lines=doc.splitTextToSize(title,W-30);doc.text(lines,15,50);
  return 50+lines.length*9;
}
function pdfFooter(doc){
  var W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),n=doc.getNumberOfPages();
  for(var i=1;i<=n;i++){doc.setPage(i);doc.setDrawColor.apply(doc,LINE);doc.line(15,H-16,W-15,H-16);doc.setFont("helvetica","normal");doc.setFontSize(7.5);doc.setTextColor.apply(doc,MUTED);
    doc.text("Illustrative estimates, not a forecast or promise of returns. Tax shown is an example at "+taxPct+"% corporate tax. Prepared"+(me?" by "+me:"")+" with the Southline deal calculator.",15,H-10,{maxWidth:W-45});
    doc.text(i+" / "+n,W-15,H-10,{align:"right"})}
}
function kpiRow(doc,y,items){
  var W=doc.internal.pageSize.getWidth(),gap=4,w=(W-30-gap*(items.length-1))/items.length;
  items.forEach(function(it,i){var x=15+i*(w+gap);
    doc.setFillColor.apply(doc,it.dark?NAVY:SAND);doc.roundedRect(x,y,w,22,3,3,"F");
    doc.setFont("helvetica","normal");doc.setFontSize(6.5);doc.setTextColor.apply(doc,it.dark?[169,189,200]:MUTED);doc.text(it.l.toUpperCase(),x+4,y+7,{charSpace:.1,maxWidth:w-6});
    doc.setFont("helvetica","bold");doc.setFontSize(it.v.length>11?11:13);doc.setTextColor.apply(doc,it.dark?[232,207,156]:INK);doc.text(it.v,x+4,y+16.5)});
  return y+28;
}
function tableRows(doc,y,head,rows,opt){
  opt=opt||{};var W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight();
  doc.setFont("helvetica","bold");doc.setFontSize(10.5);doc.setTextColor.apply(doc,INK);doc.text(head,15,y);y+=3;
  rows.forEach(function(r){
    if(y>H-28){doc.addPage();y=20}
    var tot=r[2]==="t";
    doc.setDrawColor.apply(doc,tot?INK:LINE);doc.setLineWidth(tot?.35:.2);doc.line(15,y,W-15,y);y+=6;
    doc.setFont("helvetica",tot?"bold":"normal");doc.setFontSize(9.5);doc.setTextColor.apply(doc,r[2]==="m"?MUTED:INK);
    doc.text(String(r[0]),15,y);doc.setTextColor.apply(doc,tot?[154,117,56]:(r[2]==="m"?MUTED:INK));doc.text(String(r[1]),W-15,y,{align:"right"});y+=1.5;
  });
  return y+7;
}
function exportProjectPdf(id){
  var p=projects[id];if(!p)return;toast("Preparing PDF…");
  Promise.all([loadPdf(),p.photos&&p.photos[0]?imgData(p.photos[0]):Promise.resolve(null)]).then(function(a){
    var jsPDF=a[0],img=a[1],doc=new jsPDF({unit:"mm",format:"a4"}),W=doc.internal.pageSize.getWidth(),r=calc(p),ok=r.sale>0;
    var y=pdfHeader(doc,p.name||"Project","Deal summary");
    doc.setFont("helvetica","normal");doc.setFontSize(9.5);doc.setTextColor.apply(doc,MUTED);
    var meta=[p.location,p.status,portNames(p).length?"Portfolio: "+portNames(p).join(", "):"",p.createdBy?"Added by "+p.createdBy:""].filter(Boolean).join("  ·  ");
    doc.text(meta,15,y-2);y+=4;
    if(img){var iw=W-30,ih=Math.min(80,iw*img.h/img.w);doc.addImage(img.d,"JPEG",15,y,iw,ih,undefined,"FAST");y+=ih+6}
    y=kpiRow(doc,y,[{l:"Total invested",v:pm(r.invest)},{l:"Expected sale",v:ok?pm(r.sale):"-"},{l:"Profit before tax",v:ok?pm(r.profit):"-",dark:1},{l:"ROI before tax",v:ok?pp(r.roi):"-",dark:1},{l:"Annual yield",v:ok?pp(r.ann):"-",dark:1}]);
    y=tableRows(doc,y+2,"Acquisition",[["Purchase price",pm(r.price)],["Transfer tax (ITP) at "+num(p.itpPct)+"%",pm(r.itp),"m"],["Lawyer, notary and registry",pm(num(p.legalFees)),"m"],["Survey and other buying costs",pm(num(p.buyFees)),"m"],["Total acquisition",pm(r.acq),"t"]]);
    y=tableRows(doc,y,"Renovation",[["Renovation works"+(num(p.sizeM2)>0?" ("+num(p.sizeM2)+" m² at "+pm(num(p.worksM2))+"/m²)":""),pm(num(p.renovation))],["Architect, licence and ICIO",pm(num(p.professional)),"m"],["Holding costs",pm(num(p.holding)),"m"],["Total renovation and holding",pm(r.ren),"t"]]);
    y=tableRows(doc,y,"Sale and return",[["Expected sale price",ok?pm(r.sale):"Not set"],["Selling costs"+(isBlank(p.sellPct)?"":" at "+num(p.sellPct)+"%"),ok?"-"+pm(r.sellCosts):"-","m"],["Total invested",pm(r.invest),"m"],["Profit before tax",ok?pm(r.profit):"-","t"],["ROI before tax",ok?pp(r.roi):"-"],["Project length",isBlank(p.months)?"Not set":num(p.months)+" months","m"],["Annual yield before tax",ok?pp(r.ann):"-"]]);
    y=tableRows(doc,y,"After tax (example)",[["Corporate tax at "+taxPct+"%",ok?"-"+pm(r.tax):"-","m"],["Profit after tax",ok?pm(r.after):"-","t"],["ROI after tax",ok?pp(r.roiA):"-"],["Annual yield after tax",ok?pp(r.annA):"-"]]);
    if(p.notes){if(y>262){doc.addPage();y=20}doc.setFont("helvetica","bold");doc.setFontSize(10.5);doc.setTextColor.apply(doc,INK);doc.text("Notes",15,y);doc.setFont("helvetica","normal");doc.setFontSize(9.5);doc.setTextColor.apply(doc,MUTED);doc.text(doc.splitTextToSize(p.notes,W-30),15,y+6)}
    pdfFooter(doc);
    return saveFile("Southline-"+safeName(p.name)+".pdf",doc.output("blob"));
  }).catch(function(){toast("Could not create the PDF. Check your connection and try again.")});
}
function exportPortfolioPdf(){
  var ids=visible();if(!ids.length){toast("No projects to export");return}
  var isP=curPort!=="all"&&portfolios[curPort],name=isP?portfolios[curPort].name:"All projects";toast("Preparing PDF…");
  loadPdf().then(function(jsPDF){
    var doc=new jsPDF({unit:"mm",format:"a4",orientation:"landscape"}),W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight();
    var y=pdfHeader(doc,name,"Portfolio summary");
    var inv=0,pr=0,invS=0,tx=0;ids.forEach(function(id){var r=calc(projects[id]);inv+=r.invest;if(r.sale>0){pr+=r.profit;invS+=r.invest;tx+=r.tax}});
    y=kpiRow(doc,y,[{l:"Projects",v:String(ids.length)},{l:"Total invested",v:pm(inv)},{l:"Profit before tax",v:pm(pr),dark:1},{l:"Portfolio ROI",v:invS>0?pp(pr/invS):"-",dark:1},{l:"After tax (example)",v:pm(pr-tx),dark:1}]);
    var cols=[["Project",15,"l"],["Status",95,"l"],["Invested",150,"r"],["Sale price",182,"r"],["Profit",212,"r"],["ROI",235,"r"],["Yield / yr",258,"r"],["After tax",W-15,"r"]];
    y+=4;doc.setFont("helvetica","bold");doc.setFontSize(8);doc.setTextColor.apply(doc,MUTED);cols.forEach(function(c){doc.text(c[0].toUpperCase(),c[1],y,{align:c[2]==="r"?"right":"left",charSpace:.3})});y+=2;
    ids.forEach(function(id){var p=projects[id],r=calc(p),ok=r.sale>0;
      if(y>H-26){doc.addPage();y=20}
      doc.setDrawColor.apply(doc,LINE);doc.setLineWidth(.2);doc.line(15,y,W-15,y);y+=6.5;
      doc.setFont("helvetica","normal");doc.setFontSize(9.5);doc.setTextColor.apply(doc,INK);
      var v=[doc.splitTextToSize(p.name||"Untitled",76)[0],p.status||"",pm(r.invest),ok?pm(r.sale):"-",ok?pm(r.profit):"-",ok?pp(r.roi):"-",ok?pp(r.ann):"-",ok?pm(r.after):"-"];
      cols.forEach(function(c,i){doc.text(String(v[i]),c[1],y,{align:c[2]==="r"?"right":"left"})});y+=1.5;
    });
    doc.setDrawColor.apply(doc,INK);doc.setLineWidth(.35);doc.line(15,y,W-15,y);y+=6.5;doc.setFont("helvetica","bold");
    doc.text("Total",15,y);doc.text(pm(inv),150,y,{align:"right"});doc.setTextColor(154,117,56);doc.text(pm(pr),212,y,{align:"right"});doc.text(invS>0?pp(pr/invS):"-",235,y,{align:"right"});doc.text(pm(pr-tx),W-15,y,{align:"right"});
    pdfFooter(doc);
    return saveFile("Southline-"+safeName(name)+".pdf",doc.output("blob"));
  }).catch(function(){toast("Could not create the PDF. Check your connection and try again.")});
}

/* ---------- install as an app ---------- */
var isIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
function standalone(){return matchMedia("(display-mode: standalone)").matches||navigator.standalone===true}
function showInstall(){
  if(standalone()||window.SouthlineBackend.native||$("instBtn"))return;
  if(!window.__bip&&!isIOS)return;
  var b=document.createElement("button");b.type="button";b.id="instBtn";b.className="btn btn-ghost btn-sm";b.innerHTML=ICON_DL+"Install app";
  b.onclick=function(){
    if(window.__bip){var ev=window.__bip;ev.prompt();ev.userChoice.then(function(c){if(c&&c.outcome==="accepted"){window.__bip=null;b.remove();toast("Installing. Southline will appear with your apps.")}}).catch(function(){});return}
    $("iosInstall").hidden=false;
  };
  $("who").parentNode.insertBefore(b,$("newBtn"));
}
addEventListener("southline:bip",showInstall);
addEventListener("appinstalled",function(){var b=$("instBtn");if(b)b.remove()});
document.addEventListener("click",function(e){if(e.target.closest("[data-close-ios]"))$("iosInstall").hidden=true});

/* a tap-to-continue bar, used when the phone needs a fresh tap to open the share sheet */
window.SouthlineApp={
  stats:function(){var inv=0,pr=0,invS=0,n=0;order.forEach(function(id){var r=calc(projects[id]);n++;if(r.invest>0){inv+=r.invest;if(r.sale>0){pr+=r.profit;invS+=r.invest}}});return {count:n,invested:inv,profit:pr,roi:invS>0?pr/invS:NaN,loaded:loaded}},
  recent:function(k){return order.slice().sort(function(a,b){return (projects[b].updatedAt||projects[b].createdAt||0)-(projects[a].updatedAt||projects[a].createdAt||0)}).slice(0,k||3).map(function(id){var p=projects[id],r=calc(p);return {id:id,name:p.name||"Untitled",location:p.location||"",status:p.example?"Example":(p.status||"Evaluating"),photo:p.photos&&p.photos[0]?photoUrl(p.photos[0]):"",profit:r.sale>0?r.profit:NaN,roi:r.sale>0?r.roi:NaN}})},
  open:function(id){if(projects[id]){if(curPort!=="all"&&!inPort(projects[id],curPort)){curPort="all";lsSet("sl.port","all")}if(ownerF!=="all"){ownerF="all";$("ownerF").value="all"}select(id)}},
  createFrom:function(vals){createProject();var p=projects[sel];if(!p)return;Object.keys(vals).forEach(function(k){if(k!=="manual")p[k]=vals[k]});p.manual=Object.assign({},p.manual,vals.manual||{});applyAuto(p);renderList();renderSheet();queueSave(sel,true)},
  taxPct:function(){return taxPct},
  costs:{norms:COSTS,legal:function(price){return legalParts(price).total},profRate:profRate},
  projectList:function(){return order.map(function(id){return {id:id,name:projects[id].name||"Untitled"}}).sort(function(a,b){return a.name.localeCompare(b.name)})},
  toast:function(m){toast(m)},
  money:money,compact:compact,pct:pct,num:num,esc:esc,
  offerTap:function(title,label,fn){
  var bar=$("tapbar");bar.innerHTML='<span>'+esc(title)+'</span><button type="button" class="btn btn-gold btn-sm">'+esc(label)+'</button>';bar.classList.add("on");
  bar.querySelector("button").onclick=function(){bar.classList.remove("on");fn()};
  setTimeout(function(){bar.classList.remove("on")},20000);
}};

function offline(){
  $("offline").hidden=false;loaded=true;
  projects={"local-example":Object.assign({},EXAMPLE,{createdAt:1})};applyAuto(projects["local-example"]);sortOrder();sel="local-example";renderList();renderSheet();
}
/* older versions let a percentage be typed into a € field (e.g. 1.5 for fees): treat those as estimates again */
function fixPctTypos(p){["legalFees","buyFees","renovation","professional","holding"].forEach(function(k){if(p.manual&&p.manual[k]&&num(p[k])>0&&num(p[k])<100){p.manual=Object.assign({},p.manual);delete p.manual[k]}})}
function refreshInputs(){var p=projects[sel];if(!p)return;document.querySelectorAll("#sheet [data-k]").forEach(function(el){if(el===document.activeElement)return;var k=el.dataset.k,f=FIELDS.find(function(x){return x.k===k});var v=f?fmtIn(p[k],f.u):(p[k]==null?"":String(p[k]));if(el.value!==v)el.value=v});refreshAutoUi(p,Object.keys(AUTO))}
function same(a,b){var x=Object.assign({},a),y=Object.assign({},b);delete x.updatedAt;delete y.updatedAt;return JSON.stringify(x)===JSON.stringify(y)}

/* ---------- sign in ---------- */
var recovering=!!B&&(B.linkType==="recovery"||B.linkType==="invite"), inviting=!!B&&B.linkType==="invite";
function gate(mode,msg){
  var g=$("gate");g.hidden=false;g.setAttribute("data-mode",mode);
  var e=$("gErr");e.textContent=msg||"";e.hidden=!msg;
  $("gTitle").textContent=mode==="recover"?(inviting?"Welcome to Southline":"Choose a new password"):mode==="forgot"?"Reset your password":"Sign in";
  $("gSub").textContent=mode==="recover"?(inviting?"Choose a password. You'll use it with your email to sign in on every device.":"Pick a password you'll remember. You'll use it on every device."):mode==="forgot"?"Enter your email and we'll send you a link to set a new password.":"For Marcus, Emma and Yannick only.";
  $("gEmailRow").hidden=mode==="recover";$("gPwRow").hidden=mode==="forgot";
  $("gKeepRow").hidden=mode!=="login";
  $("gPw").setAttribute("autocomplete",mode==="recover"?"new-password":"current-password");
  $("gGo").textContent=mode==="recover"?(inviting?"Save password and open the app":"Save password"):mode==="forgot"?"Send reset link":"Sign in";
  $("gAlt").textContent=mode==="forgot"?"Back to sign in":"Forgot password?";$("gAlt").hidden=mode==="recover";
}
function friendly(e){var m=String(e&&e.message||e||"");
  if(/invalid login/i.test(m))return "That email and password don't match. Try again, or reset your password.";
  if(/rate|too many/i.test(m))return "Too many tries. Wait a minute and try again.";
  if(/fetch|network/i.test(m))return "No connection. Check your internet and try again.";
  if(/password.*(short|least)/i.test(m))return "The password needs at least 8 characters.";
  return m||"Something went wrong. Try again.";}
$("gAlt").onclick=function(){gate($("gate").getAttribute("data-mode")==="forgot"?"login":"forgot")};
$("gForm").addEventListener("submit",function(ev){
  ev.preventDefault();var mode=$("gate").getAttribute("data-mode"),em=$("gEmail").value.trim(),pw=$("gPw").value,btn=$("gGo");
  btn.disabled=true;var done=function(){btn.disabled=false};
  if(mode==="forgot"){B.resetPassword(em).then(function(){done();gate("login","Check your email for the reset link. Open it, set a new password, then sign in here.")}).catch(function(e){done();gate("forgot",friendly(e))});return}
  if(mode==="recover"){if(pw.length<8){done();gate("recover","The password needs at least 8 characters.");return}
    B.newPassword(pw).then(function(){done();recovering=false;inviting=false;history.replaceState(null,"",location.pathname);$("gate").hidden=true;boot()}).catch(function(e){done();gate("recover",friendly(e))});return}
  B.signIn(em,pw,$("gKeep").checked).then(function(){done();$("gPw").value="";$("gate").hidden=true;if(booted){B.resync();toast("Signed in. Saving your changes now.")}else boot()}).catch(function(e){done();gate("login",friendly(e))});
});

var booted=false;
function boot(){
  if(booted)return;booted=true;signedIn=true;
  setTimeout(function(){try{dispatchEvent(new Event("southline:signedin"))}catch(_){}},0);
  me=B.name();if(PEOPLE.indexOf(me)<0)me=null;
  db=B.db;assets=B.assets;downloads=B.downloads;
  renderWho();renderSheet();showSync();if(B.saveNow)B.saveNow();
  var t=setTimeout(function(){if(!loaded){loaded=true;var l=$("list");if(l&&!order.length)l.innerHTML='<p class="empty glass">Projects are taking a while to load. This list fills in as soon as they arrive.</p>'}},10000);
  db.doc("settings/assumptions").get().then(function(s){var d=s.exists&&s.data();if(d&&isFinite(d.corpTaxPct)){taxPct=d.corpTaxPct;var tr=$("taxRange"),ti=$("taxIn");if(tr){tr.value=Math.min(40,taxPct);ti.value=taxPct}renderResults();renderList()}}).catch(function(){});
  db.collection("portfolios").onSnapshot(function(snap){
    var n={},all={};snap.docs.forEach(function(d){var x=Object.assign({},d.data());all[d.id]=x;if(!x.deleted)n[d.id]=x});
    portsAll=all;portfolios=n;portsLoaded=true;
    var keep=cachedPorts();Object.keys(all).forEach(function(id){keep[id]=all[id]});lsSet("sl.ports",JSON.stringify(keep));
    sortPorts();renderList();refreshPortSelect();restoreMissingPorts();
  },function(){});
  db.collection("projects").onSnapshot(function(snap){
    clearTimeout(t);loaded=true;
    var next={},merged=[];
    snap.docs.forEach(function(d){
      var srv=d.data()||{};
      if(pending[d.id]&&projects[d.id]){
        /* someone else saved this project while we have unsaved edits: keep our changed fields, take theirs */
        var b0=base[d.id],mine=(sent[d.id]||[]).indexOf(srv.updatedAt)>=0;
        if(b0&&!mine&&!same(srv,b0)){var loc=projects[d.id];Object.keys(srv).forEach(function(k){if(k!=="updatedAt"&&JSON.stringify(loc[k])===JSON.stringify(b0[k]))loc[k]=JSON.parse(JSON.stringify(srv[k]))});base[d.id]=JSON.parse(JSON.stringify(srv));merged.push(d.id)}
        next[d.id]=projects[d.id];
      }
      else{var np=Object.assign({},DEFAULTS,JSON.parse(JSON.stringify(srv)));if(!srv.manual){np.manual=null;legacyManual(np)}fixPctTypos(np);setPids(np,pids(np));applyAuto(np);base[d.id]=JSON.parse(JSON.stringify(srv));next[d.id]=np}
    });
    Object.keys(projects).forEach(function(id){if(pending[id]&&!next[id])next[id]=projects[id]});
    var selChanged=sel&&!pending[sel]&&projects[sel]&&next[sel]&&!same(next[sel],projects[sel]);
    projects=next;sortOrder();projLoaded=true;restoreMissingPorts();
    if(!sel||!projects[sel]){var v0=visible();sel=v0[0]||order[0]||null;renderList();renderSheet();return}
    renderList();
    merged.forEach(function(id){queueSave(id);if(id===sel){refreshInputs();renderResults();renderPhotos()}});
    if(selChanged){var ae=document.activeElement;if(!ae||!$("sheet").contains(ae)){renderSheet()}else{renderResults();renderPhotos()}}
  },function(err){clearTimeout(t);loaded=true;var l=$("list");if(l)l.innerHTML='<p class="empty glass">Could not load projects ('+esc(err&&err.code||"error")+'). Trying again…</p>'});
}

renderWho();renderList();renderSheet();showInstall();
if(!B||!B.configured){offline();return}
B.onRecovery(function(){recovering=true;gate("recover")});
try{$("gKeep").checked=B.keep();var se=B.savedEmail();if(se)$("gEmail").value=se}catch(_){}
B.session().then(function(u){
  if(recovering){gate("recover");return}
  if(u)boot();else gate("login");
}).catch(function(){gate("login")});
})();
