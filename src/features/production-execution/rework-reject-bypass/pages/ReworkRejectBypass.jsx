import React, {useCallback, useMemo, useState} from 'react';
import {exceptionDeskApi as API} from '../api/reworkRejectBypass.service.js';
import './ReworkRejectBypass.css';
import ExceptionAdmin from './ExceptionAdmin.jsx';
import {Modal} from 'react-bootstrap';
import {PageHead,Btn,Segmented} from '../../../../shared/ui/Kit.jsx';
import {Settings2 as ConfigIcon} from 'lucide-react';
import '../../../../shared/components/PlanningModule.css';
import api from '../../../../shared/api/client.js';
import {useEffect} from 'react';

const OPTIONS = [
  {key:'REJECT', title:'Record rejection', icon:'⊗', description:'Record a failed unit and its reason'},
  {key:'REWORK', title:'Send for rework', icon:'↺', description:'Correct a previously rejected unit'},
  {key:'BYPASS', title:'Request bypass', icon:'⚑', description:'Submit a controlled exception request'}
];
const errorText = e => e?.response?.data?.message || e?.message || 'Request failed. Try again.';
const asDate = v => { if(!v) return '—'; const d = new Date(v); return Number.isNaN(d.valueOf()) ? String(v) : d.toLocaleString(); };
const newKey = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const labelStatus = s => String(s || 'UNKNOWN').replaceAll('_',' ');

