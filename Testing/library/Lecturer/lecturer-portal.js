/* Shared lecturer shell. Existing page scripts remain independent. */
(() => {
  "use strict";
  const paths = {
    bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    user:'<circle cx="12" cy="8" r="3.3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
    'chevron-down':'<path d="m6 9 6 6 6-6"/>',
    'chevron-right':'<path d="m9 6 6 6-6 6"/>',
    'arrow-up-right':'<path d="M7 17 17 7M7 7h10v10"/>',
    inbox:'<path d="M4 4h16l2 10v6H2v-6zM2 14h6l2 3h4l2-3h6"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
    'calendar-x':'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 4 6 4m0-4-6 4"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
    'check-circle':'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    edit:'<path d="m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4"/>',
    logout:'<path d="M10 4H4v16h6M9 12h12m-4-4 4 4-4 4"/>'
  };
  const icon = name => '<svg class="lp-icon'+(name==='chevron-down'?' lp-chevron':'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||'')+'</svg>';
  const $ = id => document.getElementById(id);
  const page = document.body.dataset.lecturerPage;
  const group = ['requests','upcoming'].includes(page) ? 'consultations' : ['slots','unavailability'].includes(page) ? 'availability' : page;
  const nav = [
    ['home','Home','lecturerDashboard.html'],
    ['consultations','Consultations','LecturerBookingRequest.html'],
    ['availability','Availability','LecturerManageSlot.html'],
    ['history','History & Feedback','historyAndFeedbackLect.html']
  ];
  const escapeAttribute = value => String(value).replace(/&/g,'&amp;').replace(/"/g,'&quot;');
  let account = null, csrf = null;
  $('lecturer-topbar').innerHTML = `
    <a class="lp-brand" href="lecturerDashboard.html"><img src="../ollie-profile-polished.svg" alt="" width="48" height="48"><span>Consultly<b>.</b></span></a>
    <nav class="lp-nav" aria-label="Lecturer navigation">${nav.map(([id,label,href])=>`<a href="${escapeAttribute(href)}"${group===id?' aria-current="page"':''}>${label}${id==='consultations'?'<span class="lp-count" id="lp-pending-badge" hidden></span>':''}</a>`).join('')}</nav>
    <div class="lp-actions">
      <div class="lp-dropwrap">
        <button class="lp-bell" id="lp-bell" type="button" aria-label="Notifications" aria-expanded="false" aria-controls="lp-notifications">${icon('bell')}<span class="lp-count" id="lp-notif-badge" hidden></span></button>
        <section class="lp-dropdown lp-notifications" id="lp-notifications" hidden aria-label="Notifications">
          <div class="lp-dropdown-title"><h2>Notifications</h2><button class="lp-text-button" type="button" id="lp-mark-read" hidden>Mark all read</button></div>
          <div class="lp-notice-list" id="lp-notice-list" aria-live="polite"><p class="lp-empty">Loading notifications…</p></div>
        </section>
      </div>
      <div class="lp-dropwrap">
        <button class="lp-user" id="lp-user" type="button" aria-label="Lecturer account" aria-expanded="false" aria-controls="lp-account-menu"><span class="lp-avatar">${icon('user')}<img id="lp-avatar-photo" alt="" hidden></span><span class="lp-user-role">Lecturer</span>${icon('chevron-down')}</button>
        <section class="lp-dropdown" id="lp-account-menu" hidden aria-label="Account options">
          <div class="lp-dropdown-title"><div><h2 id="lp-account-name">Hi, Lecturer</h2><p id="lp-account-email"></p></div></div>
          <a class="lp-menu-item" href="profileAndOfficeLect.html">${icon('user')} View profile</a>
          <a class="lp-menu-item" href="profileAndOfficeLect.html#profile-office-form">${icon('edit')} Edit profile</a>
          <button class="lp-menu-item lp-danger" id="lp-logout" type="button">${icon('logout')} Log out</button>
          <p id="lp-account-error" role="status" class="lp-empty" hidden></p>
        </section>
      </div>
    </div>`;
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
  function setOpen(button, panel, open){
    button.setAttribute('aria-expanded', String(open));
    panel.hidden=!open;
  }
  const menus = [[$('lp-bell'),$('lp-notifications')],[$('lp-user'),$('lp-account-menu')]];
  menus.forEach(([button,panel])=>button.addEventListener('click',()=>{
    const opening=panel.hidden;
    menus.forEach(([b,p])=>setOpen(b,p,false));
    setOpen(button,panel,opening);
  }));
  document.addEventListener('click',e=>{
    menus.forEach(([b,p])=>{if(!b.contains(e.target)&&!p.contains(e.target))setOpen(b,p,false);});
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape') menus.forEach(([b,p])=>{if(!p.hidden){setOpen(b,p,false);b.focus();}});
  });
  $('lp-avatar-photo').addEventListener('error',()=>{$('lp-avatar-photo').hidden=true;});
  function refreshPhoto(){
    const image=$('lp-avatar-photo');
    try {
      const photo=account&&localStorage.getItem('consultly_lecturer_photo_'+account.userId);
      if(photo && /^data:image\/(png|jpeg);base64,/i.test(photo)) {image.src=photo;image.hidden=false;}
      else {image.hidden=true;image.removeAttribute('src');}
    } catch(e){image.hidden=true;}
  }
  window.addEventListener('consultly:photo-change',refreshPhoto);
  window.addEventListener('storage',refreshPhoto);
  const dateFormatter = new Intl.DateTimeFormat('en-MY',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Kuala_Lumpur'});
  if($('lp-today')) {const now=new Date();$('lp-today').textContent=dateFormatter.format(now);$('lp-today').dateTime=now.toISOString();}
  function badge(el,value){const n=Number(value)||0;el.textContent=n>99?'99+':String(n);el.hidden=n<=0;}
  function textNode(tag,cls,value){const el=document.createElement(tag);if(cls)el.className=cls;el.textContent=value;return el;}
  function shortDate(v){return String(v||'').replace('T',' ').slice(0,16);}
  function clock(v){const [h,m]=String(v||'00:00').split(':').map(Number);return (h%12||12)+':'+String(m||0).padStart(2,'0')+(h>=12?' PM':' AM');}
  function renderSchedule(rows){
    const list=$('lp-schedule');if(!list)return;list.replaceChildren();
    if(!rows.length){list.append(textNode('p','lp-empty','No upcoming approved consultations.'));return;}
    rows.forEach(row=>{
      const item=document.createElement('article');item.className='lp-schedule-item';
      const date=new Date(row.date+'T12:00:00+08:00');
      const dateBox=document.createElement('span');dateBox.className='lp-schedule-date';
      dateBox.append(textNode('strong','',new Intl.DateTimeFormat('en-MY',{day:'numeric',timeZone:'Asia/Kuala_Lumpur'}).format(date)),textNode('span','',new Intl.DateTimeFormat('en-MY',{month:'short',timeZone:'Asia/Kuala_Lumpur'}).format(date)));
      const content=document.createElement('div');
      content.append(textNode('h3','',row.studentName||'Student'),textNode('p','',clock(row.startTime)+' – '+clock(row.endTime)+' · '+(row.consultationType||'Consultation')));
      item.append(dateBox,content,textNode('span','lp-pill','Approved'));list.append(item);
    });
  }
  function renderNotices(rows,unread){
    const list=$('lp-notice-list');list.replaceChildren();
    badge($('lp-notif-badge'),unread);$('lp-mark-read').hidden=Number(unread)<=0;
    $('lp-bell').setAttribute('aria-label','Notifications'+(unread?' ('+unread+' unread)':''));
    if(!rows.length){list.append(textNode('p','lp-empty','No notifications yet.'));return;}
    rows.forEach(row=>{
      const item=document.createElement('article');item.className='lp-notice'+(Number(row.isRead)?'':' unread');
      const indicator=document.createElement('span');indicator.className='lp-notice-indicator';indicator.setAttribute('aria-hidden','true');
      const content=document.createElement('div');
      content.append(textNode('p','',row.message||'Notification'),textNode('time','',shortDate(row.createdAt)));
      item.append(indicator,content);list.append(item);
    });
  }
  function showError(message) {
    $('lp-notice-list').replaceChildren(textNode('p','lp-empty',message));
    if($('lp-home-status')){$('lp-home-status').hidden=false;$('lp-home-status').textContent=message;}
    if($('lp-schedule'))$('lp-schedule').replaceChildren(textNode('p','lp-empty','Schedule unavailable.'));
  }
  async function load(){
    try{
      const result=await fetch('lecturerPortalData.php',{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});
      if(result.status===401){location.replace('../login.html');return;}
      const data=await result.json();
      if(!data.account)throw new Error('Data request failed');
      account=data.account;csrf=data.csrf;
      $('lp-account-name').textContent='Hi, '+account.name;
      $('lp-account-email').textContent=account.email;
      if($('lp-welcome-title')) $('lp-welcome-title').textContent='Welcome back, '+account.name+'.';
      refreshPhoto();
      if(!result.ok)throw new Error('Data request failed');
      window.dispatchEvent(new CustomEvent('consultly:account',{detail:account}));
      badge($('lp-pending-badge'),data.stats.pending);
      Object.entries(data.stats).forEach(([key,value])=>{if($('lp-stat-'+key))$('lp-stat-'+key).textContent=value;});
      renderSchedule(data.upcoming||[]);renderNotices(data.notifications||[],data.unread||0);
      if($('lp-home-status'))$('lp-home-status').hidden=true;
    }catch(error){showError('Could not load live data. Check your XAMPP database connection and refresh.');}
  }
  async function action(name){
    if(!csrf)throw new Error('Account not loaded.');
    const res=await fetch('lecturerPortalData.php',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({action:name,csrf})});
    if(res.status===401){location.replace('../login.html');return;}
    if(!res.ok)throw new Error('Action failed.');
    return res.json();
  }
  $('lp-mark-read').addEventListener('click',async()=>{
    $('lp-mark-read').disabled=true;
    try{await action('mark_read');await load();}
    catch(e){$('lp-notice-list').prepend(textNode('p','lp-empty','Unable to mark notifications as read.'));}
    finally{$('lp-mark-read').disabled=false;}
  });
  $('lp-logout').addEventListener('click',async()=>{
    $('lp-logout').disabled=true;
    try{await action('logout');location.replace('../login.html');}
    catch(e){$('lp-account-error').hidden=false;$('lp-account-error').textContent='Could not log out. Refresh and try again.';$('lp-logout').disabled=false;}
  });
  load();
})();
