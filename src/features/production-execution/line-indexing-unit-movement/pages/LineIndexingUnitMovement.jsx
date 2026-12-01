import React, { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getUnitPositions, getMovementRuntime, getUnitPositionRows,
  getStationIndexEventRows, getWf07RouteSteps, getIndexingRuleMaster,
  getIndexingRuleRows, getWf07VisualizationBootstrap
} from "../api/lineIndexingUnitMovement.service.js";
import { Modal } from "react-bootstrap";
import { Settings2 as ConfigIcon, RefreshCw as RefreshIcon } from "lucide-react";
import { PageHead, Btn, Segmented } from "../../../../shared/ui/Kit.jsx";
import ConfigFlow from "../../../../shared/components/ConfigFlow.jsx";
import "../../../../shared/components/PlanningModule.css";
import "./LineIndexingUnitMovement.css";

const unpack = response => response?.data?.data ?? response?.data ?? response ?? {};
const array = data => Array.isArray(data) ? data : Array.isArray(data?.records) ? data.records : Array.isArray(data?.rows) ? data.rows : Array.isArray(data?.data) ? data.data : Array.isArray(data?.route_master) ? data.route_master : Array.isArray(data?.lines) ? data.lines : [];
const stepRows = response => array(unpack(response)?.route_steps);
const errText = error => error?.response?.data?.message || error?.message || "Unable to load records";
const when = value => value ? new Date(value).toLocaleString() : "—";
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const titleLine = line => `${line.line_name || line.line_code || "Unnamed line"}${line.line_code && line.line_name ? ` · ${line.line_code}` : ""}`;
const titleRoute = route => `${route.route_name || route.route_code || "Route"}${route.route_code && route.route_name ? ` · ${route.route_code}` : ""}`;
const routeReady = step => Boolean(step.is_active) && String(step.operation_status).toUpperCase() === "ACTIVE";

