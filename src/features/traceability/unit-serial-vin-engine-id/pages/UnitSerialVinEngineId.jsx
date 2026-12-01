import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertCircle, ArrowRight, CheckCircle2, ChevronLeft, ChevronRight,
  ClipboardList, Download, Eye, FileClock, FileText, Filter, Hash,
  History, Loader2, Lock, Plus, RefreshCcw, Save, Search, Settings2,
  ShieldCheck, SlidersHorizontal, X
} from "lucide-react";
import { identityApi, apiError } from "../api/unit-serial-vin-engine-id.service.js";
import "./UnitSerialVinEngineId.css";
import "./UnitSerialVinEngineId.lookups.css";
import UnitIdentifiers from "./UnitIdentifiers.jsx";

const STATES = ["REGISTERED", "IN_PROGRESS", "ON_HOLD", "REWORK", "COMPLETED", "REJECTED"];
const ACTIONS_BY_STATUS = { REGISTERED: ["START", "HOLD", "REJECT", "NOTE"], IN_PROGRESS: ["HOLD", "REWORK", "REJECT", "NOTE"], ON_HOLD: ["RESUME", "REWORK", "REJECT", "NOTE"], REWORK: ["RESUME", "HOLD", "REJECT", "NOTE"], COMPLETED: [], REJECTED: [] };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const newConfig = { unit_serial_config_id: "", line_id: "", serial_prefix: "", serial_regex: "^[A-Z0-9]+$", min_length: "", max_length: "", is_active: true };
const newUnit = { unit_serial: "", line_id: "", part_revision_id: "", route_id: "", plan_entry_id: "" };
const fmt = (v) => v ? new Date(v).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";
const statusColor = (v) => ({ REGISTERED: "neutral", IN_PROGRESS: "blue", ON_HOLD: "amber", REWORK: "red", COMPLETED: "green", REJECTED: "red" }[v] || "neutral");
const records = (value) => Array.isArray(value) ? value : Array.isArray(value?.records) ? value.records : [];
const countOf = (value) => Number(value?.total ?? records(value).length) || 0;
function Notice({ notice, onClose }) { return notice ? <div className={`uxi-notice uxi-notice-${notice.type || "error"}`} role="alert"><span>{notice.type === "success" ? <CheckCircle2 size={17}/> : <AlertCircle size={17}/>}</span><span>{notice.message}</span><button type="button" aria-label="Dismiss message" onClick={onClose}><X size={16}/></button></div> : null; }
function Status({ value }) { return <span className={`uxi-status uxi-status-${statusColor(value)}`}>{String(value || "UNKNOWN").replaceAll("_", " ")}</span>; }
function Field({ label, hint, children, required }) { return <label className="uxi-field"><span className="uxi-field-label">{label}{required && <em> *</em>}</span>{children}{hint && <small>{hint}</small>}</label>; }
function Pager({ value, total, onChange, disabled }) { const page = Math.floor(value / 20) + 1, max = Math.max(1, Math.ceil(total / 20)); return <div className="uxi-pager"><span>Page {page} of {max} · {total} record{total === 1 ? "" : "s"}</span><div><button type="button" disabled={disabled || value === 0} onClick={() => onChange(Math.max(0, value - 20))} aria-label="Previous page"><ChevronLeft size={17}/></button><button type="button" disabled={disabled || page >= max} onClick={() => onChange(value + 20)} aria-label="Next page"><ChevronRight size={17}/></button></div></div>; }
function Modal({ title, subtitle, children, onClose, notice, onClearNotice }) { useEffect(() => { const onKey = e => { if (e.key === "Escape") onClose(); }; document.addEventListener("keydown", onKey); return () => document.removeEventListener("keydown", onKey); }, [onClose]); return <div className="uxi-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><div className="uxi-modal" role="dialog" aria-modal="true" aria-label={title}><div className="uxi-modal-head"><div><h2>{title}</h2><p>{subtitle}</p></div><button type="button" className="uxi-icon" onClick={onClose} aria-label="Close"><X size={20}/></button></div>{notice && <div className="uxi-modal-notice"><Notice notice={notice} onClose={onClearNotice}/></div>}{children}</div></div>; }
function validateUuid(value, label, optional = false) { if (optional && !value) return null; if (!UUID.test(value)) return `${label} must be a valid UUID from your existing master data.`; return null; }


// Accessible searchable name selector. IDs remain internal values sent to the API.
function NameLookup({label, value, onChange, options, required=false, placeholder, disabled=false, busy=false, error="", hint=""}) {
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const selected = options.find(o => o.id === value);
  const matches = options.filter(o => !term || o.label.toLocaleLowerCase().includes(term.toLocaleLowerCase())).slice(0, 50);
  useEffect(() => { if (!open) setTerm(""); }, [open, value]);
  const choose = o => { onChange(o.id); setOpen(false); setTerm(""); };
  return <div className="uxi-lookup">
    <label className="uxi-lookup-label">{label}{required ? <span className="uxi-required"> *</span> : null}</label>
    <div className="uxi-lookup-input-wrap">
      <input className="uxi-lookup-input" role="combobox" aria-expanded={open} aria-autocomplete="list" aria-label={label}
        value={open ? term : (selected?.label || "")} placeholder={busy ? "Loading…" : (placeholder || `Search ${label.toLowerCase()}…`)}
        disabled={disabled || busy} onFocus={() => {setOpen(true); setTerm(""); setActiveIndex(0);}}
        onChange={e => {setTerm(e.target.value); setOpen(true); setActiveIndex(0);}}
        onKeyDown={e => { if(e.key === "Escape") {setOpen(false); e.currentTarget.blur();}
          if (e.key === "ArrowDown") {e.preventDefault();setOpen(true);setActiveIndex(i => Math.min(i+1, matches.length-1));}
          if (e.key === "ArrowUp") {e.preventDefault();setActiveIndex(i => Math.max(0,i-1));}
          if(e.key === "Enter" && open && matches[activeIndex]) { e.preventDefault(); choose(matches[activeIndex]); } }}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)} />
      {value ? <button type="button" className="uxi-lookup-clear" aria-label={`Clear ${label}`} disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>{onChange("");setTerm("");setOpen(false);}}>×</button> : null}
      {open && !disabled && !busy ? <div className="uxi-lookup-menu" role="listbox">
        {matches.length ? matches.map((o,i) => <button type="button" role="option" aria-selected={value===o.id} key={o.id} className={`uxi-lookup-option ${i===activeIndex?"uxi-lookup-highlight":""}`} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(o)}>{o.label}</button>) : <div className="uxi-lookup-empty">No matching records</div>}
      </div> : null}
    </div>
    {hint ? <small>{hint}</small> : null}
    {error ? <span role="alert" className="uxi-invalid">{error}</span> : null}
  </div>;
}
const fromArray = data => Array.isArray(data) ? data : Array.isArray(data?.records) ? data.records : Array.isArray(data?.rows) ? data.rows : Array.isArray(data?.items) ? data.items : Array.isArray(data?.data) ? data.data : [];
const distinct = opts => Array.from(new Map(opts.filter(o => o?.id && o?.label).map(o => [o.id,o])).values()).sort((a,b)=>a.label.localeCompare(b.label));
export default function UnitSerialVinEngineId() {
  const [tab, setTab] = useState("units");
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [configs, setConfigs] = useState([]);
  const [lines, setLines] = useState([]);
  const [linesLoading, setLinesLoading] = useState(false);
  const [linesError, setLinesError] = useState("");
  const [revisionRows, setRevisionRows] = useState([]);
  const [routeRows, setRouteRows] = useState([]);
  const [planRows, setPlanRows] = useState([]);
  const [planEntryRows, setPlanEntryRows] = useState([]);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [planBusy, setPlanBusy] = useState(false);
  const [lookupErrors, setLookupErrors] = useState({});
  const [unitResponse, setUnitResponse] = useState({ records: [], total: 0 });
  const [eventResponse, setEventResponse] = useState({ records: [], total: 0 });
  const [reportResponse, setReportResponse] = useState({ records: [], total: 0 });
  const [filter, setFilter] = useState({ search: "", status: "", from: "", to: "" });
  const [searchDraft, setSearchDraft] = useState("");
  const [offset, setOffset] = useState(0);
  const [eventOffset, setEventOffset] = useState(0);
  const [reportOffset, setReportOffset] = useState(0);
  const [eventUnitId, setEventUnitId] = useState("");
  const [dialog, setDialog] = useState("");
  const [configForm, setConfigForm] = useState(newConfig);
  const [unitForm, setUnitForm] = useState(newUnit);
  const [selected, setSelected] = useState(null);
  const [action, setAction] = useState("START");
  const [reason, setReason] = useState("");
  const [stepId, setStepId] = useState("");
  const [eventKey, setEventKey] = useState("");
  const [detail, setDetail] = useState(null);
  const [planId, setPlanId] = useState("");

  const notify = useCallback((message, type = "error") => setNotice({ message, type }), []);
  const loadLines = useCallback(async () => {
    setLinesLoading(true);
    setLinesError("");
    try {
      const data = await identityApi.lines();
      const entries = Array.isArray(data) ? data : Array.isArray(data?.records) ? data.records : Array.isArray(data?.rows) ? data.rows : [];
      setLines(Array.from(new Map(entries.filter(line => line && line.line_id && String(line.status || "ACTIVE").toUpperCase() === "ACTIVE").map(line => [line.line_id, line])).values()).sort((a, b) => String(a.line_name || a.line_code || "").localeCompare(String(b.line_name || b.line_code || ""))));
    } catch (error) {
      setLines([]);
      setLinesError(apiError(error));
    } finally {
      setLinesLoading(false);
    }
  }, []);
  useEffect(() => { loadLines(); }, [loadLines]);
  const lineName = useCallback((lineId) => {
    const line = lines.find(item => item.line_id === lineId);
    return line ? `${line.line_name || line.line_code || "Production line"}${line.line_code && line.line_name ? ` (${line.line_code})` : ""}` : "Line not available in active Line Master";
  }, [lines]);
  const lineChoices = useCallback((value, useConfiguredOnly = false) => {
    const configured = new Set(configs.map(item => item.line_id));
    const available = lines.filter(line => !useConfiguredOnly || configured.has(line.line_id));
    const selected = value && !available.some(line => line.line_id === value) ? lines.find(line => line.line_id === value) : null;
    return <>
      <option value="">{linesLoading ? "Loading production lines…" : "Select production line"}</option>
      {selected && <option value={selected.line_id}>{lineName(selected.line_id)}</option>}
      {available.map(line => <option key={line.line_id} value={line.line_id}>{lineName(line.line_id)}</option>)}
    </>;
  }, [configs, lines, linesLoading, lineName]);

  const loadRegistrationLookups = useCallback(async () => {
    setLookupBusy(true);
    const tasks = await Promise.allSettled([identityApi.partRevisions(),identityApi.routes(),identityApi.productionPlans()]);
    const keys = ["revisions", "routes", "plans"];
    const failures = {};
    tasks.forEach((result,i) => { if (result.status === "rejected") failures[keys[i]] = apiError(result.reason); });
    setRevisionRows(tasks[0].status === "fulfilled" ? fromArray(tasks[0].value) : []);
    setRouteRows(tasks[1].status === "fulfilled" ? fromArray(tasks[1].value) : []);
    setPlanRows(tasks[2].status === "fulfilled" ? fromArray(tasks[2].value) : []);
    setLookupErrors(failures);
    setLookupBusy(false);
  }, []);
  const revisionChoices = useMemo(() => distinct(revisionRows.filter(r =>
    String(r.release_status || "").toUpperCase() === "RELEASED" &&
    (!r.effective_from || new Date(r.effective_from) <= new Date()) &&
    (!r.effective_to || new Date(r.effective_to) >= new Date(new Date().toDateString()))
  ).map(r => ({id:r.part_revision_id,label:`${r.part_code || r.part_name || "Part"} — ${r.part_name || ""} · Rev ${r.revision_no ?? "—"}`}))),[revisionRows]);
  const routeChoices = useMemo(() => distinct(routeRows.filter(r =>
    r.part_revision_id === unitForm.part_revision_id && String(r.status||"").toUpperCase()==="ACTIVE" &&
    (!r.effective_from || new Date(r.effective_from) <= new Date()) &&
    (!r.effective_to || new Date(r.effective_to) >= new Date(new Date().toDateString()))
  ).map(r => ({id:r.route_id,label:`${r.route_code || "Route"} — ${r.route_name || r.part_name || ""}`}))),[routeRows,unitForm.part_revision_id]);
  const filteredPlans = useMemo(() => planRows.filter(p=>p.line_id === unitForm.line_id && !["CANCELLED","COMPLETED","INACTIVE","DELETED"].includes(String(p.status||"").toUpperCase())),[planRows,unitForm.line_id]);
  const [selectedPlan, setSelectedPlan] = useState("");
  const planChoices = useMemo(()=> distinct(filteredPlans.map(p=>({id:p.plan_id,label:`${p.plan_no || "Production plan"} · ${p.plan_date ? String(p.plan_date).slice(0,10) : ""} · ${p.status || ""}`}))),[filteredPlans]);
  const planEntryChoices = useMemo(()=>{
    const revision=revisionRows.find(r=>String(r.part_revision_id)===String(unitForm.part_revision_id));
    return distinct(planEntryRows.filter(e=>e.plan_id===selectedPlan &&
      String(e.status||"").toUpperCase()==="RUNNING" &&
      (!revision?.part_id || !e.part_id || String(revision.part_id)===String(e.part_id)))
      .map(e=>({id:e.plan_entry_id,label:`Entry ${e.sequence_no ?? "—"} · ${e.machine_code||e.machine_name||'Machine '+String(e.machine_id||'unassigned').slice(0,8)} · ${e.status || "PENDING"} · Qty ${e.target_qty ?? "—"}`})));
  },[planEntryRows,selectedPlan,revisionRows,unitForm.part_revision_id]);
  const selectPlan = useCallback(async id => {
    setSelectedPlan(id); setUnitForm(old =>({...old,plan_entry_id:""})); setPlanEntryRows([]);
    if (!id) return;
    setPlanBusy(true);
    setLookupErrors(old=>({...old,entries:""}));
    try { const data=await identityApi.planEntries(id); setPlanEntryRows(fromArray(data?.plan_entries)); }
    catch(e) { setLookupErrors(old=>({...old,entries:apiError(e)})); }
    finally {setPlanBusy(false);}
  },[]);
  // Select only unambiguous relationships. Never guess between machines or plans.
  useEffect(() => {
    if(dialog!=="register" || !unitForm.part_revision_id || unitForm.route_id || routeChoices.length!==1) return;
    setUnitForm(old=>old.part_revision_id && !old.route_id ? {...old,route_id:routeChoices[0].id}:old);
  },[dialog,unitForm.part_revision_id,unitForm.route_id,routeChoices]);
  useEffect(() => {
    if(dialog!=="register" || !unitForm.line_id || selectedPlan || lookupBusy) return;
    // Use the production plan only when there is exactly one eligible current-day candidate.
    // Ambiguous active plans always require the operator to select.
    const localNow=new Date();
    const today=`${localNow.getFullYear()}-${String(localNow.getMonth()+1).padStart(2,'0')}-${String(localNow.getDate()).padStart(2,'0')}`;
    const todayPlans=filteredPlans.filter(p=>String(p.plan_date||'').slice(0,10)===today);
    if(todayPlans.length===1)selectPlan(todayPlans[0].plan_id);
  },[dialog,unitForm.line_id,selectedPlan,lookupBusy,filteredPlans,selectPlan]);
  useEffect(() => {
    if(dialog!=="register"||!selectedPlan||planBusy||!unitForm.part_revision_id ||unitForm.plan_entry_id||planEntryChoices.length!==1)return;
    setUnitForm(old=>old.plan_entry_id?old:{...old,plan_entry_id:planEntryChoices[0].id});
  },[dialog,selectedPlan,planBusy,unitForm.part_revision_id,unitForm.plan_entry_id,planEntryChoices]);
  const params = useMemo(() => ({ ...(filter.search && { search: filter.search }), ...(filter.status && { status: filter.status }), ...(filter.from && { from: new Date(filter.from).toISOString() }), ...(filter.to && { to: new Date(`${filter.to}T23:59:59`).toISOString() }) }), [filter]);
  const refresh = useCallback(async (active = tab, signal) => {
    setLoading(true);
    try {
      if (active === "config") setConfigs(records(await identityApi.config(signal)));
      if (active === "units") { const [unitData, configData] = await Promise.all([identityApi.units({ ...params, limit: 20, offset }, signal), identityApi.config(signal)]); setUnitResponse(unitData); setConfigs(records(configData)); }
      if (active === "events" && (!eventUnitId || UUID.test(eventUnitId))) setEventResponse(await identityApi.events({ ...(eventUnitId && { unit_id: eventUnitId }), limit: 20, offset: eventOffset }, signal));
      if (active === "reports") setReportResponse(await identityApi.report({ ...params, limit: 20, offset: reportOffset }, signal));
    } catch (e) { if (e?.name !== "CanceledError" && e?.name !== "AbortError" && !signal?.aborted) notify(apiError(e)); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [tab, offset, eventOffset, reportOffset, params, eventUnitId, notify]);
  useEffect(() => { const abort = new AbortController(); refresh(tab, abort.signal); return () => abort.abort(); }, [tab, refresh]);
  const run = async (task, success, after = tab) => {
    setSaving(true); setNotice(null);
    try { const result = await task(); notify(success, "success"); setDialog(""); setDetail(null); await refresh(after); return result; }
    catch (e) { notify(apiError(e)); return null; }
    finally { setSaving(false); }
  };
  const openRegister = () => { loadLines(); loadRegistrationLookups(); setSelectedPlan(""); setPlanEntryRows([]); setUnitForm({ ...newUnit, line_id: configs.length === 1 ? configs[0].line_id : "" }); setDialog("register"); setNotice(null); };
  const openConfig = (item) => { loadLines(); setConfigForm(item ? { ...newConfig, ...item, min_length: item.min_length ?? "", max_length: item.max_length ?? "" } : newConfig); setDialog("config"); setNotice(null); };
  const openAction = (item) => { setSelected(item); setAction((ACTIONS_BY_STATUS[item.unit_status] || ["NOTE"])[0] || "NOTE"); setReason(""); setStepId(""); setEventKey(globalThis.crypto?.randomUUID?.() || `mes-${Date.now()}-${Math.random().toString(36).slice(2)}`); setDialog("action"); setNotice(null); };
  const openPlan = (item) => { setSelected(item); setPlanId(item.plan_entry_id || ""); setDialog("plan"); };
  const saveConfig = e => { e.preventDefault(); const values = { ...configForm, serial_prefix: configForm.serial_prefix.trim() || null, min_length: configForm.min_length === "" ? null : Number(configForm.min_length), max_length: configForm.max_length === "" ? null : Number(configForm.max_length) }; if (!values.unit_serial_config_id) delete values.unit_serial_config_id; const issue = validateUuid(values.line_id, "Line"); if (issue) return notify(issue); if (!lines.some(line => line.line_id === values.line_id)) return notify("Select an active production line from Line Master."); run(() => identityApi.saveConfig(values), "Configuration saved successfully.", "config"); };
  const saveUnit = e => { e.preventDefault(); for (const [k, name] of [["line_id", "Line"], ["part_revision_id", "Part revision"], ["route_id", "Route"]]) { const issue = validateUuid(unitForm[k], name); if (issue) return notify(issue); } if (!lines.some(line => line.line_id === unitForm.line_id)) return notify("Select an active production line from Line Master.");
    if(!revisionChoices.some(r=>r.id===unitForm.part_revision_id)) return notify("Select a released part revision from the list.");
    if(!routeChoices.some(r=>r.id===unitForm.route_id)) return notify("Select an active route for that part revision.");
    if(unitForm.plan_entry_id && !planEntryChoices.some(p=>p.id===unitForm.plan_entry_id)) return notify("Select an available plan entry for the chosen production plan.");
    const issue = validateUuid(unitForm.plan_entry_id, "Plan entry", true); if (issue) return notify(issue); if (!unitForm.unit_serial.trim()) return notify("Enter the engine/VIN/serial number."); run(() => identityApi.register({ ...unitForm, unit_serial: unitForm.unit_serial.trim(), plan_entry_id: unitForm.plan_entry_id || null }), "Unit registered and event recorded.", "units"); };
  const saveAction = e => { e.preventDefault(); if (!selected) return; if (["HOLD", "REWORK", "REJECT", "NOTE"].includes(action) && reason.trim().length < 3) return notify("Enter a reason of at least 3 characters."); const issue = validateUuid(stepId, "Route step", true); if (issue) return notify(issue); const data = ["HOLD", "REWORK", "REJECT", "NOTE"].includes(action) ? { reason: reason.trim() } : {}; run(() => identityApi.execute({ action: "RECORD_EVENT", unit_id: selected.unit_id, event_type: action, event_data: data, route_step_id: stepId || null, idempotency_key: eventKey }), `${action} event saved.`, "units"); };
  const savePlan = e => { e.preventDefault(); const issue = validateUuid(planId, "Plan", true); if (issue) return notify(issue); run(() => identityApi.updateUnit(selected.unit_id, { plan_entry_id: planId || null }), "Plan updated successfully.", "units"); };
  const download = async () => { setSaving(true); setNotice(null); try { const file = await identityApi.exportCsv(params); const url = URL.createObjectURL(file); const link = document.createElement("a"); link.href = url; link.download = `unit-identity-${new Date().toISOString().slice(0, 10)}.csv`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 3000); notify("CSV export downloaded.", "success"); } catch (e) { notify(apiError(e)); } finally { setSaving(false); } };
  const openEvents = (unit) => { setEventUnitId(unit.unit_id); setEventOffset(0); setTab("events"); };
  const total = countOf(unitResponse);
  const items = records(unitResponse);
  const sections = [{ id: "units", title: "Unit Master", description: "Register and manage", icon: Hash }, { id: "config", title: "Configuration", description: "Serial format rules", icon: SlidersHorizontal }, { id: "identifiers", title: "Identifiers", description: "VIN / Engine / Serial links", icon: Hash }, { id: "events", title: "Runtime History", description: "Unit event trail", icon: History }, { id: "reports", title: "Reports & Export", description: "Search and download", icon: FileText }];

  return <main className="uxi-page">
    <div className="uxi-heading"><div><div className="uxi-eyebrow"><span className="uxi-eyebrow-mark"/> OPERATEX MES <span className="uxi-sep">/</span> TRACEABILITY <span className="uxi-sep">/</span> MODULE 01</div><h1>Unit / Serial / VIN / Engine ID</h1><p>One place to register unit identities, maintain serial rules, review activity and export records.</p></div><button type="button" className="uxi-btn uxi-btn-light" onClick={() => refresh()} disabled={loading}><RefreshCcw size={16} className={loading ? "uxi-spin" : ""}/> Refresh</button></div>
    <Notice notice={notice} onClose={() => setNotice(null)}/>
    <div className="uxi-summary"><div className="uxi-summary-item"><div className="uxi-summary-icon"><ShieldCheck size={20}/></div><div><span>Module status</span><strong>API-backed operations</strong><small>Authenticated backend actions</small></div></div><div className="uxi-summary-item"><div className="uxi-summary-icon"><ClipboardList size={20}/></div><div><span>Registration</span><strong>Controlled</strong><small>Validation + duplicate prevention</small></div></div><div className="uxi-summary-item"><div className="uxi-summary-icon"><History size={20}/></div><div><span>History</span><strong>Auditable events</strong><small>Stored in PostgreSQL</small></div></div></div>
    <div className="uxi-tabs" role="tablist" aria-label="Unit Identity sections">{sections.map(({ id, title, description, icon: Icon }) => <button type="button" role="tab" aria-selected={tab === id} className={`uxi-tab ${tab === id ? "uxi-tab-active" : ""}`} key={id} onClick={() => { setTab(id); setNotice(null); }}><Icon size={18}/><span><strong>{title}</strong><small>{description}</small></span></button>)}</div>
    {tab === "units" && <section className="uxi-card"><div className="uxi-card-title"><div><h2>Registered units</h2><p>Search units, inspect manufacturing identity and record lifecycle events.</p></div><button type="button" className="uxi-btn uxi-btn-main" onClick={openRegister}><Plus size={17}/> Register New Unit</button></div><div className="uxi-filters"><form className="uxi-search" onSubmit={e => { e.preventDefault(); setOffset(0); setFilter(p => ({ ...p, search: searchDraft.trim() })); }}><Search size={17}/><input value={searchDraft} onChange={e => setSearchDraft(e.target.value)} placeholder="Search VIN / engine / serial number" aria-label="Search serial"/><button type="submit">Search</button></form><select value={filter.status} onChange={e => { setOffset(0); setFilter(p => ({ ...p, status: e.target.value })); }} aria-label="Filter by unit status"><option value="">All statuses</option>{STATES.map(x => <option key={x} value={x}>{x.replaceAll("_", " ")}</option>)}</select>{(filter.search || filter.status) && <button className="uxi-btn uxi-btn-light" type="button" onClick={() => { setFilter({ search: "", status: "", from: "", to: "" }); setSearchDraft(""); setOffset(0); }}>Clear</button>}</div><div className="uxi-table-wrap"><table className="uxi-table"><thead><tr><th>Serial / VIN / Engine</th><th>Status</th><th>Route ID</th><th>Created</th><th>Last activity</th><th>Actions</th></tr></thead><tbody>{loading ? <tr><td colSpan={6} className="uxi-empty"><Loader2 className="uxi-spin" size={20}/> Loading units…</td></tr> : !items.length ? <tr><td colSpan={6} className="uxi-empty"><Hash size={25}/><strong>No units found</strong><span>Register a unit or change your search filters.</span></td></tr> : items.map(u => <tr key={u.unit_id}><td><strong className="uxi-serial">{u.unit_serial}</strong><small className="uxi-cell-sub">ID: {u.unit_id}</small></td><td><Status value={u.unit_status}/></td><td><span title={u.route_id} className="uxi-truncate">{u.route_id || "—"}</span></td><td>{fmt(u.created_at)}</td><td>{fmt(u.last_event_at)}</td><td><div className="uxi-actions"><button type="button" onClick={() => setDetail(u)} title="View unit details" aria-label="View details"><Eye size={16}/></button><button type="button" onClick={() => openEvents(u)} title="View event history" aria-label="View events"><FileClock size={16}/></button><button type="button" onClick={() => openAction(u)} disabled={["REJECTED", "COMPLETED"].includes(u.unit_status)} title="Record lifecycle event" aria-label="Record lifecycle event"><Activity size={16}/></button><button type="button" onClick={() => openPlan(u)} disabled={u.unit_status !== "REGISTERED"} title="Change production plan" aria-label="Change production plan"><Settings2 size={16}/></button></div></td></tr>)}</tbody></table></div><Pager value={offset} total={total} onChange={setOffset} disabled={loading}/></section>}
    {tab === "config" && <section className="uxi-card"><div className="uxi-card-title"><div><h2>Serial validation configuration</h2><p>Each line uses its active configuration to validate new identifiers.</p></div><button type="button" className="uxi-btn uxi-btn-main" onClick={() => openConfig(null)}><Plus size={17}/> Add Configuration</button></div><div className="uxi-tip"><ShieldCheck size={18}/> A configuration must be active and match the registration line. Changes are used for subsequent registrations; old unit events are preserved.</div><div className="uxi-table-wrap"><table className="uxi-table"><thead><tr><th>Production line</th><th>Prefix</th><th>Validation regex</th><th>Length</th><th>Status</th><th>Action</th></tr></thead><tbody>{loading ? <tr><td colSpan={6} className="uxi-empty">Loading configurations…</td></tr> : !configs.length ? <tr><td colSpan={6} className="uxi-empty"><Settings2 size={26}/><strong>No active configurations</strong><span>Create a configuration before registering units.</span></td></tr> : configs.map(c => <tr key={c.unit_serial_config_id}><td><strong>{lineName(c.line_id)}</strong></td><td><strong>{c.serial_prefix || "Any"}</strong></td><td><code>{c.serial_regex}</code></td><td>{c.min_length ?? "—"}–{c.max_length ?? "—"}</td><td><Status value={c.is_active ? "ACTIVE" : "INACTIVE"}/></td><td><button className="uxi-btn uxi-btn-light uxi-btn-small" type="button" onClick={() => openConfig(c)}><Settings2 size={14}/> Edit</button></td></tr>)}</tbody></table></div><div className="uxi-footnote">This API returns active configurations only. An inactive configuration is not listed for editing until the backend supports an all-configurations view.</div></section>}
    {tab === "identifiers" && <UnitIdentifiers lines={lines} />}
    {tab === "events" && <section className="uxi-card"><div className="uxi-card-title"><div><h2>Runtime event history</h2><p>Recorded operations are retrieved directly from unit_event.</p></div><button className="uxi-btn uxi-btn-light" type="button" onClick={() => { setEventUnitId(""); setEventOffset(0); }}>Show all events</button></div><div className="uxi-filters"><div className="uxi-search uxi-search-wide"><Search size={17}/><input placeholder="Filter by Unit UUID" value={eventUnitId} onChange={e => { setEventUnitId(e.target.value.trim()); setEventOffset(0); }} aria-label="Filter events by Unit UUID"/></div>{eventUnitId && !UUID.test(eventUnitId) && <span className="uxi-invalid">Enter a valid unit UUID</span>}</div><div className="uxi-table-wrap"><table className="uxi-table"><thead><tr><th>Time</th><th>Unit</th><th>Event</th><th>Operator ID</th><th>Details</th></tr></thead><tbody>{loading ? <tr><td colSpan={5} className="uxi-empty">Loading runtime history…</td></tr> : !records(eventResponse).length ? <tr><td colSpan={5} className="uxi-empty"><History size={26}/><strong>No events found</strong><span>Registered units and lifecycle actions appear here.</span></td></tr> : records(eventResponse).map(e => <tr key={e.unit_event_id}><td>{fmt(e.event_ts)}</td><td><strong>{e.unit_serial || e.unit_id}</strong></td><td><span className="uxi-event-badge">{e.event_type}</span></td><td>{e.actor_user_id ?? "—"}</td><td><button type="button" className="uxi-btn uxi-btn-light uxi-btn-small" onClick={() => setDetail(e)}><Eye size={14}/> View JSON</button></td></tr>)}</tbody></table></div><Pager value={eventOffset} total={countOf(eventResponse)} onChange={setEventOffset} disabled={loading}/></section>}
    {tab === "reports" && <section className="uxi-card"><div className="uxi-card-title"><div><h2>Unit traceability report</h2><p>Filter unit records and export the same selection as CSV.</p></div><button type="button" className="uxi-btn uxi-btn-main" disabled={saving || loading} onClick={download}><Download size={17}/> {saving ? "Preparing…" : "Export CSV"}</button></div><div className="uxi-report-filters"><Field label="Serial / VIN search"><input value={searchDraft} placeholder="Enter identifier" onChange={e => setSearchDraft(e.target.value)}/></Field><Field label="Status"><select value={filter.status} onChange={e => { setReportOffset(0); setFilter(p => ({ ...p, status: e.target.value })); }}><option value="">All statuses</option>{STATES.map(x => <option key={x} value={x}>{x.replaceAll("_", " ")}</option>)}</select></Field><Field label="From date"><input type="date" value={filter.from} onChange={e => { setReportOffset(0); setFilter(p => ({ ...p, from: e.target.value })); }}/></Field><Field label="To date"><input type="date" value={filter.to} min={filter.from} onChange={e => { setReportOffset(0); setFilter(p => ({ ...p, to: e.target.value })); }}/></Field><button className="uxi-btn uxi-btn-light" type="button" onClick={() => { setReportOffset(0); setFilter(p => ({ ...p, search: searchDraft.trim() })); }}><Filter size={16}/> Apply</button></div><div className="uxi-report-count"><ClipboardList size={16}/>{countOf(reportResponse)} matching records</div><div className="uxi-table-wrap"><table className="uxi-table"><thead><tr><th>Serial number</th><th>Status</th><th>Part revision ID</th><th>Registered</th><th>Completed</th></tr></thead><tbody>{loading ? <tr><td colSpan={5} className="uxi-empty">Loading report…</td></tr> : !records(reportResponse).length ? <tr><td colSpan={5} className="uxi-empty">No records match these filters.</td></tr> : records(reportResponse).map(u => <tr key={u.unit_id}><td><strong>{u.unit_serial}</strong></td><td><Status value={u.unit_status}/></td><td><span className="uxi-truncate" title={u.part_revision_id}>{u.part_revision_id}</span></td><td>{fmt(u.created_at)}</td><td>{fmt(u.completed_at)}</td></tr>)}</tbody></table></div><Pager value={reportOffset} total={countOf(reportResponse)} onChange={setReportOffset} disabled={loading}/></section>}
    <div className="uxi-bottom-note"><Lock size={15}/> Records and permissions come from your existing OperateX backend. No demonstration data or simulated success is used.</div>
    {dialog === "register" && <Modal title="Register a new unit" subtitle="Scan the serial; compatible part, route and active production links are suggested automatically." onClose={() => setDialog("")} notice={notice} onClearNotice={() => setNotice(null)}><form onSubmit={saveUnit}><div className="uxi-modal-body"><div className="uxi-step"><span>1</span><strong>Unit identity</strong></div><Field label="VIN / Engine / Serial number" required hint="Must match the selected line's active prefix and regex."><input autoFocus value={unitForm.unit_serial} maxLength={150} onChange={e => setUnitForm(p => ({ ...p, unit_serial: e.target.value }))} required placeholder="Scan or type the identifier"/></Field><div className="uxi-step"><span>2</span><strong>Production assignment</strong></div><div className="uxi-form-grid"><NameLookup label="Production line" required value={unitForm.line_id} onChange={v=>{setUnitForm(p=>({...p,line_id:v,plan_entry_id:""})); setSelectedPlan(""); setPlanEntryRows([]);}} options={distinct(lines.filter(line=>configs.some(c=>c.line_id===line.line_id)).map(line=>({id:line.line_id,label:lineName(line.line_id)})))} busy={linesLoading} disabled={!!linesError} error={linesError} hint="Only lines with active serial configuration"/><NameLookup label="Part revision" required value={unitForm.part_revision_id} onChange={v=>setUnitForm(p=>({...p,part_revision_id:v,route_id:"",plan_entry_id:""}))} options={revisionChoices} busy={lookupBusy} error={lookupErrors.revisions} placeholder="Search part code or revision"/>
<NameLookup label="Manufacturing route" required value={unitForm.route_id} onChange={v=>setUnitForm(p=>({...p,route_id:v}))} options={routeChoices} disabled={!unitForm.part_revision_id} busy={lookupBusy} error={lookupErrors.routes} placeholder={unitForm.part_revision_id ? "Search active route" : "Choose part revision first"}/>
<NameLookup label="Production plan (optional)" value={selectedPlan} onChange={selectPlan} options={planChoices} disabled={!unitForm.line_id} busy={lookupBusy} error={lookupErrors.plans} placeholder={unitForm.line_id ? "Search available plans" : "Choose production line first"}/>
<NameLookup label="Plan entry (optional)" value={unitForm.plan_entry_id} onChange={v=>setUnitForm(p=>({...p,plan_entry_id:v}))} options={planEntryChoices} disabled={!selectedPlan} busy={planBusy} error={lookupErrors.entries} placeholder="Select entry from this plan"/>
</div><div className="uxi-tip"><AlertCircle size={18}/> OperateX automatically selects a route, today’s plan and RUNNING entry only when exactly one compatible choice exists. Otherwise select the correct option. No UUID entry is needed; the backend validates all links again.</div></div><div className="uxi-modal-actions"><button className="uxi-btn uxi-btn-light" type="button" onClick={() => setDialog("")}>Cancel</button><button className="uxi-btn uxi-btn-main" disabled={saving} type="submit"><Save size={16}/>{saving ? "Registering…" : "Register Unit"}</button></div></form></Modal>}
    {dialog === "config" && <Modal title={configForm.unit_serial_config_id ? "Edit serial configuration" : "Add serial configuration"} subtitle="Configure which identifier formats are accepted for a production line." onClose={() => setDialog("")} notice={notice} onClearNotice={() => setNotice(null)}><form onSubmit={saveConfig}><div className="uxi-modal-body"><NameLookup label="Production line" required value={configForm.line_id} onChange={v=>setConfigForm(p=>({...p,line_id:v}))} options={distinct(lines.map(line=>({id:line.line_id,label:lineName(line.line_id)})))} disabled={!!configForm.unit_serial_config_id || !!linesError} busy={linesLoading} error={linesError} hint="Select a production line by name. Cannot change line after creation."/><div className="uxi-form-grid"><Field label="Serial prefix" hint="Optional, e.g. TGA"><input value={configForm.serial_prefix || ""} maxLength={50} onChange={e => setConfigForm(p => ({ ...p, serial_prefix: e.target.value }))} placeholder="Optional prefix"/></Field><Field label="Validation regex" required><input required value={configForm.serial_regex} onChange={e => setConfigForm(p => ({ ...p, serial_regex: e.target.value }))} placeholder="^[A-Z0-9]+$"/></Field><Field label="Minimum length"><input type="number" min={1} max={150} value={configForm.min_length} onChange={e => setConfigForm(p => ({ ...p, min_length: e.target.value }))} placeholder="Optional"/></Field><Field label="Maximum length"><input type="number" min={1} max={150} value={configForm.max_length} onChange={e => setConfigForm(p => ({ ...p, max_length: e.target.value }))} placeholder="Optional"/></Field></div><label className="uxi-check"><input type="checkbox" checked={Boolean(configForm.is_active)} onChange={e => setConfigForm(p => ({ ...p, is_active: e.target.checked }))}/><span>Active — apply to new registrations</span></label><div className="uxi-tip"><ShieldCheck size={18}/> Regex must begin with ^ and end with $. For an exact 14-character alphanumeric identifier: <code>^[A-Z0-9]{'{14}'}$</code>.</div></div><div className="uxi-modal-actions"><button type="button" className="uxi-btn uxi-btn-light" onClick={() => setDialog("")}>Cancel</button><button type="submit" disabled={saving} className="uxi-btn uxi-btn-main"><Save size={16}/>{saving ? "Saving…" : "Save Configuration"}</button></div></form></Modal>}
    {dialog === "action" && selected && <Modal title="Record unit activity" subtitle={`Unit: ${selected.unit_serial} · Current status: ${selected.unit_status}`} onClose={() => setDialog("")} notice={notice} onClearNotice={() => setNotice(null)}><form onSubmit={saveAction}><div className="uxi-modal-body"><Field label="Activity" required><select value={action} onChange={e => setAction(e.target.value)}>{(ACTIONS_BY_STATUS[selected.unit_status] || []).map(v => <option key={v} value={v}>{v.replaceAll("_", " ")}</option>)}</select></Field>{["HOLD", "REWORK", "REJECT", "NOTE"].includes(action) && <Field label="Reason / explanation" required><textarea rows={3} value={reason} onChange={e => setReason(e.target.value)} minLength={3} required placeholder="Explain what happened (minimum 3 characters)"/></Field>}<Field label="Route step UUID (optional)"><input value={stepId} onChange={e => setStepId(e.target.value.trim())} placeholder="Existing step of the unit's route"/></Field><Field label="Event key" hint="Automatically generated. Reusing this key prevents duplicate execution."><input value={eventKey} readOnly/></Field><div className="uxi-tip"><Lock size={18}/> The backend verifies permitted status transitions. COMPLETED is intentionally not offered until route and quality completion verification is integrated.</div></div><div className="uxi-modal-actions"><button type="button" className="uxi-btn uxi-btn-light" onClick={() => setDialog("")}>Cancel</button><button disabled={saving} className="uxi-btn uxi-btn-main" type="submit"><Activity size={16}/>{saving ? "Saving…" : "Record Activity"}</button></div></form></Modal>}
    {dialog === "plan" && selected && <Modal title="Update production plan" subtitle={`${selected.unit_serial} · Only available before production starts`} onClose={() => setDialog("")} notice={notice} onClearNotice={() => setNotice(null)}><form onSubmit={savePlan}><div className="uxi-modal-body"><Field label="Plan entry UUID" hint="Leave blank to remove the optional plan."><input value={planId} onChange={e => setPlanId(e.target.value.trim())}/></Field><div className="uxi-tip"><Lock size={18}/> Plan updates are blocked after manufacturing events or when the unit is no longer REGISTERED.</div></div><div className="uxi-modal-actions"><button type="button" className="uxi-btn uxi-btn-light" onClick={() => setDialog("")}>Cancel</button><button disabled={saving} type="submit" className="uxi-btn uxi-btn-main"><Save size={16}/> Save Plan</button></div></form></Modal>}
    {detail && <Modal title={detail.unit_serial ? "Unit details" : "Event details"} subtitle="Source data returned by the OperateX backend." onClose={() => setDetail(null)}><div className="uxi-modal-body"><pre className="uxi-json">{JSON.stringify(detail, null, 2)}</pre></div><div className="uxi-modal-actions"><button type="button" className="uxi-btn uxi-btn-light" onClick={() => setDetail(null)}>Close</button></div></Modal>}
  </main>;
}
