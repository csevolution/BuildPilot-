
'use client';

import {useCallback,useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {supabase} from '../lib/supabase';
import Contracts from './Contracts';
import Invoices from './Invoices';
import Financing from './Financing';
import Investors from './Investors';
import FinancialIntelligence from './FinancialIntelligence';

type Expense={
 id:string;
 description:string;
 category:string;
 amount:number;
 expense_date:string;
};

type Budget={
 id:string;
 category:string;
 phase:string;
 description:string;
 planned_amount:number;
};

type Unit={
 id:string;
 unit_name:string;
 estimated_sale_price:number;
 actual_sale_price:number|null;
 estimated_closing_cost:number;
 actual_closing_cost:number|null;
 sale_status:string;
 closing_date:string|null;
 notes:string;
};

type Profile={
 land_cost:number;
 estimated_revenue:number;
 contingency:number;
 notes:string;
};

type Tab='overview'|'budgets'|'expenses'|'contracts'|'invoices'|'financing'|'investors'|'sales'|'simulator'|'settings';

const money=(v:number)=>Number(v||0).toLocaleString('en-US',{
 style:'currency',
 currency:'USD'
});

const num=(v:unknown)=>Number(v)||0;

const today=()=>{
 const d=new Date();
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};

const categories=[
 'Materials',
 'Labor',
 'Subcontractors',
 'Permits',
 'Equipment',
 'Demolition',
 'Sitework',
 'Foundation',
 'Framing',
 'Roofing',
 'Windows & Doors',
 'Plumbing',
 'Electrical',
 'HVAC',
 'Insulation',
 'Drywall',
 'Flooring',
 'Kitchen',
 'Bathrooms',
 'Interior Finishes',
 'Landscaping',
 'Architecture & Engineering',
 'Insurance',
 'Property Taxes',
 'Financing & Interest',
 'Land Acquisition',
 'Sales & Closing',
 'Other'
];

const phases=[
 'General',
 'Pre-Construction',
 'Demolition',
 'Sitework & Excavation',
 'Foundation',
 'Framing',
 'Roofing & Exterior',
 'MEP Rough-In',
 'Insulation & Drywall',
 'Interior Finishes',
 'Final Installations',
 'Landscaping & Site Completion',
 'Inspections & Completion'
];

const tabs:{id:Tab;name:string;icon:string}[]=[
 {id:'overview',name:'Overview',icon:'◫'},
 {id:'budgets',name:'Budgets',icon:'▤'},
 {id:'expenses',name:'Expenses',icon:'＄'},
 {id:'contracts',name:'Contracts',icon:'▤'},
 {id:'invoices',name:'Invoices & Payments',icon:'＄'},
 {id:'financing',name:'Financing',icon:'%'},
 {id:'investors',name:'Investors & Equity',icon:'◎'},
 {id:'sales',name:'Unit Sales',icon:'⌂'},
 {id:'simulator',name:'Simulator',icon:'↗'},
 {id:'settings',name:'Financial Setup',icon:'⚙'}
];

const emptyProfile:Profile={
 land_cost:0,
 estimated_revenue:0,
 contingency:0,
 notes:''
};

const emptyExpense=()=>({
 description:'',
 category:'Materials',
 amount:'',
 expense_date:today()
});

const emptyBudget={
 category:'Materials',
 phase:'General',
 description:'',
 planned_amount:''
};

const emptyUnit={
 unit_name:'',
 estimated_sale_price:'',
 actual_sale_price:'',
 estimated_closing_cost:'',
 actual_closing_cost:'',
 sale_status:'available',
 closing_date:'',
 notes:''
};

type Props={
 projectId:string;
 userId:string;
 projectBudget:number;
 projectName?:string;
};

export default function FinancialCenter(props:Props){

 return <FinancialWorkspace
 key={`${props.userId}-${props.projectId}`}
 {...props}
 />;

}

function FinancialWorkspace({
 projectId,
 userId,
 projectBudget,
 projectName='Project'
}:Props){

 const [tab,setTab]=useState<Tab>('overview');
 const [expenses,setExpenses]=useState<Expense[]>([]);
 const [budgets,setBudgets]=useState<Budget[]>([]);
 const [units,setUnits]=useState<Unit[]>([]);
 const [profile,setProfile]=useState<Profile>(emptyProfile);
 const [loading,setLoading]=useState(true);
 const [ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [overviewVersion,setOverviewVersion]=useState(0);

 const [expense,setExpense]=useState(emptyExpense);
 const [budget,setBudget]=useState(emptyBudget);
 const [unit,setUnit]=useState(emptyUnit);

 const [expenseId,setExpenseId]=useState<string|null>(null);
 const [budgetId,setBudgetId]=useState<string|null>(null);
 const [unitId,setUnitId]=useState<string|null>(null);

 const [search,setSearch]=useState('');
 const [filter,setFilter]=useState('all');
 const [saleChange,setSaleChange]=useState(0);
 const [costChange,setCostChange]=useState(0);
 const [extraInterest,setExtraInterest]=useState(0);

 const refresh=useCallback(async()=>{

 setLoading(true);
 setReady(false);

 try{

 async function readAll<T>(table:string):Promise<T[]>{

 const rows:T[]=[];
 let start=0;

 while(true){

 const result=await supabase
 .from(table)
 .select('*')
 .eq('project_id',projectId)
 .eq('user_id',userId)
 .order('id')
 .range(start,start+499);

 if(result.error)throw result.error;

 const batch=(result.data||[]) as T[];

 rows.push(...batch);

 if(batch.length<500)break;

 start+=500;

 }

 return rows;

 }

 const [p,b,u,e]=await Promise.all([
 supabase.from('financial_profiles')
 .select('*')
 .eq('project_id',projectId)
 .eq('user_id',userId)
 .maybeSingle(),

 readAll<Budget>('financial_budgets'),
 readAll<Unit>('financial_units'),
 readAll<Expense>('project_expenses')
 ]);

 if(p.error)throw p.error;

 setProfile(p.data?{
 land_cost:num(p.data.land_cost),
 estimated_revenue:num(p.data.estimated_revenue),
 contingency:num(p.data.contingency),
 notes:p.data.notes||''
 }:emptyProfile);

 setBudgets(b);
 setUnits([...u].sort(
 (a,b)=>a.unit_name.localeCompare(b.unit_name)
 ));

 setExpenses([...e].sort(
 (a,b)=>b.expense_date.localeCompare(a.expense_date)
 ));

 setError('');
 setReady(true);

 }catch(e){

 setError(
 (e as {message?:string})?.message||
 'Could not load financial records.'
 );

 }finally{

 setLoading(false);

 }

 },[projectId,userId]);

 useEffect(()=>{
 void refresh();
 },[refresh]);

 const spent=expenses.reduce(
 (n,e)=>n+num(e.amount),0
 );

 const landSpent=expenses.filter(
 e=>e.category==='Land Acquisition'
 ).reduce((n,e)=>n+num(e.amount),0);

 const closingSpent=expenses.filter(
 e=>e.category==='Sales & Closing'
 ).reduce((n,e)=>n+num(e.amount),0);

 const operatingSpent=spent-landSpent-closingSpent;

 const operatingBudgets=budgets.filter(
 b=>!['Land Acquisition','Sales & Closing'].includes(b.category)
 );

 const detailedBudget=operatingBudgets.reduce(
 (n,b)=>n+num(b.planned_amount),0
 );

 const baseBudget=operatingBudgets.length
 ?detailedBudget
 :num(projectBudget);

 const landForecast=Math.max(
 num(profile.land_cost),landSpent
 );

 const unitClosing=units.reduce((n,u)=>n+num(
 u.actual_closing_cost??u.estimated_closing_cost
 ),0);

 const closingForecast=Math.max(
 closingSpent,unitClosing
 );

 const revenue=units.length
 ?units.reduce((n,u)=>n+num(
 u.actual_sale_price??u.estimated_sale_price
 ),0)
 :num(profile.estimated_revenue);

 const costForecast=
 Math.max(baseBudget,operatingSpent)+
 landForecast+
 closingForecast+
 num(profile.contingency);

 const profit=revenue-costForecast;

 const roi=costForecast>0
 ?profit/costForecast*100:0;

 const margin=revenue>0
 ?profit/revenue*100:0;

 const utilization=baseBudget>0
 ?operatingSpent/baseBudget*100:0;

 const soldRevenue=units.filter(
 u=>u.sale_status==='sold'
 ).reduce((n,u)=>n+num(
 u.actual_sale_price??u.estimated_sale_price
 ),0);

 const unsoldRevenue=units.filter(
 u=>u.sale_status!=='sold'
 ).reduce((n,u)=>n+num(
 u.actual_sale_price??u.estimated_sale_price
 ),0);

 const simulatedRevenue=units.length
 ?soldRevenue+unsoldRevenue*(1+saleChange/100)
 :revenue*(1+saleChange/100);

 const simulatedCost=costForecast+
 Math.max(baseBudget,operatingSpent)*costChange/100+
 extraInterest;

 const simulatedProfit=simulatedRevenue-simulatedCost;

 const categoryNames=Array.from(new Set([
 ...categories,
 ...expenses.map(e=>e.category),
 ...budgets.map(b=>b.category)
 ]));

 async function perform(
 action:()=>PromiseLike<{error:unknown}>,
 message:string,
 reset?:()=>void
 ){

 if(busy||!ready)return;

 setBusy(true);
 setError('');
 setNotice('');

 try{

 const result=await action();

 if(result.error)throw result.error;

 reset?.();

 await refresh();

 setNotice(message);

 }catch(e){

 setError(
 (e as {message?:string})?.message||
 'Could not save financial record.'
 );

 }finally{

 setBusy(false);

 }

 }

 async function saveProfile(ev:FormEvent){

 ev.preventDefault();

 await perform(
 ()=>supabase.from('financial_profiles').upsert({
 ...profile,
 project_id:projectId,
 user_id:userId,
 updated_at:new Date().toISOString()
 },{onConflict:'project_id'}),
 'Financial settings saved.'
 );

 }

 async function saveExpense(ev:FormEvent){

 ev.preventDefault();

 if(!expense.description.trim()||num(expense.amount)<=0){
 setError('Enter a description and a positive expense amount.');
 return;
 }

 const payload={
 project_id:projectId,
 user_id:userId,
 description:expense.description.trim(),
 category:expense.category,
 amount:num(expense.amount),
 expense_date:expense.expense_date
 };

 await perform(
 ()=>expenseId
 ?supabase.from('project_expenses')
 .update(payload)
 .eq('id',expenseId)
 .eq('project_id',projectId)
 .eq('user_id',userId)
 :supabase.from('project_expenses').insert(payload),
 expenseId?'Expense updated.':'Expense saved.',
 ()=>{
 setExpense(emptyExpense());
 setExpenseId(null);
 }
 );

 }

 async function saveBudget(ev:FormEvent){

 ev.preventDefault();

 const payload={
 project_id:projectId,
 user_id:userId,
 category:budget.category,
 phase:budget.phase,
 description:budget.description.trim(),
 planned_amount:num(budget.planned_amount),
 updated_at:new Date().toISOString()
 };

 await perform(
 ()=>budgetId
 ?supabase.from('financial_budgets')
 .update(payload)
 .eq('id',budgetId)
 .eq('project_id',projectId)
 .eq('user_id',userId)
 :supabase.from('financial_budgets').insert(payload),
 budgetId?'Budget updated.':'Budget saved.',
 ()=>{
 setBudget(emptyBudget);
 setBudgetId(null);
 }
 );

 }

 async function saveUnit(ev:FormEvent){

 ev.preventDefault();

 if(!unit.unit_name.trim())return;

 if(unit.sale_status==='sold'&&
 (!unit.actual_sale_price||!unit.closing_date)){
 setError('Sold units require an actual sale price and closing date.');
 return;
 }

 const payload={
 project_id:projectId,
 user_id:userId,
 unit_name:unit.unit_name.trim(),
 estimated_sale_price:num(unit.estimated_sale_price),
 actual_sale_price:unit.actual_sale_price===''?null:num(unit.actual_sale_price),
 estimated_closing_cost:num(unit.estimated_closing_cost),
 actual_closing_cost:unit.actual_closing_cost===''?null:num(unit.actual_closing_cost),
 sale_status:unit.sale_status,
 closing_date:unit.closing_date||null,
 notes:unit.notes,
 updated_at:new Date().toISOString()
 };

 await perform(
 ()=>unitId
 ?supabase.from('financial_units')
 .update(payload)
 .eq('id',unitId)
 .eq('project_id',projectId)
 .eq('user_id',userId)
 :supabase.from('financial_units').insert(payload),
 unitId?'Unit updated.':'Unit saved.',
 ()=>{
 setUnit(emptyUnit);
 setUnitId(null);
 }
 );

 }

 async function remove(
 table:string,
 id:string,
 name:string
 ){

 if(!confirm(`Delete ${name}?`))return;

 await perform(
 ()=>supabase.from(table)
 .delete()
 .eq('id',id)
 .eq('project_id',projectId)
 .eq('user_id',userId),
 'Record deleted.',
 ()=>{

 if(table==='project_expenses'&&expenseId===id){
 setExpenseId(null);
 setExpense(emptyExpense());
 }

 if(table==='financial_budgets'&&budgetId===id){
 setBudgetId(null);
 setBudget(emptyBudget);
 }

 if(table==='financial_units'&&unitId===id){
 setUnitId(null);
 setUnit(emptyUnit);
 }

 }
 );

 }

 function editExpense(e:Expense){

 setExpenseId(e.id);

 setExpense({
 description:e.description,
 category:e.category,
 amount:String(e.amount),
 expense_date:e.expense_date
 });

 setTab('expenses');

 }

 function editBudget(b:Budget){

 setBudgetId(b.id);

 setBudget({
 category:b.category,
 phase:b.phase,
 description:b.description||'',
 planned_amount:String(b.planned_amount)
 });

 }

 function editUnit(u:Unit){

 setUnitId(u.id);

 setUnit({
 unit_name:u.unit_name,
 estimated_sale_price:String(u.estimated_sale_price),
 actual_sale_price:u.actual_sale_price===null?'':String(u.actual_sale_price),
 estimated_closing_cost:String(u.estimated_closing_cost),
 actual_closing_cost:u.actual_closing_cost===null?'':String(u.actual_closing_cost),
 sale_status:u.sale_status,
 closing_date:u.closing_date||'',
 notes:u.notes||''
 });

 }

 function exportCSV(){

 const escape=(v:unknown)=>{

 let s=String(v??'');

 if(/^[=+\-@\t\r]/.test(s))s="'"+s;

 return '"'+s.replace(/"/g,'""')+'"';

 };

 const rows=[
 ['Date','Description','Category','Amount USD'],
 ...expenses.map(e=>[
 e.expense_date,
 e.description,
 e.category,
 e.amount
 ])
 ];

 const csv=rows.map(r=>r.map(escape).join(',')).join('\n');

 const url=URL.createObjectURL(
 new Blob(['\uFEFF'+csv],{
 type:'text/csv;charset=utf-8;'
 })
 );

 const a=document.createElement('a');

 a.href=url;

 a.download=`${projectName.replace(/[^a-zA-Z0-9-]/g,'_')}-expenses.csv`;

 document.body.appendChild(a);
 a.click();
 a.remove();

 setTimeout(()=>URL.revokeObjectURL(url),1000);

 }

 const kpi=(
 label:string,
 value:string,
 sub:string,
 color='#092744'
 )=>
 <div className="fc-kpi">
 <small>{label}</small>
 <strong style={{color}}>{value}</strong>
 <span>{sub}</span>
 </div>;

 const field=(
 label:string,
 value:string,
 onChange:(v:string)=>void,
 type='text',
 required=false
 )=>
 <label className="fc-field">
 <span>{label}</span>
 <input
 type={type}
 value={value}
 required={required}
 min={type==='number'?'0':undefined}
 step={type==='number'?'0.01':undefined}
 onChange={e=>onChange(e.target.value)}
 />
 </label>;

 const select=(
 label:string,
 value:string,
 options:string[],
 onChange:(v:string)=>void
 )=>
 <label className="fc-field">
 <span>{label}</span>
 <select value={value}
 onChange={e=>onChange(e.target.value)}>
 {options.map(x=>
 <option key={x} value={x}>{x}</option>
 )}
 </select>
 </label>;

 const line=(
 label:string,
 value:string,
 color='#092744'
 )=>
 <div className="fc-line">
 <span>{label}</span>
 <b style={{color}}>{value}</b>
 </div>;

 const independentTab=[
 'overview',
 'contracts',
 'invoices',
 'financing',
 'investors'
 ].includes(tab);

 return <div className="fc">

 <style>{`

 .fc{
 color:#092744;
 margin:18px 0;
 min-width:0;
 font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
 }

 .fc *{box-sizing:border-box}

 .fc h2,.fc h3,.fc p{margin-top:0}

 .fc h3{
 font-size:17px;
 letter-spacing:-.3px;
 margin-bottom:15px;
 }

 .fc .fc-header{
 display:flex;
 align-items:center;
 justify-content:space-between;
 flex-wrap:wrap;
 gap:12px;
 margin-bottom:20px;
 }

 .fc .fc-header h2{
 font-size:clamp(23px,4vw,32px);
 letter-spacing:-1.1px;
 margin:5px 0;
 }

 .fc .fc-eyebrow{
 font-size:10px;
 font-weight:800;
 letter-spacing:1.7px;
 color:#007aff;
 }

 .fc .fc-muted{
 font-size:12px;
 color:#718096;
 line-height:1.6;
 }

 .fc .fc-tabs{
 display:flex;
 gap:7px;
 overflow-x:auto;
 padding:5px;
 background:#edf2f7;
 border-radius:14px;
 margin-bottom:20px;
 }

 .fc button{
 border:0;
 cursor:pointer;
 font-weight:700;
 font-size:13px;
 border-radius:10px;
 padding:11px 15px;
 background:#007aff;
 color:white;
 }

 .fc button:disabled{
 opacity:.5;
 cursor:not-allowed;
 }

 .fc .fc-tabs button{
 flex:1;
 white-space:nowrap;
 background:transparent;
 color:#64748b;
 }

 .fc .fc-tabs button.active{
 background:white;
 color:#007aff;
 box-shadow:0 2px 9px #09274412;
 }

 .fc .fc-secondary{
 background:#eaf3ff;
 color:#007aff;
 }

 .fc .fc-danger{
 background:#fff0f0;
 color:#c62828;
 }

 .fc .fc-hero{
 padding:26px;
 border-radius:24px;
 background:linear-gradient(130deg,#092744,#164c75);
 color:white;
 margin-bottom:16px;
 box-shadow:0 10px 28px #09274418;
 }

 .fc .fc-hero small{
 color:#b9d3e9;
 display:block;
 font-size:12px;
 }

 .fc .fc-hero h2{
 font-size:clamp(30px,6vw,48px);
 letter-spacing:-1.5px;
 margin:10px 0;
 overflow-wrap:anywhere;
 }

 .fc .fc-hero-grid{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:20px;
 border-top:1px solid #ffffff26;
 padding-top:18px;
 margin-top:20px;
 }

 .fc .fc-hero-grid strong{
 display:block;
 font-size:clamp(16px,3vw,23px);
 margin-top:7px;
 overflow-wrap:anywhere;
 }

 .fc .fc-grid{
 display:grid;
 grid-template-columns:repeat(4,minmax(0,1fr));
 gap:12px;
 margin-bottom:16px;
 }

 .fc .fc-kpi,.fc .fc-panel{
 border:1px solid #e2e8f0;
 background:white;
 border-radius:18px;
 padding:18px;
 min-width:0;
 box-shadow:0 4px 16px #09274405;
 }

 .fc .fc-kpi small{
 display:block;
 font-size:12px;
 color:#718096;
 }

 .fc .fc-kpi strong{
 display:block;
 font-size:clamp(18px,3vw,26px);
 letter-spacing:-.6px;
 margin:9px 0;
 overflow-wrap:anywhere;
 }

 .fc .fc-kpi span{
 font-size:11px;
 color:#718096;
 }

 .fc .fc-panel{
 margin-bottom:16px;
 }

 .fc .fc-two{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:14px;
 }

 .fc .fc-form{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:13px;
 align-items:end;
 }

 .fc .fc-field{
 display:block;
 min-width:0;
 }

 .fc .fc-field span{
 display:block;
 font-size:12px;
 font-weight:700;
 color:#64748b;
 margin-bottom:6px;
 }

 .fc input:not([type=range]),
 .fc select,
 .fc textarea{
 width:100%;
 min-width:0;
 border:1px solid #dbe5ef;
 border-radius:10px;
 padding:12px;
 background:#fbfdff;
 color:#092744;
 font-size:16px;
 }

 .fc textarea{
 min-height:90px;
 resize:vertical;
 }

 .fc .fc-full{
 grid-column:1/-1;
 }

 .fc .fc-actions{
 display:flex;
 gap:8px;
 align-items:center;
 flex-wrap:wrap;
 }

 .fc .fc-record{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:12px;
 flex-wrap:wrap;
 padding:15px 0;
 border-bottom:1px solid #edf2f7;
 }

 .fc .fc-record:last-child{
 border-bottom:0;
 }

 .fc .fc-record-info{
 flex:1;
 min-width:120px;
 overflow-wrap:anywhere;
 }

 .fc .fc-record-info small{
 display:block;
 color:#718096;
 margin-top:5px;
 font-size:12px;
 }

 .fc .fc-progress{
 height:10px;
 background:#e8eef5;
 border-radius:20px;
 overflow:hidden;
 margin:10px 0;
 }

 .fc .fc-progress div{
 height:100%;
 border-radius:20px;
 transition:width .3s;
 }

 .fc .fc-line{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:12px;
 padding:10px 0;
 font-size:13px;
 border-bottom:1px solid #edf2f7;
 }

 .fc .fc-line b{
 text-align:right;
 overflow-wrap:anywhere;
 }

 .fc .fc-alert{
 padding:13px;
 background:#fff7e7;
 color:#946200;
 border-radius:12px;
 font-size:13px;
 margin-bottom:14px;
 }

 .fc .fc-error{
 padding:13px;
 background:#fff0f0;
 color:#b42318;
 border-radius:12px;
 }

 .fc .fc-notice{
 padding:13px;
 background:#eaf8ef;
 color:#168044;
 border-radius:12px;
 }

 .fc .fc-slider{
 padding:15px 0;
 }

 .fc input[type=range]{
 width:100%;
 accent-color:#007aff;
 margin:12px 0;
 }

 .fc .fc-tag{
 display:inline-block;
 padding:5px 9px;
 border-radius:20px;
 background:#eaf3ff;
 color:#007aff;
 font-size:11px;
 text-transform:capitalize;
 font-weight:700;
 }

 .fc .fc-contracts,
 .fc .fc-invoices,
 .fc .fc-financing,
 .fc .fc-investors,
 .fc .fc-intelligence{
 min-width:0;
 }

 .fc .fc-quick{
 display:flex;
 align-items:center;
 gap:8px;
 flex-wrap:wrap;
 padding:14px;
 border:1px solid #e2e8f0;
 border-radius:16px;
 background:white;
 margin-bottom:16px;
 }

 @media(max-width:900px){

 .fc .fc-grid{
 grid-template-columns:repeat(2,minmax(0,1fr))
 }

 }

 @media(max-width:650px){

 .fc .fc-two{
 grid-template-columns:1fr
 }

 .fc .fc-hero{padding:20px}

 .fc .fc-kpi,.fc .fc-panel{padding:15px}

 .fc .fc-grid{gap:9px}

 .fc .fc-tabs button{flex:none}

 .fc .fc-record .fc-actions{width:100%}

 }

 @media(max-width:420px){

 .fc .fc-form{grid-template-columns:1fr}

 }

 `}</style>

 <header className="fc-header">

 <div>

 <span className="fc-eyebrow">
 BUILDPILOT FINANCE
 </span>

 <h2>Financial Command Center</h2>

 <span className="fc-muted">
 {projectName} · USD
 </span>

 </div>

 {!independentTab&&
 <button
 className="fc-secondary"
 disabled={loading||busy}
 onClick={()=>void refresh()}>
 ↻ Refresh
 </button>}

 </header>

 <nav className="fc-tabs">

 {tabs.map(t=>

 <button
 key={t.id}
 disabled={busy}
 className={tab===t.id?'active':''}
 onClick={()=>{

 setTab(t.id);

 if(t.id==='overview'){
 setOverviewVersion(v=>v+1);
 }

 }}>
 {t.icon} {t.name}
 </button>

 )}

 </nav>

 {tab==='overview'?(

 <div className="fc-intelligence">

 <div className="fc-quick">

 <button onClick={()=>setTab('expenses')}>
 + Add Expense
 </button>

 <button className="fc-secondary"
 onClick={()=>setTab('budgets')}>
 + Budget Item
 </button>

 <button className="fc-secondary"
 onClick={()=>setTab('contracts')}>
 Contracts
 </button>

 <button className="fc-secondary"
 onClick={()=>setTab('invoices')}>
 Invoices & Payments
 </button>

 <button className="fc-secondary"
 onClick={()=>setTab('financing')}>
 Financing
 </button>

 <button className="fc-secondary"
 onClick={()=>setTab('investors')}>
 Investors & Equity
 </button>

 <button className="fc-secondary"
 onClick={()=>setTab('sales')}>
 + Add Unit
 </button>

 <button className="fc-secondary"
 onClick={()=>setTab('simulator')}>
 Simulator
 </button>

 <button className="fc-secondary"
 disabled={!ready||loading}
 onClick={exportCSV}>
 Export Expenses
 </button>

 </div>

 <FinancialIntelligence
 key={`${userId}-${projectId}-${overviewVersion}`}
 projectId={projectId}
 userId={userId}
 projectBudget={projectBudget}
 projectName={projectName}
 />

 {ready&&<section className="fc-panel">

 <h3>Recent Expenses</h3>

 {expenses.slice(0,5).map(e=>

 <div className="fc-record" key={e.id}>

 <div className="fc-record-info">

 <b>{e.description}</b>

 <small>
 {e.category} · {e.expense_date}
 </small>

 </div>

 <b>{money(e.amount)}</b>

 </div>

 )}

 {!expenses.length&&
 <p className="fc-muted">
 No expenses recorded.
 </p>}

 <button className="fc-secondary"
 onClick={()=>setTab('expenses')}>
 View All Expenses
 </button>

 </section>}

 </div>

 ):tab==='contracts'?(

 <div className="fc-contracts">

 <Contracts
 key={`${userId}-${projectId}`}
 projectId={projectId}
 userId={userId}
 projectName={projectName}
 />

 </div>

 ):tab==='invoices'?(

 <div className="fc-invoices">

 <Invoices
 key={`${userId}-${projectId}`}
 projectId={projectId}
 userId={userId}
 projectName={projectName}
 />

 </div>

 ):tab==='financing'?(

 <div className="fc-financing">

 <Financing
 key={`${userId}-${projectId}`}
 projectId={projectId}
 userId={userId}
 projectName={projectName}
 />

 </div>

 ):tab==='investors'?(

 <div className="fc-investors">

 <Investors
 key={`${userId}-${projectId}`}
 projectId={projectId}
 userId={userId}
 projectName={projectName}
 />

 </div>

 ):<>

 {error&&
 <p role="alert" className="fc-error">
 {error}
 </p>}

 {notice&&
 <p role="status" className="fc-notice">
 {notice}
 </p>}

 {loading?<div className="fc-panel">

 Loading financial records...

 </div>:!ready?<section className="fc-panel">

 <h3>Financial records unavailable</h3>

 <p className="fc-muted">
 Refresh before editing financial records.
 </p>

 <button onClick={()=>void refresh()}>
 Try Again
 </button>

 </section>:<>

 {tab==='budgets'&&<>

 <div className="fc-grid">

 {kpi('Project Budget',money(projectBudget),
 'Original operating budget')}

 {kpi('Detailed Budget',money(detailedBudget),
 'Operating budget items','#007aff')}

 {kpi('Recorded Costs',money(operatingSpent),
 'Operating expenses','#d97706')}

 {kpi('Remaining',money(baseBudget-operatingSpent),
 'Current operating budget',
 baseBudget-operatingSpent>=0?'#059669':'#dc2626')}

 </div>

 <div className="fc-alert">

 Detailed budget items replace the original operating
 budget in projections.
 Enter the complete operating budget, not just additional costs.
 Land and closing costs are managed separately.

 </div>

 <section className="fc-panel">

 <h3>Budget Utilization</h3>

 <h2>
 {baseBudget>0?utilization.toFixed(1)+'%':'—'}
 </h2>

 <div className="fc-progress">

 <div style={{
 width:`${Math.max(0,Math.min(100,utilization))}%`,
 background:utilization>100?'#dc2626':'#007aff'
 }}/>

 </div>

 {line('Operating Budget',money(baseBudget))}
 {line('Recorded Costs',money(operatingSpent))}
 {line('Remaining',money(baseBudget-operatingSpent))}

 </section>

 <section className="fc-panel">

 <h3>
 {budgetId?'Edit Budget Item':'Add Budget Item'}
 </h3>

 <form className="fc-form" onSubmit={saveBudget}>

 {select('Category',budget.category,
 categories.filter(c=>
 !['Land Acquisition','Sales & Closing'].includes(c)
 ),
 v=>setBudget({...budget,category:v}))}

 {select('Construction Phase',budget.phase,phases,
 v=>setBudget({...budget,phase:v}))}

 {field('Description',budget.description,
 v=>setBudget({...budget,description:v}))}

 {field('Planned Amount (USD)',budget.planned_amount,
 v=>setBudget({...budget,planned_amount:v}),'number',true)}

 <div className="fc-actions fc-full">

 <button disabled={busy||!ready}>
 {budgetId?'Update Budget':'Save Budget'}
 </button>

 {budgetId&&
 <button type="button" className="fc-secondary"
 onClick={()=>{
 setBudgetId(null);
 setBudget(emptyBudget);
 }}>
 Cancel
 </button>}

 </div>

 </form>

 </section>

 <section className="fc-panel">

 <h3>Budget Items</h3>

 {!budgets.length&&
 <p className="fc-muted">
 No detailed budget items.
 </p>}

 {budgets.map(b=>

 <div className="fc-record" key={b.id}>

 <div className="fc-record-info">

 <b>{b.category}</b>

 <small>
 {b.phase} · {b.description||'Budget allocation'}
 </small>

 </div>

 <b>{money(b.planned_amount)}</b>

 <div className="fc-actions">

 <button className="fc-secondary"
 disabled={busy}
 onClick={()=>editBudget(b)}>
 Edit
 </button>

 <button className="fc-danger"
 disabled={busy}
 onClick={()=>remove(
 'financial_budgets',b.id,b.category
 )}>
 Delete
 </button>

 </div>

 </div>

 )}

 </section>

 </>}

 {tab==='expenses'&&<>

 <div className="fc-grid">

 {kpi('Total Expenses',money(spent),
 'All recorded costs','#007aff')}

 {kpi('Transactions',String(expenses.length),
 'Expense records')}

 {kpi('Land Expenses',money(landSpent),
 'Recorded acquisition costs')}

 {kpi('Closing Expenses',money(closingSpent),
 'Recorded sales costs')}

 </div>

 <section className="fc-panel">

 <h3>{expenseId?'Edit Expense':'Add Expense'}</h3>

 <form className="fc-form" onSubmit={saveExpense}>

 {field('Description',expense.description,
 v=>setExpense({...expense,description:v}),'text',true)}

 {select('Category',expense.category,categoryNames,
 v=>setExpense({...expense,category:v}))}

 {field('Amount (USD)',expense.amount,
 v=>setExpense({...expense,amount:v}),'number',true)}

 {field('Expense Date',expense.expense_date,
 v=>setExpense({...expense,expense_date:v}),'date',true)}

 <div className="fc-actions fc-full">

 <button disabled={busy||!ready}>
 {expenseId?'Update Expense':'Save Expense'}
 </button>

 {expenseId&&
 <button type="button" className="fc-secondary"
 onClick={()=>{
 setExpenseId(null);
 setExpense(emptyExpense());
 }}>
 Cancel
 </button>}

 </div>

 </form>

 </section>

 <section className="fc-panel">

 <h3>Expense History</h3>

 <div className="fc-form">

 <input
 placeholder="Search expenses..."
 value={search}
 onChange={e=>setSearch(e.target.value)}
 />

 <select value={filter}
 onChange={e=>setFilter(e.target.value)}>

 <option value="all">All Categories</option>

 {categoryNames.map(c=>
 <option key={c}>{c}</option>
 )}

 </select>

 </div>

 <div className="fc-actions" style={{marginTop:14}}>

 <button className="fc-secondary"
 onClick={exportCSV}>
 Export All Expenses
 </button>

 </div>

 {expenses.filter(e=>

 (filter==='all'||e.category===filter)&&
 (e.description+' '+e.category)
 .toLowerCase().includes(search.toLowerCase())

 ).map(e=>

 <div className="fc-record" key={e.id}>

 <div className="fc-record-info">

 <b>{e.description}</b>

 <small>
 {e.category} · {e.expense_date}
 </small>

 </div>

 <b>{money(e.amount)}</b>

 <div className="fc-actions">

 <button className="fc-secondary"
 disabled={busy}
 onClick={()=>editExpense(e)}>
 Edit
 </button>

 <button className="fc-danger"
 disabled={busy}
 onClick={()=>remove(
 'project_expenses',e.id,e.description
 )}>
 Delete
 </button>

 </div>

 </div>

 )}

 {!expenses.length&&
 <p className="fc-muted">
 No expenses recorded.
 </p>}

 </section>

 </>}

 {tab==='sales'&&<>

 <div className="fc-grid">

 {kpi('Total Units',String(units.length),
 'Registered units')}

 {kpi('Expected Revenue',money(revenue),
 'Actual or estimated sales','#059669')}

 {kpi('Units Sold',String(units.filter(
 u=>u.sale_status==='sold'
 ).length),'Completed sales')}

 {kpi('Closing Forecast',money(closingForecast),
 'Estimated or recorded costs','#d97706')}

 </div>

 <section className="fc-panel">

 <h3>{unitId?'Edit Unit':'Add Unit'}</h3>

 <form className="fc-form" onSubmit={saveUnit}>

 {field('Unit Name',unit.unit_name,
 v=>setUnit({...unit,unit_name:v}),'text',true)}

 {field('Estimated Sale Price',unit.estimated_sale_price,
 v=>setUnit({...unit,estimated_sale_price:v}),'number',true)}

 {field('Actual Sale Price',unit.actual_sale_price,
 v=>setUnit({...unit,actual_sale_price:v}),'number')}

 {field('Estimated Closing Costs',unit.estimated_closing_cost,
 v=>setUnit({...unit,estimated_closing_cost:v}),'number')}

 {field('Actual Closing Costs',unit.actual_closing_cost,
 v=>setUnit({...unit,actual_closing_cost:v}),'number')}

 <label className="fc-field">

 <span>Sale Status</span>

 <select value={unit.sale_status}
 onChange={e=>setUnit({
 ...unit,sale_status:e.target.value
 })}>

 <option value="available">Available</option>
 <option value="listed">Listed</option>
 <option value="under_contract">Under Contract</option>
 <option value="sold">Sold</option>

 </select>

 </label>

 {field('Closing Date',unit.closing_date,
 v=>setUnit({...unit,closing_date:v}),'date')}

 <label className="fc-field fc-full">

 <span>Notes</span>

 <textarea value={unit.notes}
 onChange={e=>setUnit({
 ...unit,notes:e.target.value
 })}/>

 </label>

 <div className="fc-actions fc-full">

 <button disabled={busy||!ready}>
 {unitId?'Update Unit':'Save Unit'}
 </button>

 {unitId&&
 <button type="button" className="fc-secondary"
 onClick={()=>{
 setUnitId(null);
 setUnit(emptyUnit);
 }}>
 Cancel
 </button>}

 </div>

 </form>

 </section>

 <div className="fc-two">

 {units.map(u=>{

 const price=num(
 u.actual_sale_price??u.estimated_sale_price
 );

 const closing=num(
 u.actual_closing_cost??u.estimated_closing_cost
 );

 const sharedCost=
 Math.max(baseBudget,operatingSpent)+
 landForecast+
 num(profile.contingency)+
 Math.max(0,closingForecast-unitClosing);

 const allocation=units.length
 ?sharedCost/units.length:0;

 const unitProfit=price-closing-allocation;

 return <section className="fc-panel" key={u.id}>

 <div className="fc-line">

 <h3 style={{margin:0}}>
 {u.unit_name}
 </h3>

 <span className="fc-tag">
 {u.sale_status.replace(/_/g,' ')}
 </span>

 </div>

 <small className="fc-muted">Sale Price</small>

 <h2 style={{margin:'10px 0'}}>
 {money(price)}
 </h2>

 {line('Allocated Shared Costs',money(allocation))}

 {line('Unit Closing Costs',money(closing))}

 {line('Estimated Unit Profit',money(unitProfit),
 unitProfit>=0?'#059669':'#dc2626')}

 {line('Estimated Margin',
 price>0?(unitProfit/price*100).toFixed(1)+'%':'—')}

 <p className="fc-muted" style={{marginTop:12}}>

 Equal allocation of shared project costs and
 unallocated closing expenses.
 Unit-specific costs are not yet reconciled.

 </p>

 <div className="fc-actions">

 <button className="fc-secondary"
 disabled={busy}
 onClick={()=>editUnit(u)}>
 Edit
 </button>

 <button className="fc-danger"
 disabled={busy}
 onClick={()=>remove(
 'financial_units',u.id,u.unit_name
 )}>
 Delete
 </button>

 </div>

 </section>;

 })}

 </div>

 {!units.length&&
 <section className="fc-panel">

 No units registered.

 </section>}

 </>}

 {tab==='simulator'&&<>

 <div className="fc-hero">

 <small>SIMULATED PROJECT PROFIT</small>

 <h2 style={{
 color:simulatedProfit>=0?'#86efac':'#fca5a5'
 }}>
 {revenue>0?money(simulatedProfit):'Not configured'}
 </h2>

 <small>
 Scenario analysis · Changes are not saved
 </small>

 <div className="fc-hero-grid">

 <div>

 <small>Simulated Revenue</small>

 <strong>{money(simulatedRevenue)}</strong>

 </div>

 <div>

 <small>Simulated Total Cost</small>

 <strong>{money(simulatedCost)}</strong>

 </div>

 <div>

 <small>ROI</small>

 <strong>
 {revenue>0&&simulatedCost>0
 ?(simulatedProfit/simulatedCost*100).toFixed(1)+'%'
 :'—'}
 </strong>

 </div>

 <div>

 <small>Profit Margin</small>

 <strong>
 {simulatedRevenue>0
 ?(simulatedProfit/simulatedRevenue*100).toFixed(1)+'%'
 :'—'}
 </strong>

 </div>

 </div>

 </div>

 {revenue===0&&
 <div className="fc-alert">
 Configure revenue before using profitability scenarios.
 </div>}

 <section className="fc-panel">

 <h3>Financial Scenario Simulator</h3>

 <p className="fc-muted">
 Completed sales remain fixed.
 Sale price adjustments apply to unsold units.
 </p>

 <div className="fc-slider">

 {line('Unsold Sale Price Variation',
 `${saleChange>0?'+':''}${saleChange}%`)}

 <input
 type="range"
 min="-30"
 max="30"
 step="1"
 aria-label="Sale price variation"
 value={saleChange}
 onChange={e=>setSaleChange(num(e.target.value))}
 />

 </div>

 <div className="fc-slider">

 {line('Operating Cost Overrun',`+${costChange}%`)}

 <input
 type="range"
 min="0"
 max="50"
 step="1"
 aria-label="Operating cost overrun"
 value={costChange}
 onChange={e=>setCostChange(num(e.target.value))}
 />

 </div>

 <div className="fc-slider">

 {line('Additional Financing Costs',money(extraInterest))}

 <input
 type="range"
 min="0"
 max="250000"
 step="2500"
 aria-label="Additional financing costs"
 value={extraInterest}
 onChange={e=>setExtraInterest(num(e.target.value))}
 />

 </div>

 {line('Original Projected Profit',
 revenue>0?money(profit):'—')}

 {line('Original Projected ROI',
 revenue>0&&costForecast>0?roi.toFixed(1)+'%':'—')}

 {line('Original Profit Margin',
 revenue>0?margin.toFixed(1)+'%':'—')}

 {line('Simulated Profit',
 revenue>0?money(simulatedProfit):'—')}

 {line('Profit Impact',
 revenue>0?money(simulatedProfit-profit):'—',
 simulatedProfit-profit>=0?'#059669':'#dc2626')}

 <button className="fc-secondary"
 style={{marginTop:18}}
 onClick={()=>{

 setSaleChange(0);
 setCostChange(0);
 setExtraInterest(0);

 }}>
 Reset Simulation
 </button>

 </section>

 </>}

 {tab==='settings'&&<>

 <section className="fc-panel">

 <h3>Development Financial Setup</h3>

 <p className="fc-muted">
 Configure the project financial assumptions.
 </p>

 <form className="fc-form" onSubmit={saveProfile}>

 {field('Land Acquisition Cost (USD)',
 String(profile.land_cost),
 v=>setProfile({...profile,land_cost:num(v)}),'number')}

 {field('Expected Total Revenue (USD)',
 String(profile.estimated_revenue),
 v=>setProfile({...profile,estimated_revenue:num(v)}),'number')}

 {field('Contingency Reserve (USD)',
 String(profile.contingency),
 v=>setProfile({...profile,contingency:num(v)}),'number')}

 <label className="fc-field fc-full">

 <span>Financial Notes</span>

 <textarea value={profile.notes}
 onChange={e=>setProfile({
 ...profile,notes:e.target.value
 })}/>

 </label>

 <div className="fc-full">

 <button disabled={busy||!ready}>
 Save Financial Settings
 </button>

 </div>

 </form>

 </section>

 <section className="fc-panel">

 <h3>Calculation Rules</h3>

 {line('Currency','USD')}

 {line('Revenue Source',
 units.length?'Registered Units':'Project Estimate')}

 {line('Operating Budget Source',
 operatingBudgets.length?'Detailed Budget':'Project Budget')}

 <p className="fc-muted" style={{marginTop:14}}>

 Operating budgets must exclude land, closing costs
 and the separate contingency reserve.
 Land and closing forecasts use the higher of the
 configured estimate or recorded expenses.
 Recorded expenses are not verified payments.

 </p>

 <p className="fc-muted">

 Contract commitments and approved change orders
 are tracked separately.
 They are not automatically added to expenses
 or the cost forecast.

 </p>

 <p className="fc-muted">

 Invoices and payments are managed in a dedicated module.
 Recorded payments are not automatically added to expenses
 or the development cost forecast.
 Automatic financial reconciliation is not yet enabled.

 </p>

 <p className="fc-muted">

 Construction Financing tracks loans, draw requests,
 disbursements, principal repayments, accrued interest
 and fees.
 Financing records are not automatically added to the
 development cost forecast.
 Include estimated financing costs in the operating
 budget and record actual financing costs as appropriate,
 without duplicating expenses.
 Loan proceeds are not sales revenue.
 Principal repayments are not operating expenses.

 </p>

 <p className="fc-muted">

 Investors & Equity tracks investor commitments,
 ownership percentages, capital contributions,
 capital returns and profit distributions.
 Equity contributions are not sales revenue.
 Capital returns and profit distributions are not
 operating expenses.
 Investor distributions and preferred returns
 are recorded manually.
 Automatic distribution waterfalls and financial
 reconciliation are not enabled.

 </p>

 <p className="fc-muted">

 Financial Intelligence consolidates existing financial
 indicators without creating new accounting transactions.
 Scheduled cash flow is a partial forecast.
 Liquidity scenarios require manually verified cash
 and remaining funding requirements.

 </p>

 {line('Financial Intelligence','Available','#059669')}

 {line('Financing Module','Available','#059669')}

 {line('Investors & Equity Module','Available','#059669')}

 {line('Automatic Financial Reconciliation','Not enabled')}

 <div className="fc-actions" style={{marginTop:16}}>

 <button className="fc-secondary"
 onClick={()=>setTab('overview')}>
 Open Financial Intelligence
 </button>

 <button className="fc-secondary"
 onClick={()=>setTab('financing')}>
 Open Construction Financing
 </button>

 <button className="fc-secondary"
 onClick={()=>setTab('investors')}>
 Open Investors & Equity
 </button>

 </div>

 </section>

 </>}

 </>}

 </>}

 </div>;

}
