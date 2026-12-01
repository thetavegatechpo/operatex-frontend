import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { spareApi } from '../api/spare-parts.service';
import {
  MaintPage, RefreshButton, KpiRow, Tabs, Section, SearchBox, Btn, PlusIcon, DataTable, Cell, StatusBadge,
  BarList, ChipBtn, EmptyState, useFeedback, useAction, fmtNum, fmtDateTime, humanize, matchesText,
} from '../../components';
import { SpareDrawer, StockDrawer, UsageDrawer } from '../components';

const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'catalog', label: 'Spare catalog' },
  { value: 'usage', label: 'Usage history' },
];

export default function SpareParts() {
  const feedback = useFeedback();
  const [run, busy] = useAction(feedback);
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [access, setAccess] = useState({ view: false, config: false, issue: false, report: false });
  const [dashboard, setDashboard] = useState(null);
  const [spares, setSpares] = useState([]);
  const [usage, setUsage] = useState([]);
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [drawer, setDrawer] = useState({ name: '', row: null });

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const a = await spareApi.access();
      setAccess(a);
      if (!a.view) { feedback.fail('Spare Parts viewing permission is not assigned to this account.'); return; }
      const [d, s, u, w] = await Promise.all([
        spareApi.dashboard(), spareApi.spares(),
        a.report ? spareApi.usage() : Promise.resolve([]),
        a.issue ? spareApi.workOrders() : Promise.resolve([]),
      ]);
      setDashboard(d); setSpares(s); setUsage(u); setOrders(w);
    } catch (e) { feedback.fail(e); } finally { setLoading(false); }
  }, [feedback.fail]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { refresh(); }, [refresh]);

  const open = (name, row = null) => { feedback.clear(); setDrawer({ name, row }); };
  const close = () => setDrawer({ name: '', row: null });
  const save = (fn, msg) => async (form) => { if (await run(() => fn(form), msg)) { close(); refresh(); } };

  const rows = useMemo(() => spares.filter((s) => matchesText(s, search, ['spare_code', 'spare_name'])), [spares, search]);

  const columns = [
    { key: 'spare_name', label: 'Part', render: (r) => <Cell main={r.spare_name} sub={r.spare_code} /> },
    { key: 'unit', label: 'Unit' },
    { key: 'min_stock', label: 'Min target', render: (r) => <span className="kit-num">{fmtNum(r.min_stock)}</span> },
    { key: 'stock_source', label: 'Stock handling', render: (r) => <StatusBadge value={r.stock_source || 'NOT_CONFIGURED'} label={r.stock_source ? humanize(r.stock_source) : 'Not configured'} /> },
    { key: 'consumed_qty', label: 'Used', render: (r) => <span className="kit-num">{fmtNum(r.consumed_qty)} {r.unit}</span> },
    { key: 'is_active', label: 'Status', render: (r) => <StatusBadge value={r.is_active ? 'ACTIVE' : 'INACTIVE'} /> },
  ];
  const rowActions = (r) => (
    <>
      {access.config && <ChipBtn onClick={() => open('spare', r)}>Edit</ChipBtn>}
      {access.config && <ChipBtn onClick={() => open('stock', r)}>Stock setup</ChipBtn>}
      {access.issue && r.is_active && r.stock_config_id && <ChipBtn onClick={() => open('usage', r)}>Use</ChipBtn>}
    </>
  );

  const usageColumns = [
    { key: 'consumed_ts', label: 'When', render: (r) => fmtDateTime(r.consumed_ts) },
    { key: 'spare_name', label: 'Spare', render: (r) => <Cell main={r.spare_name} sub={r.spare_code} /> },
    { key: 'machine_name', label: 'Machine', render: (r) => r.machine_name || r.machine_id },
    { key: 'qty', label: 'Quantity', render: (r) => <span className="kit-num">{fmtNum(r.qty)} {r.unit}</span> },
    { key: 'stock_source', label: 'Stock handling', render: (r) => humanize(r.stock_source) },
    { key: 'inventory_issue_reference', label: 'Issue ref.' },
  ];

  const actions = (
    <>
      <RefreshButton onClick={refresh} loading={loading} />
      {access.issue && <Btn variant="solid" icon={<PlusIcon />} onClick={() => open('usage')}>Record usage</Btn>}
    </>
  );

  return (
    <MaintPage title="Spare Parts" subtitle="What parts exist, how stock is handled, and where maintenance used them." actions={actions} feedback={feedback}>
      <KpiRow items={[
        { label: 'Spare types', value: dashboard?.total_spares ?? '—', hint: 'Registered records' },
        { label: 'Active spares', value: dashboard?.active_spares ?? '—', hint: 'Usable in maintenance', tone: 'ok' },
        { label: 'Missing stock setup', value: dashboard?.without_stock_source ?? '—', hint: 'Need configuration', tone: 'warn' },
        { label: 'Usage entries', value: dashboard?.total_consumption_records ?? '—', hint: 'Recorded in maintenance', tone: 'info' },
      ]} />
      <Tabs value={tab} onChange={setTab} options={TABS} />

      {tab === 'overview' && (
        <div className="mx-split mx-split--even">
          <Section title="Stock handling" subtitle="How each spare's stock is sourced">
            <BarList items={[
              { label: 'External stock', value: dashboard?.external_stock || 0, tone: 'info' },
              { label: 'Not tracked', value: dashboard?.not_tracked || 0, tone: 'mute' },
              { label: 'Not configured', value: dashboard?.without_stock_source || 0, tone: 'warn' },
            ]} />
            <p className="mx-callout">Minimum stock is a target, not proof of physical stock. Connect an external inventory system before relying on balances.</p>
          </Section>
          <Section title="Ready for usage entry" subtitle="Running maintenance executions">
            <div className="kit-stat__value">{orders.length}</div>
            <p className="mx-muted">{access.issue ? 'Work orders currently in progress that can consume spares.' : 'You do not have permission to record usage.'}</p>
            {access.issue && <Btn variant="solid" onClick={() => open('usage')}>Record usage</Btn>}
          </Section>
        </div>
      )}

      {tab === 'catalog' && (
        <Section
          title="Spare catalog" subtitle="Registered spares with their usage totals" flush
          actions={<>
            <SearchBox value={search} onChange={setSearch} placeholder="Search code or name" />
            {access.config && <Btn variant="solid" icon={<PlusIcon />} onClick={() => open('spare')}>Add spare</Btn>}
          </>}
        >
          <DataTable columns={columns} rows={rows} loading={loading} rowKey="spare_id" actions={rowActions} pageSize={12} empty="No matching spares" emptyHint="Add real parts to start tracking usage." />
        </Section>
      )}

      {tab === 'usage' && (
        <Section title="Usage history" subtitle="Recorded consumption linked to maintenance" flush actions={access.issue && <Btn variant="solid" icon={<PlusIcon />} onClick={() => open('usage')}>Record usage</Btn>}>
          {access.report
            ? <DataTable columns={usageColumns} rows={usage} loading={loading} rowKey="event_id" pageSize={15} empty="No usage recorded yet" />
            : <EmptyState title="Reporting permission required" hint="Ask an administrator to grant report access." />}
        </Section>
      )}

      <SpareDrawer show={drawer.name === 'spare'} spare={drawer.row} busy={busy} onClose={close}
        onSave={save((f) => (drawer.row ? spareApi.update(drawer.row.spare_id, f) : spareApi.create(f)), 'Spare saved')} />
      <StockDrawer show={drawer.name === 'stock'} spare={drawer.row} busy={busy} onClose={close}
        onSave={save((f) => spareApi.stock(drawer.row.spare_id, f), 'Stock handling updated')} />
      <UsageDrawer show={drawer.name === 'usage'} spare={drawer.row} spares={spares} orders={orders} busy={busy} onClose={close}
        onSave={save((f) => spareApi.consume(f), 'Usage recorded')} />
    </MaintPage>
  );
}
