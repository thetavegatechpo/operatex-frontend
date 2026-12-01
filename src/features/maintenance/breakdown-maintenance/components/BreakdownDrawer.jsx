import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, FormSection, SelectField, TextField, TextAreaField, DateField, DateTimeField, toIso } from '../../components';
import ScopeFields from './ScopeFields.jsx';
import { breakdownInitial, PRIORITIES, SEVERITIES, same } from './constants.js';

/** Report a new breakdown. The ticket always starts OPEN. */
export default function BreakdownDrawer({ show, lookups, reasons, technicians, busy, onClose, onSave }) {
  const [form, setForm] = useState(breakdownInitial());
  useEffect(() => { if (show) setForm(breakdownInitial()); }, [show]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const scopedReasons = reasons.filter((r) => !form.company_id || same(r.company_id, form.company_id));
  const scopedTechs = technicians.filter((r) => (!form.company_id || same(r.company_id, form.company_id)) && (!form.plant_id || !r.plant_id || same(r.plant_id, form.plant_id)));
  const pickTech = (id) => {
    const t = scopedTechs.find((r) => same(r.technician_id, id));
    setForm((f) => ({ ...f, technician_id: id, responsibility: t?.responsibility || f.responsibility }));
  };
  return (
    <FormDrawer
      show={show} width={720} title="Report breakdown" subtitle="Create the ticket when the breakdown starts. Fields marked * are compulsory." busy={busy} onClose={onClose} submitLabel="Create breakdown"
      onSubmit={() => onSave({ action: 'CREATE_BREAKDOWN', ...form, shift_id: Number(form.shift_id), breakdown_start_ts: toIso(form.breakdown_start_ts), restored_ts: undefined, production_resumed_ts: undefined })}
    >
      <FormSection title="Where and when">
        <FormGrid><ScopeFields form={form} setForm={setForm} lookups={lookups} includeShift />
          <DateField label="Business date" required value={form.business_date} onChange={set('business_date')} />
          <DateTimeField label="Breakdown start" required value={form.breakdown_start_ts} onChange={set('breakdown_start_ts')} />
        </FormGrid>
      </FormSection>
      <FormSection title="What happened">
        <FormGrid>
          <SelectField label="Reason" required placeholder="Select reason" value={form.breakdown_reason_id} onChange={set('breakdown_reason_id')} options={scopedReasons.map((r) => ({ value: r.breakdown_reason_id, label: `${r.reason_code} - ${r.reason_name}` }))} />
          <TextField label="Location" required value={form.breakdown_location} onChange={set('breakdown_location')} placeholder="CNC spindle assembly" />
          <TextField label="Problem area" required value={form.problem_area} onChange={set('problem_area')} placeholder="Spindle drive" />
          <TextField label="Physical phenomenon" required value={form.physical_phenomenon} onChange={set('physical_phenomenon')} placeholder="Noise, heat, trip…" />
          <TextAreaField label="Reason detail" span={2} required value={form.breakdown_reason_detail} onChange={set('breakdown_reason_detail')} />
        </FormGrid>
      </FormSection>
      <FormSection title="Who responds">
        <FormGrid>
          <SelectField label="Technician" required placeholder="Select technician" value={form.technician_id} onChange={pickTech} options={scopedTechs.map((r) => ({ value: r.technician_id, label: `${r.technician_code} - ${r.technician_name}` }))} />
          <TextField label="Responsibility" required value={form.responsibility} onChange={set('responsibility')} />
          <SelectField label="Priority" required options={PRIORITIES} value={form.priority} onChange={set('priority')} />
          <SelectField label="Severity" required options={SEVERITIES} value={form.severity} onChange={set('severity')} />
          <TextAreaField label="Remark" span={2} required value={form.remark} onChange={set('remark')} />
        </FormGrid>
      </FormSection>
    </FormDrawer>
  );
}
