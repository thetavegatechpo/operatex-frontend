import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getDashboard, getWorklist, getTelemetry, getRules, createRule, updateRule, getHistory, acknowledgeAlert, manualReading,
  syncConnectivity, getAutomationStatus, runAutomation,
} from '../api/condition-monitoring.service.js';
import {
  MaintPage, RefreshButton, Tabs, FilterBar, FilterSelect, useFeedback, useAction, useAutoRefresh, humanize,
} from '../../components';
import { HealthView, SetupView, RuleDrawer } from '../components';

const VIEWS = [
  { value: 'health', label: 'Machine health' },
  { value: 'setup', label: 'Rules & setup' },
];
const EMPTY_DASH = { machines: [], signals: [], alerts: [], health_scores: [] };
const EMPTY_WORKLIST = { items: [], summary: {}, unconfigured: [] };
const keyOf = (x) => `${x.machine_id}|${x.parameter_code}`;

export default function ConditionMonitoring() {
  const feedback = useFeedback();
  const [run, busy] = useAction(feedback);
  const [view, setView] = useState('health');
  const [machine, setMachine] = useState('');
  const [param, setParam] = useState('');
  const [loading, setLoading] = useState(true);
  const [dash, setDash] = useState(EMPTY_DASH);
  const [telemetry, setTelemetry] = useState([]);
  const [rules, setRules] = useState([]);
  const [worklist, setWorklist] = useState(EMPTY_WORKLIST);
  const [auto, setAuto] = useState(null);
  const [focus, setFocus] = useState('all');
  const [sensor, setSensor] = useState('');
  const [ruleId, setRuleId] = useState('');
  const [history, setHistory] = useState(null);
  const [editor, setEditor] = useState({ open: false, rule: null });

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [d, t, r, w] = await Promise.all([getDashboard(machine), getTelemetry(machine, 300), getRules(), getWorklist(machine)]);
      setWorklist(w || EMPTY_WORKLIST);
      setDash(d || EMPTY_DASH);
      setTelemetry(t?.readings || []);
      setRules(Array.isArray(r) ? r : []);
      feedback.clear();
      getAutomationStatus().then(setAuto).catch(() => {});
    } catch (e) { feedback.fail(e); } finally { setLoading(false); }
  }, [machine, feedback.fail, feedback.clear]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { refresh(); }, [refresh]);
  useAutoRefresh(() => refresh(true), 10000);

  /* derived data */
  const parameters = useMemo(() => [...new Set([
    ...telemetry.map((x) => x.parameter_code),
    ...rules.filter((r) => !machine || r.machine_id === machine).map((r) => r.parameter_code),
  ].filter(Boolean))].sort(), [telemetry, rules, machine]);
  const filteredTelemetry = useMemo(() => telemetry.filter((x) => !param || x.parameter_code === param), [telemetry, param]);
  const latest = useMemo(() => {
    const seen = new Map();
    filteredTelemetry.forEach((x) => { if (!seen.has(keyOf(x))) seen.set(keyOf(x), x); });
    return [...seen.values()];
  }, [filteredTelemetry]);
  const signals = useMemo(() => (dash.signals || []).filter((x) => !param || x.parameter_code === param), [dash, param]);
  const worklistFiltered = useMemo(() => ({ ...worklist, items: (worklist.items || []).filter((x) => !param || x.parameter_code === param) }), [worklist, param]);
  const trendRows = useMemo(
    () => (sensor ? filteredTelemetry.filter((x) => keyOf(x) === sensor) : filteredTelemetry.slice(0, 70)).slice().reverse(),
    [filteredTelemetry, sensor],
  );
  const trendRule = useMemo(() => {
    const [m, p] = sensor.split('|');
    return rules.find((r) => r.machine_id === m && r.parameter_code === p && r.is_active);
  }, [rules, sensor]);

  /* actions */
  const afterSave = async () => { await refresh(true); };
  const saveRule = async (payload) => {
    const editing = editor.rule?.rule_id;
    const ok = await run(() => (editing ? updateRule(editing, payload) : createRule(payload)), editing ? 'Rule updated' : 'Rule created');
    if (ok) { setEditor({ open: false, rule: null }); afterSave(); }
  };
  const loadHistory = (id) => { setRuleId(id); return run(async () => { setHistory(await getHistory(id)); }); };
  const ctx = {
    machines: dash.machines || [], signals, worklist: worklistFiltered, latest, sensor, setSensor, trendRows, trendRule,
    alerts: dash.alerts || [], scores: dash.health_scores || [], focus, setFocus, loading, busy,
    rules: rules.filter((r) => !machine || r.machine_id === machine), filteredTelemetry, history, ruleId, setRuleId, loadHistory, auto,
    openRule: (rule) => setEditor({ open: true, rule }),
    onAck: (id) => run(async () => { await acknowledgeAlert(id); await afterSave(); }, 'Alert acknowledged'),
    onRunAuto: () => run(async () => { const r = await runAutomation(); await afterSave(); return r; },
      (r) => `Scanned ${r.scanned}, evaluated ${r.created}, duplicates ${r.duplicate}, skipped ${r.skipped}, failed ${r.failed}`),
    onSync: () => run(async () => { const r = await syncConnectivity(machine); await afterSave(); return r; },
      (r) => `Scanned ${r.scanned}; created ${r.created}; duplicates ${r.duplicates}; no matching rule ${r.skipped}; failed ${r.failed}`),
    onManual: (id, value) => run(async () => {
      const r = await manualReading({ rule_id: id, reading_value: value, observed_at: new Date().toISOString(), source_event_key: `MANUAL:${Date.now()}:${Math.random().toString(36).slice(2)}` });
      await afterSave();
      return r;
    }, (r) => `Test sample evaluated: ${humanize(r?.state)}`),
  };

  return (
    <MaintPage
      title="Condition Monitoring" subtitle="Machine health, sensor readings, rules and condition alerts"
      feedback={feedback} actions={<RefreshButton onClick={() => refresh()} loading={loading || busy} />}
    >
      <Tabs value={view} onChange={setView} options={VIEWS} />
      <FilterBar summary={loading ? 'Loading…' : 'Auto-refreshes every 10 seconds'}>
        <FilterSelect label="Machine" value={machine} onChange={(v) => { setMachine(v); setParam(''); setSensor(''); }} placeholder="All machines" options={(dash.machines || []).map((m) => ({ value: m.machine_id, label: m.machine_name }))} />
        <FilterSelect label="Parameter" value={param} onChange={(v) => { setParam(v); setSensor(''); }} placeholder="All parameters" options={parameters.map((p) => ({ value: p, label: humanize(p) }))} />
      </FilterBar>
      {view === 'health' ? <HealthView ctx={ctx} /> : <SetupView ctx={ctx} />}
      <RuleDrawer show={editor.open} rule={editor.rule} machines={dash.machines || []} telemetry={telemetry} busy={busy} onClose={() => setEditor({ open: false, rule: null })} onSave={saveRule} />
    </MaintPage>
  );
}
