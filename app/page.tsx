"use client";

import {useEffect,useState} from "react";
import type {FormEvent} from "react";
import type {User} from "@supabase/supabase-js";
import {supabase} from "../lib/supabase";
import ProjectFiles from "./ProjectFiles";
import DesignStudio from "./DesignStudio";
import Operations from "./Operations";
import MobileNavigation from "./MobileNavigation";
import ProjectNotes from "./ProjectNotes";
import SmartCalendar from "./SmartCalendar";
import DailySiteLog from "./DailySiteLog";
import FinancialCenter from "./FinancialCenter";
import ProjectOverview from "./ProjectOverview";

type Project={
 id:string;
 name:string;
 address:string|null;
 status:string;
 budget:number;
 start_date:string|null;
 end_date:string|null;
 created_at:string;
};

type Task={
 id?:string;
 project_id:string;
 status:string;
 title?:string;
 name?:string;
 due_date?:string|null;
 priority?:string;
 category?:string;
 phase?:string;
};

type Section="dashboard"|"projects"|"tasks"|"finances"|"design"|"files"|"notes"|"settings"|"archived"|"calendar"|"dailylog";

const blank={
 name:"",
 address:"",
 status:"planning",
 budget:"",
 start_date:"",
 end_date:""
};

const money=(n:number)=>Number(n||0).toLocaleString("en-US",{
 style:"currency",
 currency:"USD",
 maximumFractionDigits:0
});

const date=(s:string|null|undefined)=>s
 ?new Date(s.slice(0,10)+"T12:00:00").toLocaleDateString("en-US",{
 month:"short",day:"numeric",year:"numeric"
 })
 :"Not scheduled";

const title=(s:string)=>s.replace(/_/g," ").replace(/^./,x=>x.toUpperCase());

const putnam=(p:Project)=>/158\s+putnam/i.test(p.name+" "+(p.address||""));

const day=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;

const projectTabs=[
 ["projects","Overview"],
 ["tasks","Tasks"],
 ["finances","Finances"],
 ["design","Design"],
 ["files","Files"],
 ["notes","Notes"],
 ["dailylog","Daily Log"],
 ["settings","Settings"]
] as const;

function ProjectIcon({section}:{section:Section}){
 return <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 {section==="projects"&&<>
 <rect x="3" y="3" width="7" height="7" rx="1.5"/>
 <rect x="14" y="3" width="7" height="7" rx="1.5"/>
 <rect x="3" y="14" width="7" height="7" rx="1.5"/>
 <rect x="14" y="14" width="7" height="7" rx="1.5"/>
 </>}
 {section==="tasks"&&<>
 <rect x="3" y="3" width="18" height="18" rx="3"/>
 <path d="m7 12 3 3 7-7"/>
 </>}
 {section==="finances"&&<>
 <rect x="3" y="5" width="18" height="15" rx="3"/>
 <path d="M3 9h18M16 14h5M16 17h5"/>
 </>}
 {section==="design"&&<>
 <path d="m12 3 9 9-9 9-9-9 9-9Z"/>
 <path d="m8 12 4-4 4 4-4 4-4-4Z"/>
 </>}
 {section==="files"&&<>
 <path d="M3 7V5a2 2 0 0 1 2-2h5l3 4h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>
 <path d="M3 10h18"/>
 </>}
 {section==="notes"&&<>
 <rect x="5" y="3" width="15" height="18" rx="2"/>
 <path d="M3 7h4M3 12h4M3 17h4M10 8h6M10 12h6M10 16h4"/>
 </>}
 {section==="dailylog"&&<>
 <rect x="5" y="4" width="14" height="17" rx="2"/>
 <rect x="9" y="2" width="6" height="4" rx="1"/>
 <path d="M9 10h6M9 14h6M9 18h4"/>
 </>}
 {section==="settings"&&<>
 <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>
 <circle cx="12" cy="12" r="6"/>
 <circle cx="12" cy="12" r="2"/>
 </>}
 </svg>;
}

