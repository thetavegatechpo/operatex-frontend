import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {gaugeSpcApi as api} from '../api/gaugespc.service';
import './GaugeSPC.css';
const tabs=['Overview','Capture Reading','Parameters','SPC Rules','Formulas','Measurement History','SPC Alerts'];
const when=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)};
const dateOnly=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const fmt=(v,d=3)=>v===null||v===undefined||!Number.isFinite(Number(v))?'—':Number(v).toFixed(d);
const stamp=v=>v?new Date(v).toLocaleString():'—';
function Stat({label,value,sub,tone}){return <div className={'gsp-stat '+(tone||'')}><span>{label}</span><strong>{value}</strong><small>{sub}</small></div>}
function Field({label,children,hint}){return <label className="gsp-field"><span>{label}</span>{children}{hint&&<small>{hint}</small>}</label>}
function Select({value,onChange,options=[],placeholder='Select',required=true}){return <select required={required} value={value||''} onChange={e=>onChange(e.target.value)}><option value="">{placeholder}</option>{options.map(x=><option key={x.id} value={x.id}>{x.name}{x.code?` (${x.code})`:''}</option>)}</select>}
function Chip({value}){const s=String(value||'UNKNOWN').toUpperCase();const tone=['OK','ACTIVE','IN_CONTROL','VALID'].includes(s)?'good':['NOK','OUT_OF_CONTROL','INVALID','EXPIRED'].includes(s)?'bad':'warn';return <span className={'gsp-chip '+tone}>{s.replaceAll('_',' ')}</span>}
function Chart({data=[],title,lower,upper}){
 const points=[...data].reverse().filter(x=>Number.isFinite(Number(x.measured_value))).slice(-60);
 if(!points.length)return <div className="gsp-empty">No measurements yet. Capture a reading to start the chart.</div>;
 const vals=points.map(x=>Number(x.measured_value));const all=[...vals,...[lower,upper].filter(x=>x!==null&&x!==undefined&&x!=='').map(Number).filter(Number.isFinite)];
 let min=Math.min(...all),max=Math.max(...all);if(min===max){min-=1;max+=1}const pad=(max-min)*.12;min-=pad;max+=pad;
 const x=i=>44+(i/Math.max(1,points.length-1))*700,y=v=>238-(v-min)/(max-min)*201;
 const coords=vals.map((v,i)=>`${x(i)},${y(v)}`).join(' ');
 return <div className="gsp-chart"><div className="gsp-chart-head"><strong>{title||'Measurement trend'}</strong><small>Latest {points.length} readings · specification limits</small></div>
 <svg viewBox="0 0 780 280" role="img" aria-label="Measurement value chart with specification limits">
  {[0,.25,.5,.75,1].map(z=><g key={z}><line x1="44" x2="744" y1={37+z*201} y2={37+z*201} stroke="#e5eaf2"/><text x="37" y={41+z*201} textAnchor="end" fill="#667085" fontSize="12">{fmt(max-(max-min)*z,2)}</text></g>)}
  {[{v:lower===null||lower===undefined?NaN:Number(lower),label:'LSL',color:'#e87979'},{v:upper===null||upper===undefined?NaN:Number(upper),label:'USL',color:'#e87979'}].filter(t=>Number.isFinite(t.v)).map(t=><g key={t.label}><line x1="44" x2="744" y1={y(t.v)} y2={y(t.v)} stroke={t.color} strokeDasharray="7 5" strokeWidth="1.5"/><text x="744" y={y(t.v)-6} fill="#bd4242" textAnchor="end" fontSize="11">{t.label}</text></g>)}
  <polyline points={coords} fill="none" stroke="#245bd6" strokeWidth="2.6" strokeLinejoin="round"/>
  {points.map((p,i)=><circle key={p.measurement_event_id||i} cx={x(i)} cy={y(Number(p.measured_value))} r="4" fill={p.result_status==='NOK'?'#dc4545':'#245bd6'}><title>{stamp(p.event_ts)}: {p.measured_value} ({p.result_status})</title></circle>)}
 </svg><div className="gsp-legend"><span className="gsp-dot blue"/>Measured <span className="gsp-dot red"/>Specification limit <span className="gsp-dot nok"/>NOK</div></div>;
}
function makeKey(){return globalThis.crypto?.randomUUID?.()||`web-${Date.now()}-${Math.random().toString(36).slice(2)}`}
export default function GaugeSPC({permissions=[],canConfigure,canExecute}){
 // Prefer permission values from your existing session; do not grant via role-name assumptions.
 const safePermissions=Array.isArray(permissions)?permissions:[];
 const [checkedPermissions,setCheckedPermissions]=useState({configure:null,execute:null,error:''});
 const explicitConfigPermission=canConfigure??(safePermissions.length?safePermissions.includes('GAUGE_SPC_CONFIGURE'):null);
 const explicitExecutePermission=canExecute??(safePermissions.length?safePermissions.includes('GAUGE_SPC_EXECUTE'):null);
 const configAllowed=explicitConfigPermission??checkedPermissions.configure===true;
 const executeAllowed=explicitExecutePermission??checkedPermissions.execute===true;
 const permissionsPending=(explicitConfigPermission===null&&checkedPermissions.configure===null)||(explicitExecutePermission===null&&checkedPermissions.execute===null);
 useEffect(()=>{
   if(explicitConfigPermission!==null&&explicitExecutePermission!==null)return;
   let cancelled=false;
   Promise.allSettled([api.canConfigure(),api.canExecute()]).then(results=>{
     if(cancelled)return;
     setCheckedPermissions({
       configure:results[0].status==='fulfilled'?results[0].value:false,
       execute:results[1].status==='fulfilled'?results[1].value:false,
       error:results.some(r=>r.status==='rejected')?'Unable to verify Gauge/SPC permissions. Check login and API availability.':''
     });
   });
   return ()=>{cancelled=true};
 },[explicitConfigPermission,explicitExecutePermission]);
 const [tab,setTab]=useState('Overview'),[config,setConfig]=useState({parameters:[],rules:[],formulas:[]}),[masters,setMasters]=useState({});
 const [data,setData]=useState({measurements:[],spc:[],alerts:[]}),[filter,setFilter]=useState('');
 const [loading,setLoading]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState('');
 const [parameter,setParameter]=useState({parameter_code:'',parameter_name:'',calibration_gauge_id:'',machine_id:'',part_id:'',process_id:'',lower_limit:'',upper_limit:'',target_value:'',unit:'',effective_from:when()});
 const [formula,setFormula]=useState({formula_code:'',formula_name:'',formula_type:'CAPABILITY',decimal_places:3});
 const [rule,setRule]=useState({rule_code:'',gauge_parameter_config_id:'',formula_id:'',subgroup_size:5,minimum_subgroups:5,sigma_method:'WITHIN',pass_results:'',schedule_statuses:'',point_beyond_3sigma:true,run_same_side:9,cpk_warning_below:''});
 const [reading,setReading]=useState({gauge_parameter_config_id:'',measured_value:'',machine_id:'',shift_id:'',part_id:'',process_id:'',business_date:dateOnly(),serial_number_or_vin:'',source_system:'MANUAL',remarks:'',idempotency_key:makeKey()});
 const [last,setLast]=useState(null);
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  try{
   const [c,m,d]=await Promise.all([api.config(),api.master(),api.runtime(filter)]);
   setConfig(c);setMasters(m);setData(d);
  }catch(e){
   // Preserve the last successful snapshot on API/auth/DB errors.
   setError(e?.message||'Unable to load Gauge/SPC data.');
  }finally{setLoading(false)}
 },[filter]);
 useEffect(()=>{load()},[load]);
 const safeConfig=config&&typeof config==='object'?config:{parameters:[],rules:[],formulas:[]};
 const safeData=data&&typeof data==='object'?data:{measurements:[],spc:[],alerts:[]};
 const params=Array.isArray(safeConfig.parameters)?safeConfig.parameters:[];
 const formulas=Array.isArray(safeConfig.formulas)?safeConfig.formulas:[];
 const rules=Array.isArray(safeConfig.rules)?safeConfig.rules:[];
 const measurements=Array.isArray(safeData.measurements)?safeData.measurements:[];
 const spc=Array.isArray(safeData.spc)?safeData.spc:[];
 const alerts=Array.isArray(safeData.alerts)?safeData.alerts:[];
 const current=params.find(p=>p.gauge_parameter_config_id===filter),latest=spc[0];
 const chosenParam=params.find(p=>p.gauge_parameter_config_id===reading.gauge_parameter_config_id);
 const activeParams=params.filter(p=>p.is_active&&!p.is_deleted&&new Date(p.effective_from)<=new Date()&&(!p.effective_to||new Date(p.effective_to)>new Date()));
 const readingsForChart=useMemo(()=>measurements.filter(m=>!current||m.gauge_parameter_config_id===current.gauge_parameter_config_id),[measurements,current]);
 const submit=async(fn,reset)=>{setSaving(true);setError('');try{const r=await fn();setToast('Saved successfully');if(reset)reset();await load();return r;}catch(e){setError(e.message)}finally{setSaving(false)}};
 const selected=(b,set,key)=>v=>set({...b,[key]:v});
 const opts=(name)=>Array.isArray(masters?.[name])?masters[name]:[];
 const isEditable=(tab==='Parameters'||tab==='SPC Rules'||tab==='Formulas')?configAllowed:executeAllowed;
 return <section className="gsp-root">
  <div className="gsp-top"><div><p className="gsp-eyebrow">QUALITY MANAGEMENT / GAUGE & SPC</p><h1>Gauge / SPC Control Center</h1><p>Capture validated measurements, monitor process stability and manage quality configuration.</p></div><div className="gsp-top-actions"><button className="gsp-secondary" onClick={load} disabled={loading}>{loading?'Refreshing…':'↻ Refresh'}</button><button onClick={()=>setTab('Capture Reading')} disabled={!executeAllowed}>+ Capture Reading</button></div></div>
   {checkedPermissions.error&&<div className="gsp-notice error" role="alert">{checkedPermissions.error}</div>}
  {error&&<div className="gsp-notice error" role="alert">Unable to load Gauge / SPC data: {error} <button type="button" onClick={load} disabled={loading}>{loading?'Retrying…':'Retry'}</button></div>}
  {toast&&<div className="gsp-notice success" role="status">{toast}<button onClick={()=>setToast('')} aria-label="Dismiss">×</button></div>}
  <div className="gsp-toolbar"><div className="gsp-tabs">{tabs.map(t=><button key={t} className={tab===t?'active':''} onClick={()=>{setTab(t);setError('');setToast('')}}>{t}</button>)}</div>
   <div className="gsp-filter"><span>Parameter</span><Select value={filter} onChange={setFilter} required={false} options={params.map(p=>({id:p.gauge_parameter_config_id,name:`${p.parameter_code} · ${p.parameter_name}`}))} placeholder="All parameters"/></div></div>
  {tab==='Overview'&&<><div className="gsp-stats"><Stat label="Measurements" value={error?'—':measurements.length} sub="Recent records"/><Stat label="Valid readings" value={error?'—':measurements.filter(x=>x.calibration_valid).length} sub="Calibration checked" tone="green"/><Stat label="Latest Cp" value={fmt(latest?.statistics?.cp,2)} sub="From calculated window"/><Stat label="Latest Cpk" value={fmt(latest?.statistics?.cpk,2)} sub="From calculated window"/><Stat label="Open trend signals" value={error?'—':alerts.length} sub="Recent out-of-control SPC results" tone="red"/></div>
   <div className="gsp-grid-2"><div className="gsp-panel"><Chart data={measurements} lower={current?.lower_limit} upper={current?.upper_limit} title={current?.parameter_name||'Recent measurement trend'}/></div><div className="gsp-panel"><div className="gsp-panel-head"><h2>Latest process capability</h2><Chip value={latest?.result_status||'NO_DATA'}/></div>
   {latest?<><div className="gsp-big">{fmt(latest.statistics?.cpk,3)}<small> Cpk</small></div><p className="gsp-muted">{latest.parameter_name} · {latest.statistics?.sigma_method} sigma · {latest.statistics?.count} samples</p><div className="gsp-divider"/><h3>Recent evaluations</h3>{spc.slice(0,5).map(s=><div className="gsp-listline" key={s.spc_result_id}><span>{s.parameter_code}<small>{stamp(s.calculated_at)}</small></span><Chip value={s.result_status}/></div>)}</>:<div className="gsp-empty">No SPC results yet. Add configuration and capture readings.</div>}</div></div></>}
  {tab==='Capture Reading'&&<div className="gsp-grid-2"><form className="gsp-panel" onSubmit={e=>{e.preventDefault();submit(()=>api.execute({...reading,shift_id:Number(reading.shift_id),measured_value:Number(reading.measured_value)})).then(r=>{if(r){setLast(r);setReading(v=>({...v,measured_value:'',remarks:'',idempotency_key:makeKey()}))}})}}><div className="gsp-panel-head"><h2>New measurement</h2><span className="gsp-pill">Operator execution</span></div><div className="gsp-formgrid">
  <Field label="Measurement parameter *"><Select value={reading.gauge_parameter_config_id} onChange={v=>{const p=params.find(x=>x.gauge_parameter_config_id===v);setReading(old=>({...old,gauge_parameter_config_id:v,machine_id:p?.machine_id||'',part_id:p?.part_id||'',process_id:p?.process_id||'',idempotency_key:makeKey()}))}} options={activeParams.map(p=>({id:p.gauge_parameter_config_id,name:`${p.parameter_code} · ${p.parameter_name}`}))}/></Field>
  <Field label="Machine *"><Select value={reading.machine_id} onChange={selected(reading,setReading,'machine_id')} options={opts('machines')}/></Field>
  <Field label="Shift *"><Select value={reading.shift_id} onChange={selected(reading,setReading,'shift_id')} options={opts('shifts')}/></Field>
  <Field label="Production date *"><input type="date" required value={reading.business_date} onChange={e=>setReading({...reading,business_date:e.target.value})}/></Field>
  <Field label={`Measured value * ${chosenParam?.unit?`(${chosenParam.unit})`:''}`}><input type="number" step="any" required value={reading.measured_value} onChange={e=>setReading({...reading,measured_value:e.target.value})} placeholder="Enter instrument reading"/></Field>
  <Field label="Unit / VIN / serial"><input value={reading.serial_number_or_vin} onChange={e=>setReading({...reading,serial_number_or_vin:e.target.value})} placeholder="Optional traceability ID"/></Field>
  <Field label="Part"><Select value={reading.part_id} onChange={selected(reading,setReading,'part_id')} options={opts('parts')} required={false} placeholder="No part"/></Field>
  <Field label="Process"><Select value={reading.process_id} onChange={selected(reading,setReading,'process_id')} options={opts('processes')} required={false} placeholder="No process"/></Field>
  <Field label="Source"><input value={reading.source_system} onChange={e=>setReading({...reading,source_system:e.target.value})} required/></Field>
  <Field label="Remarks"><input value={reading.remarks} onChange={e=>setReading({...reading,remarks:e.target.value})}/></Field></div>
  {chosenParam&&<div className="gsp-limits"><span>LSL <strong>{chosenParam.lower_limit}</strong></span><span>Target <strong>{chosenParam.target_value??'—'}</strong></span><span>USL <strong>{chosenParam.upper_limit}</strong></span><span>Unit <strong>{chosenParam.unit}</strong></span></div>}
  <button type="submit" disabled={saving||!executeAllowed}>{saving?'Saving…':'Validate & Save Measurement'}</button>{!executeAllowed&&<p className="gsp-muted">Measurement execution permission is required.</p>}</form>
  <div className="gsp-panel"><div className="gsp-panel-head"><h2>Validation results</h2></div>{last?<><div className="gsp-result"><Chip value={last.measurement?.result_status}/><p>Measured: <strong>{last.measurement?.measured_value}</strong></p><p>Calibration: <strong>{last.calibration?.reason||'Validated'}</strong></p><p>SPC: <Chip value={last.spc?.result_status||'NOT_APPLICABLE'}/></p><p>{last.spc?.statistics?.note}</p></div></>:<div className="gsp-empty">Validation results appear here after a measurement is submitted.<br/>Invalid calibration blocks SPC inclusion. NOK readings remain in the SPC sample.</div>}</div></div>}
  {tab==='Parameters'&&<div className="gsp-grid-2"><form className="gsp-panel" onSubmit={e=>{e.preventDefault();submit(()=>api.addParameter({...parameter,effective_from:new Date(parameter.effective_from).toISOString(),}))}}><div className="gsp-panel-head"><h2>Parameter configuration</h2><span className="gsp-pill">Versioned</span></div>
  <div className="gsp-formgrid"><Field label="Parameter code *"><input required value={parameter.parameter_code} onChange={e=>setParameter({...parameter,parameter_code:e.target.value})}/></Field><Field label="Parameter name *"><input required value={parameter.parameter_name} onChange={e=>setParameter({...parameter,parameter_name:e.target.value})}/></Field>
  <Field label="Instrument from Gauge / Instrument Master *"><Select value={parameter.calibration_gauge_id} onChange={selected(parameter,setParameter,'calibration_gauge_id')} options={opts('calibrationGauges').filter(g=>!g.machine_id||!parameter.machine_id||g.machine_id===parameter.machine_id)}/></Field>
  <Field label="Machine *"><Select value={parameter.machine_id} onChange={selected(parameter,setParameter,'machine_id')} options={opts('machines')}/></Field><Field label="Part"><Select value={parameter.part_id} onChange={selected(parameter,setParameter,'part_id')} options={opts('parts')} required={false} placeholder="Any part"/></Field>
  <Field label="Process"><Select value={parameter.process_id} onChange={selected(parameter,setParameter,'process_id')} options={opts('processes')} required={false} placeholder="Any process"/></Field><Field label="Unit *"><input required value={parameter.unit} onChange={e=>setParameter({...parameter,unit:e.target.value})} placeholder="mm, N, kg..."/></Field>
  {['lower_limit','target_value','upper_limit'].map(n=><Field key={n} label={n.replaceAll('_',' ')}><input type="number" step="any" required={n!=='target_value'} value={parameter[n]} onChange={e=>setParameter({...parameter,[n]:e.target.value})}/></Field>)}<Field label="Effective from *"><input type="datetime-local" required value={parameter.effective_from} onChange={e=>setParameter({...parameter,effective_from:e.target.value})}/></Field></div>
  <p className="gsp-help">Select an active instrument from Gauge / Instrument Master. Calibration is checked automatically when readings are captured.</p><button type="submit" disabled={saving||!configAllowed}>Save parameter version</button></form>
  <div className="gsp-panel"><h2>Configured parameters</h2><div className="gsp-scroll"><table><thead><tr><th>Code</th><th>Parameter</th><th>Instrument</th><th>Limits</th><th>Version</th></tr></thead><tbody>{params.map(p=><tr key={p.gauge_parameter_config_id}><td>{p.parameter_code}</td><td>{p.parameter_name}</td><td>{p.calibration_gauge_code||'Legacy record — no master linked'}</td><td>{p.lower_limit} – {p.upper_limit} {p.unit}</td><td>v{p.version_no} <Chip value={p.is_active?'ACTIVE':'INACTIVE'}/></td></tr>)}</tbody></table></div></div></div>}
  {tab==='Formulas'&&<div className="gsp-grid-2"><form className="gsp-panel" onSubmit={e=>{e.preventDefault();submit(()=>api.addFormula(formula))}}><h2>Capability formula master</h2><div className="gsp-formgrid"><Field label="Formula code *"><input required value={formula.formula_code} onChange={e=>setFormula({...formula,formula_code:e.target.value})}/></Field><Field label="Formula name *"><input required value={formula.formula_name} onChange={e=>setFormula({...formula,formula_name:e.target.value})}/></Field><Field label="Type"><input readOnly value="CAPABILITY"/></Field><Field label="Decimal places"><input type="number" min="0" max="8" required value={formula.decimal_places} onChange={e=>setFormula({...formula,decimal_places:e.target.value})}/></Field></div><div className="gsp-help">Safe built-in capability formula: Cp = (USL − LSL) / 6σ; Cpk = min((USL − mean)/3σ, (mean − LSL)/3σ). No executable formulas are accepted.</div><button type="submit" disabled={saving||!configAllowed}>Save formula version</button></form>
  <div className="gsp-panel"><h2>Formula registry</h2>{formulas.map(f=><div className="gsp-listline" key={f.formula_id}><span>{f.formula_name}<small>{f.formula_code} · v{f.version_no}</small></span><Chip value={f.status}/></div>)}</div></div>}
  {tab==='SPC Rules'&&<div className="gsp-grid-2"><form className="gsp-panel" onSubmit={e=>{e.preventDefault();submit(()=>api.addRule({rule_code:rule.rule_code,gauge_parameter_config_id:rule.gauge_parameter_config_id,formula_id:rule.formula_id,subgroup_size:Number(rule.subgroup_size),minimum_subgroups:Number(rule.minimum_subgroups),rule_definition:{sigma_method:rule.sigma_method,calibration:{pass_results:rule.pass_results.split(',').map(x=>x.trim()).filter(Boolean),schedule_statuses:rule.schedule_statuses.split(',').map(x=>x.trim()).filter(Boolean)},signals:{point_beyond_3sigma:rule.point_beyond_3sigma,run_same_side:Number(rule.run_same_side)||0,cpk_warning_below:rule.cpk_warning_below===''?null:Number(rule.cpk_warning_below)}}}))}}><h2>SPC rule configuration</h2><div className="gsp-formgrid">
  <Field label="Rule code *"><input required value={rule.rule_code} onChange={e=>setRule({...rule,rule_code:e.target.value})}/></Field><Field label="Parameter *"><Select value={rule.gauge_parameter_config_id} onChange={selected(rule,setRule,'gauge_parameter_config_id')} options={activeParams.map(p=>({id:p.gauge_parameter_config_id,name:`${p.parameter_code} · ${p.parameter_name}`}))}/></Field>
  <Field label="Formula *"><Select value={rule.formula_id} onChange={selected(rule,setRule,'formula_id')} options={formulas.filter(x=>x.status==='ACTIVE').map(f=>({id:f.formula_id,name:`${f.formula_code} · ${f.formula_name}`}))}/></Field>
  <Field label="Subgroup size *"><input type="number" min="1" required value={rule.subgroup_size} onChange={e=>setRule({...rule,subgroup_size:e.target.value})}/></Field>
  <Field label="Minimum subgroups *"><input type="number" min="2" required value={rule.minimum_subgroups} onChange={e=>setRule({...rule,minimum_subgroups:e.target.value})}/></Field>
  <Field label="Sigma method"><select value={rule.sigma_method} onChange={e=>setRule({...rule,sigma_method:e.target.value})}><option value="WITHIN">Within subgroups</option><option value="OVERALL">Overall standard deviation</option></select></Field>
  <Field label="Calibration passing results" hint="Comma separated statuses used in your calibration module"><input required value={rule.pass_results} onChange={e=>setRule({...rule,pass_results:e.target.value})}/></Field>
  <Field label="Allowed schedule statuses"><input required value={rule.schedule_statuses} onChange={e=>setRule({...rule,schedule_statuses:e.target.value})}/></Field>
  <Field label="Same-side run length"><input type="number" min="0" value={rule.run_same_side} onChange={e=>setRule({...rule,run_same_side:e.target.value})}/></Field>
  <Field label="Cpk alert below"><input type="number" step="any" value={rule.cpk_warning_below} onChange={e=>setRule({...rule,cpk_warning_below:e.target.value})} placeholder="Optional"/></Field></div>
  <label className="gsp-check"><input type="checkbox" checked={rule.point_beyond_3sigma} onChange={e=>setRule({...rule,point_beyond_3sigma:e.target.checked})}/> Alert for points beyond 3σ</label><p className="gsp-help">Control rules are configurable. Capability is shown only with enough complete subgroups. Control limits should be established with an appropriate baseline before production use.</p>
  <button type="submit" disabled={saving||!configAllowed}>Save SPC rule version</button></form><div className="gsp-panel"><h2>Configured SPC rules</h2>{rules.map(r=><div className="gsp-listline" key={r.spc_rule_config_id}><span>{r.rule_code}<small>{r.formula_name} · {r.subgroup_size} × {r.minimum_subgroups} · v{r.version_no}</small></span><Chip value={r.is_active?'ACTIVE':'INACTIVE'}/></div>)}</div></div>}
  {tab==='Measurement History'&&<div className="gsp-panel"><div className="gsp-panel-head"><h2>Measurement history</h2><button className="gsp-secondary" onClick={()=>api.exportCsv(filter).catch(e=>setError(e.message))}>Export CSV</button></div><div className="gsp-scroll"><table><thead><tr><th>Captured</th><th>Parameter</th><th>Reading</th><th>Limits</th><th>Result</th><th>Calibration</th><th>Source</th><th>VIN / Serial</th><th>Remarks</th></tr></thead><tbody>{measurements.map(m=><tr key={m.measurement_event_id}><td>{stamp(m.event_ts)}</td><td>{m.parameter_name}</td><td><strong>{m.measured_value} {m.unit}</strong></td><td>{m.lower_limit} – {m.upper_limit}</td><td><Chip value={m.result_status}/></td><td><Chip value={m.calibration_valid?'VALID':'INVALID'}/></td><td>{m.source_system}</td><td>{m.serial_number_or_vin||'—'}</td><td>{m.remarks||'—'}</td></tr>)}</tbody></table></div>{!measurements.length&&<div className="gsp-empty">No measurement history found.</div>}</div>}
  {tab==='SPC Alerts'&&<div className="gsp-panel"><div className="gsp-panel-head"><h2>Out-of-control evaluations</h2><span className="gsp-pill">Calculated SPC results</span></div><p className="gsp-muted">These are recorded SPC signals. Delivery through SMS, email, notifications or PLC interlocks requires connection to the existing shared alert engine.</p><div className="gsp-scroll"><table><thead><tr><th>Time</th><th>Parameter</th><th>Status</th><th>Cp</th><th>Cpk</th><th>Triggered signals</th></tr></thead><tbody>{alerts.map(s=><tr key={s.spc_result_id}><td>{stamp(s.calculated_at)}</td><td>{s.parameter_name}</td><td><Chip value={s.result_status}/></td><td>{fmt(s.statistics?.cp)}</td><td>{fmt(s.statistics?.cpk)}</td><td>{(s.statistics?.alerts||[]).map(x=>x.rule).join(', ')||'—'}</td></tr>)}</tbody></table></div>{!alerts.length&&<div className="gsp-empty">No out-of-control SPC signals in the selected history window.</div>}</div>}
   {!isEditable&&['Parameters','SPC Rules','Formulas','Capture Reading'].includes(tab)&&<p className="gsp-muted">{permissionsPending?'Checking your access…':checkedPermissions.error||'Your account does not have the required Gauge/SPC permission. Ask an administrator to grant the appropriate permission through OperateX role management.'}</p>}
 </section>;
}
