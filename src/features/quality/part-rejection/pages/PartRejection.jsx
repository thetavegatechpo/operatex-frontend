import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {partRejectionApi as api} from '../api/part-rejection.service';
import './PartRejection.css';
const tabs=[['overview','Overview'],['record','Record Rejection'],['reasons','Reason Master'],['rules','Rule Configuration'],['history','Rejection History'],['losses','Quality Loss']];
const initialRecord={plant_id:'',line_id:'',machine_id:'',shift_id:'',plan_id:'',plan_entry_id:'',part_id:'',process_id:'',rejection_reason_id:'',unit_id:'',barcode_value:'',qty:1,source_system:'OPERATOR',idempotency_key:globalThis.crypto?.randomUUID?.()||`pr-${Date.now()}-${Math.random().toString(36).slice(2)}`,business_date:'',production_event_id:'',inspection_execution_id:'',gauge_log_id:''};
const newRecord=()=>({...initialRecord,idempotency_key:globalThis.crypto?.randomUUID?.()||`pr-${Date.now()}-${Math.random().toString(36).slice(2)}`});
const initialReason={reason_code:'',reason_name:'',category:'',status:'ACTIVE'};
const initialRule={rule_code:'',machine_id:'',part_id:'',process_id:'',rejection_reason_id:'',rejection_type:'SCRAP',create_quality_loss:true,create_notification:false,allow_post_production:false,effective_from:'',effective_to:''};
const kinds=['plant','line','machine','part','process','shift','plan'];
const labels={plant:'Plant',line:'Line',machine:'Machine',part:'Part',process:'Process',shift:'Shift',plan:'Production Plan',entry:'Plan Entry'};
function Field({title,value,onChange,type='text',required=false,placeholder=''}){return <label className="pr-field"><span>{title}{required?' *':''}</span><input type={type} required={required} value={value??''} onChange={e=>onChange(e.target.value)} placeholder={placeholder}/></label>}
function Select({title,value,onChange,options=[],required=false,disabled=false}){return <label className="pr-field"><span>{title}{required?' *':''}</span><select required={required} value={value||''} disabled={disabled} onChange={e=>onChange(e.target.value)}><option value="">Choose {title.toLowerCase()}</option>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>}
function Graph({data}){const max=Math.max(1,...data.map(d=>Number(d.rejected_qty)||0));return <div className="pr-graph">{data.length?data.map((d,i)=><div key={i} className="pr-graph-line"><span title={d.reason_name}>{d.reason_name}</span><div className="pr-graph-track"><div className="pr-graph-bar" style={{width:`${100*(Number(d.rejected_qty)||0)/max}%`}}/></div><strong>{d.rejected_qty}</strong></div>):<p>No rejection events recorded for this period.</p>}</div>}
function Table({headers,children}){return <div className="pr-table-scroll"><table className="pr-table"><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>}
function Empty({label}){return <tr><td colSpan={10} className="pr-empty">{label}</td></tr>}
const dateText=v=>v?new Date(v).toLocaleString():'—';
const isoDate=day=>new Date(day).toISOString();
// Use the ISO date supplied by the production-context API; never reconstruct a missing year.
const productionBusinessDate=value=>{
 const raw=typeof value==='string'?value.trim():'';
 const iso=raw.match(/^(\d{4}-\d{2}-\d{2})(?:$|[T ]\d{2}:\d{2}:\d{2})/);
 return iso?iso[1]:'';
};
export default function PartRejection(){
 const [tab,setTab]=useState('overview');const [options,setOptions]=useState({});const [reasons,setReasons]=useState([]);const [rules,setRules]=useState([]);const [history,setHistory]=useState([]);const [losses,setLosses]=useState([]);const [dashboard,setDashboard]=useState(null);
 const [entryOptions,setEntryOptions]=useState([]);const [entryLoading,setEntryLoading]=useState(false);const [entryError,setEntryError]=useState('');const [record,setRecord]=useState(newRecord);const [reason,setReason]=useState(initialReason);const [rule,setRule]=useState(initialRule);
 const [barcodeCheck,setBarcodeCheck]=useState({verified:false,checking:false,message:'',context:null});const [manualMode,setManualMode]=useState(false);const [showSimulated,setShowSimulated]=useState(true);
 const [loading,setLoading]=useState(false);const [error,setError]=useState('');const [message,setMessage]=useState('');
 const [dateFrom,setDateFrom]=useState(()=>new Date(Date.now()-7*86400000).toISOString().slice(0,10));const [dateTo,setDateTo]=useState(()=>new Date().toISOString().slice(0,10));
 const fetchData=useCallback(async()=>{setLoading(true);setError('');const sources=await Promise.allSettled([api.reasons(),api.rules(),api.history(),api.losses(),api.dashboard(isoDate(dateFrom),new Date(`${dateTo}T23:59:59`).toISOString()),...kinds.map(k=>api.options(k))]);if(sources[0].status==='fulfilled')setReasons(sources[0].value);if(sources[1].status==='fulfilled')setRules(sources[1].value);if(sources[2].status==='fulfilled')setHistory(sources[2].value);if(sources[3].status==='fulfilled')setLosses(sources[3].value);if(sources[4].status==='fulfilled')setDashboard(sources[4].value);
 const opts={};kinds.forEach((k,i)=>{opts[k]=sources[i+5].status==='fulfilled'?sources[i+5].value:[]});setOptions(opts);
 const failures=sources.filter(s=>s.status==='rejected');if(failures.length)setError(`Some data could not load: ${failures.map(x=>x.reason.message).slice(0,2).join('; ')}`);setLoading(false)},[dateFrom,dateTo]);
 useEffect(()=>{fetchData()},[fetchData]);
 const reasonOpts=useMemo(()=>reasons.filter(r=>r.status==='ACTIVE').map(r=>({value:r.rejection_reason_id,label:`${r.reason_code} — ${r.reason_name}`})),[reasons]);
 const optionsFor=key=>key==='entry'?entryOptions:(options[key]||[]);
 useEffect(()=>{
   let cancelled=false;
   setEntryOptions([]);setEntryError('');
   if(!record.plan_id)return;
   setEntryLoading(true);
   api.options('entry',{plan_id:record.plan_id}).then(rows=>{if(!cancelled)setEntryOptions(Array.isArray(rows)?rows:[])}).catch(e=>{if(!cancelled)setEntryError(e.message)}).finally(()=>{if(!cancelled)setEntryLoading(false)});
   return ()=>{cancelled=true};
 },[record.plan_id]);
 const changePlan=(value)=>{setBarcodeCheck({verified:false,checking:false,message:''});setRecord(old=>({...old,plan_id:value,plan_entry_id:'',plant_id:'',line_id:'',machine_id:'',part_id:'',process_id:'',shift_id:'',business_date:'',unit_id:'',barcode_value:''}));};
 const changeEntry=(value)=>{setBarcodeCheck({verified:false,checking:false,message:''});
   const entry=entryOptions.find(x=>x.value===value);
   setRecord(old=>{
     const next={...old,plan_entry_id:value,unit_id:'',barcode_value:''};
     for(const key of ['plant_id','line_id','machine_id','part_id','process_id','shift_id']){
       // Keep IDs internal; prefill only values genuinely returned from the selected plan entry.
       if(entry?.[key] && (key!=='shift_id'||optionsFor('shift').some(x=>String(x.value)===String(entry[key]))))next[key]=String(entry[key]);
     }
     if(entry?.business_date)next.business_date=productionBusinessDate(entry.business_date);
     return next;
   });
 };

 const setRec=(k,value)=>{if(['barcode_value','plan_id','plan_entry_id','part_id','machine_id'].includes(k))setBarcodeCheck({verified:false,checking:false,message:''});setRecord(x=>({...x,[k]:value,...(k==='barcode_value'?{unit_id:''}:{})}));};
 async function verifyBarcode(){
   const value=record.barcode_value.trim();
   if(!value){setBarcodeCheck({verified:false,checking:false,message:'Scan or enter a serial first.',context:null});return;}
   setBarcodeCheck({verified:false,checking:true,message:'Checking registered unit and production assignment…',context:null});
   try{
     // Scan-first: backend derives context from registered unit + accepted scan.
     // Do not pass manually selected production fields in automatic mode.
     const response=await api.resolveBarcode(manualMode?{
       barcode:value,plan_entry_id:record.plan_entry_id||undefined,
       part_id:record.part_id||undefined,machine_id:record.machine_id||undefined
     }:{barcode:value});
     if(response?.verified&&response.unit_id&&response.context){
       const ctx=response.context;
       const resolved={};
       for(const k of ['plant_id','line_id','machine_id','shift_id','plan_id','plan_entry_id','part_id','process_id'])resolved[k]=ctx[k]??'';
        resolved.business_date=productionBusinessDate(ctx.business_date);
       setRecord(old=>({...old,...resolved,unit_id:response.unit_id}));
       setBarcodeCheck({verified:true,checking:false,message:response.message||'Production context verified.',context:ctx,code:response.code});
     }else{
       // Never leave an earlier verified unit ID attached to a failed scan.
       setRecord(old=>({...old,unit_id:''}));
       setBarcodeCheck({verified:false,checking:false,message:response?.message||'Unable to resolve registered unit.',context:response?.context||null,code:response?.code});
     }
   }catch(e){setRecord(old=>({...old,unit_id:''}));setBarcodeCheck({verified:false,checking:false,message:e.message,context:null});}
 }
 const eligibleReasons=useMemo(()=>{
   if(!barcodeCheck.verified||!record.machine_id)return [];
   const now=Date.now();
   const allowed=new Set(rules.filter(r=>r.is_active!==false&&
     (barcodeCheck.context?.rejection_mode!=='POST_PRODUCTION'||r.allow_post_production===true)&&
     String(r.machine_id)===String(record.machine_id)&&
     (!r.part_id||String(r.part_id)===String(record.part_id))&&
     (!r.process_id||String(r.process_id)===String(record.process_id))&&
     (!r.effective_from||new Date(r.effective_from).getTime()<=now)&&
     (!r.effective_to||new Date(r.effective_to).getTime()>=now))
     .map(r=>String(r.rejection_reason_id)));
   return reasonOpts.filter(r=>allowed.has(String(r.value)));
 },[barcodeCheck.verified,barcodeCheck.context?.rejection_mode,record.machine_id,record.part_id,record.process_id,rules,reasonOpts]);
 const setRu=(k,value)=>setRule(x=>({...x,[k]:value}));
 async function submit(action,after){setLoading(true);setError('');setMessage('');try{const result=await action();setMessage('Saved successfully. '+(result?.integrations?`OEE: ${result.integrations.oee}; notification: ${result.integrations.notification}.` : ''));after?.();await fetchData()}catch(e){setError(e.message)}finally{setLoading(false)}}
 function submitRecord(e){
   e.preventDefault();
   if(!record.plan_id||!record.plan_entry_id)return setError('A valid production assignment is required. Scan the unit or select an entry in count-only mode.');
   if(!record.idempotency_key)return setError('A new event key is required.');
   if(!manualMode && (!barcodeCheck.verified||!record.unit_id))return setError('Scan and verify a registered unit before recording its rejection.');
   if(record.barcode_value.trim()&&!barcodeCheck.verified)return setError('Verify the barcode against Traceability before recording.');
   if(!manualMode&&!eligibleReasons.some(r=>String(r.value)===String(record.rejection_reason_id)))return setError('Select a reason with an active applicable rejection rule.');
    const validBusinessDate=productionBusinessDate(record.business_date);
    if(manualMode&&!validBusinessDate)return setError('Select a production date before saving the count-only rejection.');
   submit(()=>api.execute({...record,qty:Number(record.qty),shift_id:Number(record.shift_id),unit_id:record.unit_id||null,production_event_id:record.production_event_id||null,inspection_execution_id:record.inspection_execution_id||null,gauge_log_id:record.gauge_log_id||null,business_date:manualMode?validBusinessDate:null}),()=>{setRecord(newRecord());setBarcodeCheck({verified:false,checking:false,message:'',context:null})});
 }
 const dims=[['plant','plant_id'],['line','line_id'],['machine','machine_id'],['shift','shift_id'],['part','part_id'],['process','process_id']];
 return <div className="pr-shell"><header className="pr-head"><div><div className="pr-eyebrow">QUALITY MANAGEMENT</div><h1>Part Rejection</h1><p>Record rejects, manage rules and review quality losses across production.</p></div><button type="button" onClick={fetchData} disabled={loading} className="pr-secondary">{loading?'Loading…':'Refresh'}</button></header>
 <nav className="pr-nav" aria-label="Part rejection sections">{tabs.map(([key,name])=><button type="button" className={key===tab?'selected':''} key={key} onClick={()=>{setTab(key);setError('');setMessage('')}}>{name}</button>)}</nav>
 {error&&<div className="pr-alert danger" role="alert">{error}</div>}{message&&<div className="pr-alert success" role="status">{message}</div>}
 {tab==='overview'&&<><div className="pr-toolbar"><Field title="From" type="date" value={dateFrom} onChange={setDateFrom}/><Field title="To" type="date" value={dateTo} onChange={setDateTo}/></div><div className="pr-kpis"><section><span>Rejection events</span><strong>{dashboard?.stats?.rejection_events??'—'}</strong></section><section><span>Rejected quantity</span><strong>{dashboard?.stats?.rejected_qty??'—'}</strong></section><section><span>OEE quality %</span><strong>Not linked</strong><small>Requires existing OEE service integration</small></section></div><section className="pr-panel"><h2>Top rejection reasons</h2><Graph data={dashboard?.pareto||[]}/></section></>}
 {tab==='record'&&<section className="pr-panel pr-operator-panel"><div className="pr-panel-title"><div className="pr-step-label">OPERATOR WORKSPACE · GUIDED REJECTION</div><h2>Record production rejection</h2><p>Scan a registered serial. OperateX resolves the plan, machine, line, part and shift automatically.</p></div>
 <div className="pr-mode-switch"><button type="button" className={!manualMode?'active':''} onClick={()=>{setManualMode(false);setRecord(newRecord());setBarcodeCheck({verified:false,checking:false,message:'',context:null})}}>Serialized unit · Scan first</button><button type="button" className={manualMode?'active':''} onClick={()=>{setManualMode(true);setRecord(newRecord());setBarcodeCheck({verified:false,checking:false,message:'',context:null})}}>Count-only · No serial</button></div>
 <form onSubmit={submitRecord}>
 {!manualMode&&<div className="pr-scan-stage"><div className="pr-stage-no">01</div><div className="pr-scan-main"><h3>Scan unit / VIN / serial</h3><p>No machine or production-plan dropdown required.</p><div className="pr-scan-line"><input aria-label="Unit barcode" autoComplete="off" value={record.barcode_value} placeholder="Scan barcode or enter registered unit serial" onChange={e=>setRec('barcode_value',e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(!barcodeCheck.checking)verifyBarcode()}}}/><button type="button" disabled={barcodeCheck.checking||!record.barcode_value.trim()} onClick={verifyBarcode}>{barcodeCheck.checking?'Checking…':'Verify & resolve'}</button></div></div></div>}
 {manualMode&&<div className="pr-production-selector"><div className="pr-step-label">Count-only rejection · Select a production entry</div><div className="pr-fields"><Select title="Production Plan" value={record.plan_id} options={optionsFor('plan')} required onChange={changePlan}/><Select title="Plan Entry" value={record.plan_entry_id} options={entryOptions} required disabled={!record.plan_id||entryLoading} onChange={changeEntry}/></div>{entryLoading&&<p>Loading eligible entries…</p>}{entryError&&<div className="pr-alert danger">{entryError}</div>}{record.plan_id&&!entryLoading&&!entryOptions.length&&<p>No entries exist for this plan.</p>}<div className="pr-manual-context"><h3>Production context from the selected entry</h3><div className="pr-fields">{dims.map(([kind,key])=><Select key={key} title={labels[kind]} value={record[key]} options={optionsFor(kind)} required disabled={Boolean(record.plan_entry_id&&entryOptions.find(e=>e.value===record.plan_entry_id)?.[key])} onChange={value=>setRec(key,value)}/>)}</div><Field title="Production date" type="date" value={record.business_date} onChange={value=>setRec('business_date',value)}/></div></div>}
 {!manualMode&&<div className={'pr-context-result '+(barcodeCheck.verified?(barcodeCheck.code==='POST_PRODUCTION_REVIEW'?'review':'ready'):barcodeCheck.message?'blocked':'pending')} role="status"><div className="pr-context-heading"><span className="pr-status-dot"/><strong>{barcodeCheck.checking?'Resolving production context':barcodeCheck.verified?(barcodeCheck.code==='POST_PRODUCTION_REVIEW'?'Post-production quality review':'Production context verified'):barcodeCheck.message?'Action required':'Awaiting unit scan'}</strong></div><p>{barcodeCheck.message||'Machine, production plan and part will appear after verification.'}</p>{barcodeCheck.context&&<><div className="pr-context-grid"><div><small>Assigned machine</small><strong>{barcodeCheck.context.machine_name||'—'}</strong></div><div><small>Scan machine</small><strong>{barcodeCheck.context.scanned_machine_name||'—'}</strong></div><div><small>Line</small><strong>{barcodeCheck.context.line_name||'—'}</strong></div><div><small>Part</small><strong>{barcodeCheck.context.part_name||'—'}</strong></div><div><small>Unit</small><strong>{barcodeCheck.context.unit_serial||'—'}</strong></div><div><small>Plan entry</small><strong>{barcodeCheck.context.entry_status||'Assigned'}</strong></div></div>{!barcodeCheck.verified&&<p className="pr-context-note">A blocked or mismatched production context cannot be overridden here. Quality reviews and resolves the original assignment or configured rejection policy.</p>}</>}</div>}
 <div className="pr-production-selector"><div className="pr-step-label">{manualMode?'02':'02'} · Rejection details</div><div className="pr-fields"><Select title="Rejection reason" value={record.rejection_reason_id} options={manualMode?reasonOpts:eligibleReasons} required disabled={!manualMode&&!barcodeCheck.verified} onChange={value=>setRec('rejection_reason_id',value)}/><Field title="Rejected quantity" value={record.qty} type="number" required onChange={value=>setRec('qty',value)}/></div>{!manualMode&&barcodeCheck.verified&&!eligibleReasons.length&&<div className="pr-alert danger">No eligible rejection rule is configured for this machine, part and process. Completed plans additionally require post-production rejection to be enabled by Quality.</div>}{!manualMode&&<p className="pr-hint">For a serialized unit, quantity must be 1. Only reasons having an applicable active rule are offered.</p>}
 <details className="pr-advanced"><summary>Technical traceability references</summary><p>These references are optional. Production IDs are automatically resolved for serialized units.</p><div className="pr-fields"><Field title="Machine event UUID" value={record.production_event_id} onChange={value=>setRec('production_event_id',value)}/><Field title="Inspection execution UUID" value={record.inspection_execution_id} onChange={value=>setRec('inspection_execution_id',value)}/><Field title="Gauge log UUID" value={record.gauge_log_id} onChange={value=>setRec('gauge_log_id',value)}/></div></details></div>
 <div className="pr-actions"><button type="submit" disabled={loading||(!manualMode&&(!barcodeCheck.verified||!eligibleReasons.length))}>{loading?'Saving…':'Record rejection'}</button></div></form></section>}
 {tab==='reasons'&&<><section className="pr-panel"><h2>Add rejection reason</h2><form onSubmit={e=>{e.preventDefault();submit(()=>api.addReason(reason),()=>setReason(initialReason))}}><div className="pr-fields"><Field title="Reason code" required value={reason.reason_code} onChange={v=>setReason(s=>({...s,reason_code:v}))}/><Field title="Reason name" required value={reason.reason_name} onChange={v=>setReason(s=>({...s,reason_name:v}))}/><Field title="Category" required value={reason.category} onChange={v=>setReason(s=>({...s,category:v}))}/></div><div className="pr-actions"><button disabled={loading}>Save reason</button></div></form></section><section className="pr-panel"><h2>Configured reasons</h2><Table headers={['Code','Reason','Category','Status','Version']}>{reasons.map(x=><tr key={x.rejection_reason_id}><td>{x.reason_code}</td><td>{x.reason_name}</td><td>{x.category}</td><td>{x.status}</td><td>{x.version_no}</td></tr>)}{!reasons.length&&<Empty label="No rejection reasons found"/>}</Table></section></>}
 {tab==='rules'&&<><section className="pr-panel"><h2>Create rejection rule</h2><p>Rule matching is based on company, machine, reason, optional part/process and effective dates.</p><form onSubmit={e=>{e.preventDefault();submit(()=>api.addRule({...rule,effective_from:new Date(rule.effective_from).toISOString(),effective_to:rule.effective_to?new Date(rule.effective_to).toISOString():null}),()=>setRule(initialRule))}}><div className="pr-fields"><Field title="Rule code" required value={rule.rule_code} onChange={v=>setRu('rule_code',v)}/><Select title="Machine" required value={rule.machine_id} options={optionsFor('machine')} onChange={v=>setRu('machine_id',v)}/><Select title="Part (all if blank)" value={rule.part_id} options={optionsFor('part')} onChange={v=>setRu('part_id',v)}/><Select title="Process (all if blank)" value={rule.process_id} options={optionsFor('process')} onChange={v=>setRu('process_id',v)}/><Select title="Rejection reason" required value={rule.rejection_reason_id} options={reasonOpts} onChange={v=>setRu('rejection_reason_id',v)}/><Select title="Rejection type" required value={rule.rejection_type} options={['SCRAP','REWORK','HOLD'].map(v=>({value:v,label:v}))} onChange={v=>setRu('rejection_type',v)}/><Field title="Effective from" type="datetime-local" required value={rule.effective_from} onChange={v=>setRu('effective_from',v)}/><Field title="Effective to (optional)" type="datetime-local" value={rule.effective_to} onChange={v=>setRu('effective_to',v)}/></div><div className="pr-checks"><label><input type="checkbox" checked={rule.create_quality_loss} onChange={e=>setRu('create_quality_loss',e.target.checked)}/> Create quality loss</label><label><input type="checkbox" checked={rule.create_notification} onChange={e=>setRu('create_notification',e.target.checked)}/> Request notification</label><label><input type="checkbox" checked={rule.allow_post_production} onChange={e=>setRu('allow_post_production',e.target.checked)}/> Allow Quality rejection after production completes (authorized users only)</label></div><div className="pr-actions"><button disabled={loading}>Save rule</button></div></form></section><section className="pr-panel"><h2>Existing rules</h2><Table headers={['Rule','Reason','Type','Quality loss','Notify','Post-production','Active','Action']}>{rules.map(x=><tr key={x.rejection_rule_config_id}><td>{x.rule_code}</td><td>{x.reason_name}</td><td>{x.rejection_type}</td><td>{x.create_quality_loss?'Yes':'No'}</td><td>{x.create_notification?'Yes':'No'}</td><td>{x.allow_post_production?'Enabled':'Disabled'}</td><td>{x.is_active?'Yes':'No'}</td><td><button className="pr-small" type="button" disabled={!x.is_active||loading} onClick={()=>submit(()=>api.deactivateRule(x.rejection_rule_config_id))}>Deactivate</button> <button className="pr-small" type="button" disabled={!x.is_active||loading} onClick={()=>submit(()=>api.setPostProductionRule(x.rejection_rule_config_id,!x.allow_post_production))}>{x.allow_post_production?'Disable post-production':'Enable post-production'}</button></td></tr>)}{!rules.length&&<Empty label="No rules configured"/>}</Table></section></>}
 {tab==='history'&&<section className="pr-panel"><h2>Rejection history</h2><label className="pr-sim-filter"><input type="checkbox" checked={showSimulated} onChange={e=>setShowSimulated(e.target.checked)}/> Include simulated events</label><Table headers={['Time','Part / machine','Reason','Barcode','Qty','Type','Source','Quality loss']}>{history.filter(x=>showSimulated||!x.is_simulated).map(x=><tr key={x.rejection_id}><td>{dateText(x.event_ts)}</td><td>{x.part_display||x.part_id}<small>{x.machine_display||x.machine_id}</small><small>{x.plan_display||''}</small></td><td>{x.reason_name}</td><td>{x.barcode_value||'—'}{x.unit_id&&<small>Unit linked</small>}</td><td>{x.qty}</td><td>{x.disposition_code}</td><td>{x.is_simulated?'Simulator':(x.production_source||x.source_system||'—')}</td><td>{x.quality_loss_created?'Created':'Not created'}{x.is_simulated&&<small>SIMULATED</small>}</td></tr>)}{!history.length&&<Empty label="No rejection history"/>}</Table></section>}
 {tab==='losses'&&<section className="pr-panel"><h2>Quality loss events</h2><label className="pr-sim-filter"><input type="checkbox" checked={showSimulated} onChange={e=>setShowSimulated(e.target.checked)}/> Include simulated events</label><p>One loss record per rejection; quantity is read from the source rejection.</p><Table headers={['Time','Reason','Rule','Type','Qty','Rejection ID']}>{losses.filter(x=>showSimulated||!x.is_simulated).map(x=><tr key={x.quality_loss_event_id}><td>{dateText(x.event_ts)}</td><td>{x.reason_name}</td><td>{x.rule_code}</td><td>{x.rejection_type}</td><td>{x.qty}</td><td className="pr-mono">{x.rejection_id}{x.is_simulated&&<small>SIMULATED</small>}</td></tr>)}{!losses.length&&<Empty label="No quality losses"/>}</Table></section>}
 </div>;
}
