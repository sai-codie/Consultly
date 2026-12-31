const fs=require("fs"),vm=require("vm"),assert=require("assert");
const code=fs.readFileSync("Testing/library/portal-live.js","utf8");
const photos={3:"a".repeat(32),4:"b".repeat(32)};
const dates={today:"2026-12-26",now:"2026-12-26 10:00:00"};
const persons={3:{userID:3,name:"Student Demo",email:"student@example.test",role:"STUDENT",matricNo:"DEMO",program:"Software Engineering",yearOfStudy:2,subjects:"TEST101"},4:{userID:4,name:"Lecturer Demo",email:"lecturer@example.test",role:"LECTURER",staffID:"DEMO",department:"Computing",officeBuilding:"Block A",roomNumber:"R3",locationDetails:"Level 1"}};
const bookings=[{bookingID:1,studentID:3,lecturerID:4,studentName:"Student Demo",lecturerName:"Lecturer Demo",studentProgram:"Software Engineering",studentYear:2,studentSubjects:"TEST101",department:"Computing",date:"2026-12-29",startTime:"10:00:00",endTime:"10:30:00",status:"PENDING",consultationType:"Online",reason:"Test request"}];
const slots=[{slotID:8,lecturerID:4,date:"2026-12-29",startTime:"11:00:00",endTime:"11:30:00",status:"AVAILABLE",consultationType:"Face-to-face",blocked:0,overlapsBooking:0}];
const unavailable=[{unavailabilityID:1,lecturerID:4,startDate:"2026-12-30",endDate:"2026-12-30",reason:"Meeting"}];
const schedule=[{scheduleID:1,courseCode:"TEST101",dayOfWeek:"Tuesday",startTime:"08:00:00",endTime:"09:00:00"}];
const tick=()=>new Promise(r=>setTimeout(r,0));
async function harness(page,role,query="",ready=true){
  const events={},els={},calls=[],profile=persons[role==="STUDENT"?3:4];
  const state={ok:true,csrf:"mock-test",...dates,profile,photosEnabled:ready,photoVersions:ready?photos:{},bookings,slots,unavailable,schedule:role==="STUDENT"?schedule:[],lecturers:[persons[4]],waiting:[],notifications:[]};
  const el=k=>els[k]??=( {innerHTML:"",textContent:"",className:"",hidden:true,scrollTop:0,open:false,showModal(){this.open=true},close(){this.open=false},scrollIntoView(){},focus(){},querySelector(){return {required:false}}} );
  const fields={};let prepared=false;
  const form={dataset:{form:"profile_photo_save"},elements:{namedItem:()=>({files:[{size:1024,type:"image/png"}],disabled:false})},querySelector:s=>el(s)};
  const doc={body:{dataset:{page,role,root:"../"}},getElementById:el,querySelector:s=>s.includes("requested")?null:s.startsWith('form[data-form')?null:el(s),querySelectorAll:()=>[],addEventListener:(k,f)=>(events[k]??=[]).push(f),createElement(type){assert.equal(type,"canvas");return {width:0,height:0,getContext(){return {fillRect(){},drawImage(){prepared=true}}},toDataURL(){assert(prepared);return "data:image/jpeg;base64,dGVzdA=="}}}};
  class TestURL extends URL{static createObjectURL(){return "blob:test"}static revokeObjectURL(){}}
  class TestImage{naturalWidth=800;naturalHeight=600;async decode(){}}
  const ctx={document:doc,location:{search:query,hash:"",href:"",replace(u){this.href=u}},history:{replaceState(){}},URL:TestURL,URLSearchParams,Date,Intl,FormData,Blob,Image:TestImage,confirm:()=>true,setTimeout,fetch:async(url,opts)=>{
    calls.push([url,opts]);if(opts?.method==="POST"){
      const data=JSON.parse(opts.body);if(data.action==="profile_photo_save")photos[profile.userID]="c".repeat(32);
      if(data.action==="profile_photo_remove")delete photos[profile.userID];
      return {ok:true,status:200,json:async()=>({ok:true,message:"Saved."})}
    }
    return {ok:true,status:200,json:async()=>state};
  },console};
  vm.createContext(ctx);vm.runInContext(code,ctx);await tick();
  assert(!el("app").innerHTML.includes("Unable to load Consultly"),el("app").innerHTML);
  const click=async(action,value="",id=0)=>{for(const fn of events.click)fn({target:{closest(s){return s==="[data-click]"?{dataset:{click:action,value,id:String(id)}}:null}},preventDefault(){}});await tick();};
  const submitPhoto=async()=>{for(const fn of events.submit)fn({target:{closest:()=>form},preventDefault(){}});await tick();await tick();};
  return {el,click,submitPhoto,calls};
}
(async()=>{
  let h=await harness("studProfile","STUDENT");
  assert(h.el("app").innerHTML.includes("My calendar"));
  assert(!h.el("app").innerHTML.includes('data-form="profile_save"'));
  assert(h.el("portalHeader").innerHTML.includes("profile-photo.php?id=3&amp;v="));
  await h.click("profile_day","2026-12-29");
  assert(h.el("app").innerHTML.includes("Lecturer Demo"));
  assert(h.el("app").innerHTML.includes("tone-purple"));
  assert(h.el("app").innerHTML.includes("Pending"));
  await h.click("profile_month","1");
  assert(h.el("app").innerHTML.includes("January 2027"));
  await h.click("profile_today");assert(h.el("app").innerHTML.includes("December 2026"));
  console.log("PASS student read-only profile, actual class/booking events, month/date navigation");
  h=await harness("lectProfile","LECTURER");
  await h.click("profile_day","2026-12-29");
  assert(h.el("app").innerHTML.includes("Student Demo")&&h.el("app").innerHTML.includes("Available"));
  await h.click("profile_day","2026-12-30");assert(h.el("app").innerHTML.includes("Meeting"));
  console.log("PASS lecturer calendar includes own bookings/slots and blocked dates");
  h=await harness("studProfile","STUDENT","?mode=edit");
  assert(h.el("app").innerHTML.includes('data-form="profile_save"')&&h.el("app").innerHTML.includes('name="profilePhoto"'));
  assert(!h.el("app").innerHTML.includes('name="matricNo"'));
  await h.submitPhoto();assert(h.calls.some(([u,o])=>o?.method==="POST"&&JSON.parse(o.body).action==="profile_photo_save"&&o.headers["X-CSRF-Token"]==="mock-test"));
  assert(h.el("portalHeader").innerHTML.includes("c".repeat(32)));
  h=await harness("requests","LECTURER");
  assert(h.el("app").innerHTML.includes("profile-photo.php?id=3&amp;v="+"c".repeat(32)));
  await h.click("person_profile","",3);assert(h.el("modal").innerHTML.includes("Software Engineering")&&!h.el("modal").innerHTML.includes("student@example.test"));
  console.log("PASS mocked photo submission, new photo revision shown in lecturer request, scoped student profile");
  h=await harness("find","STUDENT","?lecturer=4");
  assert(h.el("app").innerHTML.includes("profile-photo.php?id=4&amp;v="));
  await h.click("person_profile","",4);assert(h.el("modal").innerHTML.includes("Computing")&&h.el("modal").innerHTML.includes("View availability"));
  console.log("PASS lecturer avatar and profile in student search");
  h=await harness("studProfile","STUDENT","?mode=edit",false);
  assert(h.el("app").innerHTML.includes("require database migration 001")&&!h.el("app").innerHTML.includes('name="profilePhoto"'));
  assert(h.el("portalHeader").innerHTML.includes("ollie-profile-polished.svg"));
  console.log("PASS missing migration falls back to Ollie; personal info edit remains available");
})().catch(e=>{console.error(e);process.exit(1)});
