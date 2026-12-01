import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { maintenanceScheduleApi as api } from '../api/maintenanceSchedule.service';
import { MaintPage, RefreshButton, Tabs, useFeedback, useAutoRefresh, todayKey, shiftDay, weekStart } from '../../components';
import { MyWorkView, ManageView, WorkOrderDrawer } from '../components';

const VIEWS = [
  { value: 'my', label: 'My work' },
  { value: 'manage', label: 'Management' },
];

export default function MaintenanceSchedule() {
  const feedback = useFeedback();
  const [view, setView] = useState('my');
  const [day, setDay] = useState(todayKey);
  const [access, setAccess] = useState(null);
  const [mine, setMine] = useState([]);
  const [week, setWeek] = useState([]);
  const [lookups, setLookups] = useState({ technicians: [], strategies: [] });
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [version, setVersion] = useState(0);

  const from = useMemo(() => `${shiftDay(weekStart(day), -14)}T00:00:00+05:30`, [day]);
  const to = useMemo(() => `${shiftDay(weekStart(day), 21)}T00:00:00+05:30`, [day]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const a = await api.access();
      setAccess(a);
      const list = (x) => (Array.isArray(x) ? x : []);
      const [m, w, l, backlog] = await Promise.all([
        a.execute ? api.myWorkOrders({ limit: 100, page: 1, from, to }) : [],
        a.view ? api.workOrders({ period: 'ALL', limit: 100, page: 1, from, to }) : [],
        a.config ? api.lookups() : { technicians: [], strategies: [] },
        a.execute ? api.myWorkOrders({ limit: 100, page: 1, period: 'OVERDUE' }) : [],
      ]);
      setMine([...new Map([...list(m), ...list(backlog)].map((j) => [j.maintenance_id, j])).values()]);
      setWeek(list(w));
      setLookups(l || { technicians: [], strategies: [] });
      feedback.clear();
    } catch (e) { feedback.fail(e); } finally { setLoading(false); }
  }, [from, to, feedback.fail, feedback.clear]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { refresh(); }, [refresh]);
  useAutoRefresh(refresh, 60000);

  const open = (job) => { feedback.clear(); setSelected(job); };
  const changed = () => { setVersion((v) => v + 1); refresh(); };
  const technicians = lookups.technicians || [];

  return (
    <MaintPage
      title="Maintenance Schedule" subtitle="Plan, assign and carry out preventive maintenance" feedback={feedback}
      actions={<RefreshButton onClick={() => { refresh(); setVersion((v) => v + 1); }} loading={loading} />}
    >
      <Tabs value={view} onChange={(v) => { setView(v); setSelected(null); }} options={VIEWS} />
      {view === 'my'
        ? <MyWorkView jobs={mine} day={day} setDay={setDay} technicians={technicians} canExecute={!access || access.execute} onOpen={open} />
        : <ManageView access={access} lookups={lookups} weekJobs={week} day={day} setDay={setDay} feedback={feedback} version={version} onOpen={open} />}
      <WorkOrderDrawer
        key={selected?.maintenance_id || 'none'} job={selected} mode={view} access={access} technicians={technicians}
        feedback={feedback} onClose={() => setSelected(null)} onChanged={changed}
      />
    </MaintPage>
  );
}
