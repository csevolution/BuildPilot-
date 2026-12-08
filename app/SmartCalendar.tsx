
"use client";

import {useEffect,useMemo,useState} from "react";
import type {FormEvent} from "react";
import {supabase} from "../lib/supabase";

type Project={
 id:string;
 name:string;
 status:string;
 start_date?:string|null;
 end_date?:string|null;
};

type Task={
 id?:string;
 project_id:string;
 status:string;
 title?:string;
 name?:string;
 due_date?:string|null;
};

type Props={
 projects:Project[];
 tasks:Task[];
 onOpenProject?:(id:string)=>void;
};

type Kind=
 "task"|"inspection"|"overdue"|"deadline"|
 "start"|"delivery"|"meeting"|"other";

type CustomKind=
 "task"|"inspection"|"deadline"|
 "delivery"|"meeting"|"other";

type View="month"|"week"|"list";

type CloudEvent={
 id:string;
 user_id:string;
 project_id:string;
 title:string;
 event_type:CustomKind;
 event_date:string;
 event_time:string|null;
 description:string|null;
};

type EventItem={
 id:string;
 projectId:string;
 projectName:string;
 title:string;
 date:string;
 type:Kind;
 time?:string|null;
 description?:string|null;
 custom?:boolean;
};

const colors:Record<Kind,string>={
 task:"#2563eb",
 inspection:"#16a34a",
 overdue:"#dc2626",
 deadline:"#9333ea",
 start:"#0891b2",
 delivery:"#ea580c",
 meeting:"#7c3aed",
 other:"#64748b"
};

const labels:Record<Kind,string>={
 task:"Tasks",
 inspection:"Inspections",
 overdue:"Overdue",
 deadline:"Deadlines",
 start:"Project Starts",
 delivery:"Deliveries",
 meeting:"Meetings",
 other:"Other Events"
};

const customTypes:CustomKind[]=[
 "inspection","task","delivery",
 "meeting","deadline","other"
];

const weekdays=[
 "Sun","Mon","Tue","Wed","Thu","Fri","Sat"
];

function day(d:Date){
 return `${d.getFullYear()}-${String(
 d.getMonth()+1
 ).padStart(2,"0")}-${String(
 d.getDate()
 ).padStart(2,"0")}`;
}

function parse(s:string){
 return new Date(s.slice(0,10)+"T12:00:00");
}

function add(d:Date,n:number){
 const x=new Date(d);
 x.setDate(x.getDate()+n);
 return x;
}

function weekStart(d:Date){
 return add(d,-d.getDay());
}

function format(s:string){
 return parse(s).toLocaleDateString("en-US",{
 weekday:"short",
 month:"short",
 day:"numeric",
 year:"numeric"
 });
}

function formatTime(s?:string|null){
 if(!s)return "All day";
 const [h,m]=s.split(":").map(Number);
 return `${h%12||12}:${String(m).padStart(2,"0")} ${h>=12?"PM":"AM"}`;
}

function emptyForm(date:string,projectId=""){
 return {
 project_id:projectId,
 title:"",
 event_type:"inspection" as CustomKind,
 event_date:date,
 event_time:"",
 description:""
 };
}

function hiddenKey(e:EventItem){
 return JSON.stringify([
 e.id,e.projectId,e.date
 ]);
}

