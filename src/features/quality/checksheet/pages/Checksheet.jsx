import React,{useCallback,useEffect,useMemo,useState} from 'react';
import api from '../../../../shared/api/client.js';
import './Checksheet.css';

const call=async(method,path,data,params)=>(await api({method,url:'/checksheet'+path,data,params})).data.data;
const err=e=>e?.response?.data?.message||e.message||'Operation failed';
const pad=n=>String(n).padStart(2,'0');
const localParts=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(v=>[v.type,v.value]));return {date:`${p.year}-${p.month}-${p.day}`,minutes:Number(p.hour)*60+Number(p.minute)};};
const defaultStep=()=>({check_point:'',value_type:'BOOLEAN',expected_boolean:true,specification:'',checking_method:'',lower_limit:'',upper_limit:'',unit:'',is_mandatory:true,action_after_abnormality:'',field_rules:{}});
const defaultTemplate=()=>({template_code:'',template_name:'',steps:[defaultStep()]});
const defaultConfig=()=>({config_code:'',activity_template_id:'',machine_id:'',shift_id:'',trigger_type:'MANUAL',interval_minutes:60,runtime_rules:{schedule:{frequency:'DAILY',weekday:1,month_day:1,per_shift:false,block_start:true,owner:'OPERATOR',due_time:'09:00'}}});
const asDate=v=>String(v||'').slice(0,10);
const Chip=({children,tone=''})=><span className={'cs2-chip '+tone}>{children}</span>;

