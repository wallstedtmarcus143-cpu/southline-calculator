/* Start page and the quick calculators (sale, rental, maximum offer).
   The buy-renovate-sell projects stay in app.js; this file switches between views. */
(function(){
"use strict";
var A=window.SouthlineApp, $=function(id){return document.getElementById(id)};
var money=A.money, compact=A.compact, pct=A.pct, num=A.num, esc=A.esc;
function lsGet(k){try{return localStorage.getItem(k)}catch(_){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(_){}}
var reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- icons ---------- */
var I={
 flip:'<path d="M4 20V10l8-6 8 6v10"/><path d="M9 20v-6h6v6"/><path d="M15 4.5h4v4"/><path d="M19 4.5l-4.5 4.5"/>',
 sale:'<path d="M3 12l9-9h7v7l-9 9z"/><circle cx="15.5" cy="7.5" r="1.4"/><path d="M8 13.5l2.5 2.5"/>',
 rent:'<path d="M4 20V9l8-5 8 5v11z"/><path d="M9.5 13.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0"/><path d="M12 16v4"/>',
 offer:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".9" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
 back:'<path d="M15 5l-7 7 7 7"/>',
 arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>'
};
function ic(n){if(n==="cal")return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="4"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.3" fill="currentColor"/></svg>';return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+I[n]+'</svg>'}

var TOOLS=[
 {id:"cal",t:"Team calendar",d:"Viewings, notary dates and site visits for all three of you, with reminders on your phone.",cta:"Open calendar"},
 {id:"flip",t:"Buy, renovate and sell",d:"Full deal sheet for a villa project: costs, profit, ROI, yield, photos and map. Saved and shared.",cta:"Open projects"},
 {id:"offer",t:"Maximum offer",d:"The most you can pay and still hit your target return, from the expected sale price.",cta:"Work out an offer"},
 {id:"sale",t:"Selling a property",d:"What you keep from a sale after agent fees, plusvalía, tax on the gain and the mortgage.",cta:"Calculate a sale"},
 {id:"rent",t:"Buy to rent",d:"Rental yield, yearly cash flow and return on your cash, with or without a mortgage.",cta:"Calculate rental"}
];

/* ---------- views ---------- */
var view="home";
function setView(v,push){
  if(v===view&&push!==false&&document.body.getAttribute("data-view")===v)return;
  view=v;document.body.setAttribute("data-view",v);
  $("crumbT").textContent=v==="flip"?"Buy, renovate and sell":(TOOLS.filter(function(x){return x.id===v})[0]||{}).t||"";
  if(v==="home")renderHome();
  else if(v==="cal"){if(window.SouthlineCal)window.SouthlineCal.render()}
  else if(v!=="flip")renderTool(v);
  if(push!==false){try{history.pushState({v:v},"",v==="home"?location.pathname:"#"+v)}catch(_){}}
  window.scrollTo({top:0,behavior:"auto"});
}
addEventListener("popstate",function(e){setView(e.state&&e.state.v||"home",false)});
document.addEventListener("click",function(e){
  var g=e.target.closest("[data-go]");if(g){e.preventDefault();var v=g.getAttribute("data-go");if(v==="home"&&history.state&&history.state.v&&history.state.v!=="home"){history.back();return}setView(v);return}
  var o=e.target.closest("[data-open]");if(o){A.open(o.getAttribute("data-open"));setView("flip");return}
});
document.addEventListener("click",function(e){if(e.target.closest("[data-who]")&&view==="home")setTimeout(renderHome,50)});
$("newBtn").addEventListener("click",function(){if(view!=="flip")setView("flip")});

/* ---------- start page ---------- */
function greet(){var h=new Date().getHours();return h<5?"Good evening":h<12?"Good morning":h<18?"Good afternoon":"Good evening"}
function renderHome(){
  var box=$("home");if(!box)return;
  var me=(window.SouthlineBackend&&window.SouthlineBackend.name&&window.SouthlineBackend.name())||"";
  var st=A.stats(), rec=A.recent(3);
  var date=new Date().toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"});
  box.innerHTML=
   '<section class="hhero fade"><span class="lbl" style="color:var(--gold-hi)">'+esc(date)+'</span>'+
     '<h1>'+esc(greet())+(me?', '+esc(me):'')+'.</h1><p>What are you working on today?</p></section>'+
   '<section class="tgrid" aria-label="Calculators">'+TOOLS.map(function(t,i){
     return '<button type="button" class="tcard glass fade'+(i<2?' main':'')+'" data-go="'+t.id+'" style="animation-delay:'+(reduce?0:60+i*60)+'ms">'+
       '<span class="ticon">'+ic(t.id)+'</span>'+
       '<span class="tbody"><b>'+esc(t.t)+'</b><span>'+esc(t.d)+'</span></span>'+
       '<span class="tcta">'+esc(t.cta)+ic("arrow")+'</span></button>';
   }).join("")+'</section>'+
   '<section class="hsplit">'+
     comingUp()+
     '<div class="card glass snap fade"><div class="card-h"><h3>Portfolio at a glance</h3><button type="button" class="linkish" data-go="flip">All projects '+ic("arrow")+'</button></div>'+
       '<div class="snapg"><div><span class="lbl">Projects</span><b class="n">'+(st.loaded?st.count:"…")+'</b></div><div><span class="lbl">Invested</span><b class="n">'+esc(compact(st.invested))+'</b></div>'+
       '<div><span class="lbl">Profit before tax</span><b class="n gold">'+esc(compact(st.profit))+'</b></div><div><span class="lbl">Portfolio ROI</span><b class="n gold">'+esc(pct(st.roi))+'</b></div></div></div>'+
     '<div class="card glass fade"><div class="card-h"><h3>Recent projects</h3></div>'+
       (rec.length?'<div class="recent">'+rec.map(function(r){
         return '<button type="button" class="rrow" data-open="'+esc(r.id)+'">'+(r.photo?'<img class="thumb" alt="" src="'+esc(r.photo)+'">':'<span class="thumb" aria-hidden="true"></span>')+
           '<span class="rmid"><b>'+esc(r.name)+'</b><span>'+esc([r.location,r.status].filter(Boolean).join(" · "))+'</span></span>'+
           '<span class="rval '+(isFinite(r.profit)?(r.profit>=0?'pos':'neg'):'')+'">'+(isFinite(r.profit)?esc(compact(r.profit))+'<small>'+esc(pct(r.roi))+'</small>':'<small>No sale price yet</small>')+'</span></button>';
       }).join("")+'</div>':'<p class="tip">'+(st.loaded?'No projects yet. Open <b>Buy, renovate and sell</b> to add your first deal.':'Loading projects…')+'</p>')+
     '</div></section>';
}
function comingUp(){
  var C=window.SouthlineCal;if(!C)return "";var up=C.upcoming(4);
  return '<div class="card glass fade cup"><div class="card-h"><h3>Coming up</h3><button type="button" class="linkish" data-go="cal">Calendar '+ic("arrow")+'</button></div>'+
    (up.length?'<div class="evlist">'+up.map(function(e){return '<button type="button" class="evrow" data-ev-home="'+esc(e.id)+'" style="--c:'+e.color+'"><span class="evt"><b>'+esc(e.day)+'</b><span>'+esc(e.time)+'</span></span><span class="evm"><b>'+esc(e.title)+'</b><span>'+esc([e.type,e.project].filter(Boolean).join(" · "))+'</span></span><span class="evw">'+e.who.map(function(p){return '<span class="mini-av" role="img" title="'+esc(p)+'" aria-label="'+esc(p)+'">'+esc(p[0])+'</span>'}).join("")+'</span></button>'}).join("")+'</div>'
      :'<p class="tip">'+(C.loaded()?'Nothing planned yet. Add viewings, notary dates and site visits in the <b>Team calendar</b>.':'Loading the calendar…')+'</p>')+'</div>';
}
document.addEventListener("click",function(e){var b=e.target.closest("[data-ev-home]");if(!b)return;setView("cal");window.SouthlineCal.open(b.getAttribute("data-ev-home"))});
window.SouthlineViews={go:function(v){setView(v)}};
var homeT=null;
addEventListener("southline:data",function(){if(view!=="home")return;clearTimeout(homeT);homeT=setTimeout(renderHome,120)});

/* ---------- quick calculators ---------- */
/* each field: k key, l label, s hint, u unit (€ % mo yr), d default */
var CALC={
 sale:{
  intro:"Work out what you keep when you sell. Fill in what you know; blanks count as zero.",
  groups:[
   {t:"The sale",c:"#E8CF9C",f:[{k:"sale",l:"Sale price",u:"€",d:2000000},{k:"sellPct",l:"Agent and sale fees",s:"Agent 5% + 21% VAT is 6.05%; with lawyer and certificates about 6.5%",u:"%",d:6.5}]},
   {t:"What it cost you",c:"#EFEAE2",f:[{k:"buy",l:"Original purchase price",u:"€",d:1200000},{k:"buyCosts",l:"Buying costs paid",s:"Transfer tax 7%, lawyer, notary, registry (about 8.5% of the price)",u:"€",d:102000},{k:"works",l:"Renovation and improvements",s:"Invoiced works add to your cost",u:"€",d:350000}]},
   {t:"Taxes and debt",c:"#3E6B86",f:[{k:"plusvalia",l:"Plusvalía municipal",s:"Town hall tax on land value, ask the ayuntamiento",u:"€",d:8000},{k:"taxPct",l:"Tax on the gain",s:"Company 25%. Residents 19–28%. Non-residents 19%.",u:"%",d:25},{k:"mortgage",l:"Mortgage left to repay",u:"€",d:0}]}
  ],
  calc:function(v){
   var fees=v.sale*v.sellPct/100, cost=v.buy+v.buyCosts+v.works;
   var gain=v.sale-fees-cost-v.plusvalia, tax=Math.max(0,gain)*v.taxPct/100;
   var cash=v.sale-fees-v.plusvalia-tax-v.mortgage;
   return {hero:{l:"Cash in hand after the sale",v:cash,sub:[["Gain before tax",money(gain)],["Return on cost",pct(cost>0?gain/cost:NaN)]]},
     flow:{total:v.sale,parts:[["Mortgage repaid",v.mortgage,"#5D6E7E"],["Agent and fees",fees,"#A9BDC8"],["Plusvalía",v.plusvalia,"#3E6B86"],["Tax on gain",tax,"#C6A26B"],["Cash in hand",Math.max(0,cash),"#E8CF9C"]]},
     lines:[["Sale price",money(v.sale)],["Agent and sale fees",money(-fees),"m"],["Plusvalía municipal",money(-v.plusvalia),"m"],["Total cost of the property",money(cost),"m"],["Gain before tax",money(gain),"t"],["Tax on the gain at "+v.taxPct+"%",money(-tax),"m"],["Mortgage repaid",money(-v.mortgage),"m"],["Cash in hand",money(cash),"t"]],
     note:"Estimate only. The taxable gain can be adjusted for inflation coefficients, and non-resident sellers have 3% of the price withheld by the buyer towards the tax, which is reclaimed or offset later. Confirm with your gestor or tax adviser."};
  }},
 rent:{
  intro:"See what a property earns as a rental. Use a lower occupancy for holiday lets.",
  groups:[
   {t:"Buying",c:"#EFEAE2",f:[{k:"price",l:"Purchase price",u:"€",d:900000},{k:"itpPct",l:"Transfer tax (ITP)",s:"Andalucía general rate 7%",u:"%",d:7},{k:"costPct",l:"Lawyer, notary, registry and survey",s:"About 1.7% of the price, VAT included",u:"%",d:1.7},{k:"works",l:"Renovation and furnishing",u:"€",d:60000}]},
   {t:"Rental income",c:"#E8CF9C",f:[{k:"rent",l:"Rent per month",s:"Average across the year",u:"€",d:6500},{k:"occ",l:"Occupancy",s:"Long let about 95%, holiday let 55–70%",u:"%",d:90}]},
   {t:"Running costs per year",c:"#3E6B86",f:[{k:"community",l:"Community fees",u:"€",d:3600},{k:"ibi",l:"IBI and rubbish tax",u:"€",d:2500},{k:"insurance",l:"Insurance",u:"€",d:1200},{k:"mgmtPct",l:"Management",s:"% of rent collected, holiday lets 15–25%",u:"%",d:10},{k:"maintPct",l:"Maintenance and repairs",s:"% of rent collected",u:"%",d:5},{k:"taxPct",l:"Tax on rental profit",s:"Optional. Non-residents in the EU 19%.",u:"%",d:0}]},
   {t:"Mortgage (optional)",c:"#5D6E7E",f:[{k:"ltv",l:"Loan",s:"% of the purchase price",u:"%",d:0},{k:"rate",l:"Interest rate",u:"%",d:3.5},{k:"years",l:"Term",u:"yr",d:25}]}
  ],
  calc:function(v){
   var buyCosts=v.price*(v.itpPct+v.costPct)/100, total=v.price+buyCosts+v.works;
   var loan=v.price*v.ltv/100, cashIn=total-loan;
   var gross=v.rent*12, collected=gross*v.occ/100;
   var running=v.community+v.ibi+v.insurance+collected*(v.mgmtPct+v.maintPct)/100;
   var noi=collected-running;
   var r=v.rate/100/12,n=v.years*12, pay=loan>0&&n>0?(r>0?loan*r/(1-Math.pow(1+r,-n)):loan/n):0, debt=pay*12;
   var interest=loan*v.rate/100;
   var tax=Math.max(0,noi-interest)*v.taxPct/100;
   var cf=noi-debt-tax;
   return {hero:{l:"Cash flow per year",v:cf,sub:[["Per month",money(cf/12)],["Cash you put in",money(cashIn)]]},
     rings:[["Gross yield",v.price>0?gross/v.price:NaN,.12,"Year's rent ÷ price"],["Net yield",total>0?noi/total:NaN,.08,"After running costs ÷ all-in cost"],["Cash-on-cash",cashIn>0?cf/cashIn:NaN,.12,"Cash flow ÷ your cash"]],
     lines:[["All-in cost (price, taxes, fees, works)",money(total)],["Loan",money(loan),"m"],["Your cash in",money(cashIn),"t"],["Rent collected per year",money(collected)],["Running costs",money(-running),"m"],["Net operating income",money(noi),"t"],["Mortgage payments ("+money(pay)+" a month)",money(-debt),"m"],["Tax on rental profit",money(-tax),"m"],["Cash flow per year",money(cf),"t"],["Years to earn back your cash",cf>0?(cashIn/cf).toFixed(1)+" years":"–"]],
     note:"Estimate only. Holiday lets in Andalucía need a VUT registration. Mortgage payments assume a fixed rate over the full term. Tax treatment differs for residents, non-residents and companies; confirm with your adviser."};
  }},
 offer:{
  intro:"Start from what the villa will sell for and the return you want. This gives the highest price you can pay.",
  groups:[
   {t:"After renovation",c:"#E8CF9C",f:[{k:"sale",l:"Expected sale price",u:"€",d:2200000},{k:"sellPct",l:"Selling costs",s:"Agent 5% + VAT, lawyer, plusvalía: about 6.5%",u:"%",d:6.5},{k:"works",l:"Renovation works",s:"Total works cost",u:"€",d:450000}]},
   {t:"Your target",c:"#C6A26B",f:[{k:"roi",l:"Target ROI before tax",s:"Profit ÷ total invested",u:"%",d:25},{k:"months",l:"Project length",s:"Purchase to completed sale",u:"mo",d:18}]},
   {t:"Buying and holding costs",c:"#3E6B86",f:[{k:"itpPct",l:"Transfer tax (ITP)",s:"Andalucía 7%",u:"%",d:7},{k:"buyPct",l:"Lawyer, notary, registry, survey",s:"About 1.7% of the price, VAT included. Add a buying agent here if you use one",u:"%",d:1.7},{k:"holdPct",l:"Holding costs per year",s:"IBI, insurance, utilities, upkeep: about 0.8% of the price",u:"%",d:0.8},{k:"profPct",l:"Architect, licence and ICIO",s:"Architects 11% + VAT, ICIO 4%, licence 0.5%: about 17.8% of the works",u:"%",d:17.8}]}
  ],
  calc:function(v){
   var hold=v.holdPct*(v.months>0?v.months:12)/12, onPrice=(v.itpPct+v.buyPct+hold)/100;
   function maxFor(roi){var net=v.sale*(1-v.sellPct/100),inv=net/(1+roi/100),ren=v.works*(1+v.profPct/100);return Math.max(0,(inv-ren)/(1+onPrice))}
   var price=maxFor(v.roi), invest=price*(1+onPrice)+v.works*(1+v.profPct/100);
   var net=v.sale*(1-v.sellPct/100), profit=net-invest;
   var bands=[v.roi-10,v.roi-5,v.roi,v.roi+5,v.roi+10].filter(function(x){return x>=0});
   return {hero:{l:"Maximum purchase price",v:price,sub:[["Total invested",money(invest)],["Profit at that price",money(profit)]]},
     bands:bands.map(function(b){return [b,maxFor(b)]}),cur:v.roi,
     lines:[["Expected sale price",money(v.sale)],["Selling costs",money(-v.sale*v.sellPct/100),"m"],["Renovation incl. architect and permits",money(-v.works*(1+v.profPct/100)),"m"],["Transfer tax, lawyer, notary and registry",money(-price*(v.itpPct+v.buyPct)/100),"m"],["Holding costs over "+(v.months>0?v.months:12)+" months",money(-price*hold/100),"m"],["Maximum purchase price",money(price),"t"]],
     action:price>0?{l:"Start a project at this price",vals:{purchasePrice:Math.round(price/1000)*1000,salePrice:v.sale,sellPct:v.sellPct,itpPct:v.itpPct,renovation:v.works,months:v.months||null,name:"New deal",manual:{renovation:true}}}:null,
     note:"Offer bands show the price for a lower or higher target return. Uses the same Marbella cost norms as the deal sheet: lawyer 1% + VAT, notary and registry by the official scale, architects 11% + VAT, ICIO 4% and licence 0.5% of the works. A project started from here matches within a few hundred euros."};
  }}
};
var vals={}, qObs=null;
function load(id){var d={};CALC[id].groups.forEach(function(g){g.f.forEach(function(f){d[f.k]=f.d})});try{var s=JSON.parse(lsGet("sl.tool2."+id)||"null");if(s)Object.keys(s).forEach(function(k){if(k in d&&isFinite(s[k]))d[k]=s[k]})}catch(_){}return d}
function fmt(v,u){if(!isFinite(v))return "";return u==="€"?Math.round(v).toLocaleString("en-GB"):String(v)}
function ringSvg(id){return '<div class="gwrap"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="trk" cx="60" cy="60" r="50"/><circle class="arc" id="'+id+'" cx="60" cy="60" r="50" stroke-dasharray="314.16" stroke-dashoffset="314.16"/></svg><div class="ctr"><div class="rv" id="'+id+'v"></div></div></div>'}
function renderTool(id){
  var C=CALC[id];if(!C)return;var box=$("tool");vals[id]=load(id);var v=vals[id];
  var T=TOOLS.filter(function(x){return x.id===id})[0];
  box.innerHTML=
   '<section class="thead fade"><span class="ticon lg">'+ic(id)+'</span><div><h1>'+esc(T.t)+'</h1><p>'+esc(C.intro)+'</p></div></section>'+
   '<div class="cols">'+
    '<div class="console glass fade">'+C.groups.map(function(g){
      return '<div class="grp"><div class="grp-h"><h3><span class="dot" style="background:'+g.c+'"></span>'+esc(g.t)+'</h3></div>'+g.f.map(function(f){
        return '<div class="row"><div class="lab"><label for="q-'+f.k+'">'+esc(f.l)+(f.s?'<small>'+esc(f.s)+'</small>':'')+'</label></div>'+
          '<div class="fld">'+(f.u==="€"?'<span>€</span>':'')+'<input id="q-'+f.k+'" data-q="'+f.k+'" data-u="'+f.u+'" inputmode="decimal" autocomplete="off" placeholder="0" value="'+esc(fmt(v[f.k],f.u))+'">'+(f.u!=="€"?'<span>'+esc(f.u==="yr"?"years":f.u)+'</span>':'')+'</div></div>';
      }).join("")+'</div>';
    }).join("")+'<div class="grp"><button type="button" class="btn btn-ghost btn-sm" id="qReset">Reset to example figures</button></div></div>'+
    '<div class="res fade" id="qRes"></div>'+
   '</div>'+
   '<div class="qbar" id="qBar"><span><small id="qBarL"></small><b id="qBarV"></b></span><button type="button" class="btn btn-gold btn-sm" id="qBarGo">See results</button></div>';
  box.querySelectorAll("[data-q]").forEach(function(el){
    el.addEventListener("input",function(){var k=el.getAttribute("data-q");v[k]=num(el.value);if(el.getAttribute("data-u")==="€")live(el);save(id);renderRes(id)});
    el.addEventListener("focus",function(){setTimeout(function(){try{el.select()}catch(_){}},0)});
    el.addEventListener("blur",function(){el.value=fmt(v[el.getAttribute("data-q")],el.getAttribute("data-u"))});
    el.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();var all=[].slice.call(box.querySelectorAll("[data-q]"));var nx=all[all.indexOf(el)+1];if(nx)nx.focus();else el.blur()}});
  });
  $("qBarGo").onclick=function(){var r=$("qRes");if(r)r.scrollIntoView({behavior:reduce?"auto":"smooth",block:"start"})};
  if(window.IntersectionObserver){if(qObs)qObs.disconnect();qObs=new IntersectionObserver(function(es){es.forEach(function(e){var b=$("qBar");if(b)b.classList.toggle("off",e.isIntersecting)})},{threshold:.15});setTimeout(function(){var r=$("qRes");if(r)qObs.observe(r)},0)}
  $("qReset").onclick=function(){try{localStorage.removeItem("sl.tool2."+id)}catch(_){}renderTool(id)};
  renderRes(id,true);
}
function live(el){var t=el.value;if(/[km]\s*$/i.test(t))return;var raw=t.replace(/[^0-9.]/g,"");if(!raw)return;var p=raw.split(".");var out=Number(p[0]||0).toLocaleString("en-GB")+(p.length>1?"."+p[1].slice(0,2):"");if(out!==t){el.value=out;try{el.setSelectionRange(out.length,out.length)}catch(_){}}}
var saveT={};function save(id){clearTimeout(saveT[id]);saveT[id]=setTimeout(function(){lsSet("sl.tool2."+id,JSON.stringify(vals[id]))},300)}
function renderRes(id,first){
  var r=CALC[id].calc(vals[id]),box=$("qRes");if(!box)return;
  var h='<div class="big"><span class="lbl" style="color:var(--mist)">'+esc(r.hero.l)+'</span><div class="val'+(r.hero.v<0?' neg':'')+'">'+esc(money(r.hero.v))+'</div>'+
    '<div class="sub">'+r.hero.sub.map(function(s){return '<span>'+esc(s[0])+' <b>'+esc(s[1])+'</b></span>'}).join("")+'</div>'+
    (r.action?'<button type="button" class="btn btn-gold btn-sm" id="qAct" style="margin-top:1rem">'+esc(r.action.l)+'</button>':'')+'</div>';
  if(r.rings)h+='<div class="rings three">'+r.rings.map(function(g,i){return '<div class="ring glass">'+ringSvg("qr"+i)+'<div><span class="lbl">'+esc(g[0])+'</span><p>'+esc(g[3])+'</p></div></div>'}).join("")+'</div>';
  if(r.flow){var tot=Math.max(r.flow.total,1);h+='<div class="card glass"><div class="card-h"><h3>Where the sale price goes</h3></div><div class="flow">'+r.flow.parts.map(function(p){return '<i style="flex-basis:'+(Math.max(0,p[1])/tot*100).toFixed(2)+'%;background:'+p[2]+'"></i>'}).join("")+'</div>'+
    '<div class="legend">'+r.flow.parts.map(function(p){return '<div><span class="dot" style="background:'+p[2]+'"></span>'+esc(p[0])+'<b>'+esc(compact(p[1]))+'</b></div>'}).join("")+'</div></div>'}
  if(r.bands){var mx=Math.max.apply(null,r.bands.map(function(b){return b[1]}).concat([1]));h+='<div class="card glass"><div class="card-h"><h3>Offer bands</h3><span class="lbl">Target ROI → max price</span></div><div class="cmp">'+r.bands.map(function(b){var on=Math.abs(b[0]-r.cur)<1e-9;return '<div class="r'+(on?' on':'')+'"><span>'+esc(b[0]+"%")+'</span><span class="t"><i style="width:'+(b[1]/mx*100).toFixed(1)+'%;background:'+(on?'linear-gradient(90deg,var(--gold-deep),var(--gold-hi))':'var(--sea)')+'"></i></span><b>'+esc(compact(b[1]))+'</b></div>'}).join("")+'</div></div>'}
  h+='<div class="card glass"><div class="card-h"><h3>Breakdown</h3></div><div class="lines" style="margin-top:0">'+r.lines.map(function(l){return '<div class="'+(l[2]==="t"?'tot':'')+'"'+(l[2]==="m"?' style="color:var(--fg-3)"':'')+'><span>'+esc(l[0])+'</span><b>'+esc(l[1])+'</b></div>'}).join("")+'</div><p class="note">'+esc(r.note)+'</p></div>';
  box.innerHTML=h;
  var bl=$("qBarL"),bv=$("qBarV");if(bl){bl.textContent=r.hero.l;bv.textContent=money(r.hero.v);bv.classList.toggle("neg",r.hero.v<0)}
  if(r.rings)r.rings.forEach(function(g,i){var el=$("qr"+i),t=$("qr"+i+"v");var f=isFinite(g[1])?Math.min(1,Math.abs(g[1])/g[2]):0;t.textContent=pct(g[1]);t.className="rv"+(g[1]<0?" neg":"");el.classList.toggle("neg",g[1]<0);
    if(first&&!reduce){requestAnimationFrame(function(){requestAnimationFrame(function(){el.style.strokeDashoffset=String(314.16*(1-f))})})}else el.style.strokeDashoffset=String(314.16*(1-f))});
  var a=$("qAct");if(a)a.onclick=function(){A.createFrom(r.action.vals);setView("flip");setTimeout(function(){var t=$("f-name");if(t){t.focus();t.select()}},60)};
}

/* start on the home page; a #tool link opens that tool directly */
var start=(location.hash||"").slice(1);
if(!(start in CALC)&&start!=="flip"&&start!=="cal")start="home";
if(!/access_token|type=|error|code=/.test(location.hash+location.search)){try{history.replaceState({v:"home"},"",location.pathname)}catch(_){}}else{try{history.replaceState({v:"home"},"")}catch(_){}}
setView("home",false);
if(start!=="home")setView(start);
})();
