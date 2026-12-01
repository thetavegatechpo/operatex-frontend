import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Btn, Grid } from "../../../../shared/ui/Kit.jsx";
import {
  Message,
  Metrics,
  Panel,
  Status,
  errorText,
} from "../../components/MaintenanceUI.jsx";
import { maintenanceScheduleApi as api } from "../api/maintenanceSchedule.service.js";
import { plantDateTime } from "./workOrderModel.js";

function localInput(value) {
  return value
    ? new Date(Date.parse(value) + 330 * 60000).toISOString().slice(0, 16)
    : "";
}

function RuleEditor({ existing, strategies, busy, onSave, onClose }) {
  const [form, setForm] = useState({
    strategy_id: existing?.strategy_id || "",
    rule_code: existing?.rule_code || "",
    due_grace_minutes: existing?.due_grace_minutes ?? 0,
    effective_from: localInput(
      existing?.effective_from || new Date().toISOString(),
    ),
    effective_to: localInput(existing?.effective_to),
  });
  const update = (key) => (event) =>
    setForm((old) => ({ ...old, [key]: event.target.value }));
  return (
    <Panel title={existing ? "Revise schedule rule" : "New schedule rule"}>
      <form
        className="mnt-stack"
        onSubmit={(event) => {
          event.preventDefault();
          onSave({
            ...form,
            rule_code: form.rule_code.trim(),
            due_grace_minutes: Number(form.due_grace_minutes),
            effective_from: `${form.effective_from}:00+05:30`,
            effective_to: form.effective_to
              ? `${form.effective_to}:00+05:30`
              : null,
            backlog_policy: "EACH_OCCURRENCE",
          });
        }}
      >
        <div className="mnt-fields">
          <label className="mnt-field">
            PM strategy
            <select
              required
              disabled={Boolean(existing)}
              value={form.strategy_id}
              onChange={update("strategy_id")}
            >
              <option value="">Select strategy</option>
              {existing &&
                !strategies.some(
                  (s) => s.strategy_id === existing.strategy_id,
                ) && (
                  <option value={existing.strategy_id}>
                    {existing.strategy_name}
                  </option>
                )}
              {strategies.map((s) => (
                <option key={s.strategy_id} value={s.strategy_id}>
                  {s.machine_name} · {s.strategy_name}
                </option>
              ))}
            </select>
          </label>
          <label className="mnt-field">
            Rule code
            <input
              maxLength={80}
              required
              disabled={Boolean(existing)}
              value={form.rule_code}
              onChange={update("rule_code")}
            />
          </label>
          <label className="mnt-field">
            Grace (minutes)
            <input
              type="number"
              min="0"
              max="525600"
              required
              value={form.due_grace_minutes}
              onChange={update("due_grace_minutes")}
            />
          </label>
          <label className="mnt-field">
            Effective from (IST)
            <input
              type="datetime-local"
              required
              value={form.effective_from}
              onChange={update("effective_from")}
            />
          </label>
          <label className="mnt-field">
            Effective until (optional, IST)
            <input
              type="datetime-local"
              value={form.effective_to}
              onChange={update("effective_to")}
            />
          </label>
        </div>
        <div className="mnt-row">
          <Btn variant="solid" type="submit" disabled={busy}>
            Save draft
          </Btn>
          <Btn disabled={busy} onClick={onClose}>
            Close
          </Btn>
        </div>
      </form>
    </Panel>
  );
}

export default function ScheduleRules({ lookups, permissions, onChanged }) {
  const rules = useQuery({
    queryKey: ["maintenance-schedule", "rules"],
    queryFn: api.rules,
  });
  const coverage = useQuery({
    queryKey: ["maintenance-schedule", "coverage"],
    queryFn: api.coverage,
    refetchInterval: 60000,
  });
  const [editor, setEditor] = useState(null);
  const [historic, setHistoric] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const rows = (rules.data || []).filter((row) =>
    historic ? !row.is_active : row.is_active,
  );
  async function save(action, success, close = false) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await action();
      if (close) {
        setEditor(null);
        setHistoric(true);
      }
      setMessage(typeof success === "function" ? success(result) : success);
      await Promise.all([rules.refetch(), coverage.refetch(), onChanged()]);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  }
  const loadFailure = [rules, coverage, lookups].find(
    (query) => query.isError,
  )?.error;
  return (
    <>
      <Message error>
        {error || (loadFailure && errorText(loadFailure))}
      </Message>
      <Message>{message}</Message>
      <Panel
        title="Due-event coverage"
        actions={
          permissions.config && (
            <Btn
              disabled={busy}
              onClick={() =>
                save(
                  () => api.generate({ limit: 200 }),
                  (result) =>
                    `${result.created} work orders created.${result.more_possible ? " More eligible events may remain." : ""}`,
                )
              }
            >
              Generate due work
            </Btn>
          )
        }
      >
        <Metrics
          items={[
            {
              label: "Already scheduled",
              value: coverage.data?.already_scheduled,
              tone: "ok",
            },
            {
              label: "Ready to generate",
              value: coverage.data?.eligible_now,
              tone: "info",
            },
            {
              label: "No matching rule",
              value: coverage.data?.without_matching_rule,
              tone: "warn",
            },
          ]}
        />
      </Panel>
      <Panel
        title={historic ? "Drafts and past rules" : "Active schedule rules"}
        actions={
          <div className="mnt-row">
            <Btn onClick={() => setHistoric(!historic)}>
              {historic ? "Show active rules" : "Drafts and past rules"}
            </Btn>
            {permissions.config && (
              <Btn
                variant="solid"
                disabled={!lookups.isSuccess || busy}
                onClick={() => setEditor({})}
              >
                New rule
              </Btn>
            )}
          </div>
        }
      >
        <Grid
          rows={rows}
          rowKey="schedule_rule_id"
          loading={rules.isPending}
          empty="No rules in this view."
          columns={[
            {
              key: "rule_code",
              label: "Rule",
              render: (row) => `${row.rule_code} · v${row.version_no}`,
            },
            { key: "strategy_name", label: "Strategy" },
            {
              key: "due_grace_minutes",
              label: "Grace",
              render: (row) => `${row.due_grace_minutes} min`,
            },
            {
              key: "effective_from",
              label: "Effective from (IST)",
              render: (row) => plantDateTime(row.effective_from),
            },
            {
              key: "is_active",
              label: "Status",
              render: (row) => (
                <Status value={row.is_active ? "ACTIVE" : "INACTIVE"} />
              ),
            },
          ]}
          actions={
            permissions.config
              ? (row) => (
                  <>
                    <Btn
                      disabled={busy || !lookups.isSuccess}
                      onClick={() => setEditor({ existing: row })}
                    >
                      Revise
                    </Btn>
                    <Btn
                      disabled={busy}
                      onClick={() =>
                        save(
                          () =>
                            api.toggleRule(
                              row.schedule_rule_id,
                              !row.is_active,
                            ),
                          "Rule status updated.",
                        )
                      }
                    >
                      {row.is_active ? "Suspend" : "Activate"}
                    </Btn>
                  </>
                )
              : undefined
          }
        />
      </Panel>
      {editor && (
        <RuleEditor
          key={editor.existing?.schedule_rule_id || "new"}
          existing={editor.existing}
          strategies={lookups.data?.strategies || []}
          busy={busy}
          onClose={() => setEditor(null)}
          onSave={(payload) =>
            save(
              () =>
                editor.existing
                  ? api.reviseRule(editor.existing.schedule_rule_id, payload)
                  : api.createRule(payload),
              "Draft saved. Activate it when ready.",
              true,
            )
          }
        />
      )}
    </>
  );
}
