import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardCheck, History, Settings2, FileDown, RefreshCw, CheckCircle2, XCircle, AlertTriangle, Info, Plus, Pencil, ChevronLeft, ChevronRight, RotateCcw, Save, Search, X } from 'lucide-react';
import { processResultApi as API, processResultError as errorText, recordsOf } from '../api/process-result.service.js';
import './ProcessResult.css';

const tabItems = [
  { key: 'execute', title: 'Record Result', icon: ClipboardCheck },
  { key: 'history', title: 'Result History', icon: History },
  { key: 'config', title: 'Parameter Setup', icon: Settings2 },
  { key: 'report', title: 'Reports & Export', icon: FileDown },
];
const defaultConfig = { parameter_code: '', min_value: '', max_value: '', mandatory: true, is_active: true };
const newEventKey = () => `PR-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
const toDate = (v) => v ? new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
const stepIdOf = (s) => s?.route_step_id || s?.step_id || '';
const stepLabel = (s) => [s?.step_code || s?.route_step_code, s?.step_name || s?.operation_name].filter(Boolean).join(' — ') || stepIdOf(s);
const inputDate = (date, end = false) => date ? `${date}T${end ? '23:59:59' : '00:00:00'}` : undefined;
const clean = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== '' && v !== undefined && v !== null));
const numberOrNull = (x) => x === '' || x == null ? null : Number(x);
const displayed = (x) => x == null ? '—' : String(x);
function Tone({ value }) { const state = String(value || 'PENDING').toUpperCase(); return <span className={`pr-pill pr-pill-${state.toLowerCase()}`}>{state.replaceAll('_', ' ')}</span>; }
function Field({ title, required, hint, children }) { return <label className="pr-field"><span>{title}{required && <b> *</b>}</span>{children}{hint && <small>{hint}</small>}</label>; }
function Pager({ page, total, onPage, size = 20 }) { return <div className="pr-pager"><span>{total ? `${page * size + 1}–${Math.min((page + 1) * size, total)} of ${total}` : '0 records'}</span><div><button type="button" aria-label="Previous page" disabled={!page} onClick={() => onPage(page - 1)}><ChevronLeft size={16}/></button><button type="button" aria-label="Next page" disabled={(page + 1) * size >= total} onClick={() => onPage(page + 1)}><ChevronRight size={16}/></button></div></div>; }
function Empty({ text }) { return <div className="pr-empty"><Info size={23}/><span>{text}</span></div>; }

export default function ProcessResult() {
  const [tab, setTab] = useState('execute');
  const [steps, setSteps] = useState([]);
  const [stepId, setStepId] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [attempt, setAttempt] = useState(1);
  const [configs, setConfigs] = useState([]);
  const [runtime, setRuntime] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState(null);
  const [readings, setReadings] = useState({});
  const [sourceKeys, setSourceKeys] = useState({});
  const [savingId, setSavingId] = useState('');
  const [lastResult, setLastResult] = useState(null);
  const [selectedConfig, setSelectedConfig] = useState(null);
  const [form, setForm] = useState(defaultConfig);
  const [configBusy, setConfigBusy] = useState(false);
  const [history, setHistory] = useState({ records: [], total: 0 });
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyPage, setHistoryPage] = useState(0);
  const [historyFilter, setHistoryFilter] = useState({ search: '', result: '' });
  const [report, setReport] = useState({ records: [], total: 0 });
  const [reportPage, setReportPage] = useState(0);
  const [reportFilter, setReportFilter] = useState({ search: '', result: '', from: '', to: '' });
  const [reportLoading, setReportLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);
  const requestSeq = useRef(0);
  const historySeq = useRef(0);
  const reportSeq = useRef(0);
  const selectedStep = useMemo(() => steps.find(s => stepIdOf(s) === stepId), [steps, stepId]);

  const alert = (kind, message) => setNotice({ kind, message });
  const resetExecution = () => { setRuntime(null); setReadings({}); setSourceKeys({}); setLastResult(null); requestSeq.current += 1; };

  const loadSteps = useCallback(async () => {
    try {
      const found = await API.steps();
      setSteps(found);
      setLoadError('');
    } catch (error) { setLoadError(`Could not load route steps. ${errorText(error)}`); }
  }, []);
  useEffect(() => { loadSteps(); }, [loadSteps]);

  const loadContext = useCallback(async ({ quiet = false } = {}) => {
    if (!stepId) { setConfigs([]); setRuntime(null); return; }
    const sequence = ++requestSeq.current;
    if (!quiet) setLoading(true);
    try {
      const cfg = await API.config(stepId);
      if (sequence !== requestSeq.current) return;
      setConfigs(recordsOf(cfg));
      if (identifier.trim()) {
        const rt = await API.runtime({ identifier: identifier.trim(), route_step_id: stepId, attempt_no: attempt });
        if (sequence !== requestSeq.current) return;
        setRuntime(rt);
      } else setRuntime(null);
      setLoadError('');
    } catch (error) { if (sequence === requestSeq.current) { setRuntime(null); setLoadError(errorText(error)); } }
    finally { if (sequence === requestSeq.current) setLoading(false); }
  }, [stepId, identifier, attempt]);
  // Only retrieve runtime after explicit operator action; avoids requests on every barcode keystroke.
  useEffect(() => {
    requestSeq.current += 1;
    setRuntime(null);
    setReadings({});
    setSourceKeys({});
    setLastResult(null);
    if (!stepId) { setConfigs([]); return; }
    const seq = requestSeq.current;
    API.config(stepId).then(r => { if (seq === requestSeq.current) setConfigs(recordsOf(r)); }).catch(err => { if (seq === requestSeq.current) setLoadError(errorText(err)); });
  }, [stepId]);

  const setMeasurement = (id, value) => {
    setReadings(old => ({ ...old, [id]: value }));
    // Any value edit is a NEW event. Never reuse a key for a changed reading.
    setSourceKeys(old => ({ ...old, [id]: newEventKey() }));
    setLastResult(null);
  };
  const submitReading = async (parameter) => {
    if (!runtime?.execution_allowed || savingId || !identifier.trim()) return;
    const id = parameter.process_result_config_id;
    const raw = readings[id];
    if (raw === '' || raw == null || !Number.isFinite(Number(raw))) { alert('error', `Enter a numeric value for ${parameter.parameter_code}.`); return; }
    const key = sourceKeys[id] || newEventKey();
    setSourceKeys(old => ({ ...old, [id]: key }));
    setSavingId(id); setNotice(null);
    try {
      const result = await API.execute({
        identifier: identifier.trim(), route_step_id: stepId, process_result_config_id: id,
        attempt_no: attempt, measured_value: Number(raw), source_event_key: key,
        result_payload: { entry_method: 'OPERATOR_UI' },
      }, attempt > 1);
      setLastResult({ parameter: parameter.parameter_code, ...result });
      alert('success', result.replayed ? 'Existing reading retrieved. No duplicate was created.' : `${parameter.parameter_code} recorded successfully.`);
      await loadContext({ quiet: true });
    } catch (err) { alert('error', errorText(err)); }
    finally { setSavingId(''); }
  };

  const loadHistory = useCallback(async () => {
    const seq = ++historySeq.current;
    setHistoryLoading(true);
    try {
      const data = await API.history(clean({ ...historyFilter, limit: 20, offset: historyPage * 20 }));
      if (seq === historySeq.current) setHistory({ records: recordsOf(data), total: Number(data?.total || 0) });
    } catch (err) { if (seq === historySeq.current) alert('error', errorText(err)); }
    finally { if (seq === historySeq.current) setHistoryLoading(false); }
  }, [historyFilter, historyPage]);
  const loadReport = useCallback(async () => {
    const seq = ++reportSeq.current;
    setReportLoading(true);
    try {
      const data = await API.report(clean({ search: reportFilter.search, result: reportFilter.result, from: inputDate(reportFilter.from), to: inputDate(reportFilter.to, true), limit: 20, offset: reportPage * 20 }));
      if (seq === reportSeq.current) setReport({ records: recordsOf(data), total: Number(data?.total || 0) });
    } catch (err) { if (seq === reportSeq.current) alert('error', errorText(err)); }
    finally { if (seq === reportSeq.current) setReportLoading(false); }
  }, [reportFilter, reportPage]);
  useEffect(() => { if (tab === 'history') loadHistory(); }, [tab, loadHistory, refreshCount]);
  useEffect(() => { if (tab === 'report') loadReport(); }, [tab, loadReport, refreshCount]);

  const openConfig = (config = null) => {
    setSelectedConfig(config || {});
    setForm(config ? {
      parameter_code: config.parameter_code, min_value: config.min_value == null ? '' : String(config.min_value),
      max_value: config.max_value == null ? '' : String(config.max_value), mandatory: !!config.mandatory, is_active: !!config.is_active,
    } : defaultConfig);
  };
  const saveConfig = async event => {
    event.preventDefault();
    if (!stepId || configBusy) return;
    const min = numberOrNull(form.min_value), max = numberOrNull(form.max_value);
    if ((min === null && max === null) || (min !== null && max !== null && min > max)) { alert('error', 'Enter at least one valid limit. Minimum cannot exceed maximum.'); return; }
    const payload = { min_value: min, max_value: max, mandatory: form.mandatory, is_active: form.is_active };
    setConfigBusy(true);
    try {
      if (selectedConfig?.process_result_config_id) await API.updateConfig(selectedConfig.process_result_config_id, payload);
      else await API.createConfig({ ...payload, route_step_id: stepId, parameter_code: form.parameter_code.trim().toUpperCase() });
      setSelectedConfig(null);
      alert('success', 'Process parameter saved.');
      await loadContext({ quiet: true });
    } catch (error) { alert('error', errorText(error)); }
    finally { setConfigBusy(false); }
  };
  const exportReport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await API.exportCsv(clean({ search: reportFilter.search, result: reportFilter.result, from: inputDate(reportFilter.from), to: inputDate(reportFilter.to, true) }));
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'process-result-report.csv';
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch (error) { alert('error', errorText(error)); }
    finally { setExporting(false); }
  };

  const decision = runtime?.decision || 'PENDING';
  const details = Array.isArray(runtime?.details) ? runtime.details : configs.filter(c => c.is_active).map(c => ({ ...c, result: 'PENDING' }));
  const passed = Number(runtime?.mandatory_completed || 0);
  const required = Number(runtime?.mandatory_total || configs.filter(c => c.is_active && c.mandatory).length);
  const historyTable = (rows, loadingRows) => loadingRows ? <Empty text="Loading results…"/> : <div className="pr-table-scroll"><table><thead><tr><th>Date & Time</th><th>Engine / Serial</th><th>Step</th><th>Parameter</th><th>Attempt</th><th>Reading</th><th>Result</th><th>Machine</th></tr></thead><tbody>{rows.length ? rows.map(r => <tr key={r.process_result_event_id}><td>{toDate(r.event_ts)}</td><td>{r.unit_serial || '—'}</td><td>{r.step_code || '—'}</td><td><strong>{r.parameter_code || '—'}</strong></td><td>{r.attempt_no}</td><td>{displayed(r.measured_value)}</td><td><Tone value={r.result}/></td><td>{r.machine_code || 'Manual / not recorded'}</td></tr>) : <tr><td colSpan="8"><Empty text="No process readings found"/></td></tr>}</tbody></table></div>;

  return <main className="pr-page">
    <header className="pr-header">
      <div><div className="pr-eyebrow">OPERATEX MES / TRACEABILITY / MODULE 03</div><h1>Process Result</h1><p>Record manufacturing checks clearly, with automatic OK/NOK decisions and full history.</p></div>
      <button type="button" className="pr-btn pr-btn-soft" onClick={() => { setNotice(null); loadSteps(); if (stepId) loadContext(); setRefreshCount(x => x + 1); }}><RefreshCw size={16}/> Refresh</button>
    </header>
    <nav className="pr-tabs" aria-label="Process Result sections">{tabItems.map(item => <button type="button" key={item.key} className={tab === item.key ? 'active' : ''} onClick={() => { setTab(item.key); setNotice(null); }}><item.icon size={17}/> {item.title}</button>)}</nav>
    {notice && <div className={`pr-alert ${notice.kind}`} role="alert"><span>{notice.message}</span><button type="button" aria-label="Dismiss" onClick={() => setNotice(null)}><X size={16}/></button></div>}
    {loadError && (tab === 'execute' || tab === 'config') && <div className="pr-alert error" role="alert">{loadError} <button type="button" onClick={() => { loadSteps(); loadContext(); }}>Retry</button></div>}

    {(tab === 'execute' || tab === 'config') && <section className="pr-panel pr-context">
      <div className="pr-panel-head"><div><h2>{tab === 'execute' ? '1. Identify engine and operation' : 'Select operation to configure'}</h2><p>Choose a route step by its name. Technical IDs are handled automatically.</p></div></div>
      <div className="pr-two-cols pr-panel-body">
        {tab === 'execute' && <Field title="Engine / VIN / Serial" required hint="Scan or type the registered engine identifier"><input autoComplete="off" placeholder="e.g. EL1999T4L99001" value={identifier} onChange={e => { setIdentifier(e.target.value); resetExecution(); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (stepId) loadContext(); } }}/></Field>}
        <Field title="Production operation / route step" required><select value={stepId} onChange={e => { setStepId(e.target.value); setLoadError(''); resetExecution(); }}><option value="">Select route step</option>{steps.map(s => <option key={stepIdOf(s)} value={stepIdOf(s)}>{stepLabel(s)}</option>)}</select></Field>
        {tab === 'execute' && <Field title="Attempt number" hint="Attempt 2+ requires authorized rework permission and a prior NOK result"><select value={attempt} onChange={e => { setAttempt(Number(e.target.value)); resetExecution(); }}><option value={1}>1 — First check</option><option value={2}>2 — Rework check</option><option value={3}>3 — Rework check</option><option value={4}>4 — Rework check</option></select></Field>}
      </div>
      {tab === 'execute' && <div className="pr-panel-actions"><button type="button" className="pr-btn pr-btn-primary" disabled={!identifier.trim() || !stepId || loading} onClick={() => loadContext()}>{loading ? 'Checking…' : 'Load Process Checks'}</button></div>}
    </section>}

    {tab === 'execute' && <section className="pr-panel pr-main-panel">
      <div className="pr-panel-head"><div><h2>2. Record process measurements</h2><p>Enter the actual measurement. OperateX calculates OK or NOK from the configured limits.</p></div>{runtime && <Tone value={decision}/>}</div>
      {!runtime ? <Empty text={stepId && identifier.trim() ? 'Click “Load Process Checks” to view required measurements.' : 'Enter the engine and select a route step to begin.'}/> : <>
        <div className="pr-summary">
          <div><small>Engine</small><strong>{runtime.unit_serial || identifier}</strong></div>
          <div><small>Operation</small><strong>{runtime.step_code || selectedStep?.step_code || '—'}</strong></div>
          <div><small>Mandatory OK</small><strong>{passed} / {required}</strong></div>
          <div><small>Revision</small><strong>{runtime.revision_status || '—'}</strong></div>
        </div>
        {!runtime.execution_allowed && <div className="pr-inline-warning"><AlertTriangle size={19}/><span>Execution is blocked. The process revision must be released, current and effective, and the step must have active mandatory parameters. Check your Process Master approval/configuration.</span></div>}
        <div className="pr-measurements">{details.length ? details.map(p => {
          const saved = p.result === 'OK' || p.result === 'NOK';
          const entered = readings[p.process_result_config_id] ?? '';
          return <div className="pr-reading" key={p.process_result_config_id}>
            <div className="pr-reading-heading"><div><strong>{p.parameter_code}</strong><small>{p.mandatory ? 'Required measurement' : 'Optional measurement'}</small></div><Tone value={p.result}/></div>
            <div className="pr-reading-body"><div className="pr-limit"><small>Accepted range</small><strong>{p.min_value == null ? 'No min' : displayed(p.min_value)} – {p.max_value == null ? 'No max' : displayed(p.max_value)}</strong></div>
              {saved ? <div className="pr-recorded"><small>Recorded value</small><strong>{displayed(p.measured_value)}</strong></div> : <Field title="Actual measured value"><input inputMode="decimal" type="number" step="any" placeholder="Enter reading" value={entered} disabled={!runtime.execution_allowed || !!savingId} onChange={e => setMeasurement(p.process_result_config_id, e.target.value)}/></Field>}
              <button type="button" className="pr-btn pr-btn-primary" disabled={saved || !runtime.execution_allowed || !!savingId || entered === ''} onClick={() => submitReading(p)}>{saved ? 'Saved' : savingId === p.process_result_config_id ? 'Saving…' : 'Record Result'}</button>
            </div>
          </div>;
        }) : <Empty text="No active process parameters are configured for this step."/>}</div>
        <div className="pr-disclaimer"><Info size={16}/> Process OK means required process measurements passed. It does not automatically fit a part or release any PLC/station interlock.</div>
      </>}
      {lastResult && <div className="pr-last-result"><CheckCircle2 size={20}/><span><strong>{lastResult.parameter}</strong>: reading recorded. Parameter {lastResult.parameter_result || lastResult.result || 'saved'}; overall {lastResult.decision || 'check runtime'}.</span></div>}
    </section>}

    {tab === 'config' && <section className="pr-panel">
      <div className="pr-panel-head"><div><h2>Parameter Setup</h2><p>Set acceptable minimum and maximum measurements for a production step.</p></div><button type="button" className="pr-btn pr-btn-primary" disabled={!stepId} onClick={() => openConfig()}><Plus size={16}/> Add Parameter</button></div>
      {!stepId ? <Empty text="Select a route step above to see its process parameters."/> : <div className="pr-table-scroll"><table><thead><tr><th>Parameter</th><th>Minimum</th><th>Maximum</th><th>Mandatory</th><th>Status</th><th>Action</th></tr></thead><tbody>{configs.length ? configs.map(c => <tr key={c.process_result_config_id}><td><strong>{c.parameter_code}</strong></td><td>{displayed(c.min_value)}</td><td>{displayed(c.max_value)}</td><td>{c.mandatory ? 'Yes' : 'No'}</td><td><Tone value={c.is_active ? 'ACTIVE' : 'INACTIVE'}/></td><td><button type="button" className="pr-btn pr-btn-soft pr-btn-small" onClick={() => openConfig(c)}><Pencil size={14}/> Edit</button></td></tr>) : <tr><td colSpan="6"><Empty text="No parameters configured. Click Add Parameter."/></td></tr>}</tbody></table></div>}
      <p className="pr-footnote">Historical measurements are protected: the backend rejects edits to a parameter once results have been recorded. New parameters on a step with existing results are also blocked until approved revision support is available.</p>
    </section>}

    {tab === 'history' && <section className="pr-panel">
      <div className="pr-panel-head"><div><h2>Process Result History</h2><p>Review saved readings across engines, steps and attempts.</p></div><button className="pr-btn pr-btn-soft" type="button" onClick={loadHistory}><RefreshCw size={15}/> Refresh</button></div>
      <div className="pr-filters"><Field title="Search engine or parameter"><input value={historyFilter.search} placeholder="Engine or parameter code" onChange={e => { setHistoryPage(0); setHistoryFilter(s => ({ ...s, search: e.target.value })); }}/></Field><Field title="Result"><select value={historyFilter.result} onChange={e => { setHistoryPage(0); setHistoryFilter(s => ({ ...s, result: e.target.value })); }}><option value="">All results</option><option value="OK">OK</option><option value="NOK">NOK</option></select></Field></div>
      {historyTable(history.records, historyLoading)}<Pager page={historyPage} total={history.total} onPage={setHistoryPage}/>
    </section>}

    {tab === 'report' && <section className="pr-panel">
      <div className="pr-panel-head"><div><h2>Process Result Report</h2><p>Filter measurements and export the same evidence as CSV.</p></div><button className="pr-btn pr-btn-primary" type="button" disabled={exporting} onClick={exportReport}><FileDown size={16}/> {exporting ? 'Exporting…' : 'Export CSV'}</button></div>
      <div className="pr-filters"><Field title="Engine or parameter"><input value={reportFilter.search} placeholder="Search records" onChange={e => { setReportPage(0); setReportFilter(s => ({ ...s, search: e.target.value })); }}/></Field><Field title="Result"><select value={reportFilter.result} onChange={e => { setReportPage(0); setReportFilter(s => ({ ...s, result: e.target.value })); }}><option value="">All</option><option value="OK">OK</option><option value="NOK">NOK</option></select></Field><Field title="From"><input type="date" value={reportFilter.from} onChange={e => { setReportPage(0); setReportFilter(s => ({ ...s, from: e.target.value })); }}/></Field><Field title="To"><input type="date" min={reportFilter.from || undefined} value={reportFilter.to} onChange={e => { setReportPage(0); setReportFilter(s => ({ ...s, to: e.target.value })); }}/></Field></div>
      {historyTable(report.records, reportLoading)}<Pager page={reportPage} total={report.total} onPage={setReportPage}/>
    </section>}

    {selectedConfig && <div className="pr-overlay" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget && !configBusy) setSelectedConfig(null); }}><form className="pr-dialog" role="dialog" aria-modal="true" aria-label={selectedConfig?.process_result_config_id ? 'Edit parameter' : 'Add parameter'} onSubmit={saveConfig}>
      <div className="pr-panel-head"><div><h2>{selectedConfig?.process_result_config_id ? 'Edit Process Parameter' : 'Add Process Parameter'}</h2><p>These settings control how results are evaluated.</p></div><button type="button" className="pr-plain-icon" aria-label="Close" disabled={configBusy} onClick={() => setSelectedConfig(null)}><X size={20}/></button></div>
      <div className="pr-dialog-body"><Field title="Parameter code" required hint="Examples: PART_PRESENCE, TORQUE, PRESSURE"><input required disabled={!!selectedConfig?.process_result_config_id} value={form.parameter_code} maxLength={80} placeholder="PART_PRESENCE" onChange={e => setForm(f => ({ ...f, parameter_code: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '') }))}/></Field><div className="pr-two-cols"><Field title="Minimum (optional)"><input type="number" step="any" value={form.min_value} onChange={e => setForm(f => ({ ...f, min_value: e.target.value }))}/></Field><Field title="Maximum (optional)"><input type="number" step="any" value={form.max_value} onChange={e => setForm(f => ({ ...f, max_value: e.target.value }))}/></Field></div><div className="pr-check-row"><label><input type="checkbox" checked={form.mandatory} onChange={e => setForm(f => ({ ...f, mandatory: e.target.checked }))}/> Mandatory</label><label><input type="checkbox" checked={form.is_active} onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))}/> Active</label></div><div className="pr-disclaimer"><Info size={16}/> Numeric measurements only. Values must come from the approved process specification; example values are not production limits.</div></div>
      <div className="pr-dialog-actions"><button type="button" className="pr-btn pr-btn-soft" onClick={() => setSelectedConfig(null)}>Cancel</button><button type="submit" className="pr-btn pr-btn-primary" disabled={configBusy}><Save size={15}/>{configBusy ? 'Saving…' : 'Save Parameter'}</button></div>
    </form></div>}
  </main>;
}
