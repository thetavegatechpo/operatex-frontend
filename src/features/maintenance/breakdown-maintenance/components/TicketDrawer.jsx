import React, { useEffect, useState } from 'react';
import {
  Drawer, Btn, FactGrid, StatusBadge, Stepper, Timeline, Notice, SelectField, TextField, TextAreaField, DateTimeField,
  fmtDateTime, fmtDuration, toIso, toLocalInput, humanize,
} from '../../components';
import { actionFields, actionInitial, workflowSteps, same, CLOSURE_APPROVAL_LOCK } from './constants.js';

const TIME_DEFAULTS = { RESTORE_MACHINE: 'restored_ts', VERIFY_PRODUCTION: 'production_resumed_ts', CLOSE_BREAKDOWN: 'breakdown_end_ts' };

/** One breakdown ticket: key facts, the step-by-step repair workflow and the activity timeline. */
export default function TicketDrawer({ show, ticket, technicians, busy, onClose, onAction }) {
  const b = ticket?.breakdown || ticket || {};
  const activities = ticket?.activities || [];
  const isClosed = String(b.status || '').toUpperCase() === 'CLOSED';
  const [form, setForm] = useState(actionInitial());
  const [step, setStep] = useState(0);
  const [saved, setSaved] = useState(-1);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!show) return;
    setStep(0); setSaved(-1);
    setForm({ ...actionInitial(), action: isClosed ? 'REOPEN_BREAKDOWN' : 'ACKNOWLEDGE', technician_id: b.technician_id || '', responsibility: b.responsibility || '' });
  }, [show, b.breakdown_event_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const fields = actionFields[form.action] || [];
  const scoped = technicians.filter((r) => !b.company_id || same(r.company_id, b.company_id));
  const info = workflowSteps[step];

  const select = (i) => {
    if (i < 0 || i >= workflowSteps.length) return;
    const a = workflowSteps[i].key;
    setStep(i);
    setForm((f) => {
      const next = { ...f, action: a };
      const tsField = TIME_DEFAULTS[a];
      if (tsField && !next[tsField]) next[tsField] = toLocalInput();
      return next;
    });
  };

  const submit = async () => {
    if (!b.breakdown_event_id || busy || submitting) return;
    if (CLOSURE_APPROVAL_LOCK && form.action === 'CLOSE_BREAKDOWN') return;
    const data = { action: form.action, breakdown_event_id: b.breakdown_event_id, expected_version: Number(b.version_no), remark: form.remark };
    fields.forEach((f) => { data[f] = f.endsWith('_ts') ? toIso(form[f]) : form[f]; });
    try {
      setSubmitting(true);
      await onAction(data);
      const i = workflowSteps.findIndex((s) => s.key === data.action);
      if (i >= 0) { setSaved((s) => Math.max(s, i)); if (i < workflowSteps.length - 1) select(i + 1); }
    } catch { /* the page shows the server error; keep the current step */ } finally { setSubmitting(false); }
  };

  const working = busy || submitting;
  const timeline = activities.map((r) => ({
    key: r.repair_event_id, title: humanize(r.activity_type || 'ACTIVITY'),
    meta: `${fmtDateTime(r.activity_ts)} · ${r.technician_name || 'System'}`,
    body: r.action_description || r.root_cause_note || r.remark || `${r.old_status || ''} → ${r.new_status || ''}`,
  }));

  return (
    <Drawer show={show} onClose={onClose} width={680} title={b.machine_name || b.machine_code || 'Breakdown ticket'} subtitle={b.reason_name}>
      {!b.breakdown_event_id ? <p className="mx-muted">Loading ticket…</p> : (
        <>
          <FactGrid cols={3} items={[
            ['Status', <StatusBadge key="s" value={b.status || 'OPEN'} />],
            ['Severity', <StatusBadge key="v" value={b.severity} />],
            ['Version', `v${b.version_no}`],
            ['Started', fmtDateTime(b.breakdown_start_ts)],
            ['Duration', fmtDuration(b.duration_sec)],
            ['Technician', b.technician_name],
            ['Location', b.breakdown_location],
          ]} />

          {isClosed ? (
            <>
              <Notice tone="ok">This breakdown is closed. Reopen it to continue work.</Notice>
              <div className="mx-formstack">
                <TextAreaField label="Reopen reason" required value={form.reason} onChange={(v) => setForm((f) => ({ ...f, action: 'REOPEN_BREAKDOWN', reason: v }))} />
                <TextAreaField label="Remark" value={form.remark} onChange={set('remark')} />
                <Btn variant="solid" disabled={working || !form.reason.trim()} onClick={submit}>{working ? 'Processing…' : 'Reopen breakdown'}</Btn>
              </div>
            </>
          ) : (
            <>
              <div className="mx-subhead"><h3>Repair workflow</h3>
                <Btn variant={form.action === 'ESCALATE' ? 'danger' : 'ghost'} onClick={() => set('action')('ESCALATE')}>Escalate</Btn>
              </div>
              <Stepper steps={workflowSteps} current={form.action === 'ESCALATE' ? -1 : step} doneUntil={saved} onSelect={select} />

              <div className="mx-formstack">
                <div className="mx-subhead" style={{ margin: 0 }}>
                  <h3>{form.action === 'ESCALATE' ? 'Escalate breakdown' : `Step ${step + 1} of ${workflowSteps.length} · ${info.label}`}</h3>
                </div>
                {fields.includes('technician_id') && (
                  <SelectField label="Technician" required placeholder="Select technician" value={form.technician_id}
                    onChange={(id) => { const t = scoped.find((r) => same(r.technician_id, id)); setForm((f) => ({ ...f, technician_id: id, responsibility: t?.responsibility || f.responsibility })); }}
                    options={scoped.map((r) => ({ value: r.technician_id, label: `${r.technician_code ? `${r.technician_code} - ` : ''}${r.technician_name}` }))} />
                )}
                {fields.includes('responsibility') && <TextField label="Responsibility" required value={form.responsibility} onChange={set('responsibility')} />}
                {fields.includes('diagnosis') && <TextAreaField label="Diagnosis" required value={form.diagnosis} onChange={set('diagnosis')} placeholder="What is wrong?" />}
                {fields.includes('action_taken') && <TextAreaField label="Action taken" required value={form.action_taken} onChange={set('action_taken')} placeholder="What was repaired?" />}
                {fields.includes('root_cause') && <TextAreaField label="Root cause" required value={form.root_cause} onChange={set('root_cause')} placeholder="Why did it fail?" />}
                {fields.includes('restored_ts') && <DateTimeField label="Machine restored" required value={form.restored_ts} onChange={set('restored_ts')} />}
                {fields.includes('production_resumed_ts') && <DateTimeField label="Production resumed" required value={form.production_resumed_ts} onChange={set('production_resumed_ts')} />}
                {fields.includes('breakdown_end_ts') && <DateTimeField label="Breakdown ended" required value={form.breakdown_end_ts} onChange={set('breakdown_end_ts')} />}
                <TextAreaField label="Remark" rows={2} value={form.remark} onChange={set('remark')} placeholder="Optional" />
                {CLOSURE_APPROVAL_LOCK && form.action === 'CLOSE_BREAKDOWN' && <Notice tone="warn">Closing is locked until a backend approval workflow is available.</Notice>}
                <div className="mx-inline">
                  {form.action !== 'ESCALATE' && <Btn disabled={step === 0} onClick={() => select(step - 1)}>← Previous</Btn>}
                  <Btn variant="solid" disabled={working || (CLOSURE_APPROVAL_LOCK && form.action === 'CLOSE_BREAKDOWN')} onClick={submit}>
                    {working ? 'Processing…' : form.action === 'ESCALATE' ? 'Escalate now' : `Save ${info.label}`}
                  </Btn>
                  {form.action !== 'ESCALATE' && <Btn disabled={step === workflowSteps.length - 1} onClick={() => select(step + 1)}>Skip →</Btn>}
                </div>
              </div>
            </>
          )}

          <div className="mx-subhead"><h3>Repair activity</h3></div>
          <Timeline items={timeline} empty="No repair activity recorded." />
        </>
      )}
    </Drawer>
  );
}
