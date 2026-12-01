import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, FormSection, SelectField, TextField, NumberField, SwitchField, Notice, toolName, machineName, partName } from '../../components';

const SOURCES = [{ value: 'CNC_COUNTER', label: 'CNC counter' }, { value: 'CYCLE', label: 'Cycle' }, { value: 'PRODUCTION_CYCLE', label: 'Production cycle' }];
const blank = () => ({ tool_life_id: '', version_no: undefined, tool_id: '', machine_id: '', part_id: '', tool_number: '', life_source: 'CNC_COUNTER', max_life_count: '', min_life_count: '', warning_threshold: '', warning_percent: '80', is_active: true });
const fromRow = (r) => ({ ...blank(), ...r, machine_id: r.machine_id || '', part_id: r.part_id || '', tool_number: r.tool_number || '', min_life_count: r.min_life_count ?? '', warning_threshold: r.warning_threshold ?? '', warning_percent: r.warning_percent ?? 80 });

/** Create or edit a tool's life limit (versioned on edit). */
export default function LifeConfigDrawer({ show, config, tools, machines, parts, busy, onClose, onSave }) {
  const [form, setForm] = useState(blank());
  const [problem, setProblem] = useState('');
  useEffect(() => { if (show) { setForm(config ? fromRow(config) : blank()); setProblem(''); } }, [show, config]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = () => {
    const max = Number(form.max_life_count);
    const min = form.min_life_count === '' ? null : Number(form.min_life_count);
    const threshold = form.warning_threshold === '' ? null : Number(form.warning_threshold);
    const warning = Number(form.warning_percent);
    if (!Number.isFinite(max) || max <= 0 || !Number.isFinite(warning) || warning < 0 || warning > 100
      || (min !== null && (!Number.isFinite(min) || min < 0 || min > max))
      || (threshold !== null && (!Number.isFinite(threshold) || threshold < (min ?? 0) || threshold > max))) {
      setProblem('Enter valid maximum life, minimum life and warning values.'); return;
    }
    setProblem('');
    const payload = {
      tool_id: form.tool_id, machine_id: form.machine_id || null, part_id: form.part_id || null, tool_number: form.tool_number.trim().toUpperCase() || null,
      life_source: form.life_source, max_life_count: max, min_life_count: min, warning_threshold: threshold, warning_percent: warning, is_active: form.is_active,
    };
    if (form.tool_life_id) payload.version_no = form.version_no;
    onSave(form.tool_life_id, payload);
  };

  return (
    <FormDrawer show={show} width={600} title={config ? 'Edit life limit' : 'New life limit'} subtitle="Maximum life and warning point for a tool" busy={busy} onClose={onClose} onSubmit={submit} submitDisabled={!form.tool_id} submitLabel="Save life limit">
      <FormSection title="Which tool">
        <FormGrid>
          <SelectField label="Tool" required placeholder="Select tool" value={form.tool_id} onChange={set('tool_id')} options={tools.map((t) => ({ value: t.tool_id, label: toolName(t) }))} />
          <SelectField label="Life source" required value={form.life_source} onChange={set('life_source')} options={SOURCES} />
          <SelectField label="Only for machine" placeholder="Any machine" value={form.machine_id} onChange={set('machine_id')} options={machines.map((m) => ({ value: m.machine_id, label: machineName(m) }))} />
          <SelectField label="Only for part" placeholder="Any part" value={form.part_id} onChange={set('part_id')} options={parts.map((p) => ({ value: p.part_id, label: partName(p) }))} />
          <TextField label="Tool slot" value={form.tool_number} onChange={set('tool_number')} />
        </FormGrid>
      </FormSection>
      <FormSection title="Limits">
        <FormGrid>
          <NumberField label="Maximum life" required min="1" step="1" value={form.max_life_count} onChange={set('max_life_count')} />
          <NumberField label="Warning at (%)" required min="0" max="100" step="0.1" value={form.warning_percent} onChange={set('warning_percent')} />
          <NumberField label="Minimum life count" min="0" value={form.min_life_count} onChange={set('min_life_count')} hint="Optional" />
          <NumberField label="Warning count" min="0" value={form.warning_threshold} onChange={set('warning_threshold')} hint="Optional — overrides the percentage" />
        </FormGrid>
        <SwitchField label="Configuration active" checked={form.is_active} onChange={set('is_active')} />
      </FormSection>
      {problem && <Notice tone="bad">{problem}</Notice>}
    </FormDrawer>
  );
}
