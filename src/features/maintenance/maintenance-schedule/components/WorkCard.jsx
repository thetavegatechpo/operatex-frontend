import React from 'react';
import { RecordCard, Btn, fmtDateTime } from '../../components';
import { stateOf, techLabel, frequencyLabel } from './workState.js';

export default function WorkCard({ job, technicians, onOpen }) {
  const tech = technicians.find((t) => t.technician_id === job.assigned_to);
  return (
    <RecordCard
      title={job.strategy_name} subtitle={`${job.machine_name} · ${job.strategy_code || 'PM'}`} status={stateOf(job)}
      lines={[`Due ${fmtDateTime(job.due_date)}`, frequencyLabel(job), `Checklist: ${job.checksheet_name || 'PM inspection'}`]}
      footer={job.assigned_to ? techLabel(tech || { technician_id: job.assigned_to }) : 'Unassigned'}
      action={<Btn variant={job.status === 'COMPLETED' ? 'ghost' : 'solid'} onClick={onOpen}>{job.status === 'COMPLETED' ? 'View history' : 'Open'}</Btn>}
    />
  );
}