export default function SmartCalendar({
 projects,tasks,onOpenProject
}:Props){

 const [view,setView]=useState<View>("month");
 const [cursor,setCursor]=useState(()=>new Date());
 const [selectedDay,setSelectedDay]=useState(()=>day(new Date()));
 const [projectFilter,setProjectFilter]=useState("all");
 const [typeFilter,setTypeFilter]=useState("all");

 const [cloud,setCloud]=useState<CloudEvent[]>([]);
 const [userId,setUserId]=useState("");
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [message,setMessage]=useState("");

 const [hidden,setHidden]=useState<string[]>([]);
 const [showHidden,setShowHidden]=useState(false);

 const [selectedEvent,setSelectedEvent]=useState<EventItem|null>(null);
 const [editor,setEditor]=useState(false);
 const [editing,setEditing]=useState<string|null>(null);
 const [rescheduling,setRescheduling]=useState(false);
 const [form,setForm]=useState(()=>emptyForm(day(new Date())));

 const today=day(new Date());

 const live=useMemo(
 ()=>projects.filter(p=>p.status!=="archived"),
 [projects]
 );

 const storageKey=`buildpilot-calendar-hidden-v2-${userId}`;

 async function loadEvents(id:string){

 const rows:CloudEvent[]=[];

 for(let offset=0;;offset+=500){

 const {data,error}=await supabase
 .from("calendar_events")
 .select("*")
 .eq("user_id",id)
 .order("event_date")
 .order("id")
 .range(offset,offset+499);

 if(error)throw error;

 rows.push(...(data||[]) as CloudEvent[]);

 if((data||[]).length<500)break;

 }

 setCloud(rows);

 }

 useEffect(()=>{

 let active=true;

 async function init(){

 try{

 const {data,error}=await supabase.auth.getUser();

 if(error)throw error;

 if(!data.user)throw Error("Please sign in again.");

 if(!active)return;

 setUserId(data.user.id);

 await loadEvents(data.user.id);

 }catch(e){

 if(active)setError(
 (e as {message?:string}).message||
 "Could not load calendar events."
 );

 }finally{

 if(active)setLoading(false);

 }

 }

 void init();

 return()=>{active=false};

 },[]);

 useEffect(()=>{

 if(!userId)return;

 try{

 const saved=localStorage.getItem(storageKey);

 const values=saved?JSON.parse(saved):[];

 setHidden(
 Array.isArray(values)
 ?values.filter(x=>typeof x==="string")
 :[]
 );

 }catch{

 setHidden([]);
 setError("Could not read hidden calendar events.");

 }

 },[userId,storageKey]);

 useEffect(()=>{

 if(!userId)return;

 const refresh=()=>{

 if(document.visibilityState==="visible"){

 void loadEvents(userId).catch(e=>
 setError(e.message||"Calendar refresh failed.")
 );

 }

 };

 document.addEventListener("visibilitychange",refresh);
 window.addEventListener("focus",refresh);

 const timer=window.setInterval(refresh,60000);

 return()=>{

 document.removeEventListener("visibilitychange",refresh);
 window.removeEventListener("focus",refresh);
 window.clearInterval(timer);

 };

 },[userId]);

 useEffect(()=>{

 if(!editor&&!selectedEvent&&!showHidden)return;

 function escape(e:KeyboardEvent){

 if(e.key==="Escape"&&!busy){

 setEditor(false);
 setSelectedEvent(null);
 setShowHidden(false);
 setEditing(null);
 setRescheduling(false);
 setError("");

 }

 }

 window.addEventListener("keydown",escape);

 return()=>window.removeEventListener("keydown",escape);

 },[editor,selectedEvent,showHidden,busy]);

 const allEvents=useMemo(()=>{

 const result:EventItem[]=[];

 const map=new Map(live.map(p=>[p.id,p]));

 const taskKeys=new Map<string,number>();

 tasks.forEach(t=>{

 const p=map.get(t.project_id);

 if(!p||!t.due_date||
 ["done","completed"].includes(t.status))return;

 const name=t.title||t.name||"Task";
 const due=t.due_date.slice(0,10);

 const base=t.id
 ?`task-${t.id}`
 :`task-${JSON.stringify([p.id,name,due])}`;

 const occurrence=taskKeys.get(base)||0;

 taskKeys.set(base,occurrence+1);

 result.push({
 id:`${base}-${occurrence}`,
 projectId:p.id,
 projectName:p.name,
 title:name,
 date:due,
 type:due<today?"overdue":
 /inspection/i.test(name)?"inspection":"task"
 });

 });

 live.forEach(p=>{

 if(p.start_date)result.push({
 id:p.id+"-start",
 projectId:p.id,
 projectName:p.name,
 title:"Project Start",
 date:p.start_date.slice(0,10),
 type:"start"
 });

 if(p.end_date)result.push({
 id:p.id+"-deadline",
 projectId:p.id,
 projectName:p.name,
 title:"Project Deadline",
 date:p.end_date.slice(0,10),
 type:"deadline"
 });

 });

 cloud.forEach(e=>{

 const p=map.get(e.project_id);

 if(!p)return;

 result.push({
 id:e.id,
 projectId:p.id,
 projectName:p.name,
 title:e.title,
 date:e.event_date,
 time:e.event_time,
 description:e.description,
 type:e.event_type,
 custom:true
 });

 });

 return result.sort((a,b)=>
 a.date.localeCompare(b.date)||
 (a.time||"").localeCompare(b.time||"")||
 a.title.localeCompare(b.title)
 );

 },[live,tasks,cloud,today]);

 const hiddenEvents=allEvents.filter(e=>
 !e.custom&&hidden.includes(hiddenKey(e))
 );

 const events=allEvents.filter(e=>
 e.custom||!hidden.includes(hiddenKey(e))
 );

 const filtered=events.filter(e=>
 (projectFilter==="all"||e.projectId===projectFilter)&&
 (typeFilter==="all"||e.type===typeFilter)
 );

 const upcoming=filtered.filter(e=>e.date>=today);

 const overdue=filtered.filter(e=>e.type==="overdue");

 const inspections=upcoming.filter(e=>e.type==="inspection");

 const deadlines=upcoming.filter(e=>e.type==="deadline");

 const selectedEvents=filtered.filter(e=>e.date===selectedDay);

 const monthPrefix=day(cursor).slice(0,7);

 const monthEvents=filtered.filter(e=>e.date.startsWith(monthPrefix));

 const first=new Date(cursor.getFullYear(),cursor.getMonth(),1);

 const monthDays=Array.from(
 {length:42},
 (_,i)=>add(weekStart(first),i)
 );

 const weekDays=Array.from(
 {length:7},
 (_,i)=>add(weekStart(cursor),i)
 );

 const heading=view==="week"
 ?`${format(day(weekDays[0]))} – ${format(day(weekDays[6]))}`
 :cursor.toLocaleDateString("en-US",{
 month:"long",year:"numeric"
 });

 function move(n:number){

 const next=view==="week"
 ?add(cursor,n*7)
 :new Date(cursor.getFullYear(),cursor.getMonth()+n,1);

 setCursor(next);
 setSelectedDay(day(next));

 }

 function goToday(){

 const now=new Date();

 setCursor(now);
 setSelectedDay(day(now));

 }

 function openEvent(e:EventItem){

 setError("");
 setMessage("");
 setSelectedDay(e.date);
 setSelectedEvent(e);

 }

 function createEvent(date=selectedDay){

 if(!userId||loading||busy)return;

 if(!live.length){
 setError("Create a project before adding an event.");
 return;
 }

 setError("");
 setMessage("");
 setEditing(null);
 setRescheduling(false);
 setSelectedEvent(null);

 setForm(emptyForm(
 date,
 projectFilter!=="all"&&live.some(p=>p.id===projectFilter)
 ?projectFilter:live[0].id
 ));

 setEditor(true);

 }

 function selectDate(d:Date,rows:EventItem[]){

 const key=day(d);

 setSelectedDay(key);
 setCursor(d);

 if(rows.length===0){

 createEvent(key);

 }else if(rows.length===1){

 openEvent(rows[0]);

 }else{

 window.requestAnimationFrame(()=>{
 document.getElementById("sc-day-agenda")
 ?.scrollIntoView({
 behavior:"smooth",
 block:"nearest"
 });
 });

 }

 }

 function editEvent(e:EventItem,dateOnly=false){

 const row=cloud.find(x=>x.id===e.id);

 if(!row){

 setError("This event is no longer available.");
 return;

 }

 setError("");
 setMessage("");
 setEditing(row.id);
 setRescheduling(dateOnly);

 setForm({
 project_id:row.project_id,
 title:row.title,
 event_type:row.event_type,
 event_date:row.event_date,
 event_time:row.event_time?.slice(0,5)||"",
 description:row.description||""
 });

 setSelectedEvent(null);
 setEditor(true);

 }

 function saveHidden(values:string[]){

 if(!userId)return false;

 try{

 localStorage.setItem(
 storageKey,
 JSON.stringify(values)
 );

 setHidden(values);

 return true;

 }catch{

 setError("Could not save calendar preferences on this device.");

 return false;

 }

 }

 function hideEvent(e:EventItem){

 if(e.custom||!userId||busy)return;

 if(!window.confirm(
 `Remove "${e.title}" from this calendar? The original project or task will not be changed.`
 ))return;

 setError("");
 setMessage("");

 const next=Array.from(
 new Set([...hidden,hiddenKey(e)])
 );

 if(!saveHidden(next))return;

 setSelectedEvent(null);

 setMessage(
 "Event removed from this calendar. Original record preserved."
 );

 }

 function restoreEvent(e:EventItem){

 setError("");
 setMessage("");

 if(!saveHidden(
 hidden.filter(x=>x!==hiddenKey(e))
 ))return;

 setMessage("Event restored successfully.");

 }

 function restoreAll(){

 if(!window.confirm(
 "Restore all hidden automatic events on this device?"
 ))return;

 setError("");

 if(!saveHidden([]))return;

 setShowHidden(false);
 setMessage("All hidden events restored.");

 }

 async function saveEvent(e:FormEvent){

 e.preventDefault();

 if(!userId||busy)return;

 if(!form.title.trim()||
 !form.event_date||
 !live.some(p=>p.id===form.project_id)){

 setError("Enter a title, date and valid project.");
 return;

 }

 setBusy(true);
 setError("");
 setMessage("");

 try{

 const payload={
 user_id:userId,
 project_id:form.project_id,
 title:form.title.trim(),
 event_type:form.event_type,
 event_date:form.event_date,
 event_time:form.event_time||null,
 description:form.description.trim()||null,
 updated_at:new Date().toISOString()
 };

 const result=editing
 ?await supabase
 .from("calendar_events")
 .update(
 rescheduling
 ?{
 event_date:payload.event_date,
 event_time:payload.event_time,
 updated_at:payload.updated_at
 }
 :payload
 )
 .eq("id",editing)
 .eq("user_id",userId)
 .select()
 .single()
 :await supabase
 .from("calendar_events")
 .insert(payload)
 .select()
 .single();

 if(result.error)throw result.error;

 const saved=result.data as CloudEvent;

 setCloud(rows=>[
 ...rows.filter(x=>x.id!==saved.id),
 saved
 ]);

 setSelectedDay(saved.event_date);
 setCursor(parse(saved.event_date));
 setProjectFilter("all");
 setTypeFilter("all");

 setEditor(false);
 setEditing(null);
 setRescheduling(false);
 setMessage("Event saved successfully.");

 }catch(e){

 setError(
 (e as {message?:string}).message||
 "Could not save event."
 );

 }finally{

 setBusy(false);

 }

 }

 async function deleteEvent(e:EventItem){

 if(!e.custom||!userId||busy)return;

 if(!window.confirm(
 `Permanently delete "${e.title}"?`
 ))return;

 setBusy(true);
 setError("");
 setMessage("");

 try{

 const {error}=await supabase
 .from("calendar_events")
 .delete()
 .eq("id",e.id)
 .eq("user_id",userId)
 .select("id")
 .single();

 if(error)throw error;

 setCloud(rows=>rows.filter(x=>x.id!==e.id));
 setSelectedEvent(null);
 setMessage("Event deleted successfully.");

 }catch(e){

 setError(
 (e as {message?:string}).message||
 "Could not delete event."
 );

 }finally{

 setBusy(false);

 }

 }

 function closeDetails(){

 if(busy)return;

 setSelectedEvent(null);
 setError("");

 }

 function closeEditor(){

 if(busy)return;

 setEditor(false);
 setEditing(null);
 setRescheduling(false);
 setError("");

 }

 function eventRow(e:EventItem){

 return <button
 key={e.id}
 type="button"
 className="sc-event"
 onClick={()=>openEvent(e)}>

 <span className="sc-line"
 style={{background:colors[e.type]}}/>

 <span className="sc-content">

 <strong>{e.title}</strong>

 <small>{e.projectName}</small>

 <small>
 {format(e.date)} · {formatTime(e.time)}
 </small>

 </span>

 <span className="sc-tag"
 style={{color:colors[e.type]}}>
 {labels[e.type]}
 </span>

 <span className="sc-chevron">›</span>

 </button>;

 }

 return <section className="sc-calendar">

 <style>{`

 .sc-calendar{
 color:#142744;
 font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
 min-width:0;
 }

 .sc-calendar *{box-sizing:border-box}

 .sc-header{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:12px;
 flex-wrap:wrap;
 margin-bottom:20px;
 }

 .sc-calendar .sc-header h2{
 font-size:26px;
 letter-spacing:-.8px;
 margin:0 0 6px;
 }

 .sc-muted{
 color:#64748b;
 font-size:13px;
 line-height:1.6;
 }

 .sc-stats{
 display:grid;
 grid-template-columns:repeat(4,minmax(0,1fr));
 gap:10px;
 margin-bottom:16px;
 }

 .sc-stat{
 background:white;
 border:1px solid #e0e7f2;
 border-radius:16px;
 padding:14px;
 min-width:0;
 }

 .sc-stat span{
 color:#64748b;
 font-size:12px;
 }

 .sc-stat strong{
 display:block;
 font-size:28px;
 margin-top:7px;
 }

 .sc-panel{
 background:white;
 border:1px solid #e0e7f2;
 border-radius:18px;
 padding:16px;
 margin-bottom:16px;
 min-width:0;
 box-shadow:0 3px 12px #173b6507;
 }

 .sc-toolbar{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:12px;
 flex-wrap:wrap;
 margin-bottom:16px;
 }

 .sc-toolbar h3{
 margin:0;
 font-size:19px;
 }

 .sc-controls,.sc-view{
 display:flex;
 align-items:center;
 gap:5px;
 }

 .sc-calendar button{
 cursor:pointer;
 }

 .sc-calendar .sc-button{
 background:#edf3fc!important;
 color:#24476e!important;
 border:0!important;
 border-radius:11px!important;
 padding:11px 14px!important;
 margin:0!important;
 font-size:13px!important;
 font-weight:650!important;
 min-height:42px;
 box-shadow:none!important;
 }

 .sc-calendar .sc-primary{
 background:#0866ef!important;
 color:white!important;
 }

 .sc-calendar .sc-danger{
 background:#fff0ef!important;
 color:#c62828!important;
 }

 .sc-calendar button:disabled{
 opacity:.5;
 cursor:not-allowed;
 }

 .sc-view{
 background:#f0f4fa;
 border-radius:13px;
 padding:4px;
 }

 .sc-view .sc-button{
 flex:1;
 }

 .sc-filters{
 display:flex;
 flex-wrap:wrap;
 gap:10px;
 margin-bottom:16px;
 }

 .sc-filters select{
 flex:1 1 140px;
 width:100%;
 min-width:0;
 }

 .sc-calendar input,
 .sc-calendar select,
 .sc-calendar textarea{
 border:1px solid #dce5f2!important;
 border-radius:11px!important;
 padding:11px!important;
 background:#f8faff!important;
 color:#142744!important;
 font-size:16px!important;
 }

 .sc-grid{
 display:grid;
 grid-template-columns:repeat(7,minmax(0,1fr));
 border:1px solid #e1e8f2;
 border-radius:12px;
 overflow:hidden;
 }

 .sc-weekday{
 text-align:center;
 padding:10px 2px;
 font-size:12px;
 font-weight:700;
 color:#64748b;
 background:#f5f8fd;
 }

 .sc-calendar .sc-day{
 display:flex;
 flex-direction:column;
 align-items:stretch;
 justify-content:flex-start;
 gap:4px;
 min-width:0;
 min-height:110px;
 padding:7px!important;
 background:white!important;
 color:#142744!important;
 border:0!important;
 border-top:1px solid #e1e8f2!important;
 border-right:1px solid #e1e8f2!important;
 border-radius:0!important;
 text-align:left;
 overflow:hidden;
 }

 .sc-day:hover{
 background:#f5f9ff!important;
 }

 .sc-calendar .sc-outside{
 background:#f7f9fc!important;
 color:#a4afbd!important;
 }

 .sc-calendar .sc-selected{
 background:#edf4ff!important;
 box-shadow:inset 0 0 0 2px #0866ef!important;
 }

 .sc-calendar .sc-dayhead{
 display:flex!important;
 align-items:center;
 justify-content:space-between;
 width:100%;
 background:transparent!important;
 color:inherit!important;
 border:0!important;
 padding:0!important;
 margin:0!important;
 box-shadow:none!important;
 }

 .sc-number{
 display:grid;
 place-items:center;
 width:27px;
 height:27px;
 font-size:13px;
 font-weight:700;
 border-radius:50%;
 }

 .sc-today .sc-number{
 background:#0866ef;
 color:white;
 }

 .sc-plus{
 color:#0866ef;
 font-size:19px;
 opacity:0;
 }

 .sc-day:hover .sc-plus,
 .sc-day:focus-within .sc-plus{
 opacity:1;
 }

 .sc-calendar .sc-chip{
 display:block!important;
 width:100%;
 min-width:0;
 font-size:10px!important;
 line-height:1.3;
 text-align:left;
 padding:5px!important;
 margin:0!important;
 border:0!important;
 border-left:3px solid!important;
 border-radius:5px!important;
 overflow:hidden;
 text-overflow:ellipsis;
 white-space:nowrap;
 background:#f1f5fb!important;
 box-shadow:none!important;
 }

 .sc-calendar .sc-chip:hover{
 background:#e3edff!important;
 }

 .sc-dots{
 display:none;
 flex-wrap:wrap;
 justify-content:center;
 gap:4px;
 }

 .sc-dot{
 width:7px;
 height:7px;
 border-radius:50%;
 display:inline-block;
 flex-shrink:0;
 }

 .sc-calendar .sc-more{
 color:#64748b!important;
 background:transparent!important;
 border:0!important;
 box-shadow:none!important;
 font-size:10px!important;
 padding:4px!important;
 margin:0!important;
 }

 .sc-legend{
 display:flex;
 flex-wrap:wrap;
 gap:12px;
 margin-top:15px;
 }

 .sc-legend span{
 display:flex;
 align-items:center;
 gap:5px;
 font-size:11px;
 color:#64748b;
 }

 .sc-calendar .sc-event{
 display:flex!important;
 align-items:center;
 gap:12px;
 width:100%;
 min-width:0;
 text-align:left;
 padding:12px!important;
 margin:8px 0!important;
 border:1px solid #e3eaf3!important;
 border-radius:12px!important;
 background:#f8faff!important;
 color:#142744!important;
 box-shadow:none!important;
 }

 .sc-event:hover{
 background:#edf4ff!important;
 }

 .sc-line{
 width:4px;
 height:46px;
 border-radius:4px;
 flex-shrink:0;
 }

 .sc-content{
 flex:1;
 min-width:0;
 overflow-wrap:anywhere;
 }

 .sc-content strong{
 display:block;
 font-size:14px;
 margin-bottom:4px;
 }

 .sc-content small{
 display:block;
 color:#64748b;
 font-size:12px;
 margin-top:3px;
 }

 .sc-tag{
 font-size:11px;
 font-weight:700;
 text-align:right;
 }

 .sc-chevron{
 color:#94a3b8;
 font-size:23px;
 }

 .sc-agenda{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:10px;
 flex-wrap:wrap;
 margin-bottom:12px;
 }

 .sc-agenda h3{
 font-size:17px;
 margin:0;
 }

 .sc-modal{
 position:fixed;
 inset:0;
 z-index:20000;
 background:#10244988;
 backdrop-filter:blur(4px);
 display:flex;
 align-items:center;
 justify-content:center;
 padding:16px;
 overflow:auto;
 }

 .sc-dialog{
 background:white;
 width:100%;
 max-width:500px;
 max-height:85dvh;
 overflow:auto;
 border-radius:24px;
 padding:22px;
 box-shadow:0 20px 60px #0002;
 }

 .sc-dialog h3{
 margin:0 0 16px;
 font-size:22px;
 letter-spacing:-.5px;
 }

 .sc-dialog p{
 color:#64748b;
 overflow-wrap:anywhere;
 white-space:pre-wrap;
 }

 .sc-dialog-top{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:12px;
 margin-bottom:16px;
 }

 .sc-dialog-top h3{
 margin:0;
 }

 .sc-calendar .sc-close{
 display:grid!important;
 place-items:center;
 background:#eef2f7!important;
 color:#64748b!important;
 width:34px;
 height:34px;
 border-radius:50%!important;
 border:0!important;
 padding:0!important;
 margin:0!important;
 font-size:21px!important;
 box-shadow:none!important;
 flex-shrink:0;
 }

 .sc-detail-card{
 background:#f4f7fc;
 border:1px solid #e7edf6;
 border-radius:16px;
 padding:18px;
 margin-bottom:18px;
 }

 .sc-detail-card h3{
 margin:10px 0;
 font-size:23px;
 overflow-wrap:anywhere;
 }

 .sc-detail-card p{
 margin:8px 0;
 font-size:14px;
 }

 .sc-menu{
 display:grid;
 gap:8px;
 }

 .sc-calendar .sc-menu-button{
 display:flex!important;
 align-items:center;
 justify-content:space-between;
 gap:10px;
 width:100%;
 text-align:left;
 padding:15px!important;
 margin:0!important;
 border:0!important;
 border-radius:12px!important;
 background:#edf4ff!important;
 color:#0866ef!important;
 font-size:14px!important;
 font-weight:650!important;
 box-shadow:none!important;
 }

 .sc-calendar .sc-menu-danger{
 background:#fff0ef!important;
 color:#c62828!important;
 }

 .sc-form{
 display:grid;
 gap:13px;
 }

 .sc-form label{
 display:grid;
 gap:6px;
 font-size:13px;
 font-weight:650;
 min-width:0;
 }

 .sc-form input,
 .sc-form select,
 .sc-form textarea{
 width:100%;
 min-width:0;
 }

 .sc-form textarea{
 min-height:90px;
 resize:vertical;
 }

 .sc-formrow{
 display:grid;
 grid-template-columns:1fr 1fr;
 gap:10px;
 min-width:0;
 }

 .sc-actions{
 display:flex;
 flex-wrap:wrap;
 gap:8px;
 margin-top:16px;
 }

 .sc-actions button{
 flex:1 1 100px;
 }

 .sc-error{
 background:#fff0ef;
 color:#b42318;
 padding:12px;
 border-radius:10px;
 font-size:13px;
 overflow-wrap:anywhere;
 }

 .sc-success{
 background:#e5f7ed;
 color:#137346;
 padding:12px;
 border-radius:10px;
 font-size:13px;
 }

 .sc-cloud{
 display:flex;
 align-items:center;
 gap:6px;
 color:#15803d;
 font-size:12px;
 margin-bottom:12px;
 }

 .sc-bottom{
 display:flex;
 justify-content:space-between;
 align-items:center;
 flex-wrap:wrap;
 gap:12px;
 margin-top:16px;
 }

 .sc-hidden-row{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:10px;
 padding:12px 0;
 border-bottom:1px solid #e7edf6;
 }

 .sc-hidden-row strong{
 display:block;
 font-size:14px;
 overflow-wrap:anywhere;
 }

 .sc-hidden-row small{
 display:block;
 color:#64748b;
 margin-top:5px;
 }

 @media(max-width:700px){

 .sc-calendar .sc-header h2{
 font-size:23px;
 }

 .sc-header{
 align-items:flex-start;
 }

 .sc-stats{
 grid-template-columns:repeat(2,minmax(0,1fr));
 }

 .sc-stat{padding:12px}

 .sc-stat strong{font-size:25px}

 .sc-panel{
 padding:10px;
 border-radius:15px;
 }

 .sc-toolbar h3{font-size:17px}

 .sc-view{width:100%}

 .sc-calendar .sc-day{
 min-height:62px;
 align-items:center;
 padding:5px 2px!important;
 }

 .sc-calendar .sc-dayhead{
 justify-content:center;
 min-height:32px;
 }

 .sc-plus{display:none}

 .sc-weekday{font-size:10px}

 .sc-number{
 width:25px;
 height:25px;
 font-size:12px;
 }

 .sc-calendar .sc-chip{
 display:none!important;
 }

 .sc-dots{display:flex}

 .sc-calendar .sc-event{
 gap:8px;
 padding:10px!important;
 }

 .sc-tag{font-size:10px}

 .sc-dialog{
 padding:16px;
 max-height:80dvh;
 }

 .sc-formrow{
 grid-template-columns:1fr;
 }

 }

 `}</style>

 <header className="sc-header">

 <div>

 <h2>Calendar & Schedule</h2>

 <span className="sc-muted">
 Your construction schedule at a glance.
 </span>

 </div>

 <button
 type="button"
 className="sc-button sc-primary"
 disabled={loading||busy||!userId}
 onClick={()=>createEvent()}>
 ＋ Add Event
 </button>

 </header>

 <div className="sc-cloud">

 {loading?"Loading cloud events…":
 error?"Check calendar status":
 userId?"☁ Cloud storage enabled":"Not connected"}

 </div>

 {error&&!editor&&!selectedEvent&&!showHidden&&
 <p className="sc-error" role="alert">{error}</p>}

 {message&&
 <p className="sc-success" role="status">{message}</p>}

 <div className="sc-stats">

 {[
 ["Upcoming Tasks",upcoming.filter(e=>e.type==="task").length,"#2563eb"],
 ["Inspections",inspections.length,"#16a34a"],
 ["Overdue",overdue.length,"#dc2626"],
 ["Deadlines",deadlines.length,"#9333ea"]
 ].map(([label,count,color])=>

 <div className="sc-stat" key={label}>

 <span>{label}</span>

 <strong style={{color:String(color)}}>
 {count}
 </strong>

 </div>

 )}

 </div>

 <div className="sc-panel">

 <div className="sc-toolbar">

 <h3>{heading}</h3>

 <div className="sc-controls">

 <button
 type="button"
 className="sc-button"
 aria-label="Previous period"
 onClick={()=>move(-1)}>
 ‹
 </button>

 <button
 type="button"
 className="sc-button"
 onClick={goToday}>
 Today
 </button>

 <button
 type="button"
 className="sc-button"
 aria-label="Next period"
 onClick={()=>move(1)}>
 ›
 </button>

 </div>

 <div className="sc-view">

 {([
 ["month","Month"],
 ["week","Week"],
 ["list","List"]
 ] as const).map(([value,label])=>

 <button
 type="button"
 key={value}
 className={"sc-button "+(
 view===value?"sc-primary":""
 )}
 onClick={()=>setView(value)}>
 {label}
 </button>

 )}

 </div>

 </div>

 <div className="sc-filters">

 <select
 aria-label="Filter projects"
 value={projectFilter}
 onChange={e=>setProjectFilter(e.target.value)}>

 <option value="all">All Projects</option>

 {live.map(p=>
 <option key={p.id} value={p.id}>
 {p.name}
 </option>
 )}

 </select>

 <select
 aria-label="Filter event types"
 value={typeFilter}
 onChange={e=>setTypeFilter(e.target.value)}>

 <option value="all">All Event Types</option>

 {Object.entries(labels).map(([key,label])=>
 <option key={key} value={key}>
 {label}
 </option>
 )}

 </select>

 </div>

 {view!=="list"?<div className="sc-grid">

 {weekdays.map(w=>
 <div className="sc-weekday" key={w}>
 {w}
 </div>
 )}

 {(view==="month"?monthDays:weekDays).map(d=>{

 const key=day(d);

 const rows=filtered.filter(e=>e.date===key);

 const classes=[
 "sc-day",
 view==="month"&&d.getMonth()!==cursor.getMonth()
 ?"sc-outside":"",
 key===today?"sc-today":"",
 key===selectedDay?"sc-selected":""
 ].join(" ");

 return <div
 key={key}
 className={classes}
 onClick={()=>selectDate(d,rows)}>

 <button
 type="button"
 className="sc-dayhead"
 aria-label={`${format(key)}, ${rows.length} events`}
 onClick={e=>{
 e.stopPropagation();
 selectDate(d,rows);
 }}>

 <span className="sc-number">
 {d.getDate()}
 </span>

 <span className="sc-plus">＋</span>

 </button>

 {rows.slice(0,3).map(e=>

 <button
 key={e.id}
 type="button"
 className="sc-chip"
 title={`${e.title} · ${e.projectName}`}
 style={{
 color:colors[e.type],
 borderLeftColor:colors[e.type]
 }}
 onClick={event=>{
 event.stopPropagation();
 setCursor(d);
 openEvent(e);
 }}>

 {e.time?formatTime(e.time)+" ":""}
 {e.title}

 </button>

 )}

 <span className="sc-dots">

 {rows.slice(0,3).map(e=>

 <i
 key={e.id}
 className="sc-dot"
 style={{background:colors[e.type]}}
 />

 )}

 </span>

 {rows.length>3&&
 <button
 type="button"
 className="sc-more"
 onClick={e=>{
 e.stopPropagation();
 selectDate(d,rows);
 }}>
 +{rows.length-3} more
 </button>}

 </div>;

 })}

 </div>:<div>

 <div className="sc-agenda">
 <h3>Monthly Agenda</h3>
 </div>

 {monthEvents.map(eventRow)}

 {!monthEvents.length&&
 <p className="sc-muted">
 No scheduled events this month.
 </p>}

 </div>}

 <div className="sc-legend">

 {Object.entries(labels).map(([key,label])=>

 <span key={key}>

 <i
 className="sc-dot"
 style={{background:colors[key as Kind]}}
 />

 {label}

 </span>

 )}

 </div>

 <div className="sc-bottom">

 <span className="sc-muted">
 Click an event to manage it.
 Click an empty day to add an event.
 </span>

 {hidden.length>0&&
 <button
 type="button"
 className="sc-button"
 onClick={()=>{
 setError("");
 setShowHidden(true);
 }}>
 Restore Hidden Events ({hiddenEvents.length})
 </button>}

 </div>

 </div>

 {view!=="list"&&
 <div className="sc-panel" id="sc-day-agenda">

 <div className="sc-agenda">

 <h3>{format(selectedDay)}</h3>

 <button
 type="button"
 className="sc-button sc-primary"
 disabled={loading||busy||!userId}
 onClick={()=>createEvent()}>
 ＋ Add Event
 </button>

 </div>

 {selectedEvents.map(eventRow)}

 {!selectedEvents.length&&
 <p className="sc-muted">
 No scheduled events for this day.
 </p>}

 </div>}

 <div className="sc-panel">

 <div className="sc-agenda">
 <h3>Coming Up Next</h3>
 </div>

 {upcoming.slice(0,8).map(eventRow)}

 {!upcoming.length&&
 <p className="sc-muted">
 No upcoming events.
 </p>}

 </div>

 {editor&&<div
 className="sc-modal"
 onClick={closeEditor}>

 <div
 className="sc-dialog"
 role="dialog"
 aria-modal="true"
 aria-label={editing?"Edit event":"Add event"}
 onClick={e=>e.stopPropagation()}>

 <div className="sc-dialog-top">

 <h3>
 {rescheduling?"Reschedule Event":
 editing?"Edit Event":"New Event"}
 </h3>

 <button
 type="button"
 className="sc-close"
 aria-label="Close editor"
 disabled={busy}
 onClick={closeEditor}>
 ×
 </button>

 </div>

 {error&&
 <p className="sc-error" role="alert">{error}</p>}

 <form className="sc-form" onSubmit={saveEvent}>

 {rescheduling?
 <div className="sc-detail-card">
 <strong>{form.title}</strong>
 <p>
 {live.find(p=>p.id===form.project_id)?.name}
 </p>
 </div>:<>

 <label>

 Event Title

 <input
 required
 maxLength={200}
 placeholder="e.g. Electrical Inspection"
 value={form.title}
 onChange={e=>setForm({
 ...form,title:e.target.value
 })}
 />

 </label>

 <label>

 Project

 <select
 required
 value={form.project_id}
 onChange={e=>setForm({
 ...form,project_id:e.target.value
 })}>

 <option value="">Select Project</option>

 {live.map(p=>

 <option key={p.id} value={p.id}>
 {p.name}
 </option>

 )}

 </select>

 </label>

 <label>

 Event Type

 <select
 value={form.event_type}
 onChange={e=>setForm({
 ...form,
 event_type:e.target.value as CustomKind
 })}>

 {customTypes.map(type=>

 <option key={type} value={type}>
 {labels[type]}
 </option>

 )}

 </select>

 </label>

 </>}

 <div className="sc-formrow">

 <label>

 Date

 <input
 required
 type="date"
 value={form.event_date}
 onChange={e=>setForm({
 ...form,event_date:e.target.value
 })}
 />

 </label>

 <label>

 Time (optional)

 <input
 type="time"
 value={form.event_time}
 onChange={e=>setForm({
 ...form,event_time:e.target.value
 })}
 />

 </label>

 </div>

 {!rescheduling&&<label>

 Description / Notes

 <textarea
 placeholder="Add details, contacts or instructions…"
 value={form.description}
 onChange={e=>setForm({
 ...form,description:e.target.value
 })}
 />

 </label>}

 <div className="sc-actions">

 <button
 type="button"
 className="sc-button"
 disabled={busy}
 onClick={closeEditor}>
 Cancel
 </button>

 <button
 type="submit"
 className="sc-button sc-primary"
 disabled={busy}>
 {busy?"Saving…":
 rescheduling?"Save New Date":"Save Event"}
 </button>

 </div>

 </form>

 </div>

 </div>}

 {selectedEvent&&<div
 className="sc-modal"
 onClick={closeDetails}>

 <div
 className="sc-dialog"
 role="dialog"
 aria-modal="true"
 aria-label="Event details"
 onClick={e=>e.stopPropagation()}>

 <div className="sc-dialog-top">

 <h3>Event Details</h3>

 <button
 type="button"
 className="sc-close"
 aria-label="Close event details"
 disabled={busy}
 onClick={closeDetails}>
 ×
 </button>

 </div>

 <div className="sc-detail-card">

 <span style={{
 color:colors[selectedEvent.type],
 fontWeight:750,
 fontSize:12,
 textTransform:"uppercase",
 letterSpacing:1
 }}>
 {labels[selectedEvent.type]}
 </span>

 <h3>{selectedEvent.title}</h3>

 <p>{selectedEvent.projectName}</p>

 <p>
 {format(selectedEvent.date)}
 {" · "}
 {formatTime(selectedEvent.time)}
 </p>

 {selectedEvent.description&&
 <p>{selectedEvent.description}</p>}

 </div>

 {error&&
 <p className="sc-error" role="alert">{error}</p>}

 <div className="sc-menu">

 {selectedEvent.custom&&<>

 <button
 type="button"
 className="sc-menu-button"
 disabled={busy}
 onClick={()=>editEvent(selectedEvent)}>
 <span>✎ Edit Event</span>
 <span>›</span>
 </button>

 <button
 type="button"
 className="sc-menu-button"
 disabled={busy}
 onClick={()=>editEvent(selectedEvent,true)}>
 <span>↻ Reschedule Event</span>
 <span>›</span>
 </button>

 </>}

 {onOpenProject&&<button
 type="button"
 className="sc-menu-button"
 disabled={busy}
 onClick={()=>{
 const id=selectedEvent.projectId;
 setSelectedEvent(null);
 onOpenProject(id);
 }}>
 <span>↗ Open Project</span>
 <span>›</span>
 </button>}

 {selectedEvent.custom?

 <button
 type="button"
 className="sc-menu-button sc-menu-danger"
 disabled={busy||!userId}
 onClick={()=>deleteEvent(selectedEvent)}>
 <span>
 {busy?"Deleting…":"Delete Event"}
 </span>
 <span>×</span>
 </button>

 :

 <button
 type="button"
 className="sc-menu-button sc-menu-danger"
 disabled={busy||!userId}
 onClick={()=>hideEvent(selectedEvent)}>
 <span>Remove from Calendar</span>
 <span>×</span>
 </button>

 }

 </div>

 <p className="sc-muted" style={{marginTop:16}}>

 {selectedEvent.custom
 ?"Changes are saved to your cloud calendar."
 :"This event is linked to a project or task. Removing it only hides it on this device. To change its actual date, open the original project or task."}

 </p>

 </div>

 </div>}

 {showHidden&&<div
 className="sc-modal"
 onClick={()=>setShowHidden(false)}>

 <div
 className="sc-dialog"
 role="dialog"
 aria-modal="true"
 aria-label="Hidden events"
 onClick={e=>e.stopPropagation()}>

 <div className="sc-dialog-top">

 <h3>Hidden Events</h3>

 <button
 type="button"
 className="sc-close"
 aria-label="Close hidden events"
 onClick={()=>setShowHidden(false)}>
 ×
 </button>

 </div>

 <p className="sc-muted">
 Restore automatic events previously hidden
 on this device.
 </p>

 {error&&
 <p className="sc-error" role="alert">{error}</p>}

 {hiddenEvents.map(e=>

 <div
 className="sc-hidden-row"
 key={hiddenKey(e)}>

 <div>

 <strong>{e.title}</strong>

 <small>{e.projectName}</small>

 <small>{format(e.date)}</small>

 </div>

 <button
 type="button"
 className="sc-button"
 onClick={()=>restoreEvent(e)}>
 Restore
 </button>

 </div>

 )}

 {!hiddenEvents.length&&
 <p className="sc-muted">
 No current hidden events.
 </p>}

 <div className="sc-actions">

 <button
 type="button"
 className="sc-button"
 onClick={()=>setShowHidden(false)}>
 Done
 </button>

 {hidden.length>0&&
 <button
 type="button"
 className="sc-button sc-primary"
 onClick={restoreAll}>
 Restore All
 </button>}

 </div>

 </div>

 </div>}

 </section>;

}