export default function Checksheet(){
 const [configOpen,setConfigOpen]=useState(false),[adminTab,setAdminTab]=useState('templates');
 const [access,setAccess]=useState(null),[lookups,setLookups]=useState({machines:[],shifts:[]});
 const [templates,setTemplates]=useState([]),[configs,setConfigs]=useState([]),[history,setHistory]=useState([]);
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [machine,setMachine]=useState(''),[shift,setShift]=useState(''),[productionDate,setProductionDate]=useState(localParts().date);
 const [planEntry,setPlanEntry]=useState(''),[workContext,setWorkContext]=useState(null),[due,setDue]=useState([]),[selected,setSelected]=useState(null);
 const [answers,setAnswers]=useState({}),[tmpl,setTmpl]=useState(defaultTemplate),[editingTemplate,setEditingTemplate]=useState(null);
 const [cfg,setCfg]=useState(defaultConfig),[editingConfig,setEditingConfig]=useState('');
 const [filter,setFilter]=useState({machine:'',from:'',to:'',result:''}),[detail,setDetail]=useState(null);
 const has=k=>Boolean(access?.permissions?.includes('checksheet:'+k));
 const load=useCallback(async()=>{
  setLoading(true);setError('');try{
   const a=await call('get','/access');setAccess(a);
   const r=await Promise.allSettled([call('get','/lookups'),call('get','/master'),call('get','/config'),call('get','/runtime')]);
   if(r[0].status==='fulfilled')setLookups(r[0].value);if(r[1].status==='fulfilled')setTemplates(r[1].value||[]);
   if(r[2].status==='fulfilled')setConfigs(r[2].value||[]);if(r[3].status==='fulfilled')setHistory(r[3].value||[]);
   const bad=r.filter(x=>x.status==='rejected');if(bad.length)setError(bad.map(x=>err(x.reason)).join(' | '));
   try{const w=(await api.get('/operator-workstation/workspace-context',{params:{company_id:a.company_id}})).data;
    setWorkContext(w?.data||null);
   }catch{setWorkContext(null);}
  }catch(e){setError(err(e));}finally{setLoading(false);}
 },[]);
 useEffect(()=>{load();},[load]);
 useEffect(()=>{if(!machine&&lookups.machines?.length)setMachine(lookups.machines[0].machine_id);},[lookups,machine]);
 // Line-specific shift from workspace service takes precedence, shared with Production Plan.
 const currentContext=useMemo(()=>{
  const w=workContext?.workstations?.find(w=>w.machine_id===machine);
  return w?workContext?.current_shift_by_workstation?.[w.workstation_config_id]||null:null;
 },[machine,workContext]);
 useEffect(()=>{
  if(currentContext?.shift_id){setShift(String(currentContext.shift_id));setProductionDate(currentContext.business_date);return;}
  const t=localParts(),line=lookups.machines?.find(m=>m.machine_id===machine)?.line_id,list=(lookups.shifts||[]).filter(s=>!line||!s.line_id||s.line_id===line);
  const match=list.find(x=>{if(!x.shift_start_time||!x.shift_end_time)return false;
   const toMin=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5));const a=toMin(x.shift_start_time),b=toMin(x.shift_end_time);
   return a<b?t.minutes>=a&&t.minutes<b:t.minutes>=a||t.minutes<b;});
  if(match){setShift(String(match.shift_id));const st=match.shift_start_time?.slice(0,5);const en=match.shift_end_time?.slice(0,5);
   const a=Number(st.slice(0,2))*60+Number(st.slice(3,5)),b=Number(en.slice(0,2))*60+Number(en.slice(3,5));
   const d=new Date(t.date+'T12:00:00Z');if(a>=b&&t.minutes<b)d.setUTCDate(d.getUTCDate()-1);
   setProductionDate(d.toISOString().slice(0,10));
  }
 },[lookups,currentContext]);
 const entries=useMemo(()=>workContext?.plan_entries?.filter(p=>p.machine_id===machine&&String(p.shift_id)===String(shift)&&asDate(p.plan_date)===productionDate)||[],[workContext,machine,shift,productionDate]);
 useEffect(()=>{setPlanEntry(p=>entries.some(x=>x.plan_entry_id===p)?p:(entries[0]?.plan_entry_id||''));},[entries]);
 const refreshDue=useCallback(async()=>{
  if(!machine||!shift){setDue([]);return;}
  try{const r=await call('get','/due',null,{machine_id:machine,shift_id:Number(shift),business_date:productionDate,...(planEntry?{plan_entry_id:planEntry}:{})});setDue(Array.isArray(r)?r:[]);setError('');}
  catch(e){setDue([]);setError('Could not load due checksheets: '+err(e));}
 },[machine,shift,productionDate,planEntry]);
 useEffect(()=>{refreshDue();},[refreshDue]);
 useEffect(()=>{const timer=setInterval(()=>{load();},60000);return()=>clearInterval(timer);},[load]);
 const machineName=id=>lookups.machines?.find(x=>x.machine_id===id)?.machine_name||'Unassigned machine';
 const shiftName=id=>lookups.shifts?.find(x=>String(x.shift_id)===String(id))?.shift_name||'Shift '+id;
 const act=async(fn,success)=>{setBusy(true);setError('');setMessage('');try{await fn();setMessage(success||'Saved successfully');await load();await refreshDue();}catch(e){setError(err(e));}finally{setBusy(false);}};
 const templateFor=id=>templates.find(t=>t.activity_template_id===id);
 const startInspection=entry=>{setSelected(entry);setAnswers({});setError('');};
 const answer=(id,key,value)=>setAnswers(p=>({...p,[id]:{...p[id],[key]:value}}));
 const submit=()=>{const templ=templateFor(selected.activity_template_id);
  const results=(templ?.steps||[]).filter(st=>st.field_rules?.hidden!==true).map(st=>({step_id:st.activity_template_step_id,...(answers[st.activity_template_step_id]||{value:null,remarks:''})}));
  const idempotency_key=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
  act(async()=>{await call('post','/execute',{config_id:selected.config_id,machine_id:machine,shift_id:Number(shift),business_date:productionDate,plan_entry_id:planEntry||null,idempotency_key,results});setSelected(null);},'Inspection submitted and saved in history');
 };
 const saveTemplate=()=>{const steps=tmpl.steps.map(s=>({...s,lower_limit:s.value_type==='NUMBER'&&s.lower_limit!==''?Number(s.lower_limit):null,upper_limit:s.value_type==='NUMBER'&&s.upper_limit!==''?Number(s.upper_limit):null}));
  act(async()=>{if(editingTemplate)await call('put','/master/'+editingTemplate,{template_name:tmpl.template_name,steps});else await call('post','/master',{...tmpl,steps});setTmpl(defaultTemplate());setEditingTemplate(null);},editingTemplate?'New template version published':'Template created');
 };
 const beginTemplate=t=>{setEditingTemplate(t.activity_template_id);setTmpl({template_code:t.template_code,template_name:t.template_name,steps:t.steps.map(s=>({check_point:s.check_point,value_type:s.value_type,expected_boolean:s.expected_boolean,specification:s.specification||'',checking_method:s.checking_method||'',lower_limit:s.lower_limit??'',upper_limit:s.upper_limit??'',unit:s.unit||'',is_mandatory:s.is_mandatory,action_after_abnormality:s.action_after_abnormality||'',field_rules:s.field_rules||{}}))});window.scrollTo?.({top:0,behavior:'smooth'});};
 const sched=cfg.runtime_rules.schedule;
 const updateSched=(key,value)=>setCfg(p=>({...p,runtime_rules:{...p.runtime_rules,schedule:{...p.runtime_rules.schedule,[key]:value}}}));
 const saveConfig=()=>act(async()=>{
  if(editingConfig){await call('put','/config/'+editingConfig,{is_active:cfg.is_active!==false,runtime_rules:cfg.runtime_rules});setEditingConfig('');}
  else await call('post','/config',{...cfg,shift_id:cfg.shift_id?Number(cfg.shift_id):null,interval_minutes:cfg.trigger_type==='INTERVAL'?Number(cfg.interval_minutes):null});
  setCfg(defaultConfig());
 },'Schedule configuration saved');
 const editConfig=c=>{setEditingConfig(c.checksheet_config_id);setCfg({...c,shift_id:c.shift_id||'',runtime_rules:{...c.runtime_rules,schedule:{...defaultConfig().runtime_rules.schedule,...(c.runtime_rules?.schedule||{})}}});};
 const list=useMemo(()=>history.filter(x=>(!filter.machine||x.machine_id===filter.machine)&&(!filter.from||asDate(x.business_date)>=filter.from)&&(!filter.to||asDate(x.business_date)<=filter.to)&&(!filter.result||x.result_status===filter.result)),[history,filter]);
 const currentDue=due.filter(x=>x.due),passed=currentDue.filter(x=>x.status==='PASS'),pending=currentDue.filter(x=>x.status!=='PASS');
 const blocked=pending.filter(x=>x.block_start),failed=pending.filter(x=>x.status==='NOK');
 const completionRate=currentDue.length?Math.round(passed.length/currentDue.length*100):0;
 const machineHistory=history.filter(x=>x.machine_id===machine);
 const recentRuns=machineHistory.filter(x=>asDate(x.business_date)===productionDate);
 const activeConfigs=configs.filter(c=>c.is_active && (!machine || c.machine_id===machine));
 const weeklyTotal=machineHistory.filter(x=>{const d=new Date(productionDate+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-6);return asDate(x.business_date)>=d.toISOString().slice(0,10) && asDate(x.business_date)<=productionDate;}).length;
  const trend=Array.from({length:7},(_,i)=>{const date=new Date(productionDate+'T12:00:00Z');date.setUTCDate(date.getUTCDate()-6+i);const day=date.toISOString().slice(0,10);const rows=machineHistory.filter(x=>asDate(x.business_date)===day);return {day,label:day.slice(5),ok:rows.filter(x=>x.result_status==='OK').length,nok:rows.filter(x=>x.result_status==='NOK').length,total:rows.length};});
 const trendMax=Math.max(1,...trend.map(x=>x.total));
 return <div className="cs-page cs2-page">
  <header className="cs-header cs2-header cs3-header"><div><div className="cs-eyebrow">QUALITY MANAGEMENT / CHECKSHEET</div><h1>Checksheet Management</h1><p>Live inspection readiness, scheduled checks and audit history in one workspace.</p></div><div className="cs3-header-actions"><button className="cs3-quiet" onClick={load} disabled={loading}>{loading?'Loading…':'↻ Refresh'}</button><button className="cs3-quiet" onClick={()=>{setAdminTab('reports');setConfigOpen(true);}}>▤ Reports</button>{has('config')&&<button className="cs3-quiet" onClick={()=>{setAdminTab('templates');setConfigOpen(true);}}>⚙ Configuration</button>}</div></header>
  {error&&<div className="cs-alert cs-error" role="alert">{error}</div>}{message&&<div className="cs-alert cs-good">{message}</div>}
  <div className="cs3-main">
   <div className="cs2-title"><div><h2>Today's Due Inspections</h2><p>Inspections automatically recur at the next configured period.</p></div><Chip tone="neutral">{productionDate}</Chip></div>
   <section className="cs-card cs2-context"><label>Machine<select value={machine} onChange={e=>{setMachine(e.target.value);setSelected(null);}}><option value="">Select machine</option>{lookups.machines?.map(m=><option value={m.machine_id} key={m.machine_id}>{m.machine_name}</option>)}</select></label><label>Shift<select value={shift} onChange={e=>setShift(e.target.value)}><option value="">Select shift</option>{lookups.shifts?.map(s=><option key={s.shift_id} value={s.shift_id}>{s.shift_name}</option>)}</select></label><label>Production date<input type="date" value={productionDate} onChange={e=>setProductionDate(e.target.value)}/></label><label>Current generated plan entry<select value={planEntry} onChange={e=>setPlanEntry(e.target.value)}><option value="">{entries.length?'Select plan entry':'No current plan entry'}</option>{entries.map(p=><option key={p.plan_entry_id} value={p.plan_entry_id}>{p.plan_no||p.plan_entry_id}</option>)}</select></label></section>
   <section className="cs3-overview" aria-label="Current inspection status">
    <div className="cs3-metric cs3-simple"><span>Due inspections</span><strong>{currentDue.length}</strong><small>For selected machine and shift</small></div>
    <div className="cs3-metric cs3-simple"><span>Completed</span><strong className="cs3-green">{passed.length}</strong><small>PASS in current period</small></div>
    <div className="cs3-metric cs3-simple"><span>Pending</span><strong className="cs3-amber">{pending.length}</strong><small>{failed.length} NOK attempt(s)</small></div>
    <div className="cs3-metric cs3-simple"><span>Active schedules</span><strong>{activeConfigs.length}</strong><small>{weeklyTotal} total checks in 7 days</small></div>
   </section>
   <section className="cs3-insight-grid cs3-simple-insights">
    <div className="cs-card cs3-insight cs3-summary-card"><div className="cs2-title"><div><h2>Inspection summary</h2><p>Simple completion view for the selected period.</p></div><Chip>{completionRate}% complete</Chip></div><div className="cs3-summary-lines">
      <div className="cs3-line"><div><span>Completion</span><strong>{passed.length} / {currentDue.length || 0}</strong></div><div className="cs3-bar"><span style={{width:completionRate+'%'}}/></div></div>
      <div className="cs3-line"><div><span>Start-blocking checks</span><strong>{blocked.length}</strong></div><div className="cs3-bar cs3-bar-warn"><span style={{width:(currentDue.length?Math.min(100,Math.round(blocked.length/currentDue.length*100)):0)+'%'}}/></div></div>
      <div className="cs3-summary-notes">
       <span><i className="cs3-dot cs3-ok"/> Passed <b>{passed.length}</b></span>
       <span><i className="cs3-dot cs3-pending"/> Pending <b>{pending.length}</b></span>
       <span><i className="cs3-dot cs3-failed"/> NOK attempts <b>{failed.length}</b></span>
      </div>
    </div></div>
    <div className="cs-card cs3-insight cs3-summary-card"><div className="cs2-title"><div><h2>7-day activity</h2><p>Recorded checks for the selected machine.</p></div><Chip>{recentRuns.length} today</Chip></div><div className="cs3-mini-trend" role="img" aria-label="Seven-day inspection activity">{trend.map(t=><div className="cs3-mini-col" key={t.day} title={`${t.day}: ${t.total} checks`}><div className="cs3-mini-bar"><span style={{height:(t.total/trendMax*100)+'%'}}/></div><small>{t.label}</small><b>{t.total}</b></div>)}</div></div>
   </section>
   <section className="cs-card"><div className="cs2-title"><div><h2>Due Checksheets</h2><p>Fill or correct the checks due for the current machine, shift and date.</p></div><button onClick={refreshDue}>↻ Reload due</button></div>
    <div className="cs-table-scroll"><table><thead><tr><th>Checksheet</th><th>Frequency</th><th>Owner</th><th>Occurrence</th><th>Status</th><th>Action</th></tr></thead><tbody>
     {currentDue.map(d=><tr key={d.config_id}><td><strong>{d.template_name}</strong><div className="cs3-row-sub">{d.config_code}{d.due_time?' · '+d.due_time:''}</div></td><td>{d.frequency}</td><td>{d.owner}</td><td>{d.period}<div className="cs3-row-sub">{d.attempt_count} attempt(s)</div></td><td><div className="cs3-status-wrap"><Chip tone={d.status==='PASS'?'good':d.status==='NOK'?'bad':'warn'}>{d.status}</Chip>{d.block_start&&d.status!=='PASS'&&<Chip tone="bad">START BLOCK</Chip>}</div></td><td>{has('execute')&&d.status!=='PASS'?<button className="cs-primary" onClick={()=>startInspection(d)}>{d.status==='NOK'?'Correct & Reinspect':'Fill Checksheet'}</button>:<span className="cs-muted">No action</span>}</td></tr>)}
     {!currentDue.length&&<tr><td colSpan="6"><div className="cs2-empty">No checksheets due for this machine, date and shift. Check Configuration → Scheduling if a sheet is expected.</div></td></tr>}
    </tbody></table></div>
    {due.filter(x=>!x.due).length>0&&<details className="cs2-notdue"><summary>{due.filter(x=>!x.due).length} other assigned checksheets (not scheduled today)</summary>{due.filter(x=>!x.due).map(x=><p key={x.config_id}>{x.template_name} · {x.frequency} · {x.reason||'Not due in this period'}</p>)}</details>}
   </section>
   <section className="cs-card"><div className="cs2-title"><h2>Recent Inspection History</h2><Chip>{history.filter(e=>e.machine_id===machine).length} attempts</Chip></div><div className="cs-table-scroll"><table><thead><tr><th>Business date</th><th>Checksheet</th><th>Shift</th><th>Result</th></tr></thead><tbody>{history.filter(e=>e.machine_id===machine).slice(0,12).map(e=><tr key={e.activity_execution_id}><td>{asDate(e.business_date)}</td><td>{e.template_name}</td><td>{shiftName(e.shift_id)}</td><td><Chip tone={e.result_status==='OK'?'good':'bad'}>{e.result_status}</Chip></td></tr>)}{!history.filter(e=>e.machine_id===machine).length&&<tr><td colSpan="4" className="cs-empty">No inspection history found for the selected machine.</td></tr>}</tbody></table></div></section>
  </div>
  {configOpen&&<div className="cs3-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setConfigOpen(false);}}><aside className="cs3-drawer cs3-config-drawer" role="dialog" aria-modal="true" aria-label="Checksheet configuration and reports"><div className="cs3-drawer-head"><div><div className="cs-eyebrow">CHECKSHEET MANAGEMENT</div><h2>{adminTab==='reports'?'Inspection Reports':'Configuration'}</h2><p>Manage templates, scheduling and inspection evidence.</p></div><button aria-label="Close configuration" onClick={()=>setConfigOpen(false)}>✕</button></div>
   <nav className="cs2-tabs">{[...(has('config')?[['templates','Template Master'],['scheduling','Scheduling & Assignment']]:[]),['reports','Activity & Reports']].map(([v,l])=><button key={v} className={adminTab===v?'active':''} onClick={()=>setAdminTab(v)}>{l}</button>)}</nav>
   {adminTab==='templates'&&<><section className="cs-card"><div className="cs2-title"><div><h2>{editingTemplate?'Create New Template Version':'New Checksheet Template'}</h2><p>Every checkpoint has an expected value and inspection rules. Existing history remains unchanged.</p></div>{editingTemplate&&<button onClick={()=>{setEditingTemplate(null);setTmpl(defaultTemplate());}}>Cancel edit</button>}</div>
    <div className="cs-grid"><label>Template code<input disabled={!!editingTemplate} value={tmpl.template_code} onChange={e=>setTmpl(p=>({...p,template_code:e.target.value}))}/></label><label>Template name<input value={tmpl.template_name} onChange={e=>setTmpl(p=>({...p,template_name:e.target.value}))}/></label></div>
    <h3>Checkpoints</h3>{tmpl.steps.map((st,i)=><div className="cs-step" key={i}><div className="cs2-title"><strong>Checkpoint {i+1}</strong><button disabled={tmpl.steps.length===1} onClick={()=>setTmpl(p=>({...p,steps:p.steps.filter((_,j)=>j!==i)}))}>Remove</button></div>
     <div className="cs-grid"><label>Checkpoint<input value={st.check_point} onChange={e=>setTmpl(p=>({...p,steps:p.steps.map((s,j)=>j===i?{...s,check_point:e.target.value}:s)}))}/></label>
     <label>Response type<select value={st.value_type} onChange={e=>setTmpl(p=>({...p,steps:p.steps.map((s,j)=>j===i?{...s,value_type:e.target.value}:s)}))}>{['BOOLEAN','NUMBER','TEXT'].map(x=><option key={x}>{x}</option>)}</select></label>
     <label>Specification<input value={st.specification} onChange={e=>setTmpl(p=>({...p,steps:p.steps.map((s,j)=>j===i?{...s,specification:e.target.value}:s)}))}/></label>
     <label>Checking method<input value={st.checking_method} onChange={e=>setTmpl(p=>({...p,steps:p.steps.map((s,j)=>j===i?{...s,checking_method:e.target.value}:s)}))}/></label>
     {st.value_type==='BOOLEAN'?<label>Expected<select value={String(st.expected_boolean)} onChange={e=>setTmpl(p=>({...p,steps:p.steps.map((s,j)=>j===i?{...s,expected_boolean:e.target.value==='true'}:s)}))}><option value="true">Yes / OK</option><option value="false">No</option></select></label>:st.value_type==='NUMBER'?<><label>Minimum<input type="number" value={st.lower_limit} onChange={e=>setTmpl(p=>({...p,steps:p.steps.map((s,j)=>j===i?{...s,lower_limit:e.target.value}:s)}))}/></label><label>Maximum<input type="number" value={st.upper_limit} onChange={e=>setTmpl(p=>({...p,steps:p.steps.map((s,j)=>j===i?{...s,upper_limit:e.target.value}:s)}))}/></label><label>Unit<input value={st.unit} onChange={e=>setTmpl(p=>({...p,steps:p.steps.map((s,j)=>j===i?{...s,unit:e.target.value}:s)}))}/></label></>:null}
     <label>Action if NOK<input value={st.action_after_abnormality} onChange={e=>setTmpl(p=>({...p,steps:p.steps.map((s,j)=>j===i?{...s,action_after_abnormality:e.target.value}:s)}))}/></label>
     <label className="cs2-inline"><input type="checkbox" checked={st.is_mandatory} onChange={e=>setTmpl(p=>({...p,steps:p.steps.map((s,j)=>j===i?{...s,is_mandatory:e.target.checked}:s)}))}/> Mandatory</label></div></div>)}
    <div className="cs-actions"><button onClick={()=>setTmpl(p=>({...p,steps:[...p.steps,defaultStep()]}))}>+ Add checkpoint</button><button className="cs-primary" disabled={busy||!has('config')} onClick={saveTemplate}>{editingTemplate?'Publish New Version':'Save Template'}</button></div>
   </section><section className="cs-card"><h2>Existing Templates</h2><div className="cs-table-scroll"><table><thead><tr><th>Code</th><th>Name</th><th>Version</th><th>Checkpoints</th><th>Status</th><th>Actions</th></tr></thead><tbody>{templates.map(t=><tr key={t.activity_template_id}><td>{t.template_code}</td><td>{t.template_name}</td><td>{t.version_no}</td><td>{t.steps?.length||0}</td><td><Chip tone={t.is_active?'good':'neutral'}>{t.is_active?'Active':'Inactive'}</Chip></td><td><button onClick={()=>beginTemplate(t)} disabled={!t.is_active||!has('config')}>Edit / Version</button> <button disabled={!has('config')} onClick={()=>act(()=>call('put','/master/'+t.activity_template_id,{is_active:!t.is_active}),t.is_active?'Deactivated':'Activated')}>{t.is_active?'Deactivate':'Activate'}</button></td></tr>)}</tbody></table></div></section></>}
   {adminTab==='scheduling'&&<><section className="cs-card"><div className="cs2-title"><div><h2>{editingConfig?'Edit Assignment':'New Recurring Assignment'}</h2><p>One saved template can recur Daily, Weekly, Monthly, by Shift or by Plan Entry.</p></div>{editingConfig&&<button onClick={()=>{setEditingConfig('');setCfg(defaultConfig());}}>Cancel edit</button>}</div>
    <div className="cs-grid"><label>Assignment code<input disabled={!!editingConfig} value={cfg.config_code} onChange={e=>setCfg(p=>({...p,config_code:e.target.value}))}/></label><label>Template<select disabled={!!editingConfig} value={cfg.activity_template_id} onChange={e=>setCfg(p=>({...p,activity_template_id:e.target.value}))}><option value="">Select existing template</option>{templates.filter(t=>t.is_active).map(t=><option value={t.activity_template_id} key={t.activity_template_id}>{t.template_name} · v{t.version_no}</option>)}</select></label><label>Machine<select disabled={!!editingConfig} value={cfg.machine_id} onChange={e=>setCfg(p=>({...p,machine_id:e.target.value}))}><option value="">Select machine</option>{lookups.machines?.map(m=><option value={m.machine_id} key={m.machine_id}>{m.machine_name}</option>)}</select></label><label>Shift<select disabled={!!editingConfig} value={cfg.shift_id} onChange={e=>setCfg(p=>({...p,shift_id:e.target.value}))}><option value="">All shifts</option>{lookups.shifts?.map(s=><option value={s.shift_id} key={s.shift_id}>{s.shift_name}</option>)}</select></label>
     <label>Frequency<select value={sched.frequency} onChange={e=>updateSched('frequency',e.target.value)}>{['DAILY','WEEKLY','MONTHLY','SHIFT','PER_PLAN','MANUAL'].map(x=><option key={x}>{x}</option>)}</select></label>
     {sched.frequency==='WEEKLY'&&<label>Due weekday<select value={sched.weekday} onChange={e=>updateSched('weekday',Number(e.target.value))}>{['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((x,i)=><option key={i} value={i}>{x}</option>)}</select></label>}
     {sched.frequency==='MONTHLY'&&<label>Due day<input type="number" min="1" max="31" value={sched.month_day} onChange={e=>updateSched('month_day',Number(e.target.value))}/></label>}
     <label>Due time (plant local)<input type="time" value={sched.due_time||'09:00'} onChange={e=>updateSched('due_time',e.target.value)}/></label>
     <label>Responsible team<select value={sched.owner||'OPERATOR'} onChange={e=>updateSched('owner',e.target.value)}><option>OPERATOR</option><option>MAINTENANCE</option><option>QUALITY</option></select></label>
     <label className="cs2-inline"><input type="checkbox" checked={Boolean(sched.block_start)} onChange={e=>updateSched('block_start',e.target.checked)}/> Mandatory before START (software readiness)</label>
     {sched.frequency==='DAILY'&&<label className="cs2-inline"><input type="checkbox" checked={Boolean(sched.per_shift)} onChange={e=>updateSched('per_shift',e.target.checked)}/> Due separately each shift</label>}</div>
    <div className="cs-actions"><button className="cs-primary" disabled={busy||!has('config')} onClick={saveConfig}>Save Assignment</button></div></section>
    <section className="cs-card"><h2>Saved Assignments</h2><div className="cs-table-scroll"><table><thead><tr><th>Code</th><th>Machine</th><th>Template</th><th>Frequency</th><th>Owner</th><th>Status</th><th>Action</th></tr></thead><tbody>{configs.map(c=><tr key={c.checksheet_config_id}><td>{c.config_code}</td><td>{machineName(c.machine_id)}</td><td>{c.template_name}</td><td><Chip>{c.runtime_rules?.schedule?.frequency||'MANUAL'}</Chip></td><td>{c.runtime_rules?.schedule?.owner||'OPERATOR'}</td><td>{c.is_active?'Active':'Inactive'}</td><td><button onClick={()=>editConfig(c)} disabled={!has('config')}>Edit</button> <button disabled={!has('config')} onClick={()=>act(()=>call('put','/config/'+c.checksheet_config_id,{is_active:!c.is_active}),c.is_active?'Deactivated':'Activated')}>{c.is_active?'Deactivate':'Activate'}</button></td></tr>)}</tbody></table></div></section>
   </>}
   {adminTab==='reports'&&<><section className="cs2-stats"><div><strong>{list.length}</strong><span>Executions</span></div><div><strong>{list.filter(x=>x.result_status==='OK').length}</strong><span>PASS</span></div><div><strong>{list.filter(x=>x.result_status==='NOK').length}</strong><span>NOK attempts</span></div></section>
    <section className="cs-card"><h2>Inspection Activity & Reports</h2><div className="cs-grid"><label>Machine<select value={filter.machine} onChange={e=>setFilter(p=>({...p,machine:e.target.value}))}><option value="">All machines</option>{lookups.machines?.map(m=><option key={m.machine_id} value={m.machine_id}>{m.machine_name}</option>)}</select></label><label>From<input type="date" value={filter.from} onChange={e=>setFilter(p=>({...p,from:e.target.value}))}/></label><label>To<input type="date" value={filter.to} onChange={e=>setFilter(p=>({...p,to:e.target.value}))}/></label><label>Result<select value={filter.result} onChange={e=>setFilter(p=>({...p,result:e.target.value}))}><option value="">All</option><option value="OK">PASS</option><option>NOK</option></select></label></div>
    <div className="cs-table-scroll"><table><thead><tr><th>Date</th><th>Machine</th><th>Checksheet</th><th>Shift</th><th>Result</th><th>Evidence</th></tr></thead><tbody>{list.map(e=><tr key={e.activity_execution_id}><td>{asDate(e.business_date)}</td><td>{machineName(e.machine_id)}</td><td>{e.template_name}</td><td>{shiftName(e.shift_id)}</td><td><Chip tone={e.result_status==='OK'?'good':'bad'}>{e.result_status}</Chip></td><td><button onClick={async()=>{try{setDetail(await call('get','/runtime/'+e.activity_execution_id));}catch(e){setError(err(e));}}}>Details</button></td></tr>)}</tbody></table></div></section>
    {detail&&<section className="cs-card"><div className="cs2-title"><h2>Inspection Evidence</h2><button onClick={()=>setDetail(null)}>Close</button></div><p>{detail.execution.activity_execution_id}</p><div className="cs-table-scroll"><table><thead><tr><th>Checkpoint</th><th>Value</th><th>Result</th><th>Remarks</th></tr></thead><tbody>{detail.results.map((r,i)=><tr key={i}><td>{detail.execution.config_snapshot?.steps?.find(s=>s.activity_template_step_id===r.activity_template_step_id)?.check_point||'Checkpoint'}</td><td>{r.boolean_value===null||r.boolean_value===undefined?r.numeric_value??r.text_value:String(r.boolean_value)}</td><td>{r.result_status}</td><td>{r.remarks||'—'}</td></tr>)}</tbody></table></div></section>}
   </>}
  </aside></div>}
  {selected&&<div className="cs3-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}}><aside className="cs3-drawer cs3-inspection-drawer" role="dialog" aria-modal="true" aria-label="Fill checksheet"><section className="cs-card cs2-inspection"><div className="cs2-title"><div><h2>{selected.template_name}</h2><p>Checkpoint responses are evaluated by the server. Remarks are required for NOK.</p></div><button onClick={()=>setSelected(null)}>Close</button></div>
    {templateFor(selected.activity_template_id)?.steps.filter(s=>s.field_rules?.hidden!==true).map(s=>{const a=answers[s.activity_template_step_id]||{};return <div className="cs2-checkpoint" key={s.activity_template_step_id}><div><strong>{s.step_no}. {s.check_point}</strong>{s.is_mandatory&&<Chip tone="warn">Required</Chip>}<p>{s.specification||''} {s.checking_method?' · '+s.checking_method:''}</p></div>
     {s.value_type==='BOOLEAN'?<div className="cs2-choice"><button className={a.value===true?'picked':''} onClick={()=>answer(s.activity_template_step_id,'value',true)}>Yes / OK</button><button className={a.value===false?'picked':''} onClick={()=>answer(s.activity_template_step_id,'value',false)}>No / NOK</button></div>:<input type={s.value_type==='NUMBER'?'number':'text'} placeholder={s.value_type==='NUMBER'?`Min ${s.lower_limit??'—'} / Max ${s.upper_limit??'—'} ${s.unit||''}`:'Enter response'} value={a.value??''} onChange={e=>answer(s.activity_template_step_id,'value',s.value_type==='NUMBER'?(e.target.value===''?null:Number(e.target.value)):e.target.value)}/>}
     <input placeholder="Remarks (required for NOK)" value={a.remarks||''} onChange={e=>answer(s.activity_template_step_id,'remarks',e.target.value)}/></div>;})}
    <div className="cs3-sticky-footer"><button onClick={()=>setSelected(null)}>Cancel</button><button className="cs-primary" onClick={submit} disabled={busy}>{busy?'Submitting…':'Submit Inspection'}</button></div>
   </section></aside></div>}
 </div>;
}
