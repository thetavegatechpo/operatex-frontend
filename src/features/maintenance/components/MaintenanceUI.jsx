import React from "react";
import { Btn, PageHead, Pill } from "../../../shared/ui/Kit.jsx";
import { ArrowClockwise } from "react-bootstrap-icons";
import "./MaintenanceUI.css";

const tones = {
  OVERDUE: "bad",
  NOK: "bad",
  FAILED: "bad",
  CRITICAL: "bad",
  BLOCKED: "bad",
  DUE: "warn",
  WARNING: "warn",
  LOW: "warn",
  STALE: "warn",
  COMPLETED: "ok",
  CLOSED: "ok",
  OK: "ok",
  ACTIVE: "ok",
  NORMAL: "ok",
  IN_PROGRESS: "info",
  RUNNING: "info",
  UPCOMING: "info",
};

export const statusLabel = (value) =>
  String(value || "Unknown")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());
export const surfaceTone = (value) => tones[value] || "mute";
export const errorText = (error) =>
  error?.response?.data?.message ||
  error?.message ||
  "Request failed. Please try again.";
export function Status({ value }) {
  return <Pill tone={surfaceTone(value)}>{statusLabel(value)}</Pill>;
}

export function MaintenanceHeader({ title, onRefresh, busy, children }) {
  return (
    <PageHead title={title}>
      {onRefresh && (
        <Btn
          onClick={onRefresh}
          disabled={busy}
          icon={<ArrowClockwise aria-hidden="true" />}
        >
          Refresh
        </Btn>
      )}
      {children}
    </PageHead>
  );
}

export function Navigation({ label, items, value, onChange }) {
  return (
    <nav className="mnt-nav" aria-label={label}>
      {items.map(([id, name]) => (
        <button
          type="button"
          key={id}
          aria-current={value === id ? "page" : undefined}
          onClick={() => onChange(id)}
        >
          {name}
        </button>
      ))}
    </nav>
  );
}

export function Panel({ title, actions, children, className = "" }) {
  return (
    <section className={`mnt-panel ${className}`}>
      {(title || actions) && (
        <header className="mnt-panel-head">
          <h2>{title}</h2>
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

export function Metrics({ items }) {
  return (
    <div className="mnt-metrics">
      {items.map(({ label, value, tone = "mute" }) => (
        <div key={label} className="mnt-metric" data-tone={tone}>
          <span>{label}</span>
          <strong>{value ?? "—"}</strong>
        </div>
      ))}
    </div>
  );
}

export function Message({ error, children }) {
  return children ? (
    <div
      className="mnt-message"
      data-error={Boolean(error)}
      role={error ? "alert" : "status"}
    >
      {children}
    </div>
  ) : null;
}

export function Empty({ children }) {
  return <p className="mnt-empty">{children}</p>;
}

export function Distribution({ items, total }) {
  return (
    <ul className="mnt-distribution">
      {items.map(({ label, value, tone }) => (
        <li key={label} data-tone={tone}>
          <span>{label}</span>
          <meter min="0" max={total || 1} value={value} aria-label={label} />
          <strong>{value}</strong>
        </li>
      ))}
    </ul>
  );
}
