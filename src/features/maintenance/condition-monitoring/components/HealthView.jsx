import React from 'react';
import {
  KpiRow, Section, Split, CardGrid, ReadingTile, AttentionItem, StatusBadge, TrendChart, DataTable, Cell, EmptyState,
  FilterSelect, Btn, humanize, fmtNum, fmtDateTime,
} from '../../components';

const FOCUS = ['CRITICAL', 'WARNING', 'STALE', 'NO_DATA', 'UNKNOWN', 'NORMAL'];
const keyOf = (x) => `${x.machine_id}|${x.parameter_code}`;

/** Live machine health: what needs attention, current readings, trend, alerts and scores. */
export default function HealthView({ ctx }) {
  const { signals, worklist, latest, sensor, setSensor, trendRows, trendRule, alerts, scores, machines, focus, setFocus, loading, busy, onAck } = ctx;
  const count = (s) => signals.filter((x) => x.display_state === s).length;
  const tasks = (worklist.items || []).filter((x) => focus === 'all' || x.status === focus);
  const chosen = latest.find((x) => keyOf(x) === sensor);
  const nameOf = (id) => machines.find((m) => m.machine_id === id)?.machine_name || id;

  return (
    <div className="mx-stack">
      <KpiRow items={[
        { label: 'Monitored rules', value: signals.length, hint: 'Active configured rules' },
        { label: 'Normal', value: count('NORMAL'), tone: 'ok', hint: 'Within limits' },
        { label: 'Warning', value: count('WARNING'), tone: 'warn', hint: 'Attention needed' },
        { label: 'Critical', value: count('CRITICAL'), tone: 'bad', hint: 'Alarm reached' },
        { label: 'No data / stale', value: count('NO_DATA') + count('STALE'), tone: 'info', hint: 'Cannot assume healthy' },
      ]} />

      <Section
        title="Needs attention" subtitle="Prioritised from current readings and each machine's limits. These are recommendations, not work orders." flush
        actions={<FilterSelect label="Show" value={focus === 'all' ? '' : focus} onChange={(v) => setFocus(v || 'all')} placeholder="All conditions" options={FOCUS.map((f) => ({ value: f, label: humanize(f) }))} />}
      >
        {tasks.length ? tasks.map((t) => (
          <AttentionItem
            key={t.rule_id} status={t.status}
            title={`${t.machine_name} · ${humanize(t.parameter_code)}`}
            subtitle={`${t.rule_code} · ${fmtNum(t.reading_value)} ${t.unit} · ${fmtDateTime(t.observed_at)}`}
            detail={<><b>{t.reason}</b><div>{t.recommended_action}</div><small>Warning {fmtNum(t.warning_value)} · Alarm {fmtNum(t.critical_value)} {t.unit} · {t.evaluation_persisted ? 'Event confirmed' : 'Live assessment only'}{t.simulated ? ' · Simulator source' : ''}</small></>}
            action={<Btn onClick={() => { setSensor(keyOf(t)); document.getElementById('cm-trend')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}>Inspect trend</Btn>}
          />
        )) : <EmptyState title="Nothing matches this filter" hint="Create monitoring rules in Rules & setup to start condition-based assessment." />}
      </Section>

      {(worklist.unconfigured || []).length > 0 && (
        <Section title="Sensor streams without a rule" subtitle="Incoming readings that are not classified yet" flush>
          <DataTable rows={worklist.unconfigured} pageSize={6} columns={[
            { key: 'machine_name', label: 'Machine' },
            { key: 'parameter_code', label: 'Parameter', render: (x) => humanize(x.parameter_code) },
            { key: 'reading_value', label: 'Reading', render: (x) => `${fmtNum(x.reading_value)} ${x.unit || ''}` },
            { key: 'observed_at', label: 'Observed', render: (x) => fmtDateTime(x.observed_at) },
          ]} />
        </Section>
      )}

      <Section title="Live sensor values" subtitle="Latest stored reading per stream. Received does not mean evaluated or healthy." flush>
        {latest.length ? (
          <CardGrid min={240}>
            {latest.map((x) => {
              const rule = signals.find((r) => r.machine_id === x.machine_id && r.parameter_code === x.parameter_code);
              return (
                <ReadingTile
                  key={keyOf(x)} label={humanize(x.parameter_code)} value={fmtNum(x.reading_value)} unit={x.unit}
                  caption={`${x.machine_name} · ${x.source_machine_code || '—'}`}
                  status={rule ? rule.display_state : 'NOT_CONFIGURED'} statusLabel={rule ? undefined : 'Not configured'}
                  time={fmtDateTime(x.observed_at)} selected={sensor === keyOf(x)} onClick={() => setSensor(keyOf(x))}
                />
              );
            })}
          </CardGrid>
        ) : <EmptyState title="No sensor readings for these filters" hint="Check MQTT event ingestion and the machine / parameter filters." />}
      </Section>

      <Split>
        <Section title="Reading trend" subtitle={chosen ? `${chosen.machine_name} · ${humanize(chosen.parameter_code)}` : 'Select a sensor above'}>
          <div id="cm-trend">
            <TrendChart
              points={trendRows.map((x) => ({ value: x.reading_value, label: fmtDateTime(x.observed_at) }))}
              unit={chosen?.unit} warning={trendRule?.warning_value} critical={trendRule?.critical_value}
            />
          </div>
        </Section>
        <Section title="Condition alerts" subtitle="Latest abnormal state per rule" flush>
          {alerts.length ? alerts.map((a) => (
            <AttentionItem
              key={a.alert_id} status={a.severity} title={a.machine_name}
              subtitle={`${humanize(a.rule_name)} · ${fmtNum(a.last_value)} ${a.unit}`}
              detail={<small>Opened {fmtDateTime(a.opened_at)}</small>}
              action={<Btn disabled={busy || !!a.acknowledged_at} onClick={() => onAck(a.alert_id)}>{a.acknowledged_at ? 'Acknowledged' : 'Acknowledge'}</Btn>}
            />
          )) : <EmptyState title="No active alerts" hint="Unconfigured streams are never treated as normal." />}
        </Section>
      </Split>

      <Section title="Machine health scores" subtitle="Weighted scores from configured rules (marked partial when incomplete)" flush>
        <DataTable loading={loading && !scores.length} rows={scores} rowKey="score_id" empty="No calculated scores yet" columns={[
          { key: 'machine_id', label: 'Machine', render: (h) => <Cell main={nameOf(h.machine_id)} /> },
          { key: 'score', label: 'Score', render: (h) => <b className="kit-num">{h.score == null ? '—' : fmtNum(h.score)}</b> },
          { key: 'result_status', label: 'Result', render: (h) => <StatusBadge value={h.result_status} /> },
          { key: 'as_of_ts', label: 'As of', render: (h) => fmtDateTime(h.as_of_ts) },
        ]} />
      </Section>
    </div>
  );
}
