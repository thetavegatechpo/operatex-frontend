import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, SelectField, TextField, NumberField, TextAreaField, SwitchField } from '../../components';
import { reasonInitial, technicianInitial, PRIORITIES, SEVERITIES, same } from './constants.js';

/** Add a breakdown reason or a technician (`type` = 'reason' | 'technician'). */
export default function MasterDrawer({ show, type, lookups, busy, onClose, onSave }) {
  const isReason = type === 'reason';
  const [form, setForm] = useState(reasonInitial());
  useEffect(() => { if (show) setForm(isReason ? reasonInitial() : technicianInitial()); }, [show, isReason]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const plants = lookups.plants.filter((r) => !form.company_id || !r.company_id || same(r.company_id, form.company_id));
  return (
    <FormDrawer
      show={show} title={isReason ? 'Add breakdown reason' : 'Add technician'} busy={busy} onClose={onClose}
      onSubmit={() => onSave(type, { ...form, escalation_rank: isReason ? undefined : Number(form.escalation_rank) })}
    >
      <FormGrid>
        <SelectField label="Company" span={2} required placeholder="Select company" value={form.company_id} onChange={set('company_id')} options={lookups.companies.map((r) => ({ value: r.company_id, label: r.company_name || r.company_code }))} />
        {isReason ? (
          <>
            <TextField label="Reason code" required value={form.reason_code} onChange={set('reason_code')} />
            <TextField label="Reason name" required value={form.reason_name} onChange={set('reason_name')} />
            <TextField label="Category" span={2} required value={form.category} onChange={set('category')} />
            <TextAreaField label="Description" span={2} value={form.description} onChange={set('description')} />
            <SelectField label="Default priority" options={PRIORITIES} value={form.default_priority} onChange={set('default_priority')} />
            <SelectField label="Default severity" options={SEVERITIES} value={form.default_severity} onChange={set('default_severity')} />
            <SwitchField label="Planned downtime" checked={form.is_planned} onChange={set('is_planned')} />
            <SwitchField label="Affects availability" checked={form.affects_availability} onChange={set('affects_availability')} />
          </>
        ) : (
          <>
            <SelectField label="Plant" placeholder="All plants" value={form.plant_id} onChange={set('plant_id')} options={plants.map((r) => ({ value: r.plant_id || r.shop_id, label: r.plant_name || r.shop_name }))} />
            <TextField label="Technician code" required value={form.technician_code} onChange={set('technician_code')} />
            <TextField label="Technician name" required value={form.technician_name} onChange={set('technician_name')} />
            <TextField label="Skill category" required value={form.skill_category} onChange={set('skill_category')} />
            <TextField label="Responsibility" span={2} required value={form.responsibility} onChange={set('responsibility')} />
            <TextField label="Mobile" value={form.mobile_no} onChange={set('mobile_no')} />
            <TextField label="Email" type="email" value={form.email} onChange={set('email')} />
            <NumberField label="Escalation rank" min="1" step="1" value={form.escalation_rank} onChange={set('escalation_rank')} />
          </>
        )}
      </FormGrid>
    </FormDrawer>
  );
}
