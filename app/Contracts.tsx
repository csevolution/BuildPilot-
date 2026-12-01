
"use client";

import {useCallback,useEffect,useState} from "react";
import type {FormEvent} from "react";
import {supabase} from "../lib/supabase";

type Contractor={
 id:string;
 company_name:string;
 contact_name:string;
 trade:string;
 phone:string;
 email:string;
 address:string;
 insurance_expiration:string|null;
 license_number:string;
 notes:string;
};

type Contract={
 id:string;
 contractor_id:string;
 contract_number:string;
 title:string;
 category:string;
 phase:string;
 description:string;
 original_amount:number;
 contract_date:string|null;
 start_date:string|null;
 end_date:string|null;
 status:string;
 notes:string;
};

type ChangeOrder={
 id:string;
 contract_id:string;
 change_order_number:string;
 title:string;
 description:string;
 amount:number;
 requested_date:string;
 approved_date:string|null;
 status:string;
 notes:string;
};

type Tab="overview"|"contractors"|"contracts"|"changes";

const money=(v:number)=>Number(v||0).toLocaleString("en-US",{
 style:"currency",
 currency:"USD"
});

const num=(v:unknown)=>Number(v)||0;

const today=()=>{
 const d=new Date();
 return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};

const label=(s:string)=>s.replace(/_/g," ").replace(/\b\w/g,c=>c.toUpperCase());

const trades=[
 "General Contractor",
 "Demolition",
 "Excavation",
 "Foundation & Concrete",
 "Framing",
 "Roofing",
 "Siding",
 "Windows & Doors",
 "Plumbing",
 "Electrical",
 "HVAC",
 "Insulation",
 "Drywall",
 "Painting",
 "Flooring",
 "Kitchen Cabinets",
 "Countertops",
 "Tile",
 "Finish Carpentry",
 "Landscaping",
 "Architecture",
 "Engineering",
 "Supplier",
 "Other"
];

const phases=[
 "General",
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
 "Inspections & Completion",
 "Sales & Closing"
];

const categories=[
 "Subcontractors",
 "Materials",
 "Labor",
 "Equipment",
 "Permits",
 "Demolition",
 "Sitework",
 "Foundation",
 "Framing",
 "Roofing",
 "Windows & Doors",
 "Plumbing",
 "Electrical",
 "HVAC",
 "Insulation",
 "Drywall",
 "Flooring",
 "Kitchen",
 "Bathrooms",
 "Interior Finishes",
 "Landscaping",
 "Architecture & Engineering",
 "Other"
];

const contractStatuses=[
 "draft",
 "pending",
 "approved",
 "active",
 "completed",
 "cancelled"
];

const changeStatuses=[
 "draft",
 "pending",
 "approved",
 "rejected",
 "cancelled"
];

const blankContractor={
 company_name:"",
 contact_name:"",
 trade:"General Contractor",
 phone:"",
 email:"",
 address:"",
 insurance_expiration:"",
 license_number:"",
 notes:""
};

const blankContract=()=>({
 contractor_id:"",
 contract_number:"",
 title:"",
 category:"Subcontractors",
 phase:"General",
 description:"",
 original_amount:"",
 contract_date:today(),
 start_date:"",
 end_date:"",
 status:"draft",
 notes:""
});

const blankChange=()=>({
 contract_id:"",
 change_order_number:"",
 title:"",
 description:"",
 amount:"",
 requested_date:today(),
 approved_date:"",
 status:"pending",
 notes:""
});

