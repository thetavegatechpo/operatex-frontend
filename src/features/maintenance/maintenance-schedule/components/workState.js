import { dayKey, todayKey } from '../../components';

export const isClosed = (j) => ['COMPLETED', 'CANCELLED'].includes(j.status);

/** Display state of a work order in plant time. */
export const stateOf = (j) => {
  if (j.status === 'COMPLETED' || j.status === 'CANCELLED') return j.status;
  const d = dayKey(j.due_date);
  if (d < todayKey()) return 'OVERDUE';
  if (j.status === 'IN_PROGRESS') return 'IN_PROGRESS';
  return d === todayKey() ? 'DUE' : 'UPCOMING';
};

export const techLabel = (t) => (t ? t.technician_name || t.full_name || t.name || t.employee_code || `Technician ${String(t.technician_id || '').slice(0, 8)}` : 'Not assigned');

export const frequencyLabel = (o) => {
  if (!o.frequency_unit) return String(o.trigger_type || '').replace(/_/g, ' ');
  const named = o.trigger_type === 'TIME' ? { DAY: 'Daily', WEEK: 'Weekly', MONTH: 'Monthly' }[o.frequency_unit] : null;
  return `${named || o.trigger_type} · every ${o.frequency_value} ${o.frequency_unit}`;
};

/** A checkpoint is abnormal when NOK or when the reading breaks its limits / expected value. */
export const isAbnormal = (step, a) => {
  if (!a) return false;
  if (a.result === 'NOK') return true;
  const type = String(step.value_type || '').toUpperCase();
  if (a.value === '' || a.value === undefined || a.value === null) return false;
  if (type.includes('NUM')) {
    const n = Number(a.value);
    return !Number.isFinite(n) || (step.lower_limit != null && n < Number(step.lower_limit)) || (step.upper_limit != null && n > Number(step.upper_limit));
  }
  if (type.includes('BOOL') && step.expected_boolean != null) return String(a.value) !== String(step.expected_boolean);
  return false;
};
