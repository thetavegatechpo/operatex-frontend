import React from 'react';
import { TextField } from '../../components';
import { isAbnormal } from './workState.js';

const kind = (s) => String(s.value_type || 'TEXT').toUpperCase();

/** Inspection checkpoints. `answers` is keyed by activity_template_step_id. */
export default function Checklist({ steps, answers, onChange, disabled }) {
  const set = (s, patch) => onChange({ ...answers, [s.activity_template_step_id]: { ...answers[s.activity_template_step_id], ...patch } });
  return (
    <div className="mx-checklist">
      {steps.map((s, i) => {
        const a = answers[s.activity_template_step_id] || {};
        const nok = isAbnormal(s, a);
        return (
          <div key={s.activity_template_step_id} className={`mx-check ${nok ? 'is-nok' : ''}`}>
            <div className="mx-check__title">
              <b>{i + 1}. {s.check_point || s.step_name || 'Checkpoint'}{s.is_mandatory ? ' *' : ''}</b>
              {(s.specification || s.unit) && <small>{s.specification} {s.unit ? `(${s.unit})` : ''}</small>}
            </div>
            <div className="mx-check__row">
              <div className="mx-result" role="group" aria-label="Result">
                <button type="button" disabled={disabled} className={a.result === 'OK' ? 'is-ok' : ''} onClick={() => set(s, { result: 'OK' })}>OK</button>
                <button type="button" disabled={disabled} className={a.result === 'NOK' ? 'is-nok' : ''} onClick={() => set(s, { result: 'NOK' })}>NOK</button>
              </div>
              {kind(s).includes('BOOL') ? (
                <select className="kit-input" disabled={disabled} value={a.value ?? ''} onChange={(e) => set(s, { value: e.target.value })}>
                  <option value="">Reading</option><option value="true">Yes</option><option value="false">No</option>
                </select>
              ) : (
                <input className="kit-input" disabled={disabled} type={kind(s).includes('NUM') ? 'number' : 'text'} step="any" placeholder={s.unit ? `Reading (${s.unit})` : 'Reading'} value={a.value ?? ''} onChange={(e) => set(s, { value: e.target.value })} />
              )}
            </div>
            {(a.result === 'NOK' || a.remark) && (
              <TextField placeholder="Finding / reason for NOK" required={a.result === 'NOK'} disabled={disabled} value={a.remark || ''} onChange={(v) => set(s, { remark: v })} />
            )}
          </div>
        );
      })}
    </div>
  );
}
