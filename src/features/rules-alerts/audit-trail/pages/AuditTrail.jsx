import React,{useCallback,useEffect,useMemo,useState} from 'react';
import { audit_trailApi as API, unwrap, errorMessage } from '../api/audit-trail.service.js';
import './AuditTrail.css';
const asList = data => { const x = unwrap(data); return Array.isArray(x) ? x : (x?.rows || x?.items || x?.results || x?.records || x?.data || []); };
const stamp = v => v ? new Date(v).toLocaleString('en-IN') : '—';
const pill = value => <span className={'ra-pill '+String(value||'').toLowerCase()}>{String(value??'—').replaceAll('_',' ')}</span>;
const Field = ({label,children,wide=false}) => <label className={'ra-field'+(wide?' ra-wide':'')}><span>{label}</span>{children}</label>;
const Modal = ({title,onClose,onSave,busy,children,saveText='Save'}) => <div className="ra-modal-shade" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section className="ra-modal" role="dialog" aria-modal="true"><h3>{title}</h3>{children}<div className="ra-actions"><button className="ra-btn" onClick={onClose}>Cancel</button><button className="ra-btn primary" disabled={busy} onClick={onSave}>{busy?'Saving…':saveText}</button></div></section></div>;
const Hero = ({title,description,refresh}) => <header className="ra-hero"><div><div className="ra-eyebrow">OPERATEX / RULES & ALERTS</div><h2>{title}</h2><p>{description}</p></div><button className="ra-btn" onClick={refresh}>↻ Refresh</button></header>;
const Metrics = ({items}) => <div className="ra-metrics">{items.map(([title,value])=><div className="ra-metric" key={title}><small>{title}</small><strong>{value}</strong></div>)}</div>;
const Notice = ({value,clear})=> value ? <div className={'ra-alert '+(value.error?'ra-error':'ra-success')} role="alert">{value.text}<button aria-label="Dismiss" onClick={clear} style={{float:'right',border:0,background:'transparent',cursor:'pointer'}}>×</button></div>:null;
function useModuleData(loaders) {
 const [data,setData]=useState({});const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 const refresh=useCallback(async()=>{setBusy(true);setError('');const results=await Promise.allSettled(Object.entries(loaders).map(async ([key,fn])=>[key,unwrap(await fn())]));const next={};const failures=[];results.forEach((result,i)=>{if(result.status==='fulfilled'){const [key,value]=result.value;next[key]=value;}else failures.push(Object.keys(loaders)[i]+': '+errorMessage(result.reason));});setData(next);setError(failures.join('; '));setBusy(false);},[]);
 useEffect(()=>{refresh()},[refresh]);return {data,busy,error,refresh};
}

const loaders={events:()=>API.runtime({limit:50,offset:0})};
export default function AuditTrail(){const {data,busy,error,refresh}=useModuleData(loaders);const [offset,setOffset]=useState(0),[rows,setRows]=useState([]),[search,setSearch]=useState(''),[notice,setNotice]=useState(null);
 useEffect(()=>{let valid=true;API.runtime({limit:50,offset}).then(result=>{if(valid)setRows(asList(result))}).catch(e=>{if(valid)setNotice({error:true,text:errorMessage(e)})});return()=>{valid=false}},[offset]);
 const filtered=rows.filter(x=>[x.action,x.module,x.table_name,x.entity_id,x.actor_user_id].some(y=>String(y||'').toLowerCase().includes(search.toLowerCase())));
 const reload=()=>{setOffset(0);refresh();API.runtime({limit:50,offset:0}).then(r=>setRows(asList(r))).catch(e=>setNotice({error:true,text:errorMessage(e)}))};
 return <main className="ra-page"><Hero title="Activity & Audit" description="Read-only history of rule, alert and notification system changes." refresh={reload}/><Metrics items={[["Records on page",rows.length],["Insert actions",rows.filter(x=>x.action==='INSERT').length],["Updates",rows.filter(x=>x.action==='UPDATE').length],["Deletes",rows.filter(x=>x.action==='DELETE').length]]}/><Notice value={notice} clear={()=>setNotice(null)}/>{error&&<div className="ra-alert ra-error">{error}</div>}<section className="ra-panel"><div className="ra-toolbar"><h3>Change history</h3><input className="ra-search" style={{maxWidth:300}} placeholder="Search action, module, record…" value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="ra-stack">{filtered.map((x,i)=><article className="ra-row" key={x.audit_id||i}><div><h4>{String(x.module||x.table_name||'System').replaceAll('_',' ')}</h4><p>{x.table_name||'Record'} · {x.entity_id||''} · {stamp(x.created_at)}</p></div>{pill(x.action)}</article>)}{!filtered.length&&<div className="ra-empty">No audit events found.</div>}</div><div className="ra-actions"><button className="ra-btn" disabled={!offset} onClick={()=>setOffset(x=>Math.max(0,x-50))}>Previous</button><button className="ra-btn" disabled={rows.length<50} onClick={()=>setOffset(x=>x+50)}>Next</button></div></section></main>;
}
