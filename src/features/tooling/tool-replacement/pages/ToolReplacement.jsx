import React, { useCallback, useEffect, useState } from 'react';
import api from '../../../../shared/api/client.js';
import replacement from '../api/toolReplacement.service.js';
import {
  MaintPage, RefreshButton, KpiRow, Tabs, Section, FilterBar, FilterSelect, Segmented, DataTable, Pager, Cell, StatusBadge, ChipBtn, RecordCard, CardGrid, EmptyState, Btn,
  useFeedback, useAction, useAttemptKey, useLatest, useAutoRefresh, useToolMasters, ScopeBar, LifeBar, arr, errText, fmtDateTime, fmtNum,
} from '../../components';
import { RequestDrawer, RequestDetailDrawer, statusLabel, STATUS_FILTER, PAGE_SIZE, isActive } from '../components';

const TABS = [
  { value: 'replace', label: 'Replace a tool' },
  { value: 'requests', label: 'My requests' },
  { value: 'approvals', label: 'Approvals' },
  { value: 'history', label: 'History' },
];
const unpack = (r) => r?.data?.data ?? r?.data ?? r;
const rowsOf = (r) => { const d = unpack(r); return Array.isArray(d) ? d : d?.items ?? d?.rows ?? d?.events ?? d?.records ?? []; };

