import React, { useEffect, useMemo, useState } from 'react';
import { Pill, Grid, Btn } from '../../../shared/ui/Kit.jsx';
import { ChevronIcon } from './Icons.jsx';
import { fmtNum, titleCase } from './format.js';

/* ---------- status badge (one tone map for the whole module) ---------- */
const TONE = {
  ok: ['ACTIVE', 'COMPLETED', 'NORMAL', 'OK', 'PASS', 'ACKNOWLEDGED', 'ALLOW', 'CLOSED', 'RECOVERED', 'ENABLED', 'ON_TRACK', 'ASSIGNED'],
  warn: ['PENDING', 'WARNING', 'DUE', 'STALE', 'REQUESTED', 'SENT', 'AWAITING_APPROVAL', 'MAJOR', 'MEDIUM', 'APPROACHING_DUE', 'UNASSIGNED', 'PARTIAL'],
  bad: ['OVERDUE', 'CRITICAL', 'ALARM', 'NOK', 'FAILED', 'TIMED_OUT', 'BLOCK', 'OPEN', 'MISMATCH', 'HIGH', 'THRESHOLD_REACHED'],
  info: ['IN_PROGRESS', 'RUNNING', 'STARTED', 'UPCOMING', 'EXTERNAL'],
  mute: ['INACTIVE', 'DISABLED', 'DRAFT', 'CANCELLED', 'NO_DATA', 'UNKNOWN', 'SUSPENDED', 'NOT_TRACKED', 'MINOR', 'LOW', 'NOT_CONFIGURED'],
};
export const toneOf = (value) => {
  const key = String(value || '').toUpperCase().replace(/\s+/g, '_');
  return Object.keys(TONE).find((t) => TONE[t].includes(key)) || 'mute';
};
export function StatusBadge({ value, label, tone }) {
  if (!value && !label) return <Pill>—</Pill>;
  return <Pill tone={tone || toneOf(value)}>{label || titleCase(value)}</Pill>;
}

/* ---------- empty state ---------- */
export function EmptyState({ title = 'Nothing to show', hint, action }) {
  return (
    <div className="mx-empty">
      <span className="mx-empty__mark" aria-hidden="true" />
      <b>{title}</b>
      {hint && <p>{hint}</p>}
      {action}
    </div>
  );
}

/* ---------- pagination ---------- */
export function Pager({ page, pages, total, onChange }) {
  if (pages <= 1) return total !== undefined ? <div className="mx-pager"><span className="mx-muted">{total} record{total === 1 ? '' : 's'}</span></div> : null;
  return (
    <div className="mx-pager">
      <span className="mx-muted">{total} records · page {page} of {pages}</span>
      <div>
        <Btn onClick={() => onChange(page - 1)} disabled={page <= 1} icon={<ChevronIcon dir="left" />}>Prev</Btn>
        <Btn onClick={() => onChange(page + 1)} disabled={page >= pages}>Next<ChevronIcon /></Btn>
      </div>
    </div>
  );
}

/**
 * Table with optional client-side paging.
 * columns: [{ key, label, render?(row), width?, align? }]   actions: (row) => node
 */
export function DataTable({ columns, rows = [], loading, empty, emptyHint, rowKey, actions, pageSize }) {
  const [page, setPage] = useState(1);
  const pages = pageSize ? Math.max(1, Math.ceil(rows.length / pageSize)) : 1;
  useEffect(() => { if (page > pages) setPage(pages); }, [page, pages]);
  const shown = useMemo(() => (pageSize ? rows.slice((page - 1) * pageSize, page * pageSize) : rows), [rows, page, pageSize]);
  return (
    <>
      <Grid
        columns={columns} rows={shown} loading={loading} rowKey={rowKey} actions={actions}
        empty={<><b>{empty || 'No records found'}</b>{emptyHint && <small className="mx-muted">{emptyHint}</small>}</>}
      />
      {pageSize ? <Pager page={page} pages={pages} total={rows.length} onChange={setPage} /> : null}
    </>
  );
}

/** Two-line table cell: bold primary text and a muted secondary line. */
export function Cell({ main, sub }) {
  return <div className="kit-main"><b>{main ?? '—'}</b>{sub ? <small>{sub}</small> : null}</div>;
}

