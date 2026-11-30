
'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {supabase} from '../lib/supabase';

type Expense={id:string;description:string;category:string;amount:number;expense_date:string;created_at:string};
type Task={id:string;title:string;status:string;priority:string;due_date:string|null;created_at:string};

const usd=(v:number)=>Number(v||0).toLocaleString('en-US',{style:'currency',currency:'USD'});

const PHASES=[
 {name:'Pre-Construction',items:['Project feasibility review','Property survey','Architectural plans review','Engineering plans review','Permit applications','Building permit approval','Project budget approval','Construction schedule setup','Subcontractor bidding','Insurance verification']},
 {name:'Demolition',items:['Demolition permit verification','Utility disconnects','Site protection and fencing','Hazardous materials assessment','Building demolition','Debris removal','Demolition closeout']},
 {name:'Sitework & Excavation',items:['Site layout and staking','Erosion control installation','Tree protection','Excavation','Soil removal','Subgrade inspection','Underground utility coordination']},
 {name:'Foundation',items:['Footing layout','Footing forms and reinforcement','Footing inspection','Footing concrete pour','Foundation wall forms and reinforcement','Foundation wall inspection','Foundation concrete pour','Foundation waterproofing','Perimeter drainage','Foundation backfill']},
 {name:'Framing',items:['Sill plates and waterproofing','First-floor framing','Wall framing','Structural beams and columns','Upper-floor framing','Roof framing','Roof sheathing','Wall sheathing','Framing inspection']},
 {name:'Roofing & Exterior',items:['Roof underlayment','Roof installation','Windows installation','Exterior doors installation','Flashing and weather barrier','Siding and exterior trim','Exterior painting','Gutters and downspouts']},
 {name:'MEP Rough-In',items:['Plumbing rough-in','Electrical rough-in','HVAC rough-in','Fire protection rough-in','Low-voltage rough-in','Plumbing rough inspection','Electrical rough inspection','Mechanical rough inspection']},
 {name:'Insulation & Drywall',items:['Air sealing','Insulation installation','Insulation inspection','Drywall hanging','Drywall taping and finishing','Drywall sanding']},
 {name:'Interior Finishes',items:['Interior doors and trim','Interior painting','Bathroom waterproofing','Bathroom tile','Flooring installation','Kitchen cabinet installation','Countertop installation','Stair and railing finishes']},
 {name:'Final Installations',items:['Plumbing fixtures','Electrical fixtures and devices','HVAC startup and testing','Appliance installation','Bathroom accessories','Door hardware','Final cleaning']},
 {name:'Inspections & Completion',items:['Final plumbing inspection','Final electrical inspection','Final mechanical inspection','Final building inspection','Fire safety approvals','Punch list','Punch list completion','Certificate of Occupancy','Warranty documents and manuals']},
 {name:'Sales & Closing',items:['Unit pricing review','Marketing photos','Property listing preparation','Listing activation','Showings coordination','Offer review','Purchase and sale agreement','Buyer walkthrough','Final closing documents','Closing and key handover']}
] as const;

const taskTitle=(phase:string,name:string)=>`${phase} | ${name}`;

const getPhase=(title:string)=>PHASES.find(p=>title.startsWith(p.name+' | '))?.name||'Custom / Unassigned';

const cleanTitle=(title:string)=>{
 const p=getPhase(title);
 return p==='Custom / Unassigned'?title:title.slice(p.length+3)
};

const TEMPLATE=PHASES.flatMap(p=>p.items.map(name=>({
 title:taskTitle(p.name,name),
 priority:'medium',
 status:'todo',
 due_date:null
})));

