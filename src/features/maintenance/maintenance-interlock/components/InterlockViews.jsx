import React from "react";

import { time, Stamp, Empty } from "./viewHelpers.jsx";

export function InterlockAttention({ overdue, filtered }) {
  return (
    <section className="mil-panel">
      <div className="mil-panelhead">
        <h2>Maintenance attention queue</h2>
        <span>{overdue} overdue work orders in the current result set</span>
      </div>
      <p className="mil-help">See Decisions for recorded interlock outcomes.</p>
      {filtered.length ? (
        <div className="mil-tablewrap">
          <table>
            <thead>
              <tr>
                <th>Machine</th>
                <th>Maintenance strategy</th>
                <th>Trigger</th>
                <th>Due</th>
                <th>Work order</th>
                <th>Evidence</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((x) => (
                <tr key={x.maintenance_id}>
                  <td>
                    <strong>{x.machine_name}</strong>
                    <small>{x.machine_code}</small>
                  </td>
                  <td>
                    {x.strategy_name}
                    <small>{x.strategy_code}</small>
                  </td>
                  <td>{x.trigger_type}</td>
                  <td>
                    {time(x.due_date)}
                    {new Date(x.due_date) < Date.now() && (
                      <small className="mil-red">Overdue</small>
                    )}
                  </td>
                  <td>
                    <Stamp value={x.status} />
                  </td>
                  <td>{x.execution_count} execution(s)</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No active maintenance obligations match these filters.</Empty>
      )}
    </section>
  );
}

export function InterlockPolicies({
  access,
  save,
  form,
  setForm,
  data,
  machines,
  busy,
  policyRows,
  toggle,
}) {
  return (
    <section className="mil-panel">
      <div className="mil-panelhead">
        <h2>Interlock policies</h2>
      </div>
      {access?.config && (
        <form className="mil-form" onSubmit={save}>
          <h3>Add policy</h3>
          <div className="mil-formgrid">
            <label>
              Existing rule
              <select
                required
                value={form.rule_id}
                onChange={(e) => setForm({ ...form, rule_id: e.target.value })}
              >
                <option value="">Select active rule</option>
                {(data.rules || [])
                  .filter((r) => r.is_active)
                  .map((r) => (
                    <option key={r.rule_id} value={r.rule_id}>
                      {r.rule_name} · {r.source_module} / {r.event_type}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Scope
              <select
                value={form.interlock_scope}
                onChange={(e) =>
                  setForm({ ...form, interlock_scope: e.target.value })
                }
              >
                {["COMPANY", "MACHINE", "STATION", "UNIT", "OPERATION"].map(
                  (x) => (
                    <option key={x}>{x}</option>
                  ),
                )}
              </select>
            </label>
            <label>
              Machine
              <select
                required={form.interlock_scope === "MACHINE"}
                value={form.machine_id}
                onChange={(e) =>
                  setForm({ ...form, machine_id: e.target.value })
                }
              >
                <option value="">Select machine</option>
                {machines
                  .filter((x) => x.status === "ACTIVE")
                  .map((m) => (
                    <option key={m.machine_id} value={m.machine_id}>
                      {m.machine_name} ({m.machine_code})
                    </option>
                  ))}
              </select>
            </label>
            {form.interlock_scope !== "MACHINE" && (
              <label>
                Scope reference
                <input
                  value={form.scope_ref}
                  onChange={(e) =>
                    setForm({ ...form, scope_ref: e.target.value })
                  }
                  placeholder="Configured scope identifier"
                />
              </label>
            )}
          </div>
          <div className="mil-checks">
            <label>
              <input
                type="checkbox"
                checked={form.blocking_enabled}
                onChange={(e) =>
                  setForm({
                    ...form,
                    blocking_enabled: e.target.checked,
                    bypass_allowed: e.target.checked
                      ? form.bypass_allowed
                      : false,
                  })
                }
              />{" "}
              Blocking enabled
            </label>
            <label>
              <input
                type="checkbox"
                checked={form.bypass_allowed}
                disabled={!form.blocking_enabled}
                onChange={(e) =>
                  setForm({ ...form, bypass_allowed: e.target.checked })
                }
              />{" "}
              Bypass allowed by policy (approval remains separate)
            </label>
            <label>
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) =>
                  setForm({ ...form, is_active: e.target.checked })
                }
              />{" "}
              Active
            </label>
          </div>
          <button className="mil-primary" disabled={busy}>
            Save policy
          </button>
        </form>
      )}
      {policyRows.length ? (
        <div className="mil-tablewrap">
          <table>
            <thead>
              <tr>
                <th>Rule</th>
                <th>Machine / scope</th>
                <th>Active</th>
                <th>Blocking</th>
                <th>Bypass allowed</th>
                <th>Configure</th>
              </tr>
            </thead>
            <tbody>
              {policyRows.map((p) => (
                <tr key={p.interlock_rule_id}>
                  <td>
                    <strong>{p.rule_name}</strong>
                    <small>
                      {p.source_module} · {p.rule_code}
                    </small>
                  </td>
                  <td>
                    {p.machine_name || p.interlock_scope}
                    <small>{p.scope_ref || "—"}</small>
                  </td>
                  <td>
                    <Stamp value={p.is_active ? "ACTIVE" : "INACTIVE"} />
                  </td>
                  <td>{p.blocking_enabled ? "Yes" : "No"}</td>
                  <td>{p.bypass_allowed ? "Yes" : "No"}</td>
                  <td>
                    {access?.config ? (
                      <div className="mil-actions">
                        <button
                          disabled={busy}
                          onClick={() => toggle(p, "is_active")}
                        >
                          {p.is_active ? "Disable" : "Enable"}
                        </button>
                        <button
                          disabled={busy || p.bypass_allowed}
                          onClick={() => toggle(p, "blocking_enabled")}
                        >
                          {p.blocking_enabled
                            ? "Unblock policy"
                            : "Enable block"}
                        </button>
                      </div>
                    ) : (
                      "Read only"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>
          No policies found. Select an existing active rule to configure the
          first one.
        </Empty>
      )}
    </section>
  );
}

export function InterlockDecisions({ access, eventRows, setSelected }) {
  return (
    <section className="mil-panel">
      <div className="mil-panelhead">
        <h2>Interlock decision history</h2>
        <span>Append-only evidence</span>
      </div>
      {!access?.report ? (
        <Empty>Report permission required.</Empty>
      ) : eventRows.length ? (
        <div className="mil-tablewrap">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Machine / scope</th>
                <th>Decision</th>
                <th>Reason</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {eventRows.map((e) => (
                <tr key={e.interlock_event_id}>
                  <td>{time(e.decided_at)}</td>
                  <td>
                    {e.machine_name || e.scope_type || "Scope unavailable"}
                    <small>{e.scope_type}</small>
                  </td>
                  <td>
                    <Stamp value={e.decision} />
                  </td>
                  <td>{e.reason_code || "—"}</td>
                  <td>
                    <button onClick={() => setSelected(e)}>Evidence</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No interlock decisions recorded for this selection.</Empty>
      )}
    </section>
  );
}

export function CommandAudit({ access, commandRows, setSelected, mappings }) {
  return (
    <section className="mil-panel">
      <div className="mil-panelhead">
        <h2>Machine command audit</h2>
        <span>
          Requested / sent / acknowledged / failed · no direct send actions
        </span>
      </div>
      {!access?.report ? (
        <Empty>Report permission required.</Empty>
      ) : (
        <>
          {commandRows.length ? (
            <div className="mil-tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Requested</th>
                    <th>Machine</th>
                    <th>Command</th>
                    <th>Delivery status</th>
                    <th>ACK</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {commandRows.map((c) => (
                    <tr key={c.command_event_id}>
                      <td>{time(c.requested_at)}</td>
                      <td>
                        {c.machine_name || c.scope_type || "Scope unavailable"}
                      </td>
                      <td>
                        <Stamp value={c.command_type} />
                      </td>
                      <td>
                        <Stamp value={c.status} />
                      </td>
                      <td>{time(c.acknowledged_at)}</td>
                      <td>
                        <button onClick={() => setSelected(c)}>Evidence</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>No machine command audit records.</Empty>
          )}
          <details className="mil-mappings">
            <summary>
              View configured command mappings ({mappings.length})
            </summary>
            {mappings.map((m) => (
              <div key={m.command_mapping_id}>
                {m.machine_name} · {m.command_type} · {m.signal_mapping_ref} ·{" "}
                {m.is_active ? "Active" : "Inactive"} · ACK{" "}
                {m.ack_required ? "Required" : "Optional"}
              </div>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
