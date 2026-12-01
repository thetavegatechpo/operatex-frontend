import React, { useEffect, useState } from 'react';
import {
  FormDrawer, FormGrid, SelectField, NumberField, TextField, TextAreaField, DateTimeField, FactGrid, StatusBadge, fmtNum, fmtDateTime, toLocalInput,
} from '../../components';

const blank = (id = '') => ({ tool_calibration_schedule_id: id, measured_value: '', calibrated_at: toLocalInput(), certificate_no: '', certificate_url: '', remarks: '' });

/** Record a measured calibration reading. PASS / FAIL is computed from the limits, never chosen. */
export default function CalibrateDrawer({ show, scheduleId, schedules, busy, onClose, onSave }) {
  const [form, setForm] = useState(blank());
  useEffect(() => { if (show) setForm(blank(scheduleId)); }, [show, scheduleId]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const picked = schedules.find((s) => s.tool_calibration_schedule_id === form.tool_calibration_schedule_id);
  const reading = form.measured_value === '' ? null : Number(form.measured_value);
  const result = picked && reading !== null && Number.isFinite(reading)
    ? (reading >= Number(picked.tolerance_min) && reading <= Number(picked.tolerance_max) ? 'PASS' : 'FAIL') : null;
  const certNeeded = !!picked?.certificate_required;

  return (
    <FormDrawer
      show={show} width={600} title="Record calibration" subtitle="Enter the actual instrument reading" busy={busy} submitDisabled={!picked} onClose={onClose}
      submitLabel="Save calibration result"
      onSubmit={() => onSave({ ...form, measured_value: Number(form.measured_value), calibrated_at: new Date(form.calibrated_at).toISOString() })}
    >
      <SelectField label="Tool / schedule" required placeholder="Select scheduled tool" value={form.tool_calibration_schedule_id} onChange={set('tool_calibration_schedule_id')}
        options={schedules.map((s) => ({ value: s.tool_calibration_schedule_id, label: `${s.tool_code} · ${s.tool_name} · ${String(s.condition || '').replace(/_/g, ' ')}` }))} />
      {picked && (
        <FactGrid cols={3} items={[
          ['Accepted range', `${fmtNum(picked.tolerance_min)} – ${fmtNum(picked.tolerance_max)} ${picked.unit}`],
          ['Current state', <StatusBadge key="c" value={picked.condition} />],
          ['Next due', fmtDateTime(picked.next_due_at)],
        ]} />
      )}
      <FormGrid>
        <NumberField label="Measured value" required value={form.measured_value} onChange={set('measured_value')} placeholder="Instrument reading" />
        <DateTimeField label="Calibrated on" required value={form.calibrated_at} onChange={set('calibrated_at')} />
        <TextField label="Certificate number" required={certNeeded} value={form.certificate_no} onChange={set('certificate_no')} placeholder="CAL-2026-001" />
        <TextField label="Certificate link" required={certNeeded} value={form.certificate_url} onChange={set('certificate_url')} placeholder="https://…" hint="A stored reference; files are not uploaded here." />
        <TextAreaField label="Remarks" span={2} rows={2} value={form.remarks} onChange={set('remarks')} />
      </FormGrid>
      <div className={`mx-preview ${result ? `mx-preview--${result === 'PASS' ? 'ok' : 'bad'}` : ''}`} aria-live="polite">
        <span>Expected result</span>
        {result ? <StatusBadge value={result} /> : <b>Enter a reading</b>}
        <strong>{reading === null ? '—' : `${fmtNum(reading)} ${picked?.unit || ''}`}</strong>
        <p>{result === 'PASS' ? 'Within limits. Saving PASS moves the next due date forward.'
          : result === 'FAIL' ? 'Outside limits. FAIL is recorded and the due date does not move.'
          : 'Select a schedule and enter a reading to preview PASS or FAIL.'}</p>
      </div>
    </FormDrawer>
  );
}
