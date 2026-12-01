import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toolLifeApi, toolLifeError } from '../api/tool-life.service.js';
import {
  MaintPage, RefreshButton, KpiRow, Tabs, Section, Notice, SearchBox, FilterBar, Btn, PlusIcon, DataTable, Cell, StatusBadge, ChipBtn, EmptyState,
  useFeedback, useAction, useAttemptKey, useLatest, useAutoRefresh, useToolMasters, ScopeBar, LifeBar, arr, fmtDateTime, fmtNum, matchesText,
} from '../../components';
import { LifeConfigDrawer, InstallDrawer, UsageDrawer, UsageEventsDrawer } from '../components';

const LIMIT = 100;
const TABS = [
  { value: 'monitor', label: 'Monitor tools' },
  { value: 'setup', label: 'Setup' },
  { value: 'history', label: 'History' },
];

export default function ToolLifeMonitoring({ replacementPath = '/tooling/tool-replacement' }) {
  const feedback = useFeedback();
  const [run, busy] = useAction(feedback);
  const attempt = useAttemptKey();
  const latest = useLatest();
  const { masters, choices, company, setCompany, machine, setMachine, nameOf } = useToolMasters({ parts: true, onError: feedback.fail });
  const [tab, setTab] = useState('monitor');
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [configs, setConfigs] = useState([]);
  const [currentTools, setCurrentTools] = useState([]);
  const [history, setHistory] = useState([]);
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState('');
  const [updated, setUpdated] = useState(null);
  const [drawer, setDrawer] = useState({ name: '', row: null });

  const reload = useCallback(async () => {
    if (!company || !machine) return;
    const id = latest.next();
    setLoading(true);
    const scope = { company_id: company, machine_id: machine, limit: LIMIT };
    const parts = [['config', () => toolLifeApi.configs({ company_id: company, limit: LIMIT })], ['current', () => toolLifeApi.current(scope)], ['history', () => toolLifeApi.history(scope)], ['events', () => toolLifeApi.events(scope)]];
    const results = await Promise.allSettled(parts.map(([, call]) => call()));
    if (!latest.isCurrent(id)) return;
    const errors = [];
    let currentOk = false;
    results.forEach((r, i) => {
      const name = parts[i][0];
      const data = r.status === 'fulfilled' ? arr(r.value?.data?.data ?? r.value?.data ?? r.value) : [];
      if (r.status === 'rejected') errors.push(`${name}: ${toolLifeError(r.reason)}`);
      if (name === 'config') setConfigs(data); if (name === 'history') setHistory(data); if (name === 'events') setEvents(data);
      if (name === 'current') { setCurrentTools(data); currentOk = r.status === 'fulfilled'; }
    });
    setLoaded(currentOk); setUpdated(new Date()); setLoading(false);
    if (errors.length) feedback.fail(errors.join(' | ')); else feedback.clear();
  }, [company, machine, feedback.fail, feedback.clear]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    latest.cancel(); setCurrentTools([]); setConfigs([]); setHistory([]); setEvents([]); setLoaded(false); setUpdated(null); setSearch('');
    if (company && machine) reload();
    return () => latest.cancel();
  }, [company, machine, reload]); // eslint-disable-line react-hooks/exhaustive-deps
  useAutoRefresh(() => { if (!busy) reload(); }, 60000);

  const current = useMemo(() => currentTools.filter((x) => x.is_active === true && String(x.machine_id) === String(machine)), [currentTools, machine]);
  const shown = useMemo(() => current.filter((x) => matchesText({ ...x, name: nameOf('tool', x.tool_id) }, search, ['name', 'tool_number', 'life_status'])), [current, search, nameOf]);
  const count = (s) => current.filter((x) => x.life_status === s).length;
  const configOf = (row) => configs.find((c) => String(c.tool_life_id) === String(row?.tool_life_id)) || null;
  const close = () => setDrawer({ name: '', row: null });
  const open = (name, row = null) => { feedback.clear(); setDrawer({ name, row }); };
  const v = (n) => (loaded ? n : '—');

  const saveConfig = async (id, payload) => {
    const body = { company_id: company, ...payload };
    if (await run(() => (id ? toolLifeApi.updateConfig(id, body) : toolLifeApi.createConfig(body)), 'Tool life limit saved.')) { close(); reload(); }
  };
  const saveInstall = async (form) => {
    const body = { company_id: company, ...form };
    if (await run(() => toolLifeApi.install(body), 'Tool installed.')) { close(); setMachine(String(form.machine_id)); setTab('monitor'); reload(); }
  };
  const saveUsage = async (tool, { part_id, isCnc, value }) => {
    const body = { company_id: company, machine_id: tool.machine_id, tool_id: tool.tool_id, part_id, tool_number: tool.tool_number || null, source_system: 'OPERATEX_UI' };
    if (isCnc) body.cumulative_count = value; else body.usage_count = value;
    const key = attempt.keyFor(body);
    const r = await run(() => toolLifeApi.usage({ ...body, idempotency_key: key, event_ts: new Date().toISOString() }));
    if (r) { feedback.ok(r?.data?.data?.duplicate ? 'Duplicate event ignored. Tool usage unchanged.' : 'Tool usage recorded.'); attempt.reset(); close(); reload(); }
  };

  const toolLabel = (id) => nameOf('tool', id);
  const replaceLink = (row) => (row.life_status !== 'NORMAL' ? <a className="kit-chip" href={replacementPath}>Replace</a> : null);

  return (
    <MaintPage title="Tool Life Monitoring" subtitle="Check tool condition, record usage and know when replacement is due" feedback={feedback}
      actions={<><RefreshButton onClick={reload} loading={loading} /><Btn variant="solid" icon={<PlusIcon />} onClick={() => open('install')}>Install tool</Btn></>}>
      <ScopeBar masters={masters} choices={choices} company={company} onCompany={setCompany} machine={machine} onMachine={setMachine}
        summary={updated ? `Updated ${updated.toLocaleTimeString('en-IN')} · refreshes every minute` : 'Not yet refreshed'} />
      <KpiRow items={[
        { label: 'Installed tools', value: v(current.length), hint: 'Active installations' },
        { label: 'Good condition', value: v(count('NORMAL')), tone: 'ok', hint: 'No action needed' },
        { label: 'Warnings', value: v(count('WARNING')), tone: 'warn', hint: 'Prepare replacement' },
        { label: 'Replacement due', value: v(count('CRITICAL')), tone: 'bad', hint: 'Action required' },
      ]} />
      {loaded && current.length >= LIMIT && <Notice tone="warn">Showing the first {LIMIT} installations. Counts may be incomplete.</Notice>}
      <Tabs value={tab} onChange={setTab} options={TABS} />

      {tab === 'monitor' && (
        <Section title="Current tool condition" subtitle="Installed tools on the selected machine" flush actions={<SearchBox value={search} onChange={setSearch} placeholder="Search tools or slots" />}>
          {!machine ? <EmptyState title="Select a machine to view tools" /> : (
            <DataTable loading={loading && !loaded} rows={shown} rowKey="tool_life_result_id" pageSize={12} empty="No active tools on this machine" columns={[
              { key: 'tool_id', label: 'Tool', render: (x) => <Cell main={toolLabel(x.tool_id)} sub={`Slot ${x.tool_number || '—'}`} /> },
              { key: 'life', label: 'Life used', render: (x) => <LifeBar used={x.total_used} max={x.max_life_count} status={x.life_status} /> },
              { key: 'remaining_life', label: 'Remaining', render: (x) => <span className="kit-num">{fmtNum(x.remaining_life)}</span> },
              { key: 'life_status', label: 'Condition', render: (x) => <StatusBadge value={x.life_status} /> },
            ]} actions={(x) => (<><ChipBtn onClick={() => open('usage', x)}>Record usage</ChipBtn>{replaceLink(x)}</>)} />
          )}
        </Section>
      )}

      {tab === 'setup' && (
        <Section title="Life limits" subtitle="Maximum life and warning point per tool" flush actions={<Btn variant="solid" icon={<PlusIcon />} onClick={() => open('config')}>New life limit</Btn>}>
          <DataTable rows={configs} rowKey="tool_life_id" pageSize={10} empty="No life limits configured" columns={[
            { key: 'tool_id', label: 'Tool', render: (c) => <Cell main={toolLabel(c.tool_id)} sub={[c.machine_id && nameOf('machine', c.machine_id), c.tool_number && `Slot ${c.tool_number}`].filter(Boolean).join(' · ') || 'Any machine'} /> },
            { key: 'life_source', label: 'Source', render: (c) => String(c.life_source || '').replace(/_/g, ' ') },
            { key: 'max_life_count', label: 'Maximum', render: (c) => <span className="kit-num">{fmtNum(c.max_life_count)}</span> },
            { key: 'warning_percent', label: 'Warning', render: (c) => (c.warning_threshold != null ? fmtNum(c.warning_threshold) : `${fmtNum(c.warning_percent)}%`) },
            { key: 'is_active', label: 'State', render: (c) => <StatusBadge value={c.is_active ? 'ACTIVE' : 'INACTIVE'} /> },
          ]} actions={(c) => <ChipBtn onClick={() => open('config', c)}>Edit</ChipBtn>} />
        </Section>
      )}

      {tab === 'history' && (
        <Section title="Tool history" subtitle="Installations and their usage events" flush>
          <DataTable rows={history} rowKey="tool_life_result_id" pageSize={12} empty="No history records loaded" columns={[
            { key: 'tool_id', label: 'Tool', render: (x) => <Cell main={toolLabel(x.tool_id)} sub={`Slot ${x.tool_number || '—'}`} /> },
            { key: 'is_active', label: 'State', render: (x) => <StatusBadge value={x.is_active ? 'ACTIVE' : 'CLOSED'} /> },
            { key: 'total_used', label: 'Used', render: (x) => <span className="kit-num">{fmtNum(x.total_used)}</span> },
            { key: 'started_at', label: 'Started', render: (x) => fmtDateTime(x.started_at) },
            { key: 'ended_at', label: 'Ended', render: (x) => fmtDateTime(x.ended_at) },
          ]} actions={(x) => <ChipBtn onClick={() => open('events', x)}>Usage events</ChipBtn>} />
        </Section>
      )}

      <LifeConfigDrawer show={drawer.name === 'config'} config={drawer.row} tools={choices.tools} machines={choices.machines} parts={choices.parts} busy={busy} onClose={close} onSave={saveConfig} />
      <InstallDrawer show={drawer.name === 'install'} machine={machine} machines={choices.machines} tools={choices.tools} parts={choices.parts} busy={busy} onClose={close} onSave={saveInstall} />
      <UsageDrawer show={drawer.name === 'usage'} tool={drawer.row} config={configOf(drawer.row)} parts={choices.parts} toolLabel={drawer.row ? toolLabel(drawer.row.tool_id) : ''} busy={busy} onClose={close} onSave={saveUsage} />
      <UsageEventsDrawer lifecycle={drawer.name === 'events' ? drawer.row : null} events={events.filter((e) => String(e.tool_life_result_id) === String(drawer.row?.tool_life_result_id))} toolLabel={drawer.row ? toolLabel(drawer.row.tool_id) : ''} onClose={close} />
    </MaintPage>
  );
}
