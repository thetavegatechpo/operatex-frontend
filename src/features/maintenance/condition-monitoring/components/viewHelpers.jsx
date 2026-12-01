import React from "react";
export const label = (x) => String(x || "").replace(/_/g, " ");
export const date = (x) => (x ? new Date(x).toLocaleString() : "—");
export const num = (x) =>
  x === null || x === undefined
    ? "—"
    : Number(x).toLocaleString(undefined, { maximumFractionDigits: 3 });
export const color = (s) =>
  ({
    NORMAL: "good",
    WARNING: "warn",
    CRITICAL: "bad",
    ALARM: "bad",
    STALE: "muted",
    NO_DATA: "muted",
    UNKNOWN: "muted",
  })[s] || "muted";
export function Status({ value }) {
  return (
    <span className={"cm-state " + color(value)}>
      {label(value || "UNKNOWN")}
    </span>
  );
}
export function Trend({ items, unit }) {
  const points = items
    .filter(
      (x) =>
        x.reading_value != null &&
        Number.isFinite(Number(x.reading_value)) &&
        Number.isFinite(Date.parse(x.observed_at)),
    )
    .sort((a, b) => Date.parse(a.observed_at) - Date.parse(b.observed_at))
    .slice(-45);
  if (points.length < 2)
    return (
      <div className="cm-empty">
        Select a sensor with at least two stored readings.
      </div>
    );
  const values = points.map((point) => Number(point.reading_value));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const firstTime = Date.parse(points[0].observed_at);
  const elapsed = Date.parse(points.at(-1).observed_at) - firstTime;
  const x = (point, index) =>
    60 +
    594 *
      (elapsed
        ? (Date.parse(point.observed_at) - firstTime) / elapsed
        : index / (points.length - 1));
  const y = (value) =>
    max === min ? 89 : 148 - (118 * (value - min)) / (max - min);
  const coords = points
    .map((point, index) => `${x(point, index)},${y(values[index])}`)
    .join(" ");
  return (
    <div className="cm-chart">
      <svg
        viewBox="0 0 690 172"
        preserveAspectRatio="none"
        role="img"
        aria-label="Sensor reading trend"
      >
        <line
          x1="60"
          x2="654"
          y1="148"
          y2="148"
          stroke="currentColor"
          opacity=".18"
        />
        <line
          x1="60"
          x2="654"
          y1="30"
          y2="30"
          stroke="currentColor"
          opacity=".1"
        />
        <polyline
          fill="none"
          stroke="var(--mnt-info, #2676d0)"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={coords}
        />
        <circle
          cx={x(points.at(-1), points.length - 1)}
          cy={y(values.at(-1))}
          r="5"
          fill="var(--mnt-info, #2676d0)"
        />
        <text x="4" y="25" fontSize="13" fill="currentColor">
          {num(max)}
        </text>
        <text x="4" y="155" fontSize="13" fill="currentColor">
          {num(min)}
        </text>
      </svg>
      <div className="cm-chart-caption">
        <span>{date(points[0].observed_at)}</span>
        <strong>
          {num(values.at(-1))} {unit}
        </strong>
        <span>{date(points.at(-1).observed_at)}</span>
      </div>
    </div>
  );
}
export const initialRule = {
  machine_id: "",
  rule_code: "",
  parameter_code: "",
  unit: "",
  direction: "HIGH",
  warning_value: "",
  critical_value: "",
  max_age_seconds: 300,
  is_active: true,
  health_weight: 1,
  health_penalties: { NORMAL: "", WARNING: "", ALARM: "" },
};
