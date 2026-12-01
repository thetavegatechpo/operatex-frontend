import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, SelectField, TextField, NumberField, DateTimeField, Notice, toLocalInput, toIso } from '../../components';

const blank = () => ({ strategy_id: '', rule_code: '', due_grace_minutes: '0', effective_from: toLocalInput(), effective_to: '' });

/** Schedule rule: which PM strategy generates work orders and with what grace. */
export default function RuleDrawer({ show, rule, strategies, busy, onClose, onSave }) {
  const [form, setForm] = useState(blank());
  useEffect(() => {
    if (!show) return;
    setForm(rule ? { strategy_id: rule.strategy_id, rule_code: rule.rule_code, due_grace_minutes: String(rule.due_grace_minutes), effective_from: toLocalInput(), effective_to: rule.effective_to ? toLocalInput(rule.effective_to) : '' } : blank());
  }, [show, rule]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const editing = !!rule;
  return (
    <FormDrawer
      show={show} title={editing ? 'Revise schedule rule' : 'New schedule rule'} subtitle="Saved as a draft — activate it to use it" busy={busy} onClose={onClose}
      onSubmit={() => onSave({
        strategy_id: form.strategy_id, rule_code: form.rule_code.trim(), due_grace_minutes: Number(form.due_grace_minutes),
        assigned_to: null, backlog_policy: 'EACH_OCCURRENCE', effective_from: toIso(form.effective_from), effective_to: toIso(form.effective_to) || null,
      })}
    >
      <FormGrid>
        <SelectField label="PM strategy" span={2} required disabled={editing} placeholder="Choose strategy" value={form.strategy_id} onChange={set('strategy_id')} options={strategies.map((s) => ({ value: s.strategy_id, label: `${s.machine_name} · ${s.strategy_name}` }))} />
        <TextField label="Rule code" required disabled={editing} value={form.rule_code} onChange={set('rule_code')} />
        <NumberField label="Grace (minutes)" required min="0" step="1" value={form.due_grace_minutes} onChange={set('due_grace_minutes')} />
        <DateTimeField label="Effective from" required value={form.effective_from} onChange={set('effective_from')} />
        <DateTimeField label="Effective to" value={form.effective_to} onChange={set('effective_to')} hint="Optional" />
      </FormGrid>
      <Notice tone="info">Technicians are assigned to each work order individually; rules do not assign anyone by default.</Notice>
    </FormDrawer>
  );
}