export default function Contracts({
 projectId,
 userId,
 projectName="Project"
}:{
 projectId:string;
 userId:string;
 projectName?:string;
}){

 const [tab,setTab]=useState<Tab>("overview");

 const [contractors,setContractors]=useState<Contractor[]>([]);
 const [contracts,setContracts]=useState<Contract[]>([]);
 const [changes,setChanges]=useState<ChangeOrder[]>([]);

 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");

 const [contractor,setContractor]=useState(blankContractor);
 const [contract,setContract]=useState(blankContract);
 const [change,setChange]=useState(blankChange);

 const [contractorId,setContractorId]=useState<string|null>(null);
 const [contractId,setContractId]=useState<string|null>(null);
 const [changeId,setChangeId]=useState<string|null>(null);

 const [search,setSearch]=useState("");
 const [filter,setFilter]=useState("all");

 const [showContractor,setShowContractor]=useState(false);
 const [showContract,setShowContract]=useState(false);
 const [showChange,setShowChange]=useState(false);

 const refresh=useCallback(async()=>{

 setLoading(true);

 try{

 const [a,b,c]=await Promise.all([

 supabase
 .from("financial_contractors")
 .select("*")
 .eq("user_id",userId)
 .order("company_name"),

 supabase
 .from("financial_contracts")
 .select("*")
 .eq("project_id",projectId)
 .eq("user_id",userId)
 .order("created_at",{ascending:false}),

 supabase
 .from("financial_change_orders")
 .select("*")
 .eq("project_id",projectId)
 .eq("user_id",userId)
 .order("created_at",{ascending:false})

 ]);

 if(a.error)throw a.error;
 if(b.error)throw b.error;
 if(c.error)throw c.error;

 setContractors(a.data||[]);
 setContracts(b.data||[]);
 setChanges(c.data||[]);
 setError("");

 return true;

 }catch(e){

 setError(
 (e as {message?:string})?.message||
 "Could not load contract records."
 );

 return false;

 }finally{

 setLoading(false);

 }

 },[projectId,userId]);

 useEffect(()=>{
 void refresh();
 },[refresh]);

 function go(t:Tab){
 setTab(t);
 setSearch("");
 setFilter("all");
 setError("");
 setNotice("");
 }

 const contractorName=(id:string)=>
 contractors.find(c=>c.id===id)?.company_name||
 "Unknown Contractor";

 const contractName=(id:string)=>
 contracts.find(c=>c.id===id)?.title||
 "Unknown Contract";

 const approvedChanges=(id:string)=>
 changes.filter(c=>
 c.contract_id===id&&c.status==="approved"
 ).reduce((n,c)=>n+num(c.amount),0);

 const pendingChanges=(id:string)=>
 changes.filter(c=>
 c.contract_id===id&&c.status==="pending"
 ).reduce((n,c)=>n+num(c.amount),0);

 const revisedAmount=(c:Contract)=>
 num(c.original_amount)+approvedChanges(c.id);

 const committed=contracts.filter(c=>
 ["approved","active","completed"].includes(c.status)
 );

 const originalTotal=committed.reduce(
 (n,c)=>n+num(c.original_amount),0
 );

 const approvedTotal=committed.reduce(
 (n,c)=>n+approvedChanges(c.id),0
 );

 const revisedTotal=originalTotal+approvedTotal;

 const pendingTotal=contracts
 .filter(c=>c.status!=="cancelled")
 .reduce((n,c)=>n+pendingChanges(c.id),0);

 const activeCount=contracts.filter(
 c=>c.status==="active"
 ).length;

 const completedCount=contracts.filter(
 c=>c.status==="completed"
 ).length;

 const expiredInsurance=contractors.filter(c=>
 c.insurance_expiration&&
 c.insurance_expiration<today()
 );

 const shownContracts=contracts.filter(c=>
 (filter==="all"||c.status===filter)&&
 `${c.title} ${c.contract_number} ${contractorName(c.contractor_id)} ${c.phase}`
 .toLowerCase().includes(search.toLowerCase())
 );

 const shownContractors=contractors.filter(c=>
 `${c.company_name} ${c.trade} ${c.contact_name}`
 .toLowerCase().includes(search.toLowerCase())
 );

 const shownChanges=changes.filter(c=>
 (filter==="all"||c.status===filter)&&
 `${c.title} ${c.change_order_number} ${contractName(c.contract_id)}`
 .toLowerCase().includes(search.toLowerCase())
 );

 async function perform(
 action:()=>PromiseLike<{error:unknown}>,
 message:string,
 reset?:()=>void
 ){

 if(busy)return;

 setBusy(true);
 setError("");
 setNotice("");

 try{

 const result=await action();

 if(result.error)throw result.error;

 reset?.();

 const loaded=await refresh();

 setNotice(
 loaded?message:
 "Record saved, but refresh failed. Please refresh manually."
 );

 }catch(e){

 setError(
 (e as {message?:string})?.message||
 "Could not save record."
 );

 }finally{

 setBusy(false);

 }

 }

 function resetContractor(){
 setContractor(blankContractor);
 setContractorId(null);
 setShowContractor(false);
 }

 function resetContract(){
 setContract(blankContract());
 setContractId(null);
 setShowContract(false);
 }

 function resetChange(){
 setChange(blankChange());
 setChangeId(null);
 setShowChange(false);
 }

 function newContractor(){
 go("contractors");
 setContractor(blankContractor);
 setContractorId(null);
 setShowContractor(true);
 }

 function newContract(){
 go("contracts");
 setContract(blankContract());
 setContractId(null);
 setShowContract(true);
 }

 function newChange(id=""){
 go("changes");
 setChange({...blankChange(),contract_id:id});
 setChangeId(null);
 setShowChange(true);
 }

 async function saveContractor(e:FormEvent){

 e.preventDefault();

 if(!contractor.company_name.trim()){
 setError("Enter a company name.");
 return;
 }

 const payload={
 ...contractor,
 company_name:contractor.company_name.trim(),
 insurance_expiration:contractor.insurance_expiration||null,
 user_id:userId,
 updated_at:new Date().toISOString()
 };

 await perform(

 ()=>contractorId
 ?supabase.from("financial_contractors")
 .update(payload)
 .eq("id",contractorId)
 .eq("user_id",userId)

 :supabase.from("financial_contractors")
 .insert(payload),

 contractorId?"Contractor updated.":"Contractor saved.",

 resetContractor

 );

 }

 async function saveContract(e:FormEvent){

 e.preventDefault();

 if(!contract.title.trim()||!contract.contractor_id){
 setError("Enter a contract title and select a contractor.");
 return;
 }

 if(!Number.isFinite(Number(contract.original_amount))||
 Number(contract.original_amount)<0){
 setError("Enter a valid contract amount.");
 return;
 }

 if(contract.start_date&&contract.end_date&&
 contract.end_date<contract.start_date){
 setError("End date cannot be before start date.");
 return;
 }

 if(contractId&&
 num(contract.original_amount)+approvedChanges(contractId)<0){
 setError("Revised contract amount cannot be negative.");
 return;
 }

 const payload={
 ...contract,
 title:contract.title.trim(),
 original_amount:num(contract.original_amount),
 contract_date:contract.contract_date||null,
 start_date:contract.start_date||null,
 end_date:contract.end_date||null,
 project_id:projectId,
 user_id:userId,
 updated_at:new Date().toISOString()
 };

 await perform(

 ()=>contractId
 ?supabase.from("financial_contracts")
 .update(payload)
 .eq("id",contractId)
 .eq("project_id",projectId)
 .eq("user_id",userId)

 :supabase.from("financial_contracts")
 .insert(payload),

 contractId?"Contract updated.":"Contract saved.",

 resetContract

 );

 }

 async function saveChange(e:FormEvent){

 e.preventDefault();

 const parent=contracts.find(c=>c.id===change.contract_id);

 if(!parent||!change.title.trim()){
 setError("Select a contract and enter a title.");
 return;
 }

 if(parent.status==="cancelled"){
 setError("Cannot add changes to a cancelled contract.");
 return;
 }

 if(!change.amount.trim()||
 !Number.isFinite(Number(change.amount))){
 setError("Enter a valid change order amount.");
 return;
 }

 const otherApproved=changes.filter(c=>
 c.contract_id===parent.id&&
 c.status==="approved"&&
 c.id!==changeId
 ).reduce((n,c)=>n+num(c.amount),0);

 const proposed=num(parent.original_amount)+
 otherApproved+
 (change.status==="approved"?num(change.amount):0);

 if(proposed<0){
 setError("Revised contract amount cannot be negative.");
 return;
 }

 const payload={
 ...change,
 title:change.title.trim(),
 amount:num(change.amount),
 approved_date:change.status==="approved"
 ?change.approved_date||today()
 :null,
 project_id:projectId,
 user_id:userId,
 updated_at:new Date().toISOString()
 };

 await perform(

 ()=>changeId
 ?supabase.from("financial_change_orders")
 .update(payload)
 .eq("id",changeId)
 .eq("project_id",projectId)
 .eq("user_id",userId)

 :supabase.from("financial_change_orders")
 .insert(payload),

 changeId?"Change order updated.":"Change order saved.",

 resetChange

 );

 }

 function editContractor(c:Contractor){

 go("contractors");

 setContractorId(c.id);

 setContractor({
 company_name:c.company_name,
 contact_name:c.contact_name||"",
 trade:c.trade||"Other",
 phone:c.phone||"",
 email:c.email||"",
 address:c.address||"",
 insurance_expiration:c.insurance_expiration||"",
 license_number:c.license_number||"",
 notes:c.notes||""
 });

 setShowContractor(true);

 }

 function editContract(c:Contract){

 go("contracts");

 setContractId(c.id);

 setContract({
 contractor_id:c.contractor_id,
 contract_number:c.contract_number||"",
 title:c.title,
 category:c.category,
 phase:c.phase,
 description:c.description||"",
 original_amount:String(c.original_amount),
 contract_date:c.contract_date||"",
 start_date:c.start_date||"",
 end_date:c.end_date||"",
 status:c.status,
 notes:c.notes||""
 });

 setShowContract(true);

 }

 function editChange(c:ChangeOrder){

 go("changes");

 setChangeId(c.id);

 setChange({
 contract_id:c.contract_id,
 change_order_number:c.change_order_number||"",
 title:c.title,
 description:c.description||"",
 amount:String(c.amount),
 requested_date:c.requested_date,
 approved_date:c.approved_date||"",
 status:c.status,
 notes:c.notes||""
 });

 setShowChange(true);

 }

 async function removeContractor(c:Contractor){

 if(contracts.some(x=>x.contractor_id===c.id)){
 setError("This contractor has linked contracts.");
 return;
 }

 if(!confirm(
 `Delete contractor "${c.company_name}" from your shared directory?`
 ))return;

 await perform(

 ()=>supabase.from("financial_contractors")
 .delete()
 .eq("id",c.id)
 .eq("user_id",userId),

 "Contractor deleted."

 );

 }

 async function removeContract(c:Contract){

 if(changes.some(x=>x.contract_id===c.id)){
 setError("Remove linked change orders before deleting this contract.");
 return;
 }

 if(c.status!=="draft"&&c.status!=="cancelled"){
 setError("Only draft or cancelled contracts can be deleted.");
 return;
 }

 if(!confirm(`Delete contract "${c.title}"?`))return;

 await perform(

 ()=>supabase.from("financial_contracts")
 .delete()
 .eq("id",c.id)
 .eq("project_id",projectId)
 .eq("user_id",userId),

 "Contract deleted."

 );

 }

 async function removeChange(c:ChangeOrder){

 if(c.status==="approved"){
 setError("Change the approval status before deleting this record.");
 return;
 }

 if(!confirm(`Delete change order "${c.title}"?`))return;

 await perform(

 ()=>supabase.from("financial_change_orders")
 .delete()
 .eq("id",c.id)
 .eq("project_id",projectId)
 .eq("user_id",userId),

 "Change order deleted."

 );

 }

 function exportCSV(){

 const escape=(v:unknown)=>{
 let s=String(v??"");

 if(/^[=+\-@\t\r]/.test(s))s="'"+s;

 return '"'+s.replace(/"/g,'""')+'"';
 };

 const rows=[
 [
 "Contract Number",
 "Title",
 "Contractor",
 "Phase",
 "Status",
 "Original Amount",
 "Approved Changes",
 "Revised Amount",
 "Pending Changes"
 ],
 ...contracts.map(c=>[
 c.contract_number,
 c.title,
 contractorName(c.contractor_id),
 c.phase,
 c.status,
 c.original_amount,
 approvedChanges(c.id),
 revisedAmount(c),
 pendingChanges(c.id)
 ])
 ];

 const csv=rows.map(r=>
 r.map(escape).join(",")
 ).join("\n");

 const url=URL.createObjectURL(
 new Blob(["\uFEFF"+csv],{
 type:"text/csv;charset=utf-8;"
 })
 );

 const a=document.createElement("a");

 a.href=url;
 a.download=`${projectName.replace(/[^a-zA-Z0-9-]/g,"_")}-contracts.csv`;

 document.body.appendChild(a);
 a.click();
 a.remove();

 setTimeout(()=>URL.revokeObjectURL(url),1000);

 }

 const field=(
 name:string,
 value:string,
 update:(v:string)=>void,
 type="text",
 required=false,
 negative=false
 )=>
 <label className="ct-field">
 <span>{name}</span>
 <input
 type={type}
 value={value}
 required={required}
 min={type==="number"&&!negative?0:undefined}
 step={type==="number"?"0.01":undefined}
 onChange={e=>update(e.target.value)}
 />
 </label>;

 const select=(
 name:string,
 value:string,
 options:string[],
 update:(v:string)=>void
 )=>
 <label className="ct-field">
 <span>{name}</span>
 <select value={value}
 onChange={e=>update(e.target.value)}>
 {options.map(o=>
 <option key={o} value={o}>{label(o)}</option>
 )}
 </select>
 </label>;

 const textarea=(
 name:string,
 value:string,
 update:(v:string)=>void
 )=>
 <label className="ct-field ct-full">
 <span>{name}</span>
 <textarea
 value={value}
 onChange={e=>update(e.target.value)}
 />
 </label>;

 const kpi=(
 name:string,
 value:string,
 sub:string,
 color="#092744"
 )=>
 <div className="ct-kpi">
 <small>{name}</small>
 <strong style={{color}}>{value}</strong>
 <span>{sub}</span>
 </div>;

 const badge=(status:string)=>
 <span className={"ct-badge ct-"+status}>
 {label(status)}
 </span>;

 const line=(name:string,value:string)=>
 <div className="ct-line">
 <span>{name}</span>
 <b>{value}</b>
 </div>;

 return <div className="ct">

 <style>{`

 .ct{
 color:#092744;
 margin:18px 0;
 font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
 min-width:0;
 }

 .ct *{box-sizing:border-box}

 .ct .ct-header{
 display:flex;
 justify-content:space-between;
 align-items:center;
 gap:12px;
 flex-wrap:wrap;
 margin-bottom:18px;
 }

 .ct .ct-header h2{
 font-size:clamp(23px,4vw,32px);
 letter-spacing:-1px;
 margin:5px 0;
 }

 .ct .ct-eyebrow{
 color:#007aff;
 font-size:10px;
 font-weight:800;
 letter-spacing:1.7px;
 }

 .ct .ct-muted{
 color:#718096;
 font-size:12px;
 }

 .ct button{
 border:0;
 border-radius:11px;
 padding:11px 15px;
 background:#007aff;
 color:white;
 font-weight:700;
 font-size:13px;
 cursor:pointer;
 }

 .ct button:disabled{
 opacity:.5;
 cursor:not-allowed;
 }

 .ct .ct-secondary{
 background:#eaf3ff;
 color:#007aff;
 }

 .ct .ct-danger{
 background:#fff0f0;
 color:#c62828;
 }

 .ct .ct-tabs{
 display:flex;
 overflow-x:auto;
 gap:6px;
 padding:6px;
 border-radius:15px;
 background:#edf2f7;
 margin-bottom:18px;
 }

 .ct .ct-tabs button{
 flex:1;
 background:transparent;
 color:#64748b;
 white-space:nowrap;
 }

 .ct .ct-tabs button.active{
 background:white;
 color:#007aff;
 box-shadow:0 2px 9px #09274412;
 }

 .ct .ct-hero{
 background:linear-gradient(135deg,#092744,#164c75);
 color:white;
 border-radius:23px;
 padding:25px;
 margin-bottom:16px;
 }

 .ct .ct-hero small{
 color:#bed6e9;
 font-size:12px;
 }

 .ct .ct-hero h2{
 color:white;
 font-size:clamp(29px,6vw,46px);
 margin:12px 0;
 letter-spacing:-1px;
 overflow-wrap:anywhere;
 }

 .ct .ct-hero-grid{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:20px;
 padding-top:18px;
 margin-top:20px;
 border-top:1px solid #ffffff30;
 }

 .ct .ct-hero-grid strong{
 display:block;
 font-size:clamp(16px,3vw,23px);
 margin-top:6px;
 overflow-wrap:anywhere;
 }

 .ct .ct-grid{
 display:grid;
 grid-template-columns:repeat(4,minmax(0,1fr));
 gap:12px;
 margin-bottom:16px;
 }

 .ct .ct-kpi,.ct .ct-panel{
 background:white;
 border:1px solid #e2e8f0;
 border-radius:18px;
 padding:18px;
 min-width:0;
 box-shadow:0 4px 15px #09274406;
 }

 .ct .ct-kpi small{
 display:block;
 font-size:12px;
 color:#718096;
 }

 .ct .ct-kpi strong{
 display:block;
 font-size:clamp(18px,3vw,26px);
 letter-spacing:-.5px;
 margin:9px 0;
 overflow-wrap:anywhere;
 }

 .ct .ct-kpi span{
 color:#718096;
 font-size:11px;
 }

 .ct .ct-panel{
 margin-bottom:15px;
 }

 .ct .ct-panel h3{
 margin:0 0 15px;
 font-size:18px;
 letter-spacing:-.3px;
 }

 .ct .ct-two{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:14px;
 }

 .ct .ct-form{
 display:grid;
 grid-template-columns:repeat(2,minmax(0,1fr));
 gap:14px;
 align-items:end;
 }

 .ct .ct-full{
 grid-column:1/-1;
 }

 .ct .ct-field{
 display:block;
 min-width:0;
 }

 .ct .ct-field span{
 display:block;
 font-size:12px;
 color:#64748b;
 font-weight:700;
 margin-bottom:7px;
 }

 .ct input,.ct select,.ct textarea{
 width:100%;
 min-width:0;
 padding:12px;
 border:1px solid #dbe5ef;
 border-radius:11px;
 background:#fbfdff;
 color:#092744;
 font-size:16px;
 }

 .ct textarea{
 min-height:85px;
 resize:vertical;
 }

 .ct .ct-actions{
 display:flex;
 flex-wrap:wrap;
 gap:8px;
 align-items:center;
 }

 .ct .ct-heading{
 display:flex;
 justify-content:space-between;
 align-items:center;
 gap:10px;
 flex-wrap:wrap;
 margin-bottom:15px;
 }

 .ct .ct-heading h3{
 margin:0;
 }

 .ct .ct-line{
 display:flex;
 align-items:center;
 justify-content:space-between;
 gap:12px;
 padding:12px 0;
 border-bottom:1px solid #edf2f7;
 font-size:13px;
 }

 .ct .ct-line b{
 text-align:right;
 overflow-wrap:anywhere;
 }

 .ct .ct-line:last-child{
 border-bottom:0;
 }

 .ct .ct-record{
 border:1px solid #e3ebf4;
 border-radius:15px;
 padding:15px;
 margin-top:12px;
 background:#fbfdff;
 overflow-wrap:anywhere;
 }

 .ct .ct-record h3{
 margin:0 0 7px;
 }

 .ct .ct-record .ct-actions{
 margin-top:15px;
 }

 .ct .ct-badge{
 display:inline-block;
 padding:6px 10px;
 border-radius:20px;
 background:#e9eef5;
 color:#64748b;
 font-size:11px;
 font-weight:750;
 white-space:nowrap;
 }

 .ct .ct-approved,
 .ct .ct-active,
 .ct .ct-completed{
 background:#e4f7ec;
 color:#138447;
 }

 .ct .ct-pending{
 background:#fff3db;
 color:#b7791f;
 }

 .ct .ct-rejected,
 .ct .ct-cancelled{
 background:#ffeded;
 color:#c62828;
 }

 .ct .ct-error{
 padding:13px;
 background:#fff0f0;
 color:#b42318;
 border-radius:12px;
 }

 .ct .ct-notice{
 padding:13px;
 background:#e7f8ed;
 color:#138447;
 border-radius:12px;
 }

 .ct .ct-alert{
 padding:14px;
 background:#fff7e7;
 color:#946200;
 border-radius:12px;
 margin-bottom:15px;
 font-size:13px;
 }

 .ct .ct-amount{
 font-size:25px;
 font-weight:800;
 letter-spacing:-.6px;
 margin:16px 0;
 overflow-wrap:anywhere;
 }

 .ct .ct-progress{
 height:9px;
 background:#e5edf5;
 border-radius:20px;
 overflow:hidden;
 margin:10px 0;
 }

 .ct .ct-progress i{
 display:block;
 height:100%;
 border-radius:20px;
 background:#007aff;
 }

 @media(max-width:900px){

 .ct .ct-grid{
 grid-template-columns:repeat(2,minmax(0,1fr));
 }

 }

 @media(max-width:650px){

 .ct .ct-two{
 grid-template-columns:1fr;
 }

 .ct .ct-tabs button{
 flex:none;
 }

 .ct .ct-hero{
 padding:20px;
 }

 .ct .ct-kpi,.ct .ct-panel{
 padding:15px;
 }

 .ct .ct-grid{
 gap:9px;
 }

 }

 @media(max-width:420px){

 .ct .ct-form{
 grid-template-columns:1fr;
 }

 }

 `}</style>

 <header className="ct-header">

 <div>

 <span className="ct-eyebrow">
 BUILDPILOT FINANCE
 </span>

 <h2>Contracts & Change Orders</h2>

 <span className="ct-muted">
 {projectName} · USD
 </span>

 </div>

 <button
 className="ct-secondary"
 disabled={loading||busy}
 onClick={()=>void refresh()}>
 ↻ Refresh
 </button>

 </header>

 <nav className="ct-tabs">

 {([
 ["overview","◫ Overview"],
 ["contractors","♙ Contractors"],
 ["contracts","▤ Contracts"],
 ["changes","＋ Change Orders"]
 ] as const).map(([id,name])=>

 <button
 key={id}
 className={tab===id?"active":""}
 onClick={()=>go(id)}>
 {name}
 </button>

 )}

 </nav>

 {error&&<p className="ct-error" role="alert">
 {error}
 </p>}

 {notice&&<p className="ct-notice" role="status">
 {notice}
 </p>}

 {loading?<section className="ct-panel">
 Loading contract records...
 </section>:<>

 {tab==="overview"&&<>

 <section className="ct-hero">

 <small>TOTAL COMMITTED CONTRACT VALUE</small>

 <h2>{money(revisedTotal)}</h2>

 <small>
 Approved, active and completed contracts
 </small>

 <div className="ct-hero-grid">

 <div>
 <small>Original Contract Value</small>
 <strong>{money(originalTotal)}</strong>
 </div>

 <div>
 <small>Approved Change Orders</small>
 <strong>{money(approvedTotal)}</strong>
 </div>

 <div>
 <small>Pending Change Orders</small>
 <strong>{money(pendingTotal)}</strong>
 </div>

 <div>
 <small>Active Contracts</small>
 <strong>{activeCount}</strong>
 </div>

 </div>

 </section>

 <div className="ct-grid">

 {kpi(
 "Contractors",
 String(contractors.length),
 "Shared directory",
 "#007aff"
 )}

 {kpi(
 "Project Contracts",
 String(contracts.length),
 "All contract statuses"
 )}

 {kpi(
 "Change Orders",
 String(changes.length),
 "Project modifications",
 "#d97706"
 )}

 {kpi(
 "Completed",
 String(completedCount),
 "Completed contracts",
 "#159447"
 )}

 </div>

 {expiredInsurance.length>0&&

 <div className="ct-alert">
 {expiredInsurance.length} contractor(s) in your shared directory
 have an expired insurance date.
 </div>

 }

 <section className="ct-panel">

 <h3>Quick Actions</h3>

 <div className="ct-actions">

 <button onClick={newContract}>
 + New Contract
 </button>

 <button className="ct-secondary"
 onClick={newContractor}>
 + Contractor
 </button>

 <button className="ct-secondary"
 onClick={()=>newChange()}>
 + Change Order
 </button>

 <button className="ct-secondary"
 onClick={exportCSV}>
 Export CSV
 </button>

 </div>

 </section>

 <section className="ct-panel">

 <h3>Contract Status</h3>

 {contractStatuses.map(s=>{

 const count=contracts.filter(c=>c.status===s).length;

 return <div key={s}>

 {line(label(s),String(count))}

 <div className="ct-progress">

 <i style={{
 width:`${contracts.length?count/contracts.length*100:0}%`
 }}/>

 </div>

 </div>;

 })}

 </section>

 <section className="ct-panel">

 <h3>Recent Contracts</h3>

 {!contracts.length&&
 <p className="ct-muted">No contracts registered yet.</p>}

 {contracts.slice(0,5).map(c=>

 <div className="ct-record" key={c.id}>

 <div className="ct-heading">

 <div>
 <b>{c.title}</b>
 <p className="ct-muted">
 {contractorName(c.contractor_id)}
 </p>
 </div>

 {badge(c.status)}

 </div>

 {line("Revised Contract Value",money(revisedAmount(c)))}

 <button
 className="ct-secondary"
 onClick={()=>editContract(c)}>
 View Contract
 </button>

 </div>

 )}

 </section>

 <div className="ct-alert">

 Contract commitments are tracked separately from recorded expenses.
 Invoice and payment tracking will be added in the next module.

 </div>

 </>}

 {tab==="contractors"&&<>

 <section className="ct-panel">

 <div className="ct-heading">

 <h3>Contractor Directory</h3>

 <button onClick={newContractor}>
 + Contractor
 </button>

 </div>

 <p className="ct-muted">
 Contractors are shared across all your projects.
 </p>

 <input
 placeholder="Search contractors..."
 value={search}
 onChange={e=>setSearch(e.target.value)}
 />

 </section>

 {showContractor&&<section className="ct-panel">

 <h3>
 {contractorId?"Edit Contractor":"New Contractor"}
 </h3>

 <form className="ct-form" onSubmit={saveContractor}>

 {field("Company Name",contractor.company_name,
 v=>setContractor({...contractor,company_name:v}),"text",true)}

 {field("Contact Name",contractor.contact_name,
 v=>setContractor({...contractor,contact_name:v}))}

 {select("Trade",contractor.trade,trades,
 v=>setContractor({...contractor,trade:v}))}

 {field("Phone",contractor.phone,
 v=>setContractor({...contractor,phone:v}),"tel")}

 {field("Email",contractor.email,
 v=>setContractor({...contractor,email:v}),"email")}

 {field("Address",contractor.address,
 v=>setContractor({...contractor,address:v}))}

 {field("License Number",contractor.license_number,
 v=>setContractor({...contractor,license_number:v}))}

 {field("Insurance Expiration",contractor.insurance_expiration,
 v=>setContractor({...contractor,insurance_expiration:v}),"date")}

 {textarea("Notes",contractor.notes,
 v=>setContractor({...contractor,notes:v}))}

 <div className="ct-actions ct-full">

 <button disabled={busy}>
 {contractorId?"Update Contractor":"Save Contractor"}
 </button>

 <button
 type="button"
 className="ct-secondary"
 onClick={resetContractor}>
 Cancel
 </button>

 </div>

 </form>

 </section>}

 <div className="ct-two">

 {shownContractors.map(c=>

 <section className="ct-panel" key={c.id}>

 <div className="ct-heading">

 <h3>{c.company_name}</h3>

 <span className="ct-badge">
 {c.trade||"Contractor"}
 </span>

 </div>

 {line("Contact",c.contact_name||"—")}
 {line("Phone",c.phone||"—")}
 {line("Email",c.email||"—")}
 {line("License",c.license_number||"—")}
 {line("Insurance Expiration",c.insurance_expiration||"Not entered")}

 {c.insurance_expiration&&
 c.insurance_expiration<today()&&

 <p className="ct-error">
 Insurance date expired.
 </p>

 }

 {line(
 "Contracts in this project",
 String(contracts.filter(x=>x.contractor_id===c.id).length)
 )}

 {c.notes&&<p className="ct-muted">{c.notes}</p>}

 <div className="ct-actions" style={{marginTop:14}}>

 <button className="ct-secondary"
 onClick={()=>editContractor(c)}>
 Edit
 </button>

 <button className="ct-secondary"
 onClick={()=>{
 newContract();
 setContract({
 ...blankContract(),
 contractor_id:c.id
 });
 }}>
 + Contract
 </button>

 <button className="ct-danger"
 disabled={busy}
 onClick={()=>removeContractor(c)}>
 Delete
 </button>

 </div>

 </section>

 )}

 </div>

 {!shownContractors.length&&
 <section className="ct-panel">
 No matching contractors.
 </section>}

 </>}

 {tab==="contracts"&&<>

 <div className="ct-grid">

 {kpi("Committed Value",money(revisedTotal),
 "Revised contract amounts","#007aff")}

 {kpi("Original Value",money(originalTotal),
 "Committed base amounts")}

 {kpi("Approved Changes",money(approvedTotal),
 "Net approved adjustments","#d97706")}

 {kpi("Active Contracts",String(activeCount),
 "Currently active","#159447")}

 </div>

 <section className="ct-panel">

 <div className="ct-heading">

 <h3>Project Contracts</h3>

 <button onClick={newContract}>
 + New Contract
 </button>

 </div>

 <div className="ct-form">

 <input
 placeholder="Search contracts..."
 value={search}
 onChange={e=>setSearch(e.target.value)}
 />

 <select value={filter}
 onChange={e=>setFilter(e.target.value)}>

 <option value="all">All Statuses</option>

 {contractStatuses.map(s=>
 <option key={s} value={s}>{label(s)}</option>
 )}

 </select>

 </div>

 </section>

 {showContract&&<section className="ct-panel">

 <h3>
 {contractId?"Edit Contract":"New Contract"}
 </h3>

 {!contractors.length&&

 <div className="ct-alert">

 Add a contractor before creating a contract.

 <div style={{marginTop:10}}>

 <button onClick={newContractor}>
 + Add Contractor
 </button>

 </div>

 </div>

 }

 <form className="ct-form" onSubmit={saveContract}>

 {field("Contract Title",contract.title,
 v=>setContract({...contract,title:v}),"text",true)}

 {field("Contract Number",contract.contract_number,
 v=>setContract({...contract,contract_number:v}))}

 <label className="ct-field">

 <span>Contractor</span>

 <select
 required
 value={contract.contractor_id}
 onChange={e=>setContract({
 ...contract,
 contractor_id:e.target.value
 })}>

 <option value="">Select Contractor</option>

 {contractors.map(c=>
 <option key={c.id} value={c.id}>
 {c.company_name}
 </option>
 )}

 </select>

 </label>

 {select("Category",contract.category,categories,
 v=>setContract({...contract,category:v}))}

 {select("Construction Phase",contract.phase,phases,
 v=>setContract({...contract,phase:v}))}

 {field("Original Contract Amount (USD)",contract.original_amount,
 v=>setContract({...contract,original_amount:v}),"number",true)}

 {field("Contract Date",contract.contract_date,
 v=>setContract({...contract,contract_date:v}),"date")}

 {field("Start Date",contract.start_date,
 v=>setContract({...contract,start_date:v}),"date")}

 {field("Target Completion",contract.end_date,
 v=>setContract({...contract,end_date:v}),"date")}

 {select("Status",contract.status,contractStatuses,
 v=>setContract({...contract,status:v}))}

 {textarea("Scope of Work",contract.description,
 v=>setContract({...contract,description:v}))}

 {textarea("Contract Notes",contract.notes,
 v=>setContract({...contract,notes:v}))}

 <div className="ct-actions ct-full">

 <button disabled={busy||!contractors.length}>
 {contractId?"Update Contract":"Save Contract"}
 </button>

 <button type="button"
 className="ct-secondary"
 onClick={resetContract}>
 Cancel
 </button>

 </div>

 </form>

 </section>}

 <div className="ct-two">

 {shownContracts.map(c=>

 <section className="ct-panel" key={c.id}>

 <div className="ct-heading">

 <div>

 <span className="ct-muted">
 {c.contract_number||"CONTRACT"}
 </span>

 <h3 style={{marginTop:6}}>
 {c.title}
 </h3>

 <span className="ct-muted">
 {contractorName(c.contractor_id)}
 </span>

 </div>

 {badge(c.status)}

 </div>

 <small className="ct-muted">
 REVISED CONTRACT VALUE
 </small>

 <div className="ct-amount">
 {money(revisedAmount(c))}
 </div>

 {line("Original Contract",money(c.original_amount))}
 {line("Approved Changes",money(approvedChanges(c.id)))}
 {line("Pending Changes",money(pendingChanges(c.id)))}
 {line("Phase",c.phase)}
 {line("Start Date",c.start_date||"Not scheduled")}
 {line("Target Completion",c.end_date||"Not scheduled")}

 {c.description&&

 <p className="ct-muted"
 style={{whiteSpace:"pre-wrap"}}>
 {c.description}
 </p>

 }

 <div className="ct-actions" style={{marginTop:15}}>

 <button className="ct-secondary"
 onClick={()=>editContract(c)}>
 Edit
 </button>

 <button
 disabled={c.status==="cancelled"}
 onClick={()=>newChange(c.id)}>
 + Change Order
 </button>

 <button
 className="ct-danger"
 disabled={busy}
 onClick={()=>removeContract(c)}>
 Delete
 </button>

 </div>

 </section>

 )}

 </div>

 {!shownContracts.length&&
 <section className="ct-panel">
 No matching contracts.
 </section>}

 </>}

 {tab==="changes"&&<>

 <div className="ct-grid">

 {kpi("Total Change Orders",String(changes.length),
 "All modifications")}

 {kpi("Approved Adjustments",money(approvedTotal),
 "Committed contracts","#159447")}

 {kpi("Pending Adjustments",money(pendingTotal),
 "Not yet approved","#d97706")}

 {kpi("Awaiting Approval",
 String(changes.filter(c=>c.status==="pending").length),
 "Pending requests","#007aff")}

 </div>

 <section className="ct-panel">

 <div className="ct-heading">

 <h3>Change Orders</h3>

 <button onClick={()=>newChange()}>
 + Change Order
 </button>

 </div>

 <div className="ct-form">

 <input
 placeholder="Search change orders..."
 value={search}
 onChange={e=>setSearch(e.target.value)}
 />

 <select value={filter}
 onChange={e=>setFilter(e.target.value)}>

 <option value="all">All Statuses</option>

 {changeStatuses.map(s=>
 <option key={s} value={s}>{label(s)}</option>
 )}

 </select>

 </div>

 </section>

 {showChange&&<section className="ct-panel">

 <h3>
 {changeId?"Edit Change Order":"New Change Order"}
 </h3>

 <p className="ct-muted">
 Use a positive amount for additional work
 or a negative amount for a credit or deduction.
 Only approved changes modify the contract value.
 </p>

 <form className="ct-form" onSubmit={saveChange}>

 <label className="ct-field">

 <span>Linked Contract</span>

 <select
 required
 disabled={!!changeId}
 value={change.contract_id}
 onChange={e=>setChange({
 ...change,
 contract_id:e.target.value
 })}>

 <option value="">Select Contract</option>

 {contracts.filter(c=>
 c.status!=="cancelled"||c.id===change.contract_id
 ).map(c=>

 <option key={c.id} value={c.id}>
 {c.title}
 </option>

 )}

 </select>

 </label>

 {field("Change Order Number",change.change_order_number,
 v=>setChange({...change,change_order_number:v}))}

 {field("Title",change.title,
 v=>setChange({...change,title:v}),"text",true)}

 {field("Adjustment Amount (USD)",change.amount,
 v=>setChange({...change,amount:v}),"number",true,true)}

 {field("Requested Date",change.requested_date,
 v=>setChange({...change,requested_date:v}),"date",true)}

 {select("Status",change.status,changeStatuses,
 v=>setChange({...change,status:v}))}

 {change.status==="approved"&&

 field("Approval Date",change.approved_date,
 v=>setChange({...change,approved_date:v}),"date")

 }

 {textarea("Description",change.description,
 v=>setChange({...change,description:v}))}

 {textarea("Notes",change.notes,
 v=>setChange({...change,notes:v}))}

 <div className="ct-actions ct-full">

 <button disabled={busy}>
 {changeId?"Update Change Order":"Save Change Order"}
 </button>

 <button
 type="button"
 className="ct-secondary"
 onClick={resetChange}>
 Cancel
 </button>

 </div>

 </form>

 </section>}

 <div className="ct-two">

 {shownChanges.map(c=>

 <section className="ct-panel" key={c.id}>

 <div className="ct-heading">

 <div>

 <span className="ct-muted">
 {c.change_order_number||"CHANGE ORDER"}
 </span>

 <h3 style={{marginTop:6}}>
 {c.title}
 </h3>

 </div>

 {badge(c.status)}

 </div>

 <p className="ct-muted">
 {contractName(c.contract_id)}
 </p>

 <div className="ct-amount" style={{
 color:num(c.amount)<0?"#159447":"#d97706"
 }}>

 {num(c.amount)>0?"+":""}{money(c.amount)}

 </div>

 {line("Requested Date",c.requested_date)}
 {line("Approval Date",c.approved_date||"—")}

 {c.description&&<p
 className="ct-muted"
 style={{whiteSpace:"pre-wrap"}}>
 {c.description}
 </p>}

 <div className="ct-actions">

 <button className="ct-secondary"
 onClick={()=>editChange(c)}>
 Edit
 </button>

 <button
 className="ct-danger"
 disabled={busy}
 onClick={()=>removeChange(c)}>
 Delete
 </button>

 </div>

 </section>

 )}

 </div>

 {!shownChanges.length&&
 <section className="ct-panel">
 No matching change orders.
 </section>}

 </>}

 </>}

 </div>;

}
