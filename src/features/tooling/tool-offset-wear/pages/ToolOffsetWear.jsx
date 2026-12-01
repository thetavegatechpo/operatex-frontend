import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { offsetWearApi as api, unwrapList } from '../api/tool-offset-wear.service.js';
import {
  MaintPage, RefreshButton, KpiRow, Tabs, Section, Notice, SearchBox, Btn, PlusIcon, DataTable, Cell, StatusBadge, ChipBtn, CardGrid, EmptyState,
  useFeedback, useAction, useAttemptKey, useLatest, useAutoRefresh, errText, fmtDateTime, fmtNum, matchesText,
} from '../../components';
import { SetupDrawer, EntryDrawer, WearCard, OffsetCard } from '../components';

const TABS = [
  { value: 'monitor', label: 'Overview' },
  { value: 'history', label: 'History' },
  { value: 'setup', label: 'Setup' },
];
const NAMES = ['installations', 'overview', 'offsetConfigs', 'wearConfigs', 'offsetEvents', 'wearEvents'];

export default function ToolOffsetWear({ companyId = '', replacementPath = '/tool-replacement' }) {
  const feedback = useFeedback();
  const [run, busy] = useAction(feedback);
  const attempt = useAttemptKey();
  const latest = useLatest();
  const [tab, setTab] = useState('monitor');
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [data, setData] = useState({ installations: [], offsets: [], wear: [], offsetConfigs: [], wearConfigs: [], offsetEvents: [], wearEvents: [] });
  const [search, setSearch] = useState('');
  const [drawer, setDrawer] = useState({ name: '', type: 'wear', id: '' });

  const refresh = useCallback(async () => {
    if (!companyId) return;
    const id = latest.next();
    setLoading(true);
    const results = await Promise.allSettled(NAMES.map((c) => (c === 'installations' ? api.installations(companyId)
      : c === 'overview' ? api.overview(companyId) : c === 'offsetConfigs' ? api.offsetConfigs(companyId)
      : c === 'wearConfigs' ? api.wearConfigs(companyId) : c === 'offsetEvents' ? api.offsetEvents(companyId) : api.wearEvents(companyId))));
    if (!latest.isCurrent(id)) return;
    const next = { installations: [], offsets: [], wear: [], offsetConfigs: [], wearConfigs: [], offsetEvents: [], wearEvents: [] };
    const errors = [];
    results.forEach((r, i) => {
      const name = NAMES[i];
      if (r.status === 'rejected') { errors.push(`${name}: ${errText(r.reason)}`); return; }
      if (name === 'overview') { next.offsets = r.value?.data?.data?.offsets || []; next.wear = r.value?.data?.data?.wear || []; } else next[name] = unwrapList(r.value);
    });
    setData(next); setLoaded(results[1].status === 'fulfilled'); setLoading(false);
    if (errors.length) feedback.fail(errors.join(' | '));
  }, [companyId, feedback.fail]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { latest.cancel(); setLoaded(false); if (companyId) refresh(); return () => latest.cancel(); }, [companyId, refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  useAutoRefresh(() => { if (!busy) refresh(); }, 60000);

  const activeOffsets = useMemo(() => data.offsets.filter((x) => x.tool_life_result_id), [data.offsets]);
  const activeWear = useMemo(() => data.wear.filter((x) => x.tool_life_result_id), [data.wear]);
  const wearShown = activeWear.filter((x) => matchesText(x, search, ['machine_code', 'tool_name', 'tool_number', 'wear_parameter']));
  const offsetsShown = activeOffsets.filter((x) => matchesText(x, search, ['machine_code', 'tool_name', 'tool_number', 'axis_code']));
  const warnings = activeWear.filter((x) => x.wear_status === 'WARNING').length;
  const critical = activeWear.filter((x) => x.wear_status === 'CRITICAL' || x.dimension_status === 'OUT_OF_TOLERANCE' || x.life_status === 'CRITICAL').length;
  const unread = activeWear.filter((x) => !x.wear_status || x.wear_status === 'NOT_MEASURED').length;
  const history = useMemo(() => [
    ...data.wearEvents.map((x) => ({ ...x, kind: 'Wear measurement', uid: x.wear_event_id })),
    ...data.offsetEvents.map((x) => ({ ...x, kind: 'Offset proposal', uid: x.offset_event_id })),
  ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)), [data.wearEvents, data.offsetEvents]);

  const close = () => setDrawer({ name: '', type: 'wear', id: '' });
  const v = (n) => (loaded ? n : '—');

  const saveSetup = async (type, body) => {
    const payload = { company_id: companyId, ...body };
    if (await run(() => (type === 'offset' ? api.createOffsetConfig(payload) : api.createWearConfig(payload)), `${type === 'offset' ? 'Offset' : 'Wear'} configuration saved.`)) { close(); setTab('monitor'); refresh(); }
  };
  const saveEntry = async (type, body) => {
    const payload = { company_id: companyId, ...body };
    const key = attempt.keyFor({ type, payload });
    const r = await run(() => (type === 'wear' ? api.createWearEvent({ ...payload, idempotency_key: key }) : api.createOffsetEvent({ ...payload, idempotency_key: key })));
    if (r) {
      feedback.ok(r?.data?.data?.duplicate ? 'Identical submission already recorded. No duplicate created.' : type === 'wear' ? 'Wear measurement recorded.' : 'Offset proposal saved. NOT applied to the CNC.');
      attempt.reset(); close(); refresh();
    }
  };

  const actions = (
    <>
      <RefreshButton onClick={refresh} loading={loading} />
      <Btn variant="solid" icon={<PlusIcon />} disabled={!activeWear.length && !activeOffsets.length} onClick={() => setDrawer({ name: 'entry', type: 'wear', id: '' })}>Record / propose</Btn>
    </>
  );

  if (!companyId) return <MaintPage title="Tool Offset & Wear" subtitle="Measured wear and proposed offset corrections"><EmptyState title="Company not selected" hint="Provide an authorised companyId from the parent route." /></MaintPage>;

  return (
    <MaintPage title="Tool Offset & Wear" subtitle="Monitor measured wear and record proposed offset corrections" actions={actions} feedback={feedback}>
      <Notice tone="warn" title="Record only.">Nothing is written to the CNC, and previous proposals are never treated as applied offsets.</Notice>
      <KpiRow items={[
        { label: 'Offset configs', value: v(activeOffsets.length), hint: 'Installed tools' },
        { label: 'Wear warnings', value: v(warnings), tone: 'warn', hint: 'Needs attention' },
        { label: 'Critical / out of tolerance', value: v(critical), tone: 'bad', hint: 'Action required' },
        { label: 'No wear reading', value: v(unread), tone: 'info', hint: 'Awaiting measurement' },
      ]} />
      <Tabs value={tab} onChange={setTab} options={TABS} />

      {tab === 'monitor' && (
        <div className="mx-stack">
          {!loaded ? <EmptyState title={loading ? 'Loading tool monitoring…' : 'Overview unavailable'} hint={loading ? undefined : 'Check API access and refresh.'} />
            : !wearShown.length && !offsetsShown.length ? (
              <EmptyState title="No configured tools yet" hint="Configure wear thresholds or an offset reference for an installed tool." action={<Btn variant="solid" onClick={() => setTab('setup')}>Go to setup</Btn>} />
            ) : (
              <>
                <Section title="Wear" subtitle="Measured wear against warning and maximum" actions={<SearchBox value={search} onChange={setSearch} placeholder="Search machine or tool" />} flush>
                  {wearShown.length ? <CardGrid>{wearShown.map((r) => <WearCard key={r.wear_config_id} row={r} onRecord={() => setDrawer({ name: 'entry', type: 'wear', id: r.wear_config_id })} />)}</CardGrid> : <EmptyState title="No wear configurations" />}
                </Section>
                <Section title="Offset references" subtitle="Configured baselines and last proposals — not live CNC reads" flush>
                  {offsetsShown.length ? <CardGrid>{offsetsShown.map((r) => <OffsetCard key={r.offset_config_id} row={r} onPropose={() => setDrawer({ name: 'entry', type: 'offset', id: r.offset_config_id })} />)}</CardGrid> : <EmptyState title="No offset configurations" />}
                </Section>
              </>
            )}
        </div>
      )}

      {tab === 'history' && (
        <Section title="Wear & offset history" subtitle="Latest 100 records of each kind" flush>
          <DataTable rows={history} rowKey="uid" pageSize={15} empty="No recorded events yet" columns={[
            { key: 'created_at', label: 'Time', render: (r) => fmtDateTime(r.created_at) },
            { key: 'tool_name', label: 'Tool', render: (r) => <Cell main={r.tool_name} sub={`${r.machine_code} · ${r.tool_number || 'No slot'}`} /> },
            { key: 'kind', label: 'Event' },
            { key: 'value', label: 'Recorded value', render: (r) => (r.kind === 'Offset proposal' ? `${fmtNum(r.offset_before)} → ${fmtNum(r.proposed_offset)} ${r.unit} (not applied)` : `Wear ${fmtNum(r.measured_wear)} · Dimension ${fmtNum(r.measured_dimension)} ${r.unit}`) },
            { key: 'status', label: 'Condition', render: (r) => <StatusBadge value={r.kind === 'Offset proposal' ? r.event_status : r.wear_status === 'NOT_MEASURED' ? r.dimension_status : r.wear_status} /> },
            { key: 'reason', label: 'Reason' },
            { key: 'created_by', label: 'By', render: (r) => `User #${r.created_by}` },
          ]} />
        </Section>
      )}

      {tab === 'setup' && (
        <div className="mx-stack">
          <Section title={`Wear thresholds (${data.wearConfigs.length})`} flush actions={<Btn variant="solid" icon={<PlusIcon />} onClick={() => setDrawer({ name: 'setup', type: 'wear', id: '' })}>Add wear thresholds</Btn>}>
            <DataTable rows={data.wearConfigs} rowKey="wear_config_id" pageSize={8} empty="No wear thresholds yet" columns={[
              { key: 'tool_name', label: 'Tool', render: (x) => <Cell main={x.tool_name} sub={`${x.machine_code} · ${x.tool_number || 'No slot'}`} /> },
              { key: 'wear_parameter', label: 'Parameter' },
              { key: 'warning_wear', label: 'Warning', render: (x) => `${fmtNum(x.warning_wear)} ${x.unit}` },
              { key: 'max_wear', label: 'Maximum', render: (x) => `${fmtNum(x.max_wear)} ${x.unit}` },
            ]} />
          </Section>
          <Section title={`Offset references (${data.offsetConfigs.length})`} flush actions={<Btn variant="solid" icon={<PlusIcon />} onClick={() => setDrawer({ name: 'setup', type: 'offset', id: '' })}>Add offset reference</Btn>}>
            <DataTable rows={data.offsetConfigs} rowKey="offset_config_id" pageSize={8} empty="No offset references yet" columns={[
              { key: 'tool_name', label: 'Tool', render: (x) => <Cell main={x.tool_name} sub={`${x.machine_code} · ${x.tool_number || 'No slot'}`} /> },
              { key: 'axis', label: 'Axis / kind', render: (x) => `${x.axis_code}/${x.offset_kind}` },
              { key: 'baseline_offset', label: 'Baseline', render: (x) => `${fmtNum(x.baseline_offset)} ${x.unit}` },
              { key: 'range', label: 'Allowed', render: (x) => `${fmtNum(x.min_offset)} to ${fmtNum(x.max_offset)}` },
              { key: 'max_step', label: 'Max step', render: (x) => `±${fmtNum(x.max_step)}` },
            ]} />
          </Section>
        </div>
      )}

      <SetupDrawer show={drawer.name === 'setup'} initialType={drawer.type} installations={data.installations} busy={busy} onClose={close} onSave={saveSetup} />
      <EntryDrawer show={drawer.name === 'entry'} initialType={drawer.type} initialId={drawer.id} wearRows={activeWear} offsetRows={activeOffsets} replacementPath={replacementPath} busy={busy} onClose={close} onSave={saveEntry} />
    </MaintPage>
  );
}
