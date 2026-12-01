import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { pmRequest } from '../api/pmStrategy.service.js';
import {
  MaintPage, RefreshButton, Tabs, Notice, Btn, Drawer, Confirm, Timeline, FactGrid, useFeedback, useAction, useAutoRefresh,
  arr, fmtDateTime,
} from '../../components';
import { ControlCenter, StrategiesPanel, FrequenciesPanel, DueEvents, StrategyDrawer, FrequencyDrawer } from '../components';

const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'strategies', label: 'Strategies' },
  { value: 'frequencies', label: 'Frequency rules' },
  { value: 'events', label: 'Due events' },
];

export default function PMStrategy() {
  const feedback = useFeedback();
  const [run, busy] = useAction(feedback);
  const [tab, setTab] = useState('overview');
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [access, setAccess] = useState({});
  const [lookups, setLookups] = useState({ machines: [], templates: [] });
  const [strategies, setStrategies] = useState([]);
  const [frequencies, setFrequencies] = useState([]);
  const [events, setEvents] = useState([]);
  const [snapshots, setSnapshots] = useState([]);
  const [drawer, setDrawer] = useState({ name: '', row: null });
  const [preview, setPreview] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [strategyId, setStrategyId] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const a = (await pmRequest('/access')) || {};
      setAccess(a);
      const jobs = [];
      if (a.view) {
        jobs.push(pmRequest('/counter-snapshots').then((v) => setSnapshots(arr(v))).catch(() => setSnapshots([])));
        jobs.push(pmRequest('/master').then((v) => setStrategies(arr(v))));
        jobs.push(pmRequest('/config').then((v) => setFrequencies(arr(v))));
        jobs.push(pmRequest('/lookups').then((v) => setLookups(v || { machines: [], templates: [] })));
      }
      if (a.report) jobs.push(pmRequest('/runtime').then((v) => setEvents(arr(v)))); else setEvents([]);
      const results = await Promise.allSettled(jobs);
      const failed = results.filter((r) => r.status === 'rejected');
      if (failed.length) feedback.fail(failed.map((r) => r.reason?.message || 'Request failed').join(' | '));
      setReady(failed.length === 0);
    } catch (e) { feedback.fail(e); setReady(false); } finally { setLoading(false); }
  }, [feedback.fail]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { refresh(); }, [refresh]);
  useAutoRefresh(refresh, 60000);

  const machineName = (id) => lookups.machines.find((m) => String(m.machine_id) === String(id))?.machine_name || id || '—';
  const activeIds = useMemo(() => new Set(strategies.filter((s) => s.is_active).map((s) => String(s.strategy_id))), [strategies]);
  const activeEvents = useMemo(() => events.filter((e) => activeIds.has(String(e.strategy_id))), [events, activeIds]);
  const canWrite = access.config === true;
  const close = () => setDrawer({ name: '', row: null });

  const save = (kind) => async (payload) => {
    const revision = drawer.row ? (kind === 'strategy' ? drawer.row.strategy_id : drawer.row.frequency_id) : null;
    const base = kind === 'strategy' ? '/master' : '/config';
    const path = revision ? `${base}/${revision}/revisions` : base;
    const ok = await run(() => pmRequest(path, { method: 'POST', body: JSON.stringify(payload) }), `${kind === 'strategy' ? 'Strategy' : 'Frequency'} draft saved`);
    if (ok) { close(); refresh(); }
  };
  const toggle = (kind, row) => setConfirm({
    kind, row,
    title: `${row.is_active ? 'Suspend' : 'Activate'} this ${kind}?`,
    text: `${row.strategy_name || row.frequency_code} will be ${row.is_active ? 'suspended' : 'activated'}.`,
    confirmText: row.is_active ? 'Suspend' : 'Activate',
  });
  const doToggle = async () => {
    const { kind, row } = confirm; setConfirm(null);
    const id = kind === 'strategy' ? row.strategy_id : row.frequency_id;
    const type = kind === 'strategy' ? 'master' : 'config';
    if (await run(() => pmRequest(`/${type}/${id}/${row.is_active ? 'suspend' : 'activate'}`, { method: 'POST' }), `${kind} ${row.is_active ? 'suspended' : 'activated'}`)) refresh();
  };
  const evaluate = async () => {
    setConfirm(null);
    const r = await run(() => pmRequest('/evaluate/time', { method: 'POST', body: JSON.stringify({ as_of: new Date().toISOString() }) }));
    if (r) { feedback.ok(`Calendar evaluation: ${r.generated ?? 0} new records, ${r.skipped?.length || 0} skipped.`); refresh(); }
  };
  const showPreview = async (f) => { const p = await run(() => pmRequest(`/config/${f.frequency_id}/preview?count=8`)); if (p) setPreview(p); };
  const openEvents = (id) => { setStrategyId(id); setTab('events'); };

  const actions = (
    <>
      <RefreshButton onClick={refresh} loading={loading} />
      <Btn onClick={() => { window.location.href = '/maintenance/maintenance-schedule'; }}>Open Maintenance Schedule</Btn>
    </>
  );

  return (
    <MaintPage title="PM Strategy" subtitle="Preventive maintenance strategies, frequency rules and due-event evidence" actions={actions} feedback={feedback}>
      {Object.keys(access).length > 0 && !canWrite && (
        <Notice tone="warn">Read-only access. Adding or changing configuration needs the maintenance:pm-strategy:config permission.</Notice>
      )}
      {!ready && !loading && <Notice tone="warn">Some PM data could not be loaded. Do not read the counts as zero until a refresh succeeds.</Notice>}
      <Tabs value={tab} onChange={(t) => { setTab(t); if (t !== 'events') setStrategyId(''); }} options={TABS} />

      {tab === 'overview' && (
        <ControlCenter
          strategies={strategies} frequencies={frequencies} events={events} snapshots={snapshots} machineName={machineName}
          canEvaluate={access.execute} busy={busy} ready={ready} onOpenEvents={openEvents}
          onEvaluate={() => setConfirm({ kind: 'evaluate', title: 'Run calendar evaluation?', text: 'Writes due-event evidence once. It does not create Maintenance Schedule work orders.', confirmText: 'Evaluate' })}
        />
      )}
      {tab === 'strategies' && (
        <StrategiesPanel rows={strategies} loading={loading} canWrite={canWrite} machineName={machineName}
          onAdd={() => setDrawer({ name: 'strategy', row: null })} onRevise={(r) => setDrawer({ name: 'strategy', row: r })} onToggle={(r) => toggle('strategy', r)} />
      )}
      {tab === 'frequencies' && (
        <FrequenciesPanel rows={frequencies} loading={loading} canWrite={canWrite} onPreview={showPreview}
          onAdd={() => setDrawer({ name: 'frequency', row: null })} onRevise={(r) => setDrawer({ name: 'frequency', row: r })} onToggle={(r) => toggle('frequency', r)} />
      )}
      {tab === 'events' && (
        <DueEvents events={events} activeEvents={activeEvents} strategies={strategies} machines={lookups.machines} machineName={machineName}
          strategyId={strategyId} onClearStrategy={() => setStrategyId('')} />
      )}

      <StrategyDrawer show={drawer.name === 'strategy'} revisionOf={drawer.row} machines={lookups.machines} templates={lookups.templates} frequencies={frequencies} busy={busy} onClose={close} onSave={save('strategy')} />
      <FrequencyDrawer show={drawer.name === 'frequency'} revisionOf={drawer.row} busy={busy} onClose={close} onSave={save('frequency')} />
      <Drawer show={!!preview} onClose={() => setPreview(null)} title="Calendar preview" subtitle={preview?.frequency_code} width={460}>
        {preview && (
          <>
            <FactGrid cols={1} items={[['Time basis', preview.timezone_basis]]} />
            <Timeline items={(preview.occurrences || []).map((o) => ({ key: o.ordinal, title: `Occurrence #${o.ordinal}`, meta: fmtDateTime(o.due_ts) }))} />
          </>
        )}
      </Drawer>
      <Confirm
        show={!!confirm} title={confirm?.title} text={confirm?.text} confirmText={confirm?.confirmText}
        onCancel={() => setConfirm(null)} onConfirm={() => (confirm.kind === 'evaluate' ? evaluate() : doToggle())}
      />
    </MaintPage>
  );
}
