import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, SelectField, NumberField, TextField, Notice, newKey } from '../../components';

/** Record spare consumption against a running maintenance execution. */
export default function UsageDrawer({ show, spare, spares, orders, busy, onClose, onSave }) {
  const [form, setForm] = useState({});
  useEffect(() => {
    if (!show) return;
    setForm({ execution_id: '', spare_id: spare?.spare_id || '', qty: '1', inventory_issue_reference: '', idempotency_key: newKey('spare') });
  }, [show, spare]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const order = orders.find((o) => o.execution_id === form.execution_id);
  const chosen = spares.find((s) => s.spare_id === form.spare_id);
  const usable = spares.filter((s) => s.is_active && s.stock_config_id);
  return (
    <FormDrawer
      show={show} title="Record spare usage" subtitle="Linked to a running maintenance execution" busy={busy} onClose={onClose}
      submitDisabled={!order}
      onSubmit={() => onSave({ ...form, maintenance_id: order.maintenance_id })}
    >
      <FormGrid cols={1}>
        <SelectField
          label="Running maintenance" required placeholder="Select work order" value={form.execution_id} onChange={set('execution_id')}
          options={orders.map((o) => ({ value: o.execution_id, label: `${o.machine_name || o.machine_id} · ${String(o.maintenance_id).slice(0, 8)} · ${String(o.execution_id).slice(0, 8)}` }))}
        />
        <SelectField
          label="Spare" required placeholder="Select registered spare" value={form.spare_id} onChange={set('spare_id')}
          options={usable.map((s) => ({ value: s.spare_id, label: `${s.spare_name} (${s.spare_code})` }))}
        />
        <NumberField label={`Quantity${chosen ? ` (${chosen.unit})` : ''}`} required min="0.001" step="0.001" value={form.qty || ''} onChange={set('qty')} />
        {chosen?.stock_source === 'EXTERNAL' && (
          <TextField label="Inventory issue reference" required maxLength={200} value={form.inventory_issue_reference || ''} onChange={set('inventory_issue_reference')} hint="The issue must already exist in your inventory system." />
        )}
      </FormGrid>
      {!orders.length && <Notice tone="warn">No maintenance execution is running right now. Start a work order first.</Notice>}
    </FormDrawer>
  );
}