export default function ReworkRejectBypass(){
  const [configOpen,setConfigOpen] = useState(false);
  const [canAdminView,setCanAdminView] = useState(false);
  useEffect(()=>{let active=true;api.get('/rework-reject-bypass/master').then(()=>{if(active)setCanAdminView(true)}).catch(()=>{});return ()=>{active=false}},[]);
  const [input,setInput] = useState('');
  const [identifier,setIdentifier] = useState('');
  const [runtime,setRuntime] = useState(null);
  const [history,setHistory] = useState([]);
  const [tab,setTab] = useState('operate');
  const [action,setAction] = useState('');
  const [reason,setReason] = useState('');
  const [remark,setRemark] = useState('');
  const [confirm,setConfirm] = useState(false);
  const [loading,setLoading] = useState(false);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [requestKey,setRequestKey] = useState(newKey);
  const indexed = Boolean(runtime?.context?.indexed);
  const contextReady = Boolean(runtime?.context?.ready);
  const actions = runtime?.actions || {};
  const selected = action ? actions[action.toLowerCase()] : null;
  const available = OPTIONS.filter(o=>actions[o.key.toLowerCase()]?.enabled);
  const reasons = runtime?.reasons || [];
  const selectedReason = reasons.find(r=>r.rejection_reason_id===reason);
  const stage = !runtime ? 1 : !contextReady ? 2 : !action ? 3 : 4;
  const canSubmit = Boolean(selected?.enabled) && (action==='BYPASS' ? remark.trim().length >= 5 : Boolean(reason));
  const reload = useCallback(async (value, preserve = false)=>{
    const id = String(value || '').trim();
    if(!id){setError('Scan or enter the Engine / VIN / Serial number.');return;}
    setLoading(true);setError('');setNotice('');setConfirm(false);
    try {
      // Load the core identity first; missing history must not hide a valid engine.
      const data = await API.resolve(id);
      setRuntime(data);
      setIdentifier(id);
      setInput(id);
      if(!preserve){setAction('');setReason('');setRemark('');}
      setRequestKey(newKey());
      try {const h = await API.history(id); setHistory(h?.records || []);}
      catch {setHistory([]);}
    } catch(e){setRuntime(null);setHistory([]);setIdentifier('');setError(errorText(e));}
    finally {setLoading(false);}
  },[]);
  const pick = value => {
    if(!actions[value.toLowerCase()]?.enabled) return;
    setAction(value);
    setReason(value==='REWORK' ? runtime?.latest_rejection?.reason_id || '' : '');
    setRemark('');setConfirm(false);setError('');setNotice('');setRequestKey(newKey());
  };
  const submit = async () => {
    if(!canSubmit || saving)return;
    if(!confirm){setConfirm(true);return;}
    setSaving(true);setError('');
    try{
      await API.execute({identifier,action,reason_id:action==='BYPASS'?undefined:reason,rejection_event_id:action==='REWORK'?runtime?.latest_rejection?.id:undefined,remark,request_key:requestKey});
      await reload(identifier,false);
      setNotice(action==='BYPASS'?'Bypass request recorded. It is not yet approved or active.':action==='REWORK'?'Rework event recorded. Physical movement requires confirmation.':'Rejection recorded. Normal progression remains subject to backend rules.');
    }catch(e){setError(errorText(e));setConfirm(false);}
    finally{setSaving(false);}
  };
  const compactIssues=useMemo(()=>[...new Set(runtime?.context?.issues||[])], [runtime]);
  return <main className="oxdesk container-fluid ox-master-scope">
    <PageHead crumb="PRODUCTION EXECUTION" title="Exception Desk" subtitle="Scan an engine, check its station and take the permitted action">
      <div className="kit-head__actions">{canAdminView&&<Btn onClick={()=>setConfigOpen(true)} icon={<ConfigIcon size={15}/>}>Configuration</Btn>}</div>
    </PageHead>
    <div className="ox-plan-views"><Segmented options={[{value:'operate',label:'Operator'},{value:'history',label:'History'},...(canAdminView?[{value:'events',label:'Event analytics'}]:[])]} value={tab} onChange={setTab}/></div>
    {tab==='events' ? <ExceptionAdmin section="events"/> : <>
    <nav className="oxdesk-steps" aria-label="Workflow progress">{['Scan engine','Check position','Choose action','Review & save'].map((s,i)=><span className={stage===i+1?'current':stage>i+1?'passed':''} key={s}><b>{stage>i+1?'✓':i+1}</b>{s}</span>)}</nav>
    <section className="oxdesk-scan">
      <label htmlFor="ox-engine">Engine / VIN / Serial</label>
      <div className="oxdesk-scanline"><input id="ox-engine" autoFocus value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&reload(input)} placeholder="Scan barcode or enter engine number"/><button disabled={loading} onClick={()=>reload(input)}>{loading?'Checking…':'Find engine'}</button></div>
    </section>
    {error&&<div role="alert" className="oxdesk-alert error">{error}</div>}
    {notice&&<div role="status" className="oxdesk-alert good">{notice}</div>}
    {!runtime && !loading && <section className="oxdesk-empty"><div className="oxdesk-big-icon">▦</div><h2>Scan an engine to begin</h2><p>Its current station and permitted actions will appear here.</p></section>}
    {runtime&& <>
      <section className="oxdesk-unit">
        <div><span className="oxdesk-small">ENGINE</span><h2>{runtime.engine?.identifier||identifier}</h2><span className="oxdesk-pill">{labelStatus(runtime.engine?.status)}</span></div>
        <div><span className="oxdesk-small">CURRENT STATION</span><strong>{runtime.engine?.station_name || 'Not yet indexed'}</strong><span>{runtime.engine?.station_code||runtime.engine?.step_code||'No verified station event'}</span></div>
        <div><span className="oxdesk-small">PROCESS STEP</span><strong>{runtime.engine?.step_name||'Not available'}</strong><span>{runtime.engine?.operation_name||''}</span></div>
        <button className="oxdesk-ghost" disabled={loading} onClick={()=>reload(identifier,true)}>↻ Refresh</button>
      </section>
      {tab==='history' ? <section className="oxdesk-history"><div className="oxdesk-historytop"><h2>Recorded exceptions</h2><button className="oxdesk-ghost" onClick={()=>reload(identifier,true)}>↻ Refresh</button></div>{history.length===0?<p>No exception events found for this engine.</p>:<div className="oxdesk-timeline">{history.map((e,i)=><div className="oxdesk-event" key={`${e.type}-${e.id||i}`}><div className="oxdesk-dot"/><div><strong>{labelStatus(e.type)}</strong><span>{asDate(e.at)}</span><p>{e.status||'Recorded'}</p></div></div>)}</div>}</section>
      : <>
        {!contextReady ? <section className="oxdesk-blocked" role="status"><div className="oxdesk-blocked-icon">!</div><div><h2>{!indexed?'Engine found — line entry not verified':'Station found — action prerequisites incomplete'}</h2><p>{!indexed?'This engine exists, but WF07 has no verified current station. Rework, rejection and bypass cannot be performed here yet.':'The unit has a position, but additional execution context or configuration must be resolved before an exception can be submitted.'}</p><div className="oxdesk-nextstep"><strong>What to do next</strong><span>{!indexed?'Open Line Indexing and confirm the engine has entered the line through a validated PLC/POKO or authorized indexing event.':'Review the configured route step, operation, production plan and rule eligibility.'}</span></div><a className="oxdesk-link" href="/line-indexing-unit-movement">Open Line Indexing →</a><details className="oxdesk-details"><summary>Technical details for supervisor / administrator</summary><ul>{compactIssues.map((issue,i)=><li key={i}>{issue}</li>)}</ul></details></div></section>
        : <><div className="oxdesk-sectiontitle"><h2>Choose what happened</h2><span>{available.length===0?'No action currently eligible':`${available.length} permitted action${available.length===1?'':'s'}`}</span></div>
          {available.length>0?<div className="oxdesk-actions">{available.map(o=><button key={o.key} onClick={()=>pick(o.key)} className={`oxdesk-action ${action===o.key?'selected':''}`} aria-pressed={action===o.key}><span className="oxdesk-actionicon">{o.icon}</span><strong>{o.title}</strong><span>{o.description}</span><span className="oxdesk-action-available">Available</span></button>)}</div>:<section className="oxdesk-blocked"><div className="oxdesk-blocked-icon">!</div><div><h2>No exception action is currently permitted</h2><p>The station was verified, but no matching configured rule is eligible.</p><details className="oxdesk-details"><summary>Why are actions unavailable?</summary><ul>{OPTIONS.map(o=><li key={o.key}><strong>{o.title}: </strong>{actions[o.key.toLowerCase()]?.reason||'Not configured'}</li>)}</ul></details></div></section>}
          {action&&selected?.enabled&&<section className="oxdesk-form"><div className="oxdesk-form-head"><span className="oxdesk-small">STEP 4 · COMPLETE ACTION</span><h2>{OPTIONS.find(o=>o.key===action)?.title}</h2><button className="oxdesk-ghost" onClick={()=>{setAction('');setConfirm(false)}}>Change action</button></div>
            {action!=='BYPASS'&&<><label htmlFor="ox-reason">{action==='REWORK'?'Recorded rejection reason':'Reason for rejection'} *</label><select id="ox-reason" value={reason} disabled={action==='REWORK'} onChange={e=>{setReason(e.target.value);setConfirm(false);setRequestKey(newKey())}}><option value="">Select a reason</option>{reasons.map(r=><option key={r.rejection_reason_id} value={r.rejection_reason_id}>{r.reason_name}</option>)}</select></>}
            {action==='REWORK'&&<div className="oxdesk-destination"><span>CONFIGURED REWORK DESTINATION</span><strong>{selected.destination?.step_name||'Not configured'}</strong><small>Recording rework does not itself prove physical station movement.</small></div>}
            <label htmlFor="ox-remark">{action==='BYPASS'?'Why is bypass needed? *':'Operator note (optional)'}</label><textarea id="ox-remark" rows={2} value={remark} maxLength={500} onChange={e=>{setRemark(e.target.value);setConfirm(false);setRequestKey(newKey())}} placeholder="Add a short explanation"/>
            {confirm&&<div className="oxdesk-review"><strong>Review before saving</strong><p>Engine: {runtime.engine?.identifier}</p><p>Action: {OPTIONS.find(o=>o.key===action)?.title}</p><p>Reason: {action==='BYPASS'?remark:selectedReason?.reason_name}</p><p>{action==='BYPASS'?'This creates a request only; it does not release a PLC interlock.':'Saving records an exception; physical movement and other controls remain separately validated.'}</p></div>}
            <div className="oxdesk-controls"><button className="oxdesk-primary" onClick={submit} disabled={!canSubmit||saving}>{saving?'Saving…':confirm?'Confirm & save':'Review action'}</button>{confirm&&<button className="oxdesk-ghost" onClick={()=>setConfirm(false)}>Back</button>}</div>
          </section>}
        </>}
      </>}
    </>}
    </>}
    <footer className="oxdesk-footer">Station indexing and PLC commands remain controlled by WF07 and the configured gateway. This screen does not simulate or approve machine movement.</footer>
  <Modal show={configOpen} onHide={()=>setConfigOpen(false)} size="xl" centered className="master-data-drawer ox-master-scope ox-plan-wide">
      <Modal.Header closeButton><Modal.Title>Configuration</Modal.Title></Modal.Header>
      <Modal.Body>{configOpen&&<ExceptionAdmin section="config" onClose={(next)=>{setConfigOpen(false);if(next==='events')setTab('events');}}/>}</Modal.Body>
    </Modal>
  </main>;
}
