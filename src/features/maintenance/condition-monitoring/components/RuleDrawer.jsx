import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, FormSection, SelectField, TextField, NumberField, SwitchField, humanize } from '../../components';

const EMPTY = {
  machine_id: '', rule_code: '', parameter_code: '', unit: '', direction: 'HIGH', warning_value: '', critical_value: '',
  max_age_seconds: 300, is_active: true, health_weight: 1, health_penalties: { NORMAL: '', WARNING: '', ALARM: '' },
};

const fromRule = (r) => ({
  machine_id: r.machine_id, rule_code: r.rule_code, parameter_code: r.parameter_code, unit: r.unit, direction: r.direction,
  warning_value: r.warning_value, critical_value: r.critical_value, max_age_seconds: r.max_age_seconds, is_active: r.is_active,
  health_weight: r.health_weight ?? 1,
  health_penalties: {
    NORMAL: r.expression?.health_penalties?.NORMAL ?? '', WARNING: r.expression?.health_penalties?.WARNING ?? '', ALARM: r.expression?.health_penalties?.ALARM ?? '',
  },
});

/** Create / edit a monitoring rule. Identity fields are locked while editing. */
export default function RuleDrawer({ show, rule, machines, telemetry, busy, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY);
  useEffect(() => { if (show) setForm(rule ? fromRule(rule) : EMPTY); }, [show, rule]);
  const editing = !!rule;
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const received = [...new Set(telemetry.filter((x) => x.machine_id === form.machine_id).map((x) => x.parameter_code))];
  if (form.parameter_code && !received.includes(form.parameter_code)) received.push(form.parameter_code);

  const pickParameter = (code) => {
    const t = telemetry.find((x) => x.machine_id === form.machine_id && x.parameter_code === code);
    setForm((f) => ({ ...f, parameter_code: code, unit: t?.unit || f.unit }));
  };
  const penalty = (k) => (v) => setForm((f) => ({ ...f, health_penalties: { ...f.health_penalties, [k]: v } }));

  const submit = () => {
    const pens = form.health_penalties || {};
    const allSet = Object.values(pens).every((x) => x !== '' && x != null);
    onSave({
      ...form,
      warning_value: Number(form.warning_value),
      critical_value: Number(form.critical_value),
      max_age_seconds: Number(form.max_age_seconds),
      health_weight: Number(form.health_weight),
      health_penalties: allSet ? Object.fromEntries(Object.entries(pens).map(([k, v]) => [k, Number(v)])) : null,
    });
  };

  return (
    <FormDrawer show={show} width={640} title={editing ? 'Edit monitoring rule' : 'New monitoring rule'} subtitle="Thresholds must be engineering-approved" busy={busy} onClose={onClose} onSubmit={submit} submitLabel={editing ? 'Save changes' : 'Create rule'}>
      <FormSection title="What to monitor">
        <FormGrid>
          <SelectField label="Machine" required disabled={editing} placeholder="Select machine" value={form.machine_id} onChange={set('machine_id')} options={machines.map((m) => ({ value: m.machine_id, label: m.machine_name }))} />
          <SelectField label="Parameter" required disabled={editing} placeholder="Select received parameter" value={form.parameter_code} onChange={pickParameter} options={received.map((p) => ({ value: p, label: humanize(p) }))} />
          <TextField label="Rule code" required disabled={editing} placeholder="e.g. CNC_SPINDLE_LOAD" value={form.rule_code} onChange={set('rule_code')} />
          <TextField label="Unit" required disabled={editing} value={form.unit} onChange={set('unit')} />
        </FormGrid>
      </FormSection>
      <FormSection title="Limits">
        <FormGrid>
          <SelectField label="Abnormal when" disabled={editing} value={form.direction} onChange={set('direction')} options={[{ value: 'HIGH', label: 'Value is too high' }, { value: 'LOW', label: 'Value is too low' }]} />
          <NumberField label="Data is stale after (seconds)" required min="1" step="1" value={form.max_age_seconds} onChange={set('max_age_seconds')} />
          <NumberField label="Warning threshold" required value={form.warning_value} onChange={set('warning_value')} />
          <NumberField label="Alarm threshold" required value={form.critical_value} onChange={set('critical_value')} />
        </FormGrid>
      </FormSection>
      <FormSection title="Health score" hint="Optional. Set all three penalties or leave them blank.">
        <FormGrid cols={3}>
          <NumberField label="Weight" required min="0.001" max="1000" value={form.health_weight} onChange={set('health_weight')} />
          {['NORMAL', 'WARNING', 'ALARM'].map((k) => (
            <NumberField key={k} label={`${k.charAt(0)}${k.slice(1).toLowerCase()} penalty %`} min="0" max="100" value={form.health_penalties?.[k] ?? ''} onChange={penalty(k)} />
          ))}
        </FormGrid>
      </FormSection>
      <SwitchField label="Rule active" checked={form.is_active} onChange={set('is_active')} />
    </FormDrawer>
  );
}
