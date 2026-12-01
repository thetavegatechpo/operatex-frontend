import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Form, Modal, Spinner } from 'react-bootstrap';
import { useQueryClient } from '@tanstack/react-query';
import { arr, err, useRA } from './_shared/RulesAlertsUI';
import './GuidedRules.css';

// Business-user flow: existing verified conditions are selectable; no free-form
// event paths, JSON, UUIDs or recipient IDs in the everyday interface.
const initial = { name:'', template:'', value:'', severity:'WARNING', raiseAlert:true };
const safeCode = name => 'RULE_' + name.toUpperCase().replace(/[^A-Z0-9]+/g,'_').replace(/^_|_$/g,'').slice(0,70);
const simpleCondition = c => c && ['eq','ne','lt','lte','gt','gte'].includes(c.op) && typeof c.path==='string' && ['string','number','boolean'].includes(typeof c.value);
const description = c => `${c.path.split('.').join(' / ')} ${({eq:'equals',ne:'does not equal',lt:'below',lte:'at most',gt:'above',gte:'at least'})[c.op]} ${String(c.value)}`;
export default function GuidedRuleWizard({open,onClose}) {
 const {api,has}=useRA('RULE_ENGINE'), qc=useQueryClient();
 const [draft,setDraft]=useState(initial),[rules,setRules]=useState([]),[alerts,setAlerts]=useState([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[ready,setReady]=useState(false),[saved,setSaved]=useState(false);
 const set=(key,value)=>setDraft(p=>({...p,[key]:value}));
 useEffect(()=>{ if(!open)return; let alive=true;setDraft(initial);setRules([]);setAlerts([]);setSaved(false);setReady(false);setError('');
  Promise.all([api.rule.config({limit:200,offset:0}),api.alert.config()]).then(([r,a])=>{if(!alive)return;setRules(arr(r));setAlerts(arr(a));setReady(true);}).catch(e=>{if(alive)setError(err(e))});
  return()=>{alive=false};
 },[open,api]);
 const templates=useMemo(()=>rules.filter(r=>r.is_active && simpleCondition(r.condition_config)),[rules]);
 const selected=templates.find(r=>r.rule_id===draft.template);
 const hasNumber=typeof selected?.condition_config?.value==='number';
 useEffect(()=>{if(selected)setDraft(p=>({...p,value:String(selected.condition_config.value)}));},[selected?.rule_id]);
 const save=async()=>{
  if(!selected||!draft.name.trim()){setError('Choose an existing configured condition and enter its name.');return;}
  if(!draft.raiseAlert){setError('Choose at least one supported response. To reuse notification actions, ask an administrator to configure them once in technical settings.');return;}
  const condition={...selected.condition_config};
  if(hasNumber){const n=Number(draft.value);if(!draft.value.trim()||!Number.isFinite(n)){setError('Enter a valid numeric limit.');return;} condition.value=n;}
  const rule_code=safeCode(draft.name.trim());
  if(rules.some(r=>r.rule_code===rule_code&&r.is_active)){setError('A rule with this name already exists. Open that rule instead.');return;}
  setLoading(true);setError('');
  try{
   // Reuse a company-scoped active policy if available; otherwise create one
   // through the Alert Engine's separately permission-checked API.
   const alertCode=('ALERT_'+rule_code).slice(0,100);
   let alert=alerts.find(a=>a.alert_code===alertCode&&a.is_active);
   if(!alert){ try{alert=await api.alert.createConfig({alert_code:alertCode,severity:draft.severity,dedup_window_sec:300});}
    catch(e){const latest=arr(await api.alert.config());alert=latest.find(a=>a.alert_code===alertCode&&a.is_active);if(!alert)throw e;}
   }
   await api.rule.create({rule_code,rule_name:draft.name.trim(),source_module:selected.source_module,event_type:selected.event_type,
    priority:selected.priority??100,condition_config:condition,
    actions:[{action_type:'ALERT',execution_order:1,action_config:{alert_rule_id:alert.alert_rule_id,message:draft.name.trim()}}]});
   await qc.invalidateQueries({queryKey:['rules-alerts']});setSaved(true);
  }catch(e){setError(err(e))}finally{setLoading(false)}
 };
 if(!open)return null;
 return <Modal show={open} onHide={()=>!loading&&onClose()} size="lg" centered backdrop="static">
  <Modal.Header closeButton={!loading}><Modal.Title>Add a monitoring rule</Modal.Title></Modal.Header>
  <Modal.Body><p className="text-muted">Choose a configured inspection or machine condition. OperateX uses its existing connected event and handles the technical details.</p>
   {error&&<Alert variant="danger">{error}</Alert>}
   {saved?<Alert variant="success"><b>Rule saved.</b> It will run when this connected condition is evaluated by the source integration. Creating a rule alone does not install an event listener.</Alert>:<>
   <Form.Group className="mb-3"><Form.Label>What should we monitor?</Form.Label><Form.Select value={draft.template} disabled={!ready} onChange={e=>set('template',e.target.value)}><option value="">Select a configured condition</option>{templates.map(r=><option key={r.rule_id} value={r.rule_id}>{r.rule_name} — {r.source_module}</option>)}</Form.Select>
   <Form.Text>Only existing, verified conditions are offered. If none appear, the module event integration needs configuration by a technical administrator.</Form.Text></Form.Group>
   {selected&&<><div className="p-3 rounded border mb-3"><strong>{selected.rule_name}</strong><div className="text-muted small">Existing condition: {description(selected.condition_config)}</div></div>
    <Form.Group className="mb-3"><Form.Label>Name for this new rule</Form.Label><Form.Control value={draft.name} onChange={e=>set('name',e.target.value)} placeholder="Example: Low pressure warning" maxLength={200}/></Form.Group>
    {hasNumber&&<Form.Group className="mb-3"><Form.Label>Limit</Form.Label><Form.Control type="number" value={draft.value} onChange={e=>set('value',e.target.value)}/><Form.Text>The comparison direction stays the same as the verified condition.</Form.Text></Form.Group>}
    <Form.Group className="mb-3"><Form.Label>How urgent is it?</Form.Label><Form.Select value={draft.severity} onChange={e=>set('severity',e.target.value)}><option value="INFO">Information</option><option value="WARNING">Warning</option><option value="CRITICAL">Critical</option></Form.Select></Form.Group>
    <Form.Check type="switch" checked={draft.raiseAlert} onChange={e=>set('raiseAlert',e.target.checked)} label="Show in Active Alerts" />
    <Alert variant="light" className="mt-3 mb-0">Interlock and Bypass are configured in their existing combined module. This rule does not silently block a machine or release PLC controls.</Alert>
   </>}
   </>}
  </Modal.Body>
  <Modal.Footer>{saved?<Button onClick={onClose}>Done</Button>:<><Button variant="outline-secondary" disabled={loading} onClick={onClose}>Cancel</Button><Button disabled={loading||!ready||!has('WRITE')||!selected} onClick={save}>{loading?<><Spinner size="sm" animation="border"/> Saving</>:'Save rule'}</Button></>}</Modal.Footer>
 </Modal>
}