/* ---------- progress / distribution ---------- */
export function Meter({ value = 0, max = 100, tone = 'brand', label }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="mx-meter" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <i className={`mx-meter__fill mx-tone-${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function BarList({ items, total }) {
  const sum = total ?? items.reduce((a, b) => a + (Number(b.value) || 0), 0);
  return (
    <div className="mx-bars">
      {items.map((it) => (
        <div key={it.label} className="mx-bars__row">
          <span>{it.label}</span>
          <Meter value={Number(it.value) || 0} max={sum || 1} tone={it.tone || 'brand'} label={it.label} />
          <b>{it.value}</b>
        </div>
      ))}
    </div>
  );
}

/* ---------- label / value facts ---------- */
export function FactGrid({ items, cols = 2 }) {
  return (
    <dl className={`mx-facts mx-facts--${cols}`}>
      {items.filter(Boolean).map(([k, v]) => (
        <div key={k}><dt>{k}</dt><dd>{v === undefined || v === null || v === '' ? '—' : v}</dd></div>
      ))}
    </dl>
  );
}

/* ---------- timeline ---------- */
export function Timeline({ items, empty = 'No activity recorded yet.' }) {
  if (!items.length) return <p className="mx-muted">{empty}</p>;
  return (
    <ol className="mx-timeline">
      {items.map((it, i) => (
        <li key={it.key ?? i} className={`mx-timeline__item mx-tone-${it.tone || 'brand'}`}>
          <span className="mx-timeline__dot" />
          <div>
            <b>{it.title}</b>
            {it.meta && <small>{it.meta}</small>}
            {it.body && <p>{it.body}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ---------- stepper ---------- */
export function Stepper({ steps, current, onSelect, doneUntil = -1 }) {
  return (
    <ol className="mx-stepper">
      {steps.map((s, i) => (
        <li key={s.key}>
          <button type="button" className={`${i === current ? 'is-current' : ''} ${i <= doneUntil ? 'is-done' : ''}`} onClick={() => onSelect(i)}>
            <span>{i <= doneUntil ? '✓' : i + 1}</span>{s.label}
          </button>
        </li>
      ))}
    </ol>
  );
}

/* ---------- trend chart (SVG, no dependencies) ---------- */
export function TrendChart({ points, unit = '', warning, critical, height = 190 }) {
  const data = points.filter((p) => Number.isFinite(Number(p.value))).map((p) => ({ ...p, value: Number(p.value) }));
  if (data.length < 2) return <EmptyState title="Not enough readings yet" hint="A trend appears after at least two readings." />;
  const W = 680; const H = height; const L = 44; const R = 14; const T = 14; const B = 26;
  const ref = [...data.map((d) => d.value), ...[warning, critical].filter((x) => x !== undefined && x !== null && x !== '').map(Number)];
  const min = Math.min(...ref); const max = Math.max(...ref); const span = max - min || 1;
  const x = (i) => L + (i * (W - L - R)) / (data.length - 1);
  const y = (v) => T + (1 - (v - min) / span) * (H - T - B);
  const line = data.map((d, i) => `${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ');
  const last = data[data.length - 1];
  const guide = (v, cls, label) => (v === undefined || v === null || v === '' ? null : (
    <g key={label}><line className={cls} x1={L} x2={W - R} y1={y(Number(v))} y2={y(Number(v))} /><text className="mx-trend__tag" x={W - R} y={y(Number(v)) - 4} textAnchor="end">{label} {fmtNum(v)}</text></g>
  ));
  return (
    <figure className="mx-trend">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Reading trend">
        <line className="mx-trend__axis" x1={L} x2={W - R} y1={H - B} y2={H - B} />
        <text className="mx-trend__tick" x={L - 6} y={T + 8} textAnchor="end">{fmtNum(max)}</text>
        <text className="mx-trend__tick" x={L - 6} y={H - B} textAnchor="end">{fmtNum(min)}</text>
        {guide(warning, 'mx-trend__warn', 'Warning')}
        {guide(critical, 'mx-trend__crit', 'Alarm')}
        <polyline className="mx-trend__line" points={line} />
        <circle className="mx-trend__dot" cx={x(data.length - 1)} cy={y(last.value)} r="4.5" />
      </svg>
      <figcaption><span>{data[0].label}</span><b>{fmtNum(last.value)} {unit}</b><span>{last.label}</span></figcaption>
    </figure>
  );
}
