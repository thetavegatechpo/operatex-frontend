import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { maintenanceScheduleApi as api } from '../api/maintenanceSchedule.service';
import {
  KpiRow, Tabs, Section, FilterBar, FilterSelect, Btn, PlusIcon, DataTable, Pager, Cell, StatusBadge, ChipBtn, CardGrid, EmptyState,
  WeekStrip, useAction, useAutoRefresh, arr, fmtDateTime, dayKey, todayKey, dayLabel,
} from '../../components';
import WorkCard from './WorkCard.jsx';
import RuleDrawer from './RuleDrawer.jsx';
import { markTone } from './MyWorkView.jsx';
import { stateOf, techLabel, frequencyLabel } from './workState.js';

const TABS = [
  { value: 'orders', label: 'Work orders' },
  { value: 'calendar', label: 'Calendar' },
  { value: 'rules', label: 'Schedule rules' },
];
const FREQUENCY = [['ALL', 'All frequencies'], ['DAY', 'Daily'], ['WEEK', 'Weekly'], ['MONTH', 'Monthly'], ['HOUR', 'Runtime'], ['CYCLE', 'Cycles']].map(([value, label]) => ({ value, label }));
const PERIOD = [['DUE', 'Due now + backlog'], ['TODAY', 'Scheduled today'], ['OVERDUE', 'Overdue'], ['UPCOMING', 'Upcoming'], ['ALL', 'All dates']].map(([value, label]) => ({ value, label }));
const PAGE = 20;

