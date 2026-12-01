import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowLeftRight, ArrowRight, Box, Boxes, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Download, Eye, FileClock, Filter, GitBranch, Layers3, Maximize2, Minus, Pause, Play, Plus, RefreshCcw, RotateCcw, Search, ShieldCheck, SlidersHorizontal, Sparkles, Square, Timer, X, AlertTriangle, Info, PackageCheck, PackageX, ScanLine } from 'lucide-react';
import { genealogyApi as API, genealogyError } from '../api/genealogy.service.js';
import './Genealogy.css';

const initialQuery = '';
const date = (value) => { if (!value) return '—'; const d = new Date(value); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-IN', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }); };
const text = (v) => v === null || v === undefined || v === '' ? '—' : String(v);
const number = (v) => Number(v || 0).toLocaleString('en-IN');
const iconFor = { UNIT_REGISTERED: Box, UNIT_COMPLETED: CheckCircle2, BARCODE_SCANNED: ScanLine, PROCESS_MEASURED: Activity, COMPONENT_FITTED: PackageCheck, COMPONENT_REMOVED: PackageX, COMPONENT_REPLACED: ArrowLeftRight };
function Status({ value }) { const status = String(value || 'UNKNOWN').toUpperCase(); return <span className={`gn-status gn-${status.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`}>{status.replaceAll('_',' ')}</span>; }
function Empty({ title, desc, icon:Icon = Info }) { return <div className="gn-empty"><Icon size={24}/><strong>{title}</strong><small>{desc}</small></div>; }
function PanelTitle({ icon:Icon, title, subtitle, children }) { return <div className="gn-panel-title"><div><h2>{Icon && <Icon size={17}/>} {title}</h2>{subtitle && <p>{subtitle}</p>}</div>{children}</div>; }

function NodeCard({ node, active, dim, onSelect, playback, root = false }) {
  if (!node) return null;
  const kind = node.kind || '';
  const Icon = kind === 'UNIT' ? Boxes : kind === 'ROUTE_STEP' ? Layers3 : kind === 'REQUIREMENT' ? Box : PackageCheck;
  return <button type="button" onClick={()=>onSelect(node.id)} className={`gn-node gn-node-${kind.toLowerCase()} ${active?'selected':''} ${dim?'gn-dim':''} ${playback?'gn-pulse':''}`} title={node.label} aria-pressed={active}>
    <div className="gn-node-line"><span className="gn-node-icon"><Icon size={16}/></span><span className="gn-node-kind">{kind === 'UNIT'?'PARENT UNIT':kind === 'ROUTE_STEP'?'MANUFACTURING STEP':kind === 'REQUIREMENT'?'REQUIRED COMPONENT':'PHYSICAL COMPONENT'}</span></div>
    <strong>{node.label}</strong><div className="gn-node-footer"><Status value={node.status}/>{root && <small>Root</small>}</div>
  </button>;
}

function GenealogyMap({ data, selectedId, onSelect, highlightedStep, highlightedComponent, playbackId }) {
  const [zoom,setZoom]=useState(100);
  const nodes = data?.graph?.nodes || [];
  const edges = data?.graph?.edges || [];
  const lookup = useMemo(()=>new Map(nodes.map(n=>[n.id,n])),[nodes]);
  const children = useMemo(()=>{
    const result=new Map();
    for(const edge of edges){ if(edge.kind==='REPLACED_BY') continue; if(!result.has(edge.source)) result.set(edge.source,[]); result.get(edge.source).push(edge.target); }
    return result;
  },[edges]);
  const root=nodes.find(n=>n.kind==='UNIT');
  const steps=(children.get(root?.id)||[]).map(id=>lookup.get(id)).filter(Boolean).sort((a,b)=>(a.sequence_no||0)-(b.sequence_no||0));
  const isDim=(node)=> Boolean(highlightedStep && node.kind==='ROUTE_STEP' && node.id!==`step:${highlightedStep}`);
  const walkNodes = (parentId) => (children.get(parentId)||[]).map(id=>lookup.get(id)).filter(Boolean);
  const selectedNode=lookup.get(selectedId);
  return <section className="gn-panel gn-map-panel">
    <PanelTitle icon={GitBranch} title="Manufacturing genealogy" subtitle="Select any object to inspect its recorded evidence">
      <div className="gn-map-tools"><button type="button" aria-label="Zoom out" disabled={zoom<=65} onClick={()=>setZoom(z=>Math.max(65,z-15))}><Minus size={15}/></button><output>{zoom}%</output><button type="button" aria-label="Zoom in" disabled={zoom>=145} onClick={()=>setZoom(z=>Math.min(145,z+15))}><Plus size={15}/></button><button type="button" aria-label="Reset zoom" onClick={()=>setZoom(100)}><Maximize2 size={15}/></button></div>
    </PanelTitle>
    <div className="gn-map-scroll" role="region" aria-label="Scrollable genealogy diagram" tabIndex={0}>
      <div className="gn-map-canvas" style={{zoom: zoom/100}}>
        {root ? <div className="gn-tree">
          <div className="gn-tree-root"><NodeCard node={root} root active={selectedId===root.id} onSelect={onSelect}/></div>
          <div className="gn-tree-branches">
            {steps.map(step=><div className="gn-tree-row" key={step.id}>
              <div className="gn-tree-step"><NodeCard node={step} active={selectedId===step.id} onSelect={onSelect} dim={isDim(step)} playback={highlightedStep===step.id.slice(5)}/></div>
              <div className="gn-tree-reqs">
                {walkNodes(step.id).length ? walkNodes(step.id).map(req=><div className="gn-tree-requirement" key={req.id}>
                  <NodeCard node={req} active={selectedId===req.id} onSelect={onSelect} playback={highlightedStep===step.id.slice(5) && !highlightedComponent}/>
                  <div className="gn-tree-fittings">
                    {walkNodes(req.id).length ? walkNodes(req.id).map(link=><NodeCard key={link.id} node={link} active={selectedId===link.id} onSelect={onSelect} playback={highlightedComponent===link.id.slice(5) || playbackId===link.id.slice(5)}/>) : <div className="gn-not-fitted">No recorded fitted component</div>}
                  </div>
                </div>) : <div className="gn-unconfigured">No part requirement at this step</div>}
              </div>
            </div>)}
            {!steps.length && <div className="gn-unconfigured">No route steps found for this engine</div>}
          </div>
        </div> : <Empty title="No graph nodes" desc="Select a valid engine and load genealogy" icon={GitBranch}/>}
      </div>
    </div>
    <div className="gn-map-legend"><span><i className="gn-dot gn-dot-unit"/> Parent</span><span><i className="gn-dot gn-dot-step"/> Step</span><span><i className="gn-dot gn-dot-req"/> Requirement</span><span><i className="gn-dot gn-dot-fit"/> Physical link</span><small>{selectedNode ? `Selected: ${selectedNode.label}` : 'Select a node for details'}</small></div>
  </section>;
}

function RouteJourney({ steps, focusStep, onFocus }) {
  return <section className="gn-panel"><PanelTitle title="Production route journey" icon={Layers3} subtitle="Process and assembly status shown separately"/>
    <div className="gn-route-strip">{steps?.length ? steps.map((s,i)=><button className={`gn-route-stop ${focusStep===s.route_step_id?'selected':''}`} key={s.route_step_id} type="button" onClick={()=>onFocus(s.route_step_id)}>
      <span className="gn-route-index">{String(i+1).padStart(2,'0')}</span><strong>{s.step_code}</strong><small title={s.step_name}>{s.step_name}</small><span><Status value={s.summary_status}/></span><div className="gn-route-pair"><span>Process <Status value={s.process?.status}/></span><span>Assembly <Status value={s.assembly?.status}/></span></div>
    </button>) : <Empty title="No route steps" desc="The selected engine has no steps"/>}</div>
    <p className="gn-note">Evidence complete does not mean the station was released or that the product physically moved.</p>
  </section>;
}

function NodeInspector({ data, selectedId, event, onClose }) {
  const node=data?.graph?.nodes?.find(n=>n.id===selectedId);
  const props = event ? {type:event.type, status:event.status, time:event.at, barcode:event.barcode, part_code:event.part_code, child_serial:event.child_serial, parameter:event.parameter_code, value:event.measured_value, attempt:event.attempt_no, reference:event.reference_id, failure:event.failure_code, route_step:event.route_step_id} : node?.details;
  const name=event ? (event.title || event.type) : node?.label;
  return <aside className="gn-panel gn-inspector"><PanelTitle icon={Eye} title="Evidence inspector"><button className="gn-icon-button" aria-label="Close inspector" type="button" onClick={onClose}><X size={16}/></button></PanelTitle>
    {name ? <div className="gn-inspector-body"><span className="gn-mini-kicker">{event?'TIMELINE EVENT':node?.kind?.replaceAll('_',' ')}</span><h3>{name}</h3><Status value={event?.status||node?.status}/>
      <dl>{Object.entries(props||{}).filter(([,v])=>v!==null&&v!==undefined&&typeof v!=='object').map(([k,v])=><div key={k}><dt>{k.replaceAll('_',' ')}</dt><dd title={String(v)}>{k.includes('at')||k==='time'?date(v):text(v)}</dd></div>)}</dl>
      {node?.kind==='ROUTE_STEP' && <p className="gn-note">Select a route step above for separate process and assembly summaries.</p>}
      <div className="gn-inspector-source"><ShieldCheck size={15}/> Data from saved traceability records</div>
    </div> : <Empty title="Inspect a record" desc="Select a node or timeline entry to view details" icon={Eye}/>}
  </aside>;
}

function TimeTrack({ events, selectedEvent, onSelect, currentIndex, playing, setPlaying, speed, setSpeed, onRestart, hasMore, onMore, loadingMore, total }) {
  const current=events[currentIndex] || null;
  return <section className="gn-panel gn-timeline-panel"><PanelTitle icon={FileClock} title="Manufacturing time machine" subtitle="Replay the actual sequence of saved events">
    <span className="gn-count-chip">{events.length} of {total} events</span>
  </PanelTitle>
    <div className="gn-playback">
      <button type="button" className="gn-button gn-button-primary" disabled={!events.length} onClick={()=>setPlaying(!playing)}>{playing?<Pause size={16}/>:<Play size={16}/>} {playing?'Pause':'Play history'}</button>
      <button type="button" className="gn-icon-button" onClick={onRestart} disabled={!events.length} aria-label="Restart playback"><RotateCcw size={17}/></button>
      <label>Speed <select value={speed} onChange={e=>setSpeed(Number(e.target.value))}><option value={1800}>Relaxed</option><option value={1000}>Normal</option><option value={450}>Fast</option></select></label>
      <span className="gn-playback-now"><Clock3 size={15}/> {current ? date(current.at):'No events loaded'}</span>
    </div>
    <input className="gn-range" type="range" min={0} max={Math.max(0,events.length-1)} value={Math.min(currentIndex,Math.max(0,events.length-1))} onChange={e=>{setPlaying(false);onSelect(Number(e.target.value));}} disabled={!events.length} aria-label="Timeline position"/>
    <div className="gn-event-list">{events.length ? events.map((ev,i)=>{const Icon=iconFor[ev.type] || Timer;return <button type="button" className={`gn-event ${i===currentIndex?'gn-event-now':''} ${selectedEvent?.id===ev.id?'gn-event-selected':''}`} key={ev.id} onClick={()=>{setPlaying(false);onSelect(i);}}>
      <span className="gn-event-rail"><span><Icon size={15}/></span></span>
      <span className="gn-event-text"><small>{date(ev.at)}</small><strong>{ev.title||ev.type.replaceAll('_',' ')}</strong><small>{[ev.barcode,ev.part_code,ev.child_serial,ev.parameter_code,ev.attempt_no?`Attempt ${ev.attempt_no}`:null].filter(Boolean).join(' · ')||'Engine event'}</small></span><Status value={ev.status}/>
    </button>}) : <Empty title="No timeline events" desc="Run an engine search to see its history" icon={Clock3}/>}
    </div>
    {hasMore&&<div className="gn-more"><button type="button" className="gn-button" onClick={onMore} disabled={loadingMore}>{loadingMore?'Loading...':'Load older / additional events'} <ChevronRight size={15}/></button></div>}
  </section>;
}

export default function Genealogy(){
  const [mode,setMode]=useState('reverse');
  const [identifier,setIdentifier]=useState(initialQuery);
  const [forwardSerial,setForwardSerial]=useState('');
  const [activeOnly,setActiveOnly]=useState(false);
  const [from,setFrom]=useState(''); const [to,setTo]=useState('');
  const [data,setData]=useState(null);const [forwardData,setForwardData]=useState(null);
  const [loading,setLoading]=useState(false);const [error,setError]=useState('');const [exporting,setExporting]=useState(false);
  const [focusStep,setFocusStep]=useState('');const [selectedNode,setSelectedNode]=useState('');const [selectedEvent,setSelectedEvent]=useState(null);
  const [currentIndex,setCurrentIndex]=useState(0);const [playing,setPlaying]=useState(false);const [speed,setSpeed]=useState(1000);
  const [timelineEvents,setTimelineEvents]=useState([]);const [timelineTotal,setTimelineTotal]=useState(0);const [moreBusy,setMoreBusy]=useState(false);
  const [forwardOffset,setForwardOffset]=useState(0);
  const requestId=useRef(0),forwardRequest=useRef(0),timer=useRef(null);
  const query=useMemo(()=>({identifier:identifier.trim(),active_only:activeOnly,include_process:true,include_scans:true,limit:100,offset:0,...(from?{from}:{}),...(to?{to}:{})}),[identifier,activeOnly,from,to]);
  const load=useCallback(async (override)=>{
    const q=override||query;
    if(!q.identifier){setError('Enter an engine, VIN or serial number.');return;}
    if(q.from&&q.to&&q.from>q.to){setError('From date must not be after To date.');return;}
    const id=++requestId.current; setLoading(true);setError('');setPlaying(false);
    try{const overview=await API.overview(q);if(id!==requestId.current)return;setData(overview);setTimelineEvents(overview?.timeline?.records||[]);setTimelineTotal(Number(overview?.timeline?.total||0));setCurrentIndex(0);setSelectedEvent(null);setSelectedNode(overview?.graph?.nodes?.[0]?.id||'');setFocusStep('');}
    catch(e){if(id===requestId.current){setError(genealogyError(e));setData(null);setTimelineEvents([]);setTimelineTotal(0);}}
    finally{if(id===requestId.current)setLoading(false);}
  },[query]);
  const doForward=useCallback(async (offset=0)=>{
    const serial=forwardSerial.trim();if(!serial){setError('Enter a child component serial.');return;}
    const id=++forwardRequest.current;setLoading(true);setError('');
    try{const r=await API.forward({child_serial:serial,active_only:activeOnly,limit:20,offset});if(id===forwardRequest.current){setForwardData(r);setForwardOffset(offset);}}
    catch(e){if(id===forwardRequest.current){setError(genealogyError(e));setForwardData(null);}}
    finally{if(id===forwardRequest.current)setLoading(false);}
  },[forwardSerial,activeOnly]);
  const loadMore=useCallback(async()=>{
    if(!data||moreBusy||timelineEvents.length>=timelineTotal)return;
    setMoreBusy(true);try{const r=await API.timeline({...query,offset:timelineEvents.length,limit:100});const next=r?.timeline?.records||[];setTimelineEvents(prev=>{const seen=new Set(prev.map(e=>e.id));return [...prev,...next.filter(e=>!seen.has(e.id))]});setTimelineTotal(Number(r?.timeline?.total||timelineTotal));}catch(e){setError(genealogyError(e));}finally{setMoreBusy(false);}
  },[data,moreBusy,timelineEvents.length,timelineTotal,query]);
  const gotoEvent=useCallback(i=>{setCurrentIndex(i);const ev=timelineEvents[i];setSelectedEvent(ev||null);if(ev?.route_step_id)setFocusStep(ev.route_step_id);if(ev?.type==='COMPONENT_FITTED'||ev?.type==='COMPONENT_REMOVED'||ev?.type==='COMPONENT_REPLACED')setSelectedNode(`link:${ev.reference_id}`);else if(ev?.route_step_id)setSelectedNode(`step:${ev.route_step_id}`);else if(ev?.type==='UNIT_REGISTERED')setSelectedNode(`unit:${data?.unit?.unit_id}`);},[timelineEvents,data?.unit?.unit_id]);
  const reducedMotion=useMemo(()=>typeof window!=='undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,[]);
  useEffect(()=>{if(!playing||!timelineEvents.length)return undefined;timer.current=setInterval(()=>setCurrentIndex(i=>{if(i+1>=timelineEvents.length){setPlaying(false);return i;}return i+1;}),reducedMotion?Math.max(speed,1800):speed);return()=>clearInterval(timer.current);},[playing,speed,timelineEvents.length,reducedMotion]);
  useEffect(()=>{if(playing)gotoEvent(currentIndex);},[currentIndex,playing,gotoEvent]);
  useEffect(()=>()=>{requestId.current++;forwardRequest.current++;},[]);
  const onSelectNode=id=>{setPlaying(false);setSelectedEvent(null);setSelectedNode(id);if(id.startsWith('step:'))setFocusStep(id.slice(5));};
  const current=timelineEvents[currentIndex];
  const onExport=async()=>{if(!data)return;setExporting(true);setError('');try{const blob=await API.exportTimeline({identifier:data.unit.unit_serial,active_only:activeOnly,include_process:true,include_scans:true,...(from?{from}:{}),...(to?{to}:{})});const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=`genealogy-${data.unit.unit_serial}-timeline.csv`;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){setError(genealogyError(e));}finally{setExporting(false);}};
  const selectForwardUnit=(unit)=>{setIdentifier(unit);setMode('reverse');load({identifier:unit,active_only:activeOnly,include_process:true,include_scans:true,limit:100,offset:0,...(from?{from}:{}),...(to?{to}:{})});};
  const summary=data?.summary||{};
  return <div className="gn-page">
    <header className="gn-top"><div><div className="gn-kicker"><Sparkles size={13}/> OPERATEX MES / TRACEABILITY / MODULE 05</div><h1>Genealogy Explorer <span>Visual Trace</span></h1><p>Follow an engine's journey, inspect fitted parts and replay actual manufacturing evidence.</p></div><div className="gn-top-actions"><span className="gn-readonly"><ShieldCheck size={15}/> Read-only evidence</span><button type="button" onClick={()=>mode==='reverse'?load():doForward(0)} className="gn-button" disabled={loading}><RefreshCcw size={15}/> Refresh</button></div></header>
    <div className="gn-switch"><button type="button" className={mode==='reverse'?'active':''} onClick={()=>{setMode('reverse');setError('');}}><GitBranch size={16}/> Engine genealogy</button><button type="button" className={mode==='forward'?'active':''} onClick={()=>{setMode('forward');setError('');}}><ArrowLeftRight size={16}/> Find where a component went</button></div>
    <section className="gn-panel gn-search"><form onSubmit={e=>{e.preventDefault();mode==='reverse'?load():doForward(0);}}>
      {mode==='reverse'?<><label className="gn-field gn-search-main"><span>Engine / VIN / Serial</span><div className="gn-input-icon"><Search size={17}/><input aria-label="Engine VIN or serial" value={identifier} onChange={e=>setIdentifier(e.target.value)} placeholder="e.g. EL1999T4L99001"/></div></label><label className="gn-field"><span>From date</span><input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="gn-field"><span>To date</span><input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></>:<label className="gn-field gn-search-main"><span>Child component serial</span><div className="gn-input-icon"><Search size={17}/><input value={forwardSerial} onChange={e=>setForwardSerial(e.target.value)} placeholder="e.g. CMP-AB123456"/></div></label>}
      <label className="gn-check"><input type="checkbox" checked={activeOnly} onChange={e=>setActiveOnly(e.target.checked)}/> Only current fittings</label><button className="gn-button gn-button-primary" type="submit" disabled={loading}><Search size={16}/>{loading?'Searching...':'Trace now'}</button>
    </form></section>
    {error && <div className="gn-alert" role="alert"><AlertTriangle size={16}/><span>{error}</span><button type="button" aria-label="Dismiss error" onClick={()=>setError('')}><X size={14}/></button></div>}
    {mode==='forward'?<section className="gn-panel"><PanelTitle icon={ArrowLeftRight} title="Forward trace results" subtitle="Find the engines connected to the physical component"><span className="gn-count-chip">{forwardData ? number(forwardData.total)+' matching links':'Search a serial'}</span></PanelTitle>
      {forwardData?.records?.length?<><div className="gn-forward-list">{forwardData.records.map(r=><div className="gn-forward-item" key={r.assembly_link_id}><div className="gn-forward-icon"><Boxes size={21}/></div><div className="gn-forward-content"><strong>{r.unit_serial}</strong><small>{r.part_code} · {r.child_serial || r.batch_no} · {r.step_code}</small><small>Fitted {date(r.linked_at)}</small></div><Status value={r.link_status}/><button type="button" className="gn-button" onClick={()=>selectForwardUnit(r.unit_serial)}>Open engine <ArrowRight size={15}/></button></div>)}</div><div className="gn-pager"><button disabled={!forwardOffset} onClick={()=>doForward(Math.max(0,forwardOffset-20))}><ChevronLeft size={15}/> Previous</button><span>{forwardOffset+1}–{Math.min(forwardOffset+20,Number(forwardData.total))} of {number(forwardData.total)}</span><button disabled={forwardOffset+20>=Number(forwardData.total)} onClick={()=>doForward(forwardOffset+20)}>Next <ChevronRight size={15}/></button></div></>:<Empty title={forwardData?'No component found':'Search by component serial'} desc="Search a child serial to find related engines and fitting history" icon={Search}/>}</section>
    :<>
      {data && <>
        <section className="gn-overview"><div className="gn-identity"><div className="gn-identity-mark"><Boxes size={25}/></div><div><span>TRACED UNIT</span><h2>{data.unit.unit_serial}</h2><small>{data.unit.parent_part_code || 'Parent part not available'} · {data.route?.route_code || 'No route'}</small></div><Status value={data.unit.unit_status}/></div>
        <div className="gn-kpis">{[{name:'Live fitted links',value:summary.fitted_active,icon:PackageCheck},{name:'Route steps',value:summary.steps,icon:Layers3},{name:'Barcode scans',value:summary.scans,icon:ScanLine},{name:'Process readings',value:summary.process_results,icon:Activity},{name:'Replacements',value:summary.replaced,icon:ArrowLeftRight}].map(k=><div className="gn-kpi" key={k.name}><k.icon size={16}/><strong>{number(k.value)}</strong><small>{k.name}</small></div>)}</div></section>
        <RouteJourney steps={data.steps} focusStep={focusStep} onFocus={id=>{setFocusStep(id);setSelectedEvent(null);setSelectedNode(`step:${id}`);setPlaying(false);}}/>
        <div className="gn-visual-grid"><GenealogyMap data={data} selectedId={selectedNode} onSelect={onSelectNode} highlightedStep={focusStep} highlightedComponent={current?.type?.startsWith('COMPONENT')?current?.reference_id:null} playbackId={selectedEvent?.reference_id}/><NodeInspector data={data} selectedId={selectedNode} event={selectedEvent} onClose={()=>{setSelectedNode('');setSelectedEvent(null);}}/></div>
        <TimeTrack events={timelineEvents} selectedEvent={selectedEvent} onSelect={gotoEvent} currentIndex={currentIndex} playing={playing} setPlaying={setPlaying} speed={speed} setSpeed={setSpeed} onRestart={()=>{setPlaying(false);gotoEvent(0);}} hasMore={timelineEvents.length<timelineTotal} onMore={loadMore} loadingMore={moreBusy} total={timelineTotal}/>
        <section className="gn-panel gn-provenance"><PanelTitle icon={ShieldCheck} title="Evidence and data sources" subtitle="Facts are read from saved records; no station movement is assumed"/><div className="gn-sources">{Object.entries(data.provenance||{}).map(([key,value])=>typeof value==='string'&&<div key={key}><strong>{key.replaceAll('_',' ')}</strong><small>{value}</small></div>)}</div>{(data.limitations||[]).map(t=><p key={t}><Info size={14}/>{t}</p>)}<div className="gn-export-row"><span>Export timeline (up to 500 events per selected date window)</span><button type="button" className="gn-button" onClick={onExport} disabled={exporting}><Download size={15}/>{exporting?'Exporting...':'Export CSV'}</button></div></section>
      </>}
      {!data && !loading && !error && <Empty title="Search an engine to begin" desc="Start by entering an engine, VIN or serial number" icon={GitBranch}/>}
      {loading && <div className="gn-loading"><span className="gn-spinner"/> Retrieving your manufacturing trace...</div>}
    </>}
  </div>;
}
