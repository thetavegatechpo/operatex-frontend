import React, { useEffect, useRef, useState } from "react";
import { Offcanvas, Modal } from "react-bootstrap";
import "./Kit.css";

/* ---------- animated number ---------- */
export function CountUp({ value, decimals = 0, suffix = "" }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const target = Number(value) || 0;
    const start = performance.now();
    const base = from.current;
    let raf;
    const tick = (now) => {
      const t = Math.min((now - start) / 800, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(base + (target - base) * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{shown.toFixed(decimals)}{suffix}</>;
}

/* ---------- page head ---------- */
export function PageHead({ crumb, title, subtitle, children }) {
  return (
    <header className="kit-head">
      <div className="kit-head__text">
        {crumb && <span className="kit-crumb">{crumb}</span>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="kit-head__actions">{children}</div>
    </header>
  );
}

export function Btn({ variant = "ghost", icon, children, ...rest }) {
  return (
    <button type="button" className={`kit-btn kit-btn--${variant}`} {...rest}>
      {icon}{children}
    </button>
  );
}

/* ---------- stat tile ---------- */
export function StatTile({ label, value, decimals = 0, suffix = "", hint, tone = "brand" }) {
  return (
    <div className={`kit-stat kit-stat--${tone}`}>
      <span className="kit-stat__label">{label}</span>
      <strong className="kit-stat__value"><CountUp value={value} decimals={decimals} suffix={suffix} /></strong>
      {hint && <span className="kit-stat__hint">{hint}</span>}
    </div>
  );
}

/* ---------- segmented control with sliding thumb ---------- */
export function Segmented({ options, value, onChange, size }) {
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div className={`kit-seg ${size === "sm" ? "kit-seg--sm" : ""}`} style={{ "--n": options.length, "--i": idx }}>
      <span className="kit-seg__thumb" />
      {options.map((o) => (
        <button key={o.value} type="button" className={o.value === value ? "is-on" : ""} onClick={() => onChange(o.value)}>
          {o.label}{o.count !== undefined && <em>{o.count}</em>}
        </button>
      ))}
    </div>
  );
}

/* ---------- status pill ---------- */
const TONES = {
  ACTIVE: "ok", WORKING: "ok", COMPLETED: "ok", RUNNING: "info", STARTED: "info",
  INACTIVE: "mute", OFF: "mute", STOPPED: "mute",
  SUSPENDED: "warn", MAINTENANCE: "warn", BREAK: "warn", HOLIDAY: "brand",
};
export function Pill({ tone = "mute", children }) {
  return <span className={`kit-pill kit-pill--${tone}`}>{children}</span>;
}
export function StatusPill({ status }) {
  const s = String(status || "").toUpperCase();
  if (!s) return <Pill>—</Pill>;
  return <Pill tone={TONES[s] || "mute"}>{s.charAt(0) + s.slice(1).toLowerCase()}</Pill>;
}

/* ---------- search ---------- */
export function SearchBox({ value, onChange, placeholder = "Search" }) {
  return (
    <label className="kit-search">
      <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M13.2 13.2 17 17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
      <input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {value ? <button type="button" onClick={() => onChange("")} aria-label="Clear">&times;</button> : null}
    </label>
  );
}

/* ---------- data grid ---------- */
export function Grid({ columns, rows, loading, empty = "Nothing here yet", rowKey, actions }) {
  return (
    <div className="kit-gridwrap">
      <table className="kit-grid">
        <thead>
          <tr>
            {columns.map((c) => <th key={c.key} style={{ width: c.width, textAlign: c.align }}>{c.label}</th>)}
            {actions && <th className="kit-grid__act" />}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            [0, 1, 2, 3].map((i) => (
              <tr key={i} className="kit-skel">
                {columns.concat(actions ? [{ key: "a" }] : []).map((c) => <td key={c.key}><i /></td>)}
              </tr>
            ))
          ) : rows.length === 0 ? (
            <tr><td colSpan={columns.length + (actions ? 1 : 0)}><div className="kit-empty"><span />{empty}</div></td></tr>
          ) : (
            rows.map((r, i) => (
              <tr key={rowKey ? r[rowKey] : i} style={{ animationDelay: `${Math.min(i, 12) * 35}ms` }}>
                {columns.map((c) => <td key={c.key} style={{ textAlign: c.align }}>{c.render ? c.render(r) : (r[c.key] ?? "—")}</td>)}
                {actions && <td className="kit-grid__act"><div className="kit-rowact">{actions(r)}</div></td>}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function IconBtn({ title, tone, children, ...rest }) {
  return <button type="button" title={title} aria-label={title} className={`kit-iconbtn ${tone ? "kit-iconbtn--" + tone : ""}`} {...rest}>{children}</button>;
}

/* ---------- drawer ---------- */
export function Drawer({ show, onClose, title, subtitle, width = 520, level = 1, footer, children }) {
  return (
    <Offcanvas show={show} onHide={onClose} placement="end" className={`kit-drawer kit-drawer--l${level}`} style={{ width: `min(${width}px, 100vw)` }}>
      <div className="kit-drawer__head">
        <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        <button type="button" onClick={onClose} aria-label="Close">&times;</button>
      </div>
      <div className="kit-drawer__body">{children}</div>
      {footer && <div className="kit-drawer__foot">{footer}</div>}
    </Offcanvas>
  );
}

export function Field({ label, hint, span, children }) {
  return (
    <label className="kit-field" style={span ? { gridColumn: `span ${span}` } : undefined}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Confirm({ show, title, text, confirmText = "Delete", onCancel, onConfirm }) {
  return (
    <Modal show={show} onHide={onCancel} centered size="sm" className="kit-confirm">
      <div className="kit-confirm__box">
        <h3>{title}</h3>
        <p>{text}</p>
        <div><Btn onClick={onCancel}>Cancel</Btn><Btn variant="danger" onClick={onConfirm}>{confirmText}</Btn></div>
      </div>
    </Modal>
  );
}

export function ToastHost({ toast }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!toast) return undefined;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 3200);
    return () => clearTimeout(t);
  }, [toast]);
  if (!toast) return null;
  return <div className={`kit-toast kit-toast--${toast.tone} ${visible ? "is-in" : ""}`}>{toast.msg}</div>;
}
