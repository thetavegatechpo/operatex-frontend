import React, { useEffect, useState } from 'react';
import {
  Drawer, Btn, Confirm, FactGrid, StatusBadge, Timeline, Notice, TextAreaField, TextField, FormGrid, fmtDateTime,
} from '../../components';
import { statusLabel } from './constants.js';

/** One request: details, activity, and the approve / reject / execute actions that apply. */
export default function RequestDetailDrawer({ request, events, toolLabel, machineLabel, canDecide, busy, onClose, onAction }) {
  const [remarks, setRemarks] = useState('');
  const [oldSerial, setOldSerial] = useState('');
  const [newSerial, setNewSerial] = useState('');
  const [confirming, setConfirming] = useState(false);
  useEffect(() => { setRemarks(''); setOldSerial(''); setNewSerial(''); setConfirming(false); }, [request?.request_id]);
  if (!request) return <Drawer show={false} onClose={onClose} title="" />;

  const requested = request.status === 'REQUESTED';
  const approved = request.status === 'APPROVED';
  const note = remarks.trim();
  const execute = () => { setConfirming(false); onAction('execute', request, { old_tool_serial: oldSerial.trim() || null, new_tool_serial: newSerial.trim() || null, remarks: note || null }); };

  return (
    <Drawer show onClose={onClose} width={560} title={toolLabel} subtitle={`${machineLabel} · Slot ${request.tool_number}`}>
      <FactGrid cols={2} items={[
        ['Status', <StatusBadge key="s" value={request.status} label={statusLabel(request.status)} />],
        ['Requested', fmtDateTime(request.requested_at)],
        ['Reason', request.replacement_reason],
        ['Remarks', request.request_remarks],
      ]} />

      <div className="mx-subhead"><h3>Activity</h3></div>
      <Timeline items={events.map((e, i) => ({ key: e.tool_replacement_event_id || i, title: String(e.event_type || e.payload?.event_type || 'Event').replace(/_/g, ' '), meta: fmtDateTime(e.event_ts), body: e.payload?.remarks }))} empty="No visible activity." />

      {(requested || approved) && (
        <>
          <div className="mx-subhead"><h3>{requested ? 'Decision' : 'Confirm replacement'}</h3></div>
          <div className="mx-formstack">
            <TextAreaField label={requested ? 'Approval / rejection remarks' : 'Execution remarks'} rows={2} value={remarks} onChange={setRemarks} />
            {approved && (
              <FormGrid>
                <TextField label="Old tool serial (optional)" value={oldSerial} onChange={setOldSerial} />
                <TextField label="New tool serial (optional)" value={newSerial} onChange={setNewSerial} />
              </FormGrid>
            )}
            {requested && !canDecide && <Notice tone="info">Only the assigned approver can decide this request (see the Approvals tab).</Notice>}
            {approved && <Notice tone="warn">CNC-counter execution stays blocked until a trusted gateway baseline exists. This screen cannot bypass it.</Notice>}
            <div className="mx-inline">
              {requested ? (
                <>
                  <Btn variant="solid" disabled={busy || !canDecide} onClick={() => onAction('approve', request, { remarks: note || null })}>Approve</Btn>
                  <Btn variant="danger" disabled={busy || !canDecide || !note} onClick={() => onAction('reject', request, { remarks: note })}>Reject</Btn>
                </>
              ) : <Btn variant="solid" disabled={busy} onClick={() => setConfirming(true)}>Confirm physical replacement</Btn>}
            </div>
          </div>
        </>
      )}

      <Confirm show={confirming} title="Replacement complete?" text="Confirm the tool was physically replaced. This permanently closes the old tool-life lifecycle." confirmText="Yes, completed" onCancel={() => setConfirming(false)} onConfirm={execute} />
    </Drawer>
  );
}
