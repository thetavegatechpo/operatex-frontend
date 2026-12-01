import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, FormSection, SelectField, NumberField, TextField, TextAreaField, SwitchField, Notice } from '../../components';

const EMPTY = { tool_id: '', frequency_days: '30', frequency_cycles: '', tolerance_min: '', tolerance_max: '', unit: 'Nm', certificate_required: true, due_soon_days: '7', remarks: '' };

/** Define a tool's calibration frequency and acceptance limits (creates the first schedule). */
export default function ConfigDrawer({ show, tools, cyclesLocked, busy, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY);
  useEffect(() => { if (show) setForm(EMPTY); }, [show]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const num = (v) => (v === '' ? null : Number(v));
  const submit = () => onSave({
    ...form,
    frequency_days: num(form.frequency_days), frequency_cycles: num(form.frequency_cycles),
    tolerance_min: Number(form.tolerance_min), tolerance_max: Number(form.tolerance_max), due_soon_days: Number(form.due_soon_days),
  });
  return (
    <FormDrawer show={show} width={600} title="Configure calibration" subtitle="Pick a calibration-required tool and set its acceptance limits" busy={busy} onClose={onClose} onSubmit={submit} submitLabel="Save configuration & schedule">
      <FormSection title="Tool">
        <SelectField label="Tool" required placeholder="Select calibration-required tool" value={form.tool_id} onChange={set('tool_id')}
          options={tools.map((t) => ({ value: t.tool_id, label: `${t.tool_code} · ${t.tool_name}${t.serial_number ? ` (${t.serial_number})` : ''}` }))} />
      </FormSection>
      <FormSection title="How often">
        <FormGrid>
          <NumberField label="Every (days)" min="1" step="1" value={form.frequency_days} onChange={set('frequency_days')} hint="Leave empty for cycles only" />
          <NumberField label="Every (cycles)" min="1" step="1" disabled={cyclesLocked} value={form.frequency_cycles} onChange={set('frequency_cycles')} hint={cyclesLocked ? 'Locked until verified usage integration is enabled' : 'Optional'} />
          <NumberField label="Due soon (days before)" required min="0" max="365" step="1" value={form.due_soon_days} onChange={set('due_soon_days')} />
        </FormGrid>
      </FormSection>
      <FormSection title="Acceptance limits">
        <FormGrid cols={3}>
          <NumberField label="Minimum reading" required value={form.tolerance_min} onChange={set('tolerance_min')} placeholder="9.5" />
          <NumberField label="Maximum reading" required value={form.tolerance_max} onChange={set('tolerance_max')} placeholder="10.5" />
          <TextField label="Unit" required maxLength={30} value={form.unit} onChange={set('unit')} />
        </FormGrid>
        <SwitchField label="Require a calibration certificate" checked={form.certificate_required} onChange={set('certificate_required')} />
        <TextAreaField label="Procedure / reference" rows={2} value={form.remarks} onChange={set('remarks')} />
      </FormSection>
      <Notice tone="info">Creating a schedule does not mean the tool passed. It stays “Not calibrated” until a successful measurement is saved.</Notice>
    </FormDrawer>
  );
}
