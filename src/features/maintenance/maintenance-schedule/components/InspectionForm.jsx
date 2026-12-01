import React, { useState } from "react";
import { Btn } from "../../../../shared/ui/Kit.jsx";
import { Message, Panel } from "../../components/MaintenanceUI.jsx";
import { checklistPayload, isOutOfSpec, valueKind } from "./workOrderModel.js";

function Checkpoint({ step, answer, onChange, busy }) {
  const kind = valueKind(step);
  const abnormal = isOutOfSpec(step, answer.value);
  const min = step.lower_limit;
  const max = step.upper_limit;
  const hasLimits = kind === "number" && (min != null || max != null);
  return (
    <fieldset className="mnt-panel mnt-stack" disabled={busy}>
      <legend>
        {step.step_no}. {step.check_point}{" "}
        {step.is_mandatory && <small>(required)</small>}
      </legend>
      {step.specification && (
        <span className="mnt-muted">{step.specification}</span>
      )}
      {hasLimits && (
        <small>
          Limits {min ?? "—"} to {max ?? "—"} {step.unit}
        </small>
      )}
      {kind === "boolean" && step.expected_boolean != null && (
        <small>Expected {step.expected_boolean ? "Yes" : "No"}</small>
      )}
      <div className="mnt-fields">
        {kind === "boolean" ? (
          <div className="mnt-field" role="group" aria-label="Observed value">
            <span>Observed value</span>
            <div className="mnt-row">
              {[
                ["true", "Yes"],
                ["false", "No"],
              ].map(([value, label]) => (
                <label className="mnt-row" key={value}>
                  <input
                    type="radio"
                    name={`value-${step.activity_template_step_id}`}
                    checked={answer.value === value}
                    onChange={() => onChange({ value })}
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        ) : (
          <label className="mnt-field">
            Reading {step.unit && `(${step.unit})`}
            <input
              type={kind}
              step={kind === "number" ? "any" : undefined}
              maxLength={2000}
              value={answer.value || ""}
              onChange={(e) => onChange({ value: e.target.value })}
            />
          </label>
        )}
        <label className="mnt-field">
          Result
          <select
            value={abnormal ? "NOK" : answer.result || ""}
            disabled={abnormal}
            onChange={(e) => onChange({ result: e.target.value })}
          >
            <option value="">Select result</option>
            <option>OK</option>
            <option>NOK</option>
          </select>
        </label>
      </div>
      {abnormal && (
        <small className="mnt-late">
          Reading outside specification. This checkpoint will be recorded as
          NOK.
        </small>
      )}
      <label className="mnt-field">
        {abnormal || answer.result === "NOK" ? "Finding (required)" : "Finding"}
        <input
          value={answer.remark || ""}
          maxLength={2000}
          onChange={(e) => onChange({ remark: e.target.value })}
        />
      </label>
    </fieldset>
  );
}

export default function InspectionForm({ steps, busy, assisted, onSubmit }) {
  const [answers, setAnswers] = useState({});
  const [remarks, setRemarks] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [declared, setDeclared] = useState(false);
  const [error, setError] = useState("");
  const required = steps.filter((step) => step.is_mandatory);
  const completed = required.filter((step) => {
    const answer = answers[step.activity_template_step_id];
    return (
      answer?.value?.trim() &&
      (answer.result || isOutOfSpec(step, answer.value))
    );
  }).length;
  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      const payload = {
        ...checklistPayload(steps, answers),
        remarks: remarks.trim(),
      };
      if (!payload.remarks) throw new Error("Enter the work performed.");
      if (assisted) {
        const started = Date.parse(`${start}:00+05:30`);
        const finished = Date.parse(`${end}:00+05:30`);
        if (
          !Number.isFinite(started) ||
          !Number.isFinite(finished) ||
          started >= finished ||
          finished > Date.now()
        ) {
          throw new Error(
            "Enter plant start and finish times in order, up to the current time.",
          );
        }
        Object.assign(payload, {
          start_ts: new Date(started).toISOString(),
          end_ts: new Date(finished).toISOString(),
          declaration: declared,
        });
      }
      await onSubmit(payload);
    } catch (failure) {
      setError(failure.message);
    }
  }

  return (
    <Panel title={assisted ? "Record finished work" : "Fill checksheet"}>
      <form className="mnt-stack" onSubmit={submit}>
        {required.length > 0 && (
          <label className="mnt-checkpoint-progress">
            Required checkpoints · {completed} of {required.length}
            <progress max={required.length} value={completed} />
          </label>
        )}
        {assisted && (
          <div className="mnt-fields">
            <label className="mnt-field">
              Started (IST)
              <input
                type="datetime-local"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                required
                disabled={busy}
              />
            </label>
            <label className="mnt-field">
              Finished (IST)
              <input
                type="datetime-local"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                required
                disabled={busy}
              />
            </label>
          </div>
        )}
        {steps.map((step) => {
          const id = step.activity_template_step_id;
          return (
            <Checkpoint
              key={id}
              step={step}
              answer={answers[id] || {}}
              busy={busy}
              onChange={(patch) =>
                setAnswers((old) => ({
                  ...old,
                  [id]: { ...old[id], ...patch },
                }))
              }
            />
          );
        })}
        <label className="mnt-field">
          Work performed
          <textarea
            rows={3}
            required
            disabled={busy}
            value={remarks}
            maxLength={4000}
            onChange={(e) => setRemarks(e.target.value)}
          />
        </label>
        {assisted && (
          <label className="mnt-row">
            <input
              type="checkbox"
              required
              disabled={busy}
              checked={declared}
              onChange={(e) => setDeclared(e.target.checked)}
            />
            I confirm that the assigned technician performed this work.
          </label>
        )}
        <Message error>{error}</Message>
        <div>
          <Btn variant="solid" type="submit" disabled={busy}>
            Save inspection
          </Btn>
        </div>
      </form>
    </Panel>
  );
}
