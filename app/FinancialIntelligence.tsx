'use client';

import {useEffect,useState,useCallback} from 'react';
import {supabase} from '../lib/supabase';

type Amount=number|string|null;

type Expense={
 id:string;
 category:string;
 amount:Amount;
 expense_date:string;
};

type Budget={
 category:string;
 planned_amount:Amount;
};

type Unit={
 id:string;
 unit_name:string;
 estimated_sale_price:Amount;
 actual_sale_price:Amount;
 estimated_closing_cost:Amount;
 actual_closing_cost:Amount;
 sale_status:string;
 closing_date:string|null;
};

type Profile={
 land_cost:Amount;
 estimated_revenue:Amount;
 contingency:Amount;
};

type Contract={
 id:string;
 original_amount:Amount;
 status:string;
};

type Change={
 contract_id:string;
 amount:Amount;
 status:string;
};

type Invoice={
 id:string;
 contract_id:string;
 amount:Amount;
 retainage_amount:Amount;
 retainage_released:Amount;
 status:string;
 due_date:string|null;
};

type Payment={
 invoice_id:string;
 amount:Amount;
 payment_date:string;
};

type Loan={
 id:string;
 approved_amount:Amount;
 interest_rate:Amount;
 status:string;
 maturity_date:string|null;
};

type LoanTransaction={
 loan_id:string;
 transaction_type:string;
 amount:Amount;
 transaction_date:string;
};

type Investor={
 id:string;
 committed_capital:Amount;
 status:string;
};

type EquityTransaction={
 investor_id:string;
 transaction_type:string;
 amount:Amount;
 transaction_date:string;
};

type Data={
 expenses:Expense[];
 budgets:Budget[];
 units:Unit[];
 profiles:Profile[];
 contracts:Contract[];
 changes:Change[];
 invoices:Invoice[];
 payments:Payment[];
 loans:Loan[];
 loanTransactions:LoanTransaction[];
 investors:Investor[];
 equityTransactions:EquityTransaction[];
};

type Props={
 projectId:string;
 userId:string;
 projectBudget:number;
 projectName?:string;
};

const num=(v:unknown)=>{
 const n=Number(v);
 return Number.isFinite(n)?n:0;
};

const usd=(v:number)=>v.toLocaleString('en-US',{
 style:'currency',
 currency:'USD',
 maximumFractionDigits:0
});

const percent=(v:number)=>v.toFixed(1)+'%';

const sum=<T,>(rows:T[],get:(r:T)=>unknown)=>
 rows.reduce((n,r)=>n+num(get(r)),0);

const today=()=>{
 const d=new Date();
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};

const colors=[
 '#007aff','#34c759','#5856d6',
 '#ff9500','#64d2ff','#af52de'
];