/** Admin view: server-paged work orders, calendar and schedule rules. */
export default function ManageView({ access, lookups, weekJobs, day, setDay, feedback, onOpen, version }) {
  const [run, busy] = useAction(feedback);
  const [tab, setTab] = useState('orders');
  const [filter, setFilter] = useState({ status: '', machine_id: '', frequency: 'ALL', period: 'DUE' });
  const [page, setPage] = useState(1);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [coverage, setCoverage] = useState(null);
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(false);
  const [ruleEditor, setRuleEditor] = useState({ open: false, rule: null });
  const technicians = lookups.technicians || [];

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [o, d, c, r] = await Promise.all([api.workOrders({ ...filter, limit: PAGE, page }), api.dashboard(), api.coverage(), api.rules()]);
      setOrders(arr(o)); setStats(d); setCoverage(c); setRules(arr(r));
    } catch (e) { feedback.fail(e); } finally { setLoading(false); }
  }, [filter, page, feedback.fail]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load, version]);
  useAutoRefresh(load, 60000);

  const machines = useMemo(() => [...new Map((lookups.strategies || []).map((x) => [x.machine_id, x])).values()].map((x) => ({ value: x.machine_id, label: x.machine_name })), [lookups]);
  const set = (k) => (v) => { setPage(1); setFilter((f) => ({ ...f, [k]: v })); };
  const count = (s) => stats?.by_status?.find((x) => x.status === s)?.count ?? 0;
  const today = todayKey();

  const generate = async () => {
    const r = await run(() => api.generate({ limit: 200 }));
    if (r && r !== true) { feedback.ok(`${r.created} new work order(s) created.${r.created === 0 ? ' No eligible unscheduled events matched an active rule.' : ''}${r.more_possible ? ' More may remain — run again.' : ''}`); load(); }
  };
  const saveRule = async (payload) => {
    const id = ruleEditor.rule?.schedule_rule_id;
    if (await run(() => (id ? api.reviseRule(id, payload) : api.createRule(payload)), 'Rule saved — activate it to use it')) { setRuleEditor({ open: false, rule: null }); load(); }
  };
  const toggleRule = (r) => run(async () => { await api.toggleRule(r.schedule_rule_id, !r.is_active); await load(); }, 'Rule status updated');
  const dayJobs = weekJobs.filter((j) => dayKey(j.due_date) === day);

  return (
    <div className="mx-stack">
      <KpiRow items={[
        { label: 'Open', value: stats?.open ?? '—', tone: 'info' },
        { label: 'Overdue', value: stats?.overdue ?? '—', tone: 'bad' },
        { label: 'Pending', value: count('PENDING'), tone: 'warn' },
        { label: 'Completed', value: count('COMPLETED'), tone: 'ok' },
      ]} />
      <Tabs value={tab} onChange={setTab} options={TABS} />

      {tab === 'orders' && (
        <Section
          title="Work orders" subtitle="Due and overdue maintenance, with technician assignment" flush
          actions={access?.config && <Btn variant="solid" disabled={busy} onClick={generate}>Generate due work</Btn>}
          filters={(
            <FilterBar summary={`Page ${page}`}>
              <FilterSelect label="Frequency" value={filter.frequency} onChange={set('frequency')} placeholder={false} options={FREQUENCY} />
              <FilterSelect label="Due" value={filter.period} onChange={set('period')} placeholder={false} options={PERIOD} />
              <FilterSelect label="Status" value={filter.status} onChange={set('status')} options={['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']} />
              <FilterSelect label="Machine" value={filter.machine_id} onChange={set('machine_id')} options={machines} />
            </FilterBar>
          )}
        >
          <DataTable loading={loading && !orders.length} rows={orders} rowKey="maintenance_id" empty="No work orders match these filters" emptyHint="Check the coverage numbers in Schedule rules, then generate due work." columns={[
            { key: 'machine_name', label: 'Machine / strategy', render: (o) => <Cell main={o.machine_name} sub={o.strategy_name} /> },
            { key: 'due_date', label: 'Due', render: (o) => fmtDateTime(o.due_date) },
            { key: 'frequency', label: 'Frequency', render: (o) => frequencyLabel(o) },
            { key: 'checksheet_name', label: 'Checklist', render: (o) => o.checksheet_name || 'PM inspection' },
            { key: 'assigned_to', label: 'Technician', render: (o) => (o.assigned_to ? techLabel(technicians.find((t) => t.technician_id === o.assigned_to) || { technician_id: o.assigned_to }) : 'Unassigned') },
            { key: 'status', label: 'State', render: (o) => <StatusBadge value={stateOf(o)} /> },
          ]} actions={(o) => <ChipBtn onClick={() => onOpen(o)}>{o.status === 'COMPLETED' ? 'View' : 'Open'}</ChipBtn>} />
          <Pager page={page} pages={orders.length < PAGE ? page : page + 1} total={orders.length} onChange={setPage} />
        </Section>
      )}

      {tab === 'calendar' && (
        <>
          <Section title="Week" subtitle="Generated work orders by due date">
            <WeekStrip day={day} today={today} onSelect={setDay} marksFor={(k) => weekJobs.filter((j) => dayKey(j.due_date) === k).map(markTone)} />
          </Section>
          <Section title={`Scheduled · ${dayLabel(day)}`} subtitle={`${dayJobs.length} work order${dayJobs.length === 1 ? '' : 's'}`} flush>
            {dayJobs.length ? <CardGrid>{dayJobs.map((j) => <WorkCard key={j.maintenance_id} job={j} technicians={technicians} onOpen={() => onOpen(j)} />)}</CardGrid> : <EmptyState title="No work scheduled for this day" />}
          </Section>
        </>
      )}

      {tab === 'rules' && (
        <>
          <KpiRow items={[
            { label: 'PM due events', value: coverage?.total_due ?? '—' },
            { label: 'Already scheduled', value: coverage?.already_scheduled ?? '—', tone: 'ok' },
            { label: 'Ready to generate', value: coverage?.eligible_now ?? '—', tone: 'info' },
            { label: 'No matching rule', value: coverage?.without_matching_rule ?? '—', tone: 'warn' },
          ]} />
          {coverage?.without_matching_rule > 0 && (
            <p className="mx-callout">Some due events are outside every active rule&apos;s effective period, or have no active rule. Old events are not converted automatically when a rule is added later.</p>
          )}
          <Section
            title="Schedule rules" subtitle="Which strategies generate work orders" flush
            actions={access?.config && <Btn variant="solid" icon={<PlusIcon />} onClick={() => setRuleEditor({ open: true, rule: null })}>New rule</Btn>}
          >
            <DataTable rows={rules} rowKey="schedule_rule_id" pageSize={10} empty="No schedule rules yet" columns={[
              { key: 'rule_code', label: 'Rule', render: (r) => <Cell main={r.rule_code} sub={r.strategy_name} /> },
              { key: 'version_no', label: 'Rev.', render: (r) => `v${r.version_no}` },
              { key: 'due_grace_minutes', label: 'Grace', render: (r) => `${r.due_grace_minutes} min` },
              { key: 'is_active', label: 'State', render: (r) => <StatusBadge value={r.is_active ? 'ACTIVE' : 'SUSPENDED'} /> },
            ]} actions={(r) => access?.config && (
              <>
                <ChipBtn onClick={() => setRuleEditor({ open: true, rule: r })}>Revise</ChipBtn>
                <ChipBtn disabled={busy} tone={r.is_active ? 'danger' : undefined} onClick={() => toggleRule(r)}>{r.is_active ? 'Suspend' : 'Activate'}</ChipBtn>
              </>
            )} />
          </Section>
        </>
      )}

      <RuleDrawer show={ruleEditor.open} rule={ruleEditor.rule} strategies={lookups.strategies || []} busy={busy} onClose={() => setRuleEditor({ open: false, rule: null })} onSave={saveRule} />
    </div>
  );
}
