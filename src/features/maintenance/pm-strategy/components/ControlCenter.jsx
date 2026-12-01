import React from 'react';
import { KpiRow, Section, Split, BarList, Meter, StatusBadge, EmptyState, Btn, fmtNum, fmtDateTime, humanize } from '../../components';

const TRIGGERS = ['TIME', 'RUNTIME', 'COUNT', 'CONDITION'];

/** Counter progress for RUNTIME / COUNT strategies, derived from the latest snapshot. */
export function counterMetric(strategy, snapshot, frequencies) {
  if (!['RUNTIME', 'COUNT'].includes(strategy.trigger_type)) return null;
  if (!snapshot) return { available: false, label: 'No counter reading' };
  const value = Number(snapshot.counter_value);
  const next = Number(snapshot.next_threshold);
  if (!Number.isFinite(value) || !Number.isFinite(next)) return { available: false, label: 'Invalid reading' };
  const interval = Number(strategy.frequency_value) || Number(frequencies.find((f) => String(f.frequency_id) === String(strategy.frequency_id))?.frequency_value);
  const remain = Math.max(0, next - value);
  const base = Number(strategy.initial_counter_value || 0);
  const pct = interval > 0 ? ((((value - base) % interval) + interval) % interval / interval) * 100 : 0;
  const sampleTime = new Date(snapshot.sample_ts).getTime();
  const stale = !Number.isFinite(sampleTime) || Date.now() - sampleTime > 5 * 60 * 1000;
  let state = 'ON_TRACK';
  if (stale) state = 'STALE';
  else if (remain <= 0) state = 'THRESHOLD_REACHED';
  else if (interval > 0 && remain / interval <= 0.1) state = 'APPROACHING_DUE';
  return { available: true, value, next, remain, pct, stale, state, unit: strategy.trigger_type === 'RUNTIME' ? 'h' : 'cycles' };
}

const fmtCounter = (v, type) => (type === 'COUNT' ? Math.round(v).toLocaleString('en-IN') : fmtNum(v, 2));

/** Overview: coverage KPIs, one row per active strategy, and trigger mix. */
export default function ControlCenter({ strategies, frequencies, events, snapshots, machineName, canEvaluate, busy, onEvaluate, onOpenEvents, ready }) {
  const active = strategies.filter((s) => s.is_active);
  const activeIds = new Set(active.map((s) => String(s.strategy_id)));
  const visibleEvents = events.filter((e) => activeIds.has(String(e.strategy_id)));
  const snapByStrategy = new Map(snapshots.map((x) => [String(x.strategy_id), x]));
  const machines = new Set(active.map((s) => String(s.machine_id)).filter(Boolean)).size;

  const rows = active.map((s) => {
    const mine = visibleEvents.filter((e) => String(e.strategy_id) === String(s.strategy_id));
    const latest = mine.reduce((a, e) => (!a || new Date(e.due_ts || e.due_date) > new Date(a.due_ts || a.due_date) ? e : a), null);
    const f = frequencies.find((x) => String(x.frequency_id) === String(s.frequency_id));
    const freq = s.frequency_value ? `${s.frequency_value} ${s.frequency_unit || ''}` : f ? `${f.frequency_value} ${f.frequency_unit}` : 'Condition based';
    return { s, count: mine.length, latest, freq, metric: counterMetric(s, snapByStrategy.get(String(s.strategy_id)), frequencies) };
  }).sort((a, b) => b.count - a.count);

  const v = (n) => (ready ? n : '—');
  return (
    <div className="mx-stack">
      <KpiRow items={[
        { label: 'Active strategies', value: v(active.length), hint: 'Active revisions' },
        { label: 'Machines covered', value: v(machines), hint: 'With PM rules', tone: 'ok' },
        { label: 'With due events', value: v(rows.filter((r) => r.count > 0).length), hint: 'Strategies, not occurrences', tone: 'info' },
        { label: 'Trigger types in use', value: v(TRIGGERS.filter((t) => active.some((s) => s.trigger_type === t)).length), hint: 'Time · Runtime · Count · Condition', tone: 'warn' },
      ]} />
      <Split>
        <Section
          title="Machine maintenance radar" subtitle="One row per active strategy — select one to see its due events" flush
          actions={canEvaluate && <Btn disabled={busy} onClick={onEvaluate}>Evaluate calendar due</Btn>}
        >
          {rows.length === 0 ? <EmptyState title="No active strategies" hint="Create a strategy and activate it to see it here." /> : rows.map(({ s, count, latest, freq, metric }) => (
            <button type="button" key={s.strategy_id} className="mx-rowlink" onClick={() => onOpenEvents(s.strategy_id)}>
              <div className="mx-rowlink__main">
                <b>{s.strategy_name}</b>
                <small>{machineName(s.machine_id)} · {humanize(s.trigger_type)} · {freq}</small>
              </div>
              {metric ? (
                metric.available ? (
                  <div style={{ width: 240 }}>
                    <div className="mx-counter">
                      <span><small>Current</small><b>{fmtCounter(metric.value, s.trigger_type)}</b></span>
                      <span><small>Next due</small><b>{fmtCounter(metric.next, s.trigger_type)}</b></span>
                      <span><small>Remaining</small><b>{fmtCounter(metric.remain, s.trigger_type)} {metric.unit}</b></span>
                    </div>
                    <Meter value={metric.pct} tone={metric.state === 'ON_TRACK' ? 'ok' : 'warn'} label="Progress to next due" />
                  </div>
                ) : <span className="mx-muted">{metric.label}</span>
              ) : (
                <div style={{ textAlign: 'right' }}>
                  <b>{count} event{count === 1 ? '' : 's'}</b>
                  <div className="mx-muted">{latest ? `Latest ${fmtDateTime(latest.due_ts || latest.due_date)}` : 'None recorded'}</div>
                </div>
              )}
              {metric?.available && <StatusBadge value={metric.state} />}
            </button>
          ))}
        </Section>
        <Section title="Trigger coverage" subtitle="Active strategies only">
          <BarList total={active.length || 1} items={TRIGGERS.map((t) => ({ label: humanize(t), value: active.filter((s) => s.trigger_type === t).length }))} />
          <p className="mx-callout">Due events are scheduling evidence. Work order status (pending, completed, overdue) lives in Maintenance Schedule.</p>
        </Section>
      </Split>
    </div>
  );
}
