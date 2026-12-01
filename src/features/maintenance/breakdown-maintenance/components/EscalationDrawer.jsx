import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, FormSection, SelectField, TextField, NumberField, ChipGroup, Notice } from '../../components';
import ScopeFields from './ScopeFields.jsx';
import { escalationInitial, SEVERITIES } from './constants.js';

const CHANNELS = ['IN_APP', 'EMAIL', 'SMS', 'WHATSAPP'];
const BASIS = ['BREAKDOWN_START', 'ACKNOWLEDGED', 'REPAIR_STARTED'];

/** Escalation rule: when, how often and to whom an open breakdown escalates. */
export default function EscalationDrawer({ show, lookups, reasons, technicians, busy, onClose, onSave }) {
  const [form, setForm] = useState(escalationInitial());
  useEffect(() => { if (show) setForm(escalationInitial()); }, [show]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <FormDrawer
      show={show} width={680} title="Add escalation rule" subtitle="Leave a scope field blank for a broader rule — the most specific match wins." busy={busy} onClose={onClose} submitLabel="Save rule"
      onSubmit={() => onSave({ ...form, escalation_level: Number(form.escalation_level), threshold_min: Number(form.threshold_min), repeat_interval_min: Number(form.repeat_interval_min), rule_config: { basis: form.threshold_basis } })}
    >
      <FormSection title="Applies to">
        <FormGrid><ScopeFields form={form} setForm={setForm} lookups={lookups} optional companyRequired />
          <SelectField label="Reason" placeholder="All reasons" value={form.breakdown_reason_id} onChange={set('breakdown_reason_id')} options={reasons.map((r) => ({ value: r.breakdown_reason_id, label: r.reason_name }))} />
          <SelectField label="Severity" required options={SEVERITIES} value={form.severity} onChange={set('severity')} />
        </FormGrid>
      </FormSection>
      <FormSection title="Timing">
        <FormGrid cols={3}>
          <NumberField label="Level" required min="1" step="1" value={form.escalation_level} onChange={set('escalation_level')} />
          <NumberField label="After (min)" required min="1" step="1" value={form.threshold_min} onChange={set('threshold_min')} />
          <NumberField label="Repeat every (min)" min="1" step="1" value={form.repeat_interval_min} onChange={set('repeat_interval_min')} />
          <SelectField label="Counted from" span={3} value={form.threshold_basis} onChange={set('threshold_basis')} options={BASIS} />
        </FormGrid>
      </FormSection>
      <FormSection title="Who is notified">
        <FormGrid>
          <SelectField label="Escalate to" placeholder="No fixed technician" value={form.technician_id} onChange={set('technician_id')} options={technicians.map((r) => ({ value: r.technician_id, label: r.technician_name }))} />
          <TextField label="Responsibility" required value={form.responsibility} onChange={set('responsibility')} />
          <ChipGroup label="Channels" span={2} options={CHANNELS} value={form.notification_channels} onChange={set('notification_channels')} />
        </FormGrid>
      </FormSection>
      <Notice tone="info">Escalation runs on the server schedule or when you press “Run escalation”.</Notice>
    </FormDrawer>
  );
}
