
"use client";

import {useEffect,useState} from "react";
import type {ReactNode} from "react";
import {supabase} from "../lib/supabase";

type Project={
 id:string;
 name:string;
 address:string|null;
 status:string;
 budget:number;
 start_date:string|null;
 end_date:string|null;
};

type Task={
 id:string;
 title:string;
 status:string;
 priority?:string;
 due_date:string|null;
};

type EventRow={
 id:string;
 title:string;
 event_type:string;
 event_date:string;
 event_time:string|null;
};

type Note={
 unit_number:number;
 content:string;
 updated_at:string|null;
};

type Shortcut=
 "tasks"|"calendar"|"dailylog"|
 "design"|"files"|"finances"|"notes";

type Props={
 project:Project;
 userId:string;
 cover:string;
 coverPicker:ReactNode;
 onExpandCover:()=>void;
 onNavigate:(section:Shortcut)=>void;
};

const PHASES=[
 "Pre-Construction",
 "Demolition",
 "Sitework & Excavation",
 "Foundation",
 "Framing",
 "Roofing & Exterior",
 "MEP Rough-In",
 "Insulation & Drywall",
 "Interior Finishes",
 "Final Installations",
 "Landscaping & Site Completion",
 "Inspections & Completion"
];

const phaseOf=(name:string)=>
 PHASES.find(p=>name.startsWith(p+" | "))||
 "Custom / Unassigned";

const clean=(name:string)=>{
 const phase=phaseOf(name);
 return phase==="Custom / Unassigned"
 ?name:name.slice(phase.length+3);
};

const excluded=(name:string)=>{
 const s=name.trim().toLowerCase();
 return s.startsWith("sales & closing |")||
 s==="pre-construction | project budget approval"||
 s==="project budget approval";
};

const completed=(t:Task)=>t.status==="done";

const percent=(rows:Task[])=>rows.length
 ?Math.round(rows.filter(completed).length/
 rows.length*100):0;

const localDay=()=>{
 const d=new Date();
 return `${d.getFullYear()}-${String(
 d.getMonth()+1
 ).padStart(2,"0")}-${String(
 d.getDate()
 ).padStart(2,"0")}`;
};

const formatDate=(s?:string|null)=>s
 ?new Date(s.slice(0,10)+"T12:00:00")
 .toLocaleDateString("en-US",{
 month:"short",day:"numeric",year:"numeric"
 })
 :"Not scheduled";

const formatTime=(s?:string|null)=>{
 if(!s)return "All day";
 const [h,m]=s.split(":").map(Number);
 return `${h%12||12}:${String(m).padStart(2,"0")} ${h>=12?"PM":"AM"}`;
};

function Icon({name}:{name:string}){
 return <svg
 width="22" height="22"
 viewBox="0 0 24 24"
 fill="none"
 stroke="currentColor"
 strokeWidth="1.7"
 strokeLinecap="round"
 strokeLinejoin="round"
 aria-hidden="true">

 {name==="tasks"&&<>
 <rect x="4" y="3" width="16" height="18" rx="3"/>
 <path d="m8 12 3 3 5-6"/>
 </>}

 {name==="calendar"&&<>
 <rect x="3" y="5" width="18" height="16" rx="3"/>
 <path d="M7 3v4M17 3v4M3 10h18M8 15h2M14 15h2"/>
 </>}

 {name==="dailylog"&&<>
 <rect x="5" y="4" width="15" height="17" rx="2"/>
 <path d="M9 2h7v5H9zM9 11h7M9 15h7"/>
 </>}

 {name==="design"&&<>
 <path d="M3 21V3h18L3 21Z"/>
 <path d="M7 14V7h7"/>
 </>}

 {name==="files"&&<>
 <path d="M3 6h7l3 3h8v11H3Z"/>
 </>}

 {name==="finances"&&<>
 <rect x="3" y="5" width="18" height="15" rx="3"/>
 <path d="M3 10h18M16 15h5"/>
 </>}

 {name==="notes"&&<>
 <rect x="5" y="3" width="15" height="18" rx="2"/>
 <path d="M3 7h4M3 12h4M3 17h4M10 8h6M10 12h6M10 16h4"/>
 </>}

 {name==="building"&&<>
 <path d="M3 21h18M5 21V8l7-5 7 5v13"/>
 <path d="M9 21v-5h6v5M9 10h1M14 10h1"/>
 </>}

 </svg>;
}

