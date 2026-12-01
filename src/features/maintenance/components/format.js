import { createUuid } from '../../../shared/utils/createUuid.js';

/* Plant time zone — every date in the module is displayed in plant time. */
export const PLANT_TZ = 'Asia/Kolkata';

export const arr = (x) =>
  Array.isArray(x) ? x : Array.isArray(x?.rows) ? x.rows : Array.isArray(x?.items) ? x.items : [];

export const humanize = (s) => String(s ?? '').replace(/_/g, ' ').trim();
export const titleCase = (s) => humanize(s).toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

const validDate = (v) => {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const fmtDateTime = (v) => {
  const d = validDate(v);
  if (!d) return v ? String(v) : '—';
  return d.toLocaleString('en-IN', {
    timeZone: PLANT_TZ, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
};

export const fmtDate = (v) => {
  const d = validDate(v);
  if (!d) return v ? String(v) : '—';
  return d.toLocaleDateString('en-IN', { timeZone: PLANT_TZ, day: '2-digit', month: 'short', year: 'numeric' });
};

export const fmtNum = (v, max = 3) =>
  v === null || v === undefined || v === '' || Number.isNaN(Number(v))
    ? '—'
    : Number(v).toLocaleString('en-IN', { maximumFractionDigits: max });

export const fmtDuration = (seconds) => {
  const v = Math.max(0, Number(seconds || 0));
  const d = Math.floor(v / 86400);
  const h = Math.floor((v % 86400) / 3600);
  const m = Math.floor((v % 3600) / 60);
  const s = Math.floor(v % 60);
  return [d && `${d}d`, h && `${h}h`, m && `${m}m`, (!d && !h && !m) && `${s}s`].filter(Boolean).join(' ');
};

export const errText = (e) => {
  const data = e?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length) {
    return data.errors.map((x) => x?.message || x).join(' | ');
  }
  return data?.message || e?.message || 'Something went wrong. Please try again.';
};

/* datetime-local helpers (value without time zone) */
export const toLocalInput = (v = new Date()) => {
  const d = validDate(v);
  if (!d) return '';
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export const toIso = (v) => {
  const d = validDate(v);
  return d ? d.toISOString() : undefined;
};
/** Strict parser for datetime-local strings; returns null for malformed input. */
export const parseLocalInput = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value)) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};
export const todayInput = () => toLocalInput().slice(0, 10);

/* Plant calendar (day keys are YYYY-MM-DD in plant time) */
const parts = (value) => {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: PLANT_TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(value ? new Date(value) : new Date());
  const get = (t) => p.find((x) => x.type === t)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};
export const todayKey = () => parts();
export const dayKey = (v) => (v ? parts(v) : '');
export const shiftDay = (key, n) => {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const weekStart = (key) => shiftDay(key, -((new Date(`${key}T12:00:00Z`).getUTCDay() + 6) % 7));
export const dayLabel = (key) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });

export const newKey = (prefix = 'mx') => `${prefix}:${createUuid()}`;

export const matchesText = (row, query, keys) => {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const hay = keys ? keys.map((k) => row?.[k]) : Object.values(row || {});
  return hay.some((v) => String(v ?? '').toLowerCase().includes(q));
};
