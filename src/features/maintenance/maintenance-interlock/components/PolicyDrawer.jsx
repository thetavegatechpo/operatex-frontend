import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, SelectField, TextField, SwitchField, Notice } from '../../components';

const SCOPES = ['COMPANY', 'MACHINE', 'STATION', 'UNIT', 'OPERATION'];
const EMPTY = { rule_id: '', interlock_scope: 'MACHINE', machine_id: '', scope_ref: '', blocking_enabled: true, bypass_allowed: false, is_active: true };

/** Attach an interlock policy to an existing rule. Saving never sends a PLC command. */
export default function PolicyDrawer({ show, rules, machines, busy, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY);
  useEffect(() => { if (show) setForm(EMPTY); }, [show]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const isMachine = form.interlock_scope === 'MACHINE';
  return (
    <FormDrawer show={show} title="Add interlock policy" subtitle="Based on an existing active rule" busy={busy} onClose={onClose} onSubmit={() => onSave(form)}>
      <FormGrid cols={1}>
        <SelectField
          label="Rule" required placeholder="Select active rule" value={form.rule_id} onChange={set('rule_id')}
          options={rules.filter((r) => r.is_active).map((r) => ({ value: r.rule_id, label: `${r.rule_name} · ${r.source_module} / ${r.event_type}` }))}
        />
        <SelectField label="Scope" options={SCOPES} value={form.interlock_scope} onChange={set('interlock_scope')} />
        <SelectField
          label="Machine" required={isMachine} placeholder="Select machine" value={form.machine_id} onChange={set('machine_id')}
          options={machines.filter((m) => m.status === 'ACTIVE').map((m) => ({ value: m.machine_id, label: `${m.machine_name} (${m.machine_code})` }))}
        />
        {!isMachine && <TextField label="Scope reference" value={form.scope_ref} onChange={set('scope_ref')} placeholder="Configured scope identifier" />}
        <SwitchField label="Blocking enabled" checked={form.blocking_enabled} onChange={(v) => setForm((f) => ({ ...f, blocking_enabled: v, bypass_allowed: v ? f.bypass_allowed : false }))} />
        <SwitchField label="Bypass allowed by policy" checked={form.bypass_allowed} disabled={!form.blocking_enabled} onChange={set('bypass_allowed')} hint="Approval remains a separate step." />
        <SwitchField label="Active" checked={form.is_active} onChange={set('is_active')} />
      </FormGrid>
      <Notice tone="info">This only stores configuration. It does not dispatch any command to a PLC.</Notice>
    </FormDrawer>
  );
}
