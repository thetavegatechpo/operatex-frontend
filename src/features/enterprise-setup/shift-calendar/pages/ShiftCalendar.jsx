import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, PencilSquare, Trash, Clock, Calendar3, CalendarEvent, Moon, Gear, PlayFill, FileText, ClockHistory } from "react-bootstrap-icons";
import shiftService from "../api/shift.service.js";
import lineService from "../../line-master/api/line.service.js";
import plantShopService from "../../plant-shop-master/api/plantshop.service.js";
import {
    PageHead, Btn, Segmented, StatusPill, Pill, SearchBox, Grid, IconBtn,
    Drawer, Field, Confirm, ToastHost,
} from "../../shared/ui/Kit.jsx";

/* ------------------------------------------------------------------ helpers */
const errText = (e, fallback) =>
    e?.response?.data?.message || (e?.response?.data?.errors || []).join(", ") || e?.message || fallback;
const hhmm = (t) => (t ? String(t).slice(0, 5) : "—");
const ymd = (d) => (d ? String(d).slice(0, 10) : "—");
const toMin = (t) => { const [h, m] = String(t).split(":"); return Number(h) * 60 + Number(m); };
const spanMin = (s, e) => { if (!s || !e) return ""; let d = toMin(e) - toMin(s); if (d <= 0) d += 1440; return d; };
const dur = (m) => {
    if (m === null || m === undefined || m === "" || Number.isNaN(Number(m))) return "—";
    const n = Math.round(Number(m));
    return `${Math.floor(n / 60)}h ${String(n % 60).padStart(2, "0")}m`;
};

const EMPTY_SHIFT = { shift_no: "", shift_name: "", shift_start_time: "", shift_end_time: "", shift_duration: "", is_night_shift: false, line_id: "", line_ids: [], status: "ACTIVE" };
const EMPTY_ITEM = {
    BREAK: { break_name: "", break_start_time: "", break_end_time: "", include_in_oee: false, status: "ACTIVE" },
    CALENDAR: { work_date: "", shift_status: "WORKING", remarks: "" },
    HOLIDAY: { plant_id: "", holiday_date: "", reason: "", is_paid: true },
};
const ID_KEY = { BREAK: "break_id", CALENDAR: "calendar_id", HOLIDAY: "holiday_id" };
const RUN_STATUS = ["STARTED", "RUNNING", "BREAK", "COMPLETED", "STOPPED", "HOLIDAY"];

