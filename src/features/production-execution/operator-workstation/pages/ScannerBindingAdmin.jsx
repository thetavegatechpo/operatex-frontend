import React,{useEffect,useState} from 'react';
import {Alert,Button,Form,Spinner,Table} from 'react-bootstrap';
import api from '../../../../shared/api/client.js';
import {getSmartScannerBindings,saveSmartScannerBinding} from '../api/operatorWorkstation.service.js';
const err=e=>e?.response?.data?.message||e?.message||'Request failed';
export default function ScannerBindingAdmin(){
 const [companies,setCompanies]=useState([]),[company,setCompany]=useState('');
 const [data,setData]=useState(null),[error,setError]=useState(''),[saved,setSaved]=useState(''),[busy,setBusy]=useState(false);
 const [choices,setChoices]=useState({});
 useEffect(()=>{api.get('/company-master/master').then(res=>{
  const x=res?.data?.data??res?.data;const list=Array.isArray(x)?x:x?.company_master||x?.companies||x?.master||[];
  setCompanies(list);if(list.length===1)setCompany(String(list[0].company_id));
 }).catch(e=>setError(err(e)));},[]);
 const reload=async()=>{if(!company)return;setBusy(true);setError('');try{
  const result=await getSmartScannerBindings(company);setData(result);
  setChoices(Object.fromEntries((result.bindings||[]).filter(x=>x.is_active).map(x=>[x.workstation_config_id,x.scanner_config_id])));
 }catch(e){setError(err(e));}finally{setBusy(false)}};
 useEffect(()=>{setData(null);setChoices({});if(company)reload();},[company]);
 const save=async w=>{setBusy(true);setSaved('');setError('');try{
  await saveSmartScannerBinding({company_id:company,workstation_config_id:w.workstation_config_id,
     scanner_id:choices[w.workstation_config_id]||null});setSaved('Scanner assignment saved.');await reload();
 }catch(e){setError(err(e));}finally{setBusy(false)}};
 return <section className="ow-scanner-admin">
  <h5>Scanner → Workstation Mapping</h5>
  <p className="ow-help">Configure the scanner once. Operators never choose it when scanning an engine or component.</p>
  <Form.Select value={company} onChange={e=>setCompany(e.target.value)} className="mb-3">
   <option value="">Select company</option>{companies.map(x=><option key={x.company_id} value={x.company_id}>{x.company_name||x.company_code||x.name}</option>)}
  </Form.Select>
  {error&&<Alert variant="danger">{error}</Alert>}{saved&&<Alert variant="success">{saved}</Alert>}
  {busy&&<Spinner size="sm"/>}
  {data&&<Table responsive size="sm"><thead><tr><th>Workstation</th><th>Assigned active LINE scanner</th><th>Action</th></tr></thead><tbody>
   {(data.workstations||[]).map(w=><tr key={w.workstation_config_id}><td>{w.workstation_name} ({w.workstation_code})</td><td>
    <Form.Select value={choices[w.workstation_config_id]||''}
     onChange={e=>setChoices(prev=>({...prev,[w.workstation_config_id]:e.target.value}))}>
      <option value="">No scanner</option>
      {(data.scanners||[]).filter(x=>String(x.plant_id)===String(w.plant_id)&&String(x.line_id)===String(w.line_id))
       .map(sc=><option key={sc.scanner_config_id} value={sc.scanner_config_id}>{sc.scanner_name} ({sc.scanner_code})</option>)}
    </Form.Select></td><td><Button size="sm" disabled={busy} onClick={()=>save(w)}>Save</Button></td></tr>)}
  </tbody></Table>}
 </section>;
}
