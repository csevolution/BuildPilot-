
'use client';

import {useCallback,useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {supabase} from '../lib/supabase';

type Investor={
 id:string;
 investor_name:string;
 company_name:string;
 email:string;
 phone:string;
 investor_type:string;
 ownership_percentage:number;
 committed_capital:number;
 preferred_return:number;
 investment_date:string|null;
 status:string;
 notes:string;
};

type Transaction={
 id:string;
 investor_id:string;
 transaction_type:string;
 amount:number;
 transaction_date:string;
 payment_method:string;
 reference_number:string;
 description:string;
 notes:string;
};

type Tab='overview'|'investors'|'transactions'|'returns';

const money=(v:number)=>Number(v||0).toLocaleString('en-US',{
 style:'currency',
 currency:'USD'
});

const num=(v:unknown)=>Number(v)||0;
const round=(v:number)=>Math.round(v*100)/100;

const today=()=>{
 const d=new Date();
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};

const pretty=(v:string)=>v.replace(/_/g,' ').replace(
 /\b\w/g,c=>c.toUpperCase()
);

const colors=[
 '#007aff','#34c759','#af52de','#ff9500',
 '#5856d6','#5ac8fa','#ff2d55','#64748b'
];

const investorTypes=[
 'individual','company','partner','other'
];

const statuses=[
 'pending','active','inactive','exited'
];

const transactionTypes=[
 'capital_contribution',
 'capital_return',
 'profit_distribution',
 'preferred_return'
];

const tabs:{id:Tab;name:string;icon:string}[]=[
 {id:'overview',name:'Overview',icon:'◫'},
 {id:'investors',name:'Investors',icon:'◎'},
 {id:'transactions',name:'Transactions',icon:'＄'},
 {id:'returns',name:'ROI & Returns',icon:'↗'}
];

const emptyInvestor=()=>({
 investor_name:'',
 company_name:'',
 email:'',
 phone:'',
 investor_type:'individual',
 ownership_percentage:'',
 committed_capital:'',
 preferred_return:'',
 investment_date:today(),
 status:'active',
 notes:''
});

const emptyTransaction=()=>({
 investor_id:'',
 transaction_type:'capital_contribution',
 amount:'',
 transaction_date:today(),
 payment_method:'wire_transfer',
 reference_number:'',
 description:'',
 notes:''
});

export default function Investors({
 projectId,
 userId,
 projectName='Project'
}:{
 projectId:string;
 userId:string;
 projectName?:string;
}){

 const [tab,setTab]=useState<Tab>('overview');

 const [investors,setInvestors]=useState<Investor[]>([]);
 const [transactions,setTransactions]=useState<Transaction[]>([]);

 const [investor,setInvestor]=useState(emptyInvestor);
 const [transaction,setTransaction]=useState(emptyTransaction);

 const [investorId,setInvestorId]=useState<string|null>(null);
 const [transactionId,setTransactionId]=useState<string|null>(null);

 const [showInvestor,setShowInvestor]=useState(false);
 const [showTransaction,setShowTransaction]=useState(false);

 const [loading,setLoading]=useState(true);
 const [ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [search,setSearch]=useState('');
 const [filter,setFilter]=useState('all');

 const [deletion,setDeletion]=useState<{
 type:'investor'|'transaction';
 id:string;
 label:string;
 }|null>(null);

 const [deleteText,setDeleteText]=useState('');

 const refresh=useCallback(async()=>{

 setLoading(true);
 setReady(false);
 setError('');

 try{

 async function readAll<T>(table:string):Promise<T[]>{

 const rows:T[]=[];
 let start=0;

 while(true){

 const result=await supabase.from(table)
 .select('*')
 .eq('project_id',projectId)
 .eq('user_id',userId)
 .order('created_at',{ascending:false})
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

 const [i,t]=await Promise.all([
 readAll<Investor>('financial_investors'),
 readAll<Transaction>('financial_equity_transactions')
 ]);

 setInvestors(i);
 setTransactions(t);
 setReady(true);

 return true;

 }catch(e){

 setError(
 (e as {message?:string})?.message||
 'Could not load equity records.'
 );

 return false;

 }finally{
 setLoading(false);
 }

 },[projectId,userId]);

 useEffect(()=>{

 setInvestors([]);
 setTransactions([]);
 setInvestor(emptyInvestor());
 setTransaction(emptyTransaction());
 setInvestorId(null);
 setTransactionId(null);
 setShowInvestor(false);
 setShowTransaction(false);
 setDeletion(null);
 setDeleteText('');
 setNotice('');

 void refresh();

 },[refresh]);

 function totals(id:string,records=transactions){

 const rows=records.filter(t=>t.investor_id===id);

 const sum=(type:string)=>round(
 rows.filter(t=>t.transaction_type===type)
 .reduce((n,t)=>n+num(t.amount),0)
 );

 const contributed=sum('capital_contribution');
 const returned=sum('capital_return');
 const profit=sum('profit_distribution');
 const preferred=sum('preferred_return');

 const distributions=round(profit+preferred);
 const netCapital=round(contributed-returned);

 const cashReceived=round(returned+distributions);

 return {
 contributed,
 returned,
 profit,
 preferred,
 distributions,
 netCapital,
 cashReceived,
 roi:contributed>0
 ?distributions/contributed*100:0,
 multiple:contributed>0
 ?cashReceived/contributed:0
 };

 }

 const totalCommitted=round(investors.reduce(
 (n,i)=>n+num(i.committed_capital),0
 ));

 const totalContributed=round(investors.reduce(
 (n,i)=>n+totals(i.id).contributed,0
 ));

 const totalReturned=round(investors.reduce(
 (n,i)=>n+totals(i.id).returned,0
 ));

 const totalProfit=round(investors.reduce(
 (n,i)=>n+totals(i.id).profit,0
 ));

 const totalPreferred=round(investors.reduce(
 (n,i)=>n+totals(i.id).preferred,0
 ));

 const totalDistributed=round(totalProfit+totalPreferred);

 const netEquity=round(totalContributed-totalReturned);

 const remainingCapital=round(investors.reduce(
 (n,i)=>n+(
 ['active','pending'].includes(i.status)
 ?Math.max(0,num(i.committed_capital)-totals(i.id).contributed)
 :0
 ),0
 ));

 const activeInvestors=investors.filter(
 i=>i.status==='active'
 ).length;

 const ownershipInvestors=investors.filter(
 i=>i.status!=='exited'&&num(i.ownership_percentage)>0
 );

 const totalOwnership=ownershipInvestors.reduce(
 (n,i)=>n+num(i.ownership_percentage),0
 );

 const fundingProgress=totalCommitted>0
 ?totalContributed/totalCommitted*100:0;

 const realizedROI=totalContributed>0
 ?totalDistributed/totalContributed*100:0;

 const cashMultiple=totalContributed>0
 ?(totalReturned+totalDistributed)/totalContributed:0;

 let chartPosition=0;

 const ownershipSegments=ownershipInvestors.map((i,index)=>{

 const start=chartPosition;

 chartPosition+=num(i.ownership_percentage);

 return `${colors[index%colors.length]} ${start}% ${chartPosition}%`;

 });

 if(chartPosition<100){
 ownershipSegments.push(`#e8eef5 ${chartPosition}% 100%`);
 }

 const ownershipBackground=ownershipSegments.length
 ?`conic-gradient(${ownershipSegments.join(',')})`
 :'#e8eef5';

 async function perform(
 action:()=>PromiseLike<{
 error:unknown;
 data?:unknown;
 }>,
 message:string,
 reset?:()=>void,
 verify=false
 ){

 if(busy||!ready)return;

 setBusy(true);
 setError('');
 setNotice('');

 try{

 const result=await action();

 if(result.error)throw result.error;

 if(verify&&(
 !Array.isArray(result.data)||result.data.length!==1
 )){
 throw new Error(
 'No record was changed. Check permissions and refresh.'
 );
 }

 reset?.();

 const refreshed=await refresh();

 if(refreshed){
 setNotice(message);
 }else{
 setError(
 'Record saved, but refresh failed. Refresh before continuing.'
 );
 }

 }catch(e){

 setError(
 (e as {message?:string})?.message||
 'Could not save equity record.'
 );

 }finally{
 setBusy(false);
 }

 }

 function newInvestor(){

 setInvestor(emptyInvestor());
 setInvestorId(null);
 setShowInvestor(true);
 setSearch('');
 setFilter('all');
 setTab('investors');

 }

 function newTransaction(
 type='capital_contribution',
 id=''
 ){

 setTransaction({
 ...emptyTransaction(),
 transaction_type:type,
 investor_id:id
 });

 setTransactionId(null);
 setShowTransaction(true);
 setSearch('');
 setFilter('all');
 setTab('transactions');

 }

 async function saveInvestor(ev:FormEvent){

 ev.preventDefault();

 if(!investor.investor_name.trim()){
 setError('Enter the investor name.');
 return;
 }

 const ownership=num(investor.ownership_percentage);
 const commitment=round(num(investor.committed_capital));

 if(ownership<0||ownership>100){
 setError('Ownership must be between 0% and 100%.');
 return;
 }

 if(commitment<0||num(investor.preferred_return)<0){
 setError('Capital and preferred return cannot be negative.');
 return;
 }

 const otherOwnership=investors.filter(
 i=>i.id!==investorId&&i.status!=='exited'
 ).reduce(
 (n,i)=>n+num(i.ownership_percentage),0
 );

 if(investor.status!=='exited'&&
 otherOwnership+ownership>100.00001){
 setError('Total ownership cannot exceed 100%.');
 return;
 }

 if(investorId){

 const t=totals(investorId);

 if(commitment<t.contributed){
 setError(
 'Committed capital cannot be below recorded contributions.'
 );
 return;
 }

 if(investor.status==='exited'&&t.netCapital>0.009){
 setError(
 'Return outstanding capital before marking this investor as Exited.'
 );
 return;
 }

 }

 const payload={
 project_id:projectId,
 user_id:userId,
 investor_name:investor.investor_name.trim(),
 company_name:investor.company_name.trim(),
 email:investor.email.trim(),
 phone:investor.phone.trim(),
 investor_type:investor.investor_type,
 ownership_percentage:ownership,
 committed_capital:commitment,
 preferred_return:num(investor.preferred_return),
 investment_date:investor.investment_date||null,
 status:investor.status,
 notes:investor.notes,
 updated_at:new Date().toISOString()
 };

 await perform(
 ()=>investorId
 ?supabase.from('financial_investors')
 .update(payload)
 .eq('id',investorId)
 .eq('project_id',projectId)
 .eq('user_id',userId)
 .select('id')
 :supabase.from('financial_investors')
 .insert(payload)
 .select('id'),
 investorId?'Investor updated.':'Investor registered.',
 ()=>{
 setInvestor(emptyInvestor());
 setInvestorId(null);
 setShowInvestor(false);
 },
 true
 );

 }

 function validateRecords(records:Transaction[]){

 for(const i of investors){

 const t=totals(i.id,records);

 if(t.netCapital<-0.009){
 return `${i.investor_name}: capital returns exceed contributions.`;
 }

 if(t.contributed>num(i.committed_capital)+0.009){
 return `${i.investor_name}: contributions exceed committed capital.`;
 }

 if(i.status==='exited'&&t.netCapital>0.009){
 return `${i.investor_name}: reopen the exited investor before changing outstanding capital.`;
 }

 const dates=Array.from(new Set(
 records.filter(r=>r.investor_id===i.id)
 .map(r=>r.transaction_date)
 )).sort();

 for(const date of dates){

 const historical=totals(
 i.id,
 records.filter(r=>r.transaction_date<=date)
 );

 if(historical.netCapital<-0.009){
 return `${i.investor_name}: capital returns exceed contributions on ${date}.`;
 }

 }

 }

 return '';

 }

 async function saveTransaction(ev:FormEvent){

 ev.preventDefault();

 const selected=investors.find(
 i=>i.id===transaction.investor_id
 );

 if(!selected){
 setError('Select an investor.');
 return;
 }

 if(!['active','pending'].includes(selected.status)){
 setError('Select an active or pending investor.');
 return;
 }

 const amount=round(num(transaction.amount));

 if(amount<=0){
 setError('Enter an amount greater than zero.');
 return;
 }

 if(!transaction.transaction_date||
 transaction.transaction_date>today()){
 setError('Enter a valid transaction date, not in the future.');
 return;
 }

 const payload={
 project_id:projectId,
 user_id:userId,
 investor_id:transaction.investor_id,
 transaction_type:transaction.transaction_type,
 amount,
 transaction_date:transaction.transaction_date,
 payment_method:transaction.payment_method,
 reference_number:transaction.reference_number,
 description:transaction.description,
 notes:transaction.notes,
 updated_at:new Date().toISOString()
 };

 const next=[
 ...transactions.filter(t=>t.id!==transactionId),
 {...payload,id:transactionId||'new'}
 ];

 const validation=validateRecords(next);

 if(validation){
 setError(validation);
 return;
 }

 await perform(
 ()=>transactionId
 ?supabase.from('financial_equity_transactions')
 .update(payload)
 .eq('id',transactionId)
 .eq('project_id',projectId)
 .eq('user_id',userId)
 .select('id')
 :supabase.from('financial_equity_transactions')
 .insert(payload)
 .select('id'),
 transactionId?'Transaction updated.':'Transaction recorded.',
 ()=>{
 setTransaction(emptyTransaction());
 setTransactionId(null);
 setShowTransaction(false);
 },
 true
 );

 }

 function editInvestor(i:Investor){

 setInvestorId(i.id);

 setInvestor({
 investor_name:i.investor_name,
 company_name:i.company_name||'',
 email:i.email||'',
 phone:i.phone||'',
 investor_type:i.investor_type,
 ownership_percentage:String(i.ownership_percentage),
 committed_capital:String(i.committed_capital),
 preferred_return:String(i.preferred_return),
 investment_date:i.investment_date||'',
 status:i.status,
 notes:i.notes||''
 });

 setShowInvestor(true);
 setTab('investors');

 }

 function editTransaction(t:Transaction){

 setTransactionId(t.id);

 setTransaction({
 investor_id:t.investor_id,
 transaction_type:t.transaction_type,
 amount:String(t.amount),
 transaction_date:t.transaction_date,
 payment_method:t.payment_method||'other',
 reference_number:t.reference_number||'',
 description:t.description||'',
 notes:t.notes||''
 });

 setShowTransaction(true);
 setTab('transactions');

 }

 function requestInvestorDelete(i:Investor){

 if(transactions.some(t=>t.investor_id===i.id)){
 setError(
 'This investor has linked transactions. Preserve financial history or remove incorrect test transactions first.'
 );
 return;
 }

 setDeleteText('');

 setDeletion({
 type:'investor',
 id:i.id,
 label:i.investor_name
 });

 }

 function requestTransactionDelete(t:Transaction){

 setDeleteText('');

 setDeletion({
 type:'transaction',
 id:t.id,
 label:`${pretty(t.transaction_type)} — ${money(t.amount)}`
 });

 }

 async function confirmDelete(){

 if(!deletion||deleteText!=='DELETE'||busy||!ready)return;

 if(deletion.type==='transaction'){

 const validation=validateRecords(
 transactions.filter(t=>t.id!==deletion.id)
 );

 if(validation){
 setError(validation);
 return;
 }

 }else if(transactions.some(
 t=>t.investor_id===deletion.id
 )){
 setError('This investor has linked transactions.');
 return;
 }

 const table=deletion.type==='investor'
 ?'financial_investors'
 :'financial_equity_transactions';

 await perform(
 ()=>supabase.from(table)
 .delete()
 .eq('id',deletion.id)
 .eq('project_id',projectId)
 .eq('user_id',userId)
 .select('id'),
 deletion.type==='investor'
 ?'Investor deleted.'
 :'Transaction deleted.',
 ()=>{
 setDeletion(null);
 setDeleteText('');
 },
 true
 );

 }

 function exportCSV(kind:'investors'|'transactions'){

 const escape=(v:unknown)=>{

 let s=String(v??'');

 if(/^[=+\-@\t\r]/.test(s))s="'"+s;

 return '"'+s.replace(/"/g,'""')+'"';

 };

 const rows=kind==='investors'
 ?[
 [
 'Investor','Company','Status','Ownership %',
 'Committed Capital USD','Contributed USD',
 'Capital Returned USD','Net Capital USD',
 'Profit Distributions USD','Preferred Returns USD',
 'Realized Distribution Yield %'
 ],
 ...investors.map(i=>{

 const t=totals(i.id);

 return [
 i.investor_name,
 i.company_name,
 i.status,
 i.ownership_percentage,
 i.committed_capital,
 t.contributed,
 t.returned,
 t.netCapital,
 t.profit,
 t.preferred,
 t.roi.toFixed(2)
 ];

 })
 ]
 :[
 [
 'Date','Investor','Type','Amount USD',
 'Payment Method','Reference','Description'
 ],
 ...transactions.map(t=>[
 t.transaction_date,
 investors.find(i=>i.id===t.investor_id)?.investor_name||'',
 pretty(t.transaction_type),
 t.amount,
 t.payment_method,
 t.reference_number,
 t.description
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
 a.download=`${projectName.replace(/[^a-zA-Z0-9-]/g,'_')}-${kind}.csv`;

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
 <div className="eq-kpi">
 <small>{label}</small>
 <strong style={{color}}>{value}</strong>
 <span>{sub}</span>
 </div>;

 const line=(
 label:string,
 value:string,
 color='#092744'
 )=>
 <div className="eq-line">
 <span>{label}</span>
 <b style={{color}}>{value}</b>
 </div>;

 const field=(
 label:string,
 value:string,
 onChange:(v:string)=>void,
 type='text',
 required=false
 )=>
 <label className="eq-field">
 <span>{label}</span>
 <input
 type={type}
 value={value}
 required={required}
 min={type==='number'?'0':undefined}
 step={type==='number'?'0.0001':undefined}
 onChange={e=>onChange(e.target.value)}
 />
 </label>;

 const select=(
 label:string,
 value:string,
 options:string[],
 onChange:(v:string)=>void
 )=>
 <label className="eq-field">
 <span>{label}</span>
 <select value={value}
 onChange={e=>onChange(e.target.value)}>
 {options.map(x=>
 <option key={x} value={x}>{pretty(x)}</option>
 )}
 </select>
 </label>;

 const notes=(value:string,onChange:(v:string)=>void)=>
 <label className="eq-field eq-full">
 <span>Notes</span>
 <textarea value={value}
 onChange={e=>onChange(e.target.value)}/>
 </label>;

 return <div className="eq">

 <style>{`

 .eq{
 color:#092744;
 min-width:0;
 font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
 }

 .eq *{box-sizing:border-box}

 .eq h2,.eq h3,.eq p{margin-top:0}

 .eq .eq-header{
 display:flex;
 justify-content:space-between;
 align-items:center;
 flex-wrap:wrap;
 gap:12px;
 margin:20px 0;
 }

 .eq .eq-header h2{
 font-size:clamp(24px,4vw,32px);
 letter-spacing:-1px;
 margin:6px 0;
 }

 .eq .eq-eyebrow{
 color:#007aff;
 font-size:10px;
 font-weight:800;
 letter-spacing:1.8px;
 }

 .eq .eq-muted{
 color:#718096;
 font-size:12px;
 }

 .eq .eq-tabs{
 display:flex;
 gap:7px;
 overflow-x:auto;
 background:#edf2f7;
 border-radius:14px;
 padding:5px;
 margin-bottom:20px;
 }

 .eq button{
 border:0;
 border-radius:11px;
 padding:12px 16px;
 background:#007aff;
 color:white;
 font-size:13px;
 font-weight:700;
 cursor:pointer;
 }

 .eq button:disabled{
 opacity:.45;
 cursor:not-allowed;
 }

 .eq .eq-tabs button{
 flex:1;
 white-space:nowrap;
 background:transparent;
 color:#64748b;
 }

 .eq .eq-tabs button.active{
 background:white;
 color:#007aff;
 box-shadow:0 3px 10px #09274412;
 }

 .eq .eq-secondary{
 background:#eaf3ff;
 color:#007aff;
 }

 .eq .eq-danger{
 background:#fff0f0;
 color:#c62828;
 }

 .eq .eq-hero{
 background:linear-gradient(135deg,#092744,#164c75);
 color:white;
 padding:25px;
 border-radius:24px;
 margin-bottom:16px;
 box-shadow:0 10px 28px #09274418;
 }

 .eq .eq-hero small{
 display:block;
 color:#b9d3e9;
 font-size:12px;
 }

 .eq .eq-hero h2{
 font-size:clamp(30px,6vw,48px);
 margin:10px 0;
 letter-spacing:-1.4px;
 overflow-wrap:anywhere;
 }

 .eq .eq-hero-grid{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:20px;
 border-top:1px solid #ffffff26;
 margin-top:20px;
 padding-top:18px;
 }

 .eq .eq-hero-grid strong{
 display:block;
 margin-top:8px;
 font-size:clamp(17px,3vw,24px);
 overflow-wrap:anywhere;
 }

 .eq .eq-grid{
 display:grid;
 grid-template-columns:repeat(4,minmax(0,1fr));
 gap:12px;
 margin-bottom:16px;
 }

 .eq .eq-kpi,.eq .eq-panel{
 border:1px solid #e2e8f0;
 background:white;
 border-radius:18px;
 padding:18px;
 min-width:0;
 box-shadow:0 4px 16px #09274405;
 }

 .eq .eq-kpi small{
 display:block;
 color:#718096;
 font-size:12px;
 }

 .eq .eq-kpi strong{
 display:block;
 font-size:clamp(18px,3vw,26px);
 letter-spacing:-.6px;
 margin:10px 0;
 overflow-wrap:anywhere;
 }

 .eq .eq-kpi span{
 color:#718096;
 font-size:11px;
 }

 .eq .eq-panel{
 margin-bottom:16px;
 }

 .eq .eq-panel h3{
 font-size:18px;
 letter-spacing:-.4px;
 margin-bottom:15px;
 }

 .eq .eq-two{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:14px;
 }

 .eq .eq-form{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:14px;
 align-items:end;
 }

 .eq .eq-field{
 display:block;
 min-width:0;
 }

 .eq .eq-field span{
 display:block;
 color:#64748b;
 font-size:12px;
 font-weight:700;
 margin-bottom:7px;
 }

 .eq input,.eq select,.eq textarea{
 width:100%;
 min-width:0;
 max-width:100%;
 border:1px solid #dbe5ef;
 border-radius:11px;
 padding:12px;
 background:#fbfdff;
 color:#092744;
 font-size:16px;
 }

 .eq input[type=date]{
 display:block;
 appearance:none;
 min-height:46px;
 }

 .eq textarea{
 min-height:85px;
 resize:vertical;
 }

 .eq .eq-full{
 grid-column:1/-1;
 }

 .eq .eq-actions{
 display:flex;
 flex-wrap:wrap;
 align-items:center;
 gap:8px;
 }

 .eq .eq-heading{
 display:flex;
 align-items:center;
 justify-content:space-between;
 flex-wrap:wrap;
 gap:12px;
 margin-bottom:15px;
 }

 .eq .eq-heading h3{
 margin:0;
 }

 .eq .eq-line{
 display:flex;
 justify-content:space-between;
 align-items:center;
 gap:12px;
 padding:12px 0;
 border-bottom:1px solid #edf2f7;
 font-size:13px;
 }

 .eq .eq-line span{
 color:#64748b;
 }

 .eq .eq-line b{
 text-align:right;
 overflow-wrap:anywhere;
 }

 .eq .eq-progress{
 height:10px;
 border-radius:20px;
 background:#e8eef5;
 overflow:hidden;
 margin:12px 0;
 }

 .eq .eq-progress div{
 height:100%;
 border-radius:20px;
 background:#34c759;
 }

 .eq .eq-tag{
 display:inline-block;
 background:#eaf3ff;
 color:#007aff;
 padding:6px 10px;
 border-radius:20px;
 font-size:11px;
 font-weight:700;
 }

 .eq .eq-alert{
 padding:14px;
 border-radius:12px;
 background:#fff7e7;
 color:#946200;
 font-size:13px;
 margin-bottom:15px;
 line-height:1.6;
 }

 .eq .eq-toast{
 position:fixed;
 bottom:24px;
 left:50%;
 transform:translateX(-50%);
 width:min(90vw,540px);
 padding:16px;
 border-radius:15px;
 z-index:99999;
 box-shadow:0 8px 30px #09274430;
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:10px;
 font-size:14px;
 }

 .eq .eq-error{
 background:#fff0f0;
 color:#b42318;
 border:1px solid #ffcaca;
 }

 .eq .eq-notice{
 background:#eaf8ef;
 color:#168044;
 border:1px solid #b6e7c6;
 }

 .eq .eq-record{
 display:flex;
 align-items:center;
 justify-content:space-between;
 flex-wrap:wrap;
 gap:12px;
 padding:15px 0;
 border-bottom:1px solid #edf2f7;
 }

 .eq .eq-info{
 flex:1;
 min-width:120px;
 overflow-wrap:anywhere;
 }

 .eq .eq-info small{
 display:block;
 color:#718096;
 font-size:12px;
 margin-top:5px;
 }

 .eq .eq-ownership{
 display:flex;
 align-items:center;
 flex-wrap:wrap;
 gap:20px;
 margin:20px 0;
 }

 .eq .eq-donut{
 width:148px;
 height:148px;
 flex-shrink:0;
 border-radius:50%;
 display:grid;
 place-items:center;
 }

 .eq .eq-donut-center{
 width:110px;
 height:110px;
 border-radius:50%;
 background:white;
 display:flex;
 flex-direction:column;
 justify-content:center;
 align-items:center;
 }

 .eq .eq-donut-center strong{
 font-size:25px;
 letter-spacing:-1px;
 }

 .eq .eq-legend{
 flex:1;
 min-width:130px;
 }

 .eq .eq-legend-row{
 display:flex;
 align-items:center;
 gap:8px;
 padding:8px 0;
 font-size:13px;
 }

 .eq .eq-legend-row b{
 margin-left:auto;
 }

 .eq .eq-dot{
 width:10px;
 height:10px;
 border-radius:50%;
 flex-shrink:0;
 }

 .eq .eq-modal-backdrop{
 position:fixed;
 inset:0;
 background:#09274480;
 backdrop-filter:blur(5px);
 display:flex;
 justify-content:center;
 align-items:center;
 padding:20px;
 z-index:99998;
 }

 .eq .eq-modal{
 background:white;
 border-radius:22px;
 padding:24px;
 width:100%;
 max-width:440px;
 max-height:90vh;
 overflow:auto;
 box-shadow:0 20px 60px #0003;
 }

 @media(max-width:900px){
 .eq .eq-grid{
 grid-template-columns:repeat(2,minmax(0,1fr));
 }
 }

 @media(max-width:650px){
 .eq .eq-two{
 grid-template-columns:1fr;
 }
 .eq .eq-tabs button{
 flex:none;
 }
 .eq .eq-panel,.eq .eq-kpi{
 padding:15px;
 }
 .eq .eq-hero{
 padding:20px;
 }
 .eq .eq-record .eq-actions{
 width:100%;
 }
 .eq .eq-toast{
 bottom:90px;
 }
 }

 @media(max-width:420px){
 .eq .eq-form{
 grid-template-columns:1fr;
 }
 }

 `}</style>

 <header className="eq-header">

 <div>
 <span className="eq-eyebrow">BUILDPILOT FINANCE</span>
 <h2>Investors & Equity</h2>
 <span className="eq-muted">{projectName} · USD</span>
 </div>

 <button type="button"
 className="eq-secondary"
 disabled={loading||busy}
 onClick={()=>void refresh()}>
 ↻ Refresh
 </button>

 </header>

 <nav className="eq-tabs">

 {tabs.map(t=>
 <button type="button"
 key={t.id}
 className={tab===t.id?'active':''}
 onClick={()=>{
 setTab(t.id);
 setSearch('');
 setFilter('all');
 }}>
 {t.icon} {t.name}
 </button>
 )}

 </nav>

 {(error||notice)&&
 <div
 role={error?'alert':'status'}
 className={`eq-toast ${error?'eq-error':'eq-notice'}`}>
 <span>{error||notice}</span>
 <button type="button"
 className="eq-secondary"
 onClick={()=>{
 setError('');
 setNotice('');
 }}>
 Close
 </button>
 </div>}

 {deletion&&
 <div className="eq-modal-backdrop">

 <div className="eq-modal"
 role="dialog"
 aria-modal="true"
 aria-label="Confirm deletion">

 <h3>Confirm Deletion</h3>

 <p><b>{deletion.label}</b></p>

 <p className="eq-muted">
 Only delete incorrect or test records.
 This action cannot be undone.
 </p>

 <label className="eq-field">

 <span>Type DELETE to confirm</span>

 <input value={deleteText}
 autoComplete="off"
 onChange={e=>setDeleteText(e.target.value)}/>

 </label>

 <div className="eq-actions" style={{marginTop:18}}>

 <button type="button"
 className="eq-secondary"
 disabled={busy}
 onClick={()=>{
 setDeletion(null);
 setDeleteText('');
 }}>
 Cancel
 </button>

 <button type="button"
 className="eq-danger"
 disabled={busy||deleteText!=='DELETE'}
 onClick={()=>void confirmDelete()}>
 {busy?'Deleting...':'Delete Permanently'}
 </button>

 </div>

 </div>

 </div>}

 {loading?<section className="eq-panel">
 Loading equity records...
 </section>:!ready?<section className="eq-panel">
 Could not load equity records. Please refresh.
 </section>:<>

 {tab==='overview'&&<>

 <div className="eq-hero">

 <small>TOTAL EQUITY INVESTED</small>

 <h2 style={{color:'#93c5fd'}}>
 {money(totalContributed)}
 </h2>

 <small>Recorded investor capital contributions</small>

 <div className="eq-hero-grid">

 <div>
 <small>Committed Capital</small>
 <strong>{money(totalCommitted)}</strong>
 </div>

 <div>
 <small>Remaining Capital</small>
 <strong style={{color:'#86efac'}}>
 {money(remainingCapital)}
 </strong>
 </div>

 <div>
 <small>Net Invested Capital</small>
 <strong>{money(netEquity)}</strong>
 </div>

 <div>
 <small>Capital Returned</small>
 <strong>{money(totalReturned)}</strong>
 </div>

 </div>

 </div>

 <div className="eq-grid">

 {kpi('Active Investors',String(activeInvestors),
 'Currently active','#007aff')}

 {kpi('Profit Distributed',money(totalProfit),
 'Recorded profit distributions','#059669')}

 {kpi('Preferred Returns',money(totalPreferred),
 'Recorded preferred distributions','#7c3aed')}

 {kpi('Distribution Yield',realizedROI.toFixed(2)+'%',
 'Distributions / contributions','#d97706')}

 </div>

 <section className="eq-panel">

 <h3>Quick Actions</h3>

 <div className="eq-actions">

 <button type="button" onClick={newInvestor}>
 + New Investor
 </button>

 <button type="button" className="eq-secondary"
 onClick={()=>newTransaction('capital_contribution')}>
 Record Contribution
 </button>

 <button type="button" className="eq-secondary"
 onClick={()=>newTransaction('capital_return')}>
 Return Capital
 </button>

 <button type="button" className="eq-secondary"
 onClick={()=>newTransaction('profit_distribution')}>
 Distribute Profit
 </button>

 <button type="button" className="eq-secondary"
 onClick={()=>exportCSV('investors')}>
 Export Report
 </button>

 </div>

 </section>

 <div className="eq-two">

 <section className="eq-panel">

 <h3>Ownership Structure</h3>

 <div className="eq-ownership">

 <div className="eq-donut"
 style={{background:ownershipBackground}}>

 <div className="eq-donut-center">

 <strong>{totalOwnership.toFixed(1)}%</strong>
 <span className="eq-muted">Allocated</span>

 </div>

 </div>

 <div className="eq-legend">

 {ownershipInvestors.map((i,index)=>
 <div className="eq-legend-row" key={i.id}>

 <span className="eq-dot"
 style={{background:colors[index%colors.length]}}/>

 <span>{i.investor_name}</span>

 <b>{num(i.ownership_percentage).toFixed(2)}%</b>

 </div>
 )}

 {totalOwnership<100&&
 <div className="eq-legend-row">

 <span className="eq-dot"
 style={{background:'#e8eef5'}}/>

 <span>Unallocated</span>

 <b>{(100-totalOwnership).toFixed(2)}%</b>

 </div>}

 </div>

 </div>

 </section>

 <section className="eq-panel">

 <h3>Capital Funding Progress</h3>

 <h2>{fundingProgress.toFixed(1)}%</h2>

 <div className="eq-progress">
 <div style={{
 width:`${Math.min(100,Math.max(0,fundingProgress))}%`
 }}/>
 </div>

 {line('Committed Capital',money(totalCommitted))}
 {line('Capital Contributions',money(totalContributed))}
 {line('Remaining Active Commitments',money(remainingCapital),'#059669')}
 {line('Capital Returned',money(totalReturned))}
 {line('Net Invested Capital',money(netEquity))}

 </section>

 </div>

 <section className="eq-panel">

 <h3>Investor Portfolio</h3>

 {!investors.length&&
 <p className="eq-muted">No investors registered.</p>}

 {investors.map(i=>{

 const t=totals(i.id);

 return <div className="eq-record" key={i.id}>

 <div className="eq-info">

 <b>{i.investor_name}</b>

 <small>
 {num(i.ownership_percentage).toFixed(2)}% ownership
 {' · '}{pretty(i.status)}
 </small>

 </div>

 <b>{money(t.netCapital)}</b>

 <button type="button" className="eq-secondary"
 onClick={()=>editInvestor(i)}>
 Details
 </button>

 </div>;

 })}

 </section>

 <div className="eq-alert">
 Equity contributions are not project revenue.
 Capital returns and profit distributions are not
 construction expenses. Financing and equity are
 tracked separately. Automatic reconciliation
 is not enabled.
 </div>

 </>}

 {tab==='investors'&&<>

 <div className="eq-grid">

 {kpi('Total Investors',String(investors.length),
 'All registered investors')}

 {kpi('Active Investors',String(activeInvestors),
 'Currently active','#007aff')}

 {kpi('Committed Capital',money(totalCommitted),
 'Recorded commitments','#7c3aed')}

 {kpi('Ownership Allocated',totalOwnership.toFixed(2)+'%',
 'Non-exited investors','#059669')}

 </div>

 <section className="eq-panel">

 <div className="eq-heading">

 <h3>Investor Registry</h3>

 <button type="button" onClick={newInvestor}>
 + New Investor
 </button>

 </div>

 <div className="eq-form">

 <input placeholder="Search investors..."
 value={search}
 onChange={e=>setSearch(e.target.value)}/>

 <select value={filter}
 onChange={e=>setFilter(e.target.value)}>

 <option value="all">All Statuses</option>

 {statuses.map(s=>
 <option key={s} value={s}>{pretty(s)}</option>
 )}

 </select>

 </div>

 </section>

 {showInvestor&&
 <section className="eq-panel">

 <h3>{investorId?'Edit Investor':'New Investor'}</h3>

 <form className="eq-form" onSubmit={saveInvestor}>

 {field('Investor Name',investor.investor_name,
 v=>setInvestor({...investor,investor_name:v}),'text',true)}

 {field('Company Name',investor.company_name,
 v=>setInvestor({...investor,company_name:v}))}

 {field('Email',investor.email,
 v=>setInvestor({...investor,email:v}),'email')}

 {field('Phone',investor.phone,
 v=>setInvestor({...investor,phone:v}),'tel')}

 {select('Investor Type',investor.investor_type,
 investorTypes,v=>setInvestor({...investor,investor_type:v}))}

 {field('Ownership (%)',investor.ownership_percentage,
 v=>setInvestor({...investor,ownership_percentage:v}),'number',true)}

 {field('Committed Capital (USD)',investor.committed_capital,
 v=>setInvestor({...investor,committed_capital:v}),'number',true)}

 {field('Preferred Return (%)',investor.preferred_return,
 v=>setInvestor({...investor,preferred_return:v}),'number')}

 {field('Investment Date',investor.investment_date,
 v=>setInvestor({...investor,investment_date:v}),'date')}

 {select('Status',investor.status,statuses,
 v=>setInvestor({...investor,status:v}))}

 {notes(investor.notes,
 v=>setInvestor({...investor,notes:v}))}

 <div className="eq-alert eq-full">
 Ownership and capital commitments are independent.
 Preferred return is a reference rate only.
 No automatic interest, profit or waterfall
 calculation is performed.
 </div>

 <div className="eq-actions eq-full">

 <button type="submit" disabled={busy||!ready}>
 {investorId?'Update Investor':'Save Investor'}
 </button>

 <button type="button" className="eq-secondary"
 onClick={()=>setShowInvestor(false)}>
 Cancel
 </button>

 </div>

 </form>

 </section>}

 <div className="eq-two">

 {investors.filter(i=>
 (filter==='all'||i.status===filter)&&
 `${i.investor_name} ${i.company_name} ${i.email}`
 .toLowerCase().includes(search.toLowerCase())
 ).map(i=>{

 const t=totals(i.id);

 return <section className="eq-panel" key={i.id}>

 <div className="eq-heading">

 <span className="eq-muted">
 {pretty(i.investor_type)}
 </span>

 <span className="eq-tag">{pretty(i.status)}</span>

 </div>

 <h3>{i.investor_name}</h3>

 {i.company_name&&
 <p className="eq-muted">{i.company_name}</p>}

 <small className="eq-muted">Net Invested Capital</small>

 <h2 style={{color:'#007aff',margin:'10px 0'}}>
 {money(t.netCapital)}
 </h2>

 {line('Ownership',num(i.ownership_percentage).toFixed(2)+'%')}
 {line('Committed Capital',money(i.committed_capital))}
 {line('Capital Contributed',money(t.contributed),'#059669')}
 {line('Unfunded Commitment',money(
 Math.max(0,num(i.committed_capital)-t.contributed)
 ))}
 {line('Capital Returned',money(t.returned))}
 {line('Profit Distributions',money(t.profit))}
 {line('Preferred Distributions',money(t.preferred))}
 {line('Preferred Return Rate',num(i.preferred_return).toFixed(2)+'%')}
 {line('Distribution Yield',t.roi.toFixed(2)+'%','#059669')}
 {line('Investment Date',i.investment_date||'Not entered')}

 {i.email&&line('Email',i.email)}
 {i.phone&&line('Phone',i.phone)}

 {i.notes&&<p className="eq-muted"
 style={{marginTop:12}}>
 {i.notes}
 </p>}

 <div className="eq-actions" style={{marginTop:16}}>

 {['active','pending'].includes(i.status)&&
 <button type="button"
 onClick={()=>newTransaction('capital_contribution',i.id)}>
 + Contribution
 </button>}

 <button type="button" className="eq-secondary"
 onClick={()=>editInvestor(i)}>
 Edit
 </button>

 <button type="button" className="eq-danger"
 disabled={busy}
 onClick={()=>requestInvestorDelete(i)}>
 Delete
 </button>

 </div>

 </section>;

 })}

 </div>

 {!investors.length&&
 <section className="eq-panel">
 No investors registered. Add your first investor.
 </section>}

 </>}

 {tab==='transactions'&&<>

 <div className="eq-grid">

 {kpi('Contributions',money(totalContributed),
 'Recorded capital received','#059669')}

 {kpi('Capital Returned',money(totalReturned),
 'Recorded capital repayments','#007aff')}

 {kpi('Distributions',money(totalDistributed),
 'Profit and preferred returns','#7c3aed')}

 {kpi('Transactions',String(transactions.length),
 'Recorded equity transactions')}

 </div>

 <section className="eq-panel">

 <div className="eq-heading">

 <h3>Equity Transactions</h3>

 <button type="button"
 onClick={()=>newTransaction()}>
 + Transaction
 </button>

 </div>

 <div className="eq-form">

 <input placeholder="Search transactions..."
 value={search}
 onChange={e=>setSearch(e.target.value)}/>

 <select value={filter}
 onChange={e=>setFilter(e.target.value)}>

 <option value="all">All Types</option>

 {transactionTypes.map(t=>
 <option key={t} value={t}>{pretty(t)}</option>
 )}

 </select>

 </div>

 <button type="button"
 className="eq-secondary"
 style={{marginTop:14}}
 onClick={()=>exportCSV('transactions')}>
 Export Transaction History
 </button>

 </section>

 {showTransaction&&
 <section className="eq-panel">

 <h3>
 {transactionId?'Edit Transaction':'Record Transaction'}
 </h3>

 <form className="eq-form" onSubmit={saveTransaction}>

 <label className="eq-field eq-full">

 <span>Investor</span>

 <select required
 value={transaction.investor_id}
 onChange={e=>setTransaction({
 ...transaction,
 investor_id:e.target.value
 })}>

 <option value="">Select investor</option>

 {investors.filter(i=>
 ['active','pending'].includes(i.status)||
 i.id===transaction.investor_id
 ).map(i=>
 <option key={i.id} value={i.id}>
 {i.investor_name}
 </option>
 )}

 </select>

 </label>

 {select('Transaction Type',
 transaction.transaction_type,
 transactionTypes,
 v=>setTransaction({
 ...transaction,
 transaction_type:v
 }))}

 {field('Amount (USD)',transaction.amount,
 v=>setTransaction({...transaction,amount:v}),
 'number',true)}

 {field('Transaction Date',transaction.transaction_date,
 v=>setTransaction({...transaction,transaction_date:v}),
 'date',true)}

 {select('Payment Method',
 transaction.payment_method,
 ['wire_transfer','check','ach','cash','other'],
 v=>setTransaction({...transaction,payment_method:v}))}

 {field('Reference Number',transaction.reference_number,
 v=>setTransaction({...transaction,reference_number:v}))}

 {field('Description',transaction.description,
 v=>setTransaction({...transaction,description:v}))}

 {notes(transaction.notes,
 v=>setTransaction({...transaction,notes:v}))}

 {transaction.transaction_type==='capital_return'&&
 <div className="eq-alert eq-full">
 Capital returns reduce net invested capital.
 They are not profit distributions.
 </div>}

 {transaction.transaction_type==='profit_distribution'&&
 <div className="eq-alert eq-full">
 Record an actual profit distribution.
 Confirm available cash and the applicable
 investor agreement before recording.
 </div>}

 {transaction.transaction_type==='preferred_return'&&
 <div className="eq-alert eq-full">
 Record an actual preferred return payment.
 This module does not calculate accrued
 preferred returns automatically.
 </div>}

 <div className="eq-actions eq-full">

 <button type="submit" disabled={busy||!ready}>
 {transactionId?'Update Transaction':'Save Transaction'}
 </button>

 <button type="button" className="eq-secondary"
 onClick={()=>setShowTransaction(false)}>
 Cancel
 </button>

 </div>

 </form>

 </section>}

 <section className="eq-panel">

 <h3>Transaction History</h3>

 {!transactions.length&&
 <p className="eq-muted">
 No equity transactions recorded.
 </p>}

 {[...transactions].sort(
 (a,b)=>b.transaction_date.localeCompare(a.transaction_date)
 ).filter(t=>
 (filter==='all'||t.transaction_type===filter)&&
 `${t.description} ${t.reference_number} ${pretty(t.transaction_type)} ${investors.find(i=>i.id===t.investor_id)?.investor_name||''}`
 .toLowerCase().includes(search.toLowerCase())
 ).map(t=>

 <div className="eq-record" key={t.id}>

 <div className="eq-info">

 <b>{pretty(t.transaction_type)}</b>

 <small>
 {investors.find(i=>i.id===t.investor_id)?.investor_name}
 {' · '}{t.transaction_date}
 </small>

 <small>
 {t.description||t.reference_number||'—'}
 </small>

 </div>

 <b style={{
 color:t.transaction_type==='capital_contribution'
 ?'#059669':'#092744'
 }}>
 {money(t.amount)}
 </b>

 <div className="eq-actions">

 <button type="button" className="eq-secondary"
 onClick={()=>editTransaction(t)}>
 Edit
 </button>

 <button type="button" className="eq-danger"
 disabled={busy}
 onClick={()=>requestTransactionDelete(t)}>
 Delete
 </button>

 </div>

 </div>

 )}

 </section>

 </>}

 {tab==='returns'&&<>

 <div className="eq-hero">

 <small>REALIZED DISTRIBUTION YIELD</small>

 <h2 style={{color:'#86efac'}}>
 {realizedROI.toFixed(2)}%
 </h2>

 <small>
 Profit and preferred distributions divided
 by contributed capital
 </small>

 <div className="eq-hero-grid">

 <div>
 <small>Capital Contributed</small>
 <strong>{money(totalContributed)}</strong>
 </div>

 <div>
 <small>Capital Returned</small>
 <strong>{money(totalReturned)}</strong>
 </div>

 <div>
 <small>Total Distributions</small>
 <strong>{money(totalDistributed)}</strong>
 </div>

 <div>
 <small>Cash Multiple (DPI)</small>
 <strong>{cashMultiple.toFixed(2)}x</strong>
 </div>

 </div>

 </div>

 <div className="eq-grid">

 {kpi('Net Invested Capital',money(netEquity),
 'Contributions less capital returned')}

 {kpi('Profit Distributed',money(totalProfit),
 'Recorded profit distributions','#059669')}

 {kpi('Preferred Returns',money(totalPreferred),
 'Recorded preferred distributions','#7c3aed')}

 {kpi('Total Cash Returned',
 money(totalReturned+totalDistributed),
 'Capital plus distributions','#007aff')}

 </div>

 <section className="eq-panel">

 <div className="eq-heading">

 <h3>Investor Performance</h3>

 <button type="button" className="eq-secondary"
 onClick={()=>exportCSV('investors')}>
 Export Returns
 </button>

 </div>

 </section>

 <div className="eq-two">

 {investors.map(i=>{

 const t=totals(i.id);

 return <section className="eq-panel" key={i.id}>

 <div className="eq-heading">

 <h3>{i.investor_name}</h3>

 <span className="eq-tag">
 {num(i.ownership_percentage).toFixed(2)}%
 </span>

 </div>

 <small className="eq-muted">Realized Distribution Yield</small>

 <h2 style={{color:'#059669',margin:'10px 0'}}>
 {t.roi.toFixed(2)}%
 </h2>

 {line('Contributed Capital',money(t.contributed))}
 {line('Capital Returned',money(t.returned))}
 {line('Net Invested Capital',money(t.netCapital))}
 {line('Profit Distributions',money(t.profit))}
 {line('Preferred Distributions',money(t.preferred))}
 {line('Total Cash Received',money(t.cashReceived))}
 {line('Cash Multiple (DPI)',t.multiple.toFixed(2)+'x')}

 {['active','pending'].includes(i.status)&&
 <div className="eq-actions" style={{marginTop:15}}>

 <button type="button" className="eq-secondary"
 onClick={()=>newTransaction('profit_distribution',i.id)}>
 Record Profit
 </button>

 <button type="button" className="eq-secondary"
 onClick={()=>newTransaction('capital_return',i.id)}>
 Return Capital
 </button>

 </div>}

 </section>;

 })}

 </div>

 <section className="eq-panel">

 <h3>Return Calculation Rules</h3>

 {line('Currency','USD')}
 {line('Ownership','Manually configured')}
 {line('Distribution Yield','Distributions / Contributions')}
 {line('Cash Multiple','Cash Received / Contributions')}
 {line('Capital Returns','Excluded from profit')}
 {line('Automatic Profit Distribution','Disabled')}
 {line('Automatic Preferred Return Accrual','Disabled')}
 {line('IRR & Unrealized Valuation','Not calculated')}

 <p className="eq-muted" style={{marginTop:15,lineHeight:1.7}}>
 Distribution yield measures recorded profit and
 preferred payments relative to contributed capital.
 It is not annualized or a complete investment ROI.
 Cash multiple measures all recorded cash returned
 relative to contributed capital.
 Unrealized property value, losses, taxes and
 future proceeds are not included.
 </p>

 </section>

 </>}

 </>}

 </div>;

}