export default function ProjectOverview(props:Props){
 return <Overview
 key={props.userId+":"+props.project.id}
 {...props}
 />;
}

function Overview({
 project,userId,cover,coverPicker,
 onExpandCover,onNavigate
}:Props){

 const [tasks,setTasks]=useState<Task[]>([]);
 const [events,setEvents]=useState<EventRow[]>([]);
 const [notes,setNotes]=useState<Note[]>([]);

 const [loading,setLoading]=useState(true);
 const [taskError,setTaskError]=useState("");
 const [eventError,setEventError]=useState("");
 const [noteError,setNoteError]=useState("");

 const [selectedPhase,setSelectedPhase]=
 useState<string|null>(null);

 const [showAll,setShowAll]=useState(false);
 const [hidden,setHidden]=useState<string[]>([]);
 const [today,setToday]=useState(localDay);

 useEffect(()=>{

 let cancelled=false;
 let running=false;

 async function load(){

 if(running)return;
 running=true;

 try{

 setToday(localDay());

 try{
 const saved=JSON.parse(
 localStorage.getItem(
 "buildpilot-calendar-hidden-v2-"+userId
 )||"[]"
 );

 if(!cancelled)setHidden(
 Array.isArray(saved)
 ?saved.filter(x=>typeof x==="string")
 :[]
 );

 }catch{
 if(!cancelled)setHidden([]);
 }

 const taskRequest=async()=>{

 const rows:Task[]=[];

 for(let offset=0;;offset+=500){

 const r=await supabase
 .from("project_tasks")
 .select("id,title,status,priority,due_date")
 .eq("project_id",project.id)
 .eq("user_id",userId)
 .order("id")
 .range(offset,offset+499);

 if(r.error)throw r.error;

 rows.push(...(r.data||[]));

 if((r.data||[]).length<500)break;

 }

 return rows;

 };

 const eventRequest=async()=>{

 const rows:EventRow[]=[];

 for(let offset=0;;offset+=500){

 const r=await supabase
 .from("calendar_events")
 .select("id,title,event_type,event_date,event_time")
 .eq("project_id",project.id)
 .eq("user_id",userId)
 .gte("event_date",localDay())
 .order("event_date")
 .order("id")
 .range(offset,offset+499);

 if(r.error)throw r.error;

 rows.push(...(r.data||[]));

 if((r.data||[]).length<500)break;

 }

 return rows;

 };

 const results=await Promise.allSettled([

 taskRequest(),

 eventRequest(),

 supabase.from("project_notes")
 .select("unit_number,content,updated_at")
 .eq("project_id",project.id)
 .eq("user_id",userId)
 .order("updated_at",{ascending:false})

 ] as const);

 if(cancelled)return;

 const [t,e,n]=results;

 if(t.status==="fulfilled"){
 setTasks(t.value);
 setTaskError("");
 }else{
 setTaskError("Could not load construction tasks.");
 }

 if(e.status==="fulfilled"){
 setEvents(e.value);
 setEventError("");
 }else{
 setEventError("Could not load calendar events.");
 }

 if(n.status==="fulfilled"&&!n.value.error){
 setNotes(n.value.data||[]);
 setNoteError("");
 }else{
 setNoteError("Could not load project notes.");
 }

 }finally{

 running=false;

 if(!cancelled)setLoading(false);

 }

 }

 void load();

 const timer=window.setInterval(()=>{
 if(document.visibilityState==="visible"){
 void load();
 }
 },15000);

 const refresh=()=>{void load()};

 window.addEventListener("focus",refresh);

 return()=>{
 cancelled=true;
 window.clearInterval(timer);
 window.removeEventListener("focus",refresh);
 };

 },[project.id,userId]);

 const construction=tasks.filter(t=>!excluded(t.title));

 const finished=construction.filter(completed).length;

 const overall=percent(construction);

 const late=construction.filter(t=>
 !completed(t)&&t.due_date&&
 t.due_date.slice(0,10)<today
 );

 const groups=[
 ...PHASES,
 ...(construction.some(t=>
 phaseOf(t.title)==="Custom / Unassigned"
 )?["Custom / Unassigned"]:[])
 ].map(name=>{

 const rows=construction.filter(t=>
 phaseOf(t.title)===name
 );

 const done=rows.filter(completed).length;

 return {
 name,rows,done,
 progress:percent(rows),
 complete:rows.length>0&&done===rows.length,
 active:rows.some(t=>t.status==="in_progress")
 };

 });

 const currentPhase=
 groups.find(g=>g.active)||
 groups.find(g=>g.rows.length>0&&!g.complete);

 const activePhase=
 groups.find(g=>g.name===selectedPhase)||
 currentPhase||groups[0];

 const phaseTasks=activePhase.rows.slice().sort((a,b)=>

 Number(completed(a))-Number(completed(b))||

 Number(b.status==="in_progress")-
 Number(a.status==="in_progress")||

 a.title.localeCompare(b.title)

 );

 type Agenda={
 id:string;
 title:string;
 date:string;
 time?:string|null;
 kind:string;
 automatic:boolean;
 };

 const agenda:Agenda[]=[];

 tasks.forEach(t=>{

 if(!t.due_date||
 ["done","completed"].includes(t.status))return;

 const date=t.due_date.slice(0,10);

 if(date<today)return;

 agenda.push({
 id:`task-${t.id}-0`,
 title:clean(t.title),
 date,
 kind:/inspection/i.test(t.title)
 ?"inspection":"task",
 automatic:true
 });

 });

 if(project.start_date&&
 project.start_date.slice(0,10)>=today){

 agenda.push({
 id:project.id+"-start",
 title:"Project Start",
 date:project.start_date.slice(0,10),
 kind:"start",
 automatic:true
 });

 }

 if(project.end_date&&
 project.end_date.slice(0,10)>=today){

 agenda.push({
 id:project.id+"-deadline",
 title:"Project Deadline",
 date:project.end_date.slice(0,10),
 kind:"deadline",
 automatic:true
 });

 }

 events.forEach(e=>agenda.push({
 id:e.id,
 title:e.title,
 date:e.event_date.slice(0,10),
 time:e.event_time,
 kind:e.event_type,
 automatic:false
 }));

 const upcoming=agenda.filter(e=>
 e.date>=today&&
 (!e.automatic||!hidden.includes(
 JSON.stringify([e.id,project.id,e.date])
 ))
 ).sort((a,b)=>
 a.date.localeCompare(b.date)||
 (a.time||"").localeCompare(b.time||"")||
 a.title.localeCompare(b.title)
 );

 const milestone=upcoming.find(e=>
 ["inspection","deadline"].includes(e.kind)
 );

 const recentNote=notes.find(n=>n.content?.trim());

 const shortcuts:{
 name:Shortcut;
 label:string;
 description:string;
 }[]=[

 {name:"tasks",label:"Tasks & Schedule",
 description:"Manage construction tasks"},

 {name:"calendar",label:"Calendar",
 description:"Events and inspections"},

 {name:"dailylog",label:"Daily Site Log",
 description:"Daily construction reports"},

 {name:"design",label:"Design Studio",
 description:"Selections and finishes"},

 {name:"files",label:"Project Files",
 description:"Photos and documents"},

 {name:"finances",label:"Finances",
 description:"Project financial records"}

 ];

 const status=project.status.replace(/_/g," ");

 const eventColors:Record<string,string>={
 task:"#2563eb",
 inspection:"#16a34a",
 delivery:"#ea580c",
 meeting:"#7c3aed",
 deadline:"#9333ea",
 start:"#0891b2",
 other:"#64748b"
 };

 return <div className="pvp">

 <style>{`

 .pvp{
 color:#092744;
 min-width:0;
 font-family:-apple-system,BlinkMacSystemFont,
 'Segoe UI',sans-serif;
 }

 .pvp *{box-sizing:border-box}

 .pvp .pvp-card{
 background:#fff;
 border:1px solid #e1e8f0;
 border-radius:19px;
 padding:20px;
 min-width:0;
 box-shadow:0 4px 18px #09274406;
 }

 .pvp h2{
 font-size:18px;
 letter-spacing:-.4px;
 margin:0;
 color:#092744;
 }

 .pvp .pvp-muted{
 font-size:12px;
 color:#718096;
 line-height:1.6;
 }

 .pvp .pvp-label{
 font-size:10px;
 letter-spacing:1.1px;
 text-transform:uppercase;
 font-weight:750;
 color:#718096;
 }

 .pvp .pvp-header{
 display:flex;
 align-items:center;
 justify-content:space-between;
 margin-bottom:16px;
 gap:12px;
 }

 .pvp .pvp-hero{
 display:grid;
 grid-template-columns:1.25fr 1fr;
 overflow:hidden;
 padding:0;
 margin-bottom:16px;
 }

 .pvp .pvp-photo{
 position:relative;
 min-height:270px;
 background:#e4ebf3;
 display:grid;
 place-items:center;
 overflow:hidden;
 }

 .pvp .pvp-photo img{
 position:absolute;
 inset:0;
 width:100%;
 height:100%;
 object-fit:contain;
 background:#092744;
 }

 .pvp .pvp-placeholder{
 display:grid;
 justify-items:center;
 gap:10px;
 color:#8295aa;
 }

 .pvp .pvp-placeholder svg{
 width:44px;
 height:44px;
 }

 .pvp .pvp-photo-tools{
 position:absolute;
 top:12px;
 right:12px;
 display:flex;
 align-items:center;
 gap:6px;
 z-index:2;
 }

 .pvp .pvp-cover-label{
 position:absolute;
 left:14px;
 bottom:14px;
 background:#092744b8;
 color:white;
 font-size:10px;
 letter-spacing:1px;
 border-radius:8px;
 padding:8px 11px;
 }

 .pvp .pvp-progress-area{
 padding:26px;
 display:flex;
 flex-direction:column;
 justify-content:center;
 }

 .pvp .pvp-big{
 font-size:clamp(42px,5vw,64px);
 letter-spacing:-3px;
 font-weight:750;
 line-height:1.15;
 margin:9px 0;
 }

 .pvp .pvp-big small{
 font-size:27px;
 letter-spacing:-1px;
 }

 .pvp .pvp-track{
 height:7px;
 background:#e8eef5;
 border-radius:20px;
 overflow:hidden;
 margin:10px 0;
 }

 .pvp .pvp-track i{
 display:block;
 height:100%;
 background:#007aff;
 border-radius:20px;
 transition:width .3s ease;
 }

 .pvp .pvp-dates{
 display:grid;
 grid-template-columns:1fr 1fr;
 gap:12px;
 border-top:1px solid #edf1f5;
 padding-top:18px;
 margin-top:20px;
 }

 .pvp .pvp-dates strong{
 display:block;
 font-size:13px;
 margin-top:7px;
 }

 .pvp .pvp-status{
 background:#e7effb;
 color:#315b91;
 padding:6px 10px;
 border-radius:20px;
 font-size:11px;
 font-weight:700;
 text-transform:capitalize;
 width:fit-content;
 }

 .pvp .pvp-status.active{
 background:#e6f7ed;
 color:#168044;
 }

 .pvp .pvp-kpis{
 display:grid;
 grid-template-columns:1.1fr 1.2fr .7fr;
 gap:12px;
 margin-bottom:16px;
 }

 .pvp .pvp-kpi{
 padding:17px;
 }

 .pvp .pvp-kpi strong{
 display:block;
 font-size:17px;
 margin:9px 0 4px;
 letter-spacing:-.3px;
 overflow-wrap:anywhere;
 }

 .pvp .pvp-layout{
 display:grid;
 grid-template-columns:minmax(0,1fr)
 minmax(0,1.05fr);
 align-items:start;
 gap:16px;
 }

 .pvp .pvp-right{
 display:grid;
 gap:16px;
 min-width:0;
 }

 .pvp button{
 cursor:pointer;
 font-family:inherit;
 }

 .pvp .pvp-button{
 background:#edf4ff!important;
 color:#0866ef!important;
 border:0!important;
 border-radius:10px!important;
 padding:10px 13px!important;
 margin:0!important;
 font-size:12px!important;
 font-weight:650!important;
 box-shadow:none!important;
 }

 .pvp .pvp-link{
 background:transparent!important;
 color:#0866ef!important;
 border:0!important;
 padding:4px!important;
 margin:0!important;
 font-size:12px!important;
 font-weight:650!important;
 box-shadow:none!important;
 }

 .pvp .pvp-phase{
 display:flex!important;
 align-items:center;
 gap:10px;
 width:100%;
 text-align:left;
 border:0!important;
 background:transparent!important;
 color:#314966!important;
 border-radius:10px!important;
 padding:12px 9px!important;
 margin:3px 0!important;
 font-size:12px!important;
 box-shadow:none!important;
 min-height:48px;
 }

 .pvp .pvp-phase:hover,
 .pvp .pvp-phase.selected{
 background:#edf4ff!important;
 color:#0866ef!important;
 }

 .pvp .pvp-phase-name{
 flex:1;
 min-width:0;
 font-weight:600;
 overflow-wrap:anywhere;
 }

 .pvp .pvp-phase-name small{
 display:block;
 font-size:10px;
 color:#8291a5;
 margin-top:4px;
 font-weight:400;
 }

 .pvp .pvp-dot{
 width:15px;
 height:15px;
 border:1.5px solid #cbd5e1;
 border-radius:50%;
 display:grid;
 place-items:center;
 flex-shrink:0;
 font-size:10px;
 }

 .pvp .pvp-dot.done{
 background:#22a65b;
 border-color:#22a65b;
 color:white;
 }

 .pvp .pvp-dot.active{
 background:#007aff;
 border-color:#007aff;
 box-shadow:0 0 0 3px #dbeafe;
 }

 .pvp .pvp-phase-value{
 font-size:12px;
 font-weight:700;
 flex-shrink:0;
 }

 .pvp .pvp-task{
 display:flex;
 align-items:center;
 gap:10px;
 padding:11px 0;
 border-bottom:1px solid #edf1f5;
 font-size:12px;
 }

 .pvp .pvp-task:last-child{
 border-bottom:0;
 }

 .pvp .pvp-task-name{
 flex:1;
 min-width:0;
 overflow-wrap:anywhere;
 }

 .pvp .pvp-task-name small{
 display:block;
 margin-top:4px;
 color:#718096;
 font-size:10px;
 }

 .pvp .pvp-task-check{
 width:18px;
 height:18px;
 border:1.5px solid #cbd5e1;
 border-radius:50%;
 display:grid;
 place-items:center;
 color:#16a34a;
 flex-shrink:0;
 }

 .pvp .pvp-task-check.done{
 background:#e8f8ee;
 border-color:#22a65b;
 }

 .pvp .pvp-event{
 display:flex;
 align-items:center;
 gap:12px;
 padding:12px 0;
 border-bottom:1px solid #edf1f5;
 }

 .pvp .pvp-event:last-child{
 border:0;
 }

 .pvp .pvp-datebox{
 min-width:48px;
 text-align:center;
 background:#f1f5fb;
 border-radius:11px;
 padding:8px;
 flex-shrink:0;
 }

 .pvp .pvp-datebox span{
 display:block;
 color:#718096;
 font-size:10px;
 text-transform:uppercase;
 }

 .pvp .pvp-datebox strong{
 font-size:22px;
 }

 .pvp .pvp-event-info{
 flex:1;
 min-width:0;
 overflow-wrap:anywhere;
 }

 .pvp .pvp-event-info b{
 display:block;
 font-size:12px;
 }

 .pvp .pvp-event-info small{
 display:block;
 margin-top:5px;
 font-size:11px;
 }

 .pvp .pvp-note{
 background:#fffcf4;
 border-left:3px solid #e6b85c;
 padding:12px;
 border-radius:0 9px 9px 0;
 font-size:13px;
 line-height:1.7;
 white-space:pre-wrap;
 overflow-wrap:anywhere;
 display:-webkit-box;
 -webkit-line-clamp:5;
 -webkit-box-orient:vertical;
 overflow:hidden;
 }

 .pvp .pvp-shortcuts{
 display:grid;
 grid-template-columns:repeat(3,minmax(0,1fr));
 gap:12px;
 margin-top:14px;
 }

 .pvp .pvp-shortcut{
 display:flex!important;
 align-items:center;
 gap:12px;
 text-align:left;
 padding:16px!important;
 margin:0!important;
 background:white!important;
 color:#092744!important;
 border:1px solid #e1e8f0!important;
 border-radius:15px!important;
 box-shadow:0 3px 12px #09274405!important;
 min-width:0;
 }

 .pvp .pvp-shortcut:hover{
 border-color:#9ec5ff!important;
 background:#f8fbff!important;
 }

 .pvp .pvp-icon{
 width:42px;
 height:42px;
 background:#edf4ff;
 color:#007aff;
 display:grid;
 place-items:center;
 border-radius:12px;
 flex-shrink:0;
 }

 .pvp .pvp-shortcut b{
 display:block;
 font-size:12px;
 }

 .pvp .pvp-shortcut small{
 display:block;
 font-size:10px;
 color:#718096;
 margin-top:5px;
 }

 .pvp .pvp-error{
 color:#b42318;
 font-size:12px;
 }

 @media(max-width:1050px){

 .pvp .pvp-hero{
 grid-template-columns:1fr 1fr;
 }

 .pvp .pvp-progress-area{
 padding:20px;
 }

 .pvp .pvp-card{
 padding:15px;
 }

 .pvp .pvp-hero{
 padding:0;
 }

 .pvp .pvp-shortcuts{
 grid-template-columns:repeat(2,minmax(0,1fr));
 }

 }

 @media(max-width:800px){

 .pvp .pvp-layout{
 grid-template-columns:1fr;
 }

 .pvp .pvp-hero{
 grid-template-columns:1fr;
 }

 .pvp .pvp-photo{
 min-height:230px;
 }

 }

 @media(max-width:500px){

 .pvp .pvp-kpis{
 grid-template-columns:1fr 1fr;
 gap:8px;
 }

 .pvp .pvp-kpi:last-child{
 grid-column:1/-1;
 }

 .pvp .pvp-kpi strong{
 font-size:15px;
 }

 .pvp .pvp-shortcut{
 flex-direction:column;
 text-align:center;
 justify-content:center;
 padding:14px 8px!important;
 }

 .pvp .pvp-shortcut small{
 display:none;
 }

 .pvp .pvp-card{
 border-radius:15px;
 }

 .pvp .pvp-phase{
 min-height:48px;
 }

 }

 `}</style>

 <section className="pvp-card pvp-hero">

 <div className="pvp-photo">

 {cover?<img src={cover} alt={project.name}/>

 :<div className="pvp-placeholder">
 <Icon name="building"/>
 <span>No project cover yet</span>
 </div>}

 <div className="pvp-photo-tools">

 {coverPicker}

 {cover&&<button
 type="button"
 className="pvp-button"
 aria-label="Expand project cover"
 onClick={onExpandCover}>
 ⛶
 </button>}

 </div>

 <span className="pvp-cover-label">
 PROJECT COVER
 </span>

 </div>

 <div className="pvp-progress-area">

 <span className={"pvp-status "+project.status}>
 ● {status}
 </span>

 <div className="pvp-label"
 style={{marginTop:22}}>
 Overall Construction Progress
 </div>

 <div className="pvp-big">

 {loading||taskError?"—":overall}

 {!loading&&!taskError&&<small>%</small>}

 </div>

 <div className="pvp-track">
 <i style={{width:taskError?"0%":overall+"%"}}/>
 </div>

 <span className="pvp-muted">

 {loading?"Loading construction checklist…":
 taskError?"Task data unavailable":
 `${finished} of ${construction.length} tasks completed`}

 </span>

 <div className="pvp-dates">

 <div>
 <span className="pvp-label">Start Date</span>
 <strong>{formatDate(project.start_date)}</strong>
 </div>

 <div>
 <span className="pvp-label">Target Completion</span>
 <strong>{formatDate(project.end_date)}</strong>
 </div>

 </div>

 </div>

 </section>

 <div className="pvp-kpis">

 <div className="pvp-card pvp-kpi">

 <span className="pvp-label">
 Current Focus
 </span>

 <strong>

 {loading||taskError?"—":
 currentPhase?.name||
 (construction.length
 ?"All tasks completed":"Not started")}

 </strong>

 <span className="pvp-muted">

 {currentPhase?.active
 ?"Work in progress"
 :"Based on construction checklist"}

 </span>

 </div>

 <div className="pvp-card pvp-kpi">

 <span className="pvp-label">
 Next Milestone
 </span>

 <strong>

 {loading||eventError||taskError?"—":
 milestone?.title||"Not scheduled"}

 </strong>

 <span className="pvp-muted">

 {milestone
 ?formatDate(milestone.date)
 :"Upcoming inspection or deadline"}

 </span>

 </div>

 <div className="pvp-card pvp-kpi">

 <span className="pvp-label">
 Overdue Tasks
 </span>

 <strong style={{
 color:late.length?"#c62828":"#168044",
 fontSize:25
 }}>

 {loading||taskError?"—":late.length}

 </strong>

 <button
 type="button"
 className="pvp-link"
 onClick={()=>onNavigate("tasks")}>
 Review Tasks →
 </button>

 </div>

 </div>

 <div className="pvp-layout">

 <section className="pvp-card">

 <div className="pvp-header">

 <div>

 <h2>Construction Roadmap</h2>

 <span className="pvp-muted">
 Select a phase to explore progress.
 </span>

 </div>

 </div>

 {taskError&&
 <p className="pvp-error">{taskError}</p>}

 {loading?<p className="pvp-muted">
 Loading roadmap…
 </p>:groups.map((g,i)=>

 <button
 type="button"
 key={g.name}
 className={"pvp-phase "+
 (activePhase.name===g.name?"selected":"")}
 aria-pressed={activePhase.name===g.name}
 onClick={()=>{
 setSelectedPhase(g.name);
 setShowAll(false);
 }}>

 <span className={"pvp-dot "+
 (g.complete?"done":
 currentPhase?.name===g.name||g.active
 ?"active":"")}>

 {g.complete?"✓":""}

 </span>

 <span className="pvp-phase-name">

 {String(i+1).padStart(2,"0")}. {g.name}

 <small>

 {taskError?"Unavailable":
 `${g.done} of ${g.rows.length} completed`}

 </small>

 </span>

 <span
 className="pvp-phase-value"
 style={{
 color:g.complete?"#16a34a":
 g.progress?"#007aff":"#94a3b8"
 }}>

 {taskError||!g.rows.length?"—":g.progress+"%"}

 </span>

 </button>

 )}

 <div style={{
 borderTop:"1px solid #edf1f5",
 marginTop:14,
 paddingTop:14,
 display:"flex",
 justifyContent:"space-between",
 alignItems:"center",
 gap:8
 }}>

 <span className="pvp-muted">
 {groups.filter(g=>g.complete).length}
 {" of 12 standard phases completed"}
 </span>

 <button
 type="button"
 className="pvp-link"
 onClick={()=>onNavigate("tasks")}>
 All Tasks →
 </button>

 </div>

 </section>

 <div className="pvp-right">

 <section className="pvp-card">

 <span className="pvp-label">
 Phase Details
 </span>

 <div className="pvp-header"
 style={{marginTop:10,marginBottom:8}}>

 <h2>{activePhase.name}</h2>

 <strong style={{
 fontSize:23,
 color:activePhase.complete
 ?"#16a34a":"#007aff"
 }}>

 {loading||taskError||
 !activePhase.rows.length
 ?"—":activePhase.progress+"%"}

 </strong>

 </div>

 <div className="pvp-track">

 <i style={{
 width:taskError?"0%":
 activePhase.progress+"%",
 background:activePhase.complete
 ?"#22a65b":"#007aff"
 }}/>

 </div>

 <p className="pvp-muted">

 {taskError?"Task data unavailable":
 `${activePhase.done} of ${activePhase.rows.length} tasks completed`}

 </p>

 {!taskError&&
 phaseTasks.slice(0,showAll?undefined:5).map(t=>

 <div className="pvp-task" key={t.id}>

 <span className={"pvp-task-check "+
 (completed(t)?"done":"")}>

 {completed(t)?"✓":
 t.status==="in_progress"?"•":""}

 </span>

 <span className="pvp-task-name">

 <span style={{
 textDecoration:completed(t)
 ?"line-through":"none",
 color:completed(t)?"#8491a3":undefined
 }}>

 {clean(t.title)}

 </span>

 {t.due_date&&<small>
 Due {formatDate(t.due_date)}
 </small>}

 </span>

 {t.status==="in_progress"&&
 <span style={{
 color:"#007aff",
 fontSize:10,
 flexShrink:0
 }}>
 In Progress
 </span>}

 </div>

 )}

 {!loading&&!taskError&&!phaseTasks.length&&
 <p className="pvp-muted">
 No tasks in this phase yet.
 </p>}

 <div style={{
 display:"flex",
 justifyContent:"space-between",
 flexWrap:"wrap",
 gap:8,
 marginTop:15
 }}>

 {phaseTasks.length>5&&
 <button
 type="button"
 className="pvp-link"
 onClick={()=>setShowAll(v=>!v)}>

 {showAll?"Show Less":
 `Show All ${phaseTasks.length} Tasks`}

 </button>}

 <button
 type="button"
 className="pvp-button"
 onClick={()=>onNavigate("tasks")}>
 Manage Tasks →
 </button>

 </div>

 </section>

 <section className="pvp-card">

 <div className="pvp-header">

 <h2>Coming Up Next</h2>

 <button
 type="button"
 className="pvp-link"
 onClick={()=>onNavigate("calendar")}>
 Calendar →
 </button>

 </div>

 {eventError&&
 <p className="pvp-error">{eventError}</p>}

 {taskError&&<p className="pvp-error">
 Scheduled tasks may be unavailable.
 </p>}

 {upcoming.slice(0,3).map(e=>{

 const d=new Date(e.date+"T12:00:00");

 return <div
 className="pvp-event"
 key={e.id}>

 <div className="pvp-datebox">

 <span>
 {d.toLocaleDateString("en-US",{
 month:"short"
 })}
 </span>

 <strong>{d.getDate()}</strong>

 </div>

 <div className="pvp-event-info">

 <b>{e.title}</b>

 <small style={{
 color:eventColors[e.kind]||"#64748b",
 textTransform:"capitalize"
 }}>

 {e.kind} · {formatTime(e.time)}

 </small>

 </div>

 </div>;

 })}

 {!upcoming.length&&<p className="pvp-muted">

 {loading?"Loading schedule…":
 eventError||taskError?"Schedule unavailable.":
 "No upcoming events scheduled."}

 </p>}

 </section>

 <section className="pvp-card">

 <div className="pvp-header">

 <h2>Project Notes</h2>

 <button
 type="button"
 className="pvp-link"
 onClick={()=>onNavigate("notes")}>
 Open Notes →
 </button>

 </div>

 {noteError&&
 <p className="pvp-error">{noteError}</p>}

 {recentNote?<>

 <div className="pvp-note">
 {recentNote.content}
 </div>

 <p className="pvp-muted">

 {recentNote.unit_number>0
 ?`Unit ${recentNote.unit_number}`
 :"Project Notes"}

 {" · Last saved "}
 {formatDate(recentNote.updated_at)}

 </p>

 </>:<p className="pvp-muted">

 {loading?"Loading notes…":
 noteError?"Notes unavailable.":
 "No saved project notes yet."}

 </p>}

 </section>

 </div>

 </div>

 <div style={{marginTop:24}}>

 <h2>Project Shortcuts</h2>

 <div className="pvp-shortcuts">

 {shortcuts.map(s=>

 <button
 type="button"
 key={s.name}
 className="pvp-shortcut"
 onClick={()=>onNavigate(s.name)}>

 <span className="pvp-icon">
 <Icon name={s.name}/>
 </span>

 <span style={{minWidth:0,flex:1}}>

 <b>{s.label}</b>

 <small>{s.description}</small>

 </span>

 <span style={{color:"#94a3b8"}}>›</span>

 </button>

 )}

 </div>

 </div>

 <div style={{
 textAlign:"center",
 margin:"24px 0 8px",
 color:"#94a3b8",
 fontSize:10,
 letterSpacing:1.5
 }}>

 BUILDPILOT · PROJECT WORKSPACE

 </div>

 </div>;

}