export default function LineIndexingUnitMovement() {
  const [lineId, setLineId] = useState("");
  const [routeId, setRouteId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("line");
  const [configOpen, setConfigOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [speed, setSpeed] = useState(2);
  const [eventFrom, setEventFrom] = useState("");
  const [focusStation, setFocusStation] = useState("");
  const scrollRef = useRef(null);
  const stationRefs = useRef({});

  const bootstrapQuery = useQuery({
    queryKey:["wf07-visualization-bootstrap"], queryFn:getWf07VisualizationBootstrap,
    staleTime:60000, retry:1
  });
  const bootstrap = unpack(bootstrapQuery.data);
  const lines = useMemo(() => array(bootstrap?.lines).filter(l=>l.line_id),[bootstrapQuery.data]);
  const chosenLine = lines.find(l => l.line_id === lineId);
  const companyId = chosenLine?.company_id || "";
  const catalog = useMemo(() => array(bootstrap?.route_steps),[bootstrapQuery.data]);
  const routeMaster = useMemo(() => {
    const byId = new Map();
    catalog.forEach(step=>{
      if(!byId.has(step.route_id)) byId.set(step.route_id,step);
    });
    return [...byId.values()];
  },[catalog]);

  // Deep links from Line Master/Traceability, but never require UUID typing.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const line = params.get("line_id");
    const unit = params.get("unit_id");
    if (ID.test(line || "")) setLineId(line);
    if (ID.test(unit || "")) setUnitId(unit);
  }, []);
  useEffect(() => { if (!lineId && lines.length === 1) setLineId(lines[0].line_id); },[lines,lineId]);

  const availableIds = useMemo(() => [...new Set(catalog.filter(s=>s.line_id===lineId).map(s=>s.route_id))],[catalog,lineId]);
  const availableRoutes = useMemo(() => availableIds.map(id=>{
    const r = routeMaster.find(row=>row.route_id===id);
    return {route_id:id, route_name:r?.route_name || catalog.find(row=>row.route_id===id)?.route_name,
      route_code:r?.route_code || catalog.find(row=>row.route_id===id)?.route_code,
      status:r?.status};
  }),[availableIds,routeMaster,catalog]);
  useEffect(() => {
    if (!availableIds.includes(routeId)) setRouteId(availableIds.length === 1 ? availableIds[0] : "");
  },[availableIds,routeId]);
  useEffect(() => { setRouteId(""); setUnitId(""); setFocusStation(""); },[lineId]);
  const steps = useMemo(()=> catalog.filter(s=>s.route_id===routeId && s.line_id===lineId).sort((a,b)=>Number(a.sequence_no)-Number(b.sequence_no)),[catalog,routeId]);
  const positionsQuery = useQuery({
    queryKey:["wf07-position",companyId,lineId],
    queryFn:()=>getUnitPositions({company_id:companyId,line_id:lineId}),
    enabled:Boolean(companyId && lineId && routeId), refetchInterval:5000
  });
  const positions = useMemo(()=>getUnitPositionRows(positionsQuery.data),[positionsQuery.data]);
  const stepIds = useMemo(()=>new Set(steps.map(s=>s.route_step_id)),[steps]);
  const tracked = useMemo(()=>positions.filter(p=>stepIds.has(p.current_route_step_id)),[positions,stepIds]);
  const current = tracked.find(p=>p.unit_id===unitId) || null;
  const statusCounts = useMemo(()=>{
    const map = new Map();tracked.forEach(p=>map.set(p.current_route_step_id,(map.get(p.current_route_step_id)||0)+1));return map;
  },[tracked]);
  const eventsQuery = useQuery({
    queryKey:["wf07-unit-history",companyId,lineId,unitId],
    queryFn:()=>getMovementRuntime({company_id:companyId,line_id:lineId,unit_id:unitId}),
    enabled:Boolean(companyId && lineId && routeId && ID.test(unitId)),refetchInterval:5000
  });
  const allEvents = useMemo(()=>getStationIndexEventRows(eventsQuery.data)
    .filter(e=>e.unit_id===unitId && (!eventFrom || new Date(e.event_ts)>=new Date(eventFrom)))
    .sort((a,b)=>new Date(a.event_ts)-new Date(b.event_ts)),[eventsQuery.data,unitId,eventFrom]);
  useEffect(()=>{setPlaying(false);setCursor(0);},[unitId,eventFrom,view]);
  useEffect(()=>{
    if (!playing || !allEvents.length) return undefined;
    const timer = setInterval(()=>setCursor(n=>{
      if (n >= allEvents.length-1) { setPlaying(false); return n; }
      return n+1;
    }),speed*1000);
    return ()=>clearInterval(timer);
  },[playing,allEvents.length,speed]);
  const replayEvent = view==="replay" ? allEvents[Math.min(cursor,allEvents.length-1)] : null;
  const selectedStepId = replayEvent?.to_route_step_id || current?.current_route_step_id;
  const selectedIndex = steps.findIndex(s=>s.route_step_id===selectedStepId);
  const actualStep = steps[selectedIndex];
  useEffect(()=>{
    const element=stationRefs.current[selectedStepId];
    if (element && scrollRef.current) element.scrollIntoView({behavior:"smooth",block:"nearest",inline:"center"});
  },[selectedStepId,view]);
  const rulesQuery = useQuery({
    queryKey:["wf07-rules",companyId,lineId],
    queryFn:()=>getIndexingRuleMaster({company_id:companyId,line_id:lineId}),
    enabled: Boolean(companyId && lineId && routeId && configOpen),staleTime:15000
  });
  const rules = useMemo(()=>getIndexingRuleRows(rulesQuery.data),[rulesQuery.data]);
  const displayUnits = tracked.filter(p=>`${p.unit_id} ${p.position_status||""}`.toLowerCase().includes(search.toLowerCase()));
  const loadError = bootstrapQuery.error || positionsQuery.error;
  const busy = bootstrapQuery.isLoading;
  const readyCount = steps.filter(routeReady).length;

  return <main className="wf07-page container-fluid ox-master-scope">
    <PageHead crumb="PRODUCTION EXECUTION" title="Line Indexing & Unit Movement" subtitle="See where each real unit is, which station is next and what is blocking the route">
      <div className="kit-head__actions">
        <div className="wf07-live"><span className="wf07-live-dot"/>{loadError ? "Connection issue" : !routeId ? "Select route" : positionsQuery.isFetching ? "Refreshing positions" : positionsQuery.data ? "Live · every 5 sec" : "Connecting…"}</div>
        <Btn onClick={()=>setConfigOpen(true)} icon={<ConfigIcon size={15}/>}>Configuration</Btn>
      </div>
    </PageHead>
    <section className="wf07-selector" aria-label="Production line and route selection">
      <label>Production line<select value={lineId} onChange={e=>setLineId(e.target.value)} disabled={bootstrapQuery.isLoading}>
        <option value="">{bootstrapQuery.isLoading ? "Loading lines…" : "Choose your production line"}</option>
        {lines.map(line=><option value={line.line_id} key={line.line_id}>{titleLine(line)}</option>)}
      </select></label>
      <label>Manufacturing route<select value={routeId} onChange={e=>{setRouteId(e.target.value);setUnitId("");setFocusStation("");}} disabled={!lineId || bootstrapQuery.isLoading}>
        <option value="">{bootstrapQuery.isLoading ? "Loading saved routes…" : availableRoutes.length ? "Choose a configured route" : "No route steps configured for this line"}</option>
        {availableRoutes.map(route=><option value={route.route_id} key={route.route_id}>{titleRoute(route)}</option>)}
      </select></label>
      <div className="wf07-selector-actions"><Btn onClick={()=>{bootstrapQuery.refetch();if(routeId)positionsQuery.refetch();}} icon={<RefreshIcon size={15}/>}>Refresh</Btn></div>
    </section>
    {loadError && <div role="alert" className="wf07-error">{errText(loadError)}. Could not load the WF07 data. Confirm that the backend is reachable and the logged-in user has a company context. No live connection is claimed until data loads.</div>}
    {!lineId && !busy && <div className="wf07-hint">Select a production line by name. The application reads its company and line identifiers automatically from Line Master.</div>}
    {lineId && !routeId && !busy && <div className="wf07-hint">{availableRoutes.length ? "Select a route to visualize its configured stations." : "No route steps were returned for this line. Open Route & step setup to check station/route mappings."}</div>}
    {routeId && <>
      <section className="wf07-summary" aria-label="Route summary">
        <div><small>Configured steps</small><strong>{steps.length}</strong><span>Loaded from route_step</span></div>
        <div><small>Operationally ready</small><strong>{readyCount}/{steps.length}</strong><span>{readyCount===steps.length?"All steps active":"Check inactive steps / operations"}</span></div>
        <div><small>Units on this route</small><strong>{tracked.length}</strong><span>Current database positions</span></div>
        <div><small>Selected unit</small><strong className="wf07-summary-status">{current?.position_status || (unitId ? "No route position" : "Not selected")}</strong><span>{actualStep?.station_name || "Select a unit to locate it"}</span></div>
      </section>
      <div className="ox-plan-views"><Segmented options={[{value:"line",label:"Live line"},{value:"replay",label:"Movement replay"},{value:"units",label:"Units on line"}]} value={view} onChange={setView}/></div>
      {(view==="line" || view==="replay") && <>
        <section className="wf07-heading"><div><h2>Station journey</h2><p>Actual route sequence · {steps.length} configured steps · scroll to explore longer lines</p></div><label>Follow unit<select value={unitId} onChange={e=>setUnitId(e.target.value)}><option value="">All units — station occupancy</option>{tracked.map(p=><option key={p.unit_id} value={p.unit_id}>{p.unit_id}</option>)}</select></label></section>
        <section className="wf07-conveyor" ref={scrollRef} aria-label="Live route visualization">
          <div className="wf07-rail">
            {steps.map((step,i)=>{
              const selected = Boolean(unitId) && selectedIndex===i;
              const earlier = Boolean(unitId) && selectedIndex>i;
              const ready = routeReady(step);
              const count = statusCounts.get(step.route_step_id)||0;
              return <React.Fragment key={step.route_step_id}>
                {i>0 && <div className={`wf07-track-link ${earlier||selected?'complete':''}`}><div className="wf07-track-dash"/><span>➜</span></div>}
                <article ref={node=>{stationRefs.current[step.route_step_id]=node;}} className={`wf07-node ${selected?'current':''} ${earlier?'passed':''} ${!ready?'blocked':''} ${focusStation===step.route_step_id?'focused':''}`} onClick={()=>setFocusStation(step.route_step_id)}>
                  <div className="wf07-node-top"><span>STEP {String(step.sequence_no).padStart(2,'0')}</span><span className={`wf07-readiness ${ready?'ready':'not-ready'}`}>{ready?'READY':'NOT READY'}</span></div>
                  <div className="wf07-machine"><div className="wf07-machine-screen">{selected?'●':earlier?'✓':'▣'}</div><div className="wf07-machine-foot"/></div>
                  <strong>{step.station_name || step.step_name}</strong><small>{step.station_code} · {step.step_code}</small>
                  <div className="wf07-node-footer"><span>{count} {count===1?'unit':'units'} here</span><b>{selected?'CURRENT':earlier?'PREVIOUS':!ready?'BLOCKED':'NEXT / WAITING'}</b></div>
                </article>
              </React.Fragment>;
            })}
          </div>
          {!steps.length && <div className="wf07-empty">This route has no steps. Configure its station sequence in Route Master.</div>}
        </section>
        {steps.length>0 && <div className="wf07-progress"><div className="wf07-progress-fill" style={{width:selectedIndex<0?'0%':`${((selectedIndex+1)/steps.length)*100}%`}}/><span>{selectedIndex<0?'Choose a unit to see its actual progress':`Recorded position: step ${selectedIndex+1} of ${steps.length}`}</span></div>}
        <div className="wf07-legend"><span><i className="green"/>Current unit position</span><span><i className="gray"/>Waiting / no unit</span><span><i className="amber"/>Inactive step or operation</span><span>Animated arrows are display-only; they never trigger a movement.</span></div>
        {focusStation && (()=>{const step=steps.find(s=>s.route_step_id===focusStation);return step?<div className="wf07-info"><b>{step.station_name} · {step.step_code}</b><span>Operation: {step.operation_name || step.operation_code || '—'} · Cycle: {step.cycle_time_sec ?? 'Not configured'} sec · {routeReady(step)?'Active':'Inactive'} · {statusCounts.get(step.route_step_id)||0} current units</span></div>:null;})()}
        {view==='replay' && <section className="wf07-replay"><div className="wf07-heading"><div><h2>Replay recorded movements</h2><p>The timing is a playback speed, not a simulated shop-floor move.</p></div><label>Events from<input type="datetime-local" value={eventFrom} onChange={e=>setEventFrom(e.target.value)}/></label></div><div className="wf07-replay-controls"><button disabled={!allEvents.length} onClick={()=>{setCursor(0);setPlaying(true);}}>▶ Play</button><button disabled={!allEvents.length} onClick={()=>setPlaying(false)}>Ⅱ Pause</button><button disabled={!allEvents.length} onClick={()=>{setPlaying(false);setCursor(n=>Math.max(0,n-1));}}>← Previous</button><button disabled={!allEvents.length} onClick={()=>{setPlaying(false);setCursor(n=>Math.min(allEvents.length-1,n+1));}}>Next →</button><label>Seconds/event<select value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[1,2,3,5,10].map(s=><option value={s} key={s}>{s}s</option>)}</select></label><strong>{allEvents.length?`${cursor+1} / ${allEvents.length}`:'No events'}</strong></div>{replayEvent?<div className="wf07-info">{when(replayEvent.event_ts)} · {replayEvent.trigger_source||'Source not recorded'} · {replayEvent.result_status||'Result not recorded'}</div>:<p className="wf07-muted">Select a unit with actual movement history. No dummy replay events are created.</p>}{eventsQuery.error && <div className="wf07-error">{errText(eventsQuery.error)}</div>}</section>}
      </>}
      {view==='units' && <section className="wf07-panel"><div className="wf07-heading"><div><h2>Units currently on the route</h2><p>Select View to follow that unit through the real station journey.</p></div><input placeholder="Search unit ID / status" value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="wf07-table-scroll"><table><thead><tr><th>Unit</th><th>Current station</th><th>Status</th><th>Last update</th><th></th></tr></thead><tbody>{displayUnits.map(p=><tr key={p.unit_id}><td>{p.unit_id}</td><td>{steps.find(s=>s.route_step_id===p.current_route_step_id)?.station_name||'—'}</td><td>{p.position_status||'—'}</td><td>{when(p.position_updated_at)}</td><td><button onClick={()=>{setUnitId(p.unit_id);setView('line');}}>View journey</button></td></tr>)}</tbody></table>{!displayUnits.length&&<div className="wf07-empty">No matching current unit positions.</div>}</div></section>}
      
    </>}
    <Modal show={configOpen} onHide={()=>setConfigOpen(false)} size="xl" centered className="master-data-drawer ox-master-scope ox-plan-wide">
      <Modal.Header closeButton><Modal.Title>Configuration</Modal.Title></Modal.Header>
      <Modal.Body>
        <ConfigFlow active="route" onSelect={(key)=>{ if(key==="live") setConfigOpen(false); }} steps={[
          {key:"route",title:"Route & steps",hint:"Station sequence and operations, kept in Route Master",count:steps.length,type:"config"},
          {key:"rules",title:"Indexing rules",hint:"Entry / exit rules enforced by the backend",count:rules.length,type:"config"},
          {key:"live",title:"Live line",hint:"Track units through the route",type:"view"}
        ]}/>
        {routeId ? <section className="wf07-panel"><div className="wf07-heading"><div><h2>Configuration status</h2><p>Readiness uses the actual route steps, operation statuses and indexing rule records.</p></div><a className="btn btn-outline-primary btn-sm" href="/route-master">Open Route Master ↗</a></div><div className="wf07-config-grid"><div><strong>{steps.length} route steps</strong><small>Stored in PostgreSQL</small></div><div><strong>{steps.filter(s=>s.is_active).length} enabled steps</strong><small>Route step availability</small></div><div><strong>{readyCount} ready operations</strong><small>Both step and operation active</small></div><div><strong>{rules.length} indexing rules</strong><small>{rulesQuery.isLoading?'Loading configured rules…':'Rule records returned for this line'}</small></div></div>{rulesQuery.error&&<div className="wf07-error">{errText(rulesQuery.error)}</div>}<h3>Station readiness</h3><div className="wf07-table-scroll"><table><thead><tr><th>Step</th><th>Station</th><th>Operation</th><th>Step active</th><th>Operation status</th></tr></thead><tbody>{steps.map(s=><tr key={s.route_step_id}><td>{s.step_code}</td><td>{s.station_name}</td><td>{s.operation_name}</td><td>{s.is_active?'Yes':'No'}</td><td>{s.operation_status}</td></tr>)}</tbody></table></div><p className="wf07-muted">Configure station sequences, operation assignment, entry/exit rules and activation in your existing master screens. Indexing rules are enforced by the backend; this visualization does not override them.</p></section> : <div className="wf07-hint">Select a production line and route first to see its configuration status.</div>}
      </Modal.Body>
    </Modal>
    <footer className="wf07-footer">Live movement comes only from committed unit_position and station_index_event records. Changing playback speed or watching an animation never creates or approves a movement.</footer>
  </main>;
}
