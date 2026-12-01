import React from "react";

import {
  getHistory,
  acknowledgeAlert,
  runAutomation,
} from "../api/condition-monitoring.service.js";

import { color, Status, label, num, date, Trend } from "./viewHelpers.jsx";

export function MaintenanceAttention({
  focus,
  setFocus,
  tasks,
  setChosen,
  worklist,
}) {
  return (
    <section className="cm-panel cm-action-panel">
      <div className="cm-section-head">
        <div>
          <h2>Maintenance attention</h2>
        </div>
        <select
          aria-label="Filter maintenance priorities"
          className="cm-focus"
          value={focus}
          onChange={(e) => setFocus(e.target.value)}
        >
          <option value="all">All conditions</option>
          <option value="CRITICAL">Critical</option>
          <option value="WARNING">Warning</option>
          <option value="STALE">Stale</option>
          <option value="NO_DATA">No data</option>
          <option value="UNKNOWN">Unknown</option>
          <option value="NORMAL">Normal</option>
        </select>
      </div>

      {tasks.length ? (
        <div className="cm-action-list">
          {tasks.map((t) => (
            <article
              key={t.rule_id}
              className={"cm-action-item " + color(t.status)}
            >
              <div>
                <Status value={t.status} />
                <strong>
                  {t.machine_name} · {label(t.parameter_code)}
                </strong>
                <small>
                  {t.rule_code} · {num(t.reading_value)} {t.unit} ·{" "}
                  {date(t.observed_at)}
                </small>
              </div>
              <div className="cm-action-details">
                <b>{t.reason}</b>
                <p>{t.recommended_action}</p>
                <small>
                  Warning {num(t.warning_value)} · Alarm {num(t.critical_value)}{" "}
                  {t.unit} · Max age {t.max_age_seconds}s ·{" "}
                  {t.simulated ? "Simulator source" : "Recorded source"} ·{" "}
                  {t.evaluation_persisted
                    ? "Evaluated event confirmed"
                    : "Live assessment only — event not confirmed"}
                </small>
              </div>
              <button
                onClick={() => {
                  setChosen(t.machine_id + "|" + t.parameter_code);
                  document
                    .getElementById("cm-trend-section")
                    ?.scrollIntoView({ behavior: "smooth", block: "center" });
                }}
              >
                Inspect trend
              </button>
            </article>
          ))}
        </div>
      ) : (
        <div className="cm-empty">
          No rules match this priority filter. Create rules in Admin to begin
          condition-based assessment.
        </div>
      )}
      {(worklist.unconfigured || []).length > 0 && (
        <details className="cm-unconfigured">
          <summary>
            {worklist.unconfigured.length} incoming sensor streams are not
            covered by an active rule
          </summary>
          <div className="cm-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Machine</th>
                  <th>Parameter</th>
                  <th>Reading</th>
                  <th>Observed</th>
                </tr>
              </thead>
              <tbody>
                {worklist.unconfigured.map((x) => (
                  <tr key={x.machine_id + "|" + x.parameter_code}>
                    <td>{x.machine_name}</td>
                    <td>{label(x.parameter_code)}</td>
                    <td>
                      {num(x.reading_value)} {x.unit}
                    </td>
                    <td>{date(x.observed_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Configure an engineering-approved rule to classify these readings.
          </p>
        </details>
      )}
    </section>
  );
}

export function SensorCards({ latest, activeSignals, chosen, setChosen }) {
  return (
    <section className="cm-panel">
      <div className="cm-section-head">
        <div>
          <h2>Latest sensor readings</h2>
        </div>
        <span className="cm-source">{latest.length} sensor streams</span>
      </div>
      {latest.length ? (
        <div className="cm-sensor-grid">
          {latest.map((x) => {
            const rule = activeSignals.find(
              (r) =>
                r.machine_id === x.machine_id &&
                r.parameter_code === x.parameter_code,
            );
            const key = x.machine_id + "|" + x.parameter_code;
            return (
              <button
                className={"cm-sensor " + (chosen === key ? "selected" : "")}
                key={key}
                onClick={() => setChosen(key)}
                aria-pressed={chosen === key}
              >
                <div className="cm-sensor-top">
                  <span>{label(x.parameter_code)}</span>
                  <span
                    className="cm-live-dot"
                    title="Recent connectivity stream — not a machine health indicator"
                  />
                </div>
                <strong>
                  {num(x.reading_value)} <small>{x.unit}</small>
                </strong>
                <div>
                  {x.machine_name}
                  <small>Source: {x.source_machine_code || "—"}</small>
                </div>
                <div className="cm-sensor-bottom">
                  {rule ? (
                    <Status value={rule.display_state} />
                  ) : (
                    <span className="cm-state muted">NOT CONFIGURED</span>
                  )}
                  <time>{date(x.observed_at)}</time>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="cm-empty">
          No Connectivity sensor readings found for these filters. Check MQTT
          Event Ingestion and its INBOX_ONLY sensor messages.
        </div>
      )}
    </section>
  );
}

export function ConditionTrendAndAlerts({
  chosenReading,
  selectedLatest,
  dash,
  run,
  busy,
}) {
  return (
    <div className="cm-columns">
      <section className="cm-panel" id="cm-trend-section">
        <div className="cm-section-head">
          <div>
            <h2>Reading trend</h2>
            <p>
              {chosenReading
                ? `${chosenReading.machine_name} · ${label(chosenReading.parameter_code)}`
                : "Select a sensor card to see its trend"}
            </p>
          </div>
        </div>
        <Trend items={selectedLatest} unit={chosenReading?.unit || ""} />
      </section>
      <section className="cm-panel">
        <div className="cm-section-head">
          <h2>Condition alerts</h2>
          <span className="cm-source">Latest abnormal state per rule</span>
        </div>
        {(dash.alerts || []).length ? (
          dash.alerts.map((a) => (
            <div className="cm-alert-row" key={a.alert_id}>
              <Status value={a.severity} />
              <div>
                <strong>{a.machine_name}</strong>
                <small>
                  {label(a.rule_name)} · {num(a.last_value)} {a.unit} ·{" "}
                  {date(a.opened_at)}
                </small>
              </div>
              <button
                onClick={() =>
                  run(() => acknowledgeAlert(a.alert_id), "Alert acknowledged")
                }
                disabled={busy || a.acknowledged_at}
              >
                {a.acknowledged_at ? "Acknowledged" : "Acknowledge"}
              </button>
            </div>
          ))
        ) : (
          <div className="cm-empty">
            No active evaluated warnings or alarms. Unconfigured streams are not
            considered NORMAL.
          </div>
        )}
      </section>
    </div>
  );
}

export function HealthScores({ dash, machineOptions }) {
  return (
    <section className="cm-panel">
      <div className="cm-section-head">
        <div>
          <h2>Machine health scores</h2>
          <p>Weighted scores from configured condition rules.</p>
        </div>
      </div>
      {(dash.health_scores || []).length ? (
        <div className="cm-health">
          {dash.health_scores.map((h) => (
            <div key={h.score_id}>
              <strong>
                {machineOptions.find((m) => m.machine_id === h.machine_id)
                  ?.machine_name || "Machine unavailable"}
              </strong>
              <b>{h.score == null ? "—" : num(h.score)}</b>
              <Status value={h.result_status} />
              <small>{date(h.as_of_ts)}</small>
            </div>
          ))}
        </div>
      ) : (
        <div className="cm-empty">
          No calculated health-score results available. Scores are not invented
          from simulator readings.
        </div>
      )}
    </section>
  );
}

export function SensorHistory({ filtered }) {
  return (
    <section className="cm-panel">
      <div className="cm-section-head">
        <h2>Recent sensor history</h2>
        <span className="cm-source">Read-only · MQTT Connectivity</span>
      </div>
      <div className="cm-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Machine</th>
              <th>Parameter</th>
              <th>Reading</th>
              <th>Cycle</th>
              <th>Ingestion</th>
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, 80).map((x) => (
              <tr key={x.reading_id}>
                <td>{date(x.observed_at)}</td>
                <td>{x.machine_name}</td>
                <td>{label(x.parameter_code)}</td>
                <td>
                  <b>
                    {num(x.reading_value)} {x.unit}
                  </b>
                </td>
                <td>{x.cycle_no || "—"}</td>
                <td>{x.processing_status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function ConditionRuleList({
  setPastRules,
  pastRules,
  openEditor,
  newestRules,
  showHistory,
}) {
  return (
    <section className="cm-panel">
      <div className="cm-section-head">
        <div>
          <h2>Condition rules</h2>
        </div>
        <div className="mnt-row">
          <button onClick={() => setPastRules((value) => !value)}>
            {pastRules ? "Show active rules" : "Past rules"}
          </button>
          <button className="primary" onClick={() => openEditor(null)}>
            New rule
          </button>
        </div>
      </div>
      <div className="cm-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Machine</th>
              <th>Parameter</th>
              <th>Rule</th>
              <th>Warning</th>
              <th>Alarm</th>
              <th>Freshness</th>
              <th>State</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {newestRules
              .filter((r) => (pastRules ? !r.is_active : r.is_active))
              .map((r) => (
                <tr key={r.rule_id}>
                  <td>{r.machine_name}</td>
                  <td>{label(r.parameter_code)}</td>
                  <td>{r.rule_code}</td>
                  <td>
                    {num(r.warning_value)} {r.unit}
                  </td>
                  <td>
                    {num(r.critical_value)} {r.unit}
                  </td>
                  <td>{r.max_age_seconds}s</td>
                  <td>
                    <span
                      className={"cm-state " + (r.is_active ? "good" : "muted")}
                    >
                      {r.is_active ? "ACTIVE" : "DISABLED"}
                    </span>
                  </td>
                  <td>
                    <button onClick={() => openEditor(r)}>Edit</button>
                    <button onClick={() => showHistory(r)}>History</button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!newestRules.length && (
        <div className="cm-empty">
          No rules configured. Use “New rule” to select a real machine and
          define its threshold limits.
        </div>
      )}
    </section>
  );
}

export function ConditionRuleHistory({
  chosen,
  setChosen,
  run,
  setHistory,
  newestRules,
  history,
}) {
  return (
    <section className="cm-panel">
      <h2>Evaluated condition history</h2>
      <label className="cm-rule-select">
        Rule
        <select
          value={chosen}
          onChange={async (e) => {
            const id = e.target.value;
            setChosen(id);
            if (id)
              await run(async () => {
                const h = await getHistory(id);
                setHistory(h);
                return h;
              }, "History loaded");
            else setHistory(null);
          }}
        >
          <option value="">Select rule</option>
          {newestRules.map((r) => (
            <option key={r.rule_id} value={r.rule_id}>
              {r.machine_name} · {label(r.parameter_code)} · {r.rule_code}
            </option>
          ))}
        </select>
      </label>
      {history?.readings?.length ? (
        <div className="cm-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Observed</th>
                <th>Reading</th>
                <th>Evaluation</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {history.readings.map((x) => (
                <tr key={x.reading_id}>
                  <td>{date(x.observed_at)}</td>
                  <td>{num(x.reading_value)}</td>
                  <td>
                    <Status value={x.state} />
                  </td>
                  <td>{label(x.source_system)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="cm-empty">
          Select a rule to inspect its actual evaluated condition events.
        </div>
      )}
    </section>
  );
}

export function CommissioningControls({ autoConfig, busy, run }) {
  return (
    <div className="cm-panel">
      <h2>Automatic condition processing</h2>
      <p>
        Reads new PROCESSED Connectivity sensor messages, evaluates active
        rules, saves condition events and configured PARTIAL health scores. It
        never sends PLC commands.
      </p>
      <p>
        Background worker:{" "}
        <strong>
          {autoConfig?.auto_evaluate_enabled
            ? "Enabled (when registered at backend startup)"
            : "Disabled"}
        </strong>{" "}
        · PM scheduling:{" "}
        <strong>
          {autoConfig?.pm_work_orders_enabled
            ? "Enabled by server policy"
            : "Disabled by server policy"}
        </strong>
      </p>
      <button
        className="primary"
        disabled={busy}
        onClick={() =>
          run(
            runAutomation,
            (r) =>
              `Scanned ${r.scanned}, evaluated ${r.created}, duplicate ${r.duplicate}, skipped ${r.skipped}, failed ${r.failed}; due events ${r.due_events}${r.errors?.length ? " — " + r.errors[0].error : ""}`,
          )
        }
      >
        {busy ? "Processing…" : "Run CBM evaluation now"}
      </button>
      <p className="cm-help">
        This performs one safe, authenticated evaluation cycle; automatic
        recurrence requires the backend worker to be started.
      </p>
    </div>
  );
}
