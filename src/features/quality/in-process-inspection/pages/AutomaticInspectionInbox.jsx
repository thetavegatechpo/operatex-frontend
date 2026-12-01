import React, { useCallback, useEffect, useRef, useState } from 'react';
import inspectionApi from '../api/inprocessInspectionService';
import './AutomaticInspectionInbox.css';

const unwrap = response => response?.data?.data ?? response?.data ?? response;
const errorText = error => error?.response?.data?.message ?? error?.message ?? 'Request failed';
const isDbFull = error => /too many clients already|remaining connection slots|53300/i.test(String(error?.response?.data?.message || error?.message || ''));
const keyFor = (sample, step) => `${sample}:${step.inspection_step_id}`;

/**
 * Mounted inside the existing InprocessInspection execution page.
 * The backend owns limits, company scoping, permissions and NOK evaluation.
 * No generated inspections are created from this component.
 */
export default function AutomaticInspectionInbox({ onInspectionSubmitted }) {
  const [due, setDue] = useState([]);
  const [selected, setSelected] = useState(null);
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [lastSync, setLastSync] = useState(null);
  const busyRefresh = useRef(false);
  const nextAllowed = useRef(0);
  const failures = useRef(0);

  const refresh = useCallback(async (force = false) => {
    if (busyRefresh.current || (!force && Date.now() < nextAllowed.current)) return;
    busyRefresh.current = true;
    try {
      const body = unwrap(await inspectionApi.getDueInspections());
      setDue(body?.items ?? []);
      setError('');
      setOffline(false);
      setLastSync(new Date());
      failures.current = 0;
      nextAllowed.current = 0;
    } catch (e) {
      setError(isDbFull(e) ? 'PostgreSQL connection capacity reached. Existing data is retained; retry after the backend database pool recovers.' : errorText(e));
      setOffline(true);
      failures.current += 1;
      nextAllowed.current = Date.now() + Math.min(120000, 15000 * Math.pow(2, Math.min(failures.current - 1, 3)));
    } finally {
      setLoading(false);
      busyRefresh.current = false;
    }
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(() => refresh(), 15000);
    return () => clearInterval(interval);
  }, [refresh]);

  async function openInspection(id) {
    setBusy(true);
    setNotice('');
    try {
      const body = unwrap(await inspectionApi.getRun(id));
      setSelected(body);
      const loaded = {};
      for (const a of body.results ?? []) {
        loaded[`${a.sample_no}:${a.inspection_step_id}`] = {
          value: a.boolean_value ?? a.numeric_value ?? a.text_value ?? '',
          assessment: a.result_status ?? 'OK', remarks: a.remarks ?? ''
        };
      }
      setAnswers(loaded);
      setError('');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  function change(key, patch) {
    setAnswers(prev => ({...prev, [key]: {...(prev[key] ?? {}), ...patch}}));
  }

  function serialize() {
    if (!selected) throw new Error('Select an inspection');
    const rows = [];
    const samples = Number(selected.sample_size ?? 1);
    for (let n = 1; n <= samples; n++) {
      for (const step of selected.steps ?? []) {
        const a = answers[keyFor(n, step)];
        if (!a || a.value === '' || a.value == null) {
          if (step.is_mandatory) throw new Error(`Sample ${n}: ${step.check_point} is required`);
          continue;
        }
        const result = { sample_no: n, inspection_step_id: step.inspection_step_id };
        if (step.value_type === 'BOOLEAN') result.boolean_value = a.value === true || a.value === 'true';
        else if (step.value_type === 'NUMBER') {
          const num = Number(a.value);
          if (!Number.isFinite(num)) throw new Error(`Invalid number for ${step.check_point}`);
          result.numeric_value = num;
        } else {
          result.text_value = String(a.value).trim();
          result.result_status = a.assessment || 'OK';
        }
        if (a.remarks?.trim()) result.remarks = a.remarks.trim();
        // The backend validates actual numerical limits, and mandatory NOK remarks.
        rows.push(result);
      }
    }
    return {results: rows};
  }

  async function save(submit) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const payload = serialize();
      const resp = submit
        ? await inspectionApi.submitRun(selected.inspection_result_id, payload)
        : await inspectionApi.saveAnswers(selected.inspection_result_id, payload);
      const data = unwrap(resp);
      setNotice(submit ? `Inspection submitted: ${data?.result_status ?? 'check result in history'}` : 'Draft saved');
      if (submit) {
        setSelected(null);
        setAnswers({});
        await refresh();
        onInspectionSubmitted?.(data);
      } else {
        await openInspection(selected.inspection_result_id);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return <section className="ipc-auto" aria-label="Automatic inspection due inbox">
    <div className="ipc-auto-top">
      <div><h2>Inspection Due</h2><p>Assigned inspections from active shift, interval and production-count plans</p></div>
      <button type="button" onClick={() => { nextAllowed.current = 0; refresh(true); }} disabled={busy}>Refresh</button>
    </div>
    {offline && <div className="ipc-auto-error" role="alert"><strong>Data temporarily unavailable</strong> — This is a database connection error, not zero inspections. {lastSync ? `Last successful sync: ${lastSync.toLocaleString()}` : "No successful sync yet."}</div>}
    <div className="ipc-auto-stats"><div><strong>{offline && !lastSync ? "—" : due.length}</strong><span>Awaiting inspection</span></div><div><strong>{offline && !lastSync ? "—" : due.filter(x=>Number(x.overdue_seconds)>0).length}</strong><span>Overdue</span></div></div>
    {error && <div className="ipc-auto-error" role="alert">{error}</div>}
    {notice && <div className="ipc-auto-notice" role="status">{notice}</div>}
    {loading ? <p>Loading your due inspections…</p> : !due.length && !offline ? <p className="ipc-auto-empty">No due inspections assigned to your account. Automatic plans generate them when production and trigger conditions match.</p> :
      <div className="ipc-auto-list">{due.map(row => <button key={row.inspection_result_id} type="button" onClick={() => openInspection(row.inspection_result_id)} disabled={busy} className={selected?.inspection_result_id===row.inspection_result_id?'active':''}>
        <b>{row.machine_name}</b><span>{row.template_name}</span><span>Due {new Date(row.due_at).toLocaleString()}</span><em>{Number(row.overdue_seconds)>0?'OVERDUE':'DUE'}</em>
      </button>)}</div>}
    {selected && <div className="ipc-auto-editor">
      <div className="ipc-auto-top"><h3>Record readings · {selected.machine_id}</h3><button type="button" onClick={()=>setSelected(null)}>Close</button></div>
      {Array.from({length: Number(selected.sample_size ?? 1)},(_,i)=>i+1).map(sample => <div key={sample} className="ipc-auto-sample"><h4>Sample {sample}</h4>
        {(selected.steps ?? []).map(step => {
          const key = keyFor(sample,step); const a=answers[key]??{};
          return <div className="ipc-auto-field" key={key}>
            <label htmlFor={'ipc-'+key}>{step.check_point} {step.is_mandatory?'*':''} <small>{step.value_type === 'NUMBER'?`Limits: ${step.lower_limit ?? '—'} to ${step.upper_limit ?? '—'}`:''}</small></label>
            {step.value_type === 'BOOLEAN'?<select id={'ipc-'+key} value={a.value===undefined?'':String(a.value)} onChange={e=>change(key,{value:e.target.value})}><option value="">Select</option><option value="true">Yes</option><option value="false">No</option></select>:
              <input id={'ipc-'+key} type={step.value_type==='NUMBER'?'number':'text'} step={step.value_type==='NUMBER'?'any':undefined} value={a.value??''} onChange={e=>change(key,{value:e.target.value})}/>}
            {step.value_type==='TEXT' && <select aria-label="Text assessment" value={a.assessment||'OK'} onChange={e=>change(key,{assessment:e.target.value})}><option value="OK">OK</option><option value="NOK">NOK</option></select>}
            <input aria-label={'Remarks for '+step.check_point} placeholder="Remarks (required for NOK)" value={a.remarks??''} onChange={e=>change(key,{remarks:e.target.value})}/>
          </div>;
        })}
      </div>)}
      <div className="ipc-auto-actions"><button type="button" onClick={()=>save(false)} disabled={busy}>Save draft</button><button type="button" onClick={()=>save(true)} disabled={busy}>Submit inspection</button></div>
    </div>}
  </section>;
}
