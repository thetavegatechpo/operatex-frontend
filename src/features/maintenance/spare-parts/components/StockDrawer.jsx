import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, SelectField, DateTimeField, SwitchField, Notice, toLocalInput } from '../../components';

const SOURCES = [
  { value: 'EXTERNAL', label: 'External inventory / ERP issue' },
  { value: 'NOT_TRACKED', label: 'Not tracked' },
];

/** Configure how stock is handled for one spare (versioned, no stock is deducted). */
export default function StockDrawer({ show, spare, busy, onClose, onSave }) {
  const [form, setForm] = useState({});
  useEffect(() => {
    if (!show) return;
    setForm({
      stock_source: spare?.stock_source || 'EXTERNAL',
      allow_negative_stock: spare?.allow_negative_stock || false,
      warn_below_min: spare?.warn_below_min !== false,
      effective_from: toLocalInput(),
    });
  }, [show, spare]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <FormDrawer
      show={show} title="Stock handling" subtitle={spare?.spare_name} busy={busy} onClose={onClose}
      onSubmit={() => onSave({ ...form, effective_from: new Date(form.effective_from).toISOString() })}
    >
      <FormGrid cols={1}>
        <SelectField label="Stock handling" options={SOURCES} value={form.stock_source} onChange={set('stock_source')} />
        <DateTimeField label="Effective from" required value={form.effective_from || ''} onChange={set('effective_from')} />
        <SwitchField label="Warn below minimum" checked={form.warn_below_min} onChange={set('warn_below_min')} hint="Applies once a real stock feed is connected." />
      </FormGrid>
      <Notice tone="info">Each change creates a new configuration revision. No physical stock is deducted by saving.</Notice>
    </FormDrawer>
  );
}
