import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../../../shared/api/client.js';
import {
  createBreakdownMaster, createEscalationConfig, deactivateBreakdownMaster, deactivateEscalationConfig, executeBreakdownAction,
  exportBreakdownReport, getBreakdownById, getBreakdownDashboard, getBreakdownMaster, getBreakdownReport, getBreakdownRuntime,
  getEscalationConfig, rowsFromBreakdownResponse, runBreakdownScheduler,
} from '../api/breakdownMaintenance.service.js';
import {
  MaintPage, RefreshButton, KpiRow, Tabs, Section, FilterBar, FilterSelect, FilterInput, SearchBox, Btn, PlusIcon, HistoryIcon, DownloadIcon,
  DataTable, Cell, StatusBadge, ChipBtn, useFeedback, errText, fmtDateTime, fmtDuration, fmtDate, matchesText, todayInput,
} from '../../components';
import { BreakdownDrawer, TicketDrawer, MasterDrawer, EscalationDrawer, emptyFilters, same } from '../components';

const FILTER_KEY = 'operatex.breakdown-maintenance.filters.v2';
const TABS = [
  { value: 'RUNTIME', label: 'Live tickets' },
  { value: 'REPORT', label: 'Report' },
  { value: 'REASON', label: 'Reasons' },
  { value: 'TECHNICIAN', label: 'Technicians' },
  { value: 'ESCALATION', label: 'Escalation rules' },
];

const loadFilters = () => {
  try { return { ...emptyFilters, ...JSON.parse(window.localStorage.getItem(FILTER_KEY) || '{}') }; } catch { return { ...emptyFilters }; }
};
const asRows = (v, keys = []) => rowsFromBreakdownResponse(v, keys);
const useLookup = (key, url, keys) => useQuery({
  queryKey: ['breakdown-management', 'lookup', key],
  queryFn: async () => asRows(await api.get(url), keys),
  staleTime: 60000,
});

