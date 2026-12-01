import { toLocalInput, todayInput } from '../../components';

/**
 * Closing a breakdown is allowed. Flip to true to lock the "Close breakdown" step until a
 * permission-checked backend approval workflow exists (the server must enforce it too).
 */
export const CLOSURE_APPROVAL_LOCK = false;

export const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
export const SEVERITIES = ['MINOR', 'MAJOR', 'CRITICAL'];

export const emptyFilters = {
  company_id: '', plant_id: '', line_id: '', machine_id: '', shift_id: '', breakdown_reason_id: '', technician_id: '',
  status: '', business_date: '', from_date: '', to_date: '', limit: 100, offset: 0,
};

export const breakdownInitial = () => ({
  company_id: '', plant_id: '', line_id: '', machine_id: '', shift_id: '', business_date: todayInput(), breakdown_start_ts: toLocalInput(),
  breakdown_reason_id: '', status: 'OPEN', breakdown_location: '', breakdown_reason_detail: '', problem_area: '', physical_phenomenon: '',
  technician_id: '', responsibility: '', remark: '', priority: 'HIGH', severity: 'MAJOR', source_system: 'OPERATEX_UI',
});
export const reasonInitial = () => ({
  company_id: '', reason_code: '', reason_name: '', category: 'MECHANICAL', description: '', is_planned: false,
  affects_availability: true, default_priority: 'HIGH', default_severity: 'MAJOR', status: 'ACTIVE',
});
export const technicianInitial = () => ({
  company_id: '', plant_id: '', technician_code: '', technician_name: '', skill_category: 'MECHANICAL', responsibility: '',
  mobile_no: '', email: '', escalation_rank: 1, status: 'ACTIVE',
});
export const escalationInitial = () => ({
  company_id: '', plant_id: '', line_id: '', machine_id: '', breakdown_reason_id: '', severity: 'MAJOR', escalation_level: 1,
  threshold_min: 15, repeat_interval_min: 30, technician_id: '', responsibility: '', notification_channels: ['IN_APP'],
  threshold_basis: 'BREAKDOWN_START', is_active: true,
});
export const actionInitial = () => ({
  action: 'ACKNOWLEDGE', technician_id: '', responsibility: '', diagnosis: '', action_taken: '', root_cause: '',
  restored_ts: '', production_resumed_ts: '', breakdown_end_ts: '', reason: '', remark: '',
});

/** Fields each workflow action needs. */
export const actionFields = {
  ACKNOWLEDGE: [], ASSIGN_TECHNICIAN: ['technician_id', 'responsibility'], START_REPAIR: [], ADD_DIAGNOSIS: ['diagnosis'],
  ADD_ACTION: ['action_taken'], ADD_ROOT_CAUSE: ['root_cause'], RESTORE_MACHINE: ['restored_ts'],
  VERIFY_PRODUCTION: ['production_resumed_ts'], CLOSE_BREAKDOWN: ['breakdown_end_ts'], ESCALATE: [], REOPEN_BREAKDOWN: ['reason'],
};

export const workflowSteps = [
  { key: 'ACKNOWLEDGE', label: 'Acknowledge' },
  { key: 'ASSIGN_TECHNICIAN', label: 'Assign' },
  { key: 'START_REPAIR', label: 'Repair' },
  { key: 'ADD_DIAGNOSIS', label: 'Diagnosis' },
  { key: 'ADD_ACTION', label: 'Action' },
  { key: 'ADD_ROOT_CAUSE', label: 'Root cause' },
  { key: 'RESTORE_MACHINE', label: 'Restore' },
  { key: 'VERIFY_PRODUCTION', label: 'Verify' },
  { key: 'CLOSE_BREAKDOWN', label: 'Close' },
];

export const same = (a, b) => String(a ?? '') === String(b ?? '');
export const idOf = (row, key) => row?.[key] ?? '';
export const labelOf = (row, name, code, id) => row?.[name] ?? row?.[code] ?? row?.[id] ?? '-';
