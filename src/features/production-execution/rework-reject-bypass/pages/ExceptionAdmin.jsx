import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {exceptionAdminApi as api} from '../api/exceptionAdmin.service.js';
import './ExceptionAdmin.css';
import {Btn,SearchBox,Drawer} from '../../../../shared/ui/Kit.jsx';
import ConfigFlow from '../../../../shared/components/ConfigFlow.jsx';
import RuntimeInsights from '../../../../shared/components/RuntimeInsights.jsx';
import Table from '../../../../shared/components/SmartTable.jsx';
import '../../../../shared/components/PlanningModule.css';
import {Plus as PlusIcon} from 'lucide-react';
const CONFIG = [
  {key:'reasons',name:'Rejection Reasons',table:'rejection_reason_master',type:'rejection-reason',id:'rejection_reason_id'},
  {key:'rework',name:'Rework Rules',table:'rework_rule_config',type:'rework-rule',id:'rework_rule_config_id'},
  {key:'bypass',name:'Bypass Rules',table:'bypass_config',type:'bypass-config',id:'bypass_config_id'}
];
const EVENT = [{key:'rejection_event',name:'Rejections'},{key:'rework_event',name:'Reworks'},{key:'bypass_event',name:'Bypasses'}];
const unwrapError=e=>e?.response?.data?.message||e?.message||'Request failed';
const toText=v=>v==null?'—':String(v).replaceAll('_',' ');
const date=v=>{if(!v)return '—';const d=new Date(v);return Number.isNaN(d.valueOf())?String(v):d.toLocaleString();};
const boolField=(value)=> value===true || value==='true';
function Label({children}){return <label className="exadmin-label">{children}</label>}
export default function ExceptionAdmin({section='config',onClose}){
 const [tab,setTab]=useState('reasons'),[line,setLine]=useState(''),[catalog,setCatalog]=useState(null),[masters,setMasters]=useState(null),[events,setEvents]=useState(null);
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [form,setForm]=useState(null),[working,setWorking]=useState(false),[search,setSearch]=useState(''),[showInactive,setShowInactive]=useState(true);
 const lines=useMemo(()=>catalog?.lines||[],[catalog]);
 useEffect(()=>{if(lines.length===1&&!line)setLine(String(lines[0].line_id))},[lines,line]);
 const selectedLine=useMemo(()=>lines.find(x=>String(x.line_id)===String(line))||null,[lines,line]);
 const company=selectedLine?.company_id || lines[0]?.company_id;
 const steps=useMemo(()=> (catalog?.route_steps||[]).filter(x=>!line||String(x.line_id)===String(line)).sort((a,b)=>Number(a.sequence_no)-Number(b.sequence_no)),[catalog,line]);
 const stepLabel=x=>[x.step_code,x.step_name,x.station_name].filter(Boolean).join(' · ');
 const getStep=id=>steps.find(x=>String(x.route_step_id)===String(id));
 const reasonRows=masters?.rejection_reason_master||[];
 const reasonName=id=>reasonRows.find(x=>String(x.rejection_reason_id)===String(id))?.reason_name||'Any reason';
 const refresh=useCallback(async (cat=catalog)=>{
   setLoading(true);setError('');
   try{
     const c=cat||await api.catalog();setCatalog(c);
     const companyId=c?.lines?.[0]?.company_id;
     if(!companyId)throw new Error('No authorized line/company context returned by WF07. Check your line permissions.');
     const [m,e]=await Promise.all([api.masters(companyId),api.events(companyId)]);
     setMasters(m);setEvents(e);
   }catch(e){setError(unwrapError(e));}finally{setLoading(false)}
 },[catalog]);
 useEffect(()=>{refresh(null)},[]); // initial authenticated load
 const cfg=CONFIG.find(x=>x.key===tab);
 const rows=cfg?masters?.[cfg.table]||[]:[];
 const displayRows=rows.filter(x=>(!line || !x.line_id || String(x.line_id)===String(line))).filter(x=>(showInactive||((x.status||'ACTIVE')==='ACTIVE'&&x.is_active!==false)) && JSON.stringify(x).toLowerCase().includes(search.toLowerCase()));
 const eventRows=EVENT.flatMap(e=>(events?.[e.key]||[]).map(x=>({...x,_event:e.name,_type:e.key,_ts:x.event_ts||x.created_at||x.rejected_at||x.reworked_at||x.bypassed_at||x.requested_at}))).sort((a,b)=>new Date(b._ts||0)-new Date(a._ts||0));
 const [selectedEvents,setSelectedEvents]=useState('all');
 const filteredEvents=eventRows.filter(x=>(!line||!x.line_id||String(x.line_id)===String(line))).filter(x=>selectedEvents==='all'||x._type===selectedEvents).filter(x=>JSON.stringify(x).toLowerCase().includes(search.toLowerCase()));
 const createForm=kind=>{
   setError('');const initial=kind==='reasons'?{reason_code:'',reason_name:'',category:'',status:'ACTIVE',version_no:1}:
      kind==='rework'?{line_id:line||'',from_route_step_id:'',rework_route_step_id:'',rejection_reason_id:'',max_attempts:1,approval_required:true,is_active:false,version_no:1}:
      {line_id:line||'',route_step_id:'',bypass_scope:'',reason_required:true,approval_required:true,max_duration_minutes:30,is_active:false,version_no:1};
   setForm({kind,data:initial,id:null});
 };
 const editForm=(kind,row)=>setForm({kind,data:{...row},id:row[CONFIG.find(x=>x.key===kind).id]});
 const setField=(key,value)=>setForm(f=>({...f,data:{...f.data,[key]:value}}));
 const save=async()=>{
  if(!form||working||!company)return;
  const {kind,id}=form;const config=CONFIG.find(x=>x.key===kind);
  const d={...form.data,company_id:company};
  const fields=kind==='reasons'?['reason_code','reason_name','category','status','version_no']:
    kind==='rework'?['line_id','from_route_step_id','rework_route_step_id','rejection_reason_id','max_attempts','approval_required','is_active','version_no']:
    ['line_id','route_step_id','bypass_scope','reason_required','approval_required','max_duration_minutes','is_active','version_no'];
  const payload={company_id:company};
  fields.forEach(k=>{if(d[k]!==undefined)payload[k]=d[k]===''?null:d[k]});
  if(kind==='reasons'&&(!d.reason_code?.trim()||!d.reason_name?.trim()||!d.category?.trim())){setError('Reason code, name and category are required.');return;}
  if(kind==='rework'&&!d.rework_route_step_id){setError('Choose a rework destination station.');return;}
  if(kind==='rework'&&line&&!getStep(d.rework_route_step_id)){setError('Destination is not on the selected production line.');return;}
  if(kind==='bypass'&&!d.bypass_scope?.trim()){setError('Enter the scope of the bypass.');return;}
  if(kind!=='reasons'&&d.line_id&&String(d.line_id)!==String(line)){setError('Choose a scope on the selected production line.');return;}
  setWorking(true);setError('');
  try{if(id)await api.update(config.type,id,payload);else await api.create(config.type,payload);setForm(null);setNotice('Configuration saved.');await refresh();}
  catch(e){setError(unwrapError(e));}finally{setWorking(false)}
 };
 const deactivate=async(kind,row)=>{
  const c=CONFIG.find(x=>x.key===kind);if(!window.confirm(`Deactivate ${c.name} entry? Existing history will remain.`))return;
  setWorking(true);setError('');try{await api.deactivate(c.type,row[c.id]);setNotice('Configuration deactivated.');await refresh();}catch(e){setError(unwrapError(e));}finally{setWorking(false)}
 };
 const selector=(key,title,options,valueKey,textFn,empty='All / not restricted')=><div><Label>{title}</Label><select className="form-select" value={form.data[key]??''} onChange={e=>setField(key,e.target.value)}><option value="">{empty}</option>{options.map(o=><option key={o[valueKey]} value={o[valueKey]}>{textFn(o)}</option>)}</select></div>;
  const lineSelect=<select className="form-select form-select-sm" style={{maxWidth:300}} value={line} onChange={e=>setLine(e.target.value)}><option value="">All authorized lines</option>{lines.map(x=><option key={x.line_id} value={x.line_id}>{x.line_name||x.line_code} {x.line_code?`· ${x.line_code}`:''}</option>)}</select>;
  const flow=[
    {key:'reasons',title:'Rejection reasons',hint:'What operators select when rejecting a unit',count:reasonRows.length,type:'config'},
    {key:'rework',title:'Rework rules',hint:'Which station a rejected unit may return to',count:(masters?.rework_rule_config||[]).length,type:'config'},
    {key:'bypass',title:'Bypass rules',hint:'Which exceptions may be requested',count:(masters?.bypass_config||[]).length,type:'config'},
    {key:'events',title:'Event analytics',hint:'Rejections, reworks and bypasses recorded',count:eventRows.length,type:'view'}
  ];
  const scopedEvents=eventRows.filter(x=>!line||!x.line_id||String(x.line_id)===String(line));
  const lineName=id=>{const l=lines.find(x=>String(x.line_id)===String(id));return l?(l.line_name||l.line_code):id;};
  return <div className="exadmin ox-master-scope">
   {error&&<div className="alert alert-danger" role="alert">{error}</div>}{notice&&<div className="alert alert-success" role="status">{notice}</div>}
   {loading&&!masters?<div className="ox-ri-empty">Loading saved configuration and event records…</div>:null}
   {section==='config'&&<>
    <ConfigFlow steps={flow} active={tab} onSelect={key=>{ if(key==='events'){ if(onClose) onClose('events'); } else {setTab(key);setSearch('');} }}/>
    {cfg&&<>
     <div className="ox-kit-toolbar">
      <div className="ox-kit-toolbar__filters">{lineSelect}<label className="exadmin-check" style={{margin:'0 0 0 8px'}}><input type="checkbox" checked={showInactive} onChange={e=>setShowInactive(e.target.checked)}/> Show inactive</label></div>
      <div className="ox-kit-toolbar__right"><SearchBox value={search} onChange={setSearch} placeholder="Search saved records..."/><Btn variant="solid" icon={<PlusIcon size={15}/>} onClick={()=>createForm(cfg.key)}>Add {cfg.key==='reasons'?'reason':cfg.key==='rework'?'rework rule':'bypass rule'}</Btn></div>
     </div>
     <p className="ox-plan-meta">{cfg.key==='reasons'?'Standard reasons operators choose when rejecting a unit.':cfg.key==='rework'?'Which station a rejected unit may return to, and under which conditions.':'Which process or station exception may be requested, with approval controls.'}</p>
     <div className="ox-plan-frame"><div className="table-responsive"><Table className="ox-plan-grid"><thead><tr>{(cfg.key==='reasons'?['Code','Reason','Category','Status']:cfg.key==='rework'?['From station','Rework destination','Reason','Max attempts','Approval','Status']:['Station','Scope','Approval','Max duration','Status']).map(x=><th key={x}>{x}</th>)}<th>Actions</th></tr></thead><tbody>{displayRows.map(r=><tr key={r[cfg.id]}>{cfg.key==='reasons'?<><td>{r.reason_code}</td><td>{r.reason_name}</td><td>{r.category}</td><td>{r.status}</td></>:cfg.key==='rework'?<><td>{getStep(r.from_route_step_id)?.step_name||'Any station'}</td><td>{getStep(r.rework_route_step_id)?.step_name||'Unknown step'}</td><td>{reasonName(r.rejection_reason_id)}</td><td>{r.max_attempts??'—'}</td><td>{r.approval_required?'Required':'Not required'}</td><td>{r.is_active?'Active':'Inactive'}</td></>:<><td>{getStep(r.route_step_id)?.step_name||'Any station'}</td><td>{r.bypass_scope}</td><td>{r.approval_required?'Required':'Not required'}</td><td>{r.max_duration_minutes??'—'} min</td><td>{r.is_active?'Active':'Inactive'}</td></>}<td><div className="d-flex gap-2"><Btn onClick={()=>editForm(cfg.key,r)}>Edit</Btn><Btn onClick={()=>deactivate(cfg.key,r)}>Deactivate</Btn></div></td></tr>)}{displayRows.length===0&&<tr><td colSpan="8" className="ox-plan-empty">No records found. Use Add to configure this module.</td></tr>}</tbody></Table></div></div>
    </>}
   </>}
   {section==='events'&&<>
    <div className="ox-plan-meta d-flex align-items-center gap-2">Production line {lineSelect}</div>
    <RuntimeInsights
      rows={scopedEvents}
      loading={loading}
      refreshing={loading}
      title="Exception events"
      countLabel="Events"
      timeOf={r=>r._ts}
      dims={[
        {key:'station',label:'Station',get:r=>r.station_name||r.step_name||getStep(r.route_step_id||r.from_route_step_id||r.rework_route_step_id)?.step_name},
        {key:'type',label:'Event',get:r=>r._event},
        {key:'reason',label:'Reason',get:r=>r.rejection_reason_id?reasonName(r.rejection_reason_id):null},
        {key:'line',label:'Line',get:r=>r.line_id?lineName(r.line_id):null}
      ]}
      statusOf={r=>r.result_status||r.status||r.event_status}
      statusLabel="Status"
      onRefresh={()=>refresh()}
    >
      {rows=><div className="ox-plan-frame"><div className="table-responsive"><Table className="ox-plan-grid"><thead><tr><th>Time</th><th>Event</th><th>Unit</th><th>Reason</th><th>Station</th><th>Status</th></tr></thead><tbody>{rows.map((e,i)=><tr key={`${e._type}-${e.rejection_id||e.rework_id||e.bypass_id||i}`}><td>{date(e._ts)}</td><td>{e._event}</td><td>{e.unit_id||'—'}</td><td>{e.rejection_reason_id?reasonName(e.rejection_reason_id):'—'}</td><td>{e.station_name||e.step_name||getStep(e.route_step_id||e.from_route_step_id||e.rework_route_step_id)?.step_name||'—'}</td><td>{toText(e.result_status||e.status||e.event_status)}</td></tr>)}{rows.length===0&&<tr><td colSpan="6" className="ox-plan-empty">No event records match the selected filters.</td></tr>}</tbody></Table></div></div>}
    </RuntimeInsights>
   </>}
   <Drawer show={!!form} onClose={()=>setForm(null)} width={540} title={form?`${form.id?'Edit':'Add'} ${CONFIG.find(x=>x.key===form.kind)?.name||''}`:''} subtitle="Complete the fields below"
     footer={<><Btn onClick={()=>setForm(null)}>Cancel</Btn><Btn variant="solid" disabled={working} onClick={save}>{working?'Saving…':'Save configuration'}</Btn></>}>
    {form&&<div className="exadmin-form">
   {form.kind==='reasons'&&<><div><Label>Reason code *</Label><input className="form-control" value={form.data.reason_code||''} onChange={e=>setField('reason_code',e.target.value)} placeholder="Enter approved reason code"/></div><div><Label>Reason name *</Label><input className="form-control" value={form.data.reason_name||''} onChange={e=>setField('reason_name',e.target.value)} placeholder="Reason shown to operator"/></div><div><Label>Category *</Label><input className="form-control" value={form.data.category||''} onChange={e=>setField('category',e.target.value)} placeholder="Configured category"/></div><div><Label>Status</Label><select className="form-select" value={form.data.status||'ACTIVE'} onChange={e=>setField('status',e.target.value)}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></div></>}
   {form.kind==='rework'&&<>{selector('line_id','Production line',lines,'line_id',x=>x.line_name||x.line_code,'All lines')}{selector('from_route_step_id','From station',steps,'route_step_id',stepLabel,'Any station')}{selector('rework_route_step_id','Rework destination *',steps,'route_step_id',stepLabel,'Select destination')}{selector('rejection_reason_id','Applicable rejection reason',reasonRows,'rejection_reason_id',x=>x.reason_name)}<div><Label>Maximum attempts</Label><input className="form-control" type="number" min="1" value={form.data.max_attempts??1} onChange={e=>setField('max_attempts',Number(e.target.value))}/></div></>}
   {form.kind==='bypass'&&<>{selector('line_id','Production line',lines,'line_id',x=>x.line_name||x.line_code,'All lines')}{selector('route_step_id','Applicable station',steps,'route_step_id',stepLabel,'Any station') }<div><Label>Bypass scope *</Label><input className="form-control" value={form.data.bypass_scope||''} maxLength="40" onChange={e=>setField('bypass_scope',e.target.value)} placeholder="Use configured scope code"/></div><div><Label>Maximum duration (minutes)</Label><input className="form-control" type="number" min="1" value={form.data.max_duration_minutes??30} onChange={e=>setField('max_duration_minutes',Number(e.target.value))}/></div><label className="exadmin-check"><input type="checkbox" checked={boolField(form.data.reason_required)} onChange={e=>setField('reason_required',e.target.checked)}/> Reason required</label></>}
   {form.kind!=='reasons'&&<><label className="exadmin-check"><input type="checkbox" checked={boolField(form.data.approval_required)} onChange={e=>setField('approval_required',e.target.checked)}/> Approval required</label><label className="exadmin-check"><input type="checkbox" checked={boolField(form.data.is_active)} onChange={e=>setField('is_active',e.target.checked)}/> Active (enable only after validation)</label></>}
     <div className="exadmin-modal-info">Saved configuration affects future eligibility. No PLC interlock is released by saving this form. Scoped rules and role permissions are enforced by the backend.</div>
    </div>}
   </Drawer>
  </div>
}
