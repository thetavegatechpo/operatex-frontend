import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toolCalibrationApi as API, unwrap } from '../api/tool-calibration.service';
import {
  MaintPage, RefreshButton, KpiRow, Tabs, Section, Notice, FilterBar, FilterSelect, SearchBox, Btn, PlusIcon, DataTable, Cell, StatusBadge, ChipBtn,
  BarList, EmptyState, useFeedback, useAction, useAttemptKey, fmtDateTime, fmtNum, humanize, matchesText,
} from '../../components';
import { ConfigDrawer, CalibrateDrawer } from '../components';

const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'setup', label: 'Configurations' },
  { value: 'history', label: 'History' },
];
const CONDITIONS = ['VALID', 'DUE_SOON', 'OVERDUE', 'FAILED', 'NOT_CALIBRATED', 'USAGE_UNVERIFIED'];

export default function ToolCalibration({ companyId }) {
  const feedback = useFeedback();
  const [run, busy] = useAction(feedback);
  const attempt = useAttemptKey();
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(false);
  const [tools, setTools] = useState([]);
  const [configs, setConfigs] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [events, setEvents] = useState([]);
  const [summary, setSummary] = useState({});
  const [mode, setMode] = useState(null);
  const [condition, setCondition] = useState('');
  const [search, setSearch] = useState('');
  const [drawer, setDrawer] = useState({ name: '', id: '' });

  const refresh = useCallback(async () => {
    if (!companyId) return;
    setLoading(true);
    try {
      const [a, b, c, d, e] = await Promise.all([API.tools(companyId), API.configs(companyId), API.overview(companyId), API.events(companyId), API.status()]);
      const overview = unwrap(c) || {};
      setTools(unwrap(a) || []); setConfigs(unwrap(b) || []); setSchedules(overview.rows || []); setSummary(overview.summary || {});
      setEvents(unwrap(d) || []); setMode(unwrap(e)); feedback.clear();
    } catch (e) { feedback.fail(e); } finally { setLoading(false); }
  }, [companyId, feedback.fail, feedback.clear]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { refresh(); }, [refresh]);

  const n = (k) => Number(summary[k] || 0);
  const rows = useMemo(() => schedules.filter((s) => (!condition || s.condition === condition) && matchesText(s, search, ['tool_code', 'tool_name', 'serial_number'])), [schedules, condition, search]);
  const close = () => setDrawer({ name: '', id: '' });

  const saveConfig = async (form) => {
    const r = await run(() => API.createConfig({ ...form, company_id: companyId }));
    if (r) { feedback.ok(`Configuration and schedule created. ${unwrap(r)?.notice || ''}`.trim()); close(); await refresh(); setTab('overview'); }
  };
  const saveEvent = async (form) => {
    const payload = { company_id: companyId, ...form };
    const r = await run(() => API.perform({ ...payload, idempotency_key: attempt.keyFor(payload) }));
    if (r) {
      const res = unwrap(r) || {};
      feedback.ok(`Calibration ${res.result} saved${res.duplicate ? ' (existing submission)' : ''}. ${res.result === 'PASS' ? 'Next due updated.' : 'Next due unchanged.'}`);
      attempt.reset(); close(); await refresh(); setTab('history');
    }
  };

  const cyclesLocked = !!mode && !mode.cycle_usage_verified;
  const actions = (
    <>
      <RefreshButton onClick={refresh} loading={loading} />
      <Btn variant="solid" icon={<PlusIcon />} disabled={!schedules.length} onClick={() => setDrawer({ name: 'calibrate', id: '' })}>Record calibration</Btn>
    </>
  );

  if (!companyId) {
    return <MaintPage title="Tool Calibration" subtitle="Calibration readiness and traceable results"><EmptyState title="Company not selected" hint="Pass the authorised companyId from your Company Master resolver." /></MaintPage>;
  }

  return (
    <MaintPage title="Tool Calibration" subtitle="Calibration readiness, traceable results and due dates" actions={actions} feedback={feedback}>
      <Notice tone="info">
        Manual calibration records only — no CNC writes or machine interlocks.{cyclesLocked ? ' Cycle-based schedules stay locked until verified usage integration is enabled.' : ''}
      </Notice>
      <KpiRow items={[
        { label: 'Tools', value: n('total'), hint: 'With a schedule' },
        { label: 'Valid', value: n('valid'), tone: 'ok' },
        { label: 'Due soon', value: n('due_soon'), tone: 'warn' },
        { label: 'Overdue', value: n('overdue'), tone: 'bad' },
        { label: 'Failed', value: n('failed'), tone: 'bad' },
        { label: 'Need first test', value: n('not_calibrated'), tone: 'info' },
      ]} />
      <Tabs value={tab} onChange={setTab} options={TABS} />

      {tab === 'overview' && (
        <div className="mx-stack">
          <Section title="Calibration health" subtitle={`${n('usage_unverified')} tool(s) with unverified usage`}>
            <BarList total={n('total') || 1} items={[
              { label: 'Valid', value: n('valid'), tone: 'ok' }, { label: 'Due soon', value: n('due_soon'), tone: 'warn' },
              { label: 'Overdue', value: n('overdue'), tone: 'bad' }, { label: 'Failed', value: n('failed'), tone: 'bad' },
              { label: 'Not calibrated', value: n('not_calibrated'), tone: 'mute' },
            ]} />
          </Section>
          <Section
            title="Calibration board" subtitle="Latest status of every scheduled tool" flush
            filters={(
              <FilterBar summary={`${rows.length} of ${schedules.length}`} onReset={() => { setCondition(''); setSearch(''); }}>
                <FilterSelect label="Condition" value={condition} onChange={setCondition} options={CONDITIONS} />
                <SearchBox value={search} onChange={setSearch} placeholder="Search tool or serial" />
              </FilterBar>
            )}
          >
            <DataTable loading={loading && !schedules.length} rows={rows} rowKey="tool_calibration_schedule_id" pageSize={12} empty="No matching tool schedules" emptyHint="Configure a tool to get started." columns={[
              { key: 'tool_code', label: 'Tool', render: (s) => <Cell main={s.tool_code} sub={s.tool_name} /> },
              { key: 'serial_number', label: 'Serial', render: (s) => s.serial_number || '—' },
              { key: 'schedule_type', label: 'Schedule', render: (s) => humanize(s.schedule_type) },
              { key: 'last_calibrated_at', label: 'Last calibrated', render: (s) => fmtDateTime(s.last_calibrated_at) },
              { key: 'next_due_at', label: 'Next due', render: (s) => fmtDateTime(s.next_due_at) },
              { key: 'cycles', label: 'Cycles left', render: (s) => (s.current_cycle_count == null ? '—' : fmtNum(Number(s.next_due_cycle_count) - s.current_cycle_count)) },
              { key: 'condition', label: 'Condition', render: (s) => <StatusBadge value={s.condition} /> },
            ]} actions={(s) => <ChipBtn onClick={() => setDrawer({ name: 'calibrate', id: s.tool_calibration_schedule_id })}>Calibrate</ChipBtn>} />
          </Section>
        </div>
      )}

      {tab === 'setup' && (
        <Section title="Configurations" subtitle={`${configs.length} active configuration${configs.length === 1 ? '' : 's'}`} flush
          actions={<Btn variant="solid" icon={<PlusIcon />} onClick={() => setDrawer({ name: 'config', id: '' })}>Configure tool</Btn>}>
          <DataTable rows={configs} rowKey="tool_calibration_id" pageSize={12} empty="No configurations yet" columns={[
            { key: 'tool_code', label: 'Tool', render: (x) => <Cell main={x.tool_code} sub={x.tool_name} /> },
            { key: 'limits', label: 'Accepted range', render: (x) => `${fmtNum(x.tolerance_min)} – ${fmtNum(x.tolerance_max)} ${x.unit}` },
            { key: 'frequency', label: 'Frequency', render: (x) => [x.frequency_days && `${x.frequency_days} days`, x.frequency_cycles && `${x.frequency_cycles} cycles`].filter(Boolean).join(' / ') || '—' },
            { key: 'certificate_required', label: 'Certificate', render: (x) => (x.certificate_required ? 'Required' : 'Optional') },
          ]} />
          <p className="mx-callout" style={{ margin: 16 }}>After a successful calibration a configuration cannot be replaced here, to protect its audit history. Use a controlled, versioned change process.</p>
        </Section>
      )}

      {tab === 'history' && (
        <Section title="Calibration history" subtitle="Append-only PASS / FAIL records" flush>
          <DataTable rows={events} rowKey="tool_calibration_event_id" pageSize={15} empty="No calibration results recorded yet" columns={[
            { key: 'calibrated_at', label: 'Calibrated', render: (e) => fmtDateTime(e.calibrated_at) },
            { key: 'tool_code', label: 'Tool', render: (e) => <Cell main={e.tool_code} sub={e.tool_name} /> },
            { key: 'measured_value', label: 'Reading', render: (e) => `${fmtNum(e.measured_value)} ${e.unit}` },
            { key: 'limits', label: 'Limits', render: (e) => `${fmtNum(e.tolerance_min)} – ${fmtNum(e.tolerance_max)}` },
            { key: 'result', label: 'Result', render: (e) => <StatusBadge value={e.result} /> },
            { key: 'performed_by', label: 'By', render: (e) => `User #${e.performed_by}` },
            { key: 'certificate_no', label: 'Certificate', render: (e) => (e.certificate_url ? <a href={e.certificate_url} target="_blank" rel="noreferrer">{e.certificate_no || 'View'}</a> : e.certificate_no || '—') },
            { key: 'next_due_at', label: 'Next due', render: (e) => fmtDateTime(e.next_due_at) },
          ]} />
        </Section>
      )}

      <ConfigDrawer show={drawer.name === 'config'} tools={tools} cyclesLocked={cyclesLocked} busy={busy} onClose={close} onSave={saveConfig} />
      <CalibrateDrawer show={drawer.name === 'calibrate'} scheduleId={drawer.id} schedules={schedules} busy={busy} onClose={close} onSave={saveEvent} />
    </MaintPage>
  );
}
