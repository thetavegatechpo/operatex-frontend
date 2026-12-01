import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, TextField, NumberField, SwitchField } from '../../components';

const EMPTY = { spare_code: '', spare_name: '', unit: 'PCS', min_stock: '0', is_active: true };

/** Create or edit a spare master record. `spare` = existing row when editing. */
export default function SpareDrawer({ show, spare, busy, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY);
  useEffect(() => {
    if (!show) return;
    setForm(spare
      ? { spare_code: spare.spare_code, spare_name: spare.spare_name, unit: spare.unit, min_stock: String(spare.min_stock), is_active: spare.is_active }
      : EMPTY);
  }, [show, spare]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <FormDrawer show={show} title={spare ? 'Edit spare' : 'Add spare'} subtitle="Spare master record" busy={busy} onClose={onClose} onSubmit={() => onSave(form)}>
      <FormGrid>
        <TextField label="Spare code" required maxLength={60} disabled={!!spare} value={form.spare_code} onChange={set('spare_code')} />
        <TextField label="Unit" required maxLength={20} value={form.unit} onChange={set('unit')} />
        <TextField label="Spare name" span={2} required maxLength={150} value={form.spare_name} onChange={set('spare_name')} />
        <NumberField label="Minimum stock target" min="0" step="0.001" value={form.min_stock} onChange={set('min_stock')} hint="A configured target, not a physical stock count." />
        <SwitchField label="Active spare" checked={form.is_active} onChange={set('is_active')} />
      </FormGrid>
    </FormDrawer>
  );
}
