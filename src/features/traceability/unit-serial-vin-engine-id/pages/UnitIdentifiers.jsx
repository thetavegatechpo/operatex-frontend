import React, { useEffect, useMemo, useState } from "react";
import { identityApi, apiError } from "../api/unit-serial-vin-engine-id.service.js";
import "./UnitIdentifiers.css";

const TYPES = [
  { value: "ENGINE_NO", label: "Engine number" },
  { value: "VIN", label: "VIN" },
  { value: "SERIAL_NO", label: "Serial number" }
];
const FORMATS = [
  { value: "ENGINE14", label: "14 uppercase letters / digits", regex: "^[A-Z0-9]{14}$", min: 14, max: 14 },
  { value: "VIN17", label: "Standard 17-character VIN", regex: "^[A-HJ-NPR-Z0-9]{17}$", min: 17, max: 17 },
  { value: "DIGITS10", label: "10 digits", regex: "^[0-9]{10}$", min: 10, max: 10 },
  { value: "OPTIONAL11", label: "Optional letter + 10 digits", regex: "^[A-Z]?[0-9]{10}$", min: 10, max: 11 },
  { value: "CUSTOM", label: "Custom rule", regex: "^[A-Z0-9]+$", min: 1, max: 150 }
];
const rows = x => Array.isArray(x) ? x : Array.isArray(x?.records) ? x.records : [];
const initialRule = () => ({ line_id: "", identifier_type: "ENGINE_NO", serial_prefix: "", serial_regex: FORMATS[0].regex, min_length: 14, max_length: 14, is_active: true, rule_id: "" });
const defaultType = t => t === "VIN" ? FORMATS[1] : FORMATS[0];
export default function UnitIdentifiers({ lines = [] }) {
  const [mode, setMode] = useState("link");
  const [search, setSearch] = useState("");
  const [units, setUnits] = useState([]);
  const [unitId, setUnitId] = useState("");
  const [linked, setLinked] = useState([]);
  const [identifierType, setIdentifierType] = useState("VIN");
  const [identifierValue, setIdentifierValue] = useState("");
  const [fallbackLine, setFallbackLine] = useState("");
  const [rules, setRules] = useState([]);
  const [rule, setRule] = useState(initialRule);
  const [format, setFormat] = useState("ENGINE14");
  const [advanced, setAdvanced] = useState(false);
  const [showRuleForm, setShowRuleForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const notify = (text, ok = false) => setNotice({ text, ok });

  const loadUnits = async (term = "") => {
    try { setUnits(rows(await identityApi.units({ ...(term.trim() ? { search: term.trim() } : {}), limit: 50, offset: 0 }))); }
    catch (e) { notify(apiError(e)); }
  };
  const loadRules = async () => {
    try { setRules(rows(await identityApi.identifierRules())); }
    catch (e) { notify(apiError(e)); }
  };
  const loadLinked = async id => {
    if (!id) { setLinked([]); return; }
    try { setLinked(rows(await identityApi.identifiers(id))); }
    catch (e) { notify(apiError(e)); }
  };
  useEffect(() => { loadUnits(); loadRules(); }, []);
  useEffect(() => { loadLinked(unitId); setFallbackLine(""); }, [unitId]);
  const selected = useMemo(() => units.find(u => u.unit_id === unitId), [units, unitId]);
  const lineId = linked.find(i => i.line_id)?.line_id || fallbackLine;
  const legacy = linked.some(i => i.identifier_type === "LEGACY_PRIMARY");

  const attach = async e => {
    e.preventDefault();
    if (!unitId || !lineId) return notify("Choose a unit and confirm its original production line.");
    setBusy(true); setNotice(null);
    try {
      const resp = await identityApi.addIdentifier(unitId, {
        identifier_type: identifierType, identifier_value: identifierValue.trim().toUpperCase(), line_id: lineId
      });
      notify(resp?.replayed ? "Identifier already linked to this unit." : "Identifier linked successfully.", true);
      setIdentifierValue(""); await loadLinked(unitId);
    } catch (err) { notify(apiError(err)); }
    finally { setBusy(false); }
  };
  const classify = async () => {
    if (!unitId) return notify("Choose a registered unit.");
    setBusy(true); setNotice(null);
    try { await identityApi.classifyPrimary(unitId, identifierType); notify("Original identifier classified.", true); await loadLinked(unitId); }
    catch (err) { notify(apiError(err)); }
    finally { setBusy(false); }
  };
  const chooseType = nextType => {
    const preset = defaultType(nextType);
    setFormat(preset.value);
    setRule(r => ({ ...r, identifier_type: nextType, serial_regex: preset.regex, min_length: preset.min, max_length: preset.max }));
  };
  const chooseFormat = value => {
    setFormat(value);
    const preset = FORMATS.find(f => f.value === value);
    if (preset && value !== "CUSTOM") setRule(r => ({ ...r, serial_regex: preset.regex, min_length: preset.min, max_length: preset.max }));
    if (value === "CUSTOM") setAdvanced(true);
  };
  const saveRule = async e => {
    e.preventDefault(); setBusy(true); setNotice(null);
    try {
      await identityApi.saveIdentifierRule({ ...rule, rule_id: rule.rule_id || undefined,
        serial_prefix: rule.serial_prefix.trim() || null,
        min_length: Number(rule.min_length), max_length: Number(rule.max_length) });
      notify("Validation rule saved.", true); await loadRules(); setRule(initialRule()); setShowRuleForm(false); setAdvanced(false); setFormat("ENGINE14");
    } catch (err) { notify(apiError(err)); }
    finally { setBusy(false); }
  };
  const editRule = item => {
    setRule({ rule_id: item.rule_id, line_id: item.line_id, identifier_type: item.identifier_type,
      serial_prefix: item.serial_prefix || "", serial_regex: item.serial_regex,
      min_length: item.min_length, max_length: item.max_length, is_active: item.is_active });
    const matched = FORMATS.find(x => x.regex === item.serial_regex && x.min === item.min_length && x.max === item.max_length);
    setFormat(matched?.value || "CUSTOM"); setAdvanced(!matched || !!item.serial_prefix); setShowRuleForm(true);
  };

  return <section className="uxi-card uxi-identifiers">
    <div className="uxi-card-title uxi-ident-head"><div><h2>Unit identifiers</h2><p>One unit, multiple identifiers. No manual UUID entry.</p></div></div>
    <div className="uxi-ident-switch"><button className={mode === "link" ? "active" : ""} type="button" onClick={() => { setMode("link"); setNotice(null); }}>Link identifiers</button><button className={mode === "rules" ? "active" : ""} type="button" onClick={() => { setMode("rules"); setNotice(null); }}>Validation rules</button></div>
    {notice && <div role="alert" className={`uxi-ident-notice ${notice.ok ? "ok" : ""}`}>{notice.text}</div>}
    {mode === "link" ? <div className="uxi-ident-compact">
      <form className="uxi-ident-search" onSubmit={e => { e.preventDefault(); loadUnits(search); }}>
        <input aria-label="Find registered unit" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find engine / VIN / serial" />
        <button type="submit" className="uxi-btn uxi-btn-light">Find</button>
      </form>
      <label>Registered unit
        <select value={unitId} onChange={e => setUnitId(e.target.value)}><option value="">Choose unit</option>{units.map(u => <option key={u.unit_id} value={u.unit_id}>{u.unit_serial} · {u.unit_status}</option>)}</select>
      </label>
      {selected && <div className="uxi-ident-selected"><strong>{selected.unit_serial}</strong><span>{selected.unit_status?.replaceAll("_", " ")}</span></div>}
      {unitId && <form className="uxi-ident-attach" onSubmit={attach}>
        <label>Identifier type<select value={identifierType} onChange={e => setIdentifierType(e.target.value)}>{TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
        <label>Identifier value<input required maxLength={150} value={identifierValue} onChange={e => setIdentifierValue(e.target.value.toUpperCase())} placeholder="Scan or type number" /></label>
        {!linked.find(i => i.line_id) && <label>Original production line<select required value={fallbackLine} onChange={e => setFallbackLine(e.target.value)}><option value="">Choose registration line</option>{lines.map(l => <option key={l.line_id} value={l.line_id}>{l.line_name} ({l.line_code})</option>)}</select></label>}
        <button type="submit" disabled={busy || !lineId} className="uxi-btn uxi-btn-main">{busy ? "Saving…" : "Link"}</button>
      </form>}
      {unitId && legacy && <div className="uxi-ident-legacy">Original identifier has no type yet. Choose its type above and <button type="button" disabled={busy} onClick={classify}>Classify existing number</button>.</div>}
      {unitId && <div className="uxi-ident-linked"><h3>Linked to this unit</h3>{!linked.length ? <p className="uxi-ident-hint">No identifiers found.</p> : <div className="uxi-ident-chips">{linked.map(item => <div key={item.identifier_id}><small>{item.identifier_type.replaceAll("_", " ")}</small><strong>{item.identifier_value}</strong></div>)}</div>}</div>}
    </div> : <div className="uxi-ident-compact">
      <div className="uxi-ident-rule-heading"><strong>Configured formats</strong><button className="uxi-btn uxi-btn-main" type="button" onClick={() => { setRule(initialRule()); setFormat("ENGINE14"); setAdvanced(false); setShowRuleForm(s => !s); }}>{showRuleForm ? "Close" : "+ Add rule"}</button></div>
      {showRuleForm && <form className="uxi-ident-rule-form" onSubmit={saveRule}>
        <label>Production line<select required disabled={!!rule.rule_id} value={rule.line_id} onChange={e => setRule(r => ({ ...r, line_id: e.target.value }))}><option value="">Choose line</option>{lines.map(l => <option key={l.line_id} value={l.line_id}>{l.line_name} ({l.line_code})</option>)}</select></label>
        <label>Identifier type<select disabled={!!rule.rule_id} value={rule.identifier_type} onChange={e => chooseType(e.target.value)}>{TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
        <label>Accepted format<select value={format} onChange={e => chooseFormat(e.target.value)}>{FORMATS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}</select></label>
        <button className="uxi-ident-advanced-toggle" type="button" onClick={() => setAdvanced(v => !v)} aria-expanded={advanced}>{advanced ? "Hide advanced options" : "Advanced: regex, prefix and length"}</button>
        {advanced && <div className="uxi-ident-advanced"><label>Prefix (optional)<input value={rule.serial_prefix} onChange={e => setRule(r => ({ ...r, serial_prefix: e.target.value.toUpperCase() }))}/></label><label>Regex<input required value={rule.serial_regex} onChange={e => { setRule(r => ({ ...r, serial_regex: e.target.value })); setFormat("CUSTOM"); }}/></label><div className="uxi-ident-two"><label>Minimum length<input type="number" min="1" max="150" required value={rule.min_length} onChange={e => setRule(r => ({ ...r, min_length: e.target.value }))}/></label><label>Maximum length<input type="number" min="1" max="150" required value={rule.max_length} onChange={e => setRule(r => ({ ...r, max_length: e.target.value }))}/></label></div><label className="uxi-ident-check"><input type="checkbox" checked={rule.is_active} onChange={e => setRule(r => ({ ...r, is_active: e.target.checked }))}/> Active rule</label></div>}
        {!advanced && <small className="uxi-ident-hint">Rule will be active. Use Advanced to change regex or deactivate.</small>}
        <button type="submit" disabled={busy} className="uxi-btn uxi-btn-main">{busy ? "Saving…" : rule.rule_id ? "Update rule" : "Save rule"}</button>
      </form>}
      {rules.length ? <div className="uxi-ident-rule-list">{rules.map(r => <div className="uxi-ident-rule-row" key={r.rule_id}><div><strong>{r.line_name || r.line_code} · {TYPES.find(t => t.value === r.identifier_type)?.label || r.identifier_type}</strong><small>{r.is_active ? "Active" : "Inactive"} · {r.serial_regex}</small></div><button className="uxi-btn uxi-btn-light" type="button" onClick={() => editRule(r)}>Edit</button></div>)}</div> : <p className="uxi-ident-hint">No typed identifier validation rules yet.</p>}
    </div>}
  </section>;
}
