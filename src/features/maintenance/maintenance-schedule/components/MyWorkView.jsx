import React from 'react';
import { KpiRow, Section, CardGrid, EmptyState, WeekStrip, dayKey, todayKey, dayLabel } from '../../components';
import WorkCard from './WorkCard.jsx';
import { isClosed, stateOf } from './workState.js';

export const markTone = (j) => ({ COMPLETED: 'ok', OVERDUE: 'bad', DUE: 'warn', IN_PROGRESS: 'info' }[stateOf(j)] || 'mute');

/** Technician view: this week at a glance, then everything due or overdue. */
export default function MyWorkView({ jobs, day, setDay, technicians, onOpen, canExecute }) {
  const today = todayKey();
  const open = jobs.filter((j) => !isClosed(j));
  const daily = jobs.filter((j) => dayKey(j.due_date) === day && !isClosed(j));
  const backlog = open.filter((j) => dayKey(j.due_date) <= today);
  const cards = [...new Map([...backlog, ...daily].map((j) => [j.maintenance_id, j])).values()];

  return (
    <div className="mx-stack">
      {!canExecute && <p className="mx-callout">Execution is available to authorised maintenance users. Contact an administrator if this is unexpected.</p>}
      <KpiRow items={[
        { label: 'Due today', value: open.filter((j) => dayKey(j.due_date) === today).length, tone: 'warn' },
        { label: 'Overdue', value: open.filter((j) => dayKey(j.due_date) < today).length, tone: 'bad' },
        { label: 'Completed', value: jobs.filter((j) => j.status === 'COMPLETED').length, tone: 'ok' },
      ]} />
      <Section title="This week" subtitle="Select a day to see its work orders" >
        <WeekStrip day={day} today={today} onSelect={setDay} marksFor={(k) => jobs.filter((j) => dayKey(j.due_date) === k).map(markTone)} />
      </Section>
      <Section title={day === today ? 'My work today' : `My work · ${dayLabel(day)}`} subtitle={`${cards.length} work order${cards.length === 1 ? '' : 's'} including overdue backlog`} flush>
        {cards.length ? (
          <CardGrid>{cards.map((j) => <WorkCard key={j.maintenance_id} job={j} technicians={technicians} onOpen={() => onOpen(j)} />)}</CardGrid>
        ) : <EmptyState title="Nothing to do for this day" hint="Overdue jobs stay visible until they are resolved." />}
      </Section>
    </div>
  );
}
