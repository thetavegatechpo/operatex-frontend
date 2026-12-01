import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, FormSection, SelectField, TextField, NumberField, TextAreaField, DateTimeField, Notice, toLocalInput } from '../../components';

const TRIGGERS = ['TIME', 'RUNTIME', 'COUNT', 'CONDITION'];
const blank = () => ({
  strategy_code: '', strategy_name: '', machine_id: '', activity_template_id: '', frequency_id: '', trigger_type: 'TIME',
  counter_parameter_code: '', initial_counter_value: '', counter_baseline_evidence: '', condition_rule_id: '', effective_from: toLocalInput(),
});
const fromRow = (r) => ({
  strategy_code: r.strategy_code, strategy_name: r.strategy_name, machine_id: r.machine_id, activity_template_id: r.activity_template_id,
  frequency_id: r.frequency_id || '', condition_rule_id: r.condition_rule_id || '', trigger_type: r.trigger_type,
  counter_parameter_code: r.counter_parameter_code || '', initial_counter_value: r.initial_counter_value ?? '',
  counter_baseline_evidence: r.counter_baseline_evidence ? JSON.stringify(r.counter_baseline_evidence) : '', effective_from: toLocalInput(),
});

/** New strategy draft, or a revision of an existing one (`revisionOf` = source row). */
export default function StrategyDrawer({ show, revisionOf, machines, templates, frequencies, busy, onClose, onSave }) {
  const [form, setForm] = useState(blank());
  const [problem, setProblem] = useState('');
  useEffect(() => { if (show) { setForm(revisionOf ? fromRow(revisionOf) : blank()); setProblem(''); } }, [show, revisionOf]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const counter = ['RUNTIME', 'COUNT'].includes(form.trigger_type);
  const condition = form.trigger_type === 'CONDITION';

  const submit = () => {
    let evidence = null;
    if (counter) {
      try { evidence = JSON.parse(form.counter_baseline_evidence || '{}'); } catch { setProblem('Baseline evidence must be valid JSON.'); return; }
    }
    setProblem('');
    onSave({
      ...form,
      frequency_id: condition ? null : form.frequency_id,
      condition_rule_id: condition ? form.condition_rule_id : null,
      counter_parameter_code: counter ? form.counter_parameter_code : null,
      initial_counter_value: counter ? Number(form.initial_counter_value) : null,
      counter_baseline_evidence: evidence,
      effective_from: new Date(form.effective_from).toISOString(),
    });
  };

  return (
    <FormDrawer show={show} width={640} title={revisionOf ? 'Revise PM strategy' : 'New PM strategy'} subtitle="Saved as a draft — activate it when ready" busy={busy} onClose={onClose} onSubmit={submit}>
      <FormSection title="Basics">
        <FormGrid>
          <TextField label="Strategy code" required maxLength={60} value={form.strategy_code} onChange={set('strategy_code')} />
          <TextField label="Strategy name" required maxLength={150} value={form.strategy_name} onChange={set('strategy_name')} />
          <SelectField label="Machine" required placeholder="Select machine" value={form.machine_id} onChange={set('machine_id')} options={machines.map((m) => ({ value: m.machine_id, label: m.machine_name || m.machine_id }))} />
          <SelectField label="Checklist template" required placeholder="Select template" value={form.activity_template_id} onChange={set('activity_template_id')} options={templates.map((t) => ({ value: t.activity_template_id, label: t.template_name || t.activity_template_id }))} />
        </FormGrid>
      </FormSection>
      <FormSection title="When maintenance is due">
        <FormGrid>
          <SelectField label="Trigger" required value={form.trigger_type} onChange={(v) => setForm((f) => ({ ...f, trigger_type: v, frequency_id: '', condition_rule_id: '' }))} options={TRIGGERS} />
          {condition
            ? <TextField label="Condition rule ID" required value={form.condition_rule_id} onChange={set('condition_rule_id')} />
            : <SelectField label="Frequency rule" required placeholder="Select frequency" value={form.frequency_id} onChange={set('frequency_id')} options={frequencies.filter((f) => f.trigger_type === form.trigger_type).map((f) => ({ value: f.frequency_id, label: `${f.frequency_code} · ${f.frequency_value} ${f.frequency_unit}` }))} />}
          <DateTimeField label="Effective from" required value={form.effective_from} onChange={set('effective_from')} />
        </FormGrid>
      </FormSection>
      {counter && (
        <FormSection title="Counter baseline" hint="Runtime and count triggers need trusted gateway evidence.">
          <FormGrid>
            <TextField label="Counter parameter code" required value={form.counter_parameter_code} onChange={set('counter_parameter_code')} />
            <NumberField label="Initial counter value" required min="0" value={form.initial_counter_value} onChange={set('initial_counter_value')} />
            <TextAreaField label="Baseline evidence (JSON)" span={2} required rows={3} value={form.counter_baseline_evidence} onChange={set('counter_baseline_evidence')} placeholder='{"epoch":"…","source_key":"…"}' />
          </FormGrid>
        </FormSection>
      )}
      {problem && <Notice tone="bad">{problem}</Notice>}
    </FormDrawer>
  );
}
