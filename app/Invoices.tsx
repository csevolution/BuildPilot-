'use client';

import {useCallback,useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {supabase} from '../lib/supabase';

type Contract={
 id:string;
 title:string;
 contractor_id:string;
 original_amount:number;
 status:string;
};

type Contractor={
 id:string;
 company_name:string;
};

type ChangeOrder={
 id:string;
 contract_id:string;
 amount:number;
 status:string;
};

type Invoice={
 id:string;
 contract_id:string;
 invoice_number:string;
 description:string;
 invoice_date:string;
 due_date:string|null;
 amount:number;
 retainage_amount:number;
 retainage_released:number;
 status:string;
 notes:string;
};

type Payment={
 id:string;
 invoice_id:string;
 payment_date:string;
 amount:number;
 payment_method:string;
 reference_number:string;
 notes:string;
};

type Tab='overview'|'invoices'|'payments'|'retainage';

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

const committedStatuses=['approved','active','completed'];

const emptyInvoice=()=>({
 contract_id:'',
 invoice_number:'',
 description:'',
 invoice_date:today(),
 due_date:'',
 amount:'',
 retainage_amount:'',
 retainage_released:'0',
 status:'draft',
 notes:''
});

const emptyPayment=()=>({
 invoice_id:'',
 payment_date:today(),
 amount:'',
 payment_method:'check',
 reference_number:'',
 notes:''
});

const methods=[
 'check',
 'ach',
 'wire',
 'credit_card',
 'cash',
 'other'
];

const statuses=[
 'draft',
 'pending',
 'approved',
 'rejected',
 'cancelled'
];

const tabs:{id:Tab;name:string;icon:string}[]=[
 {id:'overview',name:'Overview',icon:'◫'},
 {id:'invoices',name:'Invoices',icon:'▤'},
 {id:'payments',name:'Payments',icon:'＄'},
 {id:'retainage',name:'Retainage',icon:'◷'}
];

export default function Invoices({
 projectId,
 userId,
 projectName='Project'
}:{
 projectId:string;
 userId:string;
 projectName?:string;
}){

 const [tab,setTab]=useState<Tab>('overview');

 const [contracts,setContracts]=useState<Contract[]>([]);
 const [contractors,setContractors]=useState<Contractor[]>([]);
 const [changes,setChanges]=useState<ChangeOrder[]>([]);
 const [invoices,setInvoices]=useState<Invoice[]>([]);
 const [payments,setPayments]=useState<Payment[]>([]);

 const [invoice,setInvoice]=useState(emptyInvoice);
 const [payment,setPayment]=useState(emptyPayment);

 const [invoiceId,setInvoiceId]=useState<string|null>(null);
 const [paymentId,setPaymentId]=useState<string|null>(null);

 const [showInvoice,setShowInvoice]=useState(false);
 const [showPayment,setShowPayment]=useState(false);

 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');

 const [search,setSearch]=useState('');
 const [filter,setFilter]=useState('all');

 const refresh=useCallback(async()=>{

 setLoading(true);
 setError('');

 try{

 const readAll=async(table:string,projectScoped=true)=>{
 const rows:any[]=[];
 let start=0;

 while(true){

 let query=supabase.from(table)
 .select('*')
 .eq('user_id',userId);

 if(projectScoped){
 query=query.eq('project_id',projectId);
 }

 const result=await query
 .order('id')
 .range(start,start+499);

 if(result.error)throw result.error;

 const batch=result.data||[];

 rows.push(...batch);

 if(batch.length<500)break;

 start+=500;

 }

 return rows;
 };

 const [c,v,o,i,p]=await Promise.all([
 readAll('financial_contracts'),
 readAll('financial_contractors',false),
 readAll('financial_change_orders'),
 readAll('financial_invoices'),
 readAll('financial_payments')
 ]);

 setContracts(c);
 setContractors(v);
 setChanges(o);
 setInvoices(i.sort((a,b)=>b.invoice_date.localeCompare(a.invoice_date)));
 setPayments(p.sort((a,b)=>b.payment_date.localeCompare(a.payment_date)));

 return true;

 }catch(e){

 setError(
 (e as {message?:string})?.message||
 'Could not load financial records.'
 );

 return false;

 }finally{
 setLoading(false);
 }

 },[projectId,userId]);

 useEffect(()=>{
 void refresh();
 },[refresh]);

 const committedContracts=contracts.filter(c=>
 committedStatuses.includes(c.status)
 );

 const approvedInvoices=invoices.filter(i=>
 i.status==='approved'
 );

 const revisedValue=(contract:Contract)=>round(
 num(contract.original_amount)+
 changes.filter(c=>
 c.contract_id===contract.id&&c.status==='approved'
 ).reduce((sum,c)=>sum+num(c.amount),0)
 );

 const paidFor=(id:string)=>round(
 payments.filter(p=>p.invoice_id===id)
 .reduce((sum,p)=>sum+num(p.amount),0)
 );

 const heldFor=(i:Invoice)=>round(
 num(i.retainage_amount)-num(i.retainage_released)
 );

 const payableFor=(i:Invoice)=>round(
 num(i.amount)-heldFor(i)
 );

 const dueFor=(i:Invoice)=>round(
 Math.max(0,payableFor(i)-paidFor(i.id))
 );

 const balanceFor=(i:Invoice)=>round(
 num(i.amount)-paidFor(i.id)
 );

 const contractName=(id:string)=>
 contracts.find(c=>c.id===id)?.title||'Unknown contract';

 const contractorName=(id:string)=>{

 const c=contracts.find(x=>x.id===id);

 return contractors.find(
 x=>x.id===c?.contractor_id
 )?.company_name||'Unknown contractor';

 };

 const totalCommitted=round(
 committedContracts.reduce((sum,c)=>sum+revisedValue(c),0)
 );

 const totalInvoiced=round(
 approvedInvoices.reduce((sum,i)=>sum+num(i.amount),0)
 );

 const totalPaid=round(
 payments.reduce((sum,p)=>sum+num(p.amount),0)
 );

 const totalRetainage=round(
 approvedInvoices.reduce((sum,i)=>sum+heldFor(i),0)
 );

 const totalDue=round(
 approvedInvoices.reduce((sum,i)=>sum+dueFor(i),0)
 );

 const totalOutstanding=round(
 approvedInvoices.reduce((sum,i)=>sum+balanceFor(i),0)
 );

 const notInvoiced=round(totalCommitted-totalInvoiced);

 const remainingContract=round(totalCommitted-totalPaid);

 const pendingInvoices=invoices.filter(i=>
 i.status==='pending'
 );

 const pendingAmount=round(
 pendingInvoices.reduce((sum,i)=>sum+num(i.amount),0)
 );

 const overdueInvoices=approvedInvoices.filter(i=>
 i.due_date&&i.due_date<today()&&dueFor(i)>0
 );

 const overdueAmount=round(
 overdueInvoices.reduce((sum,i)=>sum+dueFor(i),0)
 );

 const releasedTotal=round(
 approvedInvoices.reduce((sum,i)=>
 sum+num(i.retainage_released),0)
 );

 const progress=totalCommitted>0
 ?totalPaid/totalCommitted*100:0;

 const selectedContract=contracts.find(
 c=>c.id===invoice.contract_id
 );

 const selectedInvoice=invoices.find(
 i=>i.id===payment.invoice_id
 );

 const otherInvoiceTotal=round(
 approvedInvoices.filter(i=>
 i.contract_id===invoice.contract_id&&i.id!==invoiceId
 ).reduce((sum,i)=>sum+num(i.amount),0)
 );

 const availableToInvoice=selectedContract
 ?round(revisedValue(selectedContract)-otherInvoiceTotal)
 :0;

 const previousPayment=payments.find(
 p=>p.id===paymentId
 );

 const availableToPay=selectedInvoice
 ?round(
 payableFor(selectedInvoice)-
 paidFor(selectedInvoice.id)+
 (
 previousPayment?.invoice_id===selectedInvoice.id
 ?num(previousPayment.amount):0
 )
 ):0;

 const invoiceNet=round(
 num(invoice.amount)-
 num(invoice.retainage_amount)+
 num(invoice.retainage_released)
 );

 const integrityWarnings:string[]=[];

 if(payments.some(p=>
 !approvedInvoices.some(i=>i.id===p.invoice_id)
 )){
 integrityWarnings.push(
 'Some payments are linked to non-approved invoices.'
 );
 }

 if(approvedInvoices.some(i=>
 paidFor(i.id)>payableFor(i)
 )){
 integrityWarnings.push(
 'Some invoices contain payments above their payable balance.'
 );
 }

 if(approvedInvoices.some(i=>
 !committedContracts.some(c=>c.id===i.contract_id)
 )){
 integrityWarnings.push(
 'Some approved invoices are linked to non-committed contracts.'
 );
 }

 if(contracts.some(c=>
 approvedInvoices.filter(i=>i.contract_id===c.id)
 .reduce((sum,i)=>sum+num(i.amount),0)>revisedValue(c)
 )){
 integrityWarnings.push(
 'Some contracts have approved invoices above their revised value.'
 );
 }

 async function perform(
 action:()=>PromiseLike<{error:unknown}>,
 message:string,
 reset?:()=>void
 ){

 if(busy)return;

 setBusy(true);
 setError('');
 setNotice('');

 try{

 const result=await action();

 if(result.error)throw result.error;

 reset?.();

 const refreshed=await refresh();

 if(refreshed){
 setNotice(message);
 }else{
 setNotice('Record saved. Refresh to verify the updated totals.');
 }

 }catch(e){

 setError(
 (e as {message?:string})?.message||
 'Could not save financial record.'
 );

 }finally{
 setBusy(false);
 }

 }

 function newInvoice(){

 setInvoiceId(null);
 setInvoice(emptyInvoice());
 setShowInvoice(true);
 setTab('invoices');
 setError('');
 setNotice('');

 }

 function newPayment(id=''){

 setPaymentId(null);
 setPayment({...emptyPayment(),invoice_id:id});
 setShowPayment(true);
 setTab('payments');
 setError('');
 setNotice('');

 }

 function editInvoice(i:Invoice){

 setInvoiceId(i.id);

 setInvoice({
 contract_id:i.contract_id,
 invoice_number:i.invoice_number,
 description:i.description||'',
 invoice_date:i.invoice_date,
 due_date:i.due_date||'',
 amount:String(i.amount),
 retainage_amount:String(i.retainage_amount),
 retainage_released:String(i.retainage_released),
 status:i.status,
 notes:i.notes||''
 });

 setShowInvoice(true);
 setTab('invoices');
 setError('');
 setNotice('');

 }

 function editPayment(p:Payment){

 setPaymentId(p.id);

 setPayment({
 invoice_id:p.invoice_id,
 payment_date:p.payment_date,
 amount:String(p.amount),
 payment_method:p.payment_method,
 reference_number:p.reference_number||'',
 notes:p.notes||''
 });

 setShowPayment(true);
 setTab('payments');
 setError('');
 setNotice('');

 }

 async function saveInvoice(ev:FormEvent){

 ev.preventDefault();

 setError('');

 const amount=round(num(invoice.amount));
 const retainage=round(num(invoice.retainage_amount));
 const released=round(num(invoice.retainage_released));

 if(!selectedContract){
 setError('Select a contract.');
 return;
 }

 if(!invoice.invoice_number.trim()){
 setError('Enter an invoice number.');
 return;
 }

 if(amount<=0){
 setError('Invoice amount must be greater than zero.');
 return;
 }

 if(retainage<0||retainage>amount){
 setError('Retainage cannot exceed the invoice amount.');
 return;
 }

 if(released<0||released>retainage){
 setError('Released retainage cannot exceed retained funds.');
 return;
 }

 if(invoice.due_date&&invoice.due_date<invoice.invoice_date){
 setError('Due date cannot be before the invoice date.');
 return;
 }

 const existing=invoices.find(i=>i.id===invoiceId);

 const existingPaid=invoiceId?paidFor(invoiceId):0;

 if(existingPaid>0&&invoice.status!=='approved'){
 setError('Invoices with payments must remain approved.');
 return;
 }

 if(existingPaid>0&&existing?.contract_id!==invoice.contract_id){
 setError('Cannot change the contract after payments are recorded.');
 return;
 }

 if(existingPaid>round(amount-retainage+released)){
 setError('The new payable amount is below existing payments.');
 return;
 }

 if(released>0&&invoice.status!=='approved'){
 setError('Retainage can only be released on approved invoices.');
 return;
 }

 if(invoice.status==='approved'){

 if(!committedStatuses.includes(selectedContract.status)){
 setError('Approve the contract before approving this invoice.');
 return;
 }

 if(amount>availableToInvoice){
 setError(
 `Invoice exceeds the remaining contract value of ${money(availableToInvoice)}.`
 );
 return;
 }

 }

 const payload={
 project_id:projectId,
 user_id:userId,
 contract_id:invoice.contract_id,
 invoice_number:invoice.invoice_number.trim(),
 description:invoice.description.trim(),
 invoice_date:invoice.invoice_date,
 due_date:invoice.due_date||null,
 amount,
 retainage_amount:retainage,
 retainage_released:released,
 status:invoice.status,
 notes:invoice.notes,
 updated_at:new Date().toISOString()
 };

 await perform(
 ()=>invoiceId
 ?supabase.from('financial_invoices')
 .update(payload)
 .eq('id',invoiceId)
 .eq('project_id',projectId)
 .eq('user_id',userId)
 :supabase.from('financial_invoices').insert(payload),

 invoiceId?'Invoice updated.':'Invoice saved.',

 ()=>{
 setInvoice(emptyInvoice());
 setInvoiceId(null);
 setShowInvoice(false);
 }

 );

 }

 async function savePayment(ev:FormEvent){

 ev.preventDefault();

 setError('');

 const amount=round(num(payment.amount));

 if(!selectedInvoice){
 setError('Select an invoice.');
 return;
 }

 if(selectedInvoice.status!=='approved'){
 setError('Only approved invoices can receive payments.');
 return;
 }

 if(!committedContracts.some(
 c=>c.id===selectedInvoice.contract_id
 )){
 setError('The related contract must be committed.');
 return;
 }

 if(amount<=0){
 setError('Payment must be greater than zero.');
 return;
 }

 if(amount>availableToPay){
 setError(
 `Payment exceeds the available balance of ${money(availableToPay)}.`
 );
 return;
 }

 if(payment.payment_date>today()){
 setError('Recorded payments cannot have a future payment date.');
 return;
 }

 const payload={
 project_id:projectId,
 user_id:userId,
 invoice_id:payment.invoice_id,
 payment_date:payment.payment_date,
 amount,
 payment_method:payment.payment_method,
 reference_number:payment.reference_number.trim(),
 notes:payment.notes,
 updated_at:new Date().toISOString()
 };

 await perform(
 ()=>paymentId
 ?supabase.from('financial_payments')
 .update(payload)
 .eq('id',paymentId)
 .eq('project_id',projectId)
 .eq('user_id',userId)
 :supabase.from('financial_payments').insert(payload),

 paymentId?'Payment updated.':'Payment recorded.',

 ()=>{
 setPayment(emptyPayment());
 setPaymentId(null);
 setShowPayment(false);
 }

 );

 }

 async function deleteInvoice(i:Invoice){

 if(payments.some(p=>p.invoice_id===i.id)){
 setError('Delete linked payments before deleting this invoice.');
 return;
 }

 if(i.status==='approved'){
 setError('Change the invoice status before deleting it.');
 return;
 }

 if(!confirm(`Delete invoice ${i.invoice_number}?`))return;

 await perform(
 ()=>supabase.from('financial_invoices')
 .delete()
 .eq('id',i.id)
 .eq('project_id',projectId)
 .eq('user_id',userId),
 'Invoice deleted.'
 );

 }

 async function deletePayment(p:Payment){

 if(!confirm(
 `Delete payment of ${money(p.amount)}?`
 ))return;

 await perform(
 ()=>supabase.from('financial_payments')
 .delete()
 .eq('id',p.id)
 .eq('project_id',projectId)
 .eq('user_id',userId),
 'Payment deleted.'
 );

 }

 async function releaseRetainage(i:Invoice){

 if(i.status!=='approved'||heldFor(i)<=0)return;

 if(!committedContracts.some(c=>c.id===i.contract_id)){
 setError('The related contract must be committed.');
 return;
 }

 const value=prompt(
 `Retainage available: ${money(heldFor(i))}. Enter amount to release:`,
 String(heldFor(i))
 );

 if(value===null)return;

 const amount=round(Number(value));

 if(!Number.isFinite(amount)||amount<=0||amount>heldFor(i)){
 setError('Enter a valid retainage release amount.');
 return;
 }

 await perform(
 ()=>supabase.from('financial_invoices')
 .update({
 retainage_released:round(num(i.retainage_released)+amount),
 updated_at:new Date().toISOString()
 })
 .eq('id',i.id)
 .eq('project_id',projectId)
 .eq('user_id',userId),
 'Retainage released. Record the payment separately.'
 );

 }

 function exportCSV(){

 const escape=(v:unknown)=>{
 let s=String(v??'');
 if(/^[=+\-@\t\r]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
 };

 const rows=[
 [
 'Invoice',
 'Contract',
 'Contractor',
 'Invoice Date',
 'Due Date',
 'Status',
 'Amount USD',
 'Retainage Held USD',
 'Paid USD',
 'Payable Balance USD',
 'Total Outstanding USD'
 ],
 ...invoices.map(i=>[
 i.invoice_number,
 contractName(i.contract_id),
 contractorName(i.contract_id),
 i.invoice_date,
 i.due_date||'',
 i.status,
 i.amount,
 heldFor(i),
 paidFor(i.id),
 i.status==='approved'?dueFor(i):0,
 i.status==='approved'?balanceFor(i):0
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
 a.download=`${projectName.replace(/[^a-zA-Z0-9-]/g,'_')}-invoices.csv`;

 document.body.appendChild(a);
 a.click();
 a.remove();

 setTimeout(()=>URL.revokeObjectURL(url),1000);

 }

 function exportPayments(){

 const escape=(v:unknown)=>{
 let s=String(v??'');
 if(/^[=+\-@\t\r]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
 };

 const rows=[
 ['Payment Date','Invoice','Contract','Amount USD','Method','Reference'],
 ...payments.map(p=>{

 const i=invoices.find(x=>x.id===p.invoice_id);

 return [
 p.payment_date,
 i?.invoice_number||'',
 i?contractName(i.contract_id):'',
 p.amount,
 p.payment_method,
 p.reference_number
 ];

 })
 ];

 const csv=rows.map(r=>r.map(escape).join(',')).join('\n');

 const url=URL.createObjectURL(
 new Blob(['\uFEFF'+csv],{
 type:'text/csv;charset=utf-8;'
 })
 );

 const a=document.createElement('a');

 a.href=url;
 a.download=`${projectName.replace(/[^a-zA-Z0-9-]/g,'_')}-payments.csv`;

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
 <div className="iv-kpi">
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
 <label className="iv-field">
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

 const line=(
 label:string,
 value:string,
 color='#092744'
 )=>
 <div className="iv-line">
 <span>{label}</span>
 <b style={{color}}>{value}</b>
 </div>;

 const tag=(status:string)=>
 <span className={`iv-tag iv-${status}`}>
 {status.replace(/_/g,' ')}
 </span>;

 function invoiceStatus(i:Invoice){

 if(i.status!=='approved')return i.status;

 if(balanceFor(i)<=0)return 'paid';

 if(i.due_date&&i.due_date<today()&&dueFor(i)>0){
 return 'overdue';
 }

 if(dueFor(i)<=0&&heldFor(i)>0){
 return 'retained';
 }

 if(paidFor(i.id)>0)return 'partial';

 return 'approved';

 }

 const filteredInvoices=invoices.filter(i=>{

 const status=invoiceStatus(i);

 return (
 filter==='all'||
 filter===i.status||
 filter===status
 )&&(
 `${i.invoice_number} ${i.description} ${contractName(i.contract_id)} ${contractorName(i.contract_id)}`
 .toLowerCase().includes(search.toLowerCase())
 );

 });

 return <div className="iv">

 <style>{`

 .iv{
 color:#092744;
 min-width:0;
 margin:18px 0;
 font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
 }

 .iv *{box-sizing:border-box}

 .iv h2,.iv h3,.iv p{margin-top:0}

 .iv .iv-header{
 display:flex;
 align-items:center;
 justify-content:space-between;
 flex-wrap:wrap;
 gap:12px;
 margin-bottom:20px;
 }

 .iv .iv-header h2{
 font-size:clamp(23px,4vw,32px);
 letter-spacing:-1px;
 margin:5px 0;
 }

 .iv .iv-eyebrow{
 font-size:10px;
 font-weight:800;
 letter-spacing:1.7px;
 color:#007aff;
 }

 .iv .iv-muted{
 font-size:12px;
 color:#718096;
 }

 .iv .iv-tabs{
 display:flex;
 gap:7px;
 overflow-x:auto;
 background:#edf2f7;
 border-radius:14px;
 padding:5px;
 margin-bottom:18px;
 }

 .iv button{
 border:0;
 border-radius:10px;
 padding:11px 15px;
 font-size:13px;
 font-weight:700;
 cursor:pointer;
 background:#007aff;
 color:white;
 }

 .iv button:disabled{
 opacity:.5;
 cursor:not-allowed;
 }

 .iv .iv-tabs button{
 flex:1;
 white-space:nowrap;
 background:transparent;
 color:#64748b;
 }

 .iv .iv-tabs button.active{
 background:white;
 color:#007aff;
 box-shadow:0 2px 9px #09274412;
 }

 .iv .iv-secondary{
 background:#eaf3ff;
 color:#007aff;
 }

 .iv .iv-danger{
 background:#fff0f0;
 color:#c62828;
 }

 .iv .iv-green{
 background:#e5f7ed;
 color:#138b46;
 }

 .iv .iv-hero{
 padding:26px;
 border-radius:24px;
 background:linear-gradient(130deg,#092744,#164c75);
 color:white;
 margin-bottom:16px;
 box-shadow:0 10px 28px #09274418;
 }

 .iv .iv-hero small{
 color:#b9d3e9;
 font-size:12px;
 display:block;
 }

 .iv .iv-hero h2{
 font-size:clamp(30px,6vw,48px);
 letter-spacing:-1.5px;
 margin:10px 0;
 overflow-wrap:anywhere;
 }

 .iv .iv-hero-grid{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:20px;
 border-top:1px solid #ffffff26;
 padding-top:18px;
 margin-top:20px;
 }

 .iv .iv-hero-grid strong{
 display:block;
 font-size:clamp(17px,3vw,24px);
 margin-top:7px;
 overflow-wrap:anywhere;
 }

 .iv .iv-grid{
 display:grid;
 grid-template-columns:repeat(4,minmax(0,1fr));
 gap:12px;
 margin-bottom:16px;
 }

 .iv .iv-kpi,.iv .iv-panel{
 border:1px solid #e2e8f0;
 background:white;
 border-radius:18px;
 padding:18px;
 min-width:0;
 box-shadow:0 4px 16px #09274405;
 }

 .iv .iv-kpi small{
 display:block;
 font-size:12px;
 color:#718096;
 }

 .iv .iv-kpi strong{
 display:block;
 font-size:clamp(18px,3vw,26px);
 letter-spacing:-.6px;
 margin:9px 0;
 overflow-wrap:anywhere;
 }

 .iv .iv-kpi span{
 font-size:11px;
 color:#718096;
 }

 .iv .iv-panel{
 margin-bottom:16px;
 }

 .iv h3{
 font-size:17px;
 letter-spacing:-.3px;
 margin-bottom:15px;
 }

 .iv .iv-two{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:14px;
 }

 .iv .iv-form{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:13px;
 align-items:end;
 }

 .iv .iv-field{
 display:block;
 min-width:0;
 }

 .iv .iv-field span{
 display:block;
 font-size:12px;
 font-weight:700;
 color:#64748b;
 margin-bottom:6px;
 }

 .iv input,.iv select,.iv textarea{
 width:100%;
 min-width:0;
 border:1px solid #dbe5ef;
 border-radius:10px;
 padding:12px;
 background:#fbfdff;
 color:#092744;
 font-size:16px;
 }

 .iv textarea{
 min-height:85px;
 resize:vertical;
 }

 .iv .iv-full{
 grid-column:1/-1;
 }

 .iv .iv-actions{
 display:flex;
 align-items:center;
 gap:8px;
 flex-wrap:wrap;
 }

 .iv .iv-line{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:12px;
 padding:12px 0;
 font-size:13px;
 border-bottom:1px solid #edf2f7;
 }

 .iv .iv-line b{
 text-align:right;
 overflow-wrap:anywhere;
 }

 .iv .iv-progress{
 height:10px;
 background:#e8eef5;
 border-radius:20px;
 overflow:hidden;
 margin:12px 0;
 }

 .iv .iv-progress div{
 height:100%;
 border-radius:20px;
 transition:width .3s;
 }

 .iv .iv-tag{
 display:inline-block;
 padding:6px 10px;
 border-radius:20px;
 background:#edf2f7;
 color:#64748b;
 font-size:11px;
 font-weight:700;
 text-transform:capitalize;
 }

 .iv .iv-approved,.iv .iv-paid{
 background:#e5f7ed;
 color:#138b46;
 }

 .iv .iv-pending,.iv .iv-partial,.iv .iv-retained{
 background:#fff4dd;
 color:#b77900;
 }

 .iv .iv-overdue,.iv .iv-rejected,.iv .iv-cancelled{
 background:#fff0f0;
 color:#c62828;
 }

 .iv .iv-alert{
 padding:13px;
 background:#fff7e7;
 color:#946200;
 border-radius:12px;
 font-size:13px;
 margin-bottom:14px;
 }

 .iv .iv-error{
 padding:13px;
 background:#fff0f0;
 color:#b42318;
 border-radius:12px;
 margin-bottom:14px;
 }

 .iv .iv-notice{
 padding:13px;
 background:#eaf8ef;
 color:#168044;
 border-radius:12px;
 margin-bottom:14px;
 }

 .iv .iv-record{
 display:flex;
 align-items:center;
 justify-content:space-between;
 flex-wrap:wrap;
 gap:12px;
 padding:14px 0;
 border-bottom:1px solid #edf2f7;
 }

 .iv .iv-record-info{
 flex:1;
 min-width:120px;
 overflow-wrap:anywhere;
 }

 .iv .iv-record-info small{
 display:block;
 font-size:12px;
 color:#718096;
 margin-top:5px;
 }

 .iv .iv-amount{
 font-size:clamp(24px,5vw,34px);
 font-weight:800;
 letter-spacing:-.7px;
 margin:14px 0;
 overflow-wrap:anywhere;
 }

 .iv .iv-card-header{
 display:flex;
 justify-content:space-between;
 align-items:flex-start;
 gap:10px;
 margin-bottom:10px;
 }

 @media(max-width:900px){
 .iv .iv-grid{
 grid-template-columns:repeat(2,minmax(0,1fr));
 }
 }

 @media(max-width:650px){
 .iv .iv-two{
 grid-template-columns:1fr;
 }
 .iv .iv-hero{
 padding:20px;
 }
 .iv .iv-kpi,.iv .iv-panel{
 padding:15px;
 }
 .iv .iv-tabs button{
 flex:none;
 }
 .iv .iv-grid{
 gap:9px;
 }
 }

 @media(max-width:420px){
 .iv .iv-form{
 grid-template-columns:1fr;
 }
 }

 `}</style>

 <header className="iv-header">

 <div>
 <span className="iv-eyebrow">
 BUILDPILOT FINANCE
 </span>

 <h2>Invoices & Payments</h2>

 <span className="iv-muted">
 {projectName} · USD
 </span>
 </div>

 <button
 className="iv-secondary"
 disabled={busy||loading}
 onClick={()=>void refresh()}>
 ↻ Refresh
 </button>

 </header>

 <nav className="iv-tabs">

 {tabs.map(t=>
 <button
 key={t.id}
 className={tab===t.id?'active':''}
 onClick={()=>setTab(t.id)}>
 {t.icon} {t.name}
 </button>
 )}

 </nav>

 {error&&
 <div role="alert" className="iv-error">
 {error}
 </div>}

 {notice&&
 <div role="status" className="iv-notice">
 {notice}
 </div>}

 {loading?<div className="iv-panel">
 Loading financial records...
 </div>:<>

 {integrityWarnings.map(w=>
 <div key={w} className="iv-alert">
 {w}
 </div>
 )}

 {tab==='overview'&&<>

 <div className="iv-hero">

 <small>TOTAL CONTRACT PAYMENTS</small>

 <h2 style={{color:'#86efac'}}>
 {money(totalPaid)}
 </h2>

 <small>
 {progress.toFixed(1)}% of committed contract value
 </small>

 <div className="iv-hero-grid">

 <div>
 <small>Committed Contracts</small>
 <strong>{money(totalCommitted)}</strong>
 </div>

 <div>
 <small>Approved Invoices</small>
 <strong>{money(totalInvoiced)}</strong>
 </div>

 <div>
 <small>Outstanding Invoices</small>
 <strong>{money(totalOutstanding)}</strong>
 </div>

 <div>
 <small>Remaining Contract Balance</small>
 <strong>{money(remainingContract)}</strong>
 </div>

 </div>

 </div>

 <div className="iv-grid">

 {kpi(
 'Payable Now',
 money(totalDue),
 'Excludes held retainage',
 '#007aff'
 )}

 {kpi(
 'Overdue',
 money(overdueAmount),
 `${overdueInvoices.length} overdue invoices`,
 '#dc2626'
 )}

 {kpi(
 'Retainage Held',
 money(totalRetainage),
 'Not yet released',
 '#d97706'
 )}

 {kpi(
 'Not Yet Invoiced',
 money(notInvoiced),
 'Remaining approved contract value',
 '#7c3aed'
 )}

 </div>

 <section className="iv-panel">

 <h3>Quick Actions</h3>

 <div className="iv-actions">

 <button onClick={newInvoice}>
 + New Invoice
 </button>

 <button
 className="iv-secondary"
 onClick={()=>newPayment()}>
 + Record Payment
 </button>

 <button
 className="iv-secondary"
 onClick={()=>setTab('retainage')}>
 Retainage
 </button>

 <button
 className="iv-secondary"
 onClick={exportCSV}>
 Export Invoices
 </button>

 <button
 className="iv-secondary"
 onClick={exportPayments}>
 Export Payments
 </button>

 </div>

 </section>

 <section className="iv-panel">

 <h3>Payment Progress</h3>

 <div style={{fontSize:32,fontWeight:800}}>
 {progress.toFixed(1)}%
 </div>

 <div className="iv-progress">

 <div style={{
 width:`${Math.max(0,Math.min(100,progress))}%`,
 background:'#16a34a'
 }}/>

 </div>

 {line('Committed Value',money(totalCommitted))}
 {line('Approved Invoices',money(totalInvoiced))}
 {line('Total Paid',money(totalPaid),'#059669')}
 {line('Payable Balance',money(totalDue),'#d97706')}
 {line('Retainage Held',money(totalRetainage))}
 {line('Not Yet Invoiced',money(notInvoiced))}
 {line('Remaining Contract Balance',money(remainingContract))}

 </section>

 <section className="iv-panel">

 <h3>Pending Approval</h3>

 {line('Pending Invoices',String(pendingInvoices.length))}
 {line('Pending Amount',money(pendingAmount),'#d97706')}

 </section>

 <section className="iv-panel">

 <h3>Overdue Invoices</h3>

 {!overdueInvoices.length&&
 <p className="iv-muted">
 No overdue invoices.
 </p>}

 {overdueInvoices.map(i=>
 <div key={i.id} className="iv-record">

 <div className="iv-record-info">
 <b>{i.invoice_number}</b>
 <small>
 {contractorName(i.contract_id)} · Due {i.due_date}
 </small>
 </div>

 <b style={{color:'#dc2626'}}>
 {money(dueFor(i))}
 </b>

 <button
 className="iv-secondary"
 onClick={()=>newPayment(i.id)}>
 Pay
 </button>

 </div>
 )}

 </section>

 <section className="iv-panel">

 <h3>Contract Payment Summary</h3>

 {!committedContracts.length&&
 <p className="iv-muted">
 No committed contracts yet.
 </p>}

 {committedContracts.map(c=>{

 const list=approvedInvoices.filter(
 i=>i.contract_id===c.id
 );

 const value=revisedValue(c);

 const invoiced=round(
 list.reduce((sum,i)=>sum+num(i.amount),0)
 );

 const paid=round(
 list.reduce((sum,i)=>sum+paidFor(i.id),0)
 );

 const due=round(
 list.reduce((sum,i)=>sum+dueFor(i),0)
 );

 const held=round(
 list.reduce((sum,i)=>sum+heldFor(i),0)
 );

 return <div key={c.id}
 style={{
 padding:'18px 0',
 borderBottom:'1px solid #edf2f7'
 }}>

 <h3 style={{marginBottom:5}}>
 {c.title}
 </h3>

 <span className="iv-muted">
 {contractorName(c.id)}
 </span>

 <div className="iv-progress">

 <div style={{
 width:`${value>0?Math.max(0,Math.min(100,paid/value*100)):0}%`,
 background:'#16a34a'
 }}/>

 </div>

 {line('Contract Value',money(value))}
 {line('Invoiced',money(invoiced))}
 {line('Paid',money(paid),'#059669')}
 {line('Payable Balance',money(due),'#d97706')}
 {line('Retainage Held',money(held))}
 {line('Not Yet Invoiced',money(value-invoiced))}
 {line('Remaining Balance',money(value-paid))}

 </div>;

 })}

 </section>

 <div className="iv-alert">
 Payments are tracked separately from recorded expenses.
 Do not enter the same payment twice when preparing financial reports.
 Automatic expense reconciliation is not yet enabled.
 </div>

 </>}

 {tab==='invoices'&&<>

 <div className="iv-grid">

 {kpi(
 'Total Invoices',
 String(invoices.length),
 'All invoice statuses'
 )}

 {kpi(
 'Approved Amount',
 money(totalInvoiced),
 'Gross invoice value',
 '#007aff'
 )}

 {kpi(
 'Outstanding',
 money(totalOutstanding),
 'Includes held retainage',
 '#d97706'
 )}

 {kpi(
 'Overdue',
 money(overdueAmount),
 'Past due payable amount',
 '#dc2626'
 )}

 </div>

 <section className="iv-panel">

 <div className="iv-card-header">

 <h3>Project Invoices</h3>

 <button onClick={newInvoice}>
 + New Invoice
 </button>

 </div>

 <div className="iv-form">

 <input
 placeholder="Search invoices..."
 value={search}
 onChange={e=>setSearch(e.target.value)}
 />

 <select
 value={filter}
 onChange={e=>setFilter(e.target.value)}>

 <option value="all">All Statuses</option>

 {[
 ...statuses,
 'paid',
 'partial',
 'overdue',
 'retained'
 ].map(s=>
 <option key={s} value={s}>
 {s.charAt(0).toUpperCase()+s.slice(1)}
 </option>
 )}

 </select>

 </div>

 </section>

 {showInvoice&&

 <section className="iv-panel">

 <h3>{invoiceId?'Edit Invoice':'New Invoice'}</h3>

 <form className="iv-form" onSubmit={saveInvoice}>

 <label className="iv-field iv-full">

 <span>Contract</span>

 <select
 required
 value={invoice.contract_id}
 onChange={e=>setInvoice({
 ...invoice,
 contract_id:e.target.value
 })}>

 <option value="">Select contract</option>

 {contracts.map(c=>
 <option key={c.id} value={c.id}>
 {c.title} · {contractorName(c.id)} · {money(revisedValue(c))}
 </option>
 )}

 </select>

 </label>

 {selectedContract&&
 <div className="iv-alert iv-full">
 Available for approved invoices: {money(availableToInvoice)}
 </div>}

 {field(
 'Invoice Number',
 invoice.invoice_number,
 v=>setInvoice({...invoice,invoice_number:v}),
 'text',
 true
 )}

 {field(
 'Description',
 invoice.description,
 v=>setInvoice({...invoice,description:v})
 )}

 {field(
 'Invoice Date',
 invoice.invoice_date,
 v=>setInvoice({...invoice,invoice_date:v}),
 'date',
 true
 )}

 {field(
 'Due Date',
 invoice.due_date,
 v=>setInvoice({...invoice,due_date:v}),
 'date'
 )}

 {field(
 'Gross Invoice Amount (USD)',
 invoice.amount,
 v=>setInvoice({...invoice,amount:v}),
 'number',
 true
 )}

 {field(
 'Retainage Amount (USD)',
 invoice.retainage_amount,
 v=>setInvoice({...invoice,retainage_amount:v}),
 'number'
 )}

 <div className="iv-actions iv-full">

 <button
 type="button"
 className="iv-secondary"
 onClick={()=>setInvoice({
 ...invoice,
 retainage_amount:String(round(num(invoice.amount)*.05))
 })}>
 5% Retainage
 </button>

 <button
 type="button"
 className="iv-secondary"
 onClick={()=>setInvoice({
 ...invoice,
 retainage_amount:String(round(num(invoice.amount)*.10))
 })}>
 10% Retainage
 </button>

 <button
 type="button"
 className="iv-secondary"
 onClick={()=>setInvoice({
 ...invoice,
 retainage_amount:'0'
 })}>
 No Retainage
 </button>

 </div>

 {field(
 'Retainage Released (USD)',
 invoice.retainage_released,
 v=>setInvoice({...invoice,retainage_released:v}),
 'number'
 )}

 <label className="iv-field">

 <span>Status</span>

 <select
 value={invoice.status}
 onChange={e=>setInvoice({
 ...invoice,
 status:e.target.value
 })}>

 {statuses.map(s=>
 <option key={s} value={s}>
 {s.charAt(0).toUpperCase()+s.slice(1)}
 </option>
 )}

 </select>

 </label>

 <div className="iv-panel iv-full"
 style={{background:'#f8fbff',marginBottom:0}}>

 <span className="iv-muted">
 Net Payable Amount
 </span>

 <div className="iv-amount"
 style={{color:'#007aff'}}>
 {money(invoiceNet)}
 </div>

 </div>

 <label className="iv-field iv-full">

 <span>Notes</span>

 <textarea
 value={invoice.notes}
 onChange={e=>setInvoice({
 ...invoice,
 notes:e.target.value
 })}/>

 </label>

 <div className="iv-actions iv-full">

 <button disabled={busy}>
 {invoiceId?'Update Invoice':'Save Invoice'}
 </button>

 <button
 type="button"
 className="iv-secondary"
 onClick={()=>{
 setShowInvoice(false);
 setInvoiceId(null);
 setInvoice(emptyInvoice());
 }}>
 Cancel
 </button>

 </div>

 </form>

 </section>}

 <div className="iv-two">

 {filteredInvoices.map(i=>

 <section key={i.id} className="iv-panel">

 <div className="iv-card-header">

 <div>

 <small className="iv-muted">
 INVOICE #{i.invoice_number}
 </small>

 <h3 style={{margin:'8px 0'}}>
 {i.description||contractName(i.contract_id)}
 </h3>

 <span className="iv-muted">
 {contractorName(i.contract_id)} · {contractName(i.contract_id)}
 </span>

 </div>

 {tag(invoiceStatus(i))}

 </div>

 <small className="iv-muted">
 GROSS INVOICE AMOUNT
 </small>

 <div className="iv-amount">
 {money(i.amount)}
 </div>

 {line('Invoice Date',i.invoice_date)}
 {line('Due Date',i.due_date||'Not entered')}
 {line('Retainage Held',money(heldFor(i)))}
 {line('Retainage Released',money(i.retainage_released))}
 {line('Net Payable',money(payableFor(i)))}
 {line('Total Paid',money(paidFor(i.id)),'#059669')}

 {i.status==='approved'&&<>

 {line('Payable Balance',money(dueFor(i)),'#d97706')}

 {line('Total Outstanding',money(balanceFor(i)))}

 </>}

 <div className="iv-progress">

 <div style={{
 width:`${num(i.amount)>0?Math.min(100,paidFor(i.id)/num(i.amount)*100):0}%`,
 background:'#16a34a'
 }}/>

 </div>

 {i.notes&&
 <p className="iv-muted">
 {i.notes}
 </p>}

 <div className="iv-actions">

 {i.status==='approved'&&dueFor(i)>0&&
 <button onClick={()=>newPayment(i.id)}>
 Record Payment
 </button>}

 <button
 className="iv-secondary"
 onClick={()=>editInvoice(i)}>
 Edit
 </button>

 <button
 className="iv-danger"
 disabled={busy}
 onClick={()=>deleteInvoice(i)}>
 Delete
 </button>

 </div>

 </section>

 )}

 </div>

 {!filteredInvoices.length&&
 <div className="iv-panel iv-muted">
 No matching invoices.
 </div>}

 </>}

 {tab==='payments'&&<>

 <div className="iv-grid">

 {kpi(
 'Total Paid',
 money(totalPaid),
 'Recorded payments',
 '#059669'
 )}

 {kpi(
 'Transactions',
 String(payments.length),
 'Payment records'
 )}

 {kpi(
 'Payable Balance',
 money(totalDue),
 'Approved invoices',
 '#d97706'
 )}

 {kpi(
 'Retainage Held',
 money(totalRetainage),
 'Not currently payable'
 )}

 </div>

 <section className="iv-panel">

 <div className="iv-card-header">

 <h3>Payment Management</h3>

 <button onClick={()=>newPayment()}>
 + Record Payment
 </button>

 </div>

 <button
 className="iv-secondary"
 onClick={exportPayments}>
 Export Payment History
 </button>

 </section>

 {showPayment&&

 <section className="iv-panel">

 <h3>{paymentId?'Edit Payment':'Record Payment'}</h3>

 <form className="iv-form" onSubmit={savePayment}>

 <label className="iv-field iv-full">

 <span>Invoice</span>

 <select
 required
 value={payment.invoice_id}
 onChange={e=>setPayment({
 ...payment,
 invoice_id:e.target.value
 })}>

 <option value="">Select approved invoice</option>

 {approvedInvoices.filter(i=>
 dueFor(i)>0||i.id===payment.invoice_id
 ).map(i=>
 <option key={i.id} value={i.id}>
 #{i.invoice_number} · {contractName(i.contract_id)} · {money(dueFor(i))} due
 </option>
 )}

 </select>

 </label>

 {selectedInvoice&&

 <div className="iv-panel iv-full"
 style={{background:'#f8fbff',marginBottom:0}}>

 <span className="iv-muted">
 Available to Pay
 </span>

 <div className="iv-amount"
 style={{color:'#007aff'}}>
 {money(availableToPay)}
 </div>

 <button
 type="button"
 className="iv-secondary"
 onClick={()=>setPayment({
 ...payment,
 amount:String(Math.max(0,availableToPay))
 })}>
 Pay Full Available Balance
 </button>

 </div>}

 {field(
 'Payment Amount (USD)',
 payment.amount,
 v=>setPayment({...payment,amount:v}),
 'number',
 true
 )}

 {field(
 'Payment Date',
 payment.payment_date,
 v=>setPayment({...payment,payment_date:v}),
 'date',
 true
 )}

 <label className="iv-field">

 <span>Payment Method</span>

 <select
 value={payment.payment_method}
 onChange={e=>setPayment({
 ...payment,
 payment_method:e.target.value
 })}>

 {methods.map(m=>
 <option key={m} value={m}>
 {m==='ach'?'ACH':
 m==='credit_card'?'Credit Card':
 m.charAt(0).toUpperCase()+m.slice(1)}
 </option>
 )}

 </select>

 </label>

 {field(
 'Reference / Check Number',
 payment.reference_number,
 v=>setPayment({
 ...payment,
 reference_number:v
 })
 )}

 <label className="iv-field iv-full">

 <span>Notes</span>

 <textarea
 value={payment.notes}
 onChange={e=>setPayment({
 ...payment,
 notes:e.target.value
 })}/>

 </label>

 <div className="iv-actions iv-full">

 <button disabled={busy}>
 {paymentId?'Update Payment':'Save Payment'}
 </button>

 <button
 type="button"
 className="iv-secondary"
 onClick={()=>{
 setShowPayment(false);
 setPaymentId(null);
 setPayment(emptyPayment());
 }}>
 Cancel
 </button>

 </div>

 </form>

 </section>}

 <section className="iv-panel">

 <h3>Payment History</h3>

 {!payments.length&&
 <p className="iv-muted">
 No payments recorded.
 </p>}

 {payments.map(p=>{

 const i=invoices.find(x=>x.id===p.invoice_id);

 return <div className="iv-record" key={p.id}>

 <div className="iv-record-info">

 <b>
 {i?contractorName(i.contract_id):'Unknown contractor'}
 </b>

 <small>
 Invoice #{i?.invoice_number||'—'} · {p.payment_date}
 </small>

 <small>
 {p.payment_method.replace(/_/g,' ').toUpperCase()}
 {p.reference_number?` · Ref: ${p.reference_number}`:''}
 </small>

 </div>

 <b style={{color:'#059669'}}>
 {money(p.amount)}
 </b>

 <div className="iv-actions">

 <button
 className="iv-secondary"
 onClick={()=>editPayment(p)}>
 Edit
 </button>

 <button
 className="iv-danger"
 disabled={busy}
 onClick={()=>deletePayment(p)}>
 Delete
 </button>

 </div>

 </div>;

 })}

 </section>

 </>}

 {tab==='retainage'&&<>

 <div className="iv-hero">

 <small>TOTAL RETAINAGE HELD</small>

 <h2 style={{color:'#fcd34d'}}>
 {money(totalRetainage)}
 </h2>

 <small>
 Contract funds not yet released
 </small>

 <div className="iv-hero-grid">

 <div>
 <small>Total Retained</small>
 <strong>
 {money(approvedInvoices.reduce(
 (sum,i)=>sum+num(i.retainage_amount),0
 ))}
 </strong>
 </div>

 <div>
 <small>Total Released</small>
 <strong>{money(releasedTotal)}</strong>
 </div>

 </div>

 </div>

 <div className="iv-alert">
 Releasing retainage makes the amount payable.
 It does not record a payment or transfer money.
 </div>

 <section className="iv-panel">

 <h3>Retainage Management</h3>

 {!approvedInvoices.some(i=>num(i.retainage_amount)>0)&&
 <p className="iv-muted">
 No retainage recorded.
 </p>}

 {approvedInvoices.filter(i=>
 num(i.retainage_amount)>0
 ).map(i=>

 <div key={i.id}
 style={{
 padding:'18px 0',
 borderBottom:'1px solid #edf2f7'
 }}>

 <div className="iv-card-header">

 <div>

 <h3 style={{marginBottom:5}}>
 Invoice #{i.invoice_number}
 </h3>

 <span className="iv-muted">
 {contractorName(i.contract_id)} · {contractName(i.contract_id)}
 </span>

 </div>

 {tag(heldFor(i)>0?'retained':'released')}

 </div>

 {line('Original Retainage',money(i.retainage_amount))}
 {line('Released',money(i.retainage_released),'#059669')}
 {line('Still Held',money(heldFor(i)),'#d97706')}
 {line('Current Payable Balance',money(dueFor(i)))}

 <div className="iv-progress">

 <div style={{
 width:`${num(i.retainage_amount)>0?Math.min(100,num(i.retainage_released)/num(i.retainage_amount)*100):0}%`,
 background:'#16a34a'
 }}/>

 </div>

 <div className="iv-actions">

 {heldFor(i)>0&&
 <button
 className="iv-green"
 disabled={busy}
 onClick={()=>releaseRetainage(i)}>
 Release Retainage
 </button>}

 {dueFor(i)>0&&
 <button
 className="iv-secondary"
 onClick={()=>newPayment(i.id)}>
 Record Payment
 </button>}

 </div>

 </div>

 )}

 </section>

 </>}

 </>}

 </div>;

}
