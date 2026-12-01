import "./MasterDataEnterprise.css";
import "./RuntimeInsights.css";
import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer, ComposedChart, BarChart, Bar, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, PieChart, Pie, Cell
} from "recharts";
import { Segmented, SearchBox, Btn, Drawer } from "../ui/Kit.jsx";
import { SlidersHorizontal, RefreshCw, Download, X } from "lucide-react";

/* ------------------------------------------------------------------
   RuntimeInsights
   Runtime view for high-volume execution data.
   - Server filters (existing filter panels) are passed in as `filtersNode` and open in a drawer.
   - Everything else works on the loaded rows: time range, search, click-to-filter charts.
   - Charts are cross-filtered: clicking a bar / slice / bucket filters every chart, the KPIs and the log.
   ------------------------------------------------------------------ */

const IST = "Asia/Kolkata";
const RANGES = [
  { value: "1H", label: "1h", ms: 3600e3 },
  { value: "8H", label: "8h", ms: 8 * 3600e3 },
  { value: "24H", label: "24h", ms: 24 * 3600e3 },
  { value: "7D", label: "7d", ms: 7 * 86400e3 },
  { value: "30D", label: "30d", ms: 30 * 86400e3 },
  { value: "ALL", label: "All", ms: 0 }
];
const BUCKETS = [60e3, 300e3, 600e3, 900e3, 1800e3, 3600e3, 3 * 3600e3, 6 * 3600e3, 12 * 3600e3, 86400e3, 2 * 86400e3, 7 * 86400e3, 30 * 86400e3];
const GOOD = /^(OK|PASS|PASSED|GOOD|RUN|RUNNING|ACTIVE|COMPLETED|COMPLETE|SUCCESS|CLEARED|AVAILABLE|START|STARTED|RESUME)/;
const BAD = /^(NOK|FAIL|FAILED|REJECT|REJECTED|ALARM|FAULT|STOP|STOPPED|ERROR|BREAKDOWN|DOWN|CRITICAL|HIGH|BLOCKED)/;
const WARN = /^(WARN|WARNING|IDLE|WAIT|WAITING|PENDING|HOLD|PAUSE|PAUSED|SETUP|MEDIUM|MANUAL|REWORK|BYPASS)/;
const FALLBACK = ["#c65b30", "#2f7fd4", "#6a7e9e", "#8f6bbf", "#14a0a0", "#b8860b", "#9a5b3b", "#5c8a3a"];
const GREEN = "#14946a", RED = "#d93a3a", AMBER = "#e29a1a", GREY = "#9aa4b2";

const clean = (v) => (v === null || v === undefined || v === "" ? "Unspecified" : String(v).replace(/_/g, " "));
const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const toTime = (v) => { if (!v) return null; const t = new Date(v).getTime(); return Number.isFinite(t) ? t : null; };
const fmtInt = (n) => Number(n || 0).toLocaleString("en-IN");
const fmtDateTime = (t) => (t ? new Date(t).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: IST }) : "—");
const ago = (t) => {
  if (!t) return "";
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
};

function statusColor(label, index) {
  const s = String(label).toUpperCase();
  if (GOOD.test(s)) return GREEN;
  if (BAD.test(s)) return RED;
  if (WARN.test(s)) return AMBER;
  if (s === "UNSPECIFIED" || s === "OTHER") return GREY;
  return FALLBACK[index % FALLBACK.length];
}

