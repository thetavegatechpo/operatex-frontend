import React, { useEffect, useState } from 'react';
import {
  FormDrawer, FormGrid, SelectField, NumberField, TextAreaField, Segmented, Notice, FactGrid, StatusBadge, fmtNum,
} from '../../components';

const TYPES = [{ value: 'wear', label: 'Record wear' }, { value: 'offset', label: 'Propose offset' }];
const dec = (v) => (v === '' || v == null ? null : Number(v));

/** Record a measured wear value, or propose an offset correction (never applied to the CNC). */
export default function EntryDrawer({ show, initialType, initialId, wearRows, offsetRows, replacementPath, busy, onClose, onSave }) {
  const [type, setType] = useState('wear');
  const [wearId, setWearId] = useState('');
  const [offsetId, setOffsetId] = useState('');
  const [m, setM] = useState({ measured_wear: '', measured_dimension: '', reason: '' });
  const [p, setP] = useState({ proposed_offset: '', reason: '' });
  useEffect(() => {
    if (!show) return;
    setType(initialType || 'wear'); setWearId(initialType === 'wear' ? initialId || '' : ''); setOffsetId(initialType === 'offset' ? initialId || '' : '');
    setM({ measured_wear: '', measured_dimension: '', reason: '' }); setP({ proposed_offset: '', reason: '' });
  }, [show, initialType, initialId]);

  const isWear = type === 'wear';
  const w = wearRows.find((x) => x.wear_config_id === wearId);
  const o = offsetRows.find((x) => x.offset_config_id === offsetId);
  const proposed = dec(p.proposed_offset);
  const base = o ? Number(o.baseline_offset) : null;
  const delta = proposed !== null && base !== null ? Number((proposed - base).toFixed(6)) : null;
  const validProposal = !!o && delta !== null && Math.abs(delta) <= Number(o.max_step) + 1e-7 && proposed >= Number(o.min_offset) && proposed <= Number(o.max_offset) && o.life_status !== 'CRITICAL';
  const canWear = !!w && !!m.reason.trim() && (m.measured_wear !== '' || m.measured_dimension !== '');
  const canOffset = validProposal && !!p.reason.trim();

  const submit = () => {
    if (isWear) onSave('wear', { wear_config_id: w.wear_config_id, tool_life_result_id: w.tool_life_result_id, measured_wear: dec(m.measured_wear), measured_dimension: dec(m.measured_dimension), reason: m.reason.trim() });
    else onSave('offset', { offset_config_id: o.offset_config_id, tool_life_result_id: o.tool_life_result_id, proposed_offset: proposed, reason: p.reason.trim() });
  };

  return (
    <FormDrawer show={show} width={600} title={isWear ? 'Record wear measurement' : 'Propose offset correction'} subtitle="Records only — nothing is written to the CNC" busy={busy} submitDisabled={isWear ? !canWear : !canOffset}
      onClose={onClose} onSubmit={submit} submitLabel={isWear ? 'Save wear measurement' : 'Save proposal (not applied)'}>
      <Segmented options={TYPES} value={type} onChange={setType} />
      {isWear ? (
        <>
          <SelectField label="Wear configuration" required placeholder="Select tool and wear parameter" value={wearId} onChange={setWearId}
            options={wearRows.map((x) => ({ value: x.wear_config_id, label: `${x.machine_code} · ${x.tool_name} · ${x.wear_parameter} · ${x.tool_number || 'No slot'}` }))} />
          {w && (
            <>
              <FactGrid cols={2} items={[['Warning at', `${fmtNum(w.warning_wear)} ${w.unit}`], ['Critical at', `${fmtNum(w.max_wear)} ${w.unit}`]]} />
              <FormGrid>
                <NumberField label={`Measured wear (${w.unit})`} step="0.000001" value={m.measured_wear} onChange={(v) => setM((s) => ({ ...s, measured_wear: v }))} />
                <NumberField label={`Measured dimension (${w.unit})`} step="0.000001" value={m.measured_dimension} onChange={(v) => setM((s) => ({ ...s, measured_dimension: v }))}
                  hint={w.nominal_dimension == null ? 'Dimension checking is not configured' : `Nominal ${fmtNum(w.nominal_dimension)}, tolerance ${fmtNum(w.lower_tolerance)} / +${fmtNum(w.upper_tolerance)}`} />
                <TextAreaField label="Observation" span={2} required rows={3} maxLength={500} value={m.reason} onChange={(v) => setM((s) => ({ ...s, reason: v }))} placeholder="Inspection after machining" />
              </FormGrid>
            </>
          )}
        </>
      ) : (
        <>
          <SelectField label="Offset configuration" required placeholder="Select tool and axis" value={offsetId} onChange={setOffsetId}
            options={offsetRows.map((x) => ({ value: x.offset_config_id, label: `${x.machine_code} · ${x.tool_name} · ${x.axis_code}/${x.offset_kind} · ${x.tool_number || 'No slot'}` }))} />
          {o && (
            <>
              <div className="mx-preview"><span>Configured reference (not a live CNC value)</span><strong>{fmtNum(o.baseline_offset)} {o.unit}</strong>
                <p>Allowed {fmtNum(o.min_offset)} to {fmtNum(o.max_offset)} · max change ±{fmtNum(o.max_step)}</p></div>
              <FormGrid cols={1}>
                <NumberField label={`Proposed offset (${o.unit})`} required step="0.000001" value={p.proposed_offset} onChange={(v) => setP((s) => ({ ...s, proposed_offset: v }))} />
                <TextAreaField label="Reason for correction" required rows={3} maxLength={500} value={p.reason} onChange={(v) => setP((s) => ({ ...s, reason: v }))} />
              </FormGrid>
              {delta !== null && (
                <Notice tone={validProposal ? 'ok' : 'bad'} title={`Change ${delta > 0 ? '+' : ''}${fmtNum(delta, 6)} ${o.unit}`}>
                  {validProposal ? 'Within configured limits.' : 'Outside allowed limits, or tool life is critical.'}
                </Notice>
              )}
              {o.life_status === 'CRITICAL' && <Notice tone="warn" title={<StatusBadge value="CRITICAL" />}>Tool life is critical. <a href={replacementPath}>Open Tool Replacement</a></Notice>}
            </>
          )}
        </>
      )}
    </FormDrawer>
  );
}
