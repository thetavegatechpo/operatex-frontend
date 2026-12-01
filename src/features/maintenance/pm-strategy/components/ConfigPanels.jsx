import React, { useMemo, useState } from 'react';
import {
  Section, SearchBox, Segmented, Btn, PlusIcon, DataTable, Cell, StatusBadge, ChipBtn, matchesText, fmtDateTime,
} from '../../components';

const VISIBILITY = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Draft / suspended' },
  { value: 'all', label: 'All' },
];

function useVisibleRows(rows) {
  const [search, setSearch] = useState('');
  const [visibility, setVisibility] = useState('active');
  const list = useMemo(() => rows.filter((r) => matchesText(r, search) && (visibility === 'all' || (visibility === 'active' ? r.is_active === true : r.is_active !== true))), [rows, search, visibility]);
  const bar = (
    <>
      <Segmented size="sm" options={VISIBILITY} value={visibility} onChange={setVisibility} />
      <SearchBox value={search} onChange={setSearch} placeholder="Search" />
    </>
  );
  return [list, bar];
}

const activeLabel = (r) => <StatusBadge value={r.is_active ? 'ACTIVE' : 'DRAFT'} label={r.is_active ? 'Active' : 'Draft / inactive'} />;

export function StrategiesPanel({ rows, loading, canWrite, machineName, onAdd, onRevise, onToggle }) {
  const [list, bar] = useVisibleRows(rows);
  return (
    <Section
      title="PM strategies" subtitle="Which machine is maintained, with which checklist and trigger" flush
      actions={<>{bar}<Btn variant="solid" icon={<PlusIcon />} disabled={!canWrite} onClick={onAdd}>Add strategy</Btn></>}
    >
      <DataTable loading={loading} rows={list} rowKey="strategy_id" pageSize={12} empty="No strategies match" columns={[
        { key: 'strategy_name', label: 'Strategy', render: (r) => <Cell main={r.strategy_name} sub={r.strategy_code} /> },
        { key: 'machine_id', label: 'Machine', render: (r) => machineName(r.machine_id) },
        { key: 'trigger_type', label: 'Trigger', render: (r) => <StatusBadge tone="info" label={r.trigger_type} value="x" /> },
        { key: 'frequency_value', label: 'Frequency', render: (r) => (r.frequency_value ? `${r.frequency_value} ${r.frequency_unit || ''}` : '—') },
        { key: 'version_no', label: 'Rev.', render: (r) => `v${r.version_no ?? '—'}` },
        { key: 'is_active', label: 'Status', render: activeLabel },
      ]} actions={(r) => canWrite && (
        <>
          <ChipBtn onClick={() => onRevise(r)}>Revise</ChipBtn>
          <ChipBtn tone={r.is_active ? 'danger' : undefined} onClick={() => onToggle(r)}>{r.is_active ? 'Suspend' : 'Activate'}</ChipBtn>
        </>
      )} />
    </Section>
  );
}

export function FrequenciesPanel({ rows, loading, canWrite, onAdd, onRevise, onToggle, onPreview }) {
  const [list, bar] = useVisibleRows(rows);
  return (
    <Section
      title="Frequency rules" subtitle="How often maintenance falls due" flush
      actions={<>{bar}<Btn variant="solid" icon={<PlusIcon />} disabled={!canWrite} onClick={onAdd}>Add frequency</Btn></>}
    >
      <DataTable loading={loading} rows={list} rowKey="frequency_id" pageSize={12} empty="No frequency rules match" columns={[
        { key: 'frequency_code', label: 'Code', render: (r) => <Cell main={r.frequency_code} sub={r.trigger_type} /> },
        { key: 'frequency_value', label: 'Interval', render: (r) => `${r.frequency_value} ${r.frequency_unit}` },
        { key: 'recurrence_basis', label: 'Recurrence', render: (r) => String(r.recurrence_basis || '').replace(/_/g, ' ').toLowerCase() },
        { key: 'anchor_ts', label: 'Anchor', render: (r) => fmtDateTime(r.anchor_ts) },
        { key: 'version_no', label: 'Rev.', render: (r) => `v${r.version_no ?? '—'}` },
        { key: 'is_active', label: 'Status', render: activeLabel },
      ]} actions={(r) => (
        <>
          <ChipBtn onClick={() => onPreview(r)}>Preview</ChipBtn>
          {canWrite && <ChipBtn onClick={() => onRevise(r)}>Revise</ChipBtn>}
          {canWrite && <ChipBtn tone={r.is_active ? 'danger' : undefined} onClick={() => onToggle(r)}>{r.is_active ? 'Suspend' : 'Activate'}</ChipBtn>}
        </>
      )} />
    </Section>
  );
}
