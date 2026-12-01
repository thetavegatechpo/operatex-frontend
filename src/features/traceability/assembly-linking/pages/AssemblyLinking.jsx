import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Link2, ShieldCheck, RefreshCw, History, FileDown, AlertTriangle, CheckCircle2,
  Info, Search, X, ChevronLeft, ChevronRight, Undo2, Repeat2,
  ArrowRight, ExternalLink, PackageCheck, LockKeyhole
} from 'lucide-react';
import { assemblyApi as API, assemblyError, asRecords } from '../api/assembly-linking.service.js';
import './AssemblyLinking.css';

const uuid = (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(s || '').trim());
const key = () => `AL-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
const date = (x) => x ? new Date(x).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
const stepId = (s) => s?.route_step_id || s?.step_id || '';
const stepLabel = (s) => [s?.step_code || s?.route_step_code, s?.step_name || s?.operation_name].filter(Boolean).join(' — ') || stepId(s);
const status = (r) => r.unlinked_at ? (r.replaced_by_link_id ? 'Replaced' : 'Removed') : 'Fitted';
const totalNum = (x) => Number(x || 0);
const safeFilter = (o) => Object.fromEntries(Object.entries(o).filter(([,v]) => v !== '' && v !== undefined && v !== null));
const tabs = [
  { id:'fit', label:'Fit Component', Icon:Link2 },
  { id:'active', label:'Fitted Components', Icon:PackageCheck },
  { id:'history', label:'Fitting History', Icon:History },
  { id:'reports', label:'Reports & Export', Icon:FileDown }
];
function Field({ title, hint, required, children }) { return <label className="al-field"><span>{title}{required && <b> *</b>}</span>{children}{hint && <small>{hint}</small>}</label>; }
function Empty({ children }) { return <div className="al-empty"><Info size={20}/><span>{children}</span></div>; }
function Tag({ type='muted', children }) { return <span className={`al-tag al-tag-${type}`}>{children}</span>; }
function Pager({ page, total, onChange, perPage=20 }) { return <div className="al-pager"><span>{total ? `${page*perPage+1}–${Math.min((page+1)*perPage,total)} of ${total}` : '0 records'}</span><div><button type="button" disabled={page===0} onClick={()=>onChange(page-1)} aria-label="Previous page"><ChevronLeft size={16}/></button><button type="button" disabled={(page+1)*perPage>=total} onClick={()=>onChange(page+1)} aria-label="Next page"><ChevronRight size={16}/></button></div></div>; }

export default function AssemblyLinking() {
  const [tab, setTab] = useState('fit');
  const [steps, setSteps] = useState([]);
  const [stepError, setStepError] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [routeStepId, setRouteStepId] = useState('');
  const [context, setContext] = useState(null);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState(null);
  const [requirementId, setRequirementId] = useState('');
  const [serial, setSerial] = useState('');
  const [scanId, setScanId] = useState('');
  const [recentScans, setRecentScans] = useState([]);
  const [scanSearchOpen, setScanSearchOpen] = useState(false);
  const [verified, setVerified] = useState(null);
  const [requestKey, setRequestKey] = useState(key);
  const [lastFit, setLastFit] = useState(null);
  const [records, setRecords] = useState({records:[],total:0});
  const [activePage, setActivePage] = useState(0);
  const [historyPage, setHistoryPage] = useState(0);
  const [reportPage, setReportPage] = useState(0);
  const [historyFilter, setHistoryFilter] = useState({identifier:'',route_step_id:'',active_only:false});
  const [reportFilter, setReportFilter] = useState({identifier:'',route_step_id:'',active_only:false});
  const [modal, setModal] = useState(null);
  const [reason, setReason] = useState('');
  const [replacementSerial, setReplacementSerial] = useState('');
  const [replacementScanId, setReplacementScanId] = useState('');
  const [replacementKey, setReplacementKey] = useState(key);
  const [modalAcknowledged, setModalAcknowledged] = useState(false);
  const requestCounter = useRef(0);
  const recordsCounter = useRef(0);
  const [exporting, setExporting] = useState(false);

  const selectedStep = useMemo(() => steps.find(s => stepId(s) === routeStepId), [steps,routeStepId]);
  const requirements = context?.requirements || [];
  const selectedRequirement = requirements.find(r=>r.requirement_id===requirementId);
  const canFit = Boolean(context && selectedRequirement && serial.trim() && uuid(scanId) && verified && !busy);
  const page = tab === 'active' ? activePage : tab === 'reports' ? reportPage : historyPage;

  const show = (type,message) => setNotice({type,message});
  const invalidate = () => { setVerified(null);setLastFit(null);setRequestKey(key()); };
  const loadSteps = useCallback(async () => {
    try { const data=await API.steps();setSteps(data);setStepError(''); }
    catch(e) { setStepError(`Unable to load route steps: ${assemblyError(e)}`); }
  }, []);
  useEffect(()=>{ loadSteps(); },[loadSteps]);

  const loadContext = async (opts={}) => {
    if (!identifier.trim() || !routeStepId) { show('error','Enter an engine number and select a route step.');return; }
    const seq=++requestCounter.current;
    if (!opts.quiet) setBusy('context');
    try {
      const data=await API.runtime({identifier:identifier.trim(),route_step_id:routeStepId});
      if(seq!==requestCounter.current)return;
      setContext(data);
      setRequirementId(current=>data.requirements?.some(r=>r.requirement_id===current)?current:'');
      setVerified(null);setLastFit(null);
      if (!opts.quiet) show('success',`Engine ${data.unit_serial} loaded. Choose a required component.`);
    }catch(e){ if(seq!==requestCounter.current)return;setContext(null);setRequirementId('');setVerified(null);show('error',assemblyError(e)); }
    finally { if(seq===requestCounter.current)setBusy(''); }
  };
  const loadRecords = useCallback(async (targetTab, selectedPage, filters={}) => {
    const seq=++recordsCounter.current;
    setBusy('records');
    try {
      const params = targetTab==='active' ? {identifier:identifier.trim() || undefined,route_step_id:routeStepId || undefined,active_only:true,limit:20,offset:selectedPage*20}
        : {...safeFilter(filters),limit:20,offset:selectedPage*20};
      const data=targetTab==='reports'?await API.report(params):await API.history(params);
      if(seq!==recordsCounter.current)return;
      setRecords({records:asRecords(data),total:Number(data.total||0)});
    } catch(e) { if(seq===recordsCounter.current){setRecords({records:[],total:0});show('error',assemblyError(e));} }
    finally { if(seq===recordsCounter.current)setBusy(''); }
  },[identifier,routeStepId]);
  useEffect(() => {
    if(tab==='active')loadRecords('active',activePage);
    if(tab==='history')loadRecords('history',historyPage,historyFilter);
    if(tab==='reports')loadRecords('reports',reportPage,reportFilter);
  },[tab,activePage,historyPage,reportPage,loadRecords]);

  const onEngineChange = v => {setIdentifier(v);requestCounter.current++;setContext(null);setRequirementId('');setRecentScans([]);setScanSearchOpen(false);invalidate();};
  const onStepChange = v => {setRouteStepId(v);requestCounter.current++;setContext(null);setRequirementId('');setRecentScans([]);setScanSearchOpen(false);invalidate();};
  const newComponent = () => { setSerial('');setScanId('');setVerified(null);setLastFit(null);setRequestKey(key());setRecentScans([]);setScanSearchOpen(false);};
  const findRecentScans = async () => {
    if(!context || !serial.trim())return show('error','Load the engine and scan a component first.');
    setBusy('scans');setScanSearchOpen(true);setRecentScans([]);setScanId('');setVerified(null);
    try {
      const data=await API.eligibleScans({identifier:identifier.trim(),route_step_id:routeStepId,child_serial:serial.trim()});
      const scans=asRecords(data);
      setRecentScans(scans);
      if(scans.length===1){
        const match=scans[0];
        setRequirementId(match.requirement_id);setScanId(match.scan_id);
        setScanSearchOpen(false);
        show('success',`Matched ${match.part_code} to its validated scan. Verify, then confirm fitting.`);
      } else if(!scans.length){
        show('error','No eligible accepted component scan found for this engine and step. Scan the component in Barcode Validation first.');
      } else {
        show('info','Multiple eligible scans found. Select the correct physical scan.');
      }
    } catch(e) {show('error',assemblyError(e));} finally {setBusy('');}
  };
  const fitBody=()=>({identifier:identifier.trim(),route_step_id:routeStepId,requirement_id:requirementId,child_serial:serial.trim(),scan_id:scanId.trim(),request_key:requestKey});
  const verify = async () => {
    if(!context || !selectedRequirement) return show('error','Load engine and select a required component first.');
    if(!serial.trim()) return show('error','Scan or enter the child component serial.');
    if(!uuid(scanId)) return show('error','Auto-match the validated component scan first.');
    setBusy('verify');setVerified(null);setNotice(null);
    try{ const data=await API.verify(fitBody());if(data.eligible!==true)throw new Error('The component was not eligible for fitting.');
      setVerified({body:fitBody(),data});show('success','Component verified. Review details and confirm fitting.');
    }catch(e){show('error',assemblyError(e));}finally{setBusy('');}
  };
  const fit = async () => {
    if(!canFit)return;
    const body=fitBody();
    if(Object.keys(body).some(k=>body[k]!==verified.body[k])){setVerified(null);show('error','Inputs changed. Verify the component again.');return;}
    setBusy('fit');setNotice(null);
    try{
      const result=await API.fit(body);
      setLastFit(result);
      setVerified(null);
      setContext(result?.requirements?result:context);
      show('success',result.replayed?'This component was already linked. Existing fitting returned (no duplicate).':'Fitting saved successfully. Assembly progress updated.');
      setRequestKey(key());
      // Do not auto-trigger a second fitting: clear serial and scan after successful save.
      setSerial('');setScanId('');
    }catch(e){show('error',assemblyError(e));}
    finally{setBusy('');}
  };
  const openModal=(mode,record)=>{setModal({mode,record});setReason('');setReplacementSerial('');setReplacementScanId('');setReplacementKey(key());setModalAcknowledged(false);};
  const commitModal=async()=>{
    if(!modal||busy)return;
    if(reason.trim().length<5)return show('error','Provide a meaningful reason (at least 5 characters).');
    if(!modalAcknowledged)return show('error','Confirm that this is an authorized removal or replacement.');
    if(modal.mode==='replace' && (!replacementSerial.trim() || !uuid(replacementScanId)))return show('error','Replacement requires a new child serial and valid new scan ID.');
    setBusy('mutation');setNotice(null);
    try{
      if(modal.mode==='unlink') await API.unlink({assembly_link_id:modal.record.assembly_link_id,reason:reason.trim()});
      else await API.replace({
        old_link_id:modal.record.assembly_link_id,identifier:modal.record.unit_serial,
        route_step_id:modal.record.route_step_id,requirement_id:modal.record.requirement_id,
        child_serial:replacementSerial.trim(),scan_id:replacementScanId.trim(),request_key:replacementKey,reason:reason.trim()
      });
      show('success',modal.mode==='unlink'?'Component removed. Original fitting remains in history.':'Component replaced. Old and new links are retained in history.');
      setModal(null);
      await loadRecords(tab==='reports'?'reports':tab==='history'?'history':'active',page,tab==='reports'?reportFilter:historyFilter);
      if(identifier.trim() && routeStepId)await loadContext({quiet:true});
    }catch(e){show('error',assemblyError(e));}
    finally{setBusy('');}
  };
  const exportReport=async()=>{
    setExporting(true);setNotice(null);
    try{
      const blob=await API.exportCsv(safeFilter(reportFilter));
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');a.href=url;a.download='assembly-linking-history.csv';document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
      show('success','CSV report downloaded.');
    }catch(e){show('error',assemblyError(e));}finally{setExporting(false);}
  };

  return <div className="al-page">
    <header className="al-header">
      <div><div className="al-eyebrow">OPERATEX MES / TRACEABILITY / MODULE 04</div><h1>Assembly Linking</h1><p>Verify the physical component, record fitting, and keep a complete engine-wise history.</p></div>
      <button type="button" className="al-btn al-btn-soft" onClick={()=>{loadSteps();if(tab==='fit'&&context)loadContext();else if(tab!=='fit')loadRecords(tab,page,tab==='reports'?reportFilter:historyFilter);}} disabled={Boolean(busy)}><RefreshCw size={15}/> Refresh</button>
    </header>
    <nav className="al-tabs" aria-label="Assembly Linking sections">{tabs.map(t=><button key={t.id} type="button" className={tab===t.id?'active':''} onClick={()=>{setTab(t.id);setNotice(null);}}><t.Icon size={16}/>{t.label}</button>)}</nav>
    {notice&&<div role="alert" className={`al-notice ${notice.type}`}><span>{notice.message}</span><button type="button" onClick={()=>setNotice(null)} aria-label="Dismiss"><X size={16}/></button></div>}
    {stepError&&<div role="alert" className="al-notice error"><span>{stepError}</span><button type="button" onClick={loadSteps}>Retry</button></div>}
    {tab==='fit' && <>
      <section className="al-panel al-narrow">
        <div className="al-panel-heading"><div><h2>1. Identify engine and station</h2><p>Scan the parent engine, then choose the manufacturing operation.</p></div></div>
        <div className="al-panel-body al-form-grid">
          <Field title="Engine / VIN / Serial" required hint="Example: the engine number scanned at this workstation"><input value={identifier} onChange={e=>onEngineChange(e.target.value)} placeholder="Scan or enter engine number" autoComplete="off"/></Field>
          <Field title="Manufacturing operation / route step" required><select value={routeStepId} onChange={e=>onStepChange(e.target.value)}><option value="">Select route step</option>{steps.map(s=><option key={stepId(s)} value={stepId(s)}>{stepLabel(s)}</option>)}</select></Field>
          <div className="al-span al-actions"><button type="button" className="al-btn al-btn-primary" disabled={Boolean(busy)||!identifier.trim()||!routeStepId} onClick={()=>loadContext()}>{busy==='context'?'Loading…':'Load Required Components'}<ArrowRight size={16}/></button></div>
        </div>
      </section>
      {context&&<>
        <section className="al-panel al-narrow">
          <div className="al-summary"><div><small>ENGINE</small><strong>{context.unit_serial}</strong></div><div><small>STEP</small><strong>{context.step_code} — {context.step_name}</strong></div><div><small>MANDATORY PARTS</small><strong>{requirements.filter(x=>x.is_mandatory).length}</strong></div><div><small>FITTING STATUS</small><Tag type={context.mandatory_complete?'success':'warning'}>{context.mandatory_complete?'REQUIREMENTS COMPLETE':'PENDING'}</Tag></div></div>
          <div className="al-panel-heading"><div><h2>2. Required components</h2><p>Only verified, authorized fittings count as fitted quantities.</p></div></div>
          {requirements.length===0?<Empty>No active component requirements configured for this route step. Contact your administrator.</Empty>:<div className="al-table-wrap"><table><thead><tr><th>Required component</th><th className="al-num">Required</th><th className="al-num">Fitted</th><th className="al-num">Remaining</th><th>Progress</th></tr></thead><tbody>{requirements.map(r=><tr key={r.requirement_id}><td><strong>{r.part_code}</strong><small>{r.part_name}{r.is_mandatory?' · Mandatory':' · Optional'}</small></td><td className="al-num">{r.qty_required}</td><td className="al-num">{r.fitted_qty}</td><td className="al-num">{r.remaining_qty}</td><td><Tag type={totalNum(r.remaining_qty)===0?'success':'warning'}>{totalNum(r.remaining_qty)===0?'COMPLETE':'PENDING'}</Tag></td></tr>)}</tbody></table></div>}
        </section>
        <section className="al-panel al-narrow">
          <div className="al-panel-heading"><div><h2>3. Verify and fit child component</h2><p>Scan the component, auto-match its validated record, then confirm physical fitting.</p></div><Tag type="muted">SERIALIZED COMPONENTS</Tag></div>
          <div className="al-panel-body al-form-grid">
            <Field title="Required child component" required><select value={requirementId} onChange={e=>{setRequirementId(e.target.value);invalidate();}}><option value="">Select required component</option>{requirements.map(r=><option value={r.requirement_id} key={r.requirement_id} disabled={totalNum(r.remaining_qty)<=0}>{r.part_code} — {r.part_name} ({r.remaining_qty} left)</option>)}</select></Field>
            <Field title="Child serial / barcode" required hint="Must exactly match the barcode in the validated scan"><input value={serial} onChange={e=>{setSerial(e.target.value);setRecentScans([]);setScanSearchOpen(false);invalidate();}} placeholder="Scan component serial" autoComplete="off" /></Field>
            <Field title="Verified scan" hint="OperateX retrieves the validated scan and required part automatically"><button type="button" className="al-btn al-btn-small al-btn-soft al-scan-find" disabled={!context||!serial.trim()||Boolean(busy)} onClick={findRecentScans}><Search size={14}/>{busy==='scans'?'Checking barcode…':'Auto-match validated scan'}</button>{scanId&&<small>Verified scan selected automatically — ready for confirmation</small>}{scanSearchOpen&&recentScans.length>1&&<div className="al-scan-options">{recentScans.map(s=><button type="button" key={s.scan_id} onClick={()=>{setRequirementId(s.requirement_id);setScanId(s.scan_id);invalidate();setScanSearchOpen(false);}}><span><strong>{s.part_code} — {s.barcode}</strong><small>{date(s.event_ts)}</small></span><Tag type="success">PASS</Tag></button>)}</div>}</Field>
            <div className="al-scan-help"><ShieldCheck size={19}/><div><strong>Why is the Scan ID required?</strong><p>The backend checks the barcode was actually validated for this engine, step and specific child part. A generic format PASS is not enough.</p><a href="/traceability/barcode-validation" target="_blank" rel="noopener noreferrer">Open Barcode Validation <ExternalLink size={13}/></a></div></div>
            <div className="al-span al-actions"><button type="button" className="al-btn al-btn-soft" disabled={Boolean(busy)||!requirementId||!serial.trim()||!uuid(scanId)} onClick={verify}><ShieldCheck size={16}/>{busy==='verify'?'Verifying…':'Verify Component'}</button><button type="button" className="al-btn al-btn-primary" disabled={!canFit} onClick={fit}><Link2 size={16}/>{busy==='fit'?'Saving…':'Confirm Fitting'}</button></div>
          </div>
          {verified&&<div className="al-verification"><CheckCircle2 size={19}/><div><strong>Verified: {verified.data.part_code} — {verified.data.child_serial}</strong><small>Eligible for fitting. Final database checks run again when you confirm.</small></div></div>}
          {lastFit&&<div className="al-success-result"><CheckCircle2 size={20}/><div><strong>{lastFit.replayed?'Existing fitting returned':'Component fitted successfully'}</strong><p>Recorded link ID: <code>{lastFit.assembly_link?.assembly_link_id}</code></p><button type="button" className="al-btn al-btn-small al-btn-soft" onClick={newComponent}>Scan next component</button></div></div>}
          <div className="al-footnote"><LockKeyhole size={16}/> Barcode validation is not part fitting. Assembly Linking does not move the engine, enable the PLC or consume raw-material stock. Batch-only fitting is currently disabled.</div>
        </section>
      </>}
      {!context&&<div className="al-hint"><Info size={16}/> Load an engine and route step to see its exact mandatory components and fitted quantities.</div>}
    </>}
    {(tab==='active'||tab==='history'||tab==='reports')&&<section className="al-panel">
      <div className="al-panel-heading"><div><h2>{tab==='active'?'Fitted Components':tab==='history'?'Fitting History':'Assembly Trace Report'}</h2><p>{tab==='active'?'Currently linked components for the selected engine/step.':tab==='history'?'All fitting, removal and replacement records remain visible.':'Search and export component genealogy records.'}</p></div>{tab==='reports'&&<button type="button" className="al-btn al-btn-primary" onClick={exportReport} disabled={exporting}><FileDown size={16}/>{exporting?'Exporting…':'Export CSV'}</button>}</div>
      {tab==='active'&&<div className="al-filters"><div className="al-small-help"><Info size={16}/> Showing active links for the engine and route step currently entered on the Fit Component tab. Leave them blank to see all authorized records.</div><button className="al-btn al-btn-soft" type="button" onClick={()=>loadRecords('active',activePage)}><RefreshCw size={15}/> Refresh</button></div>}
      {tab!=='active'&&<div className="al-filters">
        <Field title="Engine / VIN"><input value={(tab==='reports'?reportFilter:historyFilter).identifier} onChange={e=>{if(tab==='reports')setReportFilter(p=>({...p,identifier:e.target.value}));else setHistoryFilter(p=>({...p,identifier:e.target.value}));}} placeholder="All engines"/></Field>
        <Field title="Route step"><select value={(tab==='reports'?reportFilter:historyFilter).route_step_id} onChange={e=>{if(tab==='reports')setReportFilter(p=>({...p,route_step_id:e.target.value}));else setHistoryFilter(p=>({...p,route_step_id:e.target.value}));}}><option value="">All steps</option>{steps.map(s=><option key={stepId(s)} value={stepId(s)}>{stepLabel(s)}</option>)}</select></Field>
        <label className="al-filter-check"><input type="checkbox" checked={(tab==='reports'?reportFilter:historyFilter).active_only} onChange={e=>{if(tab==='reports')setReportFilter(p=>({...p,active_only:e.target.checked}));else setHistoryFilter(p=>({...p,active_only:e.target.checked}));}}/> Active only</label>
        <button type="button" className="al-btn al-btn-primary" onClick={()=>{if(tab==='reports'){setReportPage(0);loadRecords('reports',0,reportFilter);}else{setHistoryPage(0);loadRecords('history',0,historyFilter);}}}><Search size={16}/> Search</button>
      </div>}
      {busy==='records'&&<div className="al-loading">Loading records…</div>}
      <div className="al-table-wrap"><table><thead><tr><th>Engine</th><th>Step</th><th>Component</th><th>Child serial</th><th>Linked at</th><th>State</th>{tab==='active'&&<th>Authorized actions</th>}</tr></thead><tbody>{records.records.map(r=><tr key={r.assembly_link_id}><td><strong>{r.unit_serial}</strong></td><td>{r.step_code}</td><td><strong>{r.part_code}</strong><small>{r.part_name}</small></td><td className="al-mono">{r.child_serial||'—'}</td><td>{date(r.linked_at)}</td><td><Tag type={r.unlinked_at?'muted':'success'}>{status(r)}</Tag>{r.unlinked_at&&<small>{date(r.unlinked_at)}</small>}</td>{tab==='active'&&<td><div className="al-row-actions"><button type="button" className="al-btn al-btn-small al-btn-soft" onClick={()=>openModal('unlink',r)}><Undo2 size={13}/> Remove</button><button type="button" className="al-btn al-btn-small al-btn-soft" onClick={()=>openModal('replace',r)}><Repeat2 size={13}/> Replace</button></div></td>}</tr>)}</tbody></table>{!records.records.length&&<Empty>No matching component links. Use Fit Component to record the first verified fitting.</Empty>}</div>
      <Pager page={page} total={records.total} onChange={n=>tab==='active'?setActivePage(n):tab==='reports'?setReportPage(n):setHistoryPage(n)}/>
    </section>}
    {modal&&<div className="al-overlay" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)setModal(null);}}><div role="dialog" aria-modal="true" aria-label={modal.mode==='unlink'?'Remove fitted component':'Replace fitted component'} className="al-dialog">
      <div className="al-dialog-head"><h2>{modal.mode==='unlink'?'Remove fitted component':'Replace fitted component'}</h2><button className="al-icon" type="button" onClick={()=>{if(!busy)setModal(null);}}><X size={18}/></button></div>
      <div className="al-dialog-body"><div className="al-inline-warning"><AlertTriangle size={18}/><span>Controlled rework action. Your user must have separate permission and the route step must allow rework. Existing records are never deleted.</span></div>
        <div className="al-modal-summary"><strong>{modal.record.part_code}</strong><span>Engine {modal.record.unit_serial} · {modal.record.step_code}</span><span>Current serial: {modal.record.child_serial}</span></div>
        {modal.mode==='replace'&&<><Field title="New component serial" required><input value={replacementSerial} onChange={e=>setReplacementSerial(e.target.value)} placeholder="Scan NEW child component" autoComplete="off"/></Field><Field title="New validated scan ID" required hint="A fresh part-bound scan for the same engine and route step"><input value={replacementScanId} onChange={e=>setReplacementScanId(e.target.value)} placeholder="New Scan ID (UUID)"/></Field></>}
        <Field title="Reason for the action" required><textarea rows={3} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Describe the authorized rework reason"/></Field>
        <label className="al-ack"><input type="checkbox" checked={modalAcknowledged} onChange={e=>setModalAcknowledged(e.target.checked)}/> I confirm this action is authorized and the physical component handling has been performed or verified.</label>
      </div>
      <div className="al-dialog-actions"><button type="button" className="al-btn al-btn-soft" disabled={Boolean(busy)} onClick={()=>setModal(null)}>Cancel</button><button type="button" className="al-btn al-btn-danger" disabled={Boolean(busy)||!modalAcknowledged||reason.trim().length<5||(modal.mode==='replace'&&(!replacementSerial.trim()||!uuid(replacementScanId)))} onClick={commitModal}>{busy==='mutation'?'Saving…':modal.mode==='unlink'?'Confirm Removal':'Confirm Replacement'}</button></div>
    </div></div>}
  </div>;
}
