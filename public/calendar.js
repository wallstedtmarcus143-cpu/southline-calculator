/* Shared team calendar: viewings, notary dates, site visits and reminders that all three see.
   Events live in the same shared table as projects (collection "events") and sync live. */
(function(){
"use strict";
var A=window.SouthlineApp, B=window.SouthlineBackend, $=function(id){return document.getElementById(id)};
var esc=A.esc, PEOPLE=["Marcus","Emma","Yannick"];
function lsGet(k){try{return localStorage.getItem(k)}catch(_){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(_){}}
var reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;

var TYPES=[
 ["Viewing","#E8CF9C"],["Site visit","#7FD1A8"],["Notary","#C6A26B"],["Meeting","#A9BDC8"],
 ["Call","#8FB7D0"],["Deadline","#F2917A"],["Works","#3E6B86"],["Other","#B9C6D0"]
];
function tcol(t){for(var i=0;i<TYPES.length;i++)if(TYPES[i][0]===t)return TYPES[i][1];return "#B9C6D0"}
var REMIND=[[-1,"No reminder"],[0,"At the time"],[15,"15 minutes before"],[60,"1 hour before"],[180,"3 hours before"],[1440,"1 day before"],[2880,"2 days before"],[10080,"1 week before"]];

var events={}, loaded=false, unsub=null, who="all", month=null, selDay=null;
var MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
var WD=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
function pad(n){return (n<10?"0":"")+n}
function ymd(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function parseDay(s){var m=String(s||"").match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?new Date(+m[1],+m[2]-1,+m[3]):null}
function todayStr(){return ymd(new Date())}
/* event times are Marbella (Europe/Madrid) times, wherever the phone happens to be */
var MAD=null;try{MAD=new Intl.DateTimeFormat("en-US",{timeZone:"Europe/Madrid",hourCycle:"h23",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric"})}catch(_){}
function madrid(y,mo,d,h,mi){var g=Date.UTC(y,mo,d,h,mi);if(!MAD)return new Date(y,mo,d,h,mi);
  var off=function(t){var o={};MAD.formatToParts(new Date(t)).forEach(function(x){o[x.type]=+x.value});return Date.UTC(o.year,o.month-1,o.day,o.hour%24,o.minute)-t};
  var t=g-off(g);return new Date(g-off(t))}
function startOf(e){var d=parseDay(e.date);if(!d)return null;var h=9,mi=0;if(!e.allDay&&/^\d{2}:\d{2}$/.test(e.start||"")){var t=e.start.split(":");h=+t[0];mi=+t[1]}return madrid(d.getFullYear(),d.getMonth(),d.getDate(),h,mi)}
function sortEv(a,b){return (a.date+(a.allDay?"00:00":a.start||"99:99")).localeCompare(b.date+(b.allDay?"00:00":b.start||"99:99"))}
function list(){return Object.keys(events).map(function(id){return Object.assign({id:id},events[id])}).filter(function(e){return who==="all"||(e.who||[]).indexOf(who)>=0}).sort(sortEv)}
function onDay(day){return list().filter(function(e){return e.date===day})}
function prettyDay(s,long){var d=parseDay(s);if(!d)return "";var t=todayStr(),tm=ymd(new Date(Date.now()+864e5));if(s===t)return "Today";if(s===tm)return "Tomorrow";return d.toLocaleDateString("en-GB",long?{weekday:"long",day:"numeric",month:"long"}:{weekday:"short",day:"numeric",month:"short"})}
function timeLabel(e){return e.allDay?"All day":(e.start||"")+(e.end?"–"+e.end:"")}
function projName(id){var p=(A.projectList?A.projectList():[]).filter(function(x){return x.id===id})[0];return p?p.name:""}

/* ---------- data ---------- */
function start(){
  if(unsub||!B||!B.db)return;
  unsub=B.db.collection("events").onSnapshot(function(snap){
    var n={};snap.docs.forEach(function(d){n[d.id]=d.data()});events=n;loaded=true;
    if(document.body.getAttribute("data-view")==="cal")render();
    try{dispatchEvent(new Event("southline:data"))}catch(_){}
    checkReminders();
  },function(){loaded=true});
}
addEventListener("southline:signedin",start);
/* sign-in can finish before this file loads */
if(B&&B.user&&B.user())setTimeout(start,0);
function saveEvent(id,data){data.updatedAt=Date.now();data.updatedBy=B.name()||"";events[id]=data;render();return B.db.collection("events").doc(id).set(data)}
function deleteEvent(id){delete events[id];render();return B.db.collection("events").doc(id).delete()}

/* ---------- calendar view ---------- */
function render(){
  var box=$("cal");if(!box)return;
  if(!month){var t=new Date();month=new Date(t.getFullYear(),t.getMonth(),1)}
  if(!selDay)selDay=todayStr();
  var y=month.getFullYear(),m=month.getMonth(),first=new Date(y,m,1),off=(first.getDay()+6)%7,days=new Date(y,m+1,0).getDate();
  var cells="",t=todayStr(),all=list();
  var byDay={};all.forEach(function(e){(byDay[e.date]=byDay[e.date]||[]).push(e)});
  for(var i=0;i<42;i++){
    var d=new Date(y,m,1-off+i),s=ymd(d),inM=d.getMonth()===m,ev=byDay[s]||[];
    if(i>=35&&!inM&&d.getDate()<=7&&i%7===0)break;
    cells+='<button type="button" class="cday'+(inM?'':' out')+(s===t?' today':'')+(s===selDay?' sel':'')+'" data-day="'+s+'"'+(s===selDay?' aria-pressed="true"':'')+(s===t?' aria-current="date"':'')+' aria-label="'+esc(d.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"}))+(ev.length?', '+ev.length+' event'+(ev.length>1?'s':''):'')+'">'+
      '<span class="dn">'+d.getDate()+'</span><span class="dots">'+ev.slice(0,3).map(function(e){return '<i style="background:'+tcol(e.type)+'"></i>'}).join("")+(ev.length>3?'<b>+'+(ev.length-3)+'</b>':'')+'</span></button>';
  }
  var dayEv=onDay(selDay);
  var up=all.filter(function(e){return e.date>=t}).slice(0,8);
  box.innerHTML=
   '<section class="thead fade"><span class="ticon lg">'+ICON+'</span><div><h1>Team calendar</h1><p>Viewings, notary dates, site visits and reminders. Everyone sees the same calendar.</p></div></section>'+
   '<div class="calbar fade"><div class="whof glass" role="group" aria-label="Show events for">'+["all"].concat(PEOPLE).map(function(p){return '<button type="button" class="ptab" data-who-f="'+p+'" aria-pressed="'+(who===p)+'">'+(p==="all"?"Everyone":p)+'</button>'}).join("")+'</div>'+
     '<button class="btn btn-gold" type="button" data-new-ev><span class="plus" aria-hidden="true"><svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 1.5v9M1.5 6h9"/></svg></span>New event</button></div>'+
   '<div class="calgrid">'+
     '<div class="card glass month fade"><div class="mhead"><button type="button" class="mnav" data-mon="-1" aria-label="Previous month">'+CHEV_L+'</button><h3>'+MONTHS[m]+' '+y+'</h3><button type="button" class="mnav" data-mon="1" aria-label="Next month">'+CHEV_R+'</button><button type="button" class="linkish" data-mon="0">Today</button></div>'+
       '<div class="wdays">'+WD.map(function(w){return '<span>'+w+'</span>'}).join("")+'</div><div class="cdays">'+cells+'</div>'+
       '<div class="legendt">'+TYPES.map(function(x){return '<span><i style="background:'+x[1]+'"></i>'+x[0]+'</span>'}).join("")+'</div></div>'+
     '<div class="calside">'+
       '<div class="card glass fade"><div class="card-h"><h3>'+esc(prettyDay(selDay,true))+'</h3><button type="button" class="linkish" data-new-ev="'+selDay+'">Add '+PLUS_S+'</button></div>'+
         (dayEv.length?'<div class="evlist">'+dayEv.map(evRow).join("")+'</div>':'<p class="tip">Nothing planned. Tap <b>Add</b> to put something in the calendar.</p>')+'</div>'+
       '<div class="card glass fade"><div class="card-h"><h3>Coming up</h3></div>'+
         (up.length?'<div class="evlist">'+up.map(function(e){return evRow(e,true)}).join("")+'</div>':'<p class="tip">'+(loaded?'No upcoming events.':'Loading the calendar…')+'</p>')+'</div>'+
       subCard()+
     '</div>'+
   '</div>';
}
function evRow(e,showDay){
  var c=tcol(e.type),pn=e.projectId?projName(e.projectId):"";
  return '<button type="button" class="evrow" data-ev="'+esc(e.id)+'" style="--c:'+c+'">'+
    '<span class="evt">'+(showDay?'<b>'+esc(prettyDay(e.date))+'</b>':'')+'<span>'+esc(timeLabel(e))+'</span></span>'+
    '<span class="evm"><b>'+esc(e.title||e.type||"Event")+'</b><span>'+esc([e.type,pn,e.location].filter(Boolean).join(" · "))+'</span></span>'+
    '<span class="evw">'+(e.who||[]).map(function(p){return '<span class="mini-av" role="img" title="'+esc(p)+'" aria-label="'+esc(p)+'">'+esc(p[0])+'</span>'}).join("")+(e.remind>=0?'<span class="bell" role="img" title="Reminder set" aria-label="Reminder set">'+BELL+'</span>':'')+'</span></button>';
}
document.addEventListener("click",function(ev){
  if(document.body.getAttribute("data-view")!=="cal"&&!ev.target.closest("#evModal")&&!ev.target.closest("[data-ev-home]"))return;
  var t=ev.target,b;
  if((b=t.closest("[data-day]"))){selDay=b.getAttribute("data-day");var d=parseDay(selDay);if(d.getMonth()!==month.getMonth())month=new Date(d.getFullYear(),d.getMonth(),1);render();if(innerWidth<960){var s=document.querySelector(".calside");if(s)s.scrollIntoView({behavior:reduce?"auto":"smooth",block:"start"})}return}
  if((b=t.closest("[data-mon]"))){var k=+b.getAttribute("data-mon");if(k===0){var n=new Date();month=new Date(n.getFullYear(),n.getMonth(),1);selDay=todayStr()}else month=new Date(month.getFullYear(),month.getMonth()+k,1);render();return}
  if((b=t.closest("[data-who-f]"))){who=b.getAttribute("data-who-f");render();return}
  if((b=t.closest("[data-new-ev]"))){openEditor(null,b.getAttribute("data-new-ev")||selDay);return}
  if((b=t.closest("[data-ev]"))){openEditor(b.getAttribute("data-ev"));return}
  if((b=t.closest("[data-sub]"))){subscribe(b.getAttribute("data-sub"));return}
});

/* ---------- editor ---------- */
function openEditor(id,day){
  var e=id&&events[id]?Object.assign({},events[id]):{title:"",type:"Viewing",date:day||todayStr(),allDay:false,start:"10:00",end:"11:00",who:B.name()?[B.name()]:[],projectId:"",location:"",notes:"",remind:60,createdBy:B.name()||""};
  var projs=A.projectList?A.projectList():[];
  var m=$("evModal");
  m.innerHTML='<form class="gcard evform" id="evForm" role="dialog" aria-modal="true" aria-labelledby="evT" novalidate>'+
    '<div class="evhead"><h2 id="evT" tabindex="-1">'+(id?'Edit event':'New event')+'</h2><button type="button" class="mnav" data-close-ev aria-label="Close">'+CLOSE+'</button></div>'+
    '<label>What<input id="evTitle" placeholder="e.g. Viewing at Villa Las Lomas" value="'+esc(e.title)+'" autocomplete="off"></label>'+
    '<div class="evtypes" role="group" aria-label="Type">'+TYPES.map(function(x){return '<button type="button" class="tchip" data-type="'+x[0]+'" aria-pressed="'+(e.type===x[0])+'" style="--c:'+x[1]+'">'+x[0]+'</button>'}).join("")+'</div>'+
    '<div class="evrow2"><label>Date<input type="date" id="evDate" value="'+esc(e.date)+'" required></label>'+
      '<label class="keep evall"><input type="checkbox" id="evAll"'+(e.allDay?' checked':'')+'><span class="sw" aria-hidden="true"></span><span>All day</span></label></div>'+
    '<div class="evrow2" id="evTimes"'+(e.allDay?' hidden':'')+'><label>Starts<input type="time" id="evStart" value="'+esc(e.start||"")+'"></label><label>Ends<input type="time" id="evEnd" value="'+esc(e.end||"")+'"></label></div>'+
    '<div class="evfld"><span class="flbl">Who is going</span><div class="evwho">'+PEOPLE.map(function(p){return '<button type="button" class="tchip person" data-whoe="'+p+'" aria-pressed="'+((e.who||[]).indexOf(p)>=0)+'"><span class="mini-av" aria-hidden="true">'+p[0]+'</span>'+p+'</button>'}).join("")+'</div></div>'+
    '<label>Project<select id="evProj"><option value="">Not linked to a project</option>'+projs.map(function(p){return '<option value="'+esc(p.id)+'"'+(p.id===e.projectId?' selected':'')+'>'+esc(p.name)+'</option>'}).join("")+'</select></label>'+
    '<label>Where<input id="evLoc" placeholder="Address, notary office, meeting point" value="'+esc(e.location)+'" autocomplete="off"></label>'+
    '<label>Reminder<select id="evRem">'+REMIND.map(function(r){return '<option value="'+r[0]+'"'+(+e.remind===r[0]?' selected':'')+'>'+r[1]+'</option>'}).join("")+'</select></label>'+
    '<label>Notes<textarea id="evNotes" placeholder="Who to meet, what to bring, documents">'+esc(e.notes)+'</textarea></label>'+
    (e.createdBy?'<p class="tip">Added by '+esc(e.createdBy)+(e.updatedBy&&e.updatedBy!==e.createdBy?' · last edited by '+esc(e.updatedBy):'')+'</p>':'')+
    '<div class="evacts"><button class="btn btn-gold" type="submit">'+(id?'Save changes':'Add to calendar')+'</button>'+
      (id?'<button class="btn btn-ghost btn-sm" type="button" id="evIcs">'+DL+'Add to my phone calendar</button>'+(e.projectId&&projName(e.projectId)?'<button class="btn btn-ghost btn-sm" type="button" id="evOpenP">Open project</button>':'')+'<button class="btn btn-danger btn-sm" type="button" id="evDel">Delete</button>':'')+'</div>'+
  '</form>';
  opener=document.activeElement;m.hidden=false;document.body.classList.add("modal-open");setInert(true);
  try{if(!(history.state&&history.state.modal))history.pushState(Object.assign({},history.state,{modal:1}),"")}catch(_){}
  var f=$("evForm");
  f.addEventListener("click",function(ev){
    var b=ev.target.closest("[data-type]");if(b){f.querySelectorAll("[data-type]").forEach(function(x){x.setAttribute("aria-pressed",String(x===b))});e.type=b.getAttribute("data-type");return}
    b=ev.target.closest("[data-whoe]");if(b){b.setAttribute("aria-pressed",String(b.getAttribute("aria-pressed")!=="true"));return}
    if(ev.target.closest("[data-close-ev]"))close();
  });
  $("evAll").onchange=function(){$("evTimes").hidden=$("evAll").checked};
  $("evStart").onchange=function(){var s=$("evStart").value,en=$("evEnd").value;if(s&&(!en||en<=s)){var h=Math.min(23,+s.slice(0,2)+1);$("evEnd").value=pad(h)+s.slice(2)}};
  function collect(){return {title:$("evTitle").value.trim(),type:e.type,date:$("evDate").value,allDay:$("evAll").checked,start:$("evStart").value,end:$("evEnd").value,
    who:[].slice.call(f.querySelectorAll("[data-whoe][aria-pressed=true]")).map(function(x){return x.getAttribute("data-whoe")}),
    projectId:$("evProj").value,location:$("evLoc").value.trim(),notes:$("evNotes").value,remind:+$("evRem").value,createdBy:e.createdBy||B.name()||"",createdAt:e.createdAt||Date.now()}}
  f.addEventListener("submit",function(ev){ev.preventDefault();var d=collect();
    if(!parseDay(d.date)){A.toast("Pick a date for the event.");return}
    if(!d.title)d.title=d.type+(d.projectId&&projName(d.projectId)?" · "+projName(d.projectId):"");
    var nid=id||B.db.collection("events").doc().id;
    selDay=d.date;var dd=parseDay(d.date);month=new Date(dd.getFullYear(),dd.getMonth(),1);
    saveEvent(nid,d).then(function(){A.toast(id?"Event updated":"Added to the team calendar")}).catch(function(){A.toast("Could not save the event. Check your connection.")});
    close();if(d.remind>=0)askNotify();
  });
  if(id){
    $("evIcs").onclick=function(){var d=Object.assign({id:id},collect());B.downloads.save({filename:"Southline-"+(d.title||"event").replace(/[^\w\- ]+/g,"").trim().replace(/\s+/g,"-").slice(0,40)+".ics",data:new Blob([ics([d])],{type:"text/calendar"})})};
    var op=$("evOpenP");if(op)op.onclick=function(){close(true);A.open(e.projectId);window.SouthlineViews.go("flip")};
    var del=$("evDel");del.onclick=function(){if(!del.classList.contains("armed")){del.classList.add("armed");del.textContent="Tap again to delete";setTimeout(function(){if(del.isConnected){del.classList.remove("armed");del.textContent="Delete"}},4000);return}
      deleteEvent(id).then(function(){A.toast("Event deleted")}).catch(function(){});close()};
  }
  setTimeout(function(){var t=id?$("evT"):$("evTitle");if(t)t.focus()},60);
}
var opener=null, swallow=false;
function setInert(on){document.querySelectorAll("body > :not(#evModal):not(#toast):not(script)").forEach(function(el){if(on)el.setAttribute("inert","");else el.removeAttribute("inert")})}
function close(fromBack){var m=$("evModal");if(m.hidden)return;m.hidden=true;m.innerHTML="";document.body.classList.remove("modal-open");setInert(false);
  if(!fromBack&&history.state&&history.state.modal){swallow=true;try{history.back()}catch(_){swallow=false}}
  var o=opener;opener=null;if(o&&o.isConnected&&o.focus)try{o.focus({preventScroll:true})}catch(_){}}
/* the phone's back gesture closes the editor instead of leaving the page */
addEventListener("popstate",function(e){if(swallow){swallow=false;e.stopImmediatePropagation();return}if(!$("evModal").hidden){e.stopImmediatePropagation();close(true)}},true);
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!$("evModal").hidden)close()});
$("evModal").addEventListener("click",function(e){if(e.target===$("evModal"))close()});

/* ---------- .ics (single events and the live feed share this format) ---------- */
var VTZ="BEGIN:VTIMEZONE\r\nTZID:Europe/Madrid\r\nBEGIN:DAYLIGHT\r\nTZOFFSETFROM:+0100\r\nTZOFFSETTO:+0200\r\nTZNAME:CEST\r\nDTSTART:19700329T020000\r\nRRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU\r\nEND:DAYLIGHT\r\nBEGIN:STANDARD\r\nTZOFFSETFROM:+0200\r\nTZOFFSETTO:+0100\r\nTZNAME:CET\r\nDTSTART:19701025T030000\r\nRRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU\r\nEND:STANDARD\r\nEND:VTIMEZONE\r\n";
function icsText(s){return String(s||"").replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\r?\n/g,"\\n")}
function fold(l){var o="";while(l.length>73){o+=l.slice(0,73)+"\r\n ";l=l.slice(73)}return o+l}
function ics(evs){
  var now=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"");
  var out="BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Southline Capital//Team calendar//EN\r\nCALSCALE:GREGORIAN\r\nX-WR-CALNAME:Southline team\r\n"+VTZ;
  evs.forEach(function(e){
    var d=String(e.date||"").replace(/-/g,"");if(d.length!==8)return;
    var L=["BEGIN:VEVENT","UID:"+e.id+"@southline","DTSTAMP:"+now];
    if(e.allDay||!e.start){var nd=parseDay(e.date);nd.setDate(nd.getDate()+1);L.push("DTSTART;VALUE=DATE:"+d,"DTEND;VALUE=DATE:"+ymd(nd).replace(/-/g,""))}
    else{var en=e.end&&e.end>e.start?e.end:pad(Math.min(23,+e.start.slice(0,2)+1))+e.start.slice(2);L.push("DTSTART;TZID=Europe/Madrid:"+d+"T"+e.start.replace(":","")+"00","DTEND;TZID=Europe/Madrid:"+d+"T"+en.replace(":","")+"00")}
    L.push("SUMMARY:"+icsText((e.who&&e.who.length?"["+e.who.map(function(p){return p[0]}).join("")+"] ":"")+(e.title||e.type)));
    if(e.location)L.push("LOCATION:"+icsText(e.location));
    L.push("DESCRIPTION:"+icsText([e.type,e.who&&e.who.length?"Who: "+e.who.join(", "):"",e.projectId&&projName(e.projectId)?"Project: "+projName(e.projectId):"",e.notes].filter(Boolean).join("\n")));
    L.push("CATEGORIES:"+icsText(e.type||"Other"));
    if(+e.remind>=0)L.push("BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+icsText(e.title||e.type),"TRIGGER:-PT"+(+e.remind)+"M","END:VALARM");
    L.push("END:VEVENT");out+=L.map(fold).join("\r\n")+"\r\n";
  });
  return out+"END:VCALENDAR\r\n";
}

/* ---------- live subscription for phone calendars ---------- */
function subCard(){
  var tok=lsGet("sl.calfeed");
  return '<div class="card glass fade subc"><div class="card-h"><h3>In your phone\'s calendar</h3></div>'+
    '<p class="tip">Subscribe once and every team event, with its reminder, appears in your iPhone, Google or Outlook calendar. It updates by itself.</p>'+
    '<div class="evacts" style="margin-top:.8rem"><button type="button" class="btn btn-ghost btn-sm" data-sub="open">'+CAL_S+'Subscribe on this device</button><button type="button" class="btn btn-ghost btn-sm" data-sub="copy">Copy link</button></div>'+
    (tok?'':'')+'</div>';
}
function feedToken(){
  var t=lsGet("sl.calfeed");if(t)return Promise.resolve(t);
  var a=new Uint8Array(24);crypto.getRandomValues(a);t=Array.prototype.map.call(a,function(b){return ("0"+b.toString(16)).slice(-2)}).join("");
  return B.client.from("cal_feeds").insert({token:t}).then(function(r){if(r.error)throw r.error;lsSet("sl.calfeed",t);return t});
}
function subscribe(how){
  feedToken().then(function(t){
    var url=(B.native&&B.webUrl?B.webUrl.replace(/^https?:\/\//,""):location.host)+"/api/calendar?t="+t;
    if(how==="copy"){var full="https://"+url;(navigator.clipboard?navigator.clipboard.writeText(full):Promise.reject()).then(function(){A.toast("Link copied. In Google Calendar: Other calendars, From URL.")}).catch(function(){prompt("Copy this calendar link",full)});return}
    if(/Android/i.test(navigator.userAgent)){window.open("https://calendar.google.com/calendar/r?cid="+encodeURIComponent("webcal://"+url),"_blank","noopener");return}
    location.href="webcal://"+url;
  }).catch(function(e){A.toast(/cal_feeds|relation|schema/i.test(String(e&&e.message))?"Phone calendar links need a one-time database step. See setup-calendar.sql.":"Could not create the calendar link. Try again.")});
}

/* ---------- reminders while the app is open ---------- */
function askNotify(){try{if(window.Notification&&Notification.permission==="default")Notification.requestPermission()}catch(_){}}
function seen(){try{return JSON.parse(lsGet("sl.reminded")||"{}")}catch(_){return {}}}
function checkReminders(){
  var now=Date.now(),s=seen(),changed=false,me=B&&B.name&&B.name();
  Object.keys(events).forEach(function(id){
    var e=events[id];if(!(+e.remind>=0))return;if(me&&e.who&&e.who.length&&e.who.indexOf(me)<0)return;
    var st=startOf(e);if(!st)return;var at=st.getTime()-(+e.remind)*6e4,key=id+"@"+at;
    if(at<=now&&now-at<6*36e5&&!s[key]){s[key]=1;changed=true;fire(id,e)}
  });
  if(changed){var keys=Object.keys(s);if(keys.length>200)keys.slice(0,keys.length-200).forEach(function(k){delete s[k]});lsSet("sl.reminded",JSON.stringify(s))}
}
function fire(id,e){
  var body=prettyDay(e.date)+", "+timeLabel(e)+(e.location?" · "+e.location:"");
  try{if(window.Notification&&Notification.permission==="granted"&&navigator.serviceWorker){navigator.serviceWorker.ready.then(function(r){r.showNotification(e.title||e.type,{body:body,icon:"/icons/icon-192.png",badge:"/icons/icon-192.png",tag:id})}).catch(function(){})}}catch(_){}
  A.offerTap("Reminder: "+(e.title||e.type)+" · "+timeLabel(e),"Open",function(){window.SouthlineViews.go("cal");selDay=e.date;var d=parseDay(e.date);month=new Date(d.getFullYear(),d.getMonth(),1);render();openEditor(id)});
}
setInterval(checkReminders,30000);
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible")checkReminders()});

/* ---------- icons ---------- */
function sv(p,w){return '<svg viewBox="0 0 24 24" width="'+(w||18)+'" height="'+(w||18)+'" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>'}
var ICON=sv('<rect x="3.5" y="5" width="17" height="15" rx="4"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.3" fill="currentColor"/>',32);
var CHEV_L=sv('<path d="M15 5l-7 7 7 7"/>'),CHEV_R=sv('<path d="M9 5l7 7-7 7"/>'),CLOSE=sv('<path d="M6 6l12 12M18 6L6 18"/>');
var PLUS_S=sv('<path d="M12 5v14M5 12h14"/>',15),BELL=sv('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',14);
var DL=sv('<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14"/>',14),CAL_S=sv('<rect x="3.5" y="5" width="17" height="15" rx="4"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',14);

window.SouthlineCal={render:render,icon:ICON,
  upcoming:function(k){var t=todayStr();return list().filter(function(e){return e.date>=t}).slice(0,k||4).map(function(e){return {id:e.id,title:e.title||e.type,type:e.type,color:tcol(e.type),day:prettyDay(e.date),date:e.date,time:timeLabel(e),who:e.who||[],project:e.projectId?projName(e.projectId):""}})},
  loaded:function(){return loaded},
  open:function(id){var e=events[id];if(!e)return;selDay=e.date;var d=parseDay(e.date);month=new Date(d.getFullYear(),d.getMonth(),1);render();openEditor(id)}};
})();
