import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, FormSection, SelectField, TextField, NumberField, Segmented, Notice } from '../../components';

const offsetBlank = () => ({ tool_life_result_id: '', axis_code: '', offset_kind: '', unit: 'mm', baseline_offset: '', min_offset: '', max_offset: '', max_step: '' });
const wearBlank = () => ({ tool_life_result_id: '', wear_parameter: '', unit: 'mm', warning_wear: '', max_wear: '', nominal_dimension: '', lower_tolerance: '', upper_tolerance: '' });
const dec = (v) => (v === '' || v == null ? null : Number(v));
const TYPES = [{ value: 'offset', label: 'Offset reference' }, { value: 'wear', label: 'Wear thresholds' }];

/** Configure an offset reference or wear thresholds for an installed tool. */
export default function SetupDrawer({ show, initialType = 'wear', installations, busy, onClose, onSave }) {
  const [type, setType] = useState(initialType);
  const [offset, setOffset] = useState(offsetBlank());
  const [wear, setWear] = useState(wearBlank());
  const [problem, setProblem] = useState('');
  useEffect(() => { if (show) { setType(initialType); setOffset(offsetBlank()); setWear(wearBlank()); setProblem(''); } }, [show, initialType]);
  const isOffset = type === 'offset';
  const form = isOffset ? offset : wear;
  const set = (k) => (v) => (isOffset ? setOffset : setWear)((f) => ({ ...f, [k]: v }));

  const submit = () => {
    const inst = installations.find((i) => i.tool_life_result_id === form.tool_life_result_id);
    if (!inst) { setProblem('Select an active installed tool.'); return; }
    if (!isOffset) {
      const dim = [wear.nominal_dimension, wear.lower_tolerance, wear.upper_tolerance].map((v) => v !== '');
      if (dim.some(Boolean) && !dim.every(Boolean)) { setProblem('Enter all three dimension fields together, or leave all three blank.'); return; }
    }
    setProblem('');
    const data = { machine_id: inst.machine_id, tool_id: inst.tool_id, tool_number: inst.tool_number || '', unit: form.unit };
    if (isOffset) Object.assign(data, { axis_code: offset.axis_code, offset_kind: offset.offset_kind, ...Object.fromEntries(['baseline_offset', 'min_offset', 'max_offset', 'max_step'].map((k) => [k, dec(offset[k])])) });
    else Object.assign(data, { wear_parameter: wear.wear_parameter, ...Object.fromEntries(['warning_wear', 'max_wear', 'nominal_dimension', 'lower_tolerance', 'upper_tolerance'].map((k) => [k, dec(wear[k])])) });
    onSave(type, data);
  };

  return (
    <FormDrawer show={show} width={600} title="Set up tool monitoring" subtitle="Offsets and wear are configured separately" busy={busy} onClose={onClose} onSubmit={submit} submitLabel={isOffset ? 'Save offset configuration' : 'Save wear thresholds'}>
      <Segmented options={TYPES} value={type} onChange={(t) => { setType(t); setProblem(''); }} />
      <SelectField label="Installed tool" required placeholder="Select installed tool" value={form.tool_life_result_id} onChange={set('tool_life_result_id')}
        options={installations.map((i) => ({ value: i.tool_life_result_id, label: `${i.machine_code} · ${i.tool_name} · ${i.tool_number || 'No slot'}` }))} />
      {isOffset ? (
        <>
          <FormSection title="Offset identity">
            <FormGrid cols={3}>
              <TextField label="Axis / address" required maxLength={24} value={offset.axis_code} onChange={set('axis_code')} />
              <TextField label="Offset kind" required maxLength={40} value={offset.offset_kind} onChange={set('offset_kind')} />
              <TextField label="Unit" required value={offset.unit} onChange={set('unit')} />
            </FormGrid>
          </FormSection>
          <FormSection title="Allowed values">
            <FormGrid>
              <NumberField label="Baseline reference" required step="0.000001" value={offset.baseline_offset} onChange={set('baseline_offset')} />
              <NumberField label="Max change per proposal" required step="0.000001" value={offset.max_step} onChange={set('max_step')} />
              <NumberField label="Minimum offset" required step="0.000001" value={offset.min_offset} onChange={set('min_offset')} />
              <NumberField label="Maximum offset" required step="0.000001" value={offset.max_offset} onChange={set('max_offset')} />
            </FormGrid>
          </FormSection>
        </>
      ) : (
        <>
          <FormSection title="Wear limits">
            <FormGrid>
              <TextField label="Wear parameter" required value={wear.wear_parameter} onChange={set('wear_parameter')} />
              <TextField label="Unit" required value={wear.unit} onChange={set('unit')} />
              <NumberField label="Warning wear" required step="0.000001" value={wear.warning_wear} onChange={set('warning_wear')} />
              <NumberField label="Critical / maximum wear" required step="0.000001" value={wear.max_wear} onChange={set('max_wear')} />
            </FormGrid>
          </FormSection>
          <FormSection title="Dimension check (optional)" hint="Enter all three, or leave all blank.">
            <FormGrid cols={3}>
              <NumberField label="Nominal" step="0.000001" value={wear.nominal_dimension} onChange={set('nominal_dimension')} />
              <NumberField label="Lower tolerance (−)" step="0.000001" value={wear.lower_tolerance} onChange={set('lower_tolerance')} />
              <NumberField label="Upper tolerance (+)" step="0.000001" value={wear.upper_tolerance} onChange={set('upper_tolerance')} />
            </FormGrid>
          </FormSection>
        </>
      )}
      {problem && <Notice tone="bad">{problem}</Notice>}
      <Notice tone="info">Install the tool in Tool Life Monitoring first. Saving never changes CNC settings.</Notice>
    </FormDrawer>
  );
}
