import React, { useEffect, useState } from 'react';
import replacement from '../api/toolReplacement.service.js';
import {
  FormDrawer, FormGrid, SelectField, TextAreaField, Notice, FactGrid, StatusBadge, LifeBar, errText, fmtNum,
} from '../../components';

/** Step 2 of the flow: request replacement of the selected installed tool. */
export default function RequestDrawer({ show, tool, toolLabel, company, reasons, busy, onClose, onSubmit }) {
  const [reason, setReason] = useState('');
  const [trigger, setTrigger] = useState('MANUAL');
  const [mode, setMode] = useState('SELECTED');
  const [approver, setApprover] = useState('');
  const [remarks, setRemarks] = useState('');
  const [readiness, setReadiness] = useState(null);
  const [problem, setProblem] = useState('');

  const loadReadiness = async (t, trig) => {
    setReadiness(null); setApprover('');
    try {
      const res = await replacement.getEligibleReplacementApprovers({ company_id: company, machine_id: t.machine_id, tool_id: t.tool_id, tool_number: t.tool_number, change_trigger: trig });
      const d = res?.data?.data ?? res?.data ?? res;
      setReadiness(d);
      setMode(d?.workflow?.allow_self_approval && d?.self_eligible ? 'SELF' : 'SELECTED');
      setProblem('');
    } catch (e) { setProblem(`Replacement is not ready: ${errText(e)}`); }
  };

  useEffect(() => {
    if (!show || !tool) return;
    const trig = tool.life_status === 'CRITICAL' ? 'LIFE_EXPIRED' : 'MANUAL';
    setReason(''); setRemarks(''); setTrigger(trig); setMode('SELECTED'); setApprover(''); setProblem('');
    if (!tool.tool_number) { setReadiness(null); setProblem('This tool has no CNC slot. A replacement needs an identified slot — correct the installation in Tool Life Monitoring first.'); return; }
    loadReadiness(tool, trig);
  }, [show, tool?.tool_life_result_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const blocked = !readiness || readiness.authorization_required === false || !tool?.tool_number;
  const submit = () => {
    if (readiness.authorization_required === false) { setProblem('The configured rule does not support the required approval workflow. Ask your administrator to review it.'); return; }
    if (mode === 'SELECTED' && !approver) { setProblem('Select an eligible approver.'); return; }
    if (mode === 'SELF' && !readiness.self_eligible) { setProblem('Sign in as an authorised Maintenance member to use self-approval.'); return; }
    const body = { company_id: company, machine_id: tool.machine_id, tool_id: tool.tool_id, tool_number: tool.tool_number, replacement_reason_id: reason, change_trigger: trigger, approval_mode: mode, remarks: remarks.trim() || null };
    if (mode === 'SELECTED') body.selected_approver_user_id = Number(approver);
    onSubmit(body);
  };

  return (
    <FormDrawer show={show} width={560} title="Request tool replacement" subtitle={tool ? `${toolLabel} · Slot ${tool.tool_number || '—'}` : ''} busy={busy} submitDisabled={blocked || !reason} onClose={onClose} onSubmit={submit} submitLabel="Submit request">
      {tool && (
        <>
          <FactGrid cols={2} items={[['Condition', <StatusBadge key="s" value={tool.life_status} />], ['Remaining life', fmtNum(tool.remaining_life)]]} />
          <LifeBar used={tool.total_used} max={tool.max_life_count} status={tool.life_status} />
        </>
      )}
      <FormGrid>
        <SelectField label="Reason" required placeholder="Select reason" value={reason} onChange={setReason} options={reasons.map((r) => ({ value: r.replacement_reason_id, label: r.reason_name }))} />
        <SelectField label="Trigger" value={trigger} onChange={(t) => { setTrigger(t); loadReadiness(tool, t); }}
          options={[{ value: 'MANUAL', label: 'Manual replacement' }, ...(tool?.life_status === 'CRITICAL' ? [{ value: 'LIFE_EXPIRED', label: 'Tool life expired' }] : [])]} />
        <SelectField label="Approval" value={mode} onChange={setMode}
          options={[{ value: 'SELECTED', label: 'Choose an approver' }, ...(readiness?.workflow?.allow_self_approval ? [{ value: 'SELF', label: 'Maintenance self-approval' }] : [])]} />
        {mode === 'SELECTED' && (
          <SelectField label="Approver" required placeholder="Select eligible approver" value={approver} onChange={setApprover}
            options={(readiness?.approvers || []).map((a) => ({ value: a.user_id, label: `${a.username || a.employee_code || `User ${a.user_id}`}${a.role_name ? ` (${a.role_name})` : ''}` }))} />
        )}
        <TextAreaField label="Remarks" span={2} rows={2} value={remarks} onChange={setRemarks} placeholder="Why is the tool being replaced?" />
      </FormGrid>
      {problem && <Notice tone="bad">{problem}</Notice>}
      <Notice tone="info">A request does not reset Tool Life. Only an authorised, successful execution creates a new lifecycle.</Notice>
    </FormDrawer>
  );
}