/* ------------------------------------------------------------------ page */
export default function ShiftCalendar() {
    const [shifts, setShifts] = useState([]);
    const [metrics, setMetrics] = useState({});
    const [lines, setLines] = useState([]);
    const [plants, setPlants] = useState([]);
    const [lineAssignments, setLineAssignments] = useState({});
    const [loading, setLoading] = useState(true);
    const [q, setQ] = useState("");
    const [status, setStatus] = useState("ACTIVE");
    const [toast, setToast] = useState(null);
    const say = (msg, tone = "ok") => setToast({ msg, tone, id: Date.now() });

    /* ---------- load everything ---------- */
    const loadAll = useCallback(async () => {
        setLoading(true);
        const [m, c, l, p, a] = await Promise.allSettled([
            shiftService.getMaster(), shiftService.getConfig(), lineService.getMaster(), plantShopService.getMaster(), shiftService.getLineAssignments(),
        ]);
        if (m.status === "fulfilled") setShifts(m.value.data.data || []); else say(errText(m.reason, "Unable to load shifts"), "bad");
        if (c.status === "fulfilled") {
            const map = {};
            (c.value.data.data || []).forEach((r) => { map[r.shift_id] = r; });
            setMetrics(map);
        }
        if (l.status === "fulfilled") setLines(l.value.data.data || []);
        if (p.status === "fulfilled") setPlants(p.value.data.data || []);
        if (a.status === "fulfilled") {
            const map={};
            (a.value.data.data || []).forEach(x=>{(map[x.shift_id] ||= []).push(x.line_id);});
            setLineAssignments(map);
        } else say(errText(a.reason, "Cannot load shift line assignments"), "bad");
        setLoading(false);
    }, []);
    useEffect(() => { loadAll(); }, [loadAll]);
    const refreshMetrics = async () => {
        try {
            const c = await shiftService.getConfig();
            const map = {};
            (c.data.data || []).forEach((r) => { map[r.shift_id] = r; });
            setMetrics(map);
        } catch (e) { /* metrics are optional */ }
    };

    /* ---------- table data ---------- */
    const rows = useMemo(() => shifts.map((s) => ({ ...s, ...(metrics[s.shift_id] || {}), status: s.status })), [shifts, metrics]);
    const counts = useMemo(() => ({
        ALL: rows.length,
        ACTIVE: rows.filter((r) => r.status === "ACTIVE").length,
        INACTIVE: rows.filter((r) => r.status === "INACTIVE").length,
        SUSPENDED: rows.filter((r) => r.status === "SUSPENDED").length,
    }), [rows]);
    const visible = useMemo(() => {
        const s = q.trim().toLowerCase();
        return rows.filter((r) =>
            (status === "ALL" || r.status === status) &&
            (!s || String(r.shift_name || "").toLowerCase().includes(s) || String(r.shift_no).includes(s) || String(r.line_name || "").toLowerCase().includes(s) || (lineAssignments[r.shift_id]||[]).some(id=>String(lines.find(l=>l.line_id===id)?.line_name||'').toLowerCase().includes(s))));
    }, [rows, q, status, lineAssignments, lines]);
    const prodRows = rows.filter((r) => r.planned_production_duration_minutes !== undefined && r.status === "ACTIVE");
    const avgProd = prodRows.length ? prodRows.reduce((a, r) => a + Number(r.planned_production_duration_minutes || 0), 0) / prodRows.length / 60 : 0;

    /* ---------- shift form ---------- */
    const [shiftDrawer, setShiftDrawer] = useState(false);
    const [editId, setEditId] = useState(null);
    const [form, setForm] = useState(EMPTY_SHIFT);
    const [durTouched, setDurTouched] = useState(false);
    const [saving, setSaving] = useState(false);
    const setF = (k, v) => setForm((f) => {
        const n = { ...f, [k]: v };
        if ((k === "shift_start_time" || k === "shift_end_time") && !durTouched) {
            n.shift_duration = spanMin(n.shift_start_time, n.shift_end_time);
            if (n.shift_start_time && n.shift_end_time) n.is_night_shift = toMin(n.shift_end_time) <= toMin(n.shift_start_time);
        }
        return n;
    });
    const openAdd = () => { setEditId(null); setForm(EMPTY_SHIFT); setDurTouched(false); setShiftDrawer(true); };
    const openEdit = (r) => {
        setEditId(r.shift_id);
        setForm({ shift_no: r.shift_no, shift_name: r.shift_name, shift_start_time: hhmm(r.shift_start_time), shift_end_time: hhmm(r.shift_end_time),
            shift_duration: r.shift_duration, is_night_shift: !!r.is_night_shift, line_id: r.line_id || "", line_ids: lineAssignments[r.shift_id] || (r.line_id ? [r.line_id] : []), status: r.status || "ACTIVE" });
        setDurTouched(true);
        setShiftDrawer(true);
    };
    const saveShift = async () => {
        const selectedLines=Array.from(new Set(form.line_ids || []));
        if(!selectedLines.length){say("Select at least one line", "bad");return;}
        const primaryLine=selectedLines.includes(form.line_id) ? form.line_id : selectedLines[0];
        const payload = { shift_no: Number(form.shift_no), shift_name: form.shift_name, shift_start_time: form.shift_start_time, shift_end_time: form.shift_end_time,
            shift_duration: Number(form.shift_duration), is_night_shift: !!form.is_night_shift, line_id: primaryLine, status: form.status };
        try {
            setSaving(true);
            const res = editId ? await shiftService.updateMaster(editId, payload) : await shiftService.createMaster(payload);
            const savedId=editId || res?.data?.data?.shift_id;
            if(!savedId) throw new Error("Shift saved but its ID was not returned; check assignments");
            await shiftService.saveLineAssignments(savedId,selectedLines);
            say("Shift and line assignments saved");
            setShiftDrawer(false);
            loadAll();
        } catch (e) { say(errText(e, "Unable to save shift"), "bad"); } finally { setSaving(false); }
    };

    /* ---------- delete shift ---------- */
    const [delShift, setDelShift] = useState(null);
    const doDeleteShift = async () => {
        try {
            const res = await shiftService.deleteMaster(delShift.shift_id);
            say(res.data.message || "Shift deactivated");
            setDelShift(null);
            loadAll();
        } catch (e) { say(errText(e, "Unable to delete shift"), "bad"); setDelShift(null); }
    };

    /* ---------- configuration manager ---------- */
    const [cfgOpen, setCfgOpen] = useState(false);
    const [cfgShift, setCfgShift] = useState("");
    const [cfgTab, setCfgTab] = useState("BREAK");
    const [cfgItems, setCfgItems] = useState([]);
    const [cfgLoading, setCfgLoading] = useState(false);
    const [item, setItem] = useState(null);          // {type,id?,...fields}
    const [delItem, setDelItem] = useState(null);
    const loaders = { BREAK: shiftService.getBreaks, CALENDAR: shiftService.getCalendars, HOLIDAY: shiftService.getHolidays };
    const loadItems = useCallback(async () => {
        if (!cfgOpen || !cfgShift) { setCfgItems([]); return; }
        setCfgLoading(true);
        try { const res = await loaders[cfgTab](cfgShift); setCfgItems(res.data.data || []); }
        catch (e) { setCfgItems([]); say(errText(e, "Unable to load configuration"), "bad"); }
        finally { setCfgLoading(false); }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cfgOpen, cfgShift, cfgTab]);
    useEffect(() => { loadItems(); }, [loadItems]);
    const openConfig = (r) => { setCfgShift(r ? r.shift_id : (shifts[0]?.shift_id || "")); setCfgTab("BREAK"); setCfgOpen(true); };
    const cfgShiftRow = rows.find((r) => r.shift_id === cfgShift);
    const shiftPlant = () => (lines.find((l) => l.line_id === cfgShiftRow?.line_id) || {}).plant_id || "";

    const openItem = (row) => {
        const base = EMPTY_ITEM[cfgTab];
        if (!row) { setItem({ type: cfgTab, ...base, ...(cfgTab === "HOLIDAY" ? { plant_id: shiftPlant() } : {}) }); return; }
        const next = { type: cfgTab, id: row[ID_KEY[cfgTab]] };
        Object.keys(base).forEach((k) => { next[k] = row[k] ?? base[k]; });
        if (cfgTab === "BREAK") { next.break_start_time = hhmm(row.break_start_time); next.break_end_time = hhmm(row.break_end_time); }
        if (cfgTab === "CALENDAR") next.work_date = ymd(row.work_date);
        if (cfgTab === "HOLIDAY") { next.holiday_date = ymd(row.holiday_date); next.plant_id = row.plant_id || shiftPlant(); }
        setItem(next);
    };
    const setI = (k, v) => setItem((i) => ({ ...i, [k]: v }));
    const saveItem = async () => {
        const { type, id, ...fields } = item;
        try {
            setSaving(true);
            const res = id
                ? await shiftService.updateConfig(id, { config_type: type, ...fields })
                : await shiftService.saveConfig({ config_type: type, ...(type !== "HOLIDAY" ? { shift_id: cfgShift } : {}), ...fields });
            say(res.data.message || "Saved");
            setItem(null);
            loadItems(); refreshMetrics();
        } catch (e) { say(errText(e, "Unable to save"), "bad"); } finally { setSaving(false); }
    };
    const doDeleteItem = async () => {
        try {
            const res = await shiftService.deleteConfig(delItem.id, cfgTab);
            say(res.data.message || "Removed");
            setDelItem(null);
            loadItems(); refreshMetrics();
        } catch (e) { say(errText(e, "Unable to remove"), "bad"); setDelItem(null); }
    };
    const itemActions = (idKey, labelOf) => (r) => (
        <>
            <IconBtn title="Edit" onClick={() => openItem(r)}><PencilSquare /></IconBtn>
            <IconBtn title="Remove" tone="danger" onClick={() => setDelItem({ id: r[idKey], label: labelOf(r) })}><Trash /></IconBtn>
        </>
    );
    const cfgColumns = {
        BREAK: [
            { key: "break_name", label: "Break", render: (r) => <b>{r.break_name}</b> },
            { key: "t", label: "Time", render: (r) => <span className="kit-num">{hhmm(r.break_start_time)} – {hhmm(r.break_end_time)}</span> },
            { key: "d", label: "Length", render: (r) => <span className="kit-num">{dur(r.break_duration_minutes)}</span> },
            { key: "o", label: "Counts as", render: (r) => <Pill tone={r.include_in_oee ? "info" : "warn"}>{r.include_in_oee ? "Production time" : "Planned stop"}</Pill> },
            { key: "status", label: "Status", render: (r) => <StatusPill status={r.status} /> },
        ],
        CALENDAR: [
            { key: "work_date", label: "Work date", render: (r) => <b className="kit-num">{ymd(r.work_date)}</b> },
            { key: "shift_status", label: "Day type", render: (r) => <StatusPill status={r.shift_status} /> },
            { key: "remarks", label: "Remarks", render: (r) => r.remarks || "—" },
        ],
        HOLIDAY: [
            { key: "holiday_date", label: "Date", render: (r) => <b className="kit-num">{ymd(r.holiday_date)}</b> },
            { key: "reason", label: "Reason" },
            { key: "plant_name", label: "Plant" },
            { key: "is_paid", label: "Pay", render: (r) => <Pill tone={r.is_paid ? "ok" : "mute"}>{r.is_paid ? "Paid" : "Unpaid"}</Pill> },
        ],
    };
    const itemLabel = { BREAK: (r) => r.break_name, CALENDAR: (r) => ymd(r.work_date), HOLIDAY: (r) => `${ymd(r.holiday_date)} · ${r.reason}` };

    /* ---------- runtime ---------- */
    const [rtOpen, setRtOpen] = useState(false);
    const [rt, setRt] = useState([]);
    const [rtLoading, setRtLoading] = useState(false);
    const openRuntime = async () => {
        setRtOpen(true); setRtLoading(true);
        try { const res = await shiftService.getRuntime(); setRt(res.data.data || []); }
        catch (e) { say(errText(e, "Unable to load runtime"), "bad"); } finally { setRtLoading(false); }
    };

    /* ---------- execute ---------- */
    const [exOpen, setExOpen] = useState(false);
    const [ex, setEx] = useState({ shift_id: "", runtime_status: "RUNNING", remarks: "" });
    const runExecute = async () => {
        try {
            setSaving(true);
            const res = await shiftService.execute(ex);
            say(res.data.message || "Runtime event logged");
            setExOpen(false);
        } catch (e) { say(errText(e, "Execution failed"), "bad"); } finally { setSaving(false); }
    };

    /* ---------- report (now with filters) ---------- */
    const [rpOpen, setRpOpen] = useState(false);
    const [rpF, setRpF] = useState({ line_id: "", line_ids: [], status: "", from_date: "", to_date: "" });
    const [rp, setRp] = useState([]);
    const [rpLoading, setRpLoading] = useState(false);
    const runReport = async (filters = rpF) => {
        const params = {};
        Object.keys(filters).forEach((k) => { if (filters[k]) params[k] = filters[k]; });
        setRpLoading(true);
        try { const res = await shiftService.getReport(params); setRp(res.data.data || []); }
        catch (e) { say(errText(e, "Unable to load report"), "bad"); } finally { setRpLoading(false); }
    };
    const openReport = () => { setRpOpen(true); runReport(); };

    /* ---------- columns ---------- */
    const columns = [
        { key: "shift_no", label: "No", width: 56, render: (r) => <span className="kit-num">{r.shift_no}</span> },
        { key: "shift_name", label: "Shift", render: (r) => (
            <div className="kit-main"><b>{r.shift_name} {r.is_night_shift ? <Moon size={12} style={{ marginLeft: 4, opacity: .6 }} /> : null}</b><small>{(lineAssignments[r.shift_id]||[]).map(id=>lines.find(l=>l.line_id===id)?.line_name).filter(Boolean).join(", ") || r.line_name || "No line"}</small></div>) },
        { key: "time", label: "Timing", render: (r) => <span className="kit-num">{hhmm(r.shift_start_time)} – {hhmm(r.shift_end_time)}</span> },
        { key: "gross", label: "Gross", render: (r) => <span className="kit-num">{dur(r.shift_duration)}</span> },
        { key: "brk", label: "Breaks", render: (r) => <span className="kit-num">{dur(r.planned_break_duration_minutes)}</span> },
        { key: "prod", label: "Production", render: (r) => <b className="kit-num">{dur(r.planned_production_duration_minutes)}</b> },
        { key: "cfg", label: "Configured", render: (r) => (
            <div className="kit-chips">
                <button type="button" className="kit-chip" title="Breaks" onClick={() => { setCfgShift(r.shift_id); setCfgTab("BREAK"); setCfgOpen(true); }}><Clock size={12} />{r.total_breaks ?? 0}</button>
                <button type="button" className="kit-chip" title="Calendar days" onClick={() => { setCfgShift(r.shift_id); setCfgTab("CALENDAR"); setCfgOpen(true); }}><Calendar3 size={12} />{r.total_calendar ?? 0}</button>
                <button type="button" className="kit-chip" title="Holidays" onClick={() => { setCfgShift(r.shift_id); setCfgTab("HOLIDAY"); setCfgOpen(true); }}><CalendarEvent size={12} />{r.total_holidays ?? 0}</button>
            </div>) },
        { key: "status", label: "Status", render: (r) => <StatusPill status={r.status} /> },
    ];

    return (
        <div className="kit-page">
            <PageHead crumb="Enterprise Setup" title="Shift Master" subtitle="Define shifts, breaks, working days and plant holidays for every line.">
                <Btn icon={<Gear />} onClick={() => openConfig(null)}>Configuration</Btn>
                <Btn icon={<FileText />} onClick={openReport}>Report</Btn>
                <Btn variant="solid" icon={<Plus size={18} />} onClick={openAdd}>Add Shift</Btn>
            </PageHead>

            <section className="kit-card">
                <div className="kit-card__bar">
                    <Segmented size="sm" value={status} onChange={setStatus} options={[
                        { value: "ACTIVE", label: "Active", count: counts.ACTIVE },
                        { value: "INACTIVE", label: "Inactive", count: counts.INACTIVE },
                        { value: "SUSPENDED", label: "Suspended", count: counts.SUSPENDED },
                        { value: "ALL", label: "All", count: counts.ALL }]} />
                    <SearchBox value={q} onChange={setQ} placeholder="Search shift or line" />
                </div>
                <Grid columns={columns} rows={visible} loading={loading} rowKey="shift_id" empty="No shifts match this view"
                    actions={(r) => (
                        <>
                            <IconBtn title="Configure breaks, calendar, holidays" onClick={() => openConfig(r)}><Gear /></IconBtn>
                            <IconBtn title="Edit shift" onClick={() => openEdit(r)}><PencilSquare /></IconBtn>
                            <IconBtn title="Deactivate shift" tone="danger" onClick={() => setDelShift(r)}><Trash /></IconBtn>
                        </>)} />
            </section>

            {/* ---------------- shift form ---------------- */}
            <Drawer show={shiftDrawer} onClose={() => setShiftDrawer(false)} title={editId ? "Edit shift" : "New shift"} subtitle="One shift can serve multiple lines within a plant."
                footer={<><Btn onClick={() => setShiftDrawer(false)}>Cancel</Btn><Btn variant="solid" disabled={saving} onClick={saveShift}>{saving ? "Saving…" : editId ? "Update shift" : "Create shift"}</Btn></>}>
                <div className="kit-formgrid">
                    <Field label="Shift no"><input className="kit-input" type="number" min="1" value={form.shift_no} onChange={(e) => setF("shift_no", e.target.value)} /></Field>
                    <Field label="Shift name"><input className="kit-input" value={form.shift_name} onChange={(e) => setF("shift_name", e.target.value)} /></Field>
                    <Field label="Start time"><input className="kit-input" type="time" value={form.shift_start_time} onChange={(e) => setF("shift_start_time", e.target.value)} /></Field>
                    <Field label="End time"><input className="kit-input" type="time" value={form.shift_end_time} onChange={(e) => setF("shift_end_time", e.target.value)} /></Field>
                    <Field label="Duration (minutes)" hint={form.shift_duration ? `= ${dur(form.shift_duration)}` : "Filled from the times"}>
                        <input className="kit-input" type="number" min="1" value={form.shift_duration} onChange={(e) => { setDurTouched(true); setForm({ ...form, shift_duration: e.target.value }); }} /></Field>
                    <Field label="Night shift"><label className="kit-switch"><input type="checkbox" checked={form.is_night_shift} onChange={(e) => setF("is_night_shift", e.target.checked)} />Crosses midnight</label></Field>
                    <Field label="Assigned lines" span={2}>
                        <div style={{border:'1px solid #d6deeb',borderRadius:10,padding:12,maxHeight:195,overflowY:'auto'}}>
                            {lines.map(l => <label key={l.line_id} style={{display:'flex',alignItems:'center',gap:10,padding:'7px 4px',cursor:'pointer'}}>
                                <input type="checkbox" checked={(form.line_ids||[]).includes(l.line_id)}
                                    onChange={e=>setForm(f=>({ ...f, line_ids:e.target.checked ? [...(f.line_ids||[]),l.line_id] : (f.line_ids||[]).filter(id=>id!==l.line_id)}))}/>
                                <span>{l.line_name} <small style={{opacity:0.66}}>({l.line_code || String(l.line_id).slice(0,8)})</small></span>
                            </label>)}
                        </div>
                        <small>Selected: {(form.line_ids||[]).length}. Existing CNC line remains assigned unless you uncheck it.</small>
                    </Field>
                    <Field label="Status" span={2}>
                        <Segmented value={form.status} onChange={(v) => setF("status", v)} options={[{ value: "ACTIVE", label: "Active" }, { value: "INACTIVE", label: "Inactive" }, { value: "SUSPENDED", label: "Suspended" }]} /></Field>
                </div>
            </Drawer>

            <Confirm show={!!delShift} title="Deactivate this shift?" text={delShift ? `${delShift.shift_name} will be marked inactive. Its breaks and calendar are kept.` : ""} confirmText="Deactivate" onCancel={() => setDelShift(null)} onConfirm={doDeleteShift} />

            {/* ---------------- configuration manager ---------------- */}
            <Drawer show={cfgOpen} onClose={() => setCfgOpen(false)} width={760} title="Shift configuration" subtitle="Breaks, working calendar and plant holidays.">
                <Field label="Shift">
                    <select className="kit-input" value={cfgShift} onChange={(e) => setCfgShift(e.target.value)}>
                        <option value="">Select shift</option>
                        {shifts.map((s) => <option key={s.shift_id} value={s.shift_id}>#{s.shift_no} · {s.shift_name}</option>)}
                    </select></Field>
                {cfgShiftRow && (
                    <div className="kit-sum">
                        <div><span>Gross</span><b>{dur(cfgShiftRow.shift_duration)}</b></div>
                        <div><span>Planned breaks</span><b>{dur(cfgShiftRow.planned_break_duration_minutes)}</b></div>
                        <div><span>Production</span><b>{dur(cfgShiftRow.planned_production_duration_minutes)}</b></div>
                    </div>)}
                <div className="kit-toolrow">
                    <Segmented value={cfgTab} onChange={setCfgTab} options={[{ value: "BREAK", label: "Breaks" }, { value: "CALENDAR", label: "Calendar" }, { value: "HOLIDAY", label: "Holidays" }]} />
                    <Btn variant="solid" icon={<Plus size={18} />} disabled={!cfgShift} onClick={() => openItem(null)}>Add {cfgTab === "BREAK" ? "break" : cfgTab === "CALENDAR" ? "day" : "holiday"}</Btn>
                </div>
                {cfgTab === "HOLIDAY" && <p className="kit-note">Holidays belong to the plant, so they apply to every shift in {cfgShiftRow?.line_name ? "that line’s plant" : "the plant"}.</p>}
                <div className="kit-card" style={{ marginTop: 12 }}>
                    <Grid columns={cfgColumns[cfgTab]} rows={cfgItems} loading={cfgLoading} rowKey={ID_KEY[cfgTab]}
                        empty={cfgShift ? "Nothing configured yet" : "Pick a shift to begin"} actions={itemActions(ID_KEY[cfgTab], itemLabel[cfgTab])} />
                </div>
            </Drawer>

            {/* item form (level 2) */}
            <Drawer show={!!item} level={2} width={460} onClose={() => setItem(null)}
                title={item ? `${item.id ? "Edit" : "Add"} ${item.type === "BREAK" ? "break" : item.type === "CALENDAR" ? "calendar day" : "holiday"}` : ""}
                footer={<><Btn onClick={() => setItem(null)}>Cancel</Btn><Btn variant="solid" disabled={saving} onClick={saveItem}>{saving ? "Saving…" : "Save"}</Btn></>}>
                {item && item.type === "BREAK" && (
                    <div className="kit-formgrid">
                        <Field label="Break name" span={2}><input className="kit-input" value={item.break_name} onChange={(e) => setI("break_name", e.target.value)} /></Field>
                        <Field label="Starts"><input className="kit-input" type="time" value={item.break_start_time} onChange={(e) => setI("break_start_time", e.target.value)} /></Field>
                        <Field label="Ends"><input className="kit-input" type="time" value={item.break_end_time} onChange={(e) => setI("break_end_time", e.target.value)} /></Field>
                        <Field label="Count as production time" span={2} hint="Off = planned stop, removed from production hours."><label className="kit-switch"><input type="checkbox" checked={!!item.include_in_oee} onChange={(e) => setI("include_in_oee", e.target.checked)} />Include in OEE</label></Field>
                        <Field label="Status" span={2}><Segmented value={item.status} onChange={(v) => setI("status", v)} options={[{ value: "ACTIVE", label: "Active" }, { value: "INACTIVE", label: "Inactive" }]} /></Field>
                    </div>)}
                {item && item.type === "CALENDAR" && (
                    <div className="kit-formgrid">
                        <Field label="Work date"><input className="kit-input" type="date" value={item.work_date} onChange={(e) => setI("work_date", e.target.value)} /></Field>
                        <Field label="Day type"><select className="kit-input" value={item.shift_status} onChange={(e) => setI("shift_status", e.target.value)}>{["WORKING", "OFF", "HOLIDAY", "MAINTENANCE"].map((s) => <option key={s}>{s}</option>)}</select></Field>
                        <Field label="Remarks" span={2}><textarea className="kit-input" value={item.remarks || ""} onChange={(e) => setI("remarks", e.target.value)} /></Field>
                    </div>)}
                {item && item.type === "HOLIDAY" && (
                    <div className="kit-formgrid">
                        <Field label="Plant" span={2}><select className="kit-input" value={item.plant_id} onChange={(e) => setI("plant_id", e.target.value)}>
                            <option value="">Select plant</option>{plants.map((p) => <option key={p.plant_id} value={p.plant_id}>{p.plant_name}</option>)}</select></Field>
                        <Field label="Date"><input className="kit-input" type="date" value={item.holiday_date} onChange={(e) => setI("holiday_date", e.target.value)} /></Field>
                        <Field label="Paid"><label className="kit-switch"><input type="checkbox" checked={!!item.is_paid} onChange={(e) => setI("is_paid", e.target.checked)} />Paid holiday</label></Field>
                        <Field label="Reason" span={2}><input className="kit-input" value={item.reason} onChange={(e) => setI("reason", e.target.value)} /></Field>
                    </div>)}
            </Drawer>

            <Confirm show={!!delItem} title="Remove this entry?" text={delItem ? `${delItem.label} will be ${cfgTab === "HOLIDAY" ? "deleted" : "marked inactive"}.` : ""} confirmText="Remove" onCancel={() => setDelItem(null)} onConfirm={doDeleteItem} />


           

            <ToastHost toast={toast} />
        </div>
    );
}
