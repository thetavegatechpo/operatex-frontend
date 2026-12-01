import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Alert,Badge,Button,Card,Col,Form,Modal,Row,Spinner} from 'react-bootstrap';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {ClipboardCheck,ShieldExclamation,PlayFill,StopFill,ArrowClockwise,BarChartLine,Gear,CheckCircle} from 'react-bootstrap-icons';
import api from '../../../../shared/api/client.js';
import {executeOperatorAction,getOperatorWorkstationRuntime,getSmartWorkstationContext,scanSmartEngine,scanSmartComponent,moveSmartEngine} from '../api/operatorWorkstation.service.js';
import WorkstationAdmin from './WorkstationAdmin.jsx';
import ScannerBindingAdmin from './ScannerBindingAdmin.jsx';
import {PageHead,Btn,Segmented} from '../../../../shared/ui/Kit.jsx';
import {Settings2 as ConfigIcon} from 'lucide-react';
import '../../../../shared/components/PlanningModule.css';
import './operatorWorkspace.css';

const rows=(response,keys=[])=>{
 const body=response?.data?.data??response?.data??response;
 if(Array.isArray(body))return body;
 for(const k of keys)if(Array.isArray(body?.[k]))return body[k];
 return [];
};
const text=(v,fallback='—')=>v===undefined||v===null||v===''?fallback:String(v);
const todayIST=()=>{
 const f=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'});
 const p=f.formatToParts(new Date()),v=k=>p.find(x=>x.type===k)?.value;
 return `${v('year')}-${v('month')}-${v('day')}`;
};
const errorText=e=>e?.response?.data?.message||e?.message||'Request failed';
const dueBlocks=d=>d?.status==='NOK'||d?.blocking===true||(d?.due===true&&d?.status!=='PASS'&&d?.block_start===true);
const uid=()=>typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(36).slice(2)}`;

function OperatorView(){
 const qc=useQueryClient();
 const [company,setCompany]=useState('');const [workstationId,setWorkstationId]=useState('');const [planEntryId,setPlanEntryId]=useState('');
 const [submitting,setSubmitting]=useState('');const [message,setMessage]=useState('');const [issue,setIssue]=useState('');
 const [downtime,setDowntime]=useState(false);const [reason,setReason]=useState('');
 const [timeTick,setTimeTick]=useState(0);
 useEffect(()=>{if(!workstationId)return;try{localStorage.setItem('operatex_workstation_preference',workstationId);}catch{}},[workstationId]);

 const [engineBarcode,setEngineBarcode]=useState('');
 const [componentBarcode,setComponentBarcode]=useState('');
 const [engineResult,setEngineResult]=useState(null);
 const [componentResult,setComponentResult]=useState(null);
 const [scanBusy,setScanBusy]=useState(false);
 const scanInputRef=useRef(null);
 const scanRequestRef=useRef(null);

 const companiesQuery=useQuery({queryKey:['ow-ui','companies'],queryFn:async()=>rows(await api.get('/company-master/master'),['company_master','companies','master'])});
 const companies=companiesQuery.data||[];
 useEffect(()=>{if(!company&&companies.length===1)setCompany(String(companies[0].company_id))},[company,companies]);
 const contextQuery=useQuery({queryKey:['ow-ui','workspace',company,timeTick],enabled:!!company,refetchInterval:60000,refetchOnWindowFocus:true,queryFn:async()=> (await api.get('/operator-workstation/workspace-context',{params:{company_id:company}}))?.data?.data});
 const context=contextQuery.data||{};const stations=context.workstations||[],plans=context.plan_entries||[],shifts=context.shifts||[];
 useEffect(()=>{if(workstationId&&!stations.some(x=>String(x.workstation_config_id)===workstationId))setWorkstationId('');else if(!workstationId){let preferred='';try{preferred=localStorage.getItem('operatex_workstation_preference')||''}catch{} if(preferred&&stations.some(w=>String(w.workstation_config_id)===preferred))setWorkstationId(preferred);else if(stations.length===1)setWorkstationId(String(stations[0].workstation_config_id))}},[stations,workstationId]);
 const station=stations.find(x=>String(x.workstation_config_id)===workstationId);
 useEffect(()=>{setEngineBarcode('');setComponentBarcode('');setEngineResult(null);setComponentResult(null);setMovementResult(null);scanRequestRef.current=null;},[workstationId,planEntryId]);

 const screenDefinition=useMemo(()=>{try{return typeof station?.template_definition==='string'?JSON.parse(station.template_definition):station?.template_definition||{}}catch{return {}}},[station?.template_definition]);
 const sectionEnabled=name=>!Array.isArray(screenDefinition?.sections)||screenDefinition.sections.length===0||screenDefinition.sections.includes(name);
 const activeShift=context.current_shift_by_workstation?.[workstationId];
 const machinePlans=plans.filter(p=>station && (station.machine_id ? (String(p.resource_type||'MACHINE').toUpperCase()!=='LINE' && String(p.machine_id)===String(station.machine_id)) : (String(p.resource_type).toUpperCase()==='LINE' && String(p.entry_line_id)===String(station.line_id))) && String(p.plant_id)===String(station.plant_id)&&String(p.line_id)===String(station.line_id));
 const currentLinePlans=(context.line_plans||[]).filter(p=>station && String(p.plant_id)===String(station.plant_id) && String(p.line_id)===String(station.line_id) && activeShift?.shift_id!=null && Number(p.shift_id)===Number(activeShift.shift_id) && String(p.plan_date).slice(0,10)===activeShift.business_date);
 const currentPlans=machinePlans.filter(p=>activeShift?.shift_id!=null&&Number(p.shift_id)===Number(activeShift.shift_id)&&String(p.plan_date).slice(0,10)===activeShift.business_date&&Number(p.header_shift_id)===Number(activeShift.shift_id)&&String(p.entry_status||'').trim().toUpperCase()==='RUNNING'&&String(p.plan_status||'').trim().toUpperCase()==='ACTIVE');
 useEffect(()=>{if(!currentPlans.some(p=>String(p.plan_entry_id)===planEntryId))setPlanEntryId(currentPlans.length===1?String(currentPlans[0].plan_entry_id):'')},[workstationId,planEntryId,contextQuery.data]);
 const plan=currentPlans.find(p=>String(p.plan_entry_id)===planEntryId);const shift=shifts.find(s=>String(s.shift_id)===String(activeShift?.shift_id));
 const dueQuery=useQuery({queryKey:['ow-ui','checksheets',station?.machine_id,plan?.shift_id,plan?.plan_entry_id,timeTick],enabled:!!(station?.machine_id&&plan),refetchInterval:60000,queryFn:async()=>{
  const response=await api.get('/checksheet/due',{params:{machine_id:station.machine_id,shift_id:plan.shift_id,plan_entry_id:plan.plan_entry_id,business_date:String(plan.plan_date).slice(0,10)}});
  const data=response?.data?.data??response?.data;
  if(!Array.isArray(data))throw Error('Invalid checksheet API response');return data;
 }});
 const due=dueQuery.data||[],blocks=due.filter(dueBlocks),pass=due.filter(d=>d.status==='PASS').length;
 const historyQuery=useQuery({queryKey:['ow-ui','activity',company,station?.machine_id,timeTick],enabled:!!(station?.machine_id&&company),refetchInterval:60000,queryFn:async()=>getOperatorWorkstationRuntime({company_id:company,machine_id:station.machine_id,limit:30})});
 const history=rows(historyQuery.data,['operator_action_event','events','rows']);
 const planEvents=history.filter(e=>String(e.plan_entry_id||'')===String(planEntryId||''));
 const recentAction=planEvents[0]?.action_code||'';
 const currentState=recentAction==='START'||recentAction==='RESUME'?'START RECORDED':recentAction==='STOP'?'STOP RECORDED':'NO VERIFIED PLC STATE';
 const readiness=!!station?.machine_id&&activeShift?.shift_id!=null&&!contextQuery.isError&&!dueQuery.isError&&!dueQuery.isLoading&&!!plan&&!!station&&!blocks.length;
 const refresh=()=>{setTimeTick(x=>x+1);qc.invalidateQueries({queryKey:['ow-ui']})};
 const smartQuery=useQuery({queryKey:['ow-ui','smart',company,workstationId,planEntryId,timeTick],
  enabled:!!(station&&!station.machine_id&&planEntryId&&company),
  queryFn:()=>getSmartWorkstationContext({company_id:company,workstation_config_id:workstationId,plan_entry_id:planEntryId}),
  refetchOnWindowFocus:true,staleTime:10000});
 const smart=smartQuery.data;
 const scanEngine=async e=>{e?.preventDefault?.();if(!smart||!engineBarcode.trim()||scanBusy)return;
  setScanBusy(true);setIssue('');setMessage('');setComponentResult(null);
  try {const result=await scanSmartEngine({company_id:company,workstation_config_id:workstationId,plan_entry_id:planEntryId,
    engine_barcode:engineBarcode.trim(),request_key:uid()});setEngineResult(result);
    setMessage('Engine identified. Scan the required component.');setTimeout(()=>scanInputRef.current?.focus(),0);
  }catch(err){setEngineResult(null);setIssue(errorText(err))}finally{setScanBusy(false)}
 };
 const [movementResult,setMovementResult]=useState(null);
 const moveEngine=async()=>{if(!engineResult?.mandatory_complete||scanBusy)return;
  setScanBusy(true);setIssue('');setMessage('');try{
   const result=await moveSmartEngine({company_id:company,workstation_config_id:workstationId,
     plan_entry_id:planEntryId,engine_barcode:engineResult.engine.unit_serial,request_key:uid()});
   setMovementResult(result);setMessage(`Engine indexed to ${result.to_step_name}.`);
  }catch(err){setIssue(errorText(err))}finally{setScanBusy(false)}
 };
 const scanComponent=async e=>{e?.preventDefault?.();if(!smart||!engineResult||!componentBarcode.trim()||scanBusy)return;
  setScanBusy(true);setIssue('');setMessage('');
  const barcode=componentBarcode.trim();const key=scanRequestRef.current?.barcode===barcode ? scanRequestRef.current.key:uid();
  scanRequestRef.current={barcode,key};
  try{const result=await scanSmartComponent({company_id:company,workstation_config_id:workstationId,
    plan_entry_id:planEntryId,engine_barcode:engineResult.engine.unit_serial,
    component_barcode:barcode,request_key:key});
   setComponentResult(result);setEngineResult(old=>({...old,requirements:result.requirements,
      mandatory_complete:result.mandatory_complete}));
   setComponentBarcode('');scanRequestRef.current=null;
   setMessage(result.mandatory_complete?'All required components fitted. Movement/completion is still controlled by route execution.':'Component validated and fitted. Scan the next required component.');
   setTimeout(()=>scanInputRef.current?.focus(),0);
  }catch(err){setIssue(errorText(err))}finally{setScanBusy(false)}
 };

 const action=async code=>{
  if(station&&!station.machine_id){setIssue('Manual station execution is not yet connected to a station-level run and barcode validation. No START/STOP action was sent.');return;}
  if(!station||!plan){setIssue('Select a configured workstation and generated plan.');return;}
  if((code==='START'||code==='RESUME')&&!readiness){setIssue('Start blocked: checksheets must be verified first.');return;}
  if(code==='STOP'&&!reason.trim()){setIssue('Enter a reason for this manual action.');return;}
  setSubmitting(code);setIssue('');setMessage('');
  try{
   const payload={company_id:company,plant_id:station.plant_id,line_id:station.line_id,machine_id:station.machine_id,shift_id:Number(plan.shift_id),workstation_config_id:station.workstation_config_id,plan_entry_id:plan.plan_entry_id,user_id:Number(context.actor_user_id),action_code:code,result_status:'COMPLETED',source_system:'MES_UI',reason:reason.trim()||null,idempotency_key:`OW-UI-${uid()}`,payload:{ui:'OPERATOR_VIEW',plan_no:plan.plan_no}};
   await executeOperatorAction(payload);
   setMessage(`${code} action recorded. This is not a PLC confirmation.`);setReason('');setDowntime(false);refresh();
  }catch(e){setIssue(errorText(e))}finally{setSubmitting('')}
 };
 return <div className="ow-operator">
   <div className="ox-kit-toolbar"><div className="ox-kit-toolbar__filters"><span className="ox-plan-meta" style={{margin:0}}>My production station: plan, checksheets, machine readiness and actions in one place.</span></div><div className="ox-kit-toolbar__right"><Btn onClick={refresh} icon={<ArrowClockwise/>}>Refresh</Btn></div></div>
  {!!issue&&<Alert variant="danger" dismissible onClose={()=>setIssue('')}>{issue}</Alert>}
  {!!message&&<Alert variant="success" dismissible onClose={()=>setMessage('')}>{message}</Alert>}
  {contextQuery.isError&&<Alert variant="danger">Unable to load workstation configuration: {errorText(contextQuery.error)}</Alert>}
  <Card className="ow-clean-card"><Card.Body>
   <Row className="g-3">
    <Col md={4}><Form.Label>Company</Form.Label><Form.Select value={company} onChange={e=>{setCompany(e.target.value);setWorkstationId('');setPlanEntryId('')}}><option value="">Select company</option>{companies.map(c=><option value={c.company_id} key={c.company_id}>{c.company_name||c.name||c.company_code}</option>)}</Form.Select></Col>
    <Col md={4}><Form.Label>Workstation / Station</Form.Label><Form.Select value={workstationId} onChange={e=>{setWorkstationId(e.target.value);setPlanEntryId('')}} disabled={!stations.length}><option value="">Select workstation</option>{stations.map(w=><option key={w.workstation_config_id} value={w.workstation_config_id}>{w.workstation_name} — {w.workstation_code}</option>)}</Form.Select></Col>
    <Col md={4}><Form.Label>Current RUNNING Plan (auto when unique)</Form.Label><Form.Select value={planEntryId} onChange={e=>setPlanEntryId(e.target.value)} disabled={!currentPlans.length}><option value="">Select a RUNNING plan</option>{currentPlans.map(p=><option value={p.plan_entry_id} key={p.plan_entry_id}>{p.plan_no} · {String(p.resource_type||'MACHINE').toUpperCase()==='LINE'?'LINE':(p.part_code||p.part_name||'Part not labelled')} · {String(p.plan_date).slice(0,10)} · Shift {p.shift_id}</option>)}</Form.Select></Col>
   </Row>
   {station&&!station.machine_id&&currentLinePlans.map(p=><Alert key={p.plan_id} variant="info" className="mt-3 mb-0"><strong>Automatic line plan:</strong> {p.plan_no} · Target {Number(p.planned_qty).toLocaleString()} · {p.plan_source} · {p.plan_date}. {plan?'Shared LINE plan entry resolved.':'Awaiting LINE plan entry.'}</Alert>)}
   {station&&!station.machine_id&&<Alert variant="info" className="mt-3 mb-0">Manual assembly: scan the engine and required component. Route progression and finished production count remain protected until verified completion.</Alert>}
   {station&&activeShift?.shift_id==null&&<Alert variant="danger" className="mt-3 mb-0">Current shift could not be resolved from the active shift master. Check overlap, gaps and line mapping before START.</Alert>}
   {station&&activeShift?.shift_id!=null&&<Alert variant="info" className="mt-3 mb-0">Current scheduled shift: <strong>{activeShift.shift_name||`Shift ${activeShift.shift_id}`}</strong> · Production date: <strong>{activeShift.business_date}</strong>. Plan selection is restricted to the current line or machine resource and shift.</Alert>}
   {!station&&stations.length>1&&<Alert variant="info" className="mt-3 mb-0">Choose your assigned workstation. OperateX will not guess between multiple machines.</Alert>}
   {station&&currentPlans.length>1&&!plan&&<Alert variant="warning" className="mt-3 mb-0">Multiple RUNNING entries match this station and shift. Select the correct job; none will be chosen automatically.</Alert>}
   {station&&station.machine_id&&!plan&&currentPlans.length===0&&<Alert variant="warning" className="mt-3 mb-0">No active production plan entry exists for the current machine, production date and shift. Please check the Planning module. Previous-shift plans will not be selected automatically.</Alert>}
  </Card.Body></Card>
  {station&&!station.machine_id&&<Card className="ow-clean-card ow-smart-card"><Card.Body>
   <div className="ow-title-row"><h3>Engine Assembly — Scanner First</h3><Badge bg={smart?'success':'warning'}>{smart?'READY':'CONFIGURATION REQUIRED'}</Badge></div>
   {smartQuery.isLoading&&<p className="ow-help"><Spinner size="sm"/> Resolving route, scanner and current LINE plan…</p>}
   {smartQuery.isError&&<Alert variant="danger">{errorText(smartQuery.error)}. Configure the required master; no production event has been sent.</Alert>}
   {smart&&<p className="ow-help">{smart.step_name} · {smart.plan_no} · Target {smart.target_qty} · {smart.business_date}. Model, route and shift are resolved automatically.</p>}
   <Row className="g-3">
    <Col md={6}><Form onSubmit={scanEngine}><Form.Label>1. Engine / Unit barcode</Form.Label>
     <div className="ow-smart-input"><Form.Control autoComplete="off" value={engineBarcode}
      onChange={e=>setEngineBarcode(e.target.value)} placeholder="Scan engine barcode and press Enter" disabled={!smart||scanBusy||!!engineResult}/>
      <Button type="submit" disabled={!smart||scanBusy||!engineBarcode.trim()||!!engineResult}>Identify</Button>
      {engineResult&&<Button variant="outline-secondary" type="button" onClick={()=>{
       setEngineBarcode('');setComponentBarcode('');setEngineResult(null);setComponentResult(null);setMovementResult(null);scanRequestRef.current=null;
      }}>Next engine</Button>}</div></Form></Col>
    <Col md={6}><Form onSubmit={scanComponent}><Form.Label>2. Required component barcode</Form.Label>
     <div className="ow-smart-input"><Form.Control ref={scanInputRef} autoComplete="off" value={componentBarcode}
      onChange={e=>{setComponentBarcode(e.target.value);if(scanRequestRef.current?.barcode!==e.target.value.trim())scanRequestRef.current=null;}}
      placeholder="Scan component barcode and press Enter" disabled={!engineResult||scanBusy||engineResult.mandatory_complete}/>
      <Button type="submit" disabled={!engineResult||scanBusy||!componentBarcode.trim()||engineResult.mandatory_complete}>Validate & Fit</Button></div></Form></Col>
   </Row>
   {engineResult&&<div className="ow-smart-requirements"><div className="ow-title-row"><strong>Engine {engineResult.engine.unit_serial}</strong><Badge bg={engineResult.mandatory_complete?'success':'info'}>{engineResult.mandatory_complete?'FITTING COMPLETE':'IN PROGRESS'}</Badge></div>
    {(engineResult.requirements||[]).map(r=><div key={r.requirement_id} className="ow-smart-requirement"><span>{r.part_name||r.part_code} <small>({r.part_code})</small></span><strong>{r.fitted_qty}/{r.qty_required}</strong></div>)}
    {componentResult?.assembly_link&&<Alert variant="success" className="mt-2">Assembly link saved and checked against the validated scan.</Alert>}
    {engineResult.mandatory_complete&&<div className="mt-2"><Alert variant="info">Required fitting complete. Route indexing requires validated process evidence. At the last station, finished engine completion remains blocked until the dedicated completion verification is integrated.</Alert>
      {!smart?.is_final_step&&!movementResult&&<Button variant="success" disabled={scanBusy} onClick={moveEngine}>Validate & Move to Next Station</Button>}
      {smart?.is_final_step&&<Alert variant="warning">Final station reached. Do not count this engine until verified final-completion and FINAL_OUTPUT counting are configured.</Alert>}
      {movementResult&&<Alert variant="success">Indexed to {movementResult.to_step_name}. No finished quantity was counted.</Alert>}
     </div>}
   </div>}
  </Card.Body></Card>}
  <div className="ow-operator-stats">
   <div><span>Workstation</span><strong>{text(station?.workstation_name)}</strong><small>{text(station?.workstation_code)}</small></div>
   <div><span>Shift</span><strong>{text(shift?.shift_name,plan?`Shift ${plan.shift_id}`:'—')}</strong><small>{activeShift?.business_date||'—'} · {context.plant_timezone||'Plant timezone'}</small></div>
   <div><span>Plan target</span><strong>{plan?Number(plan.target_qty).toLocaleString():'—'}</strong><small>{text(plan?.plan_no)}</small></div>
   <div><span>Recorded state</span><strong className="ow-small-value">{currentState}</strong><small>Not PLC feedback</small></div>
  </div>
  <Row className="g-3">
   {!!station?.machine_id&&(sectionEnabled("Checksheet")||blocks.length>0)&&<Col lg={7}><Card className="ow-clean-card h-100"><Card.Body>
    <div className="ow-title-row"><h3>Before Production Starts</h3><Badge bg={dueQuery.isError?'secondary':blocks.length?'danger':readiness?'success':'warning'}>{dueQuery.isError?'UNKNOWN':blocks.length?'CHECKSHEET BLOCK':readiness?'CHECKSHEET PASS':'WAITING'}</Badge></div>
    <p className="ow-help">Required checksheets are loaded automatically for this machine, shift and generated plan.</p>
    {dueQuery.isFetching&&<p className="ow-help"><Spinner size="sm"/> Checking inspections…</p>}
    {dueQuery.isError&&<Alert variant="danger">Checksheet status could not be verified: {errorText(dueQuery.error)}. START is disabled.</Alert>}
    {!plan&&<Alert variant="secondary">Choose a production plan to load today's requirements.</Alert>}
    {plan&&!dueQuery.isError&&!dueQuery.isFetching&&due.length===0&&<Alert variant="info">No configured due checksheets returned for this plan. Other machine restrictions are not yet verified.</Alert>}
    {due.map(d=><div className="ow-check-row" key={`${d.config_id}-${d.period}`}><ClipboardCheck size={20}/><div><strong>{d.template_name||d.config_code}</strong><small>{d.frequency} · {d.owner||'Operator'} · Due {d.due_date} {d.due_time}</small></div><Badge bg={d.status==='PASS'?'success':d.status==='NOK'?'danger':d.blocking?'warning':'secondary'}>{d.status||'PENDING'}</Badge></div>)}
    <div className="ow-readiness"><div><strong>Checksheet completion</strong><span>{pass}/{due.length} passed</span></div><div className="ow-track"><div style={{width:`${due.length?pass/due.length*100:0}%`}}/></div></div>
    <a className="btn btn-outline-primary btn-sm" href="/quality/checksheet">Open / Complete Checksheet</a>
   </Card.Body></Card></Col>}
   {!!station?.machine_id&&<Col lg={5}><Card className="ow-clean-card h-100"><Card.Body>
    <div className="ow-title-row"><h3>Production Actions</h3><ShieldExclamation size={21}/></div>
    <p className="ow-help">The backend validates START/RESUME again. This screen records operator actions; it cannot prove PLC RUN/STOP.</p>
    <div className="ow-action-buttons"><Button variant="success" disabled={!readiness||!!submitting} onClick={()=>action('START')}><PlayFill/> Record START</Button>{sectionEnabled("Downtime")&&<Button variant="outline-danger" disabled={!plan||!!submitting} onClick={()=>setDowntime(x=>!x)}><StopFill/> Record STOP</Button>}</div>
    {downtime&&<div className="ow-stop-reason"><Form.Label>Reason for STOP</Form.Label><Form.Control value={reason} onChange={e=>setReason(e.target.value)} placeholder="Enter reason" maxLength={500}/><Button variant="danger" disabled={!reason.trim()||!!submitting} onClick={()=>action('STOP')}>Confirm STOP action</Button></div>}
    <div className="ow-banner">Full Interlock, PM, Gauge, Breakdown and Bypass clearance: <strong>NOT VERIFIED</strong>. Do not interpret a successful action record as permission to start hardware.</div>
   </Card.Body></Card></Col>}
  </Row>
  {station?.machine_id&&sectionEnabled("Activity History")&&<Card className="ow-clean-card"><Card.Body><div className="ow-title-row"><h3>Recent Operator Activity</h3><Badge bg="secondary">Append-only history</Badge></div>{historyQuery.isError&&<Alert variant="warning">Activity history unavailable: {errorText(historyQuery.error)}</Alert>}{history.slice(0,8).map((e,i)=><div className="ow-event" key={e.operator_action_event_id||i}><CheckCircle/><div><strong>{text(e.action_code)}</strong><small>{text(e.reason,'Operator action')} · {e.event_ts?new Date(e.event_ts).toLocaleString('en-IN'):''}</small></div><Badge bg="secondary">{text(e.result_status)}</Badge></div>)}{!history.length&&<p className="ow-help">No operator action records for this machine.</p>}</Card.Body></Card>}
 </div>;
}

export default function OperatorWorkstation(){
 const [view,setView]=useState('OPERATOR');
 const [configOpen,setConfigOpen]=useState(false);
 return <div className="container-fluid ox-master-scope ow-workspace-shell">
  <PageHead crumb="PRODUCTION EXECUTION" title="Operator Workstation" subtitle="Run the station, record operator actions and review activity">
   <div className="kit-head__actions"><Btn onClick={()=>setConfigOpen(true)} icon={<ConfigIcon size={15}/>}>Configuration</Btn></div>
  </PageHead>
  <div className="ox-plan-views"><Segmented options={[{value:'OPERATOR',label:'My Station'},{value:'ACTIVITY',label:'Activity'}]} value={view} onChange={setView}/></div>
  <div hidden={view!=='OPERATOR'}><OperatorView/></div>
  {view==='ACTIVITY'&&<WorkstationAdmin section="activity"/>}
  <Modal show={configOpen} onHide={()=>setConfigOpen(false)} size="xl" centered className="master-data-drawer ox-master-scope ox-plan-wide">
   <Modal.Header closeButton><Modal.Title>Configuration</Modal.Title></Modal.Header>
   <Modal.Body>{configOpen&&<><WorkstationAdmin section="config" onClose={()=>setConfigOpen(false)}/><hr/><ScannerBindingAdmin/></>}</Modal.Body>
  </Modal>
 </div>;
}
