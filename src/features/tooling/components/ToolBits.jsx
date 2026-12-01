import React from 'react';
import { FilterBar, FilterSelect, Meter, StatusBadge, fmtNum } from '../../maintenance/components/index.js';
import { companyName, machineName } from './hooks.js';

/** Company + machine picker shown above machine-level tooling pages. */
export function ScopeBar({ masters, choices, company, onCompany, machine, onMachine, summary }) {
  return (
    <FilterBar summary={summary}>
      <FilterSelect label="Company" value={company} onChange={onCompany} placeholder={false}
        options={masters.companies.map((c) => ({ value: String(c.company_id), label: companyName(c) }))} />
      {onMachine && (
        <FilterSelect label="Machine" value={machine} onChange={onMachine} placeholder={false}
          options={choices.machines.map((m) => ({ value: String(m.machine_id), label: machineName(m) }))} />
      )}
    </FilterBar>
  );
}

const lifeTone = (s) => ({ NORMAL: 'ok', WARNING: 'warn', CRITICAL: 'bad' }[s] || 'brand');

/** Used / maximum life with a tone-coloured bar. */
export function LifeBar({ used, max, status }) {
  return (
    <div className="mx-lifebar">
      <Meter value={Number(used || 0)} max={Number(max || 0) || 1} tone={lifeTone(status)} label="Tool life used" />
      <small>{fmtNum(used)} / {fmtNum(max)} used</small>
    </div>
  );
}

export { StatusBadge };
