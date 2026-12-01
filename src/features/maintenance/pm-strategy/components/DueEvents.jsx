import React, { useMemo, useState } from 'react';
import {
  Section, FilterBar, FilterSelect, FilterInput, SearchBox, SwitchField, DataTable, Cell, StatusBadge, ChipBtn, Btn, matchesText, fmtDateTime,
} from '../../components';

/** Immutable due-event evidence with machine / date filters. */
export default function DueEvents({ events, activeEvents, strategies, machines, machineName, strategyId, onClearStrategy }) {
  const [machine, setMachine] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [all, setAll] = useState(false);
  const dateOf = (r) => String(r.due_ts || r.due_date || '').slice(0, 10);

  const rows = useMemo(() => (all ? events : activeEvents).filter((r) => (
    (!strategyId || String(r.strategy_id) === String(strategyId))
    && (!machine || String(r.machine_id) === machine)
    && (!from || dateOf(r) >= from) && (!to || dateOf(r) <= to)
    && matchesText({ ...r, machine: machineName(r.machine_id) }, search, ['strategy_code', 'strategy_name', 'occurrence_key', 'machine'])
  )).sort((a, b) => new Date(b.due_ts || b.due_date) - new Date(a.due_ts || a.due_date)), [events, activeEvents, all, strategyId, machine, from, to, search]); // eslint-disable-line

  const reset = () => { setMachine(''); setFrom(''); setTo(''); setSearch(''); };
  const strategyOf = (id) => strategies.find((s) => String(s.strategy_id) === String(id));
  const picked = strategyId ? strategyOf(strategyId) : null;

  return (
    <Section
      title="Due events" subtitle="Scheduling evidence. This is not a record of completed maintenance." flush
      actions={<SwitchField label="Include inactive history" checked={all} onChange={setAll} />}
      filters={(
        <FilterBar onReset={reset} summary={`${rows.length} matching record${rows.length === 1 ? '' : 's'}`}>
          <FilterSelect label="Machine" value={machine} onChange={setMachine} placeholder="All machines" options={machines.map((m) => ({ value: String(m.machine_id), label: m.machine_name }))} />
          <FilterInput label="From" type="date" value={from} onChange={setFrom} />
          <FilterInput label="To" type="date" value={to} onChange={setTo} />
          <SearchBox value={search} onChange={setSearch} placeholder="Search events" />
          {picked && <Btn onClick={onClearStrategy}>Showing: {picked.strategy_name} ✕</Btn>}
        </FilterBar>
      )}
    >
      <DataTable rows={rows} rowKey="due_event_id" pageSize={12} empty="No matching due events" columns={[
        { key: 'strategy_name', label: 'Strategy', render: (r) => <Cell main={r.strategy_name || strategyOf(r.strategy_id)?.strategy_name || r.strategy_code || 'PM strategy'} /> },
        { key: 'machine_id', label: 'Machine', render: (r) => machineName(r.machine_id) },
        { key: 'trigger', label: 'Trigger', render: (r) => <StatusBadge tone="info" value="x" label={strategyOf(r.strategy_id)?.trigger_type || '—'} /> },
        { key: 'due_ts', label: 'Due', render: (r) => fmtDateTime(r.due_ts || r.due_date) },
        { key: 'occurrence_key', label: 'Event', render: (r) => <span className="kit-num">#{String(r.occurrence_key || '').split(':').pop()}</span> },
      ]} actions={(r) => <ChipBtn onClick={() => navigator.clipboard?.writeText(r.occurrence_key || '')}>Copy ID</ChipBtn>} />
    </Section>
  );
}
