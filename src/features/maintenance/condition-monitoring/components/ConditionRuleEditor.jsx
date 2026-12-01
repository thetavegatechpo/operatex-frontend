import { initialRule } from "./viewHelpers.jsx";
import React from "react";

import { label } from "./viewHelpers.jsx";

export function ConditionRuleEditor({
  editing,
  setEditing,
  setForm,
  submit,
  form,
  machineOptions,
  telemetry,
  busy,
}) {
  return (
    <section className="cm-panel">
      <div className="cm-section-head">
        <div>
          <h2>{editing ? "Edit rule" : "Configure a new monitoring rule"}</h2>
          <p>
            Select an existing machine and a parameter from received sensor
            data. Thresholds must be engineering-approved.
          </p>
        </div>
        <button
          onClick={() => {
            setEditing("");
            setForm(initialRule);
          }}
        >
          Clear
        </button>
      </div>
      <form className="cm-form" onSubmit={submit}>
        <label>
          Machine
          <select
            required
            disabled={!!editing}
            value={form.machine_id}
            onChange={(e) => setForm({ ...form, machine_id: e.target.value })}
          >
            <option value="">Select machine</option>
            {machineOptions.map((m) => (
              <option key={m.machine_id} value={m.machine_id}>
                {m.machine_name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Parameter
          <select
            required
            disabled={!!editing}
            value={form.parameter_code}
            onChange={(e) => {
              const t = telemetry.find(
                (x) =>
                  x.machine_id === form.machine_id &&
                  x.parameter_code === e.target.value,
              );
              setForm({
                ...form,
                parameter_code: e.target.value,
                unit: t?.unit || form.unit,
              });
            }}
          >
            <option value="">Select received parameter</option>
            {[
              ...new Set(
                telemetry
                  .filter((x) => x.machine_id === form.machine_id)
                  .map((x) => x.parameter_code),
              ),
            ].map((p) => (
              <option key={p} value={p}>
                {label(p)}
              </option>
            ))}
            {form.parameter_code &&
              !telemetry.some(
                (x) =>
                  x.machine_id === form.machine_id &&
                  x.parameter_code === form.parameter_code,
              ) && (
                <option value={form.parameter_code}>
                  {label(form.parameter_code)}
                </option>
              )}
          </select>
        </label>
        <label>
          Rule code
          <input
            required
            disabled={!!editing}
            placeholder="e.g. CNC_SPINDLE_LOAD"
            value={form.rule_code}
            onChange={(e) => setForm({ ...form, rule_code: e.target.value })}
          />
        </label>
        <label>
          Unit
          <input
            required
            disabled={!!editing}
            value={form.unit}
            onChange={(e) => setForm({ ...form, unit: e.target.value })}
          />
        </label>
        <label>
          Threshold direction
          <select
            disabled={!!editing}
            value={form.direction}
            onChange={(e) => setForm({ ...form, direction: e.target.value })}
          >
            <option value="HIGH">High value is abnormal</option>
            <option value="LOW">Low value is abnormal</option>
          </select>
        </label>
        <label>
          Warning threshold
          <input
            type="number"
            required
            step="any"
            value={form.warning_value}
            onChange={(e) =>
              setForm({ ...form, warning_value: e.target.value })
            }
          />
        </label>
        <label>
          Alarm threshold
          <input
            type="number"
            required
            step="any"
            value={form.critical_value}
            onChange={(e) =>
              setForm({ ...form, critical_value: e.target.value })
            }
          />
        </label>
        <label>
          Data stale after (seconds)
          <input
            type="number"
            min="1"
            required
            value={form.max_age_seconds}
            onChange={(e) =>
              setForm({ ...form, max_age_seconds: e.target.value })
            }
          />
        </label>
        <label>
          Health weight (configured)
          <input
            type="number"
            min="0.001"
            max="1000"
            step="any"
            required
            value={form.health_weight}
            onChange={(e) =>
              setForm({ ...form, health_weight: e.target.value })
            }
          />
        </label>
        {["NORMAL", "WARNING", "ALARM"].map((k) => (
          <label key={k}>
            {k} health penalty (%)
            <input
              type="number"
              min="0"
              max="100"
              step="any"
              value={form.health_penalties?.[k] ?? ""}
              placeholder="Optional — set all three"
              onChange={(e) =>
                setForm({
                  ...form,
                  health_penalties: {
                    ...form.health_penalties,
                    [k]: e.target.value,
                  },
                })
              }
            />
          </label>
        ))}
        <label className="cm-check">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
          />{" "}
          Rule active
        </label>
        <div className="cm-form-footer">
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : editing ? "Save Changes" : "Create Rule"}
          </button>
        </div>
      </form>
    </section>
  );
}
