import React, { useEffect, useState } from 'react';
import { maintenanceScheduleApi as api } from '../api/maintenanceSchedule.service';
import {
  Drawer, Btn, FactGrid, StatusBadge, Timeline, Notice, SelectField, TextAreaField, DateTimeField, SwitchField, FormGrid,
  useAction, fmtDateTime, parseLocalInput, newKey, humanize,
} from '../../components';
import Checklist from './Checklist.jsx';
import { stateOf, techLabel, frequencyLabel, isAbnormal } from './workState.js';

const blankAnswers = (steps) => Object.fromEntries(steps.map((s) => [s.activity_template_step_id, { step_id: s.activity_template_step_id, result: '', value: '', remark: '' }]));

/**
 * One work order: facts, assignment, inspection (start → submit, or assisted entry by a manager) and saved history.
 * mode: 'my' (technician executes) | 'manage' (admin assigns / records on behalf / cancels)
 */
export default function WorkOrderDrawer({ job, mode, access, technicians, feedback, onClose, onChanged }) {
  const [run, busy] = useAction(feedback);
  const [loading, setLoading] = useState(false);
  const [steps, setSteps] = useState([]);
  const [answers, setAnswers] = useState({});
  const [attempts, setAttempts] = useState([]);
  const [execution, setExecution] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [technician, setTechnician] = useState('');
  const [cancelReason, setCancelReason] = useState(null);
  const [startTs, setStartTs] = useState('');
  const [endTs, setEndTs] = useState('');
  const [declared, setDeclared] = useState(false);
  const [status, setStatus] = useState('');
  const [version, setVersion] = useState(0);
  const [problem, setProblem] = useState('');

  const loadDetail = async (j) => {
    const [s, h] = await Promise.all([api.workOrderSteps(j.maintenance_id), api.checksheetHistory(j.maintenance_id)]);
    const list = Array.isArray(s) ? s : [];
    setSteps(list); setAnswers(blankAnswers(list));
    const at = h?.attempts || [];
    setAttempts(at);
    setExecution(at.find((x) => ['RUNNING', 'IN_PROGRESS'].includes(x.status)) || null);
  };

  useEffect(() => {
    if (!job) return;
    setRemarks(''); setCancelReason(null); setStartTs(''); setEndTs(''); setDeclared(false); setProblem('');
    setTechnician(job.assigned_to || ''); setStatus(job.status); setVersion(job.version_no);
    setLoading(true);
    loadDetail(job).catch((e) => feedback.fail(e)).finally(() => setLoading(false));
  }, [job?.maintenance_id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!job) return <Drawer show={false} onClose={onClose} title="" />;

  const open = ['PENDING', 'IN_PROGRESS'].includes(status);
  const mandatoryMissing = steps.some((s) => s.is_mandatory && !answers[s.activity_template_step_id]?.result);
  const checklist = steps.map((s) => answers[s.activity_template_step_id]).filter((a) => a?.result);
  const abnormal = steps.some((s) => isAbnormal(s, answers[s.activity_template_step_id]));
  const nokWithoutReason = checklist.some((a) => a.result === 'NOK' && !String(a.remark || '').trim());
  const technicianName = techLabel(technicians.find((t) => t.technician_id === job.assigned_to) || (job.assigned_to ? { technician_id: job.assigned_to } : null));

  const finish = (msg) => { feedback.ok(msg); onChanged(); onClose(); };

  const assign = async () => {
    if (await run(() => api.assign(job.maintenance_id, { technician_id: technician, version_no: version }), 'Technician assigned')) { onChanged(); onClose(); }
  };
  const cancel = async () => {
    if (!String(cancelReason || '').trim()) { setProblem('Enter a reason to cancel.'); return; }
    if (await run(() => api.cancel(job.maintenance_id, { reason: cancelReason }), 'Work order cancelled')) { onChanged(); onClose(); }
  };
  const start = async () => {
    const r = await run(() => api.start(job.maintenance_id, { idempotency_key: newKey('pm') }), 'Work started. Record each checkpoint, then submit.');
    if (r && r !== true) { setExecution(r); setStatus('IN_PROGRESS'); } else if (r) { await loadDetail(job); setStatus('IN_PROGRESS'); }
  };
  const validate = () => {
    if (!steps.length) return 'No checkpoints are configured for this work order.';
    if (mandatoryMissing) return 'Complete every mandatory checkpoint.';
    if (nokWithoutReason) return 'Enter a finding for each NOK checkpoint.';
    if (!remarks.trim()) return 'Enter the work performed / findings.';
    return '';
  };
  const submit = async () => {
    const msg = validate(); if (msg) { setProblem(msg); return; } setProblem('');
    const result = abnormal ? 'NOK' : 'OK';
    const r = await run(() => api.submit(job.maintenance_id, execution.execution_id, { result, remarks, checklist_results: checklist }));
    if (r) finish(result === 'OK' ? 'Maintenance completed.' : 'NOK recorded. The work order stays pending for re-inspection.');
  };
  const submitAssisted = async () => {
    let msg = validate();
    const s = parseLocalInput(startTs); const e = parseLocalInput(endTs);
    if (!msg && !job.assigned_to) msg = 'Assign a technician first.';
    if (!msg && !declared) msg = 'Confirm the declaration.';
    if (!msg && (!s || !e)) msg = 'Enter valid start and finish times.';
    if (!msg && e <= s) msg = 'Finish time must be after the start time (check AM/PM).';
    if (!msg && e.getTime() > Date.now()) msg = 'Finish time cannot be in the future.';
    if (msg) { setProblem(msg); return; } setProblem('');
    const result = abnormal ? 'NOK' : 'OK';
    const r = await run(() => api.completeAssisted(job.maintenance_id, {
      technician_id: job.assigned_to, version_no: version, idempotency_key: `assisted:${job.maintenance_id}:${newKey('a')}`,
      start_ts: s.toISOString(), end_ts: e.toISOString(), result, remarks, declaration: declared, checklist_results: checklist,
    }));
    if (r) finish(result === 'OK' ? 'Maintenance recorded and closed.' : 'NOK recorded. The work order stays pending.');
  };

  const canExecute = mode === 'my' && access?.execute && open;
  const canRecord = mode === 'manage' && access?.execute && status === 'PENDING';
  const canManage = mode === 'manage' && access?.config && status === 'PENDING';
  const showForm = (canExecute && execution) || canRecord;

  return (
    <Drawer show onClose={onClose} width={620} title={job.strategy_name} subtitle={`${job.machine_name} · Due ${fmtDateTime(job.due_date)}`}>
      <FactGrid cols={2} items={[
        ['Status', <StatusBadge key="s" value={stateOf({ ...job, status })} />],
        ['Technician', technicianName],
        ['Frequency', frequencyLabel(job)],
        ['Checklist', job.checksheet_name || 'PM inspection'],
      ]} />
      {problem && <Notice tone="bad" onClose={() => setProblem('')}>{problem}</Notice>}

      {canManage && (
        <>
          <div className="mx-subhead"><h3>Assignment</h3></div>
          <div className="mx-inline">
            <SelectField label="Technician" placeholder="Select technician" value={technician} onChange={setTechnician} options={technicians.map((t) => ({ value: t.technician_id, label: techLabel(t) }))} />
            <Btn variant="solid" disabled={busy || !technician} onClick={assign}>Assign</Btn>
          </div>
        </>
      )}

      {canExecute && !execution && (
        <>
          <div className="mx-subhead"><h3>Inspection</h3></div>
          {status === 'PENDING' ? (
            <>
              {!job.assigned_to && <Notice tone="warn">A technician must be assigned before work can start.</Notice>}
              <Btn variant="solid" disabled={busy || !job.assigned_to || loading || !steps.length} onClick={start}>Start work order</Btn>
              {!loading && !steps.length && <Notice tone="warn">No checkpoints are configured, so this work order cannot be executed.</Notice>}
            </>
          ) : <Notice tone="warn">Work is in progress but the running execution could not be found. Reopen this work order.</Notice>}
        </>
      )}

      {showForm && (
        <>
          <div className="mx-subhead"><h3>{canRecord ? 'Record inspection on behalf of technician' : 'Inspection'}</h3><span className="mx-muted">NOK needs a finding</span></div>
          <Checklist steps={steps} answers={answers} onChange={setAnswers} />
          <div style={{ height: 14 }} />
          {canRecord && (
            <FormGrid>
              <DateTimeField label="Work started" required value={startTs} onChange={setStartTs} />
              <DateTimeField label="Work finished" required value={endTs} onChange={setEndTs} />
            </FormGrid>
          )}
          <TextAreaField label="Work performed / findings" required value={remarks} onChange={setRemarks} />
          <p className={`mx-callout ${abnormal ? 'is-bad' : ''}`}>
            {abnormal ? 'Abnormal checkpoint(s) found — this will be saved as NOK and the order stays pending.' : 'No abnormal readings so far — this will be saved as OK.'}
          </p>
          {canRecord && <SwitchField label="I confirm the assigned technician physically performed this work." checked={declared} onChange={setDeclared} />}
          <div style={{ height: 12 }} />
          <Btn variant="solid" disabled={busy} onClick={canRecord ? submitAssisted : submit}>{busy ? 'Saving…' : canRecord ? 'Save inspection' : 'Submit result'}</Btn>
        </>
      )}

      <div className="mx-subhead"><h3>Saved inspection history</h3><span className="mx-muted">{attempts.length} attempt{attempts.length === 1 ? '' : 's'}</span></div>
      <Timeline empty={loading ? 'Loading…' : 'No inspection saved yet.'} items={attempts.map((h) => ({
        key: h.execution_id, tone: h.result === 'OK' ? 'ok' : h.result === 'NOK' ? 'bad' : 'info',
        title: `Attempt ${h.attempt_no} · ${humanize(h.result || h.status)}`,
        meta: `${fmtDateTime(h.completed_at || h.started_at || h.start_ts)} · ${technicianName}`,
        body: h.remarks || 'No remarks recorded',
      }))} />

      {canManage && (
        <>
          <div className="mx-subhead"><h3>Cancel</h3></div>
          {cancelReason === null ? <Btn onClick={() => setCancelReason('')}>Cancel this work order…</Btn> : (
            <>
              <TextAreaField label="Reason" required value={cancelReason} onChange={setCancelReason} />
              <div className="mx-inline"><Btn onClick={() => setCancelReason(null)}>Keep work order</Btn><Btn variant="danger" disabled={busy} onClick={cancel}>Confirm cancel</Btn></div>
            </>
          )}
        </>
      )}
    </Drawer>
  );
}
