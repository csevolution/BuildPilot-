'use client';

import {useCallback,useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {supabase} from '../lib/supabase';

type Loan={
 id:string;
 lender_name:string;
 loan_name:string;
 loan_number:string;
 loan_type:string;
 approved_amount:number;
 interest_rate:number;
 origination_fee:number;
 closing_fee:number;
 start_date:string|null;
 maturity_date:string|null;
 status:string;
 notes:string;
};

type Draw={
 id:string;
 loan_id:string;
 draw_number:string;
 description:string;
 phase:string;
 requested_amount:number;
 approved_amount:number;
 requested_date:string;
 approved_date:string|null;
 status:string;
 notes:string;
};

type Transaction={
 id:string;
 loan_id:string;
 draw_id:string|null;
 transaction_type:string;
 amount:number;
 transaction_date:string;
 description:string;
 reference_number:string;
 notes:string;
};

type Tab='overview'|'loans'|'draws'|'transactions'|'interest';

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

const loanTypes=[
 'construction','bridge','acquisition','private','other'
];

const loanStatuses=[
 'pending','approved','active','paid_off','cancelled'
];

const drawStatuses=[
 'draft','submitted','under_review','approved',
 'partially_funded','funded','rejected','cancelled'
];

const transactionTypes=[
 'disbursement',
 'principal_payment',
 'interest_payment',
 'interest_accrual',
 'capitalized_interest',
 'fee_payment',
 'loan_payoff'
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
 {id:'loans',name:'Loans',icon:'▤'},
 {id:'draws',name:'Draw Requests',icon:'↗'},
 {id:'transactions',name:'Transactions',icon:'＄'},
 {id:'interest',name:'Interest & Fees',icon:'%'}
];

const emptyLoan={
 lender_name:'',
 loan_name:'',
 loan_number:'',
 loan_type:'construction',
 approved_amount:'',
 interest_rate:'',
 origination_fee:'',
 closing_fee:'',
 start_date:'',
 maturity_date:'',
 status:'pending',
 notes:''
};

const emptyDraw=()=>({
 loan_id:'',
 draw_number:'',
 description:'',
 phase:'General',
 requested_amount:'',
 approved_amount:'',
 requested_date:today(),
 approved_date:'',
 status:'draft',
 notes:''
});

const emptyTransaction=()=>({
 loan_id:'',
 draw_id:'',
 transaction_type:'disbursement',
 amount:'',
 transaction_date:today(),
 description:'',
 reference_number:'',
 notes:''
});

export default function Financing({
 projectId,
 userId,
 projectName='Project'
}:{
 projectId:string;
 userId:string;
 projectName?:string;
}){

 const [tab,setTab]=useState<Tab>('overview');

 const [loans,setLoans]=useState<Loan[]>([]);
 const [draws,setDraws]=useState<Draw[]>([]);
 const [transactions,setTransactions]=useState<Transaction[]>([]);

 const [loan,setLoan]=useState(emptyLoan);
 const [draw,setDraw]=useState(emptyDraw);
 const [transaction,setTransaction]=useState(emptyTransaction);

 const [loanId,setLoanId]=useState<string|null>(null);
 const [drawId,setDrawId]=useState<string|null>(null);
 const [transactionId,setTransactionId]=useState<string|null>(null);

 const [showLoan,setShowLoan]=useState(false);
 const [showDraw,setShowDraw]=useState(false);
 const [showTransaction,setShowTransaction]=useState(false);

 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [ready,setReady]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [search,setSearch]=useState('');
 const [filter,setFilter]=useState('all');

 const refresh=useCallback(async()=>{

 setLoading(true);
 setReady(false);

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

 const [l,d,t]=await Promise.all([
 readAll<Loan>('financial_loans'),
 readAll<Draw>('financial_draws'),
 readAll<Transaction>('financial_loan_transactions')
 ]);

 setLoans(l);
 setDraws(d);
 setTransactions(t);

 setError('');
 setReady(true);

 }catch(e){

 setError(
 (e as {message?:string})?.message||
 'Could not load financing records.'
 );

 }finally{
 setLoading(false);
 }

 },[projectId,userId]);

 useEffect(()=>{
 void refresh();
 },[refresh]);

 function totals(id:string,records=transactions){

 const rows=records.filter(t=>t.loan_id===id);

 const sum=(types:string[])=>round(
 rows.filter(t=>types.includes(t.transaction_type))
 .reduce((n,t)=>n+num(t.amount),0)
 );

 const funded=sum(['disbursement']);
 const principalPaid=sum(['principal_payment','loan_payoff']);
 const capitalized=sum(['capitalized_interest']);
 const interestPaid=sum(['interest_payment']);
 const accrued=sum(['interest_accrual']);
 const feesPaid=sum(['fee_payment']);

 return {
 funded,
 principalPaid,
 capitalized,
 interestPaid,
 accrued,
 feesPaid,
 balance:round(funded+capitalized-principalPaid),
 interestDue:round(accrued-interestPaid-capitalized)
 };

 }

 function drawFunded(id:string,records=transactions){

 return round(records.filter(
 t=>t.draw_id===id&&
 t.transaction_type==='disbursement'
 ).reduce((n,t)=>n+num(t.amount),0));

 }

 function drawStatus(d:Draw){

 const funded=drawFunded(d.id);

 if(funded>0&&funded>=num(d.approved_amount))
 return 'funded';

 if(funded>0)return 'partially_funded';

 if(['funded','partially_funded'].includes(d.status))
 return 'approved';

 return d.status;

 }

 const eligibleLoans=loans.filter(
 l=>['approved','active','paid_off'].includes(l.status)
 );

 const approvedTotal=eligibleLoans.reduce(
 (n,l)=>n+num(l.approved_amount),0
 );

 const totalFunded=loans.reduce(
 (n,l)=>n+totals(l.id).funded,0
 );

 const totalBalance=loans.reduce(
 (n,l)=>n+totals(l.id).balance,0
 );

 const totalPrincipalPaid=loans.reduce(
 (n,l)=>n+totals(l.id).principalPaid,0
 );

 const totalInterestPaid=loans.reduce(
 (n,l)=>n+totals(l.id).interestPaid,0
 );

 const totalAccrued=loans.reduce(
 (n,l)=>n+totals(l.id).accrued,0
 );

 const totalCapitalized=loans.reduce(
 (n,l)=>n+totals(l.id).capitalized,0
 );

 const totalInterestDue=loans.reduce(
 (n,l)=>n+totals(l.id).interestDue,0
 );

 const totalFeesPaid=loans.reduce(
 (n,l)=>n+totals(l.id).feesPaid,0
 );

 const estimatedFees=eligibleLoans.reduce(
 (n,l)=>n+num(l.origination_fee)+num(l.closing_fee),0
 );

 const availableCredit=loans.filter(
 l=>['approved','active'].includes(l.status)
 ).reduce((n,l)=>n+Math.max(
 0,num(l.approved_amount)-totals(l.id).funded
 ),0);

 const monthlyInterest=loans.reduce(
 (n,l)=>n+Math.max(0,totals(l.id).balance)*
 num(l.interest_rate)/100/12,0
 );

 const pendingDraws=draws.filter(
 d=>['submitted','under_review'].includes(d.status)
 ).reduce((n,d)=>n+num(d.requested_amount),0);

 const approvedDrawBalance=draws.filter(
 d=>['approved','partially_funded','funded'].includes(
 drawStatus(d)
 )
 ).reduce((n,d)=>n+Math.max(
 0,num(d.approved_amount)-drawFunded(d.id)
 ),0);

 const activeLoans=loans.filter(
 l=>l.status==='active'
 ).length;

 const fundingProgress=approvedTotal>0
 ?totalFunded/approvedTotal*100:0;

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
 'Could not save financing record.'
 );

 }finally{
 setBusy(false);
 }

 }

 function newLoan(){

 setLoan(emptyLoan);
 setLoanId(null);
 setShowLoan(true);
 setTab('loans');

 }

 function newDraw(){

 setDraw(emptyDraw());
 setDrawId(null);
 setShowDraw(true);
 setTab('draws');

 }

 function newTransaction(type='disbursement'){

 setTransaction({
 ...emptyTransaction(),
 transaction_type:type
 });

 setTransactionId(null);
 setShowTransaction(true);
 setTab('transactions');

 }

 async function saveLoan(ev:FormEvent){

 ev.preventDefault();

 if(!loan.lender_name.trim()||!loan.loan_name.trim()){
 setError('Enter the lender and loan name.');
 return;
 }

 if(num(loan.approved_amount)<=0){
 setError('Loan amount must be greater than zero.');
 return;
 }

 if(num(loan.interest_rate)<0){
 setError('Interest rate cannot be negative.');
 return;
 }

 if(loan.start_date&&loan.maturity_date&&
 loan.maturity_date<loan.start_date){
 setError('Maturity date must follow the start date.');
 return;
 }

 if(loanId){

 const t=totals(loanId);

 const linkedDraws=draws.filter(
 d=>d.loan_id===loanId
 );

 const reserved=linkedDraws.filter(
 d=>['approved','partially_funded','funded'].includes(
 drawStatus(d)
 )
 ).reduce((n,d)=>n+num(d.approved_amount),0);

 const unlinkedFunding=transactions.filter(
 x=>x.loan_id===loanId&&
 x.transaction_type==='disbursement'&&!x.draw_id
 ).reduce((n,x)=>n+num(x.amount),0);

 if(num(loan.approved_amount)<Math.max(
 t.funded,reserved+unlinkedFunding
 )){
 setError('Loan amount cannot be below funded or approved commitments.');
 return;
 }

 if(['pending','cancelled'].includes(loan.status)&&
 (linkedDraws.length||transactions.some(x=>x.loan_id===loanId))){
 setError('Remove linked test records before changing to this status.');
 return;
 }

 if(loan.status==='paid_off'&&
 (Math.abs(t.balance)>0.009||Math.abs(t.interestDue)>0.009)){
 setError('Principal and recorded interest must be settled before marking Paid Off.');
 return;
 }

 }

 const payload={
 project_id:projectId,
 user_id:userId,
 lender_name:loan.lender_name.trim(),
 loan_name:loan.loan_name.trim(),
 loan_number:loan.loan_number.trim(),
 loan_type:loan.loan_type,
 approved_amount:num(loan.approved_amount),
 interest_rate:num(loan.interest_rate),
 origination_fee:num(loan.origination_fee),
 closing_fee:num(loan.closing_fee),
 start_date:loan.start_date||null,
 maturity_date:loan.maturity_date||null,
 status:loan.status,
 notes:loan.notes,
 updated_at:new Date().toISOString()
 };

 await perform(
 ()=>loanId
 ?supabase.from('financial_loans')
 .update(payload)
 .eq('id',loanId)
 .eq('project_id',projectId)
 .eq('user_id',userId)
 :supabase.from('financial_loans').insert(payload),
 loanId?'Loan updated.':'Loan saved.',
 ()=>{
 setLoan(emptyLoan);
 setLoanId(null);
 setShowLoan(false);
 }
 );

 }

 async function saveDraw(ev:FormEvent){

 ev.preventDefault();

 const selected=loans.find(l=>l.id===draw.loan_id);

 if(!selected||!['approved','active'].includes(selected.status)){
 setError('Select an approved or active loan.');
 return;
 }

 const requested=num(draw.requested_amount);
 const approved=num(draw.approved_amount);

 if(!draw.draw_number.trim()||requested<=0){
 setError('Enter a draw number and requested amount.');
 return;
 }

 if(approved<0||approved>requested){
 setError('Approved amount cannot exceed the requested amount.');
 return;
 }

 const funded=drawId?drawFunded(drawId):0;

 const oldDraw=draws.find(d=>d.id===drawId);

 if(funded>0&&oldDraw&&oldDraw.loan_id!==draw.loan_id){
 setError('A funded draw cannot be moved to another loan.');
 return;
 }

 if(approved<funded){
 setError('Approved amount cannot be below funded amount.');
 return;
 }

 if(funded>0&&
 !['approved','partially_funded','funded'].includes(draw.status)){
 setError('A funded draw cannot be cancelled or returned to draft.');
 return;
 }

 const isApproved=[
 'approved','partially_funded','funded'
 ].includes(draw.status);

 if(isApproved&&approved<=0){
 setError('Enter the approved draw amount.');
 return;
 }

 if(isApproved){

 const otherApproved=draws.filter(
 d=>d.loan_id===draw.loan_id&&d.id!==drawId&&
 ['approved','partially_funded','funded'].includes(drawStatus(d))
 ).reduce((n,d)=>n+num(d.approved_amount),0);

 const directFunding=transactions.filter(
 t=>t.loan_id===draw.loan_id&&
 t.transaction_type==='disbursement'&&!t.draw_id
 ).reduce((n,t)=>n+num(t.amount),0);

 if(round(otherApproved+directFunding+approved)>
 num(selected.approved_amount)){
 setError('Approved draws exceed the available loan commitment.');
 return;
 }

 }

 const status=funded>0
 ?funded>=approved?'funded':'partially_funded'
 :isApproved?'approved':draw.status;

 const payload={
 project_id:projectId,
 user_id:userId,
 loan_id:draw.loan_id,
 draw_number:draw.draw_number.trim(),
 description:draw.description,
 phase:draw.phase,
 requested_amount:requested,
 approved_amount:isApproved?approved:0,
 requested_date:draw.requested_date,
 approved_date:isApproved?(draw.approved_date||today()):null,
 status,
 notes:draw.notes,
 updated_at:new Date().toISOString()
 };

 await perform(
 ()=>drawId
 ?supabase.from('financial_draws')
 .update(payload)
 .eq('id',drawId)
 .eq('project_id',projectId)
 .eq('user_id',userId)
 :supabase.from('financial_draws').insert(payload),
 drawId?'Draw updated.':'Draw request saved.',
 ()=>{
 setDraw(emptyDraw());
 setDrawId(null);
 setShowDraw(false);
 }
 );

 }

 function validateRecords(records:Transaction[]){

 for(const l of loans){

 const t=totals(l.id,records);

 if(t.balance<-0.009)
 return 'Principal payments cannot exceed the recorded loan balance.';

 if(t.interestDue<-0.009)
 return 'Interest payments and capitalization cannot exceed recorded accrued interest.';

 if(t.funded>num(l.approved_amount)+0.009)
 return 'Disbursements exceed the approved loan amount.';

 if(l.status==='paid_off'&&
 (Math.abs(t.balance)>0.009||Math.abs(t.interestDue)>0.009))
 return 'Reopen the paid-off loan before changing its balance.';

 const reserved=draws.filter(
 d=>d.loan_id===l.id&&
 ['approved','partially_funded','funded'].includes(d.status)
 ).reduce((n,d)=>n+num(d.approved_amount),0);

 const direct=records.filter(
 r=>r.loan_id===l.id&&
 r.transaction_type==='disbursement'&&!r.draw_id
 ).reduce((n,r)=>n+num(r.amount),0);

 if(round(reserved+direct)>num(l.approved_amount))
 return 'Direct funding conflicts with approved draw commitments.';

 }

 for(const d of draws){

 if(drawFunded(d.id,records)>num(d.approved_amount)+0.009)
 return 'Disbursements exceed the approved draw amount.';

 }

 return '';

 }

 async function saveTransaction(ev:FormEvent){

 ev.preventDefault();

 const selected=loans.find(l=>l.id===transaction.loan_id);

 if(!selected||!['approved','active'].includes(selected.status)){
 setError('Select an approved or active loan.');
 return;
 }

 const amount=round(num(transaction.amount));

 if(amount<=0){
 setError('Enter a valid transaction amount.');
 return;
 }

 if(transaction.transaction_date>today()){
 setError('Recorded transactions cannot be dated in the future.');
 return;
 }

 const type=transaction.transaction_type;

 const linkedDraw=type==='disbursement'
 ?transaction.draw_id||null:null;

 if(linkedDraw){

 const d=draws.find(x=>x.id===linkedDraw);

 if(!d||d.loan_id!==selected.id||
 !['approved','partially_funded','funded'].includes(drawStatus(d))){
 setError('Select an approved draw for this loan.');
 return;
 }

 }

 const payload={
 project_id:projectId,
 user_id:userId,
 loan_id:transaction.loan_id,
 draw_id:linkedDraw,
 transaction_type:type,
 amount,
 transaction_date:transaction.transaction_date,
 description:transaction.description,
 reference_number:transaction.reference_number,
 notes:transaction.notes,
 updated_at:new Date().toISOString()
 };

 const other=transactions.filter(
 t=>t.id!==transactionId
 );

 if(type==='loan_payoff'){

 const balance=totals(selected.id,other).balance;

 if(Math.abs(amount-balance)>0.009){
 setError('Loan payoff must equal the outstanding principal balance.');
 return;
 }

 }

 const next=[
 ...other,
 {...payload,id:transactionId||'new'}
 ];

 const validation=validateRecords(next);

 if(validation){
 setError(validation);
 return;
 }

 await perform(
 ()=>transactionId
 ?supabase.from('financial_loan_transactions')
 .update(payload)
 .eq('id',transactionId)
 .eq('project_id',projectId)
 .eq('user_id',userId)
 :supabase.from('financial_loan_transactions').insert(payload),
 transactionId?'Transaction updated.':'Transaction recorded.',
 ()=>{
 setTransaction(emptyTransaction());
 setTransactionId(null);
 setShowTransaction(false);
 }
 );

 }

 function editLoan(l:Loan){

 setLoanId(l.id);

 setLoan({
 lender_name:l.lender_name,
 loan_name:l.loan_name,
 loan_number:l.loan_number||'',
 loan_type:l.loan_type,
 approved_amount:String(l.approved_amount),
 interest_rate:String(l.interest_rate),
 origination_fee:String(l.origination_fee),
 closing_fee:String(l.closing_fee),
 start_date:l.start_date||'',
 maturity_date:l.maturity_date||'',
 status:l.status,
 notes:l.notes||''
 });

 setShowLoan(true);
 setTab('loans');

 }

 function editDraw(d:Draw){

 setDrawId(d.id);

 setDraw({
 loan_id:d.loan_id,
 draw_number:d.draw_number,
 description:d.description||'',
 phase:d.phase,
 requested_amount:String(d.requested_amount),
 approved_amount:String(d.approved_amount),
 requested_date:d.requested_date,
 approved_date:d.approved_date||'',
 status:drawStatus(d),
 notes:d.notes||''
 });

 setShowDraw(true);
 setTab('draws');

 }

 function editTransaction(t:Transaction){

 setTransactionId(t.id);

 setTransaction({
 loan_id:t.loan_id,
 draw_id:t.draw_id||'',
 transaction_type:t.transaction_type,
 amount:String(t.amount),
 transaction_date:t.transaction_date,
 description:t.description||'',
 reference_number:t.reference_number||'',
 notes:t.notes||''
 });

 setShowTransaction(true);
 setTab('transactions');

 }

 async function removeLoan(l:Loan){

 if(draws.some(d=>d.loan_id===l.id)||
 transactions.some(t=>t.loan_id===l.id)){
 setError('This loan has linked draws or transactions.');
 return;
 }

 if(!['pending','cancelled'].includes(l.status)){
 setError('Change the loan status to Cancelled before deleting.');
 return;
 }

 if(!confirm(`Delete loan ${l.loan_name}?`))return;

 await perform(
 ()=>supabase.from('financial_loans')
 .delete()
 .eq('id',l.id)
 .eq('project_id',projectId)
 .eq('user_id',userId),
 'Loan deleted.'
 );

 }

 async function removeDraw(d:Draw){

 if(transactions.some(t=>t.draw_id===d.id)){
 setError('Remove linked test disbursements first.');
 return;
 }

 if(!['draft','cancelled','rejected'].includes(d.status)){
 setError('Cancel the draw before deleting it.');
 return;
 }

 if(!confirm(`Delete draw ${d.draw_number}?`))return;

 await perform(
 ()=>supabase.from('financial_draws')
 .delete()
 .eq('id',d.id)
 .eq('project_id',projectId)
 .eq('user_id',userId),
 'Draw deleted.'
 );

 }

 async function removeTransaction(t:Transaction){

 const next=transactions.filter(x=>x.id!==t.id);

 const validation=validateRecords(next);

 if(validation){
 setError(validation);
 return;
 }

 if(!confirm('Delete this transaction? Only delete incorrect or test records.'))return;

 await perform(
 ()=>supabase.from('financial_loan_transactions')
 .delete()
 .eq('id',t.id)
 .eq('project_id',projectId)
 .eq('user_id',userId),
 'Transaction deleted.'
 );

 }

 function exportCSV(){

 const escape=(v:unknown)=>{

 let s=String(v??'');

 if(/^[=+\-@\t\r]/.test(s))s="'"+s;

 return '"'+s.replace(/"/g,'""')+'"';

 };

 const rows=[
 ['Date','Loan','Type','Amount USD','Reference','Description'],
 ...transactions.map(t=>[
 t.transaction_date,
 loans.find(l=>l.id===t.loan_id)?.loan_name||'',
 pretty(t.transaction_type),
 t.amount,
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
 a.download=`${projectName.replace(/[^a-zA-Z0-9-]/g,'_')}-financing.csv`;

 document.body.appendChild(a);
 a.click();
 a.remove();

 setTimeout(()=>URL.revokeObjectURL(url),1000);

 }

 const kpi=(label:string,value:string,sub:string,color='#092744')=>
 <div className="fn-kpi">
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
 <label className="fn-field">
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
 <label className="fn-field">
 <span>{label}</span>
 <select value={value} onChange={e=>onChange(e.target.value)}>
 {options.map(x=>
 <option key={x} value={x}>{pretty(x)}</option>
 )}
 </select>
 </label>;

 const notes=(value:string,onChange:(v:string)=>void)=>
 <label className="fn-field fn-full">
 <span>Notes</span>
 <textarea value={value}
 onChange={e=>onChange(e.target.value)}/>
 </label>;

 const loanSelect=(value:string,onChange:(v:string)=>void)=>
 <label className="fn-field fn-full">
 <span>Loan</span>
 <select required value={value}
 onChange={e=>onChange(e.target.value)}>
 <option value="">Select loan</option>
 {loans.filter(l=>
 ['approved','active'].includes(l.status)||l.id===value
 ).map(l=>
 <option key={l.id} value={l.id}>
 {l.loan_name} · {l.lender_name}
 </option>
 )}
 </select>
 </label>;

 const line=(label:string,value:string,color='#092744')=>
 <div className="fn-line">
 <span>{label}</span>
 <b style={{color}}>{value}</b>
 </div>;

 return <div className="fn">

 <style>{`

 .fn{
 color:#092744;
 min-width:0;
 font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
 }

 .fn *{box-sizing:border-box}

 .fn h2,.fn h3,.fn p{margin-top:0}

 .fn .fn-header{
 display:flex;
 align-items:center;
 justify-content:space-between;
 flex-wrap:wrap;
 gap:12px;
 margin:20px 0;
 }

 .fn .fn-header h2{
 font-size:clamp(24px,4vw,32px);
 letter-spacing:-1px;
 margin:6px 0;
 }

 .fn .fn-eyebrow{
 color:#007aff;
 font-size:10px;
 font-weight:800;
 letter-spacing:1.8px;
 }

 .fn .fn-muted{
 color:#718096;
 font-size:12px;
 }

 .fn .fn-tabs{
 display:flex;
 gap:7px;
 overflow-x:auto;
 background:#edf2f7;
 border-radius:14px;
 padding:5px;
 margin-bottom:20px;
 }

 .fn button{
 border:0;
 background:#007aff;
 color:white;
 padding:12px 16px;
 border-radius:11px;
 font-size:13px;
 font-weight:700;
 cursor:pointer;
 }

 .fn button:disabled{
 opacity:.5;
 cursor:not-allowed;
 }

 .fn .fn-tabs button{
 flex:1;
 white-space:nowrap;
 background:transparent;
 color:#64748b;
 }

 .fn .fn-tabs button.active{
 background:white;
 color:#007aff;
 box-shadow:0 3px 10px #09274412;
 }

 .fn .fn-secondary{
 background:#eaf3ff;
 color:#007aff;
 }

 .fn .fn-danger{
 background:#fff0f0;
 color:#c62828;
 }

 .fn .fn-hero{
 background:linear-gradient(135deg,#092744,#164c75);
 color:white;
 border-radius:24px;
 padding:25px;
 margin-bottom:16px;
 box-shadow:0 10px 28px #09274418;
 }

 .fn .fn-hero small{
 display:block;
 color:#b9d3e9;
 font-size:12px;
 }

 .fn .fn-hero h2{
 font-size:clamp(30px,6vw,48px);
 margin:10px 0;
 letter-spacing:-1.4px;
 overflow-wrap:anywhere;
 }

 .fn .fn-hero-grid{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:20px;
 border-top:1px solid #ffffff26;
 padding-top:18px;
 margin-top:20px;
 }

 .fn .fn-hero-grid strong{
 display:block;
 margin-top:8px;
 font-size:clamp(17px,3vw,24px);
 overflow-wrap:anywhere;
 }

 .fn .fn-grid{
 display:grid;
 grid-template-columns:repeat(4,minmax(0,1fr));
 gap:12px;
 margin-bottom:16px;
 }

 .fn .fn-kpi,.fn .fn-panel{
 border:1px solid #e2e8f0;
 background:white;
 border-radius:18px;
 padding:18px;
 min-width:0;
 box-shadow:0 4px 16px #09274405;
 }

 .fn .fn-kpi small{
 color:#718096;
 font-size:12px;
 display:block;
 }

 .fn .fn-kpi strong{
 display:block;
 font-size:clamp(18px,3vw,26px);
 letter-spacing:-.6px;
 margin:10px 0;
 overflow-wrap:anywhere;
 }

 .fn .fn-kpi span{
 color:#718096;
 font-size:11px;
 }

 .fn .fn-panel{
 margin-bottom:16px;
 }

 .fn .fn-panel h3{
 font-size:18px;
 letter-spacing:-.4px;
 margin-bottom:15px;
 }

 .fn .fn-two{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:14px;
 }

 .fn .fn-form{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:14px;
 align-items:end;
 }

 .fn .fn-field{
 display:block;
 min-width:0;
 }

 .fn .fn-field span{
 display:block;
 color:#64748b;
 font-size:12px;
 font-weight:700;
 margin-bottom:7px;
 }

 .fn input,.fn select,.fn textarea{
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

 .fn input[type=date]{
 display:block;
 appearance:none;
 min-height:46px;
 }

 .fn textarea{
 min-height:85px;
 resize:vertical;
 }

 .fn .fn-full{
 grid-column:1/-1;
 }

 .fn .fn-actions{
 display:flex;
 flex-wrap:wrap;
 align-items:center;
 gap:8px;
 }

 .fn .fn-heading{
 display:flex;
 align-items:center;
 justify-content:space-between;
 flex-wrap:wrap;
 gap:12px;
 margin-bottom:15px;
 }

 .fn .fn-heading h3{
 margin:0;
 }

 .fn .fn-line{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:12px;
 padding:12px 0;
 border-bottom:1px solid #edf2f7;
 font-size:13px;
 }

 .fn .fn-line span{
 color:#64748b;
 }

 .fn .fn-line b{
 text-align:right;
 overflow-wrap:anywhere;
 }

 .fn .fn-progress{
 height:10px;
 border-radius:20px;
 background:#e8eef5;
 overflow:hidden;
 margin:12px 0;
 }

 .fn .fn-progress div{
 height:100%;
 border-radius:20px;
 background:#007aff;
 }

 .fn .fn-tag{
 display:inline-block;
 background:#eaf3ff;
 color:#007aff;
 padding:6px 10px;
 border-radius:20px;
 font-size:11px;
 font-weight:700;
 }

 .fn .fn-alert{
 padding:14px;
 border-radius:12px;
 background:#fff7e7;
 color:#946200;
 font-size:13px;
 margin-bottom:15px;
 }

 .fn .fn-error{
 padding:14px;
 border-radius:12px;
 background:#fff0f0;
 color:#b42318;
 }

 .fn .fn-notice{
 padding:14px;
 border-radius:12px;
 background:#eaf8ef;
 color:#168044;
 }

 .fn .fn-record{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:12px;
 flex-wrap:wrap;
 padding:15px 0;
 border-bottom:1px solid #edf2f7;
 }

 .fn .fn-record:last-child{
 border-bottom:0;
 }

 .fn .fn-info{
 flex:1;
 min-width:120px;
 overflow-wrap:anywhere;
 }

 .fn .fn-info small{
 display:block;
 color:#718096;
 font-size:12px;
 margin-top:5px;
 }

 @media(max-width:900px){
 .fn .fn-grid{
 grid-template-columns:repeat(2,minmax(0,1fr));
 }
 }

 @media(max-width:650px){
 .fn .fn-two{
 grid-template-columns:1fr;
 }
 .fn .fn-tabs button{
 flex:none;
 }
 .fn .fn-panel,.fn .fn-kpi{
 padding:15px;
 }
 .fn .fn-hero{
 padding:20px;
 }
 .fn .fn-record .fn-actions{
 width:100%;
 }
 }

 @media(max-width:420px){
 .fn .fn-form{
 grid-template-columns:1fr;
 }
 }

 `}</style>

 <header className="fn-header">

 <div>
 <span className="fn-eyebrow">BUILDPILOT FINANCE</span>
 <h2>Construction Financing</h2>
 <span className="fn-muted">{projectName} · USD</span>
 </div>

 <button className="fn-secondary"
 disabled={loading||busy}
 onClick={()=>void refresh()}>
 ↻ Refresh
 </button>

 </header>

 <nav className="fn-tabs">

 {tabs.map(t=>
 <button key={t.id}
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

 {error&&<p role="alert" className="fn-error">{error}</p>}
 {notice&&<p role="status" className="fn-notice">{notice}</p>}

 {loading?<section className="fn-panel">
 Loading financing records...
 </section>:!ready?<section className="fn-panel">
 Financing records could not be loaded. Please refresh.
 </section>:<>

 {tab==='overview'&&<>

 <div className="fn-hero">

 <small>OUTSTANDING LOAN PRINCIPAL</small>

 <h2 style={{color:'#93c5fd'}}>
 {money(totalBalance)}
 </h2>

 <small>Recorded principal balance</small>

 <div className="fn-hero-grid">

 <div>
 <small>Approved Financing</small>
 <strong>{money(approvedTotal)}</strong>
 </div>

 <div>
 <small>Total Disbursements</small>
 <strong>{money(totalFunded)}</strong>
 </div>

 <div>
 <small>Undrawn Loan Commitment</small>
 <strong style={{color:'#86efac'}}>
 {money(availableCredit)}
 </strong>
 </div>

 <div>
 <small>Principal Repaid</small>
 <strong>{money(totalPrincipalPaid)}</strong>
 </div>

 </div>

 </div>

 <div className="fn-grid">

 {kpi('Active Loans',String(activeLoans),
 'Currently active','#007aff')}

 {kpi('Pending Draws',money(pendingDraws),
 'Submitted or under review','#d97706')}

 {kpi('Monthly Interest',money(monthlyInterest),
 'Estimated at current balance','#dc2626')}

 {kpi('Approved Draw Balance',money(approvedDrawBalance),
 'Approved but not funded','#7c3aed')}

 </div>

 <section className="fn-panel">

 <h3>Quick Actions</h3>

 <div className="fn-actions">

 <button onClick={newLoan}>+ New Loan</button>

 <button className="fn-secondary"
 onClick={newDraw}>
 + Draw Request
 </button>

 <button className="fn-secondary"
 onClick={()=>newTransaction('disbursement')}>
 Record Funding
 </button>

 <button className="fn-secondary"
 onClick={()=>newTransaction('interest_accrual')}>
 Record Interest
 </button>

 <button className="fn-secondary"
 onClick={()=>newTransaction('principal_payment')}>
 Record Repayment
 </button>

 <button className="fn-secondary"
 onClick={exportCSV}>
 Export CSV
 </button>

 </div>

 </section>

 <div className="fn-two">

 <section className="fn-panel">

 <h3>Funding Utilization</h3>

 <h2>{fundingProgress.toFixed(1)}%</h2>

 <div className="fn-progress">
 <div style={{
 width:`${Math.min(100,Math.max(0,fundingProgress))}%`
 }}/>
 </div>

 {line('Approved Financing',money(approvedTotal))}
 {line('Total Funded',money(totalFunded))}
 {line('Undrawn Commitment',money(availableCredit),'#059669')}

 </section>

 <section className="fn-panel">

 <h3>Financing Cost Summary</h3>

 {line('Recorded Interest Accrued',money(totalAccrued))}
 {line('Interest Paid',money(totalInterestPaid))}
 {line('Capitalized Interest',money(totalCapitalized))}
 {line('Unsettled Interest',money(totalInterestDue),'#d97706')}
 {line('Fees Paid',money(totalFeesPaid))}
 {line('Recorded Financing Costs',money(totalAccrued+totalFeesPaid))}

 </section>

 </div>

 <section className="fn-panel">

 <h3>Loan Portfolio</h3>

 {!loans.length&&
 <p className="fn-muted">No loans registered.</p>}

 {loans.map(l=>{

 const t=totals(l.id);

 return <div className="fn-record" key={l.id}>

 <div className="fn-info">
 <b>{l.loan_name}</b>
 <small>{l.lender_name} · {num(l.interest_rate).toFixed(2)}%</small>
 </div>

 <span className="fn-tag">{pretty(l.status)}</span>

 <b>{money(t.balance)}</b>

 <button className="fn-secondary"
 onClick={()=>editLoan(l)}>
 Details
 </button>

 </div>;

 })}

 </section>

 <div className="fn-alert">
 Financing records are tracked separately from operating expenses.
 Loan proceeds are not revenue, and principal repayments are not construction expenses.
 Automatic reconciliation is not yet enabled.
 </div>

 </>}

 {tab==='loans'&&<>

 <div className="fn-grid">

 {kpi('Total Loans',String(loans.length),'Registered loans')}

 {kpi('Approved Amount',money(approvedTotal),
 'Approved loan commitments','#007aff')}

 {kpi('Outstanding Principal',money(totalBalance),
 'Current recorded debt','#dc2626')}

 {kpi('Undrawn Commitment',money(availableCredit),
 'Remaining non-revolving funding','#059669')}

 </div>

 <section className="fn-panel">

 <div className="fn-heading">

 <h3>Construction Loans</h3>

 <button onClick={newLoan}>+ New Loan</button>

 </div>

 <input placeholder="Search loans..."
 value={search}
 onChange={e=>setSearch(e.target.value)}/>

 </section>

 {showLoan&&<section className="fn-panel">

 <h3>{loanId?'Edit Loan':'New Construction Loan'}</h3>

 <form className="fn-form" onSubmit={saveLoan}>

 {field('Lender / Bank',loan.lender_name,
 v=>setLoan({...loan,lender_name:v}),'text',true)}

 {field('Loan Name',loan.loan_name,
 v=>setLoan({...loan,loan_name:v}),'text',true)}

 {field('Loan Number',loan.loan_number,
 v=>setLoan({...loan,loan_number:v}))}

 {select('Loan Type',loan.loan_type,loanTypes,
 v=>setLoan({...loan,loan_type:v}))}

 {field('Approved Amount (USD)',loan.approved_amount,
 v=>setLoan({...loan,approved_amount:v}),'number',true)}

 {field('Annual Interest Rate (%)',loan.interest_rate,
 v=>setLoan({...loan,interest_rate:v}),'number',true)}

 {field('Origination Fee (USD)',loan.origination_fee,
 v=>setLoan({...loan,origination_fee:v}),'number')}

 {field('Closing Fee (USD)',loan.closing_fee,
 v=>setLoan({...loan,closing_fee:v}),'number')}

 {field('Start Date',loan.start_date,
 v=>setLoan({...loan,start_date:v}),'date')}

 {field('Maturity Date',loan.maturity_date,
 v=>setLoan({...loan,maturity_date:v}),'date')}

 {select('Status',loan.status,loanStatuses,
 v=>setLoan({...loan,status:v}))}

 {notes(loan.notes,v=>setLoan({...loan,notes:v}))}

 <div className="fn-actions fn-full">

 <button disabled={busy||!ready}>
 {loanId?'Update Loan':'Save Loan'}
 </button>

 <button type="button" className="fn-secondary"
 onClick={()=>setShowLoan(false)}>
 Cancel
 </button>

 </div>

 </form>

 </section>}

 <div className="fn-two">

 {loans.filter(l=>
 `${l.loan_name} ${l.lender_name} ${l.loan_number}`
 .toLowerCase().includes(search.toLowerCase())
 ).map(l=>{

 const t=totals(l.id);

 return <section className="fn-panel" key={l.id}>

 <div className="fn-heading">

 <span className="fn-muted">{pretty(l.loan_type)} Loan</span>

 <span className="fn-tag">{pretty(l.status)}</span>

 </div>

 <h3>{l.loan_name}</h3>

 <p className="fn-muted">{l.lender_name}</p>

 <small className="fn-muted">Outstanding Principal</small>

 <h2 style={{color:'#007aff',margin:'10px 0'}}>
 {money(t.balance)}
 </h2>

 {line('Approved Amount',money(l.approved_amount))}
 {line('Disbursed',money(t.funded))}
 {line('Principal Repaid',money(t.principalPaid))}
 {line('Capitalized Interest',money(t.capitalized))}
 {line('Annual Interest Rate',num(l.interest_rate).toFixed(2)+'%')}
 {line('Estimated Monthly Interest',money(
 Math.max(0,t.balance)*num(l.interest_rate)/100/12
 ))}
 {line('Maturity Date',l.maturity_date||'Not entered')}
 {line('Loan Number',l.loan_number||'—')}

 {l.notes&&<p className="fn-muted"
 style={{marginTop:12}}>
 {l.notes}
 </p>}

 <div className="fn-actions" style={{marginTop:16}}>

 <button className="fn-secondary"
 onClick={()=>editLoan(l)}>Edit</button>

 <button className="fn-danger" disabled={busy}
 onClick={()=>removeLoan(l)}>Delete</button>

 </div>

 </section>;

 })}

 </div>

 {!loans.length&&
 <section className="fn-panel">
 No loans registered. Add your first construction loan.
 </section>}

 </>}

 {tab==='draws'&&<>

 <div className="fn-grid">

 {kpi('Draw Requests',String(draws.length),'All requests')}

 {kpi('Pending Approval',money(pendingDraws),
 'Awaiting lender approval','#d97706')}

 {kpi('Approved Not Funded',money(approvedDrawBalance),
 'Awaiting disbursement','#007aff')}

 {kpi('Funded Draws',money(draws.reduce(
 (n,d)=>n+drawFunded(d.id),0
 )),'Recorded draw disbursements','#059669')}

 </div>

 <section className="fn-panel">

 <div className="fn-heading">

 <h3>Draw Requests</h3>

 <button onClick={newDraw}>+ New Draw</button>

 </div>

 <div className="fn-form">

 <input placeholder="Search draws..."
 value={search}
 onChange={e=>setSearch(e.target.value)}/>

 <select value={filter}
 onChange={e=>setFilter(e.target.value)}>
 <option value="all">All Statuses</option>
 {drawStatuses.map(s=>
 <option key={s} value={s}>{pretty(s)}</option>
 )}
 </select>

 </div>

 </section>

 {showDraw&&<section className="fn-panel">

 <h3>{drawId?'Edit Draw':'New Draw Request'}</h3>

 <form className="fn-form" onSubmit={saveDraw}>

 {loanSelect(draw.loan_id,
 v=>setDraw({...draw,loan_id:v}))}

 {field('Draw Number',draw.draw_number,
 v=>setDraw({...draw,draw_number:v}),'text',true)}

 {select('Construction Phase',draw.phase,phases,
 v=>setDraw({...draw,phase:v}))}

 {field('Description',draw.description,
 v=>setDraw({...draw,description:v}))}

 {field('Requested Amount (USD)',draw.requested_amount,
 v=>setDraw({...draw,requested_amount:v}),'number',true)}

 {field('Approved Amount (USD)',draw.approved_amount,
 v=>setDraw({...draw,approved_amount:v}),'number')}

 {field('Requested Date',draw.requested_date,
 v=>setDraw({...draw,requested_date:v}),'date',true)}

 {field('Approved Date',draw.approved_date,
 v=>setDraw({...draw,approved_date:v}),'date')}

 {select('Status',draw.status,drawStatuses,
 v=>setDraw({...draw,status:v}))}

 {notes(draw.notes,v=>setDraw({...draw,notes:v}))}

 <div className="fn-actions fn-full">

 <button disabled={busy||!ready}>
 {drawId?'Update Draw':'Save Draw Request'}
 </button>

 <button type="button" className="fn-secondary"
 onClick={()=>setShowDraw(false)}>
 Cancel
 </button>

 </div>

 </form>

 </section>}

 <div className="fn-two">

 {draws.filter(d=>
 (filter==='all'||drawStatus(d)===filter)&&
 `${d.draw_number} ${d.description} ${d.phase}`
 .toLowerCase().includes(search.toLowerCase())
 ).map(d=>{

 const funded=drawFunded(d.id);

 const status=drawStatus(d);

 return <section className="fn-panel" key={d.id}>

 <div className="fn-heading">

 <span className="fn-muted">DRAW #{d.draw_number}</span>

 <span className="fn-tag">{pretty(status)}</span>

 </div>

 <h3>{d.description||d.phase}</h3>

 <p className="fn-muted">
 {loans.find(l=>l.id===d.loan_id)?.loan_name}
 </p>

 {line('Requested Amount',money(d.requested_amount))}
 {line('Approved Amount',money(d.approved_amount))}
 {line('Funded Amount',money(funded),'#059669')}
 {line('Remaining Funding',money(
 Math.max(0,num(d.approved_amount)-funded)
 ))}
 {line('Construction Phase',d.phase)}
 {line('Requested Date',d.requested_date)}

 <div className="fn-actions" style={{marginTop:16}}>

 {['approved','partially_funded'].includes(status)&&
 <button onClick={()=>{

 setTransaction({
 ...emptyTransaction(),
 loan_id:d.loan_id,
 draw_id:d.id,
 amount:String(Math.max(
 0,round(num(d.approved_amount)-funded)
 )),
 transaction_type:'disbursement',
 description:`Funding for draw ${d.draw_number}`
 });

 setTransactionId(null);
 setShowTransaction(true);
 setTab('transactions');

 }}>
 Record Funding
 </button>}

 <button className="fn-secondary"
 onClick={()=>editDraw(d)}>Edit</button>

 <button className="fn-danger"
 disabled={busy}
 onClick={()=>removeDraw(d)}>Delete</button>

 </div>

 </section>;

 })}

 </div>

 {!draws.length&&<section className="fn-panel">
 No draw requests registered.
 </section>}

 </>}

 {tab==='transactions'&&<>

 <div className="fn-grid">

 {kpi('Total Funded',money(totalFunded),
 'Loan disbursements','#059669')}

 {kpi('Principal Repaid',money(totalPrincipalPaid),
 'Recorded repayments','#007aff')}

 {kpi('Interest Paid',money(totalInterestPaid),
 'Recorded interest payments','#d97706')}

 {kpi('Transactions',String(transactions.length),
 'Financing records')}

 </div>

 <section className="fn-panel">

 <div className="fn-heading">

 <h3>Loan Transactions</h3>

 <button onClick={()=>newTransaction()}>
 + Transaction
 </button>

 </div>

 <div className="fn-form">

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

 <button className="fn-secondary"
 style={{marginTop:14}}
 onClick={exportCSV}>
 Export Transaction History
 </button>

 </section>

 {showTransaction&&<section className="fn-panel">

 <h3>
 {transactionId?'Edit Transaction':'Record Transaction'}
 </h3>

 <form className="fn-form"
 onSubmit={saveTransaction}>

 {loanSelect(transaction.loan_id,
 v=>setTransaction({
 ...transaction,
 loan_id:v,
 draw_id:''
 }))}

 {select('Transaction Type',
 transaction.transaction_type,
 transactionTypes,
 v=>setTransaction({
 ...transaction,
 transaction_type:v,
 draw_id:''
 }))}

 {transaction.transaction_type==='disbursement'&&
 <label className="fn-field">

 <span>Linked Draw (Optional)</span>

 <select value={transaction.draw_id}
 onChange={e=>setTransaction({
 ...transaction,
 draw_id:e.target.value
 })}>

 <option value="">Direct Disbursement</option>

 {draws.filter(d=>
 d.loan_id===transaction.loan_id&&
 ['approved','partially_funded','funded'].includes(drawStatus(d))
 ).map(d=>
 <option key={d.id} value={d.id}>
 Draw #{d.draw_number} · {money(d.approved_amount)}
 </option>
 )}

 </select>

 </label>}

 {field('Amount (USD)',transaction.amount,
 v=>setTransaction({...transaction,amount:v}),'number',true)}

 {field('Transaction Date',transaction.transaction_date,
 v=>setTransaction({...transaction,transaction_date:v}),'date',true)}

 {field('Reference Number',transaction.reference_number,
 v=>setTransaction({...transaction,reference_number:v}))}

 {field('Description',transaction.description,
 v=>setTransaction({...transaction,description:v}))}

 {notes(transaction.notes,
 v=>setTransaction({...transaction,notes:v}))}

 {transaction.transaction_type==='interest_accrual'&&
 <div className="fn-alert fn-full">
 Record interest charged by the lender. This does not increase principal or record a cash payment.
 </div>}

 {transaction.transaction_type==='capitalized_interest'&&
 <div className="fn-alert fn-full">
 Transfers previously recorded unpaid interest into principal.
 Record the interest accrual first.
 </div>}

 {transaction.transaction_type==='loan_payoff'&&
 <div className="fn-alert fn-full">
 Record principal payoff only. Record interest and fees separately, then update the loan status to Paid Off.
 </div>}

 <div className="fn-actions fn-full">

 <button disabled={busy||!ready}>
 {transactionId?'Update Transaction':'Save Transaction'}
 </button>

 <button type="button"
 className="fn-secondary"
 onClick={()=>setShowTransaction(false)}>
 Cancel
 </button>

 </div>

 </form>

 </section>}

 <section className="fn-panel">

 <h3>Transaction History</h3>

 {!transactions.length&&
 <p className="fn-muted">No financing transactions recorded.</p>}

 {[...transactions].sort(
 (a,b)=>b.transaction_date.localeCompare(a.transaction_date)
 ).filter(t=>
 (filter==='all'||t.transaction_type===filter)&&
 `${t.description} ${t.reference_number} ${pretty(t.transaction_type)}`
 .toLowerCase().includes(search.toLowerCase())
 ).map(t=>

 <div className="fn-record" key={t.id}>

 <div className="fn-info">

 <b>{pretty(t.transaction_type)}</b>

 <small>
 {loans.find(l=>l.id===t.loan_id)?.loan_name}
 {' · '}{t.transaction_date}
 </small>

 <small>{t.description||t.reference_number||'—'}</small>

 </div>

 <b style={{
 color:t.transaction_type==='disbursement'
 ?'#059669':'#092744'
 }}>
 {money(t.amount)}
 </b>

 <div className="fn-actions">

 <button className="fn-secondary"
 onClick={()=>editTransaction(t)}>Edit</button>

 <button className="fn-danger"
 disabled={busy}
 onClick={()=>removeTransaction(t)}>Delete</button>

 </div>

 </div>

 )}

 </section>

 </>}

 {tab==='interest'&&<>

 <div className="fn-hero">

 <small>ESTIMATED MONTHLY INTEREST</small>

 <h2 style={{color:'#fcd34d'}}>
 {money(monthlyInterest)}
 </h2>

 <small>Based on current principal and annual interest rates</small>

 <div className="fn-hero-grid">

 <div>
 <small>Recorded Interest Accrued</small>
 <strong>{money(totalAccrued)}</strong>
 </div>

 <div>
 <small>Interest Paid</small>
 <strong>{money(totalInterestPaid)}</strong>
 </div>

 <div>
 <small>Unsettled Interest</small>
 <strong>{money(totalInterestDue)}</strong>
 </div>

 <div>
 <small>Fees Paid</small>
 <strong>{money(totalFeesPaid)}</strong>
 </div>

 </div>

 </div>

 <div className="fn-grid">

 {kpi('Estimated Loan Fees',money(estimatedFees),
 'Configured origination and closing fees')}

 {kpi('Capitalized Interest',money(totalCapitalized),
 'Interest added to principal','#7c3aed')}

 {kpi('Annualized Interest',money(monthlyInterest*12),
 'Current balance estimate','#d97706')}

 {kpi('Recorded Financing Costs',
 money(totalAccrued+totalFeesPaid),
 'Accrued interest plus paid fees','#dc2626')}

 </div>

 <section className="fn-panel">

 <h3>Interest & Fee Management</h3>

 <div className="fn-actions">

 <button onClick={()=>newTransaction('interest_accrual')}>
 Record Interest Accrual
 </button>

 <button className="fn-secondary"
 onClick={()=>newTransaction('interest_payment')}>
 Record Interest Payment
 </button>

 <button className="fn-secondary"
 onClick={()=>newTransaction('capitalized_interest')}>
 Capitalize Interest
 </button>

 <button className="fn-secondary"
 onClick={()=>newTransaction('fee_payment')}>
 Record Fee Payment
 </button>

 </div>

 </section>

 <div className="fn-two">

 {loans.map(l=>{

 const t=totals(l.id);

 return <section className="fn-panel" key={l.id}>

 <h3>{l.loan_name}</h3>

 <p className="fn-muted">{l.lender_name}</p>

 {line('Outstanding Principal',money(t.balance))}
 {line('Annual Rate',num(l.interest_rate).toFixed(2)+'%')}
 {line('Estimated Monthly Interest',money(
 Math.max(0,t.balance)*num(l.interest_rate)/100/12
 ),'#d97706')}
 {line('Recorded Interest Accrued',money(t.accrued))}
 {line('Interest Paid',money(t.interestPaid))}
 {line('Capitalized Interest',money(t.capitalized))}
 {line('Unsettled Interest',money(t.interestDue))}
 {line('Origination Fee Estimate',money(l.origination_fee))}
 {line('Closing Fee Estimate',money(l.closing_fee))}
 {line('Fees Paid',money(t.feesPaid))}

 </section>;

 })}

 </div>

 <div className="fn-alert">
 Interest estimates use the current principal balance multiplied by the annual rate divided by 12.
 Actual lender charges may differ because of daily balances, rate changes, day-count conventions and loan terms.
 Interest is not automatically accrued.
 </div>

 <section className="fn-panel">

 <h3>Financing Calculation Rules</h3>

 {line('Currency','USD')}
 {line('Interest Method','Simple monthly estimate')}
 {line('Credit Model','Non-revolving')}
 {line('Automatic Bank Transfers','Disabled')}
 {line('Automatic Expense Reconciliation','Not enabled')}

 <p className="fn-muted" style={{marginTop:15}}>
 Loan proceeds increase recorded principal, not revenue.
 Principal repayments reduce outstanding debt.
 Interest accruals represent recorded financing costs.
 Interest payments settle accrued interest without counting the cost twice.
 Capitalized interest transfers unpaid interest into principal.
 Configured fee estimates are separate from recorded fee payments.
 </p>

 </section>

 </>}

 </>}

 </div>;

}