function bucketLabel(start, size) {
  const o = { timeZone: IST };
  if (size >= 86400e3) return new Date(start).toLocaleDateString("en-IN", { ...o, day: "2-digit", month: "short" });
  return new Date(start).toLocaleString("en-IN", { ...o, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
}

export default function RuntimeInsights({
  rows = [],
  loading = false,
  title = "Runtime events",
  countLabel = "Events",
  timeOf,
  dims = [],
  statusOf,
  statusLabel = "Status",
  metric,                       // { label, get(row), format(v), agg: 'avg' | 'sum' }
  charts = ["time", "dim", "status", "metric"],
  filtersNode,
  filtersHint = "These filters choose which events are loaded from the server. Use the chart controls to explore what was loaded.",
  onRefresh,
  onExport,
  refreshing = false,
  tableLimit = 2000,
  children
}) {
  const [range, setRange] = useState("ALL");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(null);
  const [dimSel, setDimSel] = useState({});          // { dimKey: value }
  const [bucket, setBucket] = useState(null);        // start ms of selected time bucket
  const [dimKey, setDimKey] = useState(dims[0]?.key);
  const [showFilters, setShowFilters] = useState(false);
  const [showAll, setShowAll] = useState(false);

  /* ---------- prepare once per data load ---------- */
  const prepared = useMemo(() => rows.map((r) => {
    const t = toTime(timeOf ? timeOf(r) : null);
    const st = statusOf ? clean(statusOf(r)) : null;
    const dv = {};
    dims.forEach((d) => { dv[d.key] = clean(d.get(r)); });
    const m = metric ? num(metric.get(r)) : null;
    const hay = [st, ...Object.values(dv)].join(" ").toLowerCase();
    return { r, t, st, dv, m, hay };
  }), [rows]); // eslint-disable-line react-hooks/exhaustive-deps

  const rangeMs = RANGES.find((x) => x.value === range)?.ms || 0;
  const inRange = useMemo(() => {
    if (!rangeMs) return prepared;
    const from = Date.now() - rangeMs;
    return prepared.filter((p) => p.t !== null && p.t >= from);
  }, [prepared, rangeMs]);

  /* ---------- time bucket sizing (from the in-range data) ---------- */
  const timeInfo = useMemo(() => {
    let min = Infinity, max = -Infinity;
    inRange.forEach((p) => { if (p.t !== null) { if (p.t < min) min = p.t; if (p.t > max) max = p.t; } });
    if (!Number.isFinite(min)) return null;
    const span = Math.max(max - min, 1);
    const size = BUCKETS.find((b) => span / b <= 90) || BUCKETS[BUCKETS.length - 1];
    return { min, max, size, start: Math.floor(min / size) * size };
  }, [inRange]);

  const q = search.trim().toLowerCase();
  const passes = (p, skip) => {
    if (q && !p.hay.includes(q)) return false;
    if (skip !== "status" && status !== null && p.st !== status) return false;
    for (const k of Object.keys(dimSel)) { if (skip !== `dim:${k}` && p.dv[k] !== dimSel[k]) return false; }
    if (skip !== "time" && bucket !== null && timeInfo) {
      if (p.t === null || Math.floor(p.t / timeInfo.size) * timeInfo.size !== bucket) return false;
    }
    return true;
  };
  const filtered = useMemo(() => inRange.filter((p) => passes(p)), [inRange, q, status, dimSel, bucket, timeInfo]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- KPIs ---------- */
  const kpi = useMemo(() => {
    const out = { count: filtered.length };
    const statusCount = new Map();
    const dim0 = new Set();
    let latest = null, mSum = 0, mN = 0, mMin = Infinity, mMax = -Infinity;
    filtered.forEach((p) => {
      if (p.st !== null) statusCount.set(p.st, (statusCount.get(p.st) || 0) + 1);
      if (dims[0]) dim0.add(p.dv[dims[0].key]);
      if (p.t !== null && (latest === null || p.t > latest)) latest = p.t;
      if (p.m !== null) { mSum += p.m; mN++; if (p.m < mMin) mMin = p.m; if (p.m > mMax) mMax = p.m; }
    });
    const top = [...statusCount.entries()].sort((a, b) => b[1] - a[1])[0];
    return { ...out, latest, distinct: dim0.size, top, mSum, mN, mMin, mMax };
  }, [filtered]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- chart data ---------- */
  const timeData = useMemo(() => {
    if (!timeInfo || !charts.includes("time")) return { data: [], keys: [] };
    const base = inRange.filter((p) => p.t !== null && passes(p, "time"));
    const totals = new Map();
    base.forEach((p) => { if (p.st !== null) totals.set(p.st, (totals.get(p.st) || 0) + 1); });
    const keys = statusOf ? [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map((x) => x[0]) : [];
    const hasOther = statusOf && totals.size > keys.length;
    const map = new Map();
    for (let s = timeInfo.start; s <= timeInfo.max; s += timeInfo.size) {
      const row = { start: s, label: bucketLabel(s, timeInfo.size), total: 0, _m: 0, _mn: 0 };
      keys.forEach((k) => { row[k] = 0; });
      if (hasOther) row.Other = 0;
      map.set(s, row);
    }
    base.forEach((p) => {
      const row = map.get(Math.floor(p.t / timeInfo.size) * timeInfo.size);
      if (!row) return;
      row.total++;
      if (statusOf) { const k = keys.includes(p.st) ? p.st : "Other"; row[k] = (row[k] || 0) + 1; }
      if (p.m !== null) { row._m += p.m; row._mn++; }
    });
    const data = [...map.values()].map((r) => ({ ...r, avg: r._mn ? Math.round((metric?.agg === "sum" ? r._m : r._m / r._mn) * 100) / 100 : null }));
    return { data, keys: hasOther ? [...keys, "Other"] : keys };
  }, [inRange, q, status, dimSel, timeInfo]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeDim = dims.find((d) => d.key === dimKey) || dims[0];
  const dimData = useMemo(() => {
    if (!activeDim || !charts.includes("dim")) return [];
    const map = new Map();
    inRange.filter((p) => passes(p, `dim:${activeDim.key}`)).forEach((p) => {
      const k = p.dv[activeDim.key]; const e = map.get(k) || { name: k, count: 0, m: 0, mn: 0 };
      e.count++; if (p.m !== null) { e.m += p.m; e.mn++; } map.set(k, e);
    });
    const all = [...map.values()].sort((a, b) => b.count - a.count);
    const top = all.slice(0, 8);
    if (all.length > 8) top.push({ name: `+${all.length - 8} more`, count: all.slice(8).reduce((s, x) => s + x.count, 0), other: true });
    return top;
  }, [inRange, q, status, dimSel, bucket, timeInfo, dimKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const statusData = useMemo(() => {
    if (!statusOf || !charts.includes("status")) return [];
    const map = new Map();
    inRange.filter((p) => passes(p, "status")).forEach((p) => map.set(p.st, (map.get(p.st) || 0) + 1));
    return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([name, value], i) => ({ name, value, color: statusColor(name, i) }));
  }, [inRange, q, status, dimSel, bucket, timeInfo]); // eslint-disable-line react-hooks/exhaustive-deps
  const statusTotal = statusData.reduce((s, x) => s + x.value, 0);

  const histData = useMemo(() => {
    if (!metric || !charts.includes("metric")) return [];
    const vals = filtered.map((p) => p.m).filter((v) => v !== null).sort((a, b) => a - b);
    if (vals.length < 3) return [];
    const lo = vals[0], hi = vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.98))];
    if (hi <= lo) return [];
    const n = 12, step = (hi - lo) / n, bins = Array.from({ length: n }, (_, i) => ({ from: lo + i * step, to: lo + (i + 1) * step, count: 0 }));
    vals.forEach((v) => { const i = Math.min(n - 1, Math.max(0, Math.floor((v - lo) / step))); bins[i].count++; });
    return bins.map((b) => ({ ...b, label: metric.format ? metric.format(b.from) : Math.round(b.from) }));
  }, [filtered]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---------- helpers ---------- */
  const chips = [];
  if (range !== "ALL") chips.push({ k: "range", text: `Last ${RANGES.find((x) => x.value === range).label}`, clear: () => setRange("ALL") });
  if (status !== null) chips.push({ k: "status", text: `${statusLabel}: ${status}`, clear: () => setStatus(null) });
  Object.keys(dimSel).forEach((k) => chips.push({ k: `dim${k}`, text: `${dims.find((d) => d.key === k)?.label || k}: ${dimSel[k]}`, clear: () => setDimSel((s) => { const n = { ...s }; delete n[k]; return n; }) }));
  if (bucket !== null && timeInfo) chips.push({ k: "bucket", text: `Time: ${bucketLabel(bucket, timeInfo.size)}`, clear: () => setBucket(null) });
  if (search) chips.push({ k: "search", text: `Search: ${search}`, clear: () => setSearch("") });
  const clearAll = () => { setRange("ALL"); setSearch(""); setStatus(null); setDimSel({}); setBucket(null); };

  const toggleDim = (name, other) => {
    if (other || !activeDim) return;
    setDimSel((s) => (s[activeDim.key] === name ? Object.fromEntries(Object.entries(s).filter(([k]) => k !== activeDim.key)) : { ...s, [activeDim.key]: name }));
  };

  const fmtMetric = (v) => (v === null || v === undefined || !Number.isFinite(v) ? "—" : metric?.format ? metric.format(v) : Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 }));
  const metricValue = metric ? (metric.agg === "sum" ? kpi.mSum : kpi.mN ? kpi.mSum / kpi.mN : null) : null;

  const tableRows = filtered.map((p) => p.r);
  const limited = !showAll && tableRows.length > tableLimit;
  const shownRows = limited ? [...filtered].sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, tableLimit).map((p) => p.r) : tableRows;

  const showTimeAny = charts.includes("time") && timeInfo;
  const hasCharts = showTimeAny || charts.includes("dim") && activeDim || statusData.length > 0 || histData.length > 0;

  return (
    <div className="ox-ri">
      {/* ---------- toolbar ---------- */}
      <div className="ox-kit-toolbar">
        <div className="ox-kit-toolbar__filters">
          {timeOf && <Segmented size="sm" options={RANGES.map((x) => ({ value: x.value, label: x.label }))} value={range} onChange={(v) => { setRange(v); setBucket(null); }} />}
        </div>
        <div className="ox-kit-toolbar__right">
          <SearchBox value={search} onChange={setSearch} placeholder="Search loaded events..." />
          {filtersNode && <Btn onClick={() => setShowFilters(true)} icon={<SlidersHorizontal size={15} />}>Data filters</Btn>}
          {onExport && <Btn onClick={onExport} icon={<Download size={15} />}>Export</Btn>}
          {onRefresh && <Btn onClick={onRefresh} aria-label="Refresh" disabled={refreshing}><RefreshCw size={15} className={refreshing ? "ox-ri-spin" : ""} /></Btn>}
        </div>
      </div>

      {chips.length > 0 && (
        <div className="ox-ri-chips">
          {chips.map((c) => (<button key={c.k} type="button" className="ox-ri-chip" onClick={c.clear}>{c.text}<X size={12} /></button>))}
          <button type="button" className="ox-ri-clear" onClick={clearAll}>Clear all</button>
          <span className="ox-ri-count">{fmtInt(filtered.length)} of {fmtInt(prepared.length)} loaded</span>
        </div>
      )}

      {prepared.length === 0 ? (
        <div className="ox-ri-empty">{loading ? "Loading runtime data..." : "No events were returned. Open Data filters to widen the load."}</div>
      ) : (
        <>
          {/* ---------- KPIs ---------- */}
          <div className="ox-ri-kpis">
            <div className="ox-ri-kpi"><span>{countLabel}</span><strong>{fmtInt(kpi.count)}</strong><small>{fmtInt(prepared.length)} loaded</small></div>
            {metric && <div className="ox-ri-kpi"><span>{metric.agg === "sum" ? "Total" : "Average"} {metric.label}</span><strong>{fmtMetric(metricValue)}</strong><small>{kpi.mN ? `${fmtMetric(kpi.mMin)} – ${fmtMetric(kpi.mMax)}` : "no values"}</small></div>}
            {statusOf && <div className="ox-ri-kpi"><span>Top {statusLabel.toLowerCase()}</span><strong>{kpi.top ? kpi.top[0] : "—"}</strong><small>{kpi.top && kpi.count ? `${Math.round((kpi.top[1] / kpi.count) * 100)}% of events` : ""}</small></div>}
            {dims[0] && <div className="ox-ri-kpi"><span>{dims[0].label}s</span><strong>{fmtInt(kpi.distinct)}</strong><small>reporting</small></div>}
            {timeOf && <div className="ox-ri-kpi"><span>Latest event</span><strong className="ox-ri-small">{fmtDateTime(kpi.latest)}</strong><small>{ago(kpi.latest)}</small></div>}
          </div>

          {/* ---------- charts ---------- */}
          {hasCharts && (
            <div className="ox-ri-grid">
              {showTimeAny && (
                <section className="ox-ri-card ox-ri-wide">
                  <header><h3>Activity over time</h3><p>Click a bar to filter to that period{metric ? ` · line = ${metric.agg === "sum" ? "total" : "average"} ${metric.label}` : ""}</p></header>
                  <div className="ox-ri-chart">
                    <ResponsiveContainer width="100%" height={250}>
                      <ComposedChart data={timeData.data} margin={{ top: 8, right: metric ? 8 : 0, left: -14, bottom: 0 }}
                        onClick={(e) => { if (e && e.activePayload && e.activePayload.length) { const s = e.activePayload[0].payload.start; setBucket((b) => (b === s ? null : s)); } }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e6e1da" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#7a8696" }} interval="preserveStartEnd" minTickGap={28} />
                        <YAxis yAxisId="l" allowDecimals={false} tick={{ fontSize: 11, fill: "#7a8696" }} />
                        {metric && <YAxis yAxisId="r" orientation="right" tick={{ fontSize: 11, fill: "#7a8696" }} tickFormatter={(v) => (metric.format ? metric.format(v) : v)} width={56} />}
                        <Tooltip formatter={(v, n) => (n === "avg" ? [fmtMetric(v), metric.label] : [fmtInt(v), n])} labelStyle={{ fontWeight: 700 }} />
                        {timeData.keys.length > 0
                          ? timeData.keys.map((k, i) => (<Bar key={k} yAxisId="l" dataKey={k} stackId="s" fill={statusColor(k, i)} fillOpacity={bucket === null ? 1 : 0.85} />))
                          : <Bar yAxisId="l" dataKey="total" name="Events" fill="#c65b30" />}
                        {metric && <Line yAxisId="r" type="monotone" dataKey="avg" stroke="#1c2430" strokeWidth={2} dot={false} connectNulls />}
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              )}

              {charts.includes("dim") && activeDim && (
                <section className="ox-ri-card">
                  <header>
                    <h3>Breakdown</h3>
                    {dims.length > 1 && <Segmented size="sm" options={dims.map((d) => ({ value: d.key, label: d.label }))} value={activeDim.key} onChange={setDimKey} />}
                  </header>
                  <div className="ox-ri-chart">
                    <ResponsiveContainer width="100%" height={Math.max(180, dimData.length * 30 + 20)}>
                      <BarChart data={dimData} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e6e1da" />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#7a8696" }} />
                        <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: "#4a5666" }} interval={0} tickFormatter={(v) => (String(v).length > 18 ? `${String(v).slice(0, 17)}…` : v)} />
                        <Tooltip formatter={(v) => fmtInt(v)} cursor={{ fill: "rgba(198,91,48,.08)" }} />
                        <Bar dataKey="count" name="Events" radius={[0, 6, 6, 0]} onClick={(d) => toggleDim(d.name, d.other)} cursor="pointer">
                          {dimData.map((d, i) => (<Cell key={i} fill={d.other ? GREY : dimSel[activeDim.key] === undefined || dimSel[activeDim.key] === d.name ? "#c65b30" : "#e9c9bb"} />))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              )}

              {statusData.length > 0 && (
                <section className="ox-ri-card">
                  <header><h3>{statusLabel} mix</h3><p>Click a slice to filter</p></header>
                  <div className="ox-ri-donut">
                    <div className="ox-ri-donut-chart">
                      <ResponsiveContainer width="100%" height={190}>
                        <PieChart>
                          <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={2} onClick={(d) => setStatus((s) => (s === d.name ? null : d.name))} cursor="pointer">
                            {statusData.map((d, i) => (<Cell key={i} fill={d.color} fillOpacity={status === null || status === d.name ? 1 : 0.35} stroke="none" />))}
                          </Pie>
                          <Tooltip formatter={(v, n) => [fmtInt(v), n]} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="ox-ri-donut-center"><strong>{fmtInt(statusTotal)}</strong><span>{countLabel.toLowerCase()}</span></div>
                    </div>
                    <ul className="ox-ri-legend">
                      {statusData.slice(0, 8).map((d) => (
                        <li key={d.name} className={status === d.name ? "on" : ""} onClick={() => setStatus((s) => (s === d.name ? null : d.name))}>
                          <i style={{ background: d.color }} /><span>{d.name}</span><b>{fmtInt(d.value)}</b><em>{statusTotal ? Math.round((d.value / statusTotal) * 100) : 0}%</em>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              )}

              {histData.length > 0 && (
                <section className="ox-ri-card ox-ri-wide">
                  <header><h3>{metric.label} distribution</h3><p>How the {metric.label.toLowerCase()} values spread across the filtered events</p></header>
                  <div className="ox-ri-chart">
                    <ResponsiveContainer width="100%" height={170}>
                      <BarChart data={histData} margin={{ top: 4, right: 0, left: -14, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e6e1da" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#7a8696" }} interval="preserveStartEnd" minTickGap={24} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#7a8696" }} />
                        <Tooltip formatter={(v) => [fmtInt(v), "Events"]} labelFormatter={(l) => `${metric.label} ≈ ${l}`} />
                        <Bar dataKey="count" fill="#6a7e9e" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ---------- event log ---------- */}
          <section className="ox-ri-log">
            <header>
              <h3>{title}</h3>
              <span>{fmtInt(filtered.length)} {countLabel.toLowerCase()}{limited ? ` · showing latest ${fmtInt(tableLimit)}` : ""}</span>
              {limited && <button type="button" className="ox-ri-link" onClick={() => setShowAll(true)}>Show all</button>}
              {showAll && tableRows.length > tableLimit && <button type="button" className="ox-ri-link" onClick={() => setShowAll(false)}>Show latest {fmtInt(tableLimit)} only</button>}
            </header>
            {children ? children(shownRows) : null}
          </section>
        </>
      )}

      {filtersNode && (
        <Drawer show={showFilters} onClose={() => setShowFilters(false)} title="Data filters" subtitle={filtersHint} width={760}>
          {filtersNode}
        </Drawer>
      )}
    </div>
  );
}
