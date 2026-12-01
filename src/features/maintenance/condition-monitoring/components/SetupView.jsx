import React, { useState } from 'react';
import {
  Tabs, Section, Split, DataTable, Cell, StatusBadge, ChipBtn, Btn, PlusIcon, SelectField, NumberField, FilterSelect, EmptyState,
  FactGrid, humanize, fmtNum, fmtDateTime,
} from '../../components';

const TABS = [
  { value: 'rules', label: 'Rules' },
  { value: 'readings', label: 'Sensor readings' },
  { value: 'history', label: 'Evaluated history' },
  { value: 'tools', label: 'Evaluation tools' },
];

/** Administration: rules, raw readings, evaluated history and evaluation tools. */
export default function SetupView({ ctx }) {
  const { rules, filteredTelemetry, history, ruleId, setRuleId, loadHistory, openRule, auto, busy, onRunAuto, onSync, onManual } = ctx;
  const [tab, setTab] = useState('rules');
  const [sample, setSample] = useState('');
  const activeRules = rules.filter((r) => r.is_active);
  const ruleOptions = rules.map((r) => ({ value: r.rule_id, label: `${r.machine_name} · ${humanize(r.parameter_code)} · ${r.rule_code}` }));

  return (
    <>
      <Tabs value={tab} onChange={setTab} options={TABS} />

      {tab === 'rules' && (
        <Section title="Monitoring rules" subtitle="Machine-wise thresholds used to classify readings" flush actions={<Btn variant="solid" icon={<PlusIcon />} onClick={() => openRule(null)}>New rule</Btn>}>
          <DataTable rows={rules} rowKey="rule_id" pageSize={12} empty="No rules configured" emptyHint="Create a rule for a real machine and define its limits." columns={[
            { key: 'machine_name', label: 'Machine / parameter', render: (r) => <Cell main={r.machine_name} sub={humanize(r.parameter_code)} /> },
            { key: 'rule_code', label: 'Rule' },
            { key: 'warning_value', label: 'Warning', render: (r) => <span className="kit-num">{fmtNum(r.warning_value)} {r.unit}</span> },
            { key: 'critical_value', label: 'Alarm', render: (r) => <span className="kit-num">{fmtNum(r.critical_value)} {r.unit}</span> },
            { key: 'max_age_seconds', label: 'Stale after', render: (r) => `${r.max_age_seconds}s` },
            { key: 'is_active', label: 'State', render: (r) => <StatusBadge value={r.is_active ? 'ACTIVE' : 'DISABLED'} /> },
          ]} actions={(r) => (
            <>
              <ChipBtn onClick={() => openRule(r)}>Edit</ChipBtn>
              <ChipBtn onClick={() => { setTab('history'); loadHistory(r.rule_id); }}>History</ChipBtn>
            </>
          )} />
        </Section>
      )}

      {tab === 'readings' && (
        <Section title="Sensor readings" subtitle="Latest 80 stored readings (read-only)" flush>
          <DataTable rows={filteredTelemetry.slice(0, 80)} rowKey="reading_id" pageSize={15} empty="No readings for the current filters" columns={[
            { key: 'observed_at', label: 'Time', render: (x) => fmtDateTime(x.observed_at) },
            { key: 'machine_name', label: 'Machine' },
            { key: 'parameter_code', label: 'Parameter', render: (x) => humanize(x.parameter_code) },
            { key: 'reading_value', label: 'Reading', render: (x) => <b className="kit-num">{fmtNum(x.reading_value)} {x.unit}</b> },
            { key: 'cycle_no', label: 'Cycle' },
            { key: 'processing_status', label: 'Ingestion', render: (x) => <StatusBadge value={x.processing_status} /> },
          ]} />
        </Section>
      )}

      {tab === 'history' && (
        <Section
          title="Evaluated condition history" subtitle="Actual evaluated events for one rule" flush
          filters={<div className="mx-filters"><FilterSelect label="Rule" value={ruleId} onChange={(id) => { setRuleId(id); if (id) loadHistory(id); }} placeholder="Select rule" options={ruleOptions} /></div>}
        >
          {history?.readings?.length ? (
            <DataTable rows={history.readings} rowKey="reading_id" pageSize={15} columns={[
              { key: 'observed_at', label: 'Observed', render: (x) => fmtDateTime(x.observed_at) },
              { key: 'reading_value', label: 'Reading', render: (x) => <span className="kit-num">{fmtNum(x.reading_value)}</span> },
              { key: 'state', label: 'Evaluation', render: (x) => <StatusBadge value={x.state} /> },
              { key: 'source_system', label: 'Source', render: (x) => humanize(x.source_system) },
            ]} />
          ) : <EmptyState title="Select a rule" hint="Its evaluated condition events will appear here." />}
        </Section>
      )}

      {tab === 'tools' && (
        <Split ratio="even">
          <Section title="Automatic evaluation" subtitle="Evaluates new processed sensor messages against active rules. Never sends PLC commands.">
            <FactGrid cols={1} items={[
              ['Background worker', auto?.auto_evaluate_enabled ? 'Enabled' : 'Disabled'],
              ['PM scheduling from conditions', auto?.pm_work_orders_enabled ? 'Enabled by server policy' : 'Disabled by server policy'],
            ]} />
            <Btn variant="solid" disabled={busy} onClick={onRunAuto}>{busy ? 'Processing…' : 'Run evaluation now'}</Btn>
          </Section>
          <Section title="Historical sync" subtitle="Optional backfill of already-processed readings for configured rules. Readings before a rule's effective date are skipped.">
            <Btn disabled={busy} onClick={onSync}>{busy ? 'Evaluating…' : 'Sync historical readings'}</Btn>
          </Section>
          <Section title="Manual test sample" subtitle="One controlled value sent to the rule evaluator. Not live PLC data.">
            <div className="mx-inline">
              <SelectField label="Rule" placeholder="Select rule" value={ruleId} onChange={setRuleId} options={activeRules.map((r) => ({ value: r.rule_id, label: `${r.machine_name} · ${r.rule_code}` }))} />
              <NumberField label="Test value" value={sample} onChange={setSample} />
              <Btn disabled={busy || !ruleId || sample === ''} onClick={() => onManual(ruleId, Number(sample))}>Evaluate</Btn>
            </div>
          </Section>
        </Split>
      )}
    </>
  );
}
