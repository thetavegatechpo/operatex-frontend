import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, SelectField, TextField, Notice, toolName, machineName, partName } from '../../components';

/** Install a tool on a machine so its life starts being tracked. */
export default function InstallDrawer({ show, machine, machines, tools, parts, busy, onClose, onSave }) {
  const [form, setForm] = useState({ machine_id: '', tool_id: '', part_id: '', tool_number: '' });
  useEffect(() => { if (show) setForm({ machine_id: machine || '', tool_id: '', part_id: '', tool_number: '' }); }, [show, machine]);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <FormDrawer show={show} title="Install tool" subtitle="Starts a new life count" busy={busy} onClose={onClose} onSubmit={() => onSave({ ...form, tool_number: form.tool_number.trim().toUpperCase() || null })} submitLabel="Install tool">
      <FormGrid>
        <SelectField label="Machine" span={2} required placeholder="Select machine" value={form.machine_id} onChange={set('machine_id')} options={machines.map((m) => ({ value: m.machine_id, label: machineName(m) }))} />
        <SelectField label="Tool" required placeholder="Select tool" value={form.tool_id} onChange={set('tool_id')} options={tools.map((t) => ({ value: t.tool_id, label: toolName(t) }))} />
        <SelectField label="Part" required placeholder="Select part" value={form.part_id} onChange={set('part_id')} options={parts.map((p) => ({ value: p.part_id, label: partName(p) }))} />
        <TextField label="CNC slot" span={2} value={form.tool_number} onChange={set('tool_number')} placeholder="e.g. T05" hint="Needed later for replacement requests." />
      </FormGrid>
      <Notice tone="info">Replacing an installed tool goes through the approved Tool Replacement workflow, not this form.</Notice>
    </FormDrawer>
  );
}
