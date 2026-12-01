import React from 'react';
import { SelectField } from '../../components';
import { same, idOf, labelOf } from './constants.js';

/** Company → plant → line → machine (→ shift) cascade. Children clear when a parent changes. */
export default function ScopeFields({ form, setForm, lookups, includeShift = false, optional = false, companyRequired = false }) {
  const plants = lookups.plants.filter((r) => !form.company_id || !r.company_id || same(r.company_id, form.company_id));
  const lines = lookups.lines.filter((r) => !form.plant_id || !r.plant_id || same(r.plant_id, form.plant_id));
  const machines = lookups.machines.filter((r) => !form.line_id || !r.line_id || same(r.line_id, form.line_id));
  const set = (key, clear = []) => (value) => setForm((old) => ({ ...old, [key]: value, ...Object.fromEntries(clear.map((c) => [c, ''])) }));
  const ph = (all, pick) => (optional ? all : pick);
  return (
    <>
      <SelectField label="Company" required={companyRequired || !optional} placeholder={ph(companyRequired ? 'Select company' : 'All companies', 'Select company')} value={form.company_id} onChange={set('company_id', ['plant_id', 'line_id', 'machine_id'])}
        options={lookups.companies.map((r) => ({ value: idOf(r, 'company_id'), label: labelOf(r, 'company_name', 'company_code', 'company_id') }))} />
      <SelectField label="Plant" required={!optional} placeholder={ph('All plants', 'Select plant')} value={form.plant_id} onChange={set('plant_id', ['line_id', 'machine_id'])}
        options={plants.map((r) => ({ value: idOf(r, 'plant_id') || idOf(r, 'shop_id'), label: labelOf(r, 'plant_name', 'plant_code', 'plant_id') }))} />
      <SelectField label="Line" required={!optional} placeholder={ph('All lines', 'Select line')} value={form.line_id} onChange={set('line_id', ['machine_id'])}
        options={lines.map((r) => ({ value: idOf(r, 'line_id'), label: labelOf(r, 'line_name', 'line_code', 'line_id') }))} />
      <SelectField label="Machine" required={!optional} placeholder={ph('All machines', 'Select machine')} value={form.machine_id} onChange={set('machine_id')}
        options={machines.map((r) => ({ value: idOf(r, 'machine_id'), label: labelOf(r, 'machine_name', 'machine_code', 'machine_id') }))} />
      {includeShift && (
        <SelectField label="Shift" required placeholder="Select shift" value={form.shift_id} onChange={set('shift_id')}
          options={lookups.shifts.map((r) => ({ value: r.shift_id, label: r.shift_name || `Shift ${r.shift_no || r.shift_id}` }))} />
      )}
    </>
  );
}
