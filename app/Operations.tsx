
'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {supabase} from '../lib/supabase';

type Expense={
 id:string;
 description:string;
 category:string;
 amount:number;
 expense_date:string;
 created_at:string;
};

type Task={
 id:string;
 title:string;
 status:string;
 priority:string;
 due_date:string|null;
 created_at:string;
};

const usd=(v:number)=>Number(v||0).toLocaleString('en-US',{
 style:'currency',
 currency:'USD'
});

const today=()=>{
 const d=new Date();
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};

const PHASES=[
 {
 name:'Pre-Construction',
 items:[
 'Project feasibility review',
 'Property survey',
 'Architectural plans review',
 'Engineering plans review',
 'Permit applications',
 'Building permit approval',
 'Construction schedule setup',
 'Subcontractor bidding',
 'Insurance verification',
 'Zoning verification',
 'Utility availability verification',
 'Construction document coordination',
 'Site logistics plan',
 'Temporary utilities setup',
 'Pre-construction meeting'
 ]},
 {
 name:'Demolition',
 items:[
 'Demolition permit verification',
 'Utility disconnects',
 'Site protection and fencing',
 'Hazardous materials assessment',
 'Building demolition',
 'Debris removal',
 'Demolition closeout'
 ]},
 {
 name:'Sitework & Excavation',
 items:[
 'Site layout and staking',
 'Erosion control installation',
 'Tree protection',
 'Excavation',
 'Soil removal',
 'Subgrade inspection',
 'Underground utility coordination',
 'Water service installation',
 'Sewer service installation',
 'Stormwater drainage',
 'Soil compaction verification'
 ]},
 {
 name:'Foundation',
 items:[
 'Footing layout',
 'Footing forms and reinforcement',
 'Footing inspection',
 'Footing concrete pour',
 'Foundation wall forms and reinforcement',
 'Foundation wall inspection',
 'Foundation concrete pour',
 'Foundation waterproofing',
 'Perimeter drainage',
 'Foundation backfill',
 'Underslab plumbing',
 'Underslab insulation',
 'Vapor barrier installation',
 'Concrete slab installation',
 'Foundation dimensions verification'
 ]},
 {
 name:'Framing',
 items:[
 'Sill plates and waterproofing',
 'First-floor framing',
 'Wall framing',
 'Structural beams and columns',
 'Upper-floor framing',
 'Roof framing',
 'Roof sheathing',
 'Wall sheathing',
 'Framing inspection',
 'Stair framing',
 'Fire blocking',
 'Structural connectors verification',
 'Window and door opening verification',
 'Fire-rated assembly verification'
 ]},
 {
 name:'Roofing & Exterior',
 items:[
 'Roof underlayment',
 'Roof installation',
 'Windows installation',
 'Exterior doors installation',
 'Flashing and weather barrier',
 'Siding and exterior trim',
 'Exterior painting',
 'Gutters and downspouts',
 'Ice and water shield',
 'Roof ventilation',
 'Exterior penetration sealing',
 'Deck and porch construction',
 'Exterior railings'
 ]},
 {
 name:'MEP Rough-In',
 items:[
 'Plumbing rough-in',
 'Electrical rough-in',
 'HVAC rough-in',
 'Fire protection rough-in',
 'Low-voltage rough-in',
 'Plumbing rough inspection',
 'Electrical rough inspection',
 'Mechanical rough inspection',
 'Gas piping installation',
 'Electrical panel installation',
 'Water heater rough-in',
 'Bathroom exhaust ductwork',
 'Kitchen exhaust ductwork',
 'Plumbing pressure testing',
 'Fire protection inspection'
 ]},
 {
 name:'Insulation & Drywall',
 items:[
 'Air sealing',
 'Insulation installation',
 'Insulation inspection',
 'Drywall hanging',
 'Drywall taping and finishing',
 'Drywall sanding',
 'Sound insulation installation',
 'Fire-rated drywall verification',
 'Energy code compliance verification'
 ]},
 {
 name:'Interior Finishes',
 items:[
 'Interior doors and trim',
 'Interior painting',
 'Bathroom waterproofing',
 'Bathroom tile',
 'Flooring installation',
 'Kitchen cabinet installation',
 'Countertop installation',
 'Stair and railing finishes',
 'Kitchen layout verification',
 'Cabinet hardware installation',
 'Kitchen backsplash installation',
 'Bathroom vanity installation',
 'Shower waterproofing test',
 'Shower glass installation',
 'Closet shelving installation',
 'Baseboard installation',
 'Floor protection'
 ]},
 {
 name:'Final Installations',
 items:[
 'Plumbing fixtures',
 'Electrical fixtures and devices',
 'HVAC startup and testing',
 'Appliance installation',
 'Bathroom accessories',
 'Door hardware',
 'Final cleaning',
 'Kitchen faucet and sink installation',
 'Bathroom mirror installation',
 'Smoke and CO detectors',
 'Thermostat installation',
 'Electrical device testing',
 'Plumbing leak testing',
 'HVAC balancing',
 'Equipment commissioning'
 ]},
 {
 name:'Landscaping & Site Completion',
 items:[
 'Final grading',
 'Driveway installation',
 'Walkway installation',
 'Patio installation',
 'Topsoil placement',
 'Lawn installation',
 'Planting and landscaping',
 'Exterior drainage verification',
 'Exterior lighting verification',
 'Site debris removal',
 'Final site cleanup'
 ]},
 {
 name:'Inspections & Completion',
 items:[
 'Final plumbing inspection',
 'Final electrical inspection',
 'Final mechanical inspection',
 'Final building inspection',
 'Fire safety approvals',
 'Punch list',
 'Punch list completion',
 'Certificate of Occupancy',
 'Warranty documents and manuals',
 'Energy compliance testing',
 'Blower door testing',
 'Final utility verification',
 'Final quality control walkthrough',
 'Inspection corrections',
 'Construction completion documentation',
 'Construction completion'
 ]}
] as const;

