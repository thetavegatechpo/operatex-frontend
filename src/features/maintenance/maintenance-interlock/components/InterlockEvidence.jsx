import React from "react";
import { Offcanvas } from "react-bootstrap";
import { Status } from "../../components/MaintenanceUI.jsx";
import { time } from "./viewHelpers.jsx";

export function InterlockEvidence({ setSelected, selected }) {
  const knownFields = [
    ["Machine", selected.machine_name || selected.machine_code],
    ["Scope", selected.scope_type || selected.interlock_scope],
    ["Policy", selected.rule_name || selected.rule_code],
    ["Reason", selected.reason_code || selected.decision_reason],
    [
      "Recorded",
      time(selected.decided_at || selected.requested_at || selected.created_at),
    ],
    [
      "Acknowledged",
      selected.acknowledged_at || selected.ack_at
        ? time(selected.acknowledged_at || selected.ack_at)
        : null,
    ],
    [
      "Command",
      selected.command_key || selected.command_code || selected.action_type,
    ],
    ["Failure", selected.error_message || selected.failure_reason],
  ];
  return (
    <Offcanvas
      show
      placement="end"
      className="mnt-dialog kit-page mnt-order-drawer"
      aria-labelledby="interlock-evidence-title"
      onHide={() => setSelected(null)}
    >
      <Offcanvas.Header closeButton>
        <Offcanvas.Title id="interlock-evidence-title">
          Recorded evidence
        </Offcanvas.Title>
      </Offcanvas.Header>
      <Offcanvas.Body>
        <Status
          value={
            selected.decision || selected.status || selected.command_status
          }
        />
        <dl className="mnt-order-facts mt-3">
          {knownFields
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{String(value)}</dd>
              </div>
            ))}
        </dl>
        <details className="mnt-panel mt-3">
          <summary>Technical record</summary>
          <pre className="mt-2">{JSON.stringify(selected, null, 2)}</pre>
        </details>
      </Offcanvas.Body>
    </Offcanvas>
  );
}
