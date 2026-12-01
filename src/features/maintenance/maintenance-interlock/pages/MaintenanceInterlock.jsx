import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { interlockApi as api } from '../api/maintenance-interlock.service';
import {
  MaintPage, RefreshButton, KpiRow, Tabs, Section, Notice, FilterBar, FilterSelect, SearchBox, Btn, PlusIcon, DataTable, Cell,
  StatusBadge, ChipBtn, EvidenceDrawer, EmptyState, useFeedback, useAction, fmtDateTime, humanize, matchesText,
} from '../../components';
import { PolicyDrawer } from '../components';

const TABS = [
  { value: 'attention', label: 'Maintenance attention' },
  { value: 'policies', label: 'Rules' },
  { value: 'events', label: 'Decision history' },
  { value: 'commands', label: 'Command audit' },
];

export default function MaintenanceInterlock() {
  const feedback = useFeedback();
  const [run, busy] = useAction(feedback);
  const [tab, setTab] = useState('attention');
  const [loading, setLoading] = useState(true);
  const [access, setAccess] = useState(null);
  const [data, setData] = useState(null);
  const [events, setEvents] = useState([]);
  const [commands, setCommands] = useState([]);
  const [mappings, setMappings] = useState([]);
  const [machineFilter, setMachineFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [adding, setAdding] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const a = await api.access();
      setAccess(a);
      if (!a.view) throw new Error('Your account does not have maintenance:interlock:view permission.');
      setData(await api.dashboard());
      const [cm, ev, cmd] = await Promise.all([
        api.mappings(),
        a.report ? api.events({ limit: 200 }) : Promise.resolve([]),
        a.report ? api.commands({ limit: 200 }) : Promise.resolve([]),
      ]);
      setMappings(cm); setEvents(ev); setCommands(cmd);
    } catch (e) { feedback.fail(e); } finally { setLoading(false); }
  }, [feedback.fail]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { reload(); }, [reload]);

  const machines = data?.machines || [];
  const byMachine = (x) => !machineFilter || x.machine_id === machineFilter;
  const schedule = useMemo(() => (data?.maintenance || []).filter((x) => byMachine(x) && matchesText(x, search, ['machine_code', 'machine_name', 'strategy_name', 'status'])), [data, machineFilter, search]); // eslint-disable-line
  const policies = useMemo(() => (data?.policies || []).filter((x) => byMachine(x) && matchesText(x, search, ['rule_code', 'rule_name', 'machine_name', 'source_module'])), [data, machineFilter, search]); // eslint-disable-line
  const eventRows = useMemo(() => events.filter(byMachine), [events, machineFilter]); // eslint-disable-line
  const commandRows = useMemo(() => commands.filter(byMachine), [commands, machineFilter]); // eslint-disable-line
  const overdue = (s) => new Date(s.due_date) < Date.now();

  const toggle = (p, field) => run(async () => { await api.updatePolicy(p.interlock_rule_id, { [field]: !p[field] }); await reload(); }, 'Configuration updated. No PLC state was changed.');
  const savePolicy = async (form) => {
    const ok = await run(() => api.createPolicy({ ...form, scope_ref: form.interlock_scope === 'MACHINE' ? undefined : form.scope_ref || null, machine_id: form.machine_id || null }), 'Interlock policy saved');
    if (ok) { setAdding(false); await reload(); setTab('policies'); }
  };

  const s = data?.summary || {};
  const filters = (
    <FilterBar summary="Read-only evidence">
      <FilterSelect label="Machine" value={machineFilter} onChange={setMachineFilter} placeholder="All machines" options={machines.map((m) => ({ value: m.machine_id, label: `${m.machine_name} (${m.machine_code})` }))} />
      {(tab === 'attention' || tab === 'policies') && <SearchBox value={search} onChange={setSearch} placeholder="Search machine, strategy, rule…" />}
    </FilterBar>
  );
  const needReport = <EmptyState title="Report permission required" hint="Ask an administrator for interlock report access." />;

  return (
    <MaintPage
      title="Maintenance Interlock" subtitle="Maintenance obligations, interlock rules, decisions and command audit"
      feedback={feedback} actions={<RefreshButton onClick={reload} loading={loading} />}
    >
      <Notice tone="warn" title="PLC clearance is not verified.">
        Recorded BLOCK / ALLOW decisions are historical evidence. This screen never sends BLOCK or RELEASE commands and never authorises a machine start.
      </Notice>
      <KpiRow items={[
        { label: 'Active rules', value: s.active_policies ?? '—', tone: 'ok' },
        { label: 'Overdue maintenance', value: s.overdue_maintenance ?? '—', tone: 'bad' },
        { label: 'Recorded blocks', value: s.recorded_blocks ?? '—', tone: 'warn' },
        { label: 'Commands awaiting ACK', value: s.commands_awaiting_ack ?? '—', tone: 'info' },
        { label: 'Failed / timed out', value: s.failed_commands ?? '—', tone: 'bad' },
      ]} />
      <Tabs value={tab} onChange={setTab} options={TABS} />

      {tab === 'attention' && (
        <Section title="Maintenance attention queue" subtitle="Overdue maintenance is a risk indicator, not proof of an active interlock." filters={filters} flush>
          <DataTable loading={loading} rows={schedule} rowKey="maintenance_id" pageSize={12} empty="No active maintenance obligations match these filters" columns={[
            { key: 'machine_name', label: 'Machine', render: (x) => <Cell main={x.machine_name} sub={x.machine_code} /> },
            { key: 'strategy_name', label: 'Strategy', render: (x) => <Cell main={x.strategy_name} sub={x.strategy_code} /> },
            { key: 'trigger_type', label: 'Trigger', render: (x) => humanize(x.trigger_type) },
            { key: 'due_date', label: 'Due', render: (x) => <Cell main={fmtDateTime(x.due_date)} sub={overdue(x) ? 'Overdue' : null} /> },
            { key: 'status', label: 'Work order', render: (x) => <StatusBadge value={overdue(x) && !['COMPLETED', 'CANCELLED'].includes(x.status) ? 'OVERDUE' : x.status} /> },
            { key: 'execution_count', label: 'Executions', render: (x) => <span className="kit-num">{x.execution_count}</span> },
          ]} />
        </Section>
      )}

      {tab === 'policies' && (
        <Section
          title="Interlock rules" subtitle="Existing rule engine → interlock configuration" filters={filters} flush
          actions={access?.config && <Btn variant="solid" icon={<PlusIcon />} onClick={() => setAdding(true)}>Add rule</Btn>}
        >
          <DataTable loading={loading} rows={policies} rowKey="interlock_rule_id" pageSize={12} empty="No interlock rules found" emptyHint="Select an existing active rule to configure the first one." columns={[
            { key: 'rule_name', label: 'Rule', render: (p) => <Cell main={p.rule_name} sub={`${p.source_module} · ${p.rule_code}`} /> },
            { key: 'machine_name', label: 'Machine / scope', render: (p) => <Cell main={p.machine_name || humanize(p.interlock_scope)} sub={p.scope_ref} /> },
            { key: 'is_active', label: 'State', render: (p) => <StatusBadge value={p.is_active ? 'ACTIVE' : 'INACTIVE'} /> },
            { key: 'blocking_enabled', label: 'Blocking', render: (p) => (p.blocking_enabled ? 'Yes' : 'No') },
            { key: 'bypass_allowed', label: 'Bypass', render: (p) => (p.bypass_allowed ? 'Allowed' : 'No') },
          ]} actions={(p) => (access?.config ? (
            <>
              <ChipBtn disabled={busy} onClick={() => toggle(p, 'is_active')}>{p.is_active ? 'Disable' : 'Enable'}</ChipBtn>
              <ChipBtn disabled={busy || p.bypass_allowed} onClick={() => toggle(p, 'blocking_enabled')}>{p.blocking_enabled ? 'Stop blocking' : 'Enable blocking'}</ChipBtn>
            </>
          ) : <span className="mx-muted">Read only</span>)} />
        </Section>
      )}

      {tab === 'events' && (
        <Section title="Decision history" subtitle="Append-only evidence of interlock decisions" filters={filters} flush>
          {!access?.report ? needReport : (
            <DataTable loading={loading} rows={eventRows} rowKey="interlock_event_id" pageSize={15} empty="No decisions recorded for this selection" columns={[
              { key: 'decided_at', label: 'Time', render: (e) => fmtDateTime(e.decided_at) },
              { key: 'machine_name', label: 'Machine / scope', render: (e) => <Cell main={e.machine_name || e.scope_ref} sub={e.scope_type} /> },
              { key: 'decision', label: 'Decision', render: (e) => <StatusBadge value={e.decision} /> },
              { key: 'reason_code', label: 'Reason', render: (e) => humanize(e.reason_code) || '—' },
            ]} actions={(e) => <ChipBtn onClick={() => setSelected(e)}>Evidence</ChipBtn>} />
          )}
        </Section>
      )}

      {tab === 'commands' && (
        <div className="mx-stack">
          <Section title="Machine command audit" subtitle="Requested, sent, acknowledged or failed — no send actions here" filters={filters} flush>
            {!access?.report ? needReport : (
              <DataTable loading={loading} rows={commandRows} rowKey="command_event_id" pageSize={15} empty="No machine command records" columns={[
                { key: 'requested_at', label: 'Requested', render: (c) => fmtDateTime(c.requested_at) },
                { key: 'machine_name', label: 'Machine', render: (c) => c.machine_name || c.scope_ref },
                { key: 'command_type', label: 'Command', render: (c) => <StatusBadge value={c.command_type} /> },
                { key: 'status', label: 'Delivery', render: (c) => <StatusBadge value={c.status} /> },
                { key: 'acknowledged_at', label: 'ACK', render: (c) => fmtDateTime(c.acknowledged_at) },
              ]} actions={(c) => <ChipBtn onClick={() => setSelected(c)}>Evidence</ChipBtn>} />
            )}
          </Section>
          {access?.report && (
            <Section title="Configured command mappings" subtitle={`${mappings.length} mapping${mappings.length === 1 ? '' : 's'}`} flush>
              <DataTable rows={mappings} rowKey="command_mapping_id" pageSize={10} empty="No command mappings configured" columns={[
                { key: 'machine_name', label: 'Machine' },
                { key: 'command_type', label: 'Command', render: (m) => humanize(m.command_type) },
                { key: 'signal_mapping_ref', label: 'Signal' },
                { key: 'is_active', label: 'State', render: (m) => <StatusBadge value={m.is_active ? 'ACTIVE' : 'INACTIVE'} /> },
                { key: 'ack_required', label: 'ACK', render: (m) => (m.ack_required ? 'Required' : 'Optional') },
              ]} />
            </Section>
          )}
        </div>
      )}

      <EvidenceDrawer record={selected} onClose={() => setSelected(null)} />
      <PolicyDrawer show={adding} rules={data?.rules || []} machines={machines} busy={busy} onClose={() => setAdding(false)} onSave={savePolicy} />
    </MaintPage>
  );
}