const taskTitle=(phase:string,name:string)=>`${phase} | ${name}`;

const excludedTask=(title:string)=>{
 const value=title.trim().toLowerCase();
 return value.startsWith('sales & closing |')||
 value==='pre-construction | project budget approval'||
 value==='project budget approval';
};

const getPhase=(title:string)=>
 PHASES.find(p=>title.startsWith(p.name+' | '))?.name||
 'Custom / Unassigned';

const cleanTitle=(title:string)=>{
 const phase=getPhase(title);
 return phase==='Custom / Unassigned'
 ?title
 :title.slice(phase.length+3);
};

const TEMPLATE=PHASES.flatMap(p=>
 p.items.map(name=>({
 title:taskTitle(p.name,name),
 priority:'medium',
 status:'todo',
 due_date:null
 }))
);

const isOverdue=(t:Task)=>
 t.status!=='done'&&!!t.due_date&&t.due_date<today();

const statusLabel=(status:string)=>
 status==='done'?'Done':
 status==='in_progress'?'In Progress':'To Do';

export default function Operations({
 projectId,
 userId,
 projectBudget,
 mode='all'
}:{
 projectId:string;
 userId:string;
 projectBudget:number;
 mode?:'all'|'finances'|'tasks'
}){

 const [expenses,setExpenses]=useState<Expense[]>([]);
 const [tasks,setTasks]=useState<Task[]>([]);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [busy,setBusy]=useState(false);
 const [loaded,setLoaded]=useState(false);

 const [expense,setExpense]=useState({
 description:'',
 category:'Materials',
 amount:'',
 expense_date:today()
 });

 const [task,setTask]=useState({
 title:'',
 priority:'medium',
 due_date:'',
 phase:'Pre-Construction'
 });

 const [editingId,setEditingId]=useState<string|null>(null);
 const [edit,setEdit]=useState({
 title:'',
 phase:'',
 priority:'medium',
 due_date:'',
 status:'todo'
 });

 const [taskFilter,setTaskFilter]=useState('all');
 const [phaseFilter,setPhaseFilter]=useState('all');
 const [expenseSearch,setExpenseSearch]=useState('');
 const [taskSearch,setTaskSearch]=useState('');
 const [expandedPhase,setExpandedPhase]=useState<string|null>(null);

 const autoAttempted=useRef('');
 const requestVersion=useRef(0);

 const refresh=useCallback(async()=>{

 const version=++requestVersion.current;

 const [e,t]=await Promise.all([
 supabase.from('project_expenses')
 .select('*')
 .eq('project_id',projectId)
 .eq('user_id',userId)
 .order('expense_date',{ascending:false}),

 supabase.from('project_tasks')
 .select('*')
 .eq('project_id',projectId)
 .eq('user_id',userId)
 .order('created_at',{ascending:false})
 ]);

 if(version!==requestVersion.current)return;

 if(e.error||t.error){
 setError((e.error||t.error)?.message||'Could not load records.');
 }else{
 setExpenses(e.data||[]);
 setTasks(t.data||[]);
 setError('');
 }

 setLoaded(true);

 },[projectId,userId]);

 useEffect(()=>{
 setLoaded(false);
 setTasks([]);
 setExpenses([]);
 setNotice('');
 setError('');
 setEditingId(null);
 setExpandedPhase(null);
 setPhaseFilter('all');
 setTaskFilter('all');
 setTaskSearch('');
 void refresh();

 return ()=>{
 requestVersion.current++;
 };

 },[refresh]);

 useEffect(()=>{

 if(mode==='finances'||!loaded||!projectId||
 !userId||tasks.length!==0||error)return;

 const key=projectId+':'+userId;

 if(autoAttempted.current===key)return;

 autoAttempted.current=key;

 (async()=>{

 setBusy(true);

 const {data:existing,error:checkError}=await supabase
 .from('project_tasks')
 .select('id')
 .eq('project_id',projectId)
 .eq('user_id',userId)
 .limit(1);

 if(checkError){
 setError(checkError.message);
 setBusy(false);
 return;
 }

 if(existing&&existing.length){
 setBusy(false);
 await refresh();
 return;
 }

 const {error:insertError}=await supabase
 .from('project_tasks')
 .insert(TEMPLATE.map(t=>({
 ...t,
 project_id:projectId,
 user_id:userId
 })));

 setBusy(false);

 if(insertError){
 setError('Could not initialize checklist: '+insertError.message);
 }else{
 setNotice('Construction checklist added automatically.');
 await refresh();
 }

 })();

 },[loaded,tasks.length,projectId,userId,mode,error,refresh]);

 async function addExpense(ev:FormEvent){

 ev.preventDefault();

 if(busy||!expense.description.trim()||
 Number(expense.amount)<=0)return;

 setBusy(true);

 const {error:e}=await supabase
 .from('project_expenses')
 .insert({
 project_id:projectId,
 user_id:userId,
 description:expense.description.trim(),
 category:expense.category,
 amount:Number(expense.amount),
 expense_date:expense.expense_date
 });

 setBusy(false);

 if(e)setError(e.message);
 else{
 setExpense({...expense,description:'',amount:''});
 setNotice('Expense saved.');
 await refresh();
 }

 }

 async function removeExpense(item:Expense){

 if(!confirm(`Delete expense ${item.description} (${usd(item.amount)})?`))return;

 const {error:e}=await supabase
 .from('project_expenses')
 .delete()
 .eq('id',item.id)
 .eq('project_id',projectId)
 .eq('user_id',userId);

 if(e)setError(e.message);
 else await refresh();

 }

 async function addTask(ev:FormEvent){

 ev.preventDefault();

 if(busy||!task.title.trim())return;

 const title=taskTitle(task.phase,task.title.trim());

 if(excludedTask(title)){
 setError('This task is outside the construction checklist.');
 return;
 }

 setBusy(true);

 const {error:e}=await supabase
 .from('project_tasks')
 .insert({
 project_id:projectId,
 user_id:userId,
 title,
 priority:task.priority,
 due_date:task.due_date||null,
 status:'todo'
 });

 setBusy(false);

 if(e)setError(e.message);
 else{
 setTask({...task,title:'',due_date:''});
 setNotice('Custom task saved.');
 await refresh();
 }

 }

 async function updateTask(item:Task,status:string){

 const {error:e}=await supabase
 .from('project_tasks')
 .update({status})
 .eq('id',item.id)
 .eq('project_id',projectId)
 .eq('user_id',userId);

 if(e)setError(e.message);
 else await refresh();

 }

 function startEdit(item:Task){

 setEditingId(item.id);

 setEdit({
 title:cleanTitle(item.title),
 phase:getPhase(item.title),
 priority:item.priority||'medium',
 due_date:item.due_date||'',
 status:item.status||'todo'
 });

 setNotice('');
 }

 async function saveEdit(ev:FormEvent){

 ev.preventDefault();

 if(busy||!editingId||!edit.title.trim())return;

 const title=edit.phase==='Custom / Unassigned'
 ?edit.title.trim()
 :taskTitle(edit.phase,edit.title.trim());

 if(excludedTask(title)){
 setError('This task is outside the construction checklist.');
 return;
 }

 setBusy(true);

 const {error:e}=await supabase
 .from('project_tasks')
 .update({
 title,
 priority:edit.priority,
 due_date:edit.due_date||null,
 status:edit.status
 })
 .eq('id',editingId)
 .eq('project_id',projectId)
 .eq('user_id',userId);

 setBusy(false);

 if(e)setError(e.message);
 else{
 setEditingId(null);
 setNotice('Task updated successfully.');
 await refresh();
 }

 }

 async function removeTask(item:Task){

 if(!confirm(`Delete task: ${cleanTitle(item.title)}?`))return;

 const {error:e}=await supabase
 .from('project_tasks')
 .delete()
 .eq('id',item.id)
 .eq('project_id',projectId)
 .eq('user_id',userId);

 if(e)setError(e.message);
 else{
 if(editingId===item.id)setEditingId(null);
 await refresh();
 }

 }

 async function addMissingTemplates(){

 if(busy)return;

 setBusy(true);

 const {data,error:e}=await supabase
 .from('project_tasks')
 .select('title')
 .eq('project_id',projectId)
 .eq('user_id',userId);

 if(e){
 setError(e.message);
 setBusy(false);
 return;
 }

 const existing=new Set((data||[]).map(t=>t.title));
 const missing=TEMPLATE.filter(t=>!existing.has(t.title));

 if(!missing.length){
 setNotice('All standard construction tasks are included.');
 setBusy(false);
 return;
 }

 if(!confirm(`Add ${missing.length} missing construction tasks? Existing tasks and progress will be kept.`)){
 setBusy(false);
 return;
 }

 const {error:insertError}=await supabase
 .from('project_tasks')
 .insert(missing.map(t=>({
 ...t,
 project_id:projectId,
 user_id:userId
 })));

 setBusy(false);

 if(insertError)setError(insertError.message);
 else{
 setNotice(`${missing.length} construction tasks added.`);
 await refresh();
 }

 }

 const constructionTasks=tasks.filter(t=>!excludedTask(t.title));

 const spent=expenses.reduce((n,e)=>n+Number(e.amount||0),0);

 const done=constructionTasks.filter(t=>t.status==='done').length;

 const inProgress=constructionTasks.filter(t=>t.status==='in_progress').length;

 const overdue=constructionTasks.filter(isOverdue).length;

 const progress=constructionTasks.length
 ?Math.round(done/constructionTasks.length*100)
 :0;

 const visibleTasks=constructionTasks.filter(t=>
 (
 taskFilter==='all'||
 (taskFilter==='overdue'?isOverdue(t):t.status===taskFilter)
 )&&
 (phaseFilter==='all'||getPhase(t.title)===phaseFilter)&&
 t.title.toLowerCase().includes(taskSearch.toLowerCase())
 );

 const visibleExpenses=expenses.filter(e=>
 (e.description+' '+e.category)
 .toLowerCase()
 .includes(expenseSearch.toLowerCase())
 );

 const missingCount=TEMPLATE.filter(t=>
 !tasks.some(x=>x.title===t.title)
 ).length;

 function taskRow(t:Task){

 if(editingId===t.id)return <form
 key={t.id}
 className="bp3-edit"
 onSubmit={saveEdit}
 >

 <h4>Edit Task</h4>

 <div className="bp3-form">

 <div>
 <label>Task Name</label>
 <input required value={edit.title}
 onChange={e=>setEdit({...edit,title:e.target.value})}/>
 </div>

 <div>
 <label>Phase</label>
 <select value={edit.phase}
 onChange={e=>setEdit({...edit,phase:e.target.value})}>
 {PHASES.map(p=><option key={p.name}>{p.name}</option>)}
 <option>Custom / Unassigned</option>
 </select>
 </div>

 <div>
 <label>Priority</label>
 <select value={edit.priority}
 onChange={e=>setEdit({...edit,priority:e.target.value})}>
 <option value="low">Low</option>
 <option value="medium">Medium</option>
 <option value="high">High</option>
 </select>
 </div>

 <div>
 <label>Due Date</label>
 <input type="date" value={edit.due_date}
 onChange={e=>setEdit({...edit,due_date:e.target.value})}/>
 </div>

 <div>
 <label>Status</label>
 <select value={edit.status}
 onChange={e=>setEdit({...edit,status:e.target.value})}>
 <option value="todo">To Do</option>
 <option value="in_progress">In Progress</option>
 <option value="done">Done</option>
 </select>
 </div>

 </div>

 <div className="bp3-toolbar">
 <button disabled={busy}>Save Changes</button>
 <button type="button" className="bp3-secondary"
 onClick={()=>setEditingId(null)}>Cancel</button>
 </div>

 </form>;

 return <div className="bp3-record" key={t.id}>

 <div className="bp3-record-info">

 <b style={{
 textDecoration:t.status==='done'?'line-through':'none',
 color:t.status==='done'?'#718096':undefined
 }}>
 {cleanTitle(t.title)}
 </b>

 <small>{getPhase(t.title)}</small>

 <div className="bp3-tags">

 <span className={`bp3-tag bp3-${t.priority}`}>
 {t.priority||'medium'} priority
 </span>

 <span className={`bp3-tag bp3-${t.status}`}>
 {statusLabel(t.status)}
 </span>

 {isOverdue(t)&&
 <span className="bp3-tag bp3-late">Overdue</span>}

 </div>

 <small>{t.due_date?`Due: ${t.due_date}`:'No due date'}</small>

 </div>

 <div className="bp3-actions">

 <select aria-label={`Status for ${t.title}`}
 value={t.status}
 onChange={e=>updateTask(t,e.target.value)}>
 <option value="todo">To Do</option>
 <option value="in_progress">In Progress</option>
 <option value="done">Done</option>
 </select>

 <button type="button"
 className="bp3-secondary"
 onClick={()=>startEdit(t)}>Edit</button>

 <button type="button"
 className="bp3-remove"
 onClick={()=>removeTask(t)}>Delete</button>

 </div>

 </div>;

 }

 return <div className="bp3-ops">

 <style>{`

 .bp3-ops{
 margin:18px 0;
 color:#203447;
 }

 .bp3-ops .bp3-grid{
 display:grid;
 grid-template-columns:repeat(3,minmax(0,1fr));
 gap:12px;
 }

 .bp3-ops .bp3-task-grid{
 display:grid;
 grid-template-columns:repeat(4,minmax(0,1fr));
 gap:12px;
 margin-bottom:14px;
 }

 .bp3-ops .bp3-kpi,
 .bp3-ops .bp3-panel{
 background:white;
 border:1px solid #e0e8f0;
 border-radius:16px;
 padding:19px;
 margin-bottom:14px;
 min-width:0;
 }

 .bp3-ops .bp3-kpi small{
 display:block;
 color:#64748b;
 font-size:12px;
 }

 .bp3-ops .bp3-kpi strong{
 display:block;
 font-size:26px;
 margin-top:8px;
 overflow-wrap:anywhere;
 letter-spacing:-.7px;
 }

 .bp3-ops .bp3-form{
 display:grid;
 grid-template-columns:repeat(4,minmax(0,1fr));
 gap:10px;
 align-items:end;
 }

 .bp3-ops label{
 font-size:12px;
 color:#587087;
 font-weight:700;
 display:block;
 margin-bottom:5px;
 }

 .bp3-ops input,
 .bp3-ops select{
 box-sizing:border-box;
 width:100%;
 min-width:0;
 padding:11px;
 border:1px solid #d5e0ea;
 border-radius:9px;
 background:white;
 color:#203447;
 font-size:14px;
 }

 .bp3-ops button{
 background:#007aff;
 color:white;
 border:0;
 border-radius:9px;
 padding:11px;
 font-weight:700;
 cursor:pointer;
 }

 .bp3-ops button:disabled{
 opacity:.55;
 cursor:wait;
 }

 .bp3-ops .bp3-remove{
 background:#fff1f0;
 color:#b42318;
 padding:9px 12px;
 }

 .bp3-ops .bp3-secondary{
 background:#edf4ff;
 color:#1765bc;
 }

 .bp3-ops .bp3-record{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:12px;
 padding:14px 0;
 border-top:1px solid #edf1f5;
 flex-wrap:wrap;
 }

 .bp3-ops .bp3-record small{
 display:block;
 color:#71869a;
 margin-top:5px;
 }

 .bp3-ops .bp3-record-info{
 flex:1;
 min-width:170px;
 }

 .bp3-ops .bp3-record-info b{
 overflow-wrap:anywhere;
 }

 .bp3-ops .bp3-actions{
 display:flex;
 align-items:center;
 gap:7px;
 flex-wrap:wrap;
 }

 .bp3-ops .bp3-actions select{
 width:auto;
 }

 .bp3-ops .bp3-progress{
 height:8px;
 background:#e7edf4;
 border-radius:20px;
 overflow:hidden;
 margin-top:10px;
 }

 .bp3-ops .bp3-progress>div{
 height:100%;
 background:#28a745;
 border-radius:20px;
 transition:width .25s ease;
 }

 .bp3-ops .bp3-error{
 color:#b42318;
 }

 .bp3-ops .bp3-notice{
 color:#167b50;
 }

 .bp3-ops .bp3-toolbar{
 display:flex;
 align-items:center;
 gap:10px;
 flex-wrap:wrap;
 margin:12px 0;
 }

 .bp3-ops .bp3-toolbar input,
 .bp3-ops .bp3-toolbar select{
 width:auto;
 max-width:100%;
 flex:1;
 min-width:150px;
 }

 .bp3-ops .bp3-muted{
 color:#71869a;
 font-size:13px;
 }

 .bp3-ops .bp3-phase{
 padding:14px;
 background:#f7f9fc;
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:10px;
 }

 .bp3-ops .bp3-phase-info{
 flex:1;
 min-width:0;
 }

 .bp3-ops .bp3-phase-group{
 margin-bottom:10px;
 border:1px solid #e0e8f0;
 border-radius:13px;
 overflow:hidden;
 background:#f7f9fc;
 }

 .bp3-ops .bp3-phase-details{
 background:white;
 padding:5px 14px 12px;
 }

 .bp3-ops .bp3-phase-details .bp3-record:first-child{
 border-top:0;
 }

 .bp3-ops .bp3-tags{
 display:flex;
 gap:5px;
 flex-wrap:wrap;
 margin-top:7px;
 }

 .bp3-ops .bp3-tag{
 display:inline-block;
 border-radius:20px;
 padding:4px 8px;
 font-size:10px;
 font-weight:700;
 background:#eef2f7;
 color:#64748b;
 text-transform:capitalize;
 }

 .bp3-ops .bp3-high,
 .bp3-ops .bp3-late{
 background:#fff0f0;
 color:#c62828;
 }

 .bp3-ops .bp3-medium{
 background:#fff6df;
 color:#946200;
 }

 .bp3-ops .bp3-low,
 .bp3-ops .bp3-done{
 background:#e9f8ef;
 color:#168044;
 }

 .bp3-ops .bp3-in_progress{
 background:#e9f3ff;
 color:#1765bc;
 }

 .bp3-ops .bp3-edit{
 background:#f7faff;
 border:1px solid #cfe2ff;
 border-radius:12px;
 padding:15px;
 margin:10px 0;
 }

 .bp3-ops .bp3-edit h4{
 margin:0 0 14px;
 }

 .bp3-ops .bp3-overall{
 margin-bottom:18px;
 }

 .bp3-ops .bp3-overall-header{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:10px;
 }

 .bp3-ops .bp3-overall-header strong{
 color:#168044;
 font-size:25px;
 }

 @media(max-width:800px){

 .bp3-ops .bp3-grid{
 grid-template-columns:1fr;
 }

 .bp3-ops .bp3-task-grid,
 .bp3-ops .bp3-form{
 grid-template-columns:repeat(2,minmax(0,1fr));
 }

 }

 @media(max-width:700px){

 .bp3-ops .bp3-grid{
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:10px;
 margin:12px 0 16px;
 }

 .bp3-ops .bp3-grid .bp3-kpi:last-child{
 grid-column:1 / -1;
 }

 .bp3-ops .bp3-kpi{
 padding:14px;
 margin:0;
 border-radius:16px;
 box-shadow:0 3px 12px #173b6507;
 }

 .bp3-ops .bp3-kpi strong{
 font-size:clamp(18px,5vw,24px);
 }

 .bp3-ops .bp3-panel{
 padding:14px;
 }

 .bp3-ops .bp3-actions{
 width:100%;
 }

 .bp3-ops .bp3-actions select{
 flex:1;
 }

 .bp3-ops .bp3-phase{
 padding:12px;
 }

 .bp3-ops .bp3-phase button{
 font-size:11px;
 padding:9px;
 }

 }

 @media(max-width:460px){

 .bp3-ops .bp3-form{
 grid-template-columns:1fr;
 }

 }

 `}</style>

 {error&&<p role="alert" className="bp3-error">{error}</p>}
 {notice&&<p role="status" className="bp3-notice">{notice}</p>}

 {(mode==='all'||mode==='finances')&&<>

 <h2>Financial Management</h2>

 <div className="bp3-grid">

 <div className="bp3-kpi">
 <small>Project Budget</small>
 <strong>{usd(projectBudget)}</strong>
 </div>

 <div className="bp3-kpi">
 <small>Total Spent</small>
 <strong>{usd(spent)}</strong>
 </div>

 <div className="bp3-kpi">
 <small>Remaining Budget</small>
 <strong style={{color:projectBudget-spent<0?'#b42318':undefined}}>
 {usd(projectBudget-spent)}
 </strong>
 </div>

 </div>

 <section className="bp3-panel">

 <h3>Add Expense</h3>

 <form className="bp3-form" onSubmit={addExpense}>

 <div>
 <label>Description</label>
 <input required value={expense.description}
 onChange={e=>setExpense({...expense,description:e.target.value})}/>
 </div>

 <div>
 <label>Category</label>
 <select value={expense.category}
 onChange={e=>setExpense({...expense,category:e.target.value})}>
 {['Materials','Labor','Subcontractors','Permits','Equipment','Other']
 .map(x=><option key={x}>{x}</option>)}
 </select>
 </div>

 <div>
 <label>Amount (USD)</label>
 <input type="number" required min="0.01" step="0.01"
 value={expense.amount}
 onChange={e=>setExpense({...expense,amount:e.target.value})}/>
 </div>

 <div>
 <label>Date</label>
 <input type="date" required value={expense.expense_date}
 onChange={e=>setExpense({...expense,expense_date:e.target.value})}/>
 </div>

 <button disabled={busy}>Save Expense</button>

 </form>

 </section>

 <section className="bp3-panel">

 <h3>Expense History</h3>

 <div className="bp3-toolbar">

 <input aria-label="Search expenses"
 placeholder="Search expenses or categories"
 value={expenseSearch}
 onChange={e=>setExpenseSearch(e.target.value)}/>

 <span className="bp3-muted">
 {visibleExpenses.length} records
 </span>

 </div>

 {visibleExpenses.length===0?
 <p>{expenses.length===0?'No expenses recorded.':'No matching expenses.'}</p>
 :visibleExpenses.map(e=>

 <div className="bp3-record" key={e.id}>

 <div className="bp3-record-info">
 <b>{e.description}</b>
 <small>{e.category} · {e.expense_date}</small>
 </div>

 <strong>{usd(e.amount)}</strong>

 <button type="button" className="bp3-remove"
 onClick={()=>removeExpense(e)}>Delete</button>

 </div>

 )}

 </section>

 </>}

 {(mode==='all'||mode==='tasks')&&<>

 <h2>Smart Tasks</h2>

 <p className="bp3-muted">
 Construction management from planning to completion.
 </p>

 {!loaded&&<p>Loading construction tasks...</p>}

 <div className="bp3-task-grid">

 <div className="bp3-kpi">
 <small>Total Tasks</small>
 <strong>{constructionTasks.length}</strong>
 </div>

 <div className="bp3-kpi">
 <small>Completed</small>
 <strong style={{color:'#168044'}}>{done}</strong>
 </div>

 <div className="bp3-kpi">
 <small>In Progress</small>
 <strong style={{color:'#007aff'}}>{inProgress}</strong>
 </div>

 <div className="bp3-kpi">
 <small>Overdue</small>
 <strong style={{color:overdue?'#c62828':'#168044'}}>
 {overdue}
 </strong>
 </div>

 </div>

 <section className="bp3-panel bp3-overall">

 <div className="bp3-overall-header">
 <div>
 <b>Construction Progress</b>
 <small style={{display:'block',color:'#71869a',marginTop:5}}>
 {done} of {constructionTasks.length} tasks completed
 </small>
 </div>
 <strong>{progress}%</strong>
 </div>

 <div className="bp3-progress">
 <div style={{width:`${progress}%`}}/>
 </div>

 </section>

 <section className="bp3-panel">

 <h3>Construction Phases</h3>

 <p className="bp3-muted">
 Standard construction checklist with individual phase progress.
 </p>

 {PHASES.map((p,i)=>{

 const pt=constructionTasks.filter(t=>getPhase(t.title)===p.name);
 const pd=pt.filter(t=>t.status==='done').length;
 const late=pt.filter(isOverdue).length;
 const pp=pt.length?Math.round(pd/pt.length*100):0;
 const isOpen=expandedPhase===p.name;

 return <div key={p.name} className="bp3-phase-group">

 <div className="bp3-phase">

 <div className="bp3-phase-info">

 <b>{String(i+1).padStart(2,'0')}. {p.name}</b>

 <small style={{display:'block',color:'#71869a',marginTop:5}}>
 {pd} of {pt.length} completed · {pp}%
 </small>

 {late>0&&<small style={{color:'#c62828'}}>
 {late} overdue
 </small>}

 <div className="bp3-progress">
 <div style={{width:`${pp}%`}}/>
 </div>

 </div>

 <button type="button"
 className="bp3-secondary"
 aria-expanded={isOpen}
 aria-controls={`bp3-phase-details-${i}`}
 onClick={()=>setExpandedPhase(isOpen?null:p.name)}>
 {isOpen?'Hide ▲':'View Tasks ▼'}
 </button>

 </div>

 {isOpen&&<div
 id={`bp3-phase-details-${i}`}
 className="bp3-phase-details">

 {pt.length===0?
 <p className="bp3-muted">No tasks in this phase yet.</p>
 :pt.map(taskRow)}

 </div>}

 </div>;

 })}

 <div className="bp3-toolbar">

 <button type="button"
 className="bp3-secondary"
 disabled={busy||!loaded||missingCount===0}
 onClick={addMissingTemplates}>
 {missingCount>0
 ?`Add Missing Standard Tasks (${missingCount})`
 :'Checklist Up to Date'}
 </button>

 </div>

 <p className="bp3-muted">
 Existing tasks and completed progress are preserved.
 </p>

 </section>

 <section className="bp3-panel">

 <h3>Add Custom Task</h3>

 <form className="bp3-form" onSubmit={addTask}>

 <div>
 <label>Task</label>
 <input required placeholder="Enter task name"
 value={task.title}
 onChange={e=>setTask({...task,title:e.target.value})}/>
 </div>

 <div>
 <label>Construction Phase</label>
 <select value={task.phase}
 onChange={e=>setTask({...task,phase:e.target.value})}>
 {PHASES.map(p=><option key={p.name}>{p.name}</option>)}
 </select>
 </div>

 <div>
 <label>Priority</label>
 <select value={task.priority}
 onChange={e=>setTask({...task,priority:e.target.value})}>
 <option value="low">Low</option>
 <option value="medium">Medium</option>
 <option value="high">High</option>
 </select>
 </div>

 <div>
 <label>Due Date</label>
 <input type="date" value={task.due_date}
 onChange={e=>setTask({...task,due_date:e.target.value})}/>
 </div>

 <button disabled={busy}>Add Task</button>

 </form>

 </section>

 <section id="bp3-task-board" className="bp3-panel">

 <h3>Task Board</h3>

 <div className="bp3-toolbar">

 <input aria-label="Search tasks"
 placeholder="Search construction tasks"
 value={taskSearch}
 onChange={e=>setTaskSearch(e.target.value)}/>

 <select aria-label="Filter task phases"
 value={phaseFilter}
 onChange={e=>setPhaseFilter(e.target.value)}>

 <option value="all">All construction phases</option>

 {PHASES.map(p=><option key={p.name}>{p.name}</option>)}

 <option>Custom / Unassigned</option>

 </select>

 <select aria-label="Filter task status"
 value={taskFilter}
 onChange={e=>setTaskFilter(e.target.value)}>

 <option value="all">All statuses</option>
 <option value="todo">To Do</option>
 <option value="in_progress">In Progress</option>
 <option value="done">Done</option>
 <option value="overdue">Overdue</option>

 </select>

 <span className="bp3-muted">
 {visibleTasks.length} of {constructionTasks.length} tasks
 </span>

 </div>

 {visibleTasks.length===0?
 <p>{constructionTasks.length===0
 ?'No tasks recorded.'
 :'No tasks match these filters.'}</p>
 :visibleTasks.map(taskRow)}

 </section>

 </>}

 </div>;

}
