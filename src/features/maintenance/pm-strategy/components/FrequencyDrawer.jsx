import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, SelectField, TextField, NumberField, DateTimeField, Notice, toLocalInput } from '../../components';

const UNITS = { TIME: ['DAY', 'WEEK', 'MONTH'], RUNTIME: ['HOUR'], COUNT: ['CYCLE'] };
const blank = () => ({ frequency_code: '', trigger_type: 'TIME', frequency_value: '30', frequency_unit: 'DAY', recurrence_basis: 'FIXED_ANCHOR', anchor_ts: toLocalInput(), effective_from: toLocalInput() });
const fromRow = (r) => ({
  frequency_code: r.frequency_code, trigger_type: r.trigger_type, frequency_value: String(r.frequency_value), frequency_unit: r.frequency_unit,
  recurrence_basis: r.recurrence_basis, anchor_ts: toLocalInput(r.anchor_ts), effective_from: toLocalInput(), month_day_policy: r.month_day_policy,
});

/** New frequency rule draft, or a revision of an existing one. */
export default function FrequencyDrawer({ show, revisionOf, busy, onClose, onSave }) {
  const [form, setForm] = useState(blank());
  const [problem, setProblem] = useState('');
  useEffect(() => { if (show) { setForm(revisionOf ? fromRow(revisionOf) : blank()); setProblem(''); } }, [show, revisionOf]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const changeTrigger = (v) => setForm((f) => ({ ...f, trigger_type: v, frequency_unit: UNITS[v][0], frequency_value: '1' }));
  const submit = () => {
    if (!(Number(form.frequency_value) > 0)) { setProblem('Frequency must be greater than zero.'); return; }
    setProblem('');
    onSave({
      ...form,
      frequency_value: Number(form.frequency_value),
      anchor_ts: new Date(form.anchor_ts).toISOString(),
      effective_from: new Date(form.effective_from).toISOString(),
      month_day_policy: form.frequency_unit === 'MONTH' ? 'CLAMP_TO_MONTH_END' : null,
      is_active: false,
    });
  };
  return (
    <FormDrawer show={show} title={revisionOf ? 'Revise frequency rule' : 'New frequency rule'} subtitle="Saved as a draft — activate it when ready" busy={busy} onClose={onClose} onSubmit={submit}>
      <FormGrid>
        <TextField label="Frequency code" span={2} required maxLength={60} value={form.frequency_code} onChange={set('frequency_code')} />
        <SelectField label="Trigger" required value={form.trigger_type} onChange={changeTrigger} options={Object.keys(UNITS)} />
        <SelectField label="Recurrence" required value={form.recurrence_basis} onChange={set('recurrence_basis')} options={[{ value: 'FIXED_ANCHOR', label: 'Fixed anchor' }, { value: 'LAST_SUCCESS', label: 'After last successful maintenance' }]} />
        <NumberField label="Every" required min="0.001" step="0.001" value={form.frequency_value} onChange={set('frequency_value')} />
        <SelectField label="Unit" required value={form.frequency_unit} onChange={set('frequency_unit')} options={UNITS[form.trigger_type]} />
        <DateTimeField label="Anchor date / time" required value={form.anchor_ts} onChange={set('anchor_ts')} />
        <DateTimeField label="Effective from" required value={form.effective_from} onChange={set('effective_from')} />
      </FormGrid>
      {problem && <Notice tone="bad">{problem}</Notice>}
      <Notice tone="info">Runtime and count rules need trusted gateway evidence to calculate due dates.</Notice>
    </FormDrawer>
  );
}