export default function FinancialIntelligence({
 projectId,
 userId,
 projectBudget,
 projectName='Project'
}:Props){

 const [data,setData]=useState<Data|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [updated,setUpdated]=useState('');

 const [saleChange,setSaleChange]=useState(0);
 const [costChange,setCostChange]=useState(0);
 const [extraInterest,setExtraInterest]=useState(0);

 const [cashInput,setCashInput]=useState('');
 const [remainingInput,setRemainingInput]=useState('');

 const refresh=useCallback(async()=>{

 setLoading(true);
 setError('');
 setData(null);

 try{

 async function readAll<T>(table:string):Promise<T[]>{

 const rows:T[]=[];
 let offset=0;

 while(true){

 const result=await supabase
 .from(table)
 .select('*')
 .eq('project_id',projectId)
 .eq('user_id',userId)
 .order('id')
 .range(offset,offset+499);

 if(result.error){
 throw new Error(`${table}: ${result.error.message}`);
 }

 const batch=(result.data||[]) as T[];

 rows.push(...batch);

 if(batch.length<500)break;

 offset+=500;

 }

 return rows;

 }

 async function readProfile():Promise<Profile[]>{

 const result=await supabase
 .from('financial_profiles')
 .select('land_cost,estimated_revenue,contingency')
 .eq('project_id',projectId)
 .eq('user_id',userId)
 .maybeSingle();

 if(result.error){
 throw new Error(
 `financial_profiles: ${result.error.message}`
 );
 }

 return result.data
 ?[result.data as Profile]
 :[];

 }

 const [
 expenses,budgets,units,profiles,
 contracts,changes,invoices,payments,
 loans,loanTransactions,investors,equityTransactions
 ]=await Promise.all([
 readAll<Expense>('project_expenses'),
 readAll<Budget>('financial_budgets'),
 readAll<Unit>('financial_units'),
 readProfile(),
 readAll<Contract>('financial_contracts'),
 readAll<Change>('financial_change_orders'),
 readAll<Invoice>('financial_invoices'),
 readAll<Payment>('financial_payments'),
 readAll<Loan>('financial_loans'),
 readAll<LoanTransaction>('financial_loan_transactions'),
 readAll<Investor>('financial_investors'),
 readAll<EquityTransaction>('financial_equity_transactions')
 ]);

 setData({
 expenses,budgets,units,profiles,
 contracts,changes,invoices,payments,
 loans,loanTransactions,investors,equityTransactions
 });

 setUpdated(new Date().toLocaleTimeString('en-US',{
 hour:'numeric',
 minute:'2-digit'
 }));

 }catch(e){

 setError(
 (e as {message?:string})?.message||
 'Unable to load financial intelligence.'
 );

 }finally{
 setLoading(false);
 }

 },[projectId,userId]);

 useEffect(()=>{
 void refresh();
 },[refresh]);

 const style=`

 .fi{
 color:#092744;
 font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
 min-width:0;
 margin:16px 0;
 }

 .fi *{box-sizing:border-box}
 .fi h2,.fi h3,.fi p{margin-top:0}

 .fi .fi-header{
 display:flex;
 align-items:center;
 justify-content:space-between;
 flex-wrap:wrap;
 gap:14px;
 margin-bottom:20px;
 }

 .fi .fi-header h2{
 font-size:clamp(25px,4vw,35px);
 letter-spacing:-1.3px;
 margin:6px 0;
 }

 .fi .fi-eyebrow{
 color:#007aff;
 font-size:10px;
 font-weight:800;
 letter-spacing:2px;
 }

 .fi .fi-muted{
 color:#718096;
 font-size:12px;
 line-height:1.6;
 }

 .fi .fi-hero{
 background:linear-gradient(125deg,#092744,#164c75);
 border-radius:25px;
 padding:28px;
 color:white;
 margin-bottom:18px;
 box-shadow:0 12px 30px #09274418;
 }

 .fi .fi-hero small{color:#bfd7eb}

 .fi .fi-hero h2{
 font-size:clamp(32px,6vw,54px);
 letter-spacing:-2px;
 margin:12px 0;
 overflow-wrap:anywhere;
 }

 .fi .fi-hero-grid{
 display:grid;
 grid-template-columns:repeat(3,minmax(0,1fr));
 gap:18px;
 margin-top:22px;
 padding-top:20px;
 border-top:1px solid #ffffff30;
 }

 .fi .fi-hero-grid strong{
 display:block;
 font-size:clamp(18px,3vw,26px);
 margin-top:7px;
 overflow-wrap:anywhere;
 }

 .fi .fi-grid{
 display:grid;
 grid-template-columns:repeat(4,minmax(0,1fr));
 gap:13px;
 margin-bottom:18px;
 }

 .fi .fi-two{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:15px;
 }

 .fi .fi-panel,.fi .fi-kpi{
 background:#fff;
 border:1px solid #e2e8f0;
 border-radius:20px;
 padding:20px;
 min-width:0;
 box-shadow:0 4px 18px #09274406;
 }

 .fi .fi-panel{margin-bottom:16px}

 .fi .fi-panel h3{
 font-size:17px;
 letter-spacing:-.4px;
 margin-bottom:15px;
 }

 .fi .fi-kpi small{
 display:block;
 color:#718096;
 font-size:12px;
 }

 .fi .fi-kpi strong{
 display:block;
 font-size:clamp(20px,3vw,29px);
 letter-spacing:-.8px;
 margin:10px 0;
 overflow-wrap:anywhere;
 }

 .fi .fi-kpi span{
 font-size:11px;
 color:#718096;
 }

 .fi .fi-line{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:12px;
 padding:12px 0;
 border-bottom:1px solid #edf2f7;
 font-size:13px;
 }

 .fi .fi-line span{color:#64748b}

 .fi .fi-line b{
 text-align:right;
 overflow-wrap:anywhere;
 }

 .fi .fi-line:last-child{border-bottom:0}

 .fi .fi-bar{
 height:9px;
 border-radius:20px;
 background:#eaf0f6;
 overflow:hidden;
 margin:9px 0 15px;
 }

 .fi .fi-bar div{
 height:100%;
 border-radius:20px;
 transition:width .3s;
 }

 .fi .fi-alert{
 padding:13px;
 background:#fff7e7;
 color:#946200;
 border-radius:12px;
 font-size:13px;
 margin-bottom:9px;
 line-height:1.5;
 }

 .fi .fi-good{
 background:#eaf8ef;
 color:#168044;
 padding:13px;
 border-radius:12px;
 font-size:13px;
 }

 .fi .fi-chart{
 display:flex;
 align-items:flex-end;
 gap:9px;
 height:190px;
 margin-top:20px;
 }

 .fi .fi-chart-col{
 flex:1;
 min-width:0;
 display:flex;
 flex-direction:column;
 align-items:center;
 justify-content:flex-end;
 gap:7px;
 }

 .fi .fi-chart-bar{
 width:65%;
 max-width:42px;
 border-radius:7px 7px 0 0;
 background:linear-gradient(#74b9ff,#007aff);
 }

 .fi .fi-chart-col small{
 font-size:10px;
 color:#718096;
 text-align:center;
 }

 .fi .fi-donut{
 width:160px;
 height:160px;
 border-radius:50%;
 margin:15px auto 25px;
 display:flex;
 align-items:center;
 justify-content:center;
 }

 .fi .fi-donut-center{
 width:112px;
 height:112px;
 background:white;
 border-radius:50%;
 display:flex;
 flex-direction:column;
 align-items:center;
 justify-content:center;
 text-align:center;
 }

 .fi .fi-donut-center b{font-size:16px}

 .fi .fi-dot{
 display:inline-block;
 width:10px;
 height:10px;
 border-radius:50%;
 margin-right:8px;
 }

 .fi .fi-table-wrap{overflow-x:auto}

 .fi table{
 width:100%;
 border-collapse:collapse;
 min-width:620px;
 font-size:13px;
 }

 .fi th,.fi td{
 padding:14px 10px;
 text-align:left;
 border-bottom:1px solid #edf2f7;
 }

 .fi th{
 font-size:11px;
 color:#718096;
 background:#f8fafc;
 }

 .fi .fi-tag{
 background:#eaf3ff;
 color:#007aff;
 border-radius:20px;
 padding:5px 9px;
 font-size:11px;
 text-transform:capitalize;
 }

 .fi input[type=range]{
 width:100%;
 accent-color:#007aff;
 margin:15px 0;
 }

 .fi input[type=number]{
 width:100%;
 padding:12px;
 border:1px solid #dbe5ef;
 border-radius:11px;
 background:#fbfdff;
 color:#092744;
 font-size:16px;
 margin:8px 0 15px;
 }

 .fi button{
 border:0;
 border-radius:11px;
 padding:11px 15px;
 background:#eaf3ff;
 color:#007aff;
 font-size:13px;
 font-weight:700;
 cursor:pointer;
 }

 .fi button:disabled{opacity:.5}

 .fi .fi-result{
 padding:20px;
 border-radius:16px;
 background:#f0f7ff;
 margin-top:15px;
 }

 .fi .fi-result strong{
 display:block;
 font-size:30px;
 margin:10px 0;
 overflow-wrap:anywhere;
 }

 @media(max-width:1000px){
 .fi .fi-grid{
 grid-template-columns:repeat(2,minmax(0,1fr))
 }
 }

 @media(max-width:650px){
 .fi .fi-two{grid-template-columns:1fr}
 .fi .fi-hero{padding:20px}
 .fi .fi-hero-grid{
 grid-template-columns:repeat(2,minmax(0,1fr))
 }
 .fi .fi-panel,.fi .fi-kpi{padding:15px}
 .fi .fi-grid{gap:9px}
 }

 `;

 if(loading)return <div className="fi">
 <style>{style}</style>
 <section className="fi-panel">
 Loading financial intelligence...
 </section>
 </div>;

 if(error||!data)return <div className="fi">
 <style>{style}</style>
 <section className="fi-panel">
 <h3>Financial Intelligence unavailable</h3>
 <p role="alert">
 {error||'No financial data loaded.'}
 </p>
 <button onClick={()=>void refresh()}>
 Try Again
 </button>
 </section>
 </div>;

 const {
 expenses,budgets,units,profiles,
 contracts,changes,invoices,payments,
 loans,loanTransactions,investors,equityTransactions
 }=data;

 const profile=profiles[0];

 const spent=sum(expenses,e=>e.amount);

 const landSpent=sum(
 expenses.filter(e=>e.category==='Land Acquisition'),
 e=>e.amount
 );

 const closingSpent=sum(
 expenses.filter(e=>e.category==='Sales & Closing'),
 e=>e.amount
 );

 const operatingSpent=spent-landSpent-closingSpent;

 const operatingBudgets=budgets.filter(b=>
 !['Land Acquisition','Sales & Closing'].includes(b.category)
 );

 const baseBudget=operatingBudgets.length
 ?sum(operatingBudgets,b=>b.planned_amount)
 :num(projectBudget);

 const operatingForecast=Math.max(
 baseBudget,operatingSpent
 );

 const landForecast=Math.max(
 num(profile?.land_cost),landSpent
 );

 const unitClosing=sum(units,u=>
 u.actual_closing_cost??u.estimated_closing_cost
 );

 const closingForecast=Math.max(
 closingSpent,unitClosing
 );

 const contingency=num(profile?.contingency);

 const revenue=units.length
 ?sum(units,u=>
 u.actual_sale_price??u.estimated_sale_price
 )
 :num(profile?.estimated_revenue);

 const costForecast=
 operatingForecast+
 landForecast+
 closingForecast+
 contingency;

 const profit=revenue-costForecast;

 const configured=revenue>0&&costForecast>0;

 const margin=revenue>0?profit/revenue*100:0;

 const roi=costForecast>0?profit/costForecast*100:0;

 const committed=contracts.filter(c=>
 ['approved','active','completed'].includes(c.status)
 );

 const approvedChanges=sum(
 changes.filter(c=>
 c.status==='approved'&&
 committed.some(x=>x.id===c.contract_id)
 ),c=>c.amount
 );

 const pendingChanges=sum(
 changes.filter(c=>
 c.status==='pending'&&
 contracts.some(x=>
 x.id===c.contract_id&&x.status!=='cancelled'
 )
 ),c=>c.amount
 );

 const committedValue=
 sum(committed,c=>c.original_amount)+approvedChanges;

 const approvedInvoices=invoices.filter(
 i=>i.status==='approved'
 );

 const paidFor=(id:string)=>sum(
 payments.filter(p=>p.invoice_id===id),
 p=>p.amount
 );

 const heldFor=(i:Invoice)=>
 num(i.retainage_amount)-num(i.retainage_released);

 const dueFor=(i:Invoice)=>Math.max(
 0,num(i.amount)-heldFor(i)-paidFor(i.id)
 );

 const invoiced=sum(approvedInvoices,i=>i.amount);

 const paid=sum(payments,p=>p.amount);

 const payable=sum(approvedInvoices,dueFor);

 const retainage=sum(approvedInvoices,heldFor);

 const overdueInvoices=approvedInvoices.filter(i=>
 i.due_date&&i.due_date<today()&&dueFor(i)>0
 );

 const overdue=sum(overdueInvoices,dueFor);

 const loanSum=(id:string,types:string[])=>sum(
 loanTransactions.filter(t=>
 t.loan_id===id&&types.includes(t.transaction_type)
 ),t=>t.amount
 );

 const loanBalance=(id:string)=>
 loanSum(id,['disbursement','capitalized_interest'])-
 loanSum(id,['principal_payment','loan_payoff']);

 const debt=sum(loans,l=>loanBalance(l.id));

 const funded=sum(loans,l=>
 loanSum(l.id,['disbursement'])
 );

 const undrawn=sum(
 loans.filter(l=>['approved','active'].includes(l.status)),
 l=>Math.max(
 0,num(l.approved_amount)-loanSum(l.id,['disbursement'])
 )
 );

 const monthlyInterest=sum(loans,l=>
 Math.max(0,loanBalance(l.id))*num(l.interest_rate)/1200
 );

 const financingCosts=sum(loans,l=>
 loanSum(l.id,['interest_accrual','fee_payment'])
 );

 const unsettledInterest=sum(loans,l=>
 loanSum(l.id,['interest_accrual'])-
 loanSum(l.id,['interest_payment','capitalized_interest'])
 );

 const equitySum=(id:string,types:string[])=>sum(
 equityTransactions.filter(t=>
 t.investor_id===id&&types.includes(t.transaction_type)
 ),t=>t.amount
 );

 const contributed=sum(investors,i=>
 equitySum(i.id,['capital_contribution'])
 );

 const returned=sum(investors,i=>
 equitySum(i.id,['capital_return'])
 );

 const netEquity=contributed-returned;

 const distributions=sum(investors,i=>
 equitySum(i.id,['profit_distribution','preferred_return'])
 );

 const remainingEquity=sum(
 investors.filter(i=>['active','pending'].includes(i.status)),
 i=>Math.max(
 0,num(i.committed_capital)-
 equitySum(i.id,['capital_contribution'])
 )
 );

 const sold=units.filter(
 u=>u.sale_status==='sold'
 );

 const soldRevenue=sum(
 sold,u=>u.actual_sale_price
 );

 const unsoldRevenue=sum(
 units.filter(u=>u.sale_status!=='sold'),
 u=>u.actual_sale_price??u.estimated_sale_price
 );

 const simulatedRevenue=units.length
 ?soldRevenue+unsoldRevenue*(1+saleChange/100)
 :revenue*(1+saleChange/100);

 const simulatedCost=
 costForecast+
 operatingForecast*costChange/100+
 extraInterest;

 const simulatedProfit=simulatedRevenue-simulatedCost;

 const costParts=[
 {name:'Operating Costs',value:operatingForecast},
 {name:'Land Acquisition',value:landForecast},
 {name:'Sales & Closing',value:closingForecast},
 {name:'Contingency',value:contingency}
 ];

 let position=0;

 const segments=costParts
 .filter(x=>x.value>0)
 .map(x=>{

 const index=costParts.indexOf(x);

 const start=position;

 position+=x.value/Math.max(1,costForecast)*100;

 return `${colors[index]} ${start}% ${position}%`;

 });

 const donut=segments.length
 ?`conic-gradient(${segments.join(',')})`
 :'#eaf0f6';

 const monthly=Array.from({length:6},(_,i)=>{

 const d=new Date();

 d.setDate(1);
 d.setMonth(d.getMonth()-5+i);

 const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;

 return {
 label:d.toLocaleDateString('en-US',{month:'short'}),
 amount:sum(
 expenses.filter(e=>e.expense_date?.startsWith(key)),
 e=>e.amount
 )
 };

 });

 const maxMonth=Math.max(
 1,...monthly.map(m=>m.amount)
 );

 const upcoming=Array.from({length:6},(_,i)=>{

 const d=new Date();

 d.setDate(1);
 d.setMonth(d.getMonth()+i);

 const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;

 return {
 label:d.toLocaleDateString('en-US',{month:'short'}),
 receipts:sum(
 units.filter(u=>
 u.sale_status!=='sold'&&
 u.closing_date?.startsWith(key)&&
 u.closing_date>=today()
 ),
 u=>u.actual_sale_price??u.estimated_sale_price
 ),
 obligations:sum(
 approvedInvoices.filter(x=>
 x.due_date?.startsWith(key)&&
 x.due_date>=today()
 ),
 dueFor
 )
 };

 });

 const alerts:string[]=[];

 if(!configured)
 alerts.push('Complete revenue and cost assumptions before relying on profit projections.');

 if(operatingSpent>baseBudget)
 alerts.push('Recorded operating expenses exceed the operating budget.');

 if(committedValue>operatingForecast)
 alerts.push('Committed contracts exceed the current operating cost forecast.');

 if(overdue>0)
 alerts.push(`${overdueInvoices.length} overdue invoice(s): ${usd(overdue)}.`);

 if(pendingChanges>0)
 alerts.push(`Pending change orders: ${usd(pendingChanges)} in potential adjustments.`);

 if(configured&&margin<10)
 alerts.push('Projected profit margin is below the 10% review threshold.');

 if(payments.some(p=>
 !approvedInvoices.some(i=>i.id===p.invoice_id)
 ))
 alerts.push('Some payments are linked to non-approved invoices.');

 if(approvedInvoices.some(i=>
 paidFor(i.id)>num(i.amount)-heldFor(i)+0.009
 ))
 alerts.push('Some invoices have payments above their payable balance.');

 if(approvedInvoices.some(i=>
 !committed.some(c=>c.id===i.contract_id)
 ))
 alerts.push('Some approved invoices are linked to non-committed contracts.');

 if(committed.some(c=>
 sum(
 approvedInvoices.filter(i=>i.contract_id===c.id),
 i=>i.amount
 )>
 num(c.original_amount)+sum(changes.filter(x=>
 x.contract_id===c.id&&x.status==='approved'
 ),x=>x.amount)+0.009
 ))
 alerts.push('Approved invoices exceed revised contract value.');

 const maturityLimit=new Date();

 maturityLimit.setDate(
 maturityLimit.getDate()+30
 );

 const maturityKey=
 `${maturityLimit.getFullYear()}-${String(maturityLimit.getMonth()+1).padStart(2,'0')}-${String(maturityLimit.getDate()).padStart(2,'0')}`;

 loans.filter(l=>
 l.maturity_date&&
 l.maturity_date<=maturityKey&&
 loanBalance(l.id)>0
 ).forEach(l=>
 alerts.push(`Outstanding loan matures or matured on ${l.maturity_date}.`)
 );

 const cashReady=
 cashInput.trim()!==''&&
 remainingInput.trim()!==''&&
 num(remainingInput)>=0;

 const fundingGap=Math.max(
 0,
 num(remainingInput)-
 num(cashInput)-
 undrawn-
 remainingEquity
 );

 const kpi=(
 name:string,
 value:string,
 sub:string,
 color='#092744'
 )=>
 <div className="fi-kpi">
 <small>{name}</small>
 <strong style={{color}}>{value}</strong>
 <span>{sub}</span>
 </div>;

 const line=(
 name:string,
 value:string,
 color='#092744'
 )=>
 <div className="fi-line">
 <span>{name}</span>
 <b style={{color}}>{value}</b>
 </div>;

 const bar=(value:number,color='#007aff')=>
 <div className="fi-bar">
 <div style={{
 width:`${Math.max(0,Math.min(100,value))}%`,
 background:color
 }}/>
 </div>;

 return <div className="fi">

 <style>{style}</style>

 <header className="fi-header">

 <div>
 <span className="fi-eyebrow">
 BUILDPILOT INTELLIGENCE
 </span>

 <h2>Financial Intelligence</h2>

 <span className="fi-muted">
 {projectName} · USD · Updated {updated}
 </span>
 </div>

 <button onClick={()=>void refresh()}>
 ↻ Refresh Intelligence
 </button>

 </header>

 <section className="fi-hero">

 <small>PROJECTED PROFIT · BEFORE INCOME TAXES</small>

 <h2 style={{
 color:!configured?'white':profit>=0?'#86efac':'#fca5a5'
 }}>
 {configured?usd(profit):'Not configured'}
 </h2>

 <small>
 {configured
 ?`${percent(margin)} projected profit margin`
 :'Complete financial assumptions'}
 </small>

 <div className="fi-hero-grid">

 <div>
 <small>Expected Revenue</small>
 <strong>{usd(revenue)}</strong>
 </div>

 <div>
 <small>Estimated Project Cost</small>
 <strong>{usd(costForecast)}</strong>
 </div>

 <div>
 <small>Projected ROI</small>
 <strong>{configured?percent(roi):'—'}</strong>
 </div>

 </div>

 </section>

 <div className="fi-grid">

 {kpi('Recorded Expenses',usd(spent),
 'Expense ledger','#007aff')}

 {kpi('Outstanding Debt',usd(debt),
 'Recorded loan principal','#d97706')}

 {kpi('Net Investor Equity',usd(netEquity),
 'Contributions less capital returned','#059669')}

 {kpi('Break-even Revenue',
 costForecast>0?usd(costForecast):'Not configured',
 'Pre-tax cost forecast','#5856d6')}

 {kpi('Committed Contracts',usd(committedValue),
 'Includes approved changes')}

 {kpi('Payable Balance',usd(payable),
 'Excludes held retainage','#d97706')}

 {kpi('Undrawn Financing',usd(undrawn),
 'Remaining loan commitment','#007aff')}

 {kpi('Overdue Invoices',usd(overdue),
 `${overdueInvoices.length} overdue invoices`,
 overdue>0?'#dc2626':'#059669')}

 </div>

 <div className="fi-two">

 <section className="fi-panel">

 <h3>Project Cost Breakdown</h3>

 <div className="fi-donut" style={{background:donut}}>

 <div className="fi-donut-center">
 <small className="fi-muted">Total Cost</small>
 <b>{usd(costForecast)}</b>
 </div>

 </div>

 {costParts.map((x,i)=>
 <div key={x.name} className="fi-line">

 <span>
 <i className="fi-dot" style={{background:colors[i]}}/>
 {x.name}
 </span>

 <b>{usd(x.value)}</b>

 </div>
 )}

 <p className="fi-muted" style={{marginTop:14}}>
 Budget-based forecast. Contracts, invoices and financing
 costs are not added automatically to avoid duplication.
 </p>

 </section>

 <section className="fi-panel">

 <h3>Capital Sources</h3>

 {line('Loan Disbursements',usd(funded),'#007aff')}

 {line('Investor Contributions',usd(contributed),'#059669')}

 {line('Total Recorded Capital Inflows',usd(funded+contributed))}

 {bar(
 funded+contributed>0
 ?funded/(funded+contributed)*100:0
 )}

 {line('Outstanding Loan Principal',usd(debt))}

 {line('Net Investor Capital',usd(netEquity))}

 {line('Undrawn Loan Commitment',usd(undrawn))}

 {line('Remaining Investor Commitments',usd(remainingEquity))}

 {line('Investor Distributions',usd(distributions))}

 <p className="fi-muted" style={{marginTop:14}}>
 Capital inflows are not sales revenue.
 Undrawn financing and investor commitments are not cash.
 </p>

 </section>

 </div>

 <div className="fi-two">

 <section className="fi-panel">

 <h3>Budget Performance</h3>

 <div style={{fontSize:32,fontWeight:800}}>
 {baseBudget>0
 ?percent(operatingSpent/baseBudget*100)
 :'—'}
 </div>

 {bar(
 baseBudget>0?operatingSpent/baseBudget*100:0,
 operatingSpent>baseBudget?'#dc2626':'#007aff'
 )}

 {line('Operating Budget',usd(baseBudget))}
 {line('Operating Expenses',usd(operatingSpent))}
 {line('Budget Remaining',usd(baseBudget-operatingSpent))}
 {line('Contingency Reserve',usd(contingency))}

 </section>

 <section className="fi-panel">

 <h3>Monthly Expenses</h3>

 <span className="fi-muted">
 Last six months · Expense ledger
 </span>

 <div className="fi-chart">

 {monthly.map((m,i)=>
 <div className="fi-chart-col" key={i}>

 <small>{usd(m.amount)}</small>

 <div className="fi-chart-bar" style={{
 height:`${Math.max(2,m.amount/maxMonth*125)}px`
 }}/>

 <small>{m.label}</small>

 </div>
 )}

 </div>

 </section>

 </div>

 <div className="fi-two">

 <section className="fi-panel">

 <h3>Contracts & Payments</h3>

 {line('Committed Contract Value',usd(committedValue))}
 {line('Approved Change Orders',usd(approvedChanges))}
 {line('Pending Change Orders',usd(pendingChanges),'#d97706')}
 {line('Approved Invoices',usd(invoiced))}
 {line('Recorded Payments',usd(paid),'#059669')}
 {line('Payable Balance',usd(payable))}
 {line('Retainage Held',usd(retainage))}
 {line('Overdue Balance',usd(overdue),'#dc2626')}

 </section>

 <section className="fi-panel">

 <h3>Financing Intelligence</h3>

 {line('Outstanding Principal',usd(debt))}
 {line('Undrawn Commitment',usd(undrawn))}
 {line('Estimated Monthly Interest',usd(monthlyInterest),'#d97706')}
 {line('Unsettled Interest',usd(unsettledInterest))}
 {line('Recorded Financing Costs',usd(financingCosts))}

 <p className="fi-muted" style={{marginTop:14}}>
 Interest and fees must be included in the operating
 budget or expense ledger as appropriate.
 No automatic cost reconciliation.
 </p>

 </section>

 </div>

 <section className="fi-panel">

 <h3>Scheduled Cash Flow · Next 6 Months</h3>

 <p className="fi-muted">
 Scheduled gross unit sales and dated invoice obligations only.
 This is a partial schedule, not a complete cash forecast.
 </p>

 <div className="fi-table-wrap">

 <table>

 <thead>
 <tr>
 <th>Month</th>
 <th>Scheduled Sales</th>
 <th>Invoice Obligations</th>
 <th>Partial Net Flow</th>
 </tr>
 </thead>

 <tbody>

 {upcoming.map((m,i)=>
 <tr key={i}>

 <td>{m.label}</td>

 <td style={{color:'#059669'}}>
 {usd(m.receipts)}
 </td>

 <td>{usd(m.obligations)}</td>

 <td style={{
 color:m.receipts-m.obligations>=0?'#059669':'#dc2626'
 }}>
 {usd(m.receipts-m.obligations)}
 </td>

 </tr>
 )}

 </tbody>

 </table>

 </div>

 <p className="fi-muted" style={{marginTop:14}}>
 Excludes unscheduled costs, debt repayments, future loan
 draws, equity movements and closing deductions.
 Overdue invoices are shown separately.
 </p>

 </section>

 <section className="fi-panel">

 <h3>Unit Profitability</h3>

 {line('Registered Units',String(units.length))}
 {line('Units Sold',String(sold.length))}
 {line('Recorded Gross Sale Value',usd(soldRevenue),'#059669')}

 {!units.length?<p className="fi-muted">
 Add units in Unit Sales to enable profitability analysis.
 </p>:<div className="fi-table-wrap">

 <table>

 <thead>
 <tr>
 <th>Unit</th>
 <th>Status</th>
 <th>Sale Price</th>
 <th>Allocated Cost</th>
 <th>Projected Profit</th>
 <th>Margin</th>
 </tr>
 </thead>

 <tbody>

 {units.map(u=>{

 const price=num(
 u.actual_sale_price??u.estimated_sale_price
 );

 const allocated=
 (costForecast-unitClosing)/units.length+
 num(u.actual_closing_cost??u.estimated_closing_cost);

 const result=price-allocated;

 return <tr key={u.id}>

 <td><b>{u.unit_name}</b></td>

 <td>
 <span className="fi-tag">
 {u.sale_status.replace(/_/g,' ')}
 </span>
 </td>

 <td>{usd(price)}</td>

 <td>{usd(allocated)}</td>

 <td style={{
 color:result>=0?'#059669':'#dc2626'
 }}>
 <b>{usd(result)}</b>
 </td>

 <td>
 {price>0?percent(result/price*100):'—'}
 </td>

 </tr>;

 })}

 </tbody>

 </table>

 </div>}

 <p className="fi-muted" style={{marginTop:14}}>
 Shared project costs and unallocated closing costs
 are divided equally among registered units.
 </p>

 </section>

 <div className="fi-two">

 <section className="fi-panel">

 <h3>Profit Simulator</h3>

 <p className="fi-muted">
 Explore scenarios without changing financial records.
 Completed sales remain fixed.
 </p>

 {line(
 'Unsold Sale Price Variation',
 `${saleChange>0?'+':''}${saleChange}%`
 )}

 <input type="range" min="-30" max="30" step="1"
 aria-label="Sale price variation"
 value={saleChange}
 onChange={e=>setSaleChange(num(e.target.value))}/>

 {line('Operating Cost Overrun',`+${costChange}%`)}

 <input type="range" min="0" max="50" step="1"
 aria-label="Operating cost overrun"
 value={costChange}
 onChange={e=>setCostChange(num(e.target.value))}/>

 {line('Additional Financing Costs',usd(extraInterest))}

 <input type="range" min="0" max="250000" step="2500"
 aria-label="Additional financing costs"
 value={extraInterest}
 onChange={e=>setExtraInterest(num(e.target.value))}/>

 <div className="fi-result">

 <small>SIMULATED PROFIT</small>

 <strong style={{
 color:simulatedProfit>=0?'#059669':'#dc2626'
 }}>
 {configured?usd(simulatedProfit):'Not configured'}
 </strong>

 {line('Simulated Revenue',usd(simulatedRevenue))}
 {line('Simulated Cost',usd(simulatedCost))}
 {line('Profit Impact',configured?usd(simulatedProfit-profit):'—')}

 </div>

 <button
 type="button"
 style={{marginTop:15}}
 onClick={()=>{
 setSaleChange(0);
 setCostChange(0);
 setExtraInterest(0);
 }}
 >
 Reset Simulation
 </button>

 </section>

 <section className="fi-panel">

 <h3>Liquidity & Funding Gap</h3>

 <p className="fi-muted">
 Enter verified cash and remaining funding requirements
 for a preliminary liquidity scenario.
 Inputs are not saved.
 </p>

 <label className="fi-muted">

 Verified Available Cash (USD)

 <input type="number" step="0.01"
 placeholder="Enter reconciled cash"
 value={cashInput}
 onChange={e=>setCashInput(e.target.value)}/>

 </label>

 <label className="fi-muted">

 Remaining Cash Requirements (USD)

 <input type="number" min="0" step="0.01"
 placeholder="Enter remaining cash needs"
 value={remainingInput}
 onChange={e=>setRemainingInput(e.target.value)}/>

 </label>

 {line('Undrawn Loan Commitment',usd(undrawn))}
 {line('Remaining Investor Commitments',usd(remainingEquity))}

 <div className="fi-result">

 <small>ESTIMATED FUNDING GAP</small>

 <strong style={{
 color:!cashReady
 ?'#64748b'
 :fundingGap>0?'#dc2626':'#059669'
 }}>
 {cashReady?usd(fundingGap):'Not configured'}
 </strong>

 <p className="fi-muted">
 Assumes remaining loan and investor commitments
 are fully accessible. Timing and availability
 must be verified.
 </p>

 </div>

 </section>

 </div>

 <section className="fi-panel">

 <h3>Financial Alerts</h3>

 {alerts.length?alerts.map((a,i)=>
 <div className="fi-alert" key={i}>
 ⚠ {a}
 </div>
 ):<div className="fi-good">
 No alerts detected by the current dashboard checks.
 </div>}

 <p className="fi-muted" style={{marginTop:14}}>
 Automatic bank and expense reconciliation is not enabled.
 Review financial records before making funding decisions.
 </p>

 </section>

 </div>;

}