export default function ToolReplacement() {
  const feedback = useFeedback();
  const [run, busy] = useAction(feedback);
  const attempt = useAttemptKey();
  const latest = useLatest();
  const { masters, choices, company, setCompany, machine, setMachine, nameOf } = useToolMasters({ onError: feedback.fail });
  const [tab, setTab] = useState('replace');
  const [historyScope, setHistoryScope] = useState('MY_REQUESTS');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [installed, setInstalled] = useState([]);
  const [requests, setRequests] = useState([]);
  const [reasons, setReasons] = useState([]);
  const [paging, setPaging] = useState({ total: 0, offset: 0 });
  const [ok, setOk] = useState({ installed: false, requests: false });
  const [selectedTool, setSelectedTool] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [events, setEvents] = useState([]);

  const scope = tab === 'approvals' ? 'ASSIGNED_TO_ME' : tab === 'history' ? historyScope : 'MY_REQUESTS';

  const reload = useCallback(async (offset = 0) => {
    if (!company) return;
    const id = latest.next();
    setLoading(true);
    const rs = await Promise.allSettled([
      replacement.getReplacementRequests({ company_id: company, scope, status: status || 'ALL', machine_id: machine || undefined, limit: PAGE_SIZE, offset }),
      machine ? api.get('/tool-life-monitoring/runtime/current', { params: { company_id: company, machine_id: machine, limit: 100 } }) : Promise.resolve({ data: { data: [] } }),
      replacement.getReplacementReasons(company),
    ]);
    if (!latest.isCurrent(id)) return;
    const errors = [];
    if (rs[0].status === 'fulfilled') { setRequests(rowsOf(rs[0].value)); setPaging({ total: Number(unpack(rs[0].value)?.pagination?.total || 0), offset }); setOk((s) => ({ ...s, requests: true })); }
    else { errors.push(`Requests: ${errText(rs[0].reason)}`); setRequests([]); setOk((s) => ({ ...s, requests: false })); }
    if (rs[1].status === 'fulfilled') { setInstalled(rowsOf(rs[1].value).filter((x) => isActive(x.is_active))); setOk((s) => ({ ...s, installed: true })); }
    else { errors.push(`Installed tools: ${errText(rs[1].reason)}`); setInstalled([]); setOk((s) => ({ ...s, installed: false })); }
    if (rs[2].status === 'fulfilled') setReasons(rowsOf(rs[2].value)); else errors.push(`Reasons: ${errText(rs[2].reason)}`);
    if (errors.length) feedback.fail(errors.join(' | ')); else feedback.clear();
    setLoading(false);
  }, [company, machine, scope, status, feedback.fail, feedback.clear]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setInstalled([]); setRequests([]); setSelectedTool(null); setSelectedRequest(null); setOk({ installed: false, requests: false }); if (company) reload(); return () => latest.cancel(); }, [company, machine, scope, status]); // eslint-disable-line react-hooks/exhaustive-deps
  useAutoRefresh(() => { if (!busy) reload(paging.offset); }, 60000);

  const toolLabel = (id) => nameOf('tool', id);
  const machineLabel = (id) => nameOf('machine', id);

  const submitRequest = async (body) => {
    const key = attempt.keyFor(body);
    if (await run(() => replacement.requestToolReplacement({ ...body, idempotency_key: key }), 'Replacement request submitted. Wait for approval before changing the tool.')) {
      attempt.reset(); setSelectedTool(null); setTab('requests'); reload();
    }
  };
  const act = async (kind, r, body) => {
    const key = attempt.keyFor({ kind, id: r.request_id, body });
    const call = kind === 'approve' ? replacement.approveToolReplacement : kind === 'reject' ? replacement.rejectToolReplacement : replacement.executeToolReplacement;
    const msg = kind === 'approve' ? 'Request approved.' : kind === 'reject' ? 'Request rejected.' : 'Replacement completed; a new lifecycle was created.';
    if (await run(() => call(r.request_id, { ...body, idempotency_key: key }), msg)) { attempt.reset(); setSelectedRequest(null); reload(paging.offset); }
  };
  const inspect = async (r) => {
    setSelectedRequest(r); setEvents([]);
    try { setEvents(arr(rowsOf(await replacement.getReplacementRequestEvents(r.request_id, company)))); } catch (e) { feedback.fail(e); }
  };

  const v = (flag, n) => (flag ? n : '—');
  const requestColumns = [
    { key: 'tool_id', label: 'Tool', render: (r) => <Cell main={toolLabel(r.tool_id)} sub={`${machineLabel(r.machine_id)} · Slot ${r.tool_number}`} /> },
    { key: 'requested_at', label: 'Requested', render: (r) => fmtDateTime(r.requested_at) },
    { key: 'replacement_reason', label: 'Reason', render: (r) => r.replacement_reason || '—' },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} label={statusLabel(r.status)} /> },
  ];

  return (
    <MaintPage title="Tool Replacement" subtitle="Request a tool change, get it approved, then confirm the replacement" feedback={feedback} actions={<RefreshButton onClick={() => reload(paging.offset)} loading={loading} />}>
      <ScopeBar masters={masters} choices={choices} company={company} onCompany={setCompany} machine={machine} onMachine={setMachine} summary="Refreshes every minute" />
      <KpiRow items={[
        { label: 'Installed tools', value: v(ok.installed, installed.length) },
        { label: 'Warning', value: v(ok.installed, installed.filter((r) => r.life_status === 'WARNING').length), tone: 'warn' },
        { label: 'Replacement due', value: v(ok.installed, installed.filter((r) => r.life_status === 'CRITICAL').length), tone: 'bad' },
        { label: 'Requests shown', value: v(ok.requests, requests.length), tone: 'info' },
      ]} />
      <Tabs value={tab} onChange={(t) => { setTab(t); setStatus(''); }} options={TABS} />

      {tab === 'replace' && (
        <Section title="Choose the tool to replace" subtitle="Tools installed on the selected machine. A replacement needs an identified tool slot." flush>
          {installed.length === 0 ? <EmptyState title={loading ? 'Loading tools…' : 'No active installations on this machine'} /> : (
            <CardGrid>
              {installed.map((t) => (
                <RecordCard key={t.tool_life_result_id} title={toolLabel(t.tool_id)} subtitle={`Slot ${t.tool_number || 'not assigned'}`} status={t.life_status}
                  lines={[<LifeBar key="l" used={t.total_used} max={t.max_life_count} status={t.life_status} />, <small key="r">Remaining {fmtNum(t.remaining_life)} cycles</small>]}
                  action={<Btn variant={t.life_status === 'CRITICAL' ? 'solid' : 'default'} onClick={() => { attempt.reset(); setSelectedTool(t); }}>Replace</Btn>} />
              ))}
            </CardGrid>
          )}
        </Section>
      )}

      {tab !== 'replace' && (
        <Section
          title={tab === 'requests' ? 'My replacement requests' : tab === 'approvals' ? 'Requests assigned to me' : 'Replacement history'}
          subtitle={tab === 'approvals' ? 'Approve or reject only requests assigned to you.' : tab === 'history' ? 'Company-wide history needs the VIEW_ALL permission.' : 'Track your requests and what happens next.'}
          actions={tab === 'history' && <Segmented size="sm" value={historyScope} onChange={setHistoryScope} options={[{ value: 'MY_REQUESTS', label: 'Mine' }, { value: 'ALL', label: 'Company' }]} />}
          filters={<FilterBar><FilterSelect label="Status" value={status} onChange={setStatus} placeholder="All statuses" options={STATUS_FILTER} /></FilterBar>}
          flush
        >
          <DataTable loading={loading && !requests.length} rows={requests} rowKey="request_id" columns={requestColumns} empty="No requests in this view" actions={(r) => <ChipBtn onClick={() => inspect(r)}>Open</ChipBtn>} />
          <Pager page={Math.floor(paging.offset / PAGE_SIZE) + 1} pages={Math.max(1, Math.ceil(paging.total / PAGE_SIZE))} total={paging.total || requests.length} onChange={(p) => reload((p - 1) * PAGE_SIZE)} />
        </Section>
      )}

      <RequestDrawer show={!!selectedTool} tool={selectedTool} toolLabel={selectedTool ? toolLabel(selectedTool.tool_id) : ''} company={company} reasons={reasons} busy={busy} onClose={() => setSelectedTool(null)} onSubmit={submitRequest} />
      <RequestDetailDrawer
        request={selectedRequest} events={events} toolLabel={selectedRequest ? toolLabel(selectedRequest.tool_id) : ''} machineLabel={selectedRequest ? machineLabel(selectedRequest.machine_id) : ''}
        canDecide={tab === 'approvals'} busy={busy} onClose={() => setSelectedRequest(null)} onAction={act}
      />
    </MaintPage>
  );
}