export default function Home(){

 const [user,U]=useState<User|null>(null);
 const [ready,R]=useState(false);
 const [projects,P]=useState<Project[]>([]);
 const [tasks,T]=useState<Task[]>([]);
 const [spent,S]=useState(0);
 const [taskError,TE]=useState("");
 const [expenseError,EE]=useState("");

 const [email,E]=useState("");
 const [password,W]=useState("");
 const [busy,B]=useState(false);
 const [error,ER]=useState("");
 const [message,M]=useState("");

 const [section,N]=useState<Section>("dashboard");
 const [selected,Q]=useState<string|null>(null);
 const [featured,F]=useState<string|null>(null);
 const [unit,V]=useState(1);
 const [filter,FL]=useState("all");
 const [search,SE]=useState("");

 const [form,FM]=useState(blank);
 const [editing,ED]=useState<string|null>(null);
 const [showForm,SF]=useState(false);

 const [covers,C]=useState<Record<string,string>>({});
 const [coverBusy,CB]=useState<string|null>(null);
 const [refresh,RF]=useState(0);
 const [full,FU]=useState<string|null>(null);
 const [hour,H]=useState<number|null>(null);

 useEffect(()=>{
 const tick=()=>H(new Date().getHours());
 tick();
 const i=window.setInterval(tick,60000);
 return()=>window.clearInterval(i);
 },[]);

 useEffect(()=>{
 supabase.auth.getUser().then(({data,error})=>{
 if(error)ER(error.message);
 U(data.user);
 R(true);
 }).catch(()=>{
 ER("Could not connect. Please try again.");
 R(true);
 });

 const {data:{subscription}}=
 supabase.auth.onAuthStateChange((_,s)=>U(s?.user??null));

 return()=>subscription.unsubscribe();
 },[]);

 async function load(){
 const {data,error}=await supabase
 .from("projects")
 .select("*")
 .order("created_at",{ascending:false});

 if(error)ER(error.message);
 else P(data||[]);
 }

 useEffect(()=>{
 if(user){
 void load();
 }else{
 P([]);
 T([]);
 S(0);
 C({});
 Q(null);
 F(null);
 N("dashboard");
 SF(false);
 FU(null);
 ED(null);
 }
 },[user]);

 useEffect(()=>{
 if(!user)return;

 let stop=false;

 async function run(){

 const ids=new Set(
 projects.filter(p=>p.status!=="archived").map(p=>p.id)
 );

 const all:Task[]=[];
 let failure="";

 for(let offset=0;;offset+=500){

 const r=await supabase
 .from("project_tasks")
 .select("*")
 .eq("user_id",user!.id)
 .order("id")
 .range(offset,offset+499);

 if(r.error){
 failure=r.error.message;
 break;
 }

 all.push(...(r.data||[]));

 if((r.data||[]).length<500)break;
 }

 let totalSpent=0;
 let expenseFailure="";

 for(let offset=0;;offset+=500){

 const expenses=await supabase
 .from("project_expenses")
 .select("project_id,amount")
 .eq("user_id",user!.id)
 .order("id")
 .range(offset,offset+499);

 if(expenses.error){
 expenseFailure=expenses.error.message;
 break;
 }

 totalSpent+=(expenses.data||[])
 .filter(x=>ids.has(x.project_id))
 .reduce((a,x)=>a+Number(x.amount||0),0);

 if((expenses.data||[]).length<500)break;
 }

 if(stop)return;

 TE(failure);
 T(failure?[]:all);
 EE(expenseFailure);
 S(expenseFailure?0:totalSpent);
 }

 void run();

 return()=>{stop=true};

 },[user,projects,section,selected,refresh]);

 useEffect(()=>{
 if(!user)return;

 let stop=false;

 async function run(){

 const r=await supabase
 .from("project_files")
 .select("project_id,storage_path,created_at")
 .eq("user_id",user!.id)
 .eq("category","Project Cover")
 .order("created_at",{ascending:false});

 if(r.error){
 if(!stop)ER(r.error.message);
 return;
 }

 const map=new Map<string,string>();

 for(const row of r.data||[]){
 if(!map.has(row.project_id)){
 map.set(row.project_id,row.storage_path);
 }
 }

 const urls:Record<string,string>={};

 await Promise.all([...map].map(async([id,path])=>{
 const {data}=await supabase.storage
 .from("project-files")
 .createSignedUrl(path,3600);

 if(data?.signedUrl)urls[id]=data.signedUrl;
 }));

 if(!stop)C(urls);
 }

 void run();

 const i=window.setInterval(run,45*60000);

 return()=>{
 stop=true;
 window.clearInterval(i);
 };

 },[user,refresh]);

 useEffect(()=>{
 if(!full)return;

 const close=(e:KeyboardEvent)=>{
 if(e.key==="Escape")FU(null);
 };

 window.addEventListener("keydown",close);

 return()=>window.removeEventListener("keydown",close);
 },[full]);

 async function login(reset=false){

 B(true);
 ER("");
 M("");

 try{

 if(reset){

 if(!email)throw Error("Enter your email first.");

 const {error}=await supabase.auth.resetPasswordForEmail(
 email,{
 redirectTo:location.origin+"/reset"
 });

 if(error)throw error;

 M("Password reset email requested.");

 }else{

 const {error}=await supabase.auth.signInWithPassword({
 email,password
 });

 if(error)throw error;

 }

 }catch(e){

 ER((e as {message?:string}).message||"Authentication failed.");

 }finally{

 B(false);

 }

 }

 function navigate(s:Section){
 N(s);
 Q(null);
 SF(false);
 ED(null);
 FL(s==="archived"?"archived":"all");
 SE("");
 M("");
 ER("");
 }

 function open(p:Project,s:Section="projects"){
 N(s);
 Q(p.id);
 F(p.id);
 SF(false);
 ED(null);
 V(1);
 M("");
 ER("");
 }

 function create(){
 navigate("projects");
 FM(blank);
 SF(true);
 }

 function edit(p:Project){
 N("settings");
 Q(p.id);
 F(p.id);
 ED(p.id);

 FM({
 name:p.name,
 address:p.address||"",
 status:p.status,
 budget:String(p.budget||0),
 start_date:p.start_date||"",
 end_date:p.end_date||""
 });

 SF(true);
 M("");
 ER("");
 }

 function switchProjectTab(p:Project,s:Section){

 if(section===s)return;

 if(section==="settings"&&showForm){
 if(!window.confirm("Leave the project editor without saving?"))return;
 }

 N(s);
 Q(p.id);
 F(p.id);
 SF(false);
 ED(null);
 M("");
 ER("");
 }

 async function save(e:FormEvent){

 e.preventDefault();

 if(!user)return;

 if(!form.name.trim()){
 ER("Enter a project name.");
 return;
 }

 B(true);
 ER("");

 const payload={
 name:form.name.trim(),
 address:form.address.trim()||null,
 status:form.status,
 budget:Number(form.budget||0),
 start_date:form.start_date||null,
 end_date:form.end_date||null
 };

 try{

 const r=editing
 ?await supabase.from("projects")
 .update(payload)
 .eq("id",editing)
 .eq("user_id",user.id)
 :await supabase.from("projects")
 .insert({...payload,user_id:user.id});

 if(r.error)throw r.error;

 SF(false);
 ED(null);
 M("Project saved successfully.");
 await load();

 }catch(e){

 ER((e as {message?:string}).message||"Could not save project.");

 }finally{

 B(false);

 }

 }

 async function archive(p:Project){

 if(!user||!confirm(
 p.status==="archived"
 ?"Restore this project?"
 :"Archive this project?"
 ))return;

 const r=await supabase
 .from("projects")
 .update({
 status:p.status==="archived"?"planning":"archived"
 })
 .eq("id",p.id)
 .eq("user_id",user.id);

 if(r.error)ER(r.error.message);
 else{
 navigate("archived");
 await load();
 }

 }

 async function remove(p:Project){

 if(!user||prompt(
 `PERMANENT DELETE: Type the project name exactly to delete "${p.name}" and its linked records.`
 )!==p.name)return;

 B(true);

 try{

 const r=await supabase
 .from("projects")
 .delete()
 .eq("id",p.id)
 .eq("user_id",user.id);

 if(r.error)throw r.error;

 navigate("projects");
 M("Project deleted. Check file storage separately.");
 await load();

 }catch(e){

 ER((e as {message?:string}).message||"Could not delete project.");

 }finally{

 B(false);

 }

 }

 async function upload(p:Project,file?:File){

 if(!file||!user)return;

 if(!["image/jpeg","image/png","image/webp"].includes(file.type)
 ||file.size>10485760){

 ER("Choose a JPG, PNG or WebP image under 10 MB.");
 return;

 }

 CB(p.id);
 ER("");

 try{

 const id=crypto.randomUUID();

 const path=`${user.id}/${p.id}/${id}.${file.type.split("/")[1]}`;

 const r=await supabase.storage
 .from("project-files")
 .upload(path,file,{
 contentType:file.type,
 upsert:false
 });

 if(r.error)throw r.error;

 const db=await supabase
 .from("project_files")
 .insert({
 id,
 project_id:p.id,
 user_id:user.id,
 unit_number:null,
 category:"Project Cover",
 file_name:file.name,
 storage_path:path,
 mime_type:file.type,
 size_bytes:file.size
 });

 if(db.error){
 await supabase.storage.from("project-files").remove([path]);
 throw db.error;
 }

 RF(x=>x+1);
 M("Cover updated.");

 }catch(e){

 ER((e as {message?:string}).message||"Upload failed.");

 }finally{

 CB(null);

 }

 }

 const picker=(p:Project)=><label
 className="v4-picker"
 title="Change cover photo">

 {coverBusy===p.id?"…":"📷"}

 <input
 type="file"
 accept="image/jpeg,image/png,image/webp"
 disabled={coverBusy!==null}
 onChange={e=>{
 void upload(p,e.currentTarget.files?.[0]);
 e.currentTarget.value="";
 }}/>

 </label>;

 const live=projects.filter(p=>p.status!=="archived");

 const current=projects.find(p=>p.id===selected);

 const hero=live.find(p=>p.id===featured)
 ||live.find(putnam)
 ||live[0];

 const active=live.filter(p=>p.status==="active").length;

 const budget=live.reduce((a,p)=>a+Number(p.budget||0),0);

 const ids=new Set(live.map(p=>p.id));

 const all=tasks.filter(t=>ids.has(t.project_id));

 const done=all.filter(t=>t.status==="done").length;

 const progress=(id:string)=>{
 const rows=tasks.filter(t=>t.project_id===id);

 return rows.length
 ?Math.round(100*rows.filter(t=>t.status==="done").length/rows.length)
 :0;
 };

 const photo=(p:Project)=>covers[p.id]||(putnam(p)?"/putnam-cover.jpg":"");

 const today=day(new Date());

 const next=new Date();

 next.setDate(next.getDate()+7);

 const horizon=day(next);

 const pending=all.filter(t=>t.status!=="done");

 const due=pending.filter(t=>
 t.due_date&&t.due_date.slice(0,10)<=today
 );

 const inspections=pending.filter(t=>
 /inspection/i.test(t.title||t.name||"")
 &&t.due_date
 &&t.due_date.slice(0,10)>=today
 &&t.due_date.slice(0,10)<=horizon
 );

 const overdue=due.filter(t=>t.due_date!.slice(0,10)<today);

 const shown=projects.filter(p=>
 (filter==="all"?p.status!=="archived":p.status===filter)
 &&`${p.name} ${p.address||""}`.toLowerCase()
 .includes(search.toLowerCase())
 );

 const cycle=(n:number)=>{
 if(hero&&live.length){
 F(live[(live.indexOf(hero)+n+live.length)%live.length].id);
 }
 };

 const bar=(value:number)=>
 <div className="v4-track">
 <i style={{width:`${value}%`}}/>
 </div>;

 const nav=(s:Section,label:string,icon:string)=>
 <button
 className={section===s&&!current?"chosen":""}
 onClick={()=>navigate(s)}>
 <span>{icon}</span>
 {label}
 </button>;

 const projectForm=<form className="v4-form" onSubmit={save}>

 <h3>{editing?"Edit Project":"New Project"}</h3>

 <div className="v4-formgrid">

 {([
 ["name","Project name","text"],
 ["address","Address","text"],
 ["budget","Budget (USD)","number"],
 ["start_date","Start date","date"],
 ["end_date","Target end date","date"]
 ] as const).map(([k,l,t])=>

 <label key={k}>

 {l}

 <input
 required={k==="name"}
 type={t}
 min={t==="number"?0:undefined}
 step={t==="number"?"0.01":undefined}
 value={form[k]}
 onChange={e=>FM({...form,[k]:e.target.value})}
 />

 </label>

 )}

 <label>

 Status

 <select
 value={form.status}
 onChange={e=>FM({...form,status:e.target.value})}>

 {["planning","active","on_hold","completed",
 ...(editing?["archived"]:[])].map(s=>

 <option key={s} value={s}>{title(s)}</option>

 )}

 </select>

 </label>

 </div>

 <button className="v4-primary" disabled={busy}>
 {busy?"Saving…":"Save Project"}
 </button>

 {" "}

 <button
 type="button"
 className="secondary"
 onClick={()=>SF(false)}>
 Cancel
 </button>

 </form>;

 if(!ready)return <div className="auth">Loading BuildPilot…</div>;

 if(!user)return <div className="auth">

 <div className="brand">Build<span>Pilot</span></div>

 <h2>Welcome back</h2>

 <p>Secure construction project management</p>

 <label>

 Email

 <input
 type="email"
 value={email}
 onChange={e=>E(e.target.value)}
 />

 </label>

 <label>

 Password

 <input
 type="password"
 value={password}
 onChange={e=>W(e.target.value)}
 onKeyDown={e=>{
 if(e.key==="Enter")void login();
 }}/>

 </label>

 {error&&<p className="error">{error}</p>}

 {message&&<p>{message}</p>}

 <button disabled={busy} onClick={()=>login()}>
 Sign in
 </button>

 <button
 className="secondary"
 disabled={busy}
 onClick={()=>login(true)}>
 Forgot password?
 </button>

 </div>;

 return <div className="v4">

 <style>{`

 .v4{display:grid;grid-template-columns:220px minmax(0,1fr);min-height:100vh;background:#f1f5fb;color:#142744;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:14px}

 .v4 *{box-sizing:border-box}

 .v4 button{cursor:pointer}

 .v4 button:focus-visible,.v4 input:focus-visible{outline:2px solid #287aff;outline-offset:2px}

 .v4-side{padding:24px 14px;background:#f8faff;border-right:1px solid #dce5f1}

 .v4-logo{font-size:25px;font-weight:850;letter-spacing:-1px;margin:0 8px 30px}

 .v4-logo b{color:#0866ef}

 .v4-label{font-size:11px;font-weight:800;letter-spacing:1px;color:#64748b;margin:22px 8px 9px;text-transform:uppercase}

 .v4-nav{display:grid;gap:5px}

 .v4-nav button{display:flex;align-items:center;gap:9px;text-align:left;width:100%;background:transparent!important;color:#314966!important;border:0!important;padding:10px 9px!important;border-radius:10px!important;font-size:13px!important;white-space:normal;overflow-wrap:anywhere}

 .v4-nav button.chosen,.v4-nav button:hover{background:#e0edff!important;color:#075bd6!important}

 .v4-nav img{width:32px;height:26px;object-fit:cover;border-radius:5px}

 .v4-dot{width:7px;height:7px;border-radius:50%;background:#19a65a;flex-shrink:0;margin-left:auto}

 .v4-subnav{padding-left:14px}

 .v4-main{padding:22px clamp(14px,2vw,30px);min-width:0}

 .v4-top{display:flex;gap:12px;justify-content:space-between;align-items:center;margin-bottom:18px}

 .v4-search{max-width:480px;width:100%;border:1px solid #dce5f2!important;background:#eaf0f9!important;border-radius:22px!important;padding:10px 16px!important}

 .v4 h1{font-size:clamp(26px,3vw,40px);letter-spacing:-1.3px;margin:0 0 5px;color:#102449}

 .v4 h2{font-size:18px;margin:0;color:#142744}

 .v4-muted{color:#64748b;font-size:12px}

 .v4-greeting{margin-bottom:17px}

 .v4-feature{display:grid;grid-template-columns:minmax(0,2.1fr) minmax(250px,1fr);gap:14px;margin-bottom:16px}

 .v4-hero{position:relative;min-height:300px;border-radius:18px;overflow:hidden;background:#254666;display:flex;flex-direction:column;justify-content:space-between;padding:20px;color:white}

 .v4-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center}

 .v4-hero:after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#071c37b0,transparent 80%);pointer-events:none}

 .v4-hero>*:not(img){position:relative;z-index:1}

 .v4-hero h2{color:white;font-size:clamp(24px,2.6vw,36px);margin:10px 0 4px;max-width:80%;text-shadow:0 1px 6px #0008}

 .v4-pill{display:inline-block;background:#173552b0;color:white;border:1px solid #ffffff60;padding:6px 10px;border-radius:20px;font-size:12px}

 .v4-hero-actions{display:flex;justify-content:space-between;align-items:center;gap:8px}

 .v4-hero button,.v4-picker{background:#fff!important;color:#124a9c!important;border:0!important;border-radius:12px!important;padding:9px 12px!important;font-weight:700;cursor:pointer}

 .v4-picker input{display:none}

 .v4-tools{position:absolute!important;right:12px;top:12px;display:flex;gap:6px}

 .v4-panel{background:white;border:1px solid #e0e7f2;border-radius:17px;padding:16px;margin-bottom:16px;min-width:0;box-shadow:0 3px 12px #173b6507}

 .v4-feature .v4-panel{margin:0}

 .v4-metrics{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}

 .v4-metric{background:#f6f9fe;border:1px solid #e5edf7;border-radius:12px;padding:12px;min-width:0}

 .v4-metric strong{display:block;font-size:25px;margin:7px 0;color:#122b50}

 .v4-track{height:6px;background:#e1e8f2;border-radius:20px;overflow:hidden;margin:7px 0}

 .v4-track i{display:block;height:100%;background:#21a65b;border-radius:20px}

 .v4-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:13px}

 .v4-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:12px}

 .v4-card{border:1px solid #e0e7f1;border-radius:13px;overflow:hidden;background:white;min-width:0}

 .v4-cardphoto{height:112px;position:relative;background:#e1eaf5;display:grid;place-items:center;color:#7890ac}

 .v4-cardphoto img{width:100%;height:100%;object-fit:cover;position:absolute;inset:0}

 .v4-status{position:absolute;right:7px;top:7px;background:#e8effb;color:#315b91;padding:4px 8px;border-radius:12px;font-size:11px;font-weight:700}

 .v4-status.active{background:#d6f7e3;color:#08733b}

 .v4-cardbody{padding:11px;overflow-wrap:anywhere}

 .v4-cardname{background:none!important;color:#142744!important;border:0!important;padding:0!important;text-align:left;font-weight:750!important;font-size:13px!important}

 .v4-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #eaf0f6}

 .v4-row:last-child{border:0}

 .v4-bottom{display:grid;grid-template-columns:1.15fr 1fr;gap:14px}

 .v4-design{background:linear-gradient(135deg,#fff,#e4efff);display:flex;flex-direction:column;justify-content:center;gap:12px}

 .v4-formgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:15px}

 .v4-form label{display:grid;gap:5px}

 .v4-form input,.v4-form select{width:100%;min-width:0}

 .v4-form{padding:15px;background:#f5f8fd;border-radius:12px;margin-bottom:15px}

 .v4-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}

 .v4-actions button{font-size:11px!important;padding:6px 8px!important}

 .v4-error{color:#a91b1b;background:#fff1f0;padding:10px;border-radius:8px}

 .v4-message{color:#137346;background:#e5f7ed;padding:10px;border-radius:8px}

 .v4-modal{position:fixed;inset:0;z-index:9999;background:#08182af5;display:grid;place-items:center;padding:30px}

 .v4-modal img{max-width:100%;max-height:85vh;object-fit:contain}

 .v4-modal button{position:absolute;top:15px;right:15px}

 .v4-link{background:transparent!important;color:#0866df!important;border:0!important;padding:4px!important;font-weight:700!important}

 .v4-finance{display:flex;gap:18px;flex-wrap:wrap}

 .v4-finance strong{display:block;margin-top:4px;font-size:17px}

 .v4-alert{color:#b45309!important}

 .v4-unit{display:flex;gap:8px;margin:12px 0}

 .v4 textarea{width:100%}

 .v4-select{max-width:160px}

 .v4-projecthero{margin-bottom:16px}

 .v4-projecthero img{object-fit:contain;background:#1b344d}

 .v4-projecthero:after{background:linear-gradient(90deg,#071c3790,transparent 65%)}

 .v4-project-tabs{display:none}

 .v4 .v4-primary,.v4 .v4-project-edit,.v4 .v4-unit button:not(.secondary){background:#0866ef!important;color:#fff!important;border:0!important;border-radius:11px!important;font-weight:650!important}

 .v4 .v4-danger,.v4 .bp3-ops .bp3-remove{background:#fff0ef!important;color:#c62828!important;border:1px solid #f7d6d3!important;border-radius:10px!important;font-weight:650!important}

 .v4 .v4-danger:disabled,.v4 .v4-primary:disabled{opacity:.55;cursor:wait}

 .v4 .v4-operations-hidden{display:none!important}

 @media(max-width:1050px){

 .v4{grid-template-columns:185px minmax(0,1fr)}

 .v4-feature{grid-template-columns:1fr}

 .v4-cards{grid-template-columns:repeat(auto-fit,minmax(170px,1fr))}

 }

 @media(max-width:700px){

 .v4{display:block}

 .v4-side{padding:12px}

 .v4-logo{margin:0 0 8px}

 .v4-nav{display:flex;flex-wrap:wrap}

 .v4-nav>button,.v4-nav>div{width:auto;max-width:100%}

 .v4-label{margin:10px 0 5px}

 .v4-main{padding:14px}

 .v4-bottom{grid-template-columns:1fr}

 .v4-hero{min-height:245px}

 .v4-formgrid{grid-template-columns:1fr}

 .v4-cards{grid-template-columns:repeat(2,minmax(0,1fr))}

 .v4-top{flex-wrap:wrap}

 .v4-subnav{padding-left:0}

 .v4-metric strong{font-size:22px}

 .v4 .v4-hero h2{max-width:100%;padding-top:18px}

 .v4 .v4-hero-actions{flex-wrap:wrap}

 .v4 .v4-finance>div{flex:1 1 120px;min-width:0}

 .v4 .v4-panel{max-width:100%}

 .v4 .v4-row>div{min-width:0;overflow-wrap:anywhere}

 .v4 .v4-projecthero img{object-fit:contain}

 .v4 .v4-form input,.v4 .v4-form select,.v4 textarea{font-size:16px}

 .v4 .v4-project-tabs{
 display:grid;
 grid-template-columns:repeat(12,minmax(0,1fr));
 gap:6px;
 padding:8px;
 margin:0 0 12px;
 background:#fff;
 border:1px solid #e0e7f2;
 border-radius:17px;
 box-shadow:0 3px 12px #173b6507;
 }

 .v4 .v4-project-tabs button{
 grid-column:span 3;
 display:flex;
 flex-direction:column;
 align-items:center;
 justify-content:center;
 gap:6px;
 min-height:65px;
 min-width:0;
 width:100%;
 margin:0!important;
 padding:10px 3px!important;
 border:0!important;
 border-radius:12px!important;
 background:#f6f9fe!important;
 color:#314966!important;
 font-size:11px!important;
 font-weight:650!important;
 line-height:1.2;
 white-space:nowrap;
 box-shadow:none!important;
 }

 .v4 .v4-project-tabs button:nth-child(n+5){grid-column:span 3}

 .v4 .v4-project-tabs button.selected{background:#e0edff!important;color:#0866ef!important}

 .v4 .v4-project-tabs button:active{transform:scale(.97)}

 .v4 .v4-project-tabs svg{flex-shrink:0}

 .v4 .v4-project-tabs button:disabled{opacity:.55;cursor:wait}

 .v4 .v4-project-summary.v4-summary-hidden{display:none!important}

 .v4 .v4-project-summary{padding:14px;gap:14px;margin-bottom:12px}

 .v4 .v4-project-summary strong{font-size:16px}

 .v4 .v4-project-heading{gap:8px;margin-bottom:12px}

 .v4 .v4-project-heading h1{font-size:25px;line-height:1.2;letter-spacing:-.8px;overflow-wrap:anywhere}

 .v4 .v4-project-heading p{margin:6px 0}

 .v4 .v4-primary,
 .v4 .v4-unit button:not(.secondary),
 .v4 .bp3-ops button:not(.bp3-secondary):not(.bp3-remove){
 background:#0866ef!important;
 color:#ffffff!important;
 border:0!important;
 border-radius:11px!important;
 font-weight:650!important;
 }

 .v4 .v4-project-settings .v4-actions{
 display:grid;
 grid-template-columns:repeat(3,minmax(0,1fr));
 gap:8px;
 margin-top:14px;
 }

 .v4 .v4-project-settings .v4-actions button{
 min-height:44px;
 font-size:13px!important;
 padding:10px 8px!important;
 }

 .v4 .bp3-ops{margin:12px 0}

 .v4 .bp3-ops h2{margin-bottom:10px}

 .v4 .bp3-ops .bp3-panel h3{margin:0 0 12px}

 .v4 .bp3-ops input,.v4 .bp3-ops select{font-size:16px}

 .v4 .bp3-ops .bp3-form>button{min-height:44px}

 .v4 .bp3-ops .bp3-secondary{background:#edf4ff!important;color:#245ca7!important}

 .v4 .bp3-ops .bp3-phase{align-items:center}

 }

 @media(max-width:360px){

 .v4-cards{grid-template-columns:1fr}

 .v4 .v4-project-tabs button{font-size:10px!important}

 }

 `}</style>

 <MobileNavigation/>

 <aside className="v4-side">

 <div className="v4-logo">▥ Build<b>Pilot</b></div>

 <div className="v4-label">Workspace</div>

 <nav className="v4-nav">

 {nav("dashboard","Dashboard","▦")}
 {nav("calendar","Calendar","▣")}
 {nav("tasks","All Tasks","☑")}
 {nav("finances","Finances","$")}
 {nav("design","Design","◇")}
 {nav("files","Files","▱")}
 {nav("dailylog","Daily Site Log","📋")}

 <button onClick={create}>＋ New Project</button>

 </nav>

 <div className="v4-label">My Projects</div>

 <nav className="v4-nav">

 {live.map(p=><div key={p.id}>

 <button
 className={selected===p.id?"chosen":""}
 aria-expanded={selected===p.id}
 onClick={()=>selected===p.id?navigate("dashboard"):open(p)}>

 {photo(p)?<img src={photo(p)} alt=""/>:<span>▥</span>}

 {p.name}

 {p.status==="active"&&<i className="v4-dot"/>}

 </button>

 {selected===p.id&&<div className="v4-subnav">

 {([
 ["projects","Overview"],
 ["tasks","Tasks & Schedule"],
 ["finances","Finances"],
 ["design","Design Studio"],
 ["files","Photos & Files"],
 ["notes","Project Notes"],
 ["dailylog","Daily Site Log"],
 ["settings","Project Settings"]
 ] as const).map(([s,l])=>

 <button
 key={s}
 className={section===s?"chosen":""}
 onClick={()=>switchProjectTab(p,s)}>

 {l}

 </button>

 )}

 </div>}

 </div>)}

 </nav>

 <div className="v4-label">Archive</div>

 <nav className="v4-nav">

 {nav("archived","Archived Projects","▧")}

 </nav>

 </aside>

 <main className="v4-main">

 <div className="v4-top">

 <input
 className="v4-search"
 aria-label="Search projects"
 placeholder="Search projects…"
 value={search}
 onChange={e=>{
 if(current||!["dashboard","projects","archived"].includes(section)){
 navigate("projects");
 }
 SE(e.target.value);
 }}/>

 <button
 className="secondary"
 onClick={()=>supabase.auth.signOut()}>
 Sign out
 </button>

 </div>

 {error&&<p className="v4-error" role="alert">{error}</p>}

 {message&&<p className="v4-message">{message}</p>}

 {current&&section!=="dashboard"?<>

 <div className="v4-heading v4-project-heading">

 <div>

 <button
 className="v4-link"
 onClick={()=>navigate("dashboard")}>
 ← Back to Dashboard
 </button>

 {section!=="projects"&&<>

 <h1>{current.name}</h1>

 <p className="v4-muted">
 {current.address||"No address added"} · {title(current.status)}
 </p>

 </>}

 </div>

 <button
 className="v4-project-edit"
 onClick={()=>edit(current)}>
 Edit Project
 </button>

 </div>

 <nav className="v4-project-tabs" aria-label="Project navigation">

 {projectTabs.map(([s,label])=>

 <button
 key={s}
 type="button"
 className={section===s?"selected":""}
 aria-current={section===s?"page":undefined}
 disabled={busy}
 onClick={()=>switchProjectTab(current,s)}>

 <ProjectIcon section={s}/>

 <span>{label}</span>

 </button>

 )}

 </nav>

 {section!=="projects"&&<section className="v4-panel v4-finance v4-project-summary v4-summary-hidden">

 <div>
 Project Budget
 <strong>{money(current.budget)}</strong>
 </div>

 <div>
 Start Date
 <strong>{date(current.start_date)}</strong>
 </div>

 <div>
 Target End Date
 <strong>{date(current.end_date)}</strong>
 </div>

 <div>
 Tasks completed
 <strong>{taskError?"—":progress(current.id)+"%"}</strong>
 </div>

 </section>}

 {section==="settings"&&<section className="v4-panel v4-project-settings">

 <h2>Project Settings</h2>

 {showForm&&projectForm}

 <div className="v4-actions">

 <button
 className="v4-primary"
 onClick={()=>edit(current)}>
 Edit
 </button>

 <button
 className="secondary"
 onClick={()=>archive(current)}>
 {current.status==="archived"?"Restore":"Archive"}
 </button>

 <button
 className="secondary v4-danger"
 disabled={busy}
 onClick={()=>remove(current)}>
 Delete
 </button>

 </div>

 </section>}

 {section==="projects"&&

 <ProjectOverview
 key={current.id}
 project={current}
 userId={user.id}
 cover={photo(current)}
 coverPicker={picker(current)}
 onExpandCover={()=>{
 const image=photo(current);
 if(image)FU(image);
 }}
 onNavigate={s=>switchProjectTab(current,s)}
 />

 }

 {(["projects","tasks"].includes(section))&&

 <div
 className={section==="projects"?"v4-operations-hidden":""}
 hidden={section==="projects"}>

 <Operations
 key={current.id}
 projectId={current.id}
 userId={user.id}
 projectBudget={Number(current.budget||0)}
 mode="tasks"
 />

 </div>

 }

 {section==="calendar"&&<>

 <div className="v4-heading">

 <h2>Project Calendar</h2>

 <button
 className="v4-link"
 onClick={()=>switchProjectTab(current,"projects")}>
 ← Project Overview
 </button>

 </div>

 {taskError&&<p className="v4-error">
 Task data unavailable: {taskError}
 </p>}

 <SmartCalendar
 key={current.id}
 projects={[current]}
 tasks={tasks.filter(t=>t.project_id===current.id)}
 onOpenProject={id=>{
 const p=projects.find(project=>project.id===id);
 if(p)open(p);
 }}
 />

 </>}

 {section==="finances"&&

 <FinancialCenter
 key={current.id}
 projectId={current.id}
 userId={user.id}
 projectBudget={Number(current.budget||0)}
 projectName={current.name}
 />

 }

 {section==="dailylog"&&

 <DailySiteLog
 key={current.id}
 projectId={current.id}
 projectName={current.name}
 />

 }

 {(["notes","design","files"].includes(section))&&<>

 {putnam(current)&&<div className="v4-unit">

 {[1,2,3].map(n=>

 <button
 key={n}
 className={unit===n?"v4-primary":"secondary"}
 onClick={()=>V(n)}>

 Unit {n}

 </button>

 )}

 </div>}

 {section==="notes"&&

 <ProjectNotes
 projectId={current.id}
 userId={user.id}
 unit={putnam(current)?unit:0}
 />

 }

 {section==="design"&&(putnam(current)?

 <DesignStudio
 key={current.id+unit}
 projectId={current.id}
 userId={user.id}
 unit={unit}
 />

 :<p>Design Studio is currently configured for 158 Putnam Ave only.</p>)}

 {section==="files"&&<>

 {putnam(current)&&<>

 <h2>Shared Project Files</h2>

 <ProjectFiles
 key={current.id+"shared"}
 projectId={current.id}
 userId={user.id}
 unit={null}
 />

 <h2>Unit {unit} Files</h2>

 </>}

 <ProjectFiles
 key={current.id+unit}
 projectId={current.id}
 userId={user.id}
 unit={putnam(current)?unit:null}
 />

 </>}

 </>}

 </>:<>

 {section==="dashboard"&&<>

 <div className="v4-greeting">

 <h1>

 {hour===null?"Welcome back":
 hour<12?"Good morning":
 hour<18?"Good afternoon":"Good evening"}, Cesar!{" "}

 {hour===null?"✨":
 hour<12?"☀️":
 hour<18?"🌤️":"🌙"}

 </h1>

 <div className="v4-muted">
 Here's your construction workspace at a glance.
 </div>

 </div>

 <div className="v4-feature">

 <section className="v4-hero">

 {hero&&photo(hero)&&<img src={photo(hero)} alt={hero.name}/>}

 <div>

 <span className="v4-pill">● Featured Project</span>

 <h2>{hero?.name||"Your next project starts here"}</h2>

 <p>{hero?.address||"Construction Project"}</p>

 </div>

 {hero&&<div className="v4-tools">

 {picker(hero)}

 {photo(hero)&&<button
 aria-label="View full image"
 onClick={()=>FU(photo(hero))}>
 ⛶
 </button>}

 </div>}

 <div className="v4-hero-actions">

 {live.length>1&&<button
 aria-label="Previous project"
 onClick={()=>cycle(-1)}>
 ‹
 </button>}

 <button onClick={()=>hero?open(hero):create()}>

 {hero?"View Project →":"Create Project"}

 </button>

 {live.length>1&&hero&&<>

 <span>{live.indexOf(hero)+1} / {live.length}</span>

 <button
 aria-label="Next project"
 onClick={()=>cycle(1)}>
 ›
 </button>

 </>}

 </div>

 </section>

 <section className="v4-panel">

 <h2>▥ Portfolio Performance</h2>

 <div className="v4-metrics">

 <div className="v4-metric">

 Active Projects

 <strong>{active}</strong>

 <span className="v4-muted">
 {live.length} current projects
 </span>

 </div>

 <div className="v4-metric">

 Completed Tasks

 <strong>{taskError?"—":`${done}/${all.length}`}</strong>

 {bar(all.length?100*done/all.length:0)}

 <span className="v4-muted">

 {taskError?"Unavailable":
 `${all.length?(100*done/all.length).toFixed(1):0}% complete`}

 </span>

 </div>

 <div className="v4-metric">

 Upcoming Inspections

 <strong>{taskError?"—":inspections.length}</strong>

 <span className="v4-muted">
 Dated inspection tasks · 7 days
 </span>

 </div>

 <div className="v4-metric">

 Overdue Tasks

 <strong className="v4-alert">
 {taskError?"—":overdue.length}
 </strong>

 <span className="v4-muted">
 Dated unfinished tasks
 </span>

 </div>

 </div>

 </section>

 </div>

 </>}

 {taskError&&<p className="v4-error">
 Task data unavailable: {taskError}
 </p>}

 {(["dashboard","projects","archived"].includes(section))&&

 <section className="v4-panel">

 <div className="v4-heading">

 <h2>
 {section==="archived"?"Archived Projects":"▦ Your Projects"}
 </h2>

 <div className="v4-actions">

 <select
 className="v4-select"
 aria-label="Filter projects"
 value={filter}
 onChange={e=>FL(e.target.value)}>

 {["all","active","planning","on_hold","completed","archived"].map(s=>

 <option key={s} value={s}>
 {s==="all"?"All current":title(s)}
 </option>

 )}

 </select>

 <button className="v4-primary" onClick={create}>
 ＋ New Project
 </button>

 {section==="dashboard"&&<button
 className="v4-link"
 onClick={()=>navigate("projects")}>
 View All →
 </button>}

 </div>

 </div>

 {showForm&&projectForm}

 <div className="v4-cards">

 {shown.map(p=><article className="v4-card" key={p.id}>

 <div className="v4-cardphoto">

 {photo(p)?<img src={photo(p)} alt={p.name}/>:"No cover photo"}

 <span className={"v4-status "+p.status}>
 {title(p.status)}
 </span>

 </div>

 <div className="v4-cardbody">

 <button
 className="v4-cardname"
 onClick={()=>open(p)}>
 {p.name} →
 </button>

 <div className="v4-muted">
 {p.address||"No address added"}
 </div>

 <div className="v4-row">

 <strong>{taskError?"—":progress(p.id)+"%"}</strong>

 <div style={{flex:1}}>{bar(progress(p.id))}</div>

 </div>

 <div className="v4-muted">
 Task completion · {date(p.end_date)}
 </div>

 <strong>{money(p.budget)}</strong>

 <div className="v4-actions">

 {picker(p)}

 <button
 className="v4-link"
 onClick={()=>open(p)}>
 Open →
 </button>

 {section!=="dashboard"&&<>

 <button
 className="secondary"
 onClick={()=>edit(p)}>
 Edit
 </button>

 <button
 className="secondary"
 onClick={()=>archive(p)}>
 {p.status==="archived"?"Restore":"Archive"}
 </button>

 <button
 className="secondary v4-danger"
 disabled={busy}
 onClick={()=>remove(p)}>
 Delete
 </button>

 </>}

 </div>

 </div>

 </article>)}

 </div>

 {!shown.length&&<p className="v4-muted">
 No matching projects.
 </p>}

 </section>}

 {section==="dashboard"&&<>

 <div className="v4-bottom">

 <section className="v4-panel">

 <div className="v4-heading">

 <h2>☑ Today's Priorities</h2>

 <button
 className="v4-link"
 onClick={()=>navigate("tasks")}>
 View All Tasks →
 </button>

 </div>

 {due.slice()
 .sort((a,b)=>(a.due_date||"").localeCompare(b.due_date||""))
 .slice(0,5)
 .map((t,i)=><div className="v4-row" key={i}>

 <div>

 <strong>{t.title||t.name||"Task"}</strong>

 <div className="v4-muted">

 {projects.find(p=>p.id===t.project_id)?.name}
 {" · "}
 {date(t.due_date)}

 </div>

 </div>

 <button
 className="v4-link"
 onClick={()=>{

 const p=projects.find(p=>p.id===t.project_id);

 if(p)open(p,"tasks");

 }}>

 Open →

 </button>

 </div>)}

 {!due.length&&<p className="v4-muted">

 {taskError?"Task data unavailable.":
 "No unfinished tasks with a due date today or earlier."}

 </p>}

 </section>

 <section className="v4-panel v4-design">

 <span className="v4-muted">DESIGN STUDIO</span>

 <h2>Plan. Visualize. Build.</h2>

 <p>Explore kitchen and bathroom designs.</p>

 <button
 className="v4-primary"
 onClick={()=>{

 const p=live.find(putnam);

 if(p)open(p,"design");
 else navigate("design");

 }}>

 Open Design Studio →

 </button>

 </section>

 </div>

 <section className="v4-panel v4-finance">

 <div>
 Planned Budget
 <strong>{money(budget)}</strong>
 </div>

 <div>
 Total Spent
 <strong>{expenseError?"—":money(spent)}</strong>
 </div>

 <div>
 Remaining Budget
 <strong>{expenseError?"—":money(budget-spent)}</strong>
 </div>

 <div>
 Completed Projects
 <strong>{live.filter(p=>p.status==="completed").length}</strong>
 </div>

 </section>

 </>}

 {section==="calendar"&&

 <SmartCalendar
 projects={live}
 tasks={all}
 onOpenProject={id=>{
 const p=projects.find(project=>project.id===id);
 if(p)open(p);
 }}
 />

 }

 {(["tasks","finances","design","files","dailylog"].includes(section))&&

 <section className="v4-panel">

 <h2>
 {section==="tasks"?"All Tasks":
 section==="dailylog"?"Daily Site Log":
 section==="finances"?"Financial Command Center":
 title(section)}
 </h2>

 {section==="finances"&&<p>

 Portfolio budget: {money(budget)}
 {" · "}
 Spent: {expenseError?"Unavailable":money(spent)}

 </p>}

 {section==="tasks"&&<p>

 {taskError?"Task data unavailable":
 `${done} of ${all.length} tasks completed`}

 </p>}

 <p className="v4-muted">
 {section==="dailylog"
 ?"Select a project to create or view daily construction reports."
 :section==="finances"
 ?"Select a project to open its Financial Command Center."
 :"Select a project to manage its records."}
 </p>

 {live.map(p=><div className="v4-row" key={p.id}>

 <span>{p.name}</span>

 <button
 className="v4-link"
 onClick={()=>open(p,section)}>
 Open →
 </button>

 </div>)}

 {!live.length&&<p className="v4-muted">
 No current projects.
 </p>}

 </section>}

 </>}

 {full&&<div
 className="v4-modal"
 role="dialog"
 aria-modal="true"
 aria-label="Project cover image"
 onClick={()=>FU(null)}>

 <button onClick={()=>FU(null)}>Close ✕</button>

 <img
 src={full}
 alt="Full project cover"
 onClick={e=>e.stopPropagation()}
 />

 </div>}

 </main>

 </div>;

}
