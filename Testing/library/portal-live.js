"use strict";
(() => {
  const body=document.body, page=body.dataset.page, root=body.dataset.root||"../", expectedRole=body.dataset.role;
  const app=document.getElementById("app"), header=document.getElementById("portalHeader"), message=document.getElementById("message"), dialog=document.getElementById("modal");
  let state, busy=false, editingSlot=0, unreadOnly=false, lecturerId=Number(new URLSearchParams(location.search).get("lecturer")||0), month="", selectedDate="", nameFilter="", modeFilter="", searchDate="", bookingsFilter="all";
  const params=new URLSearchParams(location.search);
  let availabilityMonth="",availabilityDate="",rangeFrom="",rangeTo="",rangePicking=false,rangeAnchor="",unavailableReason="";
  let profileEditing=params.get("mode")==="edit"||location.hash==="#edit", profileMonth="", profileDate="", photoBusy=false;
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const id=v=>Number(v)||0;
  const time=v=>String(v??"").slice(0,5);
  const dateLabel=v=>v?new Date(v+"T00:00:00").toLocaleDateString("en-MY",{weekday:"short",day:"numeric",month:"short",year:"numeric"}):"—";
  const stamp=v=>v?String(v).slice(0,16).replace("T"," "):"—";
  const mode=v=>esc(v||"Face-to-face");
  const fallbackAvatar=root+"ollie-profile-polished.svg";
  const photoURL=(userID)=>{
    const v=state?.photoVersions?.[id(userID)];
    return typeof v==="string"&&/^[a-f0-9]{32}$/.test(v)?root+"profile-photo.php?id="+id(userID)+"&v="+v:fallbackAvatar;
  };
  const avatar=(userID,cls="")=>'<img class="avatar '+cls+'" src="'+esc(photoURL(userID))+'" alt="" data-avatar>';
  const modeBadge=v=>'<span class="badge '+(v==="Online"?"online":"face-to-face")+'">'+esc(v||"Face-to-face")+'</span>';
  const tone=v=>({PENDING:"amber",PROPOSED:"amber",RESCHEDULE_REQUESTED:"amber",APPROVED:"green",AVAILABLE:"green",COMPLETED:"blue",CANCELLED:"red",REJECTED:"red",BLOCKED:"red",UNAVAILABLE:"red",BOOKED:"amber",CLASS:"purple",PAST:"slate",WAITING:"amber"}[v]||"slate");
  // One visual language for both calendar types: colour, shape and a text legend.
  const calendarMarks={
    green:{symbol:"✓",name:"Available / approved"},
    amber:{symbol:"◷",name:"Pending / reserved"},
    blue:{symbol:"✓✓",name:"Completed"},
    red:{symbol:"×",name:"Unavailable"},
    purple:{symbol:"▤",name:"Class schedule"},
    slate:{symbol:"–",name:"Past / no published slots"}
  };
  const calendarMark=(key,name="")=>'<span class="cal-status tone-'+key+'" title="'+esc(name||calendarMarks[key].name)+'" aria-hidden="true">'+calendarMarks[key].symbol+'</span>';
  const calendarLegend=items=>'<div class="calendar-legend">'+items.map(([key,name])=>'<span class="calendar-key">'+calendarMark(key,name)+'<span>'+esc(name)+'</span></span>').join("")+'</div>';
  const notificationTone=v=>/CANCEL|REJECT|UNAVAIL/i.test(v)?"red":/APPROV|SLOT_AVAILABLE/i.test(v)?"green":/PENDING|REQUEST|RESCHEDULE/i.test(v)?"amber":/COMPLET|FEEDBACK/i.test(v)?"blue":"purple";
  const label=v=>String(v??"").replaceAll("_"," ").toLowerCase().replace(/^./,c=>c.toUpperCase());
  const badge=v=>'<span class="badge '+esc(String(v).toLowerCase())+'">'+esc(label(v))+'</span>';
  const role=()=>state.profile.role, lecturer=()=>role()==="LECTURER";
  const L="Lecturer/", S="Student/";
  const paths={lectHome:L+"lecturerDashboard.html",studHome:S+"studentDashboard.html",slots:L+"LecturerManageSlot.html",requests:L+"LecturerBookingRequest.html",upcoming:L+"lecturerUpcomingConsultations.html",unavailable:L+"unavailabilityLecturer.html",lectHist:L+"historyAndFeedbackLect.html",lectProfile:L+"profileAndOfficeLect.html",find:S+"StudentFindConsultation.html",request:S+"requestConsultationStudent.html",bookings:S+"StudentMybooking.html",details:S+"studentAppointmentDetails.html",studHist:S+"StudentHistory&Feedback.html",studProfile:S+"profileAndScheduleStudent.html",checkin:S+"QRcheckInScannerStud.html",notifications:"notificationStudAndLect.html"};
  const href=(key,query="")=>root+paths[key]+query;
  const home=()=>lecturer()?"lectHome":"studHome";
  const profilePage=()=>lecturer()?"lectProfile":"studProfile";
  const histPage=()=>lecturer()?"lectHist":"studHist";
  const selfActive=b=>["PENDING","APPROVED","PROPOSED","RESCHEDULE_REQUESTED"].includes(b.status);
  const future=s=>s.date+" "+s.startTime>state.now;
  const available=s=>s.status==="AVAILABLE"&&!Number(s.blocked)&&!Number(s.overlapsBooking)&&future(s);
  const slotState=s=>Number(s.blocked)?"BLOCKED":!future(s)?"PAST":available(s)?"AVAILABLE":"BOOKED";
  const urlSafe=v=>{try{const u=new URL(v);return ["https:","http:"].includes(u.protocol)?esc(u.href):""}catch{return ""}};
  const button=(label,action,record=0,cls="secondary",value="")=>'<button type="button" class="btn '+cls+'" data-click="'+esc(action)+'" data-id="'+id(record)+'" data-value="'+esc(value)+'">'+esc(label)+'</button>';
  const link=(label,key,query="",cls="secondary")=>'<a class="btn '+cls+'" href="'+esc(href(key,query))+'">'+esc(label)+'</a>';
  const empty=text=>'<div class="empty">'+esc(text)+'</div>';
  const heading=(title,subtitle="",action="")=>'<div class="page-heading"><div><h1>'+esc(title)+'</h1>'+(subtitle?'<p>'+esc(subtitle)+'</p>':'')+'</div>'+action+'</div>';
  const field=(label,name,type="text",value="",extra="")=>'<label>'+esc(label)+'<input name="'+esc(name)+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';
  const textarea=(label,name,value="",extra="")=>'<label>'+esc(label)+'<textarea name="'+esc(name)+'" '+extra+'>'+esc(value)+'</textarea></label>';
  const select=(label,name,options,value="")=>'<label>'+esc(label)+'<select name="'+esc(name)+'">'+options.map(([k,v])=>'<option value="'+esc(k)+'" '+(String(k)===String(value)?"selected":"")+'>'+esc(v)+'</option>').join("")+'</select></label>';
  const form=(action,content,submit,classes="")=>'<form class="form '+classes+'" data-form="'+esc(action)+'">'+content+'<button class="btn" type="submit">'+esc(submit)+'</button></form>';
  const hidden=(k,v)=>'<input type="hidden" name="'+esc(k)+'" value="'+esc(v)+'">';
  const office=p=>[p.officeBuilding,p.officeFloor,p.roomNumber].filter(Boolean).join(" · ")||"Office not set";
  const dateTime=s=>dateLabel(s.date)+" · "+time(s.startTime)+"–"+time(s.endTime);
  const typeOpts=[["Face-to-face","Face-to-face"],["Online","Online"]];
  const days=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  const report=(text,error=false)=>{message.textContent=text;message.className="message show"+(error?" error":"");document.querySelector(".portal-content").scrollTop=0};
  async function api(payload) {
    const res=await fetch(root+"consultly-api.php"+(payload?"":"?action=state"),payload?{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":state.csrf},credentials:"same-origin",body:JSON.stringify(payload)}:{credentials:"same-origin",cache:"no-store"});
    if(res.status===401){location.replace(root+"login.html");throw new Error("Session expired.");}
    let data;try{data=await res.json()}catch{throw new Error("Server returned an invalid response. Ask the team to check PHP/database configuration.");}
    if(!res.ok||!data.ok)throw new Error(data.error||"Unable to complete the request.");
    return data;
  }
  async function reload(){state=await api();if(expectedRole&&expectedRole!==role()){location.replace(href(home()));return;}if(!month)month=state.today.slice(0,7);if(!profileMonth)profileMonth=state.today.slice(0,7);if(!profileDate)profileDate=state.today;render();}
  async function mutate(payload){if(busy)return;busy=true;document.querySelectorAll("button[type=submit]").forEach(x=>x.disabled=true);
    try{const result=await api(payload);if(dialog.open)dialog.close();if(payload.action==="logout"){location.replace(root+"login.html");return;}editingSlot=0;if(payload.action==="book"){location.href=href("bookings");return;}try{
      if(payload.action==="profile_save"){profileEditing=false;history.replaceState(null,"",href(profilePage()));}
      if(payload.action==="slot_save")setAvailabilityDate(payload.date);
      if(payload.action==="unavailable_add"){setAvailabilityDate(payload.from);rangeFrom=rangeTo=availabilityDate>=state.today?availabilityDate:state.today;rangePicking=false;rangeAnchor="";unavailableReason="";}
      const draft=(payload.action.startsWith("profile_photo_")||payload.action.startsWith("schedule_"))?document.querySelector('form[data-form="profile_save"]'):null;
      const values=draft?Object.fromEntries(new FormData(draft)):null;
      await reload();
      if(values){const f=document.querySelector('form[data-form="profile_save"]');if(f)for(const [k,v] of Object.entries(values)){const field=f.elements.namedItem(k);if(field)field.value=v;}}
      report(result.message||"Saved.");
    }catch(refreshError){report((result.message||"Saved.")+" Refresh the page to see the latest state.",true);}}
    catch(error){if(dialog.open){const box=dialog.querySelector(".dialog-error");if(box){box.textContent=error.message;box.hidden=false;}else report(error.message,true);}else report(error.message,true);}
    finally{busy=false;document.querySelectorAll("button[type=submit]").forEach(x=>x.disabled=false);}
  }
  function navLink(k,t){return '<a class="'+(page===k?"active":"")+'" href="'+esc(href(k))+'">'+esc(t)+'</a>'}
  function navGroup(t,items){return '<details><summary class="'+(items.some(([k])=>k===page)?"active":"")+'">'+esc(t)+'</summary><div>'+items.map(([k,v])=>navLink(k,v)).join("")+'</div></details>'}
  function renderHeader(){
    const count=state.notifications.filter(n=>!Number(n.isRead)).length, title=lecturer()?"Lecturer":"Student";
    header.innerHTML='<a class="brand" href="'+href(home())+'"><img alt="" src="'+root+'ollie-profile-polished.svg"><span>Consultly<i>.</i></span></a><nav class="nav" aria-label="Main navigation">'+(lecturer()?navLink("lectHome","Home")+navGroup("Consultations",[["requests","Requests"],["upcoming","Upcoming"]])+navGroup("Availability",[["slots","Manage slots"],["unavailable","Unavailability"]])+navLink("lectHist","History & feedback"):navLink("studHome","Home")+navLink("find","Find consultation")+navLink("bookings","My bookings")+navLink("studHist","History & feedback"))+'</nav><div class="header-right"><a class="bell" title="Notifications" aria-label="Notifications, '+count+' unread" href="'+href("notifications")+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/></svg>'+(count?'<span class="count">'+Math.min(count,99)+'</span>':'')+'</a><details class="account"><summary>'+avatar(state.profile.userID,"avatar-header")+title+' <span aria-hidden="true">▾</span></summary><div><p>Hi, '+esc(state.profile.name)+'</p><a href="'+href(profilePage())+'">View profile</a><a href="'+href(profilePage(),"?mode=edit")+'">Edit profile</a><button type="button" data-click="logout">Log out</button></div></details></div>';
  }
  function dashboard(){
    const active=state.bookings.filter(selfActive), pending=active.filter(b=>b.status==="PENDING"||b.status==="RESCHEDULE_REQUESTED"||b.status==="PROPOSED"), approved=active.filter(b=>b.status==="APPROVED"), completed=state.bookings.filter(b=>b.status==="COMPLETED"), upcoming=approved.filter(b=>future(b));
    const metric=(v,t,k,c)=>'<a class="card metric tone-'+c+'" href="'+href(k)+'"><span class="metric-marker" aria-hidden="true"></span><span class="muted">'+esc(t)+'</span><strong>'+v+'</strong></a>';
    return '<section class="card hero"><div><p class="muted">'+(lecturer()?"Lecturer portal":"Student portal")+'</p><h1>Welcome, '+esc(state.profile.name)+'.</h1><p>'+esc(dateLabel(state.today))+'</p><div class="row" style="margin-top:16px">'+(lecturer()?link("Manage availability","slots","","")+link("Review requests","requests"):link("Find a consultation","find","","")+link("My bookings","bookings"))+'</div></div><img src="'+root+'ollie-profile-polished.svg" alt="Ollie"></section><div class="grid4">'+metric(pending.length,"Awaiting decision",lecturer()?"requests":"bookings","amber")+metric(approved.length,"Approved",lecturer()?"upcoming":"bookings","green")+metric(completed.length,"Completed",histPage(),"blue")+metric(state.notifications.filter(n=>!Number(n.isRead)).length,"Unread notifications","notifications","purple")+'</div><div class="grid2"><section class="stack"><h2>Next consultations</h2>'+(upcoming.length?upcoming.slice(0,5).map(b=>bookingCard(b,false)).join(""):empty("No upcoming consultations."))+'</section><section class="stack"><h2>Recent notifications</h2>'+(state.notifications.length?state.notifications.slice(0,4).map(n=>'<article class="card notice-card tone-'+notificationTone(n.type)+'"><p>'+esc(n.message)+'</p><span class="muted small">'+esc(stamp(n.createdAt))+'</span></article>').join(""):empty("No notifications yet."))+link("View notifications","notifications")+'</section></div>';
  }
  // Availability views share a single calendar, keeping all existing API actions.
  function validDay(v){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(v||""))return false;
    const d=new Date(v+"T00:00:00Z");return !isNaN(d)&&d.toISOString().slice(0,10)===v;
  }
  function setAvailabilityDate(v){
    if(!validDay(v))return;
    availabilityDate=v;availabilityMonth=v.slice(0,7);
  }
  function initAvailability(){
    if(availabilityDate)return;
    setAvailabilityDate(validDay(params.get("date"))?params.get("date"):state.today);
    rangeFrom=rangeTo=availabilityDate>=state.today?availabilityDate:state.today;
  }
  const daySlots=d=>state.slots.filter(s=>s.date===d).sort((a,b)=>a.startTime.localeCompare(b.startTime));
  const dayBlocks=d=>state.unavailable.filter(u=>u.startDate<=d&&u.endDate>=d);
  const dayBookings=d=>state.bookings.filter(b=>b.date===d);
  const rangeAffected=(a,b)=>validDay(a)&&validDay(b)&&a<=b?state.bookings.filter(x=>selfActive(x)&&x.date>=a&&x.date<=b):[];
  function availabilityDayInfo(d){
    const slots=daySlots(d),bookings=dayBookings(d),blocked=dayBlocks(d).length>0;
    const free=slots.filter(available).length;
    // An active consultation reserves an opening, whatever its decision status.
    const reserved=slots.filter(s=>future(s)&&!Number(s.blocked)&&!available(s)).length;
    const completed=bookings.filter(b=>b.status==="COMPLETED").length;
    const past=slots.some(s=>!future(s))&&!completed;
    const markers=[];
    if(blocked)markers.push(["red","Unavailable"]);
    if(free)markers.push(["green",free+" available "+(free===1?"slot":"slots")]);
    if(reserved)markers.push(["amber",reserved+" reserved "+(reserved===1?"slot":"slots")]);
    if(completed)markers.push(["blue",completed+" completed "+(completed===1?"consultation":"consultations")]);
    if(past&&!markers.length)markers.push(["slate","Past slots"]);
    return {slots,bookings,blocked,free,reserved,completed,markers};
  }
  function availabilityCalendar(){
    const [y,m]=availabilityMonth.split("-").map(Number),first=new Date(y,m-1,1),count=new Date(y,m,0).getDate(),offset=(first.getDay()+6)%7;
    let cells=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=>'<span class="cal-head">'+d+'</span>').join("")+"<span></span>".repeat(offset);
    for(let day=1;day<=count;day++){
      const date=availabilityMonth+"-"+String(day).padStart(2,"0"),meta=availabilityDayInfo(date),selected=date===availabilityDate,
        inRange=page==="unavailable"&&rangeFrom&&rangeTo&&date>=rangeFrom&&date<=rangeTo,
        single=meta.markers.length===1?" has-event tone-"+meta.markers[0][0]:"";
      const description=meta.markers.map(x=>x[1]).join(", ")||"No published slots";
      cells+='<button type="button" class="profile-day availability-day'+single+(selected?" selected":"")+(date===state.today?" today":"")+(inRange?" in-range":"")+'" data-click="availability_day" data-value="'+date+'" aria-pressed="'+selected+'" aria-label="'+esc(dateLabel(date)+", "+description+(inRange?", in selected range":""))+'"><span class="cal-number">'+day+'</span><span class="calendar-markers" aria-hidden="true">'+meta.markers.slice(0,3).map(([k,t])=>calendarMark(k,t)).join("")+(meta.markers.length>3?'<span class="cal-status tone-slate cal-more">+'+(meta.markers.length-3)+'</span>':'')+'</span></button>';
    }
    const monthly=state.slots.filter(s=>s.date.startsWith(availabilityMonth)),free=monthly.filter(available).length,reserved=monthly.filter(s=>future(s)&&!Number(s.blocked)&&!available(s)).length;
    const controls=page==="unavailable"?'<div class="row range-controls">'+button(rangePicking?"Cancel range selection":"Select date range","availability_range",0,rangePicking?"secondary":"")+(rangePicking?'<span class="muted small">'+(rangeAnchor?"Choose the end date.":"Choose the start date.")+'</span>':'<span class="muted small">Click one date or choose a range.</span>')+'</div>':'';
    return '<article class="card availability-calendar"><div class="row between"><div><h2>Availability calendar</h2><p class="muted small">Select a date to view its schedule.</p></div>'+button("Today","availability_today",0,"secondary small")+'</div><div class="availability-month-summary"><span><strong class="tone-text-green">'+free+'</strong> available this month</span><span><strong class="tone-text-amber">'+reserved+'</strong> reserved this month</span></div><div class="calendar-toolbar">'+button("Previous","availability_month",0,"secondary small","-1")+'<strong>'+esc(first.toLocaleDateString("en-MY",{month:"long",year:"numeric"}))+'</strong>'+button("Next","availability_month",0,"secondary small","1")+'</div>'+controls+'<div class="calendar profile-month availability-month">'+cells+'</div>'+calendarLegend([["green","Available"],["amber","Reserved"],["blue","Completed"],["red","Unavailable"],["slate","Past slots"]])+(page==="unavailable"?'<p class="range-key"><span></span> Selected date range (not published yet)</p>':'')+'</article>';
  }
  function shiftAvailabilityMonth(delta){
    const [y,m]=availabilityMonth.split("-").map(Number),d=new Date(y,m-1+delta,1);
    availabilityMonth=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
    availabilityDate=availabilityMonth===state.today.slice(0,7)?state.today:availabilityMonth+"-01";
    render();
    document.querySelector('[data-click="availability_month"][data-value="'+delta+'"]')?.focus?.();
  }
  function selectAvailabilityDay(date){
    if(!validDay(date))return;
    setAvailabilityDate(date);
    if(page==="unavailable"&&date>=state.today){
      if(rangePicking){
        if(!rangeAnchor){rangeAnchor=date;rangeFrom=rangeTo=date;}
        else {rangeFrom=date<rangeAnchor?date:rangeAnchor;rangeTo=date>rangeAnchor?date:rangeAnchor;rangePicking=false;rangeAnchor="";}
      }else{rangeFrom=rangeTo=date;}
    }
    render();
    document.querySelector('[data-click="availability_day"][data-value="'+date+'"]')?.focus?.();
  }
  function slotForm(s={}){
    return hidden("slotID",s.slotID||0)+field("Date","date","date",s.date||availabilityDate||state.today,'required min="'+state.today+'"')+'<div class="fields">'+field("Start","startTime","time",time(s.startTime)||"09:00","required")+field("End","endTime","time",time(s.endTime)||"09:30","required")+'</div>'+select("Consultation type","consultationType",typeOpts,s.consultationType||"Face-to-face")+field("Meeting link (online only)","meetingLink","url",s.meetingLink||"", 'placeholder="https://" maxlength="255"');
  }
  function openSlotEditor(slotID=0){
    const s=slotID?state.slots.find(x=>id(x.slotID)===slotID):null;
    if(slotID&&!s)return;
    if(!s&&(availabilityDate<state.today||dayBlocks(availabilityDate).length))return;
    if(s&&(!future(s)||s.status!=="AVAILABLE"||Number(s.hasHistory)||Number(s.hasWaitlist)||Number(s.blocked)||Number(s.overlapsBooking)))return;
    modal(s?"Edit slot":"Create slot",form("slot_save",slotForm(s||{}),s?"Save changes":"Create slot"));
  }
  function openSemesterPublish(){
    const from=availabilityDate>=state.today?availabilityDate:state.today;
    const weekday=new Date(from+"T00:00:00").getDay()||7;
    modal("Publish weekly availability",'<p class="muted small">Choose the semester date range and one recurring weekly time. Existing overlaps and blocked dates are skipped.</p>'+form("slot_publish",'<div class="fields">'+field("From","from","date",from,'required min="'+state.today+'"')+field("To","to","date","","required")+'</div>'+select("Repeat every","weekday",days.map((d,i)=>[i+1,d]),weekday)+'<div class="fields">'+field("Start","startTime","time","09:00","required")+field("End","endTime","time","09:30","required")+'</div>'+select("Consultation type","consultationType",typeOpts,"Face-to-face")+field("Meeting link (online only)","meetingLink","url","","maxlength=255"),"Publish availability"));
  }
  function availabilitySlotCard(s){
    const status=slotState(s),current=state.bookings.find(b=>id(b.slotID)===id(s.slotID)&&(selfActive(b)||b.status==="COMPLETED"));
    const editable=future(s)&&available(s)&&!Number(s.hasHistory)&&!Number(s.hasWaitlist);
    return '<article class="availability-slot tone-'+tone(status)+'"><div class="row between"><strong>'+esc(time(s.startTime)+"–"+time(s.endTime))+'</strong>'+badge(status)+'</div><div class="row">'+modeBadge(s.consultationType)+'<span class="muted small">'+esc(s.consultationType==="Online"?"Online meeting":office(state.profile))+'</span></div>'+(current?'<div class="availability-person"><div class="person-heading">'+avatar(current.studentID,"avatar-medium")+'<div><strong>'+esc(current.studentName||"Student")+'</strong><p class="muted small">'+esc(current.reason||"Consultation")+'</p></div></div><div class="row">'+badge(current.status)+button("View profile","person_profile",current.studentID,"secondary small")+'</div></div>':'')+(editable?'<div class="row">'+button("Edit","edit_slot",s.slotID,"secondary small")+button("Remove","remove_slot",s.slotID,"danger small")+'</div>':Number(s.hasHistory)||Number(s.hasWaitlist)?'<p class="muted small">Linked to booking or waiting-list history.</p>':'')+'</article>';
  }
  function selectedAvailability(){
    const d=availabilityDate,meta=availabilityDayInfo(d),blocks=dayBlocks(d),past=d<state.today,canCreate=!past&&!meta.blocked;
    return '<article class="card availability-agenda stack"><div class="row between"><div><h2>'+esc(dateLabel(d))+'</h2><p class="muted small">My slots ('+meta.slots.length+')</p></div>'+(canCreate?button("Create slot","create_slot",0,""):'')+'</div><div class="row availability-counts"><span class="event-label tone-green">'+meta.free+' available</span><span class="event-label tone-amber">'+meta.reserved+' reserved</span>'+(meta.completed?'<span class="event-label tone-blue">'+meta.completed+' completed</span>':'')+'</div>'+(meta.blocked?'<div class="warning"><strong>Unavailable</strong>'+blocks.map(u=>'<p>'+esc(u.reason||"Blocked period")+'</p>').join("")+'</div>':past?'<div class="info">Past date. View records only.</div>':'')+(meta.slots.length?meta.slots.map(availabilitySlotCard).join(""):empty(meta.blocked?"This date is blocked.":past?"No slots were published on this date.":"No slots published for this date."))+(meta.bookings.some(b=>selfActive(b))?'<div class="row">'+link("Review requests","requests")+link("Upcoming consultations","upcoming")+'</div>':'')+'<div class="row availability-links">'+(page==="slots"&&!past?link(meta.blocked?"Manage unavailability":"Mark unavailable","unavailable","?date="+d):page==="unavailable"?link("Manage slots","slots","?date="+d):'')+'</div></article>';
  }
  function slots(){
    initAvailability();
    return heading("Manage availability","Select a date to view, create or update consultation slots.",'<div class="row">'+button("Publish semester","publish_semester",0,"secondary")+button("Refresh","refresh")+'</div>')+'<div class="availability-layout">'+availabilityCalendar()+'<section class="stack">'+selectedAvailability()+'</section></div>';
  }
  function unavailabilityImpact(){
    if(!validDay(rangeFrom)||!validDay(rangeTo)||rangeTo<rangeFrom||rangeFrom<state.today)return '<div class="warning">Choose a valid date range from today onward.</div>';
    const affected=rangeAffected(rangeFrom,rangeTo);
    return affected.length?'<div class="warning"><strong>'+affected.length+' active '+(affected.length===1?"consultation":"consultations")+' affected</strong><p>Publishing this period will cancel these appointments and notify the students. Confirm below before publishing.</p></div>':'<div class="info">No active consultations in this range. Students will not be able to book the blocked dates.</div>';
  }
  function unavailability(){
    initAvailability();
    const announcements=state.unavailable;
    return heading("Unavailability","Choose dates to block and notify affected students.",'<div class="row">'+link("Manage slots","slots","?date="+availabilityDate)+button("Refresh","refresh")+'</div>')+'<div class="availability-layout"><section class="stack">'+availabilityCalendar()+selectedAvailability()+'</section><section class="stack"><article class="card"><h2>Block consultation dates</h2><p class="muted small">Choose the range on the calendar or enter the dates below.</p>'+form("unavailable_add",'<div class="fields">'+field("Start date","from","date",rangeFrom,'required min="'+state.today+'"')+field("End date","to","date",rangeTo,'required min="'+rangeFrom+'"')+'</div>'+textarea("Reason","reason",unavailableReason,"required maxlength=1000")+'<div id="unavailabilityImpact">'+unavailabilityImpact()+'</div><label class="check"><input type="checkbox" name="confirmCancel"> I understand that active appointments in this period will be cancelled and students notified.</label>',"Publish unavailability")+'</article><article class="card stack"><h2>Current announcements</h2>'+(announcements.length?announcements.map(u=>'<div class="availability-slot tone-red"><div class="row between"><strong>'+esc(dateLabel(u.startDate)+(u.startDate!==u.endDate?" – "+dateLabel(u.endDate):""))+'</strong>'+badge("UNAVAILABLE")+'</div><p>'+esc(u.reason)+'</p><div class="row">'+button("Show dates","show_block",u.unavailabilityID,"secondary small")+button("Remove announcement","remove_unavailable",u.unavailabilityID,"danger small")+'</div></div>').join(""):empty("No unavailability announcements."))+'</article></section></div>';
  }
  function shiftMonth(delta){const [y,m]=month.split("-").map(Number),d=new Date(y,m-1+delta,1);month=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");selectedDate="";searchDate="";const f=document.getElementById("searchDate");if(f)f.value="";renderFindContent();}
  function calendar(lect){
    const [y,m]=month.split("-").map(Number),first=new Date(y,m-1,1),daysCount=new Date(y,m,0).getDate(),offset=(first.getDay()+6)%7;
    let cells=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=>'<span class="cal-head">'+d+'</span>').join("")+"<span></span>".repeat(offset);
    const current=state.slots.filter(s=>id(s.lecturerID)===id(lect.userID)&&(!modeFilter||s.consultationType===modeFilter));
    for(let d=1;d<=daysCount;d++){const date=month+"-"+String(d).padStart(2,"0"),ss=current.filter(s=>s.date===date),blocked=state.unavailable.some(u=>id(u.lecturerID)===id(lect.userID)&&u.startDate<=date&&date<=u.endDate),cls=date<state.today?"past":blocked?"unavailable":ss.some(available)?"free":ss.some(x=>future(x))?"full":"";
      const visual={free:["green","Available"],full:["amber","Reserved"],unavailable:["red","Unavailable"],past:["slate","Past date"]}[cls]||["slate","No published slots"];
      cells+='<button type="button" class="cal-day '+cls+' '+(date===selectedDate?"selected":"")+'" data-click="day" data-value="'+date+'" aria-pressed="'+(date===selectedDate)+'" aria-label="'+esc(dateLabel(date)+", "+visual[1])+'" '+(date<state.today?"disabled":"")+'><span class="cal-number">'+d+'</span>'+(cls&&cls!=="past"?calendarMark(visual[0],visual[1]):'<span class="cal-empty-mark" aria-hidden="true">–</span>')+'</button>';
    }
    return '<article class="card"><div class="row between"><div class="person-heading">'+avatar(lect.userID,"avatar-medium")+'<div><h2>'+esc(lect.name)+'</h2><p class="muted small">'+esc(office(lect))+'</p></div></div><div class="row">'+button("View profile","person_profile",lect.userID)+button("All dates","day",0,"secondary","")+'</div>'+'</div><div class="row between" style="margin-top:18px">'+button("‹","month",0,"secondary","-1")+'<strong>'+first.toLocaleDateString("en-MY",{month:"long",year:"numeric"})+'</strong>'+button("›","month",0,"secondary","1")+'</div><div class="calendar">'+cells+'</div>'+calendarLegend([["green","Available"],["amber","Reserved"],["red","Unavailable"],["slate","No published slots"]])+'</article>';
  }
  const lectList=()=>state.lecturers.filter(l=>!nameFilter||[l.name,l.department,office(l)].join(" ").toLowerCase().includes(nameFilter.toLowerCase()));
  function findContent(){
    const list=lectList(),selected=state.lecturers.find(x=>id(x.userID)===lecturerId);
    const filtered=selected?state.slots.filter(s=>id(s.lecturerID)===lecturerId&&future(s)&&(!selectedDate||s.date===selectedDate)&&(!searchDate||s.date===searchDate)&&(!modeFilter||s.consultationType===modeFilter)&&s.date.startsWith(month)): [];
    return '<section class="stack"><h2>Lecturers ('+list.length+')</h2>'+(list.length?list.map(l=>'<div class="lecturer-entry '+(id(l.userID)===lecturerId?"selected":"")+'"><button class="lecturer-select" type="button" data-click="lecturer" aria-pressed="'+(id(l.userID)===lecturerId)+'" data-id="'+id(l.userID)+'">'+avatar(l.userID,"avatar-medium")+'<span class="person-copy"><strong>'+esc(l.name)+'</strong><span class="muted small">'+esc(l.department)+'</span><span class="muted small">'+esc(office(l))+'</span></span></button><div class="lecturer-actions">'+button("View profile","person_profile",l.userID,"secondary small")+'</div></div>').join(""):empty("No matching lecturers."))+'</section><section class="stack">'+(selected?calendar(selected)+'<h2>'+esc(selectedDate?dateLabel(selectedDate):"Published availability")+'</h2>'+(filtered.length?filtered.map(s=>'<article class="card slot-card tone-'+tone(slotState(s))+'"><div class="row between"><h3>'+esc(dateTime(s))+'</h3>'+badge(slotState(s))+'</div><div>'+modeBadge(s.consultationType)+'</div><div class="row">'+(available(s)?link("Request consultation","request","?slotID="+id(s.slotID),""):s.status==="BOOKED"&&!Number(s.blocked)?button("Join waiting list","waitlist",s.slotID):'<span class="muted small">Not available</span>')+'</div></article>').join(""):empty("No published slots for this selection.")):'<div class="card empty">Choose a lecturer to view their calendar and available consultation times.</div>')+'</section>';
  }
  function renderFindContent(){const el=document.getElementById("findResults");if(el)el.innerHTML=findContent()}
  function find(){
    return heading("Find consultation","Search all lecturers, then select a date on their availability calendar.",button("Refresh","refresh"))+'<div class="card filter">'+field("Lecturer name or department","nameFilter","search",nameFilter,'placeholder="Search lecturers" id="nameFilter"')+field("Filter by date","searchDate","date",searchDate,'id="searchDate"')+select("Mode","modeFilter",[["","All modes"],...typeOpts],modeFilter)+'</div><div id="findResults" class="grid2">'+findContent()+'</div>';
  }
  function clashList(s){const day=new Date(s.date+"T00:00:00").toLocaleDateString("en-US",{weekday:"long"});return state.schedule.filter(c=>[day.toLowerCase(),day.slice(0,3).toLowerCase()].includes(String(c.dayOfWeek).toLowerCase())&&c.startTime<s.endTime&&c.endTime>s.startTime);}
  function request(){
    const s=state.slots.find(s=>id(s.slotID)===Number(params.get("slotID")));if(!s||!available(s))return heading("Request consultation","This slot is no longer available.",link("Find consultation","find"))+empty("Select another available slot.");
    const l=state.lecturers.find(l=>id(l.userID)===id(s.lecturerID))||{}, clashes=clashList(s);
    const canSplit=!Number(s.hasHistory)&&!Number(s.hasWaitlist);
    const start=time(s.startTime),end=time(s.endTime),min=Number(start.slice(0,2))*60+Number(start.slice(3,5)),max=Number(end.slice(0,2))*60+Number(end.slice(3,5));
    const defaultMin=Math.min(min+30,max),shortEnd=String(Math.floor(defaultMin/60)).padStart(2,"0")+":"+String(defaultMin%60).padStart(2,"0");
    const range=canSplit?'<div class="fields">'+field("Preferred start","requestedStart","time",start,'required min="'+start+'" max="'+end+'"')+field("Preferred end","requestedEnd","time",shortEnd,'required min="'+start+'" max="'+end+'"')+'</div><p class="muted small">Choose your preferred time inside the lecturer’s published availability.</p>':'<p class="info">This slot has existing history or a waiting list. Its published time is fixed.</p>';
    return heading("Request consultation","Submit a request for lecturer approval.",link("Back to calendar","find","?lecturer="+id(s.lecturerID)))+'<div class="grid2"><article class="card stack"><div class="person-heading">'+avatar(l.userID,"avatar-medium")+'<div><h2>'+esc(l.name)+'</h2>'+button("View profile","person_profile",l.userID,"secondary small")+'</div></div><p>'+esc(dateTime(s))+'</p><div>'+modeBadge(s.consultationType)+'</div><p class="muted">'+esc(s.consultationType==="Online"?"Meeting link will appear after approval.":office(l))+'</p><div id="clashInfo" class="'+(clashes.length?"warning":"info")+'">'+(clashes.length?'<strong>Possible schedule clash</strong><p>'+clashes.map(c=>esc(c.courseCode+" · "+time(c.startTime)+"–"+time(c.endTime))).join("<br>")+'</p>':'No class clash found in your saved schedule.')+'</div></article><article class="card"><h2>Your consultation topic</h2>'+form("book",hidden("slotID",s.slotID)+range+textarea("Reason / topic","reason","","required maxlength=2000")+textarea("Questions for the lecturer (optional)","question","","maxlength=4000")+field("Material link (optional)","materialLink","url","","maxlength=255")+'<div id="clashConfirm"><label class="check"><input name="acceptClash" type="checkbox"> I acknowledge any class clash for my selected time.</label>'+textarea("Schedule clash note (required if a clash exists)","clashNote","","maxlength=1000")+'</div>',"Confirm consultation request")+'</article></div>';
  }
  function updateRequestClash(){
    if(page!=="request"||!state)return;
    const handled=state.slots.find(s=>id(s.slotID)===Number(params.get("slotID")));
    const box=document.getElementById("clashInfo"),confirmBox=document.getElementById("clashConfirm");
    if(!handled||!box||!confirmBox)return;
    const start=document.querySelector('[name=requestedStart]')?.value,end=document.querySelector('[name=requestedEnd]')?.value;
    const s={...handled,startTime:start?start+":00":handled.startTime,endTime:end?end+":00":handled.endTime};
    const clashes=clashList(s);box.className=clashes.length?"warning":"info";
    box.innerHTML=clashes.length?'<strong>Schedule clash detected</strong><p>'+clashes.map(c=>esc(c.courseCode+" · "+time(c.startTime)+"–"+time(c.endTime))).join("<br>")+'</p>':"No class clash found for this time in your saved schedule.";
    confirmBox.querySelector('[name=acceptClash]').required=clashes.length>0;
    confirmBox.querySelector('[name=clashNote]').required=clashes.length>0;
  }
  function bookingCard(b,actions=true){
    const who=lecturer()?b.studentName:b.lecturerName;
    let buttons="";
    if(actions){
      if(lecturer()&&b.status==="PENDING")buttons+=button("Approve","decision",b.bookingID,"success","approve")+button("Reject","reason",b.bookingID,"danger","reject");
      if(selfActive(b))buttons+=button("Cancel","reason",b.bookingID,"danger","cancel");
      if(["PENDING","APPROVED"].includes(b.status))buttons+=button("Propose another time","propose",b.bookingID);
      if((lecturer()&&b.status==="RESCHEDULE_REQUESTED")||(!lecturer()&&b.status==="PROPOSED"))buttons+=button("Accept proposal","decision",b.bookingID,"success","accept_proposal")+button("Decline proposal","decision",b.bookingID,"secondary","decline_proposal");
      if(lecturer()&&b.status==="APPROVED")buttons+=button("Mark completed","decision",b.bookingID,"informative","complete");
      if(b.status==="APPROVED"||b.status==="COMPLETED")buttons+=button("Add to calendar","ics",b.bookingID);
      if(b.status==="APPROVED"&&b.consultationType==="Face-to-face"&&!Number(b.isPresent))buttons+=button(lecturer()?"Confirm attendance":b.checkInMethod==="MANUAL_REQUEST"?"Check-in requested":"Request manual check-in","checkin",b.bookingID);
      if(!lecturer()&&b.status==="COMPLETED"&&!b.rating)buttons+=button("Give feedback","feedback",b.bookingID);
      if(lecturer()&&(b.studentQuestion||b.reason)&&!["REJECTED","CANCELLED"].includes(b.status))buttons+=button("Reply / preparation","reply",b.bookingID);
    }
    const proposed=b.proposedDate&&b.proposedTime?'<div class="info">Proposed time: '+esc(dateLabel(b.proposedDate)+" · "+time(b.proposedTime))+'</div>':'';
    const meeting=urlSafe(b.meetingLink);
    const personID=lecturer()?b.studentID:b.lecturerID;
    return '<article class="card booking-card tone-'+tone(b.status)+'"><div class="row between"><div class="person-heading">'+avatar(personID,"avatar-medium")+'<div><h3>'+esc(who)+'</h3><button class="text-action" type="button" data-click="person_profile" data-id="'+id(personID)+'">View profile</button></div></div>'+badge(b.status)+'</div><div class="row"><p>'+esc(dateTime(b))+'</p>'+modeBadge(b.consultationType)+'</div><p class="note">'+esc(b.reason||"No topic")+'</p><p class="muted small">Booking #'+id(b.bookingID)+' · '+(b.consultationType==="Face-to-face"?esc(office(b)):meeting?'<a href="'+meeting+'" target="_blank" rel="noopener noreferrer">Join online meeting</a>':"Online meeting link after approval")+'</p>'+proposed+(b.cancelReason?'<div class="warning">'+esc(b.cancelReason)+'</div>':'')+(b.studentQuestion?'<p class="note"><strong>Question:</strong> '+esc(b.studentQuestion)+'</p>':'')+(b.lecturerResponse?'<p class="note"><strong>Lecturer reply:</strong> '+esc(b.lecturerResponse)+'</p>':'')+(b.preparationInstructions?'<p class="note"><strong>Preparation:</strong> '+esc(b.preparationInstructions)+'</p>':'')+(urlSafe(b.materialLink)?'<a href="'+urlSafe(b.materialLink)+'" target="_blank" rel="noopener noreferrer">Open consultation material</a>':'')+(Number(b.isPresent)?'<span class="badge approved">Checked in</span>':b.checkInMethod==="MANUAL_REQUEST"?'<span class="badge pending">Manual check-in awaiting confirmation</span>':'')+(b.rating?'<p><strong>Feedback:</strong> '+esc(b.rating)+'/5 · '+esc(b.feedbackComment||"")+'</p>':'')+(!lecturer()&&page!=="details"?'<div class="row">'+link("View details","details","?bookingID="+id(b.bookingID))+'</div>':'')+(buttons?'<div class="row action-panel">'+buttons+'</div>':'')+'</article>';
  }
  function bookingList(){
    let list=state.bookings;
    const isHistory=page==="lectHist"||page==="studHist",requests=page==="requests",upcoming=page==="upcoming";
    const title=isHistory?"History & feedback":requests?"Booking requests":upcoming?"Upcoming consultations":"My bookings";
    if(isHistory)list=list.filter(b=>!selfActive(b));else if(requests)list=list.filter(b=>["PENDING","PROPOSED","RESCHEDULE_REQUESTED"].includes(b.status));else if(upcoming)list=list.filter(b=>b.status==="APPROVED");else if(bookingsFilter!=="all")list=list.filter(b=>b.status===bookingsFilter);
    return heading(title,requests?"Review requests from your students.":isHistory?"Past appointments, outcomes and feedback.":"Track consultation status and appointment details.",button("Refresh","refresh"))+(!isHistory&&!requests&&!upcoming?'<div class="card filter">'+select("Status","bookingFilter",[["all","All bookings"],["PENDING","Pending"],["APPROVED","Approved"],["PROPOSED","Proposed"],["RESCHEDULE_REQUESTED","Reschedule requested"],["COMPLETED","Completed"],["CANCELLED","Cancelled"],["REJECTED","Rejected"]],bookingsFilter)+'</div>':'')+'<div class="stack">'+(list.length?list.map(b=>bookingCard(b)).join(""):empty("No consultations to display."))+'</div>'+(!lecturer()&&page==="bookings"&&state.waiting.length?'<h2>Waiting list</h2>'+state.waiting.map(w=>'<article class="card row between"><div><strong>'+esc(w.lecturerName)+'</strong><p>'+esc(dateLabel(w.date)+" · "+time(w.startTime))+'</p></div>'+badge(w.status)+'</article>').join(""):'');
  }
  function bookingDetails(){
    const b=state.bookings.find(b=>id(b.bookingID)===Number(params.get("bookingID")));
    return heading("Appointment details","Review your confirmed or pending consultation.",link("Back to bookings","bookings"))+(b?bookingCard(b):empty("Booking not found. Open My bookings and select an appointment."));
  }
  const personDetails=info=>'<dl class="detail-list">'+info.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v??"—").replace(/^$/,"—")+'</dd></div>').join("")+'</dl>';
  function showPerson(userID){
    // Visible data is already scoped on the server to this user's directory or bookings.
    if(userID===id(state.profile.userID)){location.href=href(profilePage());return;}
    let name,details,type;
    if(lecturer()){
      const b=state.bookings.find(b=>id(b.studentID)===userID);
      if(!b)return;
      name=b.studentName;type="Student";
      details=[["Programme",b.studentProgram],["Year of study",b.studentYear],["Subjects",b.studentSubjects]];
    }else{
      const l=state.lecturers.find(l=>id(l.userID)===userID)||state.bookings.find(b=>id(b.lecturerID)===userID);
      if(!l)return;
      name=l.name||l.lecturerName;type="Lecturer";
      details=[["Department",l.department],["Office",office(l)],["Location details",l.locationDetails]];
    }
    modal("Profile",'<div class="person-profile stack"><div class="person-heading">'+avatar(userID,"avatar-xl")+'<div><h2>'+esc(name)+'</h2><span class="badge role-label">'+type+'</span></div></div>'+personDetails(details)+(!lecturer()?'<div class="row">'+link("View availability","find","?lecturer="+userID)+'</div>':'')+'</div>');
  }
  function myEvents(date){
    const events=[];
    for(const b of state.bookings.filter(b=>b.date===date&&!["CANCELLED","REJECTED"].includes(b.status))){
      events.push({key:"b"+b.bookingID,title:(lecturer()?b.studentName:b.lecturerName)||"Consultation",status:b.status,start:time(b.startTime),end:time(b.endTime),detail:b.consultationType});
    }
    if(lecturer()){
      for(const s of state.slots.filter(s=>s.date===date&&s.status==="AVAILABLE")){
        events.push({key:"s"+s.slotID,title:"Consultation slot",status:Number(s.blocked)?"BLOCKED":!future(s)?"PAST":Number(s.overlapsBooking)?"BOOKED":"AVAILABLE",start:time(s.startTime),end:time(s.endTime),detail:s.consultationType});
      }
      for(const u of state.unavailable.filter(u=>u.startDate<=date&&u.endDate>=date))events.push({key:"u"+u.unavailabilityID,title:"Unavailable",status:"UNAVAILABLE",start:"",end:"",detail:u.reason||"All day"});
    }else{
      const day=new Date(date+"T00:00:00").toLocaleDateString("en-US",{weekday:"long"}).toLowerCase();
      for(const c of state.schedule.filter(c=>[day,day.slice(0,3)].includes(String(c.dayOfWeek).toLowerCase())))events.push({key:"c"+c.scheduleID,title:c.courseCode,status:"CLASS",start:time(c.startTime),end:time(c.endTime),detail:"Class schedule"});
    }
    return events.sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title));
  }
  function shiftProfileMonth(delta){
    const [y,m]=profileMonth.split("-").map(Number),d=new Date(y,m-1+delta,1);
    profileMonth=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");profileDate=profileMonth===state.today.slice(0,7)?state.today:profileMonth+"-01";render();
  }
  function ownCalendar(){
    const [y,m]=profileMonth.split("-").map(Number),first=new Date(y,m-1,1),count=new Date(y,m,0).getDate(),offset=(first.getDay()+6)%7;
    let cells=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d=>'<span class="cal-head">'+d+'</span>').join("")+"<span></span>".repeat(offset);
    for(let day=1;day<=count;day++){
      const date=profileMonth+"-"+String(day).padStart(2,"0"),events=myEvents(date),types=[...new Set(events.map(e=>tone(e.status)))];
      const priority=["red","amber","green","blue","purple","slate"];
      types.sort((a,b)=>priority.indexOf(a)-priority.indexOf(b));
      const names=events.map(e=>label(e.status));
      cells+='<button type="button" class="profile-day '+(types.length===1?"has-event tone-"+types[0]+" ":"")+(date===profileDate?"selected ":"")+(date===state.today?"today":"")+'" data-click="profile_day" data-value="'+date+'" aria-pressed="'+(date===profileDate)+'" aria-label="'+esc(dateLabel(date)+", "+events.length+(events.length===1?" event":" events")+(names.length?": "+[...new Set(names)].join(", "):""))+'"><span class="cal-number">'+day+'</span><span class="calendar-markers" aria-hidden="true">'+types.slice(0,3).map(t=>calendarMark(t)).join("")+(types.length>3?'<span class="cal-status tone-slate cal-more" title="'+esc(types.slice(3).map(t=>calendarMarks[t].name).join(", "))+'">+'+(types.length-3)+'</span>':'')+'</span></button>';
    }
    const events=myEvents(profileDate);
    const legend=[["green","Available / approved"],["amber","Pending / reserved"],["blue","Completed"],...(lecturer()?[["red","Unavailable"],["slate","Past slots"]]:[["purple","Classes"]])];
    return '<article class="card profile-calendar"><div class="row between"><h2>My calendar</h2>'+button("Today","profile_today",0,"secondary small")+'</div><p class="muted small">'+(lecturer()?"Consultations, published slots and unavailability.":"Consultation bookings and your saved weekly class schedule.")+'</p><div class="calendar-toolbar">'+button("Previous","profile_month",0,"secondary small","-1")+'<strong>'+esc(first.toLocaleDateString("en-MY",{month:"long",year:"numeric"}))+'</strong>'+button("Next","profile_month",0,"secondary small","1")+'</div><div class="calendar profile-month">'+cells+'</div>'+calendarLegend(legend)+'<div class="calendar-agenda"><h3>'+esc(dateLabel(profileDate))+'</h3>'+(events.length?events.map(e=>'<div class="agenda-event tone-'+tone(e.status)+'"><div><strong>'+esc(e.title)+'</strong><p class="muted small">'+esc([e.start?e.start+"–"+e.end:"All day",e.detail].filter(Boolean).join(" · "))+'</p></div>'+badge(e.status)+'</div>').join(""):empty("No scheduled events on this day."))+'</div></article>';
  }
  function scheduleSection(edit=false){
    const sorted=[...state.schedule].sort((a,b)=>days.indexOf(a.dayOfWeek)-days.indexOf(b.dayOfWeek)||a.startTime.localeCompare(b.startTime));
    return '<article class="card stack"><div class="row between"><h2>Weekly class schedule</h2>'+(edit?'':'<a class="text-action" href="'+href(profilePage(),"?mode=edit#schedule")+'">Edit schedule</a>')+'</div>'+(sorted.length?sorted.map(c=>'<div class="agenda-event tone-purple"><div><strong>'+esc(c.courseCode)+'</strong><p class="muted small">'+esc(c.dayOfWeek+" · "+time(c.startTime)+"–"+time(c.endTime))+'</p></div>'+(edit?button("Remove","remove_schedule",c.scheduleID,"danger small"):badge("CLASS"))+'</div>').join(""):empty("No classes saved."))+(edit?'<div id="schedule"><h3>Add a class</h3>'+form("schedule_add",field("Course code","courseCode","text","","required maxlength=50")+select("Day","dayOfWeek",days.map(d=>[d,d]),"Monday")+'<div class="fields">'+field("Start","startTime","time","","required")+field("End","endTime","time","","required")+'</div>',"Add class")+'</div>':'')+'</article>';
  }
  function profile(){
    const p=state.profile, info=lecturer()?[["Staff ID",p.staffID],["Department",p.department],["Office",office(p)],["Location details",p.locationDetails]]:[["Matric number",p.matricNo],["Programme",p.program],["Year of study",p.yearOfStudy],["Subjects",p.subjects]];
    if(!profileEditing){
      return heading("My profile","",link("Edit profile",profilePage(),"?mode=edit",""))+'<div class="profile-layout"><section class="stack"><article class="card profile-identity stack"><div class="profile-banner"></div><div class="profile-id-content">'+avatar(p.userID,"avatar-xl")+'<div><h2>'+esc(p.name)+'</h2><span class="badge role-label">'+(lecturer()?"Lecturer":"Student")+'</span></div></div>'+personDetails([["Email",p.email],...info])+'</article>'+(!lecturer()?scheduleSection():'')+'</section><section class="stack">'+ownCalendar()+'</section></div>';
    }
    const photoForm=state.photosEnabled?'<p class="muted small">Choose a JPG, PNG or WebP image. It will be cropped to a square. Your photo is visible '+(lecturer()?"to students browsing lecturers.":"to lecturers associated with your bookings.")+'</p><form class="form" data-form="profile_photo_save"><label>Choose photo<input name="profilePhoto" type="file" accept="image/jpeg,image/png,image/webp" required></label><p id="photoError" class="warning" hidden></p><button type="submit" class="btn">Save photo</button></form>'+(state.photoVersions?.[id(p.userID)]?button("Remove photo","remove_photo",0,"danger"):'' ):'<p class="warning">Profile photo uploads require database migration 001. You can still edit the rest of your profile.</p>';
    return heading("Edit profile","",link("Back to profile",profilePage()))+'<div class="profile-layout"><section class="stack"><article class="card stack"><h2>Profile photo</h2><div class="photo-editor">'+avatar(p.userID,"avatar-xl avatar-preview")+'<div><strong>'+esc(p.name)+'</strong><p class="muted small">'+(lecturer()?"Lecturer":"Student")+'</p></div></div>'+photoForm+'</article>'+(!lecturer()?scheduleSection(true):'')+'</section><article class="card"><h2>Personal information</h2><p class="muted small">'+esc(lecturer()?"Staff ID: "+(p.staffID||"—"):"Matric number: "+(p.matricNo||"—"))+' · Account ID is read-only.</p>'+form("profile_save",field("Full name","name","text",p.name,'required maxlength=120')+field("Email","email","email",p.email,'required maxlength=150')+(lecturer()?field("Department","department","text",p.department,'required maxlength=120')+field("Office building","officeBuilding","text",p.officeBuilding,'maxlength=100')+'<div class="fields">'+field("Office floor","officeFloor","text",p.officeFloor,'maxlength=50')+field("Room number","roomNumber","text",p.roomNumber,'maxlength=50')+'</div>'+textarea("Location details","locationDetails",p.locationDetails,'maxlength=255'):field("Programme","program","text",p.program,'required maxlength=120')+field("Year of study","yearOfStudy","number",p.yearOfStudy,'required min=1 max=8')+textarea("Subjects","subjects",p.subjects,'maxlength=4000')),"Save changes")+'</article></div>';
  }
  async function preparePhoto(file){
    if(!file||!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Choose a JPG, PNG or WebP image.");
    if(file.size>10*1024*1024)throw new Error("Choose an image smaller than 10 MB.");
    const u=URL.createObjectURL(file);
    try{
      const img=new Image();img.src=u;await img.decode();
      const w=img.naturalWidth,h=img.naturalHeight;
      if(!w||!h||w*h>40000000)throw new Error("This image is too large. Choose a smaller image.");
      const size=Math.min(w,h),canvas=document.createElement("canvas");canvas.width=512;canvas.height=512;
      const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Image processing is unavailable in this browser.");
      ctx.fillStyle="#fff";ctx.fillRect(0,0,512,512);ctx.drawImage(img,(w-size)/2,(h-size)/2,size,size,0,0,512,512);
      return canvas.toDataURL("image/jpeg",.87);
    }finally{URL.revokeObjectURL(u);}
  }
  async function previewPhoto(input){
    const img=document.querySelector(".avatar-preview"),error=document.getElementById("photoError"),file=input.files?.[0];
    if(!img||!error)return;
    error.hidden=true;
    if(!file){img.src=photoURL(state.profile.userID);return;}
    try{const data=await preparePhoto(file);if(input.files[0]===file&&input.isConnected)img.src=data;}
    catch(e){if(input.files[0]===file&&input.isConnected){error.textContent=e.message;error.hidden=false;input.value="";img.src=photoURL(state.profile.userID);}}
  }
  async function savePhoto(f){
    if(photoBusy||busy)return;photoBusy=true;
    const btn=f.querySelector('button[type=submit]'),error=f.querySelector("#photoError");document.querySelectorAll("button[type=submit]").forEach(x=>x.disabled=true);error.hidden=true;
    const input=f.elements.namedItem("profilePhoto");input.disabled=true;
    try{const data=await preparePhoto(input.files?.[0]);await mutate({action:"profile_photo_save",photo:data.split(",")[1]});}
    catch(e){error.textContent=e.message;error.hidden=false;}
    finally{btn.disabled=false;input.disabled=false;photoBusy=false;document.querySelectorAll("button[type=submit]").forEach(x=>x.disabled=false);}
  }
  function notifications(){
    const ns=state.notifications.filter(n=>!unreadOnly||!Number(n.isRead));
    return heading("Notifications","Updates from your consultation activity.",button("Mark all as read","read",0,"secondary"))+'<div class="row">'+button(unreadOnly?"Show all":"Unread only","toggle_unread")+button("Refresh","refresh")+'</div><div class="stack">'+(ns.length?ns.map(n=>'<article class="card notice-card tone-'+notificationTone(n.type)+' '+(!Number(n.isRead)?"unread":"")+'"><div class="row between"><span class="event-label tone-'+notificationTone(n.type)+'">'+esc(label(n.type||"Notification"))+'</span><span class="muted small">'+esc(stamp(n.createdAt))+'</span></div><p>'+esc(n.message)+'</p>'+(!Number(n.isRead)?'<div class="row">'+button("Mark as read","read",n.notificationID,"secondary")+'</div>':'')+'</article>').join(""):empty("No notifications to display."))+'</div>';
  }
  function checkin(){
    const bs=state.bookings.filter(b=>b.status==="APPROVED"&&b.consultationType==="Face-to-face");
    return heading("Check-in","Manual attendance confirmation is available for approved face-to-face consultations.",link("My bookings","bookings"))+'<div class="info">Check-in opens 15 minutes before your appointment. QR scanning is not enabled in this build; your lecturer can confirm your attendance manually.</div><div class="stack">'+(bs.length?bs.map(b=>bookingCard(b)).join(""):empty("No approved face-to-face consultations."))+'</div>';
  }
  function render(){
    renderHeader();let html="";
    switch(page){
      case "lectHome":case "studHome":html=dashboard();break;case "slots":html=slots();break;case "find":html=find();break;case "request":html=request();break;
      case "requests":case "upcoming":case "bookings":case "lectHist":case "studHist":html=bookingList();break;case "details":html=bookingDetails();break;
      case "unavailable":html=unavailability();break;case "lectProfile":case "studProfile":html=profile();break;case "notifications":html=notifications();break;case "checkin":html=checkin();break;default:html=empty("Page not available.");
    }
    app.innerHTML='<div class="page">'+html+'</div>';if(page==="request")updateRequestClash();if(profileEditing&&location.hash==="#schedule")document.getElementById("schedule")?.scrollIntoView();

  }
  function modal(title,html){
    dialog.innerHTML='<div class="row between"><h2>'+esc(title)+'</h2>'+button("Close","close_modal",0,"secondary")+'</div><p class="warning dialog-error" hidden></p>'+html;dialog.showModal();
  }
  function exportICS(b){
    const clean=s=>String(s??"").replace(/\\/g,"\\\\").replace(/\r?\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
    const date=b.date.replaceAll("-",""),st=b.startTime.replaceAll(":","").padEnd(6,"0"),en=b.endTime.replaceAll(":","").padEnd(6,"0"),dt=new Date().toISOString().replace(/[-:]/g,"").split(".")[0]+"Z";
    const text=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Consultly//EN","BEGIN:VEVENT","UID:consultly-"+id(b.bookingID)+"@consultly","DTSTAMP:"+dt,"DTSTART:"+new Date(b.date+"T"+b.startTime+"+08:00").toISOString().replace(/[-:]/g,"").split(".")[0]+"Z","DTEND:"+new Date(b.date+"T"+b.endTime+"+08:00").toISOString().replace(/[-:]/g,"").split(".")[0]+"Z","SUMMARY:"+clean("Consultation with "+(lecturer()?b.studentName:b.lecturerName)),"DESCRIPTION:"+clean(b.reason),"LOCATION:"+clean(b.consultationType==="Online"?b.meetingLink:office(b)),"END:VEVENT","END:VCALENDAR",""].join("\r\n");
    const u=URL.createObjectURL(new Blob([text],{type:"text/calendar;charset=utf-8"}));const a=document.createElement("a");a.href=u;a.download="consultation-"+id(b.bookingID)+".ics";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
  }
  document.addEventListener("submit",e=>{
    const f=e.target.closest("form[data-form]");if(!f)return;e.preventDefault();
    if(f.dataset.form==="profile_photo_save"){savePhoto(f);return;}if(photoBusy)return;
    const payload=Object.fromEntries(new FormData(f));payload.action=f.dataset.form;
    mutate(payload);
  });
  document.addEventListener("click",e=>{
    const b=e.target.closest("[data-click]");if(!b)return;e.preventDefault();const a=b.dataset.click,n=id(b.dataset.id),v=b.dataset.value;
    const booking=()=>state.bookings.find(b=>id(b.bookingID)===n);
    switch(a){
      case "refresh":reload().then(()=>report("Latest data loaded.")).catch(e=>report(e.message,true));break;
      case "logout":mutate({action:"logout"});break;
      case "edit_slot":openSlotEditor(n);break;
      case "create_slot":openSlotEditor();break;
      case "publish_semester":openSemesterPublish();break;
      case "availability_day":selectAvailabilityDay(v);break;
      case "availability_month":shiftAvailabilityMonth(Number(v));break;
      case "availability_today":selectAvailabilityDay(state.today);break;
      case "availability_range":rangePicking=!rangePicking;rangeAnchor="";render();break;
      case "show_block":{const u=state.unavailable.find(x=>id(x.unavailabilityID)===n);if(u){rangePicking=false;rangeAnchor="";setAvailabilityDate(u.startDate);render();}break;}
      case "remove_slot":if(confirm("Remove this unused slot?"))mutate({action:"slot_remove",slotID:n});break;
      case "lecturer":lecturerId=n;selectedDate=searchDate||"";if(searchDate)month=searchDate.slice(0,7);renderFindContent();break;
      case "month":shiftMonth(Number(v));break;
      case "profile_month":shiftProfileMonth(Number(v));break;
      case "profile_day":profileDate=v;render();break;
      case "profile_today":profileMonth=state.today.slice(0,7);profileDate=state.today;render();break;
      case "person_profile":showPerson(n);break;
      case "remove_photo":if(confirm("Remove your profile photo? Ollie will become your default avatar again."))mutate({action:"profile_photo_remove"});break;
      case "day":selectedDate=v;searchDate="";const input=document.getElementById("searchDate");if(input)input.value="";renderFindContent();break;
      case "waitlist":mutate({action:"waitlist",slotID:n});break;
      case "decision":if(["complete","accept_proposal","decline_proposal"].includes(v)&&!confirm("Confirm this action?"))return;mutate({action:"decision",bookingID:n,decision:v});break;
      case "reason":modal(v==="reject"?"Reject request":"Cancel consultation",form("decision",hidden("bookingID",n)+hidden("decision",v)+textarea("Reason","reason","","required maxlength=1000"),"Confirm "+v));break;
      case "propose":{
        const o=booking(), alternatives=state.slots.filter(s=>id(s.lecturerID)===id(o.lecturerID)&&id(s.slotID)!==id(o.slotID)&&available(s));
        modal("Propose another time",alternatives.length?form("decision",hidden("bookingID",n)+hidden("decision","propose")+select("Alternative published slot","slotID",alternatives.map(s=>[s.slotID,dateTime(s)+" · "+s.consultationType])),"Send proposal"):empty("No alternative available slots for this lecturer."));break;}
      case "reply":{const o=booking();modal("Reply to student",form("agenda_reply",hidden("bookingID",n)+textarea("Your reply","reply",o.lecturerResponse||"","required maxlength=4000")+textarea("Preparation instructions","preparation",o.preparationInstructions||"","maxlength=4000")+field("Material link (optional)","materialLink","url","","maxlength=255"),"Send reply"));break;}
      case "feedback":modal("Give feedback",form("feedback",hidden("bookingID",n)+select("Rating","rating",[[5,"5 — Excellent"],[4,"4 — Good"],[3,"3 — Satisfactory"],[2,"2 — Fair"],[1,"1 — Poor"]],5)+textarea("Comment (optional)","comment","","maxlength=2000"),"Submit feedback"));break;
      case "ics":if(booking())exportICS(booking());break;
      case "checkin":mutate({action:"checkin",bookingID:n});break;
      case "remove_unavailable":if(confirm("Remove this announcement? Previously cancelled bookings stay cancelled."))mutate({action:"unavailable_remove",id:n});break;
      case "remove_schedule":if(confirm("Remove this class from your schedule?"))mutate({action:"schedule_remove",id:n});break;
      case "read":mutate({action:"notification_read",id:n});break;
      case "toggle_unread":unreadOnly=!unreadOnly;render();break;
      case "close_modal":dialog.close();break;
    }
  });
  document.addEventListener("input",e=>{
    if(e.target.name==="nameFilter"){nameFilter=e.target.value;renderFindContent();}
    if(page==="unavailable"&&e.target.name==="reason"&&e.target.closest('[data-form="unavailable_add"]'))unavailableReason=e.target.value;
  });
  document.addEventListener("change",e=>{
    if(e.target.name==="profilePhoto"){previewPhoto(e.target);return;}
    if(page==="unavailable"&&["from","to"].includes(e.target.name)&&e.target.closest('[data-form="unavailable_add"]')){
      if(e.target.name==="from"){rangeFrom=e.target.value;if(!validDay(rangeTo)||rangeTo<rangeFrom)rangeTo=rangeFrom;setAvailabilityDate(rangeFrom);}
      else{rangeTo=e.target.value;if(validDay(rangeTo))setAvailabilityDate(rangeTo);}
      rangePicking=false;rangeAnchor="";render();return;
    }
    if(["requestedStart","requestedEnd"].includes(e.target.name))updateRequestClash();
    if(e.target.name==="modeFilter"){modeFilter=e.target.value;renderFindContent();}
    if(e.target.name==="searchDate"){searchDate=e.target.value;selectedDate=searchDate;if(searchDate)month=searchDate.slice(0,7);renderFindContent();}
    if(e.target.name==="bookingFilter"){bookingsFilter=e.target.value;render();}
  });
  document.addEventListener("click",e=>{if(!e.target.closest("details"))document.querySelectorAll("details[open]").forEach(d=>d.open=false);});
  document.addEventListener("error",e=>{
    const img=e.target;if(img?.matches?.("img[data-avatar]")&&!img.dataset.fallback){img.dataset.fallback="1";img.src=fallbackAvatar;}
  },true);
  reload().catch(e=>{app.innerHTML='<div class="page">'+heading("Unable to load Consultly","Please check your connection.")+empty(e.message)+'<div class="row"><a class="btn secondary" href="'+root+'login.html">Back to login</a><button class="btn" data-click="refresh">Retry</button></div></div>';});
})();