export default function BreakdownMaintenance() {
  const queryClient = useQueryClient();
  const feedback = useFeedback();
  const [view, setView] = useState('RUNTIME');
  const [filters, setFilters] = useState(loadFilters);
  const [applied, setApplied] = useState(loadFilters);
  const [search, setSearch] = useState('');
  const [reporting, setReporting] = useState(false);
  const [masterType, setMasterType] = useState('');
  const [escalating, setEscalating] = useState(false);
  const [ticketId, setTicketId] = useState('');

  useEffect(() => {
    try { window.localStorage.setItem(FILTER_KEY, JSON.stringify(filters)); } catch { /* storage unavailable */ }
    const t = window.setTimeout(() => setApplied({ ...filters }), 250);
    return () => window.clearTimeout(t);
  }, [filters]);

  /* lookups */
  const lookups = {
    companies: useLookup('companies', '/company-master/master', ['company_master', 'companies', 'master']).data || [],
    plants: useLookup('plants', '/plant-shop-master/master', ['plant_master', 'plants', 'shops', 'master']).data || [],
    lines: useLookup('lines', '/line-master/master', ['line_master', 'lines', 'master']).data || [],
    machines: useLookup('machines', '/machine-master/master', ['machine_master', 'machines', 'master']).data || [],
    shifts: useLookup('shifts', '/shift-calendar/master', ['shift_master', 'shifts', 'master']).data || [],
  };
  const reasonsQ = useQuery({ queryKey: ['breakdown-management', 'reasons'], queryFn: () => getBreakdownMaster({ type: 'reason' }) });
  const techsQ = useQuery({ queryKey: ['breakdown-management', 'technicians'], queryFn: () => getBreakdownMaster({ type: 'technician' }) });
  const reasons = asRows(reasonsQ.data, ['reasons', 'master']);
  const technicians = asRows(techsQ.data, ['technicians', 'master']);
  const activeReasons = reasons.filter((x) => x.status === 'ACTIVE');
  const activeTechs = technicians.filter((x) => x.status === 'ACTIVE');

  /* data */
  const live = view === 'RUNTIME';
  const runtimeQ = useQuery({ queryKey: ['breakdown-management', 'runtime', applied], queryFn: () => getBreakdownRuntime(applied), enabled: live, refetchInterval: live ? 10000 : false, refetchIntervalInBackground: true });
  const reportQ = useQuery({ queryKey: ['breakdown-management', 'report', applied], queryFn: () => getBreakdownReport(applied), enabled: view === 'REPORT' });
  const configQ = useQuery({ queryKey: ['breakdown-management', 'config'], queryFn: () => getEscalationConfig({}), enabled: view === 'ESCALATION' });
  const dashboardQ = useQuery({ queryKey: ['breakdown-management', 'dashboard', applied], queryFn: () => getBreakdownDashboard(applied), refetchInterval: 10000 });
  const ticketQ = useQuery({ queryKey: ['breakdown-management', 'ticket', ticketId], queryFn: () => getBreakdownById(ticketId), enabled: Boolean(ticketId), refetchInterval: ticketId ? 10000 : false });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['breakdown-management'] });

  const mutation = useMutation({
    mutationFn: ({ kind, ...a }) => {
      if (kind === 'execute') return executeBreakdownAction(a.data);
      if (kind === 'master') return createBreakdownMaster(a.type, a.data);
      if (kind === 'config') return createEscalationConfig(a.data);
      if (kind === 'deactivate-master') return deactivateBreakdownMaster(a.type, a.id);
      if (kind === 'deactivate-config') return deactivateEscalationConfig(a.id);
      if (kind === 'scheduler') return runBreakdownScheduler();
      throw new Error('Unsupported operation');
    },
    onSuccess: (_, v) => {
      feedback.ok('Saved successfully.'); invalidate();
      if (v.kind === 'execute' && v.data.action === 'CREATE_BREAKDOWN') setReporting(false);
      if (v.kind === 'master') setMasterType('');
      if (v.kind === 'config') setEscalating(false);
    },
    onError: (e) => feedback.fail(errText(e)),
  });

  /* rows */
  const rowsFor = view === 'REPORT' ? asRows(reportQ.data?.data, ['report', 'breakdowns']) : asRows(runtimeQ.data?.data, ['runtime', 'breakdowns']);
  const tickets = useMemo(() => rowsFor.filter((r) => matchesText(r, search)), [rowsFor, search]); // eslint-disable-line
  const reasonRows = useMemo(() => reasons.filter((r) => matchesText(r, search, ['reason_code', 'reason_name', 'category'])), [reasons, search]);
  const techRows = useMemo(() => technicians.filter((r) => matchesText(r, search, ['technician_code', 'technician_name', 'skill_category'])), [technicians, search]);
  const configRows = asRows(configQ.data, ['config', 'escalations']);
  const summary = dashboardQ.data || {};

  /* filter options */
  const setFilter = (key, clear = []) => (value) => setFilters((o) => ({ ...o, [key]: value, ...Object.fromEntries(clear.map((c) => [c, ''])) }));
  const plants = lookups.plants.filter((r) => !filters.company_id || !r.company_id || same(r.company_id, filters.company_id));
  const lines = lookups.lines.filter((r) => !filters.plant_id || !r.plant_id || same(r.plant_id, filters.plant_id));
  const machines = lookups.machines.filter((r) => !filters.line_id || !r.line_id || same(r.line_id, filters.line_id));

  const download = async () => {
    try {
      const result = await exportBreakdownReport(applied, 'CSV');
      const rows = result?.data || tickets;
      if (!rows?.length) throw new Error('No report rows to export.');
      const headers = Object.keys(rows[0]);
      const q = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
      const csv = [headers.map(q).join(','), ...rows.map((r) => headers.map((k) => q(r[k])).join(','))].join('\n');
      const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = `breakdown-report-${todayInput()}.csv`; a.click(); URL.revokeObjectURL(url);
    } catch (e) { feedback.fail(errText(e)); }
  };

  const filterBar = (
    <FilterBar onReset={() => setFilters({ ...emptyFilters })} summary={live ? 'Refreshes every 10 seconds' : 'Uses the selected scope and date'}>
      <FilterSelect label="Company" value={filters.company_id} onChange={setFilter('company_id', ['plant_id', 'line_id', 'machine_id'])} options={lookups.companies.map((r) => ({ value: r.company_id, label: r.company_name || r.company_code }))} />
      <FilterSelect label="Plant" value={filters.plant_id} onChange={setFilter('plant_id', ['line_id', 'machine_id'])} options={plants.map((r) => ({ value: r.plant_id || r.shop_id, label: r.plant_name || r.shop_name }))} />
      <FilterSelect label="Line" value={filters.line_id} onChange={setFilter('line_id', ['machine_id'])} options={lines.map((r) => ({ value: r.line_id, label: r.line_name || r.line_code }))} />
      <FilterSelect label="Machine" value={filters.machine_id} onChange={setFilter('machine_id')} options={machines.map((r) => ({ value: r.machine_id, label: r.machine_name || r.machine_code }))} />
      <FilterSelect label="Status" value={filters.status} onChange={setFilter('status')} options={['OPEN', 'CLOSED']} />
      <FilterInput label="Business date" type="date" value={filters.business_date} onChange={setFilter('business_date')} />
      <SearchBox value={search} onChange={setSearch} placeholder="Search tickets" />
    </FilterBar>
  );

  const ticketColumns = [
    { key: 'machine_name', label: 'Machine', render: (r) => <Cell main={r.machine_name || r.machine_code} sub={`${fmtDate(r.business_date)} · ${r.shift_name || r.shift_id || ''}`} /> },
    { key: 'breakdown_start_ts', label: 'Started', render: (r) => fmtDateTime(r.breakdown_start_ts) },
    { key: 'duration_sec', label: 'Duration', render: (r) => <span className="kit-num">{fmtDuration(r.duration_sec)}</span> },
    { key: 'reason_name', label: 'Reason', render: (r) => <Cell main={r.reason_name} sub={r.breakdown_location} /> },
    { key: 'technician_name', label: 'Technician' },
    { key: 'severity', label: 'Severity', render: (r) => <StatusBadge value={r.severity} /> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status || 'OPEN'} /> },
    { key: 'activity_count', label: 'Steps', render: (r) => r.activity_count ?? '—' },
  ];
  const loadingTickets = runtimeQ.isLoading || reportQ.isLoading;
  const deactivate = (kind, args) => mutation.mutate({ kind, ...args });

  const actions = (
    <>
      <RefreshButton onClick={invalidate} loading={dashboardQ.isFetching} />
      <Btn icon={<HistoryIcon />} disabled={mutation.isPending} onClick={() => mutation.mutate({ kind: 'scheduler' })}>Run escalation</Btn>
      <Btn variant="solid" icon={<PlusIcon />} onClick={() => setReporting(true)}>Report breakdown</Btn>
    </>
  );

  return (
    <MaintPage title="Breakdown Management" subtitle="Live tickets, repair workflow, technician assignment and escalation" actions={actions} feedback={feedback}>
      <KpiRow items={[
        { label: 'Open breakdowns', value: Number(summary.open_count || 0), tone: 'bad' },
        { label: 'Closed', value: Number(summary.closed_count || 0), tone: 'ok' },
        { label: 'Critical open', value: Number(summary.critical_open_count || 0), tone: 'warn' },
        { label: 'Current MTTR', value: fmtDuration(summary.current_mttr_sec), tone: 'info' },
      ]} />
      <Tabs value={view} onChange={(v) => { setView(v); setSearch(''); }} options={TABS} />

      {(live || view === 'REPORT') && (
        <Section
          title={live ? 'Live tickets' : 'Breakdown report'} subtitle={live ? 'Open a ticket to follow the full repair workflow' : 'Export the filtered rows as CSV'} flush filters={filterBar}
          actions={view === 'REPORT' && <Btn icon={<DownloadIcon />} onClick={download}>Export CSV</Btn>}
        >
          <DataTable loading={loadingTickets} rows={tickets} rowKey="breakdown_event_id" pageSize={15} columns={ticketColumns} empty="No breakdown records found"
            actions={(r) => <ChipBtn onClick={() => setTicketId(r.breakdown_event_id)}>View / act</ChipBtn>} />
        </Section>
      )}

      {view === 'REASON' && (
        <Section title="Breakdown reasons" subtitle="Reasons operators can pick when reporting" flush
          actions={<><SearchBox value={search} onChange={setSearch} placeholder="Search reasons" /><Btn variant="solid" icon={<PlusIcon />} onClick={() => setMasterType('reason')}>Add reason</Btn></>}>
          <DataTable rows={reasonRows} rowKey="breakdown_reason_id" pageSize={12} empty="No reasons yet" columns={[
            { key: 'reason_name', label: 'Reason', render: (r) => <Cell main={r.reason_name} sub={r.reason_code} /> },
            { key: 'category', label: 'Category' },
            { key: 'default_priority', label: 'Priority', render: (r) => <StatusBadge value={r.default_priority} /> },
            { key: 'default_severity', label: 'Severity', render: (r) => <StatusBadge value={r.default_severity} /> },
            { key: 'is_planned', label: 'Planned', render: (r) => (r.is_planned ? 'Yes' : 'No') },
            { key: 'affects_availability', label: 'Availability', render: (r) => (r.affects_availability ? 'Counts' : 'Ignored') },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          ]} actions={(r) => <ChipBtn tone="danger" disabled={r.status === 'INACTIVE'} onClick={() => deactivate('deactivate-master', { type: 'reason', id: r.breakdown_reason_id })}>Deactivate</ChipBtn>} />
        </Section>
      )}

      {view === 'TECHNICIAN' && (
        <Section title="Technicians" subtitle="People who can be assigned and escalated to" flush
          actions={<><SearchBox value={search} onChange={setSearch} placeholder="Search technicians" /><Btn variant="solid" icon={<PlusIcon />} onClick={() => setMasterType('technician')}>Add technician</Btn></>}>
          <DataTable rows={techRows} rowKey="technician_id" pageSize={12} empty="No technicians yet" columns={[
            { key: 'technician_name', label: 'Technician', render: (r) => <Cell main={r.technician_name} sub={r.technician_code} /> },
            { key: 'plant_name', label: 'Plant', render: (r) => r.plant_name || 'All' },
            { key: 'skill_category', label: 'Skill' },
            { key: 'responsibility', label: 'Responsibility' },
            { key: 'mobile_no', label: 'Contact', render: (r) => r.mobile_no || r.email || '—' },
            { key: 'escalation_rank', label: 'Rank' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
          ]} actions={(r) => <ChipBtn tone="danger" disabled={r.status === 'INACTIVE'} onClick={() => deactivate('deactivate-master', { type: 'technician', id: r.technician_id })}>Deactivate</ChipBtn>} />
        </Section>
      )}

      {view === 'ESCALATION' && (
        <Section title="Escalation rules" subtitle="The most specific matching rule is used" flush
          actions={<Btn variant="solid" icon={<PlusIcon />} onClick={() => setEscalating(true)}>Add rule</Btn>}>
          <DataTable loading={configQ.isLoading} rows={configRows} rowKey="escalation_config_id" pageSize={12} empty="No escalation rules yet" columns={[
            { key: 'scope', label: 'Scope', render: (r) => <Cell main={r.machine_name || r.line_name || r.plant_name || r.company_name} sub={r.reason_name || 'All reasons'} /> },
            { key: 'severity', label: 'Severity', render: (r) => <StatusBadge value={r.severity} /> },
            { key: 'escalation_level', label: 'Level' },
            { key: 'threshold_min', label: 'After', render: (r) => `${r.threshold_min} min` },
            { key: 'repeat_interval_min', label: 'Repeat', render: (r) => (r.repeat_interval_min ? `${r.repeat_interval_min} min` : 'Once') },
            { key: 'rule_config', label: 'Counted from', render: (r) => String(r.rule_config?.basis || 'BREAKDOWN_START').replace(/_/g, ' ').toLowerCase() },
            { key: 'technician_name', label: 'To', render: (r) => <Cell main={r.technician_name || r.responsibility} sub={(r.notification_channels || []).join(', ')} /> },
          ]} actions={(r) => <ChipBtn tone="danger" disabled={!r.is_active} onClick={() => deactivate('deactivate-config', { id: r.escalation_config_id })}>Deactivate</ChipBtn>} />
        </Section>
      )}

      <BreakdownDrawer show={reporting} lookups={lookups} reasons={activeReasons} technicians={activeTechs} busy={mutation.isPending} onClose={() => setReporting(false)} onSave={(data) => mutation.mutate({ kind: 'execute', data })} />
      <TicketDrawer
        show={Boolean(ticketId)} ticket={ticketQ.data} technicians={activeTechs} busy={mutation.isPending} onClose={() => setTicketId('')}
        onAction={async (data) => { await mutation.mutateAsync({ kind: 'execute', data }); await ticketQ.refetch(); }}
      />
      <MasterDrawer show={Boolean(masterType)} type={masterType || 'reason'} lookups={lookups} busy={mutation.isPending} onClose={() => setMasterType('')} onSave={(type, data) => mutation.mutate({ kind: 'master', type, data })} />
      <EscalationDrawer show={escalating} lookups={lookups} reasons={activeReasons} technicians={activeTechs} busy={mutation.isPending} onClose={() => setEscalating(false)} onSave={(data) => mutation.mutate({ kind: 'config', data })} />
    </MaintPage>
  );
}
