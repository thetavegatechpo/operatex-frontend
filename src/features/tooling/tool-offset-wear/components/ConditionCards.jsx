import React from 'react';
import { RecordCard, Btn, Meter, fmtNum } from '../../components';

const wearTone = (s) => ({ NORMAL: 'ok', WARNING: 'warn', CRITICAL: 'bad' }[s] || 'brand');

export function WearCard({ row, onRecord }) {
  const value = row.last_wear == null ? null : Number(row.last_wear);
  return (
    <RecordCard
      title={row.tool_name} subtitle={`${row.machine_code} · Slot ${row.tool_number || '—'}`} status={row.wear_status || 'NOT_MEASURED'}
      lines={[
        <span key="v"><b>{fmtNum(row.last_wear, 4)} {row.unit}</b> {row.wear_parameter} · max {fmtNum(row.max_wear)}</span>,
        <Meter key="m" value={value ?? 0} max={Number(row.max_wear) || 1} tone={wearTone(row.wear_status)} label="Wear" />,
        <small key="w">Warning at {fmtNum(row.warning_wear)}</small>,
      ]}
      footer={row.dimension_status ? `Dimension: ${String(row.dimension_status).replace(/_/g, ' ').toLowerCase()}` : undefined}
      action={<Btn onClick={onRecord}>Record wear</Btn>}
    />
  );
}

export function OffsetCard({ row, onPropose }) {
  return (
    <RecordCard
      title={`${row.tool_name} · ${row.axis_code}/${row.offset_kind}`} subtitle={`${row.machine_code} · Slot ${row.tool_number || '—'}`} status={row.life_status || 'NOT_MEASURED'}
      lines={[
        <span key="b">Baseline <b>{fmtNum(row.baseline_offset, 4)}</b> · last proposal <b>{fmtNum(row.last_proposed_offset, 4)}</b> {row.unit}</span>,
        <small key="r">Allowed {fmtNum(row.min_offset)} to {fmtNum(row.max_offset)}, max step ±{fmtNum(row.max_step)}</small>,
      ]}
      footer="Not applied to CNC" action={<Btn onClick={onPropose}>Propose</Btn>}
    />
  );
}
