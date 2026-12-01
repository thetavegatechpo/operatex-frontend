import React, { useCallback, useEffect, useMemo, useState } from "react";
import ConnectivityAdapter from "../../_shared/pages/ConnectivityAdapter.jsx";
import definition from "../api/definition.js";
import scannerApi from "../api/scannerAdapter.service.js";
import "./ScannerAdapter.css";

const unwrap = (res) => res?.data?.data ?? res?.data ?? res;
const initial = {
  scanner_code: "", scanner_name: "", scanner_type: "BARCODE", connection_type: "",
  company_id: "", plant_id: "", line_id: "", machine_id: null, device_id: null,
  ip_address: "", port: "", com_port: "", baud_rate: "", timeout_ms: "3000",
  retry_count: "3", settings: "{}", status: "ACTIVE"
};
const labelOf = (v, keys) => keys.map((k) => v?.[k]).find((x) => x !== undefined && x !== null && String(x).trim()) || "Unnamed";
const errorOf = (e) => e?.response?.data?.message || e?.response?.data?.errors?.[0]?.msg || e?.message || "Request failed";
const safeRows = (v) => Array.isArray(v) ? v : (Array.isArray(v?.rows) ? v.rows : []);

export default function ScannerAdapter() {
  const [section, setSection] = useState("configuration");
  const [options, setOptions] = useState({companies:[],plants:[],lines:[]});
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const set = (key, value) => setForm((p) => ({...p, [key]: value}));

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [masterRes, configRes] = await Promise.all([
        scannerApi.getOptions(), scannerApi.getConfig({limit:500, is_active:true})
      ]);
      const masters = unwrap(masterRes) || {};
      setOptions({companies:safeRows(masters.companies), plants:safeRows(masters.plants), lines:safeRows(masters.lines)});
      setRecords(safeRows(unwrap(configRes)));
    } catch (e) { setError(errorOf(e)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { if(section === "configuration") refresh(); }, [section, refresh]);
  const plants = useMemo(() => options.plants.filter((p) => !form.company_id || String(p.company_id) === String(form.company_id)), [options.plants,form.company_id]);
  const lines = useMemo(() => options.lines.filter((p) => !form.plant_id || String(p.plant_id) === String(form.plant_id)), [options.lines,form.plant_id]);
  const typeOptions = [...new Set(["BARCODE",...records.map((r)=>r.scanner_type)].filter(Boolean))];
  const connectionOptions = [...new Set([...records.map((r)=>r.connection_type), "TCP", "SERIAL", "USB", "GATEWAY"].filter(Boolean))];
  const start = (r) => {
    const record = r || initial;
    setForm({...initial,...record, settings:JSON.stringify(record.settings || {},null,2),
      port: record.port ?? "", baud_rate:record.baud_rate ?? "", timeout_ms:record.timeout_ms ?? "3000",retry_count:record.retry_count ?? "3" });
    setEditing(Boolean(r)); setShowForm(true); setError(""); setNotice("");
  };
  const save = async (event) => {
    event.preventDefault();setError("");setNotice("");
    if (!form.company_id || !form.plant_id || !form.line_id) return setError("Select Company, Plant and Line from existing masters.");
    if (!plants.some(p=>String(p.plant_id)===String(form.plant_id))) return setError("Plant does not belong to the selected company.");
    if (!lines.some(p=>String(p.line_id)===String(form.line_id))) return setError("Line does not belong to the selected plant.");
    let settings;
    try {settings = JSON.parse(form.settings || "{}");if(!settings || Array.isArray(settings) || typeof settings!=="object") throw Error();}
    catch {return setError("Settings must be a JSON object.");}
    const payload = {...form,settings, machine_id:form.machine_id||null, device_id:form.device_id||null,
      ip_address:form.ip_address||null,com_port:form.com_port||null,
      port:form.port===""?null:Number(form.port), baud_rate:form.baud_rate===""?null:Number(form.baud_rate),
      timeout_ms:Number(form.timeout_ms),retry_count:Number(form.retry_count)};
    if (!editing) delete payload.scanner_config_id;
    setSaving(true);
    try {await scannerApi.saveConfig(payload);setShowForm(false);setNotice("Scanner configuration saved through existing versioned API.");await refresh();}
    catch(e){setError(errorOf(e));}
    finally {setSaving(false);}
  };
  return <div className="ox-scanner-page">
    <div className="ox-scanner-header"><div><div className="ox-scanner-eyebrow">CONNECTIVITY</div><h2>Scanner Adapter</h2><p>Configure scanner resources against existing Company, Plant and Line masters.</p></div></div>
    <div className="ox-scanner-switch" role="tablist">
      <button role="tab" aria-selected={section==="configuration"} className={section==="configuration"?"active":""} onClick={()=>setSection("configuration")}>Scanner Configuration</button>
      <button role="tab" aria-selected={section==="legacy"} className={section==="legacy"?"active":""} onClick={()=>setSection("legacy")}>Barcode Rules · Runtime · Reports</button>
    </div>
    {section === "legacy" ? <ConnectivityAdapter definition={definition}/> : <div className="ox-scanner-panel">
      <div className="ox-scanner-toolbar"><div><h3>Registered scanners</h3><span>Configuration changes create a new version. Workstation binding remains in Operator Workstation → Configuration.</span></div><div className="ox-scanner-toolbar-actions"><button onClick={refresh} disabled={loading}>Refresh</button><button className="primary" onClick={()=>start(null)}>+ Add scanner</button></div></div>
      {notice && <div className="ox-scanner-notice" role="status">{notice}</div>}
      {error && <div className="ox-scanner-error" role="alert">{error}</div>}
      <div className="ox-scanner-table-scroll"><table><thead><tr><th>Scanner</th><th>Company</th><th>Plant</th><th>Line</th><th>Connection</th><th>Status</th><th>Version</th><th>Action</th></tr></thead><tbody>
      {records.map((r)=><tr key={r.scanner_config_id}><td><strong>{r.scanner_code}</strong><small>{r.scanner_name}</small></td>
      <td>{labelOf(options.companies.find(x=>String(x.company_id)===String(r.company_id)),["company_name","name","company_code"])}</td>
      <td>{labelOf(options.plants.find(x=>String(x.plant_id)===String(r.plant_id)),["plant_name","name","plant_code"])}</td>
      <td>{labelOf(options.lines.find(x=>String(x.line_id)===String(r.line_id)),["line_name","name","line_code"])}</td>
      <td>{r.connection_type}</td><td>{r.status}</td><td>{r.version_no}</td><td><button onClick={()=>start(r)}>Edit</button></td></tr>)}
      {!records.length && <tr><td colSpan="8">{loading?"Loading scanners…":"No scanner configurations found. Use Add scanner."}</td></tr>}
      </tbody></table></div>
      {showForm && <div className="ox-scanner-overlay" role="presentation"><div className="ox-scanner-dialog" role="dialog" aria-modal="true" aria-label="Scanner configuration">
        <div className="ox-scanner-dialog-head"><h3>{editing?"Version scanner configuration":"Add scanner configuration"}</h3><button aria-label="Close" onClick={()=>setShowForm(false)}>×</button></div>
        <form onSubmit={save}>
          <div className="ox-scanner-grid">
            <label>Company *<select required value={form.company_id||""} disabled={editing} onChange={e=>setForm(p=>({...p,company_id:e.target.value,plant_id:"",line_id:""}))}><option value="">Select company</option>{options.companies.map(x=><option key={x.company_id} value={x.company_id}>{labelOf(x,["company_name","name","company_code"])}</option>)}</select></label>
            <label>Plant *<select required value={form.plant_id||""} onChange={e=>setForm(p=>({...p,plant_id:e.target.value,line_id:""}))}><option value="">Select plant</option>{plants.map(x=><option key={x.plant_id} value={x.plant_id}>{labelOf(x,["plant_name","name","plant_code"])}</option>)}</select></label>
            <label>Line *<select required value={form.line_id||""} onChange={e=>set("line_id",e.target.value)}><option value="">Select line</option>{lines.map(x=><option key={x.line_id} value={x.line_id}>{labelOf(x,["line_name","name","line_code"])}</option>)}</select></label>
            <label>Scanner Code *<input required maxLength="100" value={form.scanner_code||""} disabled={editing} onChange={e=>set("scanner_code",e.target.value)}/></label>
            <label>Scanner Name *<input required value={form.scanner_name||""} onChange={e=>set("scanner_name",e.target.value)}/></label>
            <label>Scanner Type *<select required value={form.scanner_type||""} onChange={e=>set("scanner_type",e.target.value)}>{typeOptions.map(x=><option key={x}>{x}</option>)}</select></label>
            <label>Connection Type *<select required value={form.connection_type||""} onChange={e=>set("connection_type",e.target.value)}><option value="">Select connection</option>{connectionOptions.map(x=><option key={x}>{x}</option>)}</select></label>
            <label>Status<select value={form.status||"ACTIVE"} onChange={e=>set("status",e.target.value)}><option>ACTIVE</option><option>INACTIVE</option></select></label>
            {form.connection_type==="TCP" && <><label>IP Address<input value={form.ip_address||""} onChange={e=>set("ip_address",e.target.value)}/></label><label>Port<input type="number" min="1" max="65535" value={form.port??""} onChange={e=>set("port",e.target.value)}/></label></>}
            {form.connection_type==="SERIAL" && <><label>COM Port<input value={form.com_port||""} onChange={e=>set("com_port",e.target.value)}/></label><label>Baud Rate<input type="number" min="1" value={form.baud_rate??""} onChange={e=>set("baud_rate",e.target.value)}/></label></>}
            <label>Timeout (ms)<input type="number" min="1" value={form.timeout_ms??""} onChange={e=>set("timeout_ms",e.target.value)}/></label>
            <label>Retry Count<input type="number" min="0" value={form.retry_count??""} onChange={e=>set("retry_count",e.target.value)}/></label>
            <label className="full">Advanced Settings (JSON)<textarea rows="3" value={form.settings||"{}"} onChange={e=>set("settings",e.target.value)}/></label>
          </div>
          {error && <div className="ox-scanner-error" role="alert">{error}</div>}
          <div className="ox-scanner-actions"><button type="button" onClick={()=>setShowForm(false)}>Cancel</button><button className="primary" type="submit" disabled={saving}>{saving?"Saving…":"Save Configuration"}</button></div>
        </form>
      </div></div>}
    </div>}
  </div>;
}