export default function Operations({projectId,userId,projectBudget,mode='all'}:{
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
 expense_date:new Date().toISOString().slice(0,10)
 });

 const [task,setTask]=useState({
 title:'',
 priority:'medium',
 due_date:'',
 phase:'Pre-Construction'
 });

 const [taskFilter,setTaskFilter]=useState('all');
 const [phaseFilter,setPhaseFilter]=useState('all');
 const [expenseSearch,setExpenseSearch]=useState('');
 const [expandedPhase,setExpandedPhase]=useState<string|null>(null);

 const autoAttempted=useRef('');

 const refresh=useCallback(async()=>{

 const [e,t]=await Promise.all([
 supabase.from('project_expenses').select('*').eq('project_id',projectId).eq('user_id',userId).order('expense_date',{ascending:false}),
 supabase.from('project_tasks').select('*').eq('project_id',projectId).eq('user_id',userId).order('created_at',{ascending:false})
 ]);

 if(e.error||t.error){
 setError((e.error||t.error)?.message||'Could not load records.');
 }else{
 setExpenses(e.data||[]);
 setTasks(t.data||[]);
 setError('');
 }

 setLoaded(true);

 return {
 error:e.error||t.error,
 tasks:(t.data||[]) as Task[]
 };

 },[projectId,userId]);

 useEffect(()=>{
 setLoaded(false);
 setTasks([]);
 setExpenses([]);
 setNotice('');
 setError('');
 void refresh();
 },[refresh]);

 useEffect(()=>{

 if(mode==='finances'||!loaded||!projectId||!userId||tasks.length!==0||error)return;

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

 const rows=TEMPLATE.map(t=>({
 ...t,
 project_id:projectId,
 user_id:userId
 }));

 const {error:insertError}=await supabase
 .from('project_tasks')
 .insert(rows);

 setBusy(false);

 if(insertError){
 setError('Could not initialize task template: '+insertError.message);
 }else{
 setNotice('Full construction checklist added automatically.');
 await refresh();
 }

 })();

 },[loaded,tasks.length,projectId,userId,mode,error,refresh]);

 async function addExpense(ev:FormEvent){

 ev.preventDefault();

 if(!expense.description.trim()||Number(expense.amount)<=0)return;

 setBusy(true);

 const {error:e}=await supabase.from('project_expenses').insert({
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
 .eq('user_id',userId);

 if(e)setError(e.message);
 else await refresh();

 }

 async function addTask(ev:FormEvent){

 ev.preventDefault();

 if(!task.title.trim())return;

 setBusy(true);

 const {error:e}=await supabase.from('project_tasks').insert({
 project_id:projectId,
 user_id:userId,
 title:taskTitle(task.phase,task.title.trim()),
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
 .eq('user_id',userId);

 if(e)setError(e.message);
 else await refresh();

 }

 async function removeTask(item:Task){

 if(!confirm(`Delete task: ${cleanTitle(item.title)}?`))return;

 const {error:e}=await supabase
 .from('project_tasks')
 .delete()
 .eq('id',item.id)
 .eq('user_id',userId);

 if(e)setError(e.message);
 else await refresh();

 }

 async function addMissingTemplates(){

 if(busy)return;

 const existing=new Set(tasks.map(t=>t.title));
 const missing=TEMPLATE.filter(t=>!existing.has(t.title));

 if(!missing.length){
 setNotice('All standard template tasks are already included.');
 return;
 }

 if(!confirm(`Add ${missing.length} missing standard tasks to this project? Existing tasks will be kept.`))return;

 setBusy(true);

 const {error:e}=await supabase.from('project_tasks').insert(
 missing.map(t=>({
 ...t,
 project_id:projectId,
 user_id:userId
 }))
 );

 setBusy(false);

 if(e)setError(e.message);
 else{
 setNotice(`${missing.length} standard tasks added.`);
 await refresh();
 }

 }

 const spent=expenses.reduce((n,e)=>n+Number(e.amount||0),0);
 const done=tasks.filter(t=>t.status==='done').length;
 const progress=tasks.length?Math.round(done/tasks.length*100):0;

 const visibleTasks=tasks.filter(t=>
 (taskFilter==='all'||t.status===taskFilter)&&
 (phaseFilter==='all'||getPhase(t.title)===phaseFilter)
 );

 const visibleExpenses=expenses.filter(e=>
 (e.description+' '+e.category).toLowerCase().includes(expenseSearch.toLowerCase())
 );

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

 .bp3-ops .bp3-kpi,
 .bp3-ops .bp3-panel{
 background:white;
 border:1px solid #e0e8f0;
 border-radius:15px;
 padding:19px;
 margin-bottom:14px;
 }

 .bp3-ops .bp3-kpi small{
 display:block;
 color:#6e8396;
 }

 .bp3-ops .bp3-kpi strong{
 display:block;
 font-size:24px;
 margin-top:8px;
 overflow-wrap:anywhere;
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
 width:100%;
 min-width:0;
 padding:11px;
 border:1px solid #d5e0ea;
 border-radius:8px;
 background:white;
 }

 .bp3-ops button{
 background:#f58220;
 color:white;
 border:0;
 border-radius:8px;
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
 padding:7px 10px;
 }

 .bp3-ops .bp3-record{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:12px;
 padding:12px 0;
 border-top:1px solid #edf1f5;
 flex-wrap:wrap;
 }

 .bp3-ops .bp3-record small{
 display:block;
 color:#71869a;
 }

 .bp3-ops .bp3-record select{
 width:auto;
 }

 .bp3-ops .bp3-progress{
 height:10px;
 background:#e7edf4;
 border-radius:20px;
 overflow:hidden;
 }

 .bp3-ops .bp3-progress>div{
 height:100%;
 background:#f58220;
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
 min-width:160px;
 }

 .bp3-ops .bp3-muted{
 color:#71869a;
 font-size:13px;
 }

 .bp3-ops .bp3-phase{
 padding:13px 14px;
 background:#f7f9fc;
 border:1px solid #e0e8f0;
 border-radius:12px;
 margin-bottom:9px;
 display:flex;
 justify-content:space-between;
 gap:10px;
 }

 .bp3-ops .bp3-secondary{
 background:#edf4ff;
 color:#245ca7;
 }

 .bp3-ops .bp3-phase-group{
 margin-bottom:9px;
 border:1px solid #e0e8f0;
 border-radius:12px;
 overflow:hidden;
 background:#f7f9fc;
 }

 .bp3-ops .bp3-phase-group .bp3-phase{
 border:0;
 margin:0;
 border-radius:0;
 }

 .bp3-ops .bp3-phase-details{
 background:white;
 padding:5px 14px 12px;
 }

 .bp3-ops .bp3-phase-details .bp3-record:first-child{
 border-top:0;
 }

 .bp3-ops .bp3-phase-details select{
 max-width:100%;
 }

 .bp3-ops .bp3-record-info{
 flex:1;
 min-width:170px;
 }

 .bp3-ops .bp3-record-info b{
 overflow-wrap:anywhere;
 }

 @media(max-width:800px){

 .bp3-ops .bp3-grid{
 grid-template-columns:1fr;
 }

 .bp3-ops .bp3-form{
 grid-template-columns:1fr 1fr;
 }

 }

 @media(max-width:700px){

 .bp3-ops .bp3-grid{
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:10px;
 margin-top:12px;
 margin-bottom:16px;
 }

 .bp3-ops .bp3-kpi{
 padding:14px;
 margin:0;
 min-width:0;
 border-radius:16px;
 background:#ffffff;
 box-shadow:0 3px 12px #173b6507;
 }

 .bp3-ops .bp3-kpi:last-child{
 grid-column:1 / -1;
 }

 .bp3-ops .bp3-kpi small{
 font-size:12px;
 font-weight:500;
 color:#64748b;
 }

 .bp3-ops .bp3-kpi strong{
 font-size:clamp(18px,5vw,22px);
 margin-top:6px;
 letter-spacing:-0.6px;
 color:#142744;
 font-variant-numeric:tabular-nums;
 }

 .bp3-ops .bp3-progress{
 height:7px;
 margin-top:10px;
 background:#e2e8f0;
 }

 .bp3-ops .bp3-progress>div{
 background:#21a65b;
 border-radius:20px;
 }

 .bp3-ops .bp3-panel{
 padding:14px;
 border-radius:16px;
 }

 }

 @media(max-width:460px){

 .bp3-ops .bp3-form{
 grid-template-columns:1fr;
 }

 }

 `}</style>

 {error&&<p role="alert" className="bp3-error">{error}</p>}
 {notice&&<p className="bp3-notice">{notice}</p>}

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
 <input required value={expense.description} onChange={e=>setExpense({...expense,description:e.target.value})}/>
 </div>

 <div>
 <label>Category</label>
 <select value={expense.category} onChange={e=>setExpense({...expense,category:e.target.value})}>
 {['Materials','Labor','Subcontractors','Permits','Equipment','Other'].map(x=><option key={x}>{x}</option>)}
 </select>
 </div>

 <div>
 <label>Amount (USD)</label>
 <input type="number" required min="0.01" step="0.01" value={expense.amount} onChange={e=>setExpense({...expense,amount:e.target.value})}/>
 </div>

 <div>
 <label>Date</label>
 <input type="date" required value={expense.expense_date} onChange={e=>setExpense({...expense,expense_date:e.target.value})}/>
 </div>

 <button disabled={busy}>Save Expense</button>

 </form>

 </section>

 <section className="bp3-panel">

 <h3>Expense History</h3>

 <div className="bp3-toolbar">

 <input aria-label="Search expenses" placeholder="Search expenses or categories" value={expenseSearch} onChange={e=>setExpenseSearch(e.target.value)}/>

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

 <button type="button" className="bp3-remove" onClick={()=>removeExpense(e)}>
 Delete
 </button>

 </div>

 )}

 </section>

 </>}

 {(mode==='all'||mode==='tasks')&&<>

 <h2>Tasks & Schedule</h2>

 <div className="bp3-grid">

 <div className="bp3-kpi">
 <small>Total Tasks</small>
 <strong>{tasks.length}</strong>
 </div>

 <div className="bp3-kpi">
 <small>Completed Tasks</small>
 <strong>{done}</strong>
 </div>

 <div className="bp3-kpi">

 <small>Task Progress</small>
 <strong>{progress}%</strong>

 <div className="bp3-progress">
 <div style={{width:`${progress}%`}}/>
 </div>

 </div>

 </div>

 <section className="bp3-panel">

 <h3>Construction Phases</h3>

 <p className="bp3-muted">
 Full new-construction lifecycle, from planning to property closing.
 </p>

 {PHASES.map((p,i)=>{

 const pt=tasks.filter(t=>getPhase(t.title)===p.name);
 const pd=pt.filter(t=>t.status==='done').length;
 const isOpen=expandedPhase===p.name;

 return <div key={p.name} className="bp3-phase-group">

 <div className="bp3-phase">

 <div>

 <b>{String(i+1).padStart(2,'0')}. {p.name}</b>

 <small style={{display:'block',color:'#71869a'}}>
 {pd} of {pt.length} completed
 </small>

 </div>

 <button
 type="button"
 className="bp3-secondary"
 aria-expanded={isOpen}
 aria-controls={`bp3-phase-details-${i}`}
 onClick={()=>setExpandedPhase(isOpen?null:p.name)}
 >
 {isOpen?'Hide Tasks ▲':'View Tasks ▼'}
 </button>

 </div>

 {isOpen&&<div id={`bp3-phase-details-${i}`} className="bp3-phase-details">

 {pt.length===0?

 <p className="bp3-muted">
 No tasks in this phase yet. Use Add Missing Standard Tasks or Add Custom Task below.
 </p>

 :pt.map(t=>

 <div className="bp3-record" key={t.id}>

 <div className="bp3-record-info">

 <b>{cleanTitle(t.title)}</b>

 <small>
 {t.priority} priority · {t.due_date||'No due date'}
 </small>

 </div>

 <select aria-label={`Status for ${t.title}`} value={t.status} onChange={e=>updateTask(t,e.target.value)}>

 <option value="todo">To Do</option>
 <option value="in_progress">In Progress</option>
 <option value="done">Done</option>

 </select>

 <button type="button" className="bp3-remove" onClick={()=>removeTask(t)}>
 Delete
 </button>

 </div>

 )}

 </div>}

 </div>

 })}

 <button type="button" className="bp3-secondary" disabled={busy} onClick={addMissingTemplates}>
 Add Missing Standard Tasks
 </button>

 </section>

 <section className="bp3-panel">

 <h3>Add Custom Task</h3>

 <form className="bp3-form" onSubmit={addTask}>

 <div>

 <label>Task</label>

 <input required value={task.title} onChange={e=>setTask({...task,title:e.target.value})}/>

 </div>

 <div>

 <label>Construction Phase</label>

 <select value={task.phase} onChange={e=>setTask({...task,phase:e.target.value})}>

 {PHASES.map(p=><option key={p.name} value={p.name}>{p.name}</option>)}

 </select>

 </div>

 <div>

 <label>Priority</label>

 <select value={task.priority} onChange={e=>setTask({...task,priority:e.target.value})}>

 <option value="low">Low</option>
 <option value="medium">Medium</option>
 <option value="high">High</option>

 </select>

 </div>

 <div>

 <label>Due Date</label>

 <input type="date" value={task.due_date} onChange={e=>setTask({...task,due_date:e.target.value})}/>

 </div>

 <button disabled={busy}>Add Task</button>

 </form>

 </section>

 <section id="bp3-task-board" className="bp3-panel">

 <h3>Task Board</h3>

 <div className="bp3-toolbar">

 <select aria-label="Filter task phases" value={phaseFilter} onChange={e=>setPhaseFilter(e.target.value)}>

 <option value="all">All construction phases</option>

 {PHASES.map(p=><option key={p.name} value={p.name}>{p.name}</option>)}

 <option value="Custom / Unassigned">Custom / Unassigned</option>

 </select>

 <select aria-label="Filter task status" value={taskFilter} onChange={e=>setTaskFilter(e.target.value)}>

 <option value="all">All statuses</option>
 <option value="todo">To Do</option>
 <option value="in_progress">In Progress</option>
 <option value="done">Done</option>

 </select>

 <span className="bp3-muted">
 {visibleTasks.length} of {tasks.length} tasks
 </span>

 </div>

 {visibleTasks.length===0?

 <p>{tasks.length===0?'No tasks recorded.':'No tasks match these filters.'}</p>

 :visibleTasks.map(t=>

 <div className="bp3-record" key={t.id}>

 <div className="bp3-record-info">

 <b>{cleanTitle(t.title)}</b>

 <small>
 {getPhase(t.title)} · {t.priority} priority · {t.due_date||'No due date'}
 </small>

 </div>

 <select aria-label={`Status for ${t.title}`} value={t.status} onChange={e=>updateTask(t,e.target.value)}>

 <option value="todo">To Do</option>
 <option value="in_progress">In Progress</option>
 <option value="done">Done</option>

 </select>

 <button type="button" className="bp3-remove" onClick={()=>removeTask(t)}>
 Delete
 </button>

 </div>

 )}

 </section>

 </>}

 </div>
}
