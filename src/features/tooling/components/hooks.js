import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import companyService from '../../enterprise-setup/company-master/api/company.service.js';
import machineService from '../../master-data/machine-master/api/machine.service.js';
import toolService from '../../master-data/tool-master/api/tool.service.js';
import partService from '../../master-data/part-master/api/part.service.js';
import { createUuid } from '../../../shared/utils/createUuid.js';
import { arr, errText } from '../../maintenance/components/index.js';

export const toolName = (x) => x?.tool_name || x?.tool_code || x?.name || x?.code || 'Unnamed tool';
export const machineName = (x) => [x?.machine_code, x?.machine_name].filter(Boolean).join(' · ') || x?.name || 'Unnamed machine';
export const partName = (x) => x?.part_name || x?.part_code || x?.name || x?.code || 'Unnamed part';
export const companyName = (x) => x?.company_name || x?.company_code || x?.name || 'Unnamed company';

const LABEL = { tool: toolName, machine: machineName, part: partName, company: companyName };
const sameId = (a, b) => String(a) === String(b);

/**
 * Loads company / machine / tool (/ part) masters and keeps the selected company and machine valid.
 * `nameOf('tool', id)` resolves an id to a readable name.
 */
export function useToolMasters({ parts = false, onError } = {}) {
  const [masters, setMasters] = useState({ companies: [], machines: [], tools: [], parts: [] });
  const [company, setCompany] = useState('');
  const [machine, setMachine] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const jobs = [companyService.getMaster(), machineService.getMaster(), toolService.getMaster()];
    if (parts) jobs.push(partService.getMaster());
    Promise.allSettled(jobs).then((rs) => {
      if (!active) return;
      const keys = ['companies', 'machines', 'tools', 'parts'];
      const next = { companies: [], machines: [], tools: [], parts: [] };
      const errors = [];
      rs.forEach((r, i) => { if (r.status === 'fulfilled') next[keys[i]] = arr(r.value?.data?.data ?? r.value?.data ?? r.value); else errors.push(`${keys[i]}: ${errText(r.reason)}`); });
      setMasters(next);
      setCompany((c) => c || String(next.companies[0]?.company_id || ''));
      setReady(true);
      if (errors.length) onError?.(errors.join(' | '));
    });
    return () => { active = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const choices = useMemo(() => {
    const mine = (x) => sameId(x.company_id, company);
    return { machines: masters.machines.filter(mine), tools: masters.tools.filter(mine), parts: masters.parts.filter(mine) };
  }, [masters, company]);

  useEffect(() => {
    setMachine((m) => (choices.machines.some((x) => sameId(x.machine_id, m)) ? m : String(choices.machines[0]?.machine_id || '')));
  }, [choices.machines]);

  const nameOf = useCallback((kind, id) => {
    const list = kind === 'company' ? masters.companies : choices[`${kind}s`];
    const found = list.find((x) => sameId(x[`${kind}_id`], id));
    return found ? LABEL[kind](found) : id || '—';
  }, [masters.companies, choices]);

  return { masters, choices, company, setCompany, machine, setMachine, nameOf, ready };
}

/**
 * Idempotency key that stays the same while the same request is retried and
 * changes as soon as the request content changes.
 */
export function useAttemptKey() {
  const ref = useRef(null);
  const keyFor = useCallback((fingerprint) => {
    const f = typeof fingerprint === 'string' ? fingerprint : JSON.stringify(fingerprint);
    if (!ref.current || ref.current.f !== f) ref.current = { f, key: createUuid() };
    return ref.current.key;
  }, []);
  const reset = useCallback(() => { ref.current = null; }, []);
  return { keyFor, reset };
}

/** Ignores out-of-date async results (company / machine switched while loading). */
export function useLatest() {
  const seq = useRef(0);
  return { next: () => ++seq.current, isCurrent: (id) => id === seq.current, cancel: () => { seq.current += 1; } };
}
