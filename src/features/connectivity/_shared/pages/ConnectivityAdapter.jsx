import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Form, Modal, Spinner, Table, Nav, Alert } from "react-bootstrap";
import PageHeader from "../../../../shared/components/PageHeader.jsx";
import api from "../../../../shared/api/client.js";
import "./ConnectivityAdapter.css";

const unwrap = response => response?.data?.data ?? response?.data ?? null;
const assertSuccess = response => {
 const payload = response?.data;
 if (payload?.success === false) throw new Error(payload.message || "Operation was rejected by the server");
 return response;
};
const rowsOf = response => { const value = unwrap(response); if (Array.isArray(value)) return value; for (const key of ["rows", "items", "records", "results", "list", "data"]) if (Array.isArray(value?.[key])) return value[key]; return []; };
const errorText = err => {
 const data=err?.response?.data;
 const details=Array.isArray(data?.errors) ? data.errors.map(e=>e?.message || e?.msg || String(e)).join("; ") : null;
 return details || data?.message || err?.message || "Request failed";
};
const human = value => String(value).replace(/_/g," ").replace(/\b\w/g,x=>x.toUpperCase());
const asText = value => value === null || value === undefined ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value);
const initial = fields => Object.fromEntries(fields.map(f => [f.key, f.type === "boolean" ? false : ""]));
const serialize = (values,fields) => Object.fromEntries(fields.filter(f => values[f.key] !== "" && values[f.key] !== null && values[f.key] !== undefined).map(f => {let v=values[f.key];if(f.type === "json") {try {v=JSON.parse(v || "{}");} catch {throw Error(`${f.label || human(f.key)} must be valid JSON`);} } else if(f.type === "number") {v=Number(v);if(!Number.isFinite(v)) throw Error(`${f.label || human(f.key)} must be a valid number`);} else if (f.type === "boolean") v=Boolean(v);return [f.key,v];}));
const dateFields = ["event_ts", "from_timestamp", "to_timestamp", "event_from", "event_to"];
const modes = {"config":"Configuration","master":"Master / Mapping","runtime":"Runtime","report":"Report","broker":"Brokers","mapping":"Topic Mappings","rule":"Processing Rules","inbox":"Inbox","errors":"Errors"};
export default function ConnectivityAdapter({definition}) {
 const tabs=definition.tabs;
 const [tab,setTab]=useState(tabs[0].key), [rows,setRows]=useState([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState(null),[modal,setModal]=useState(null),[values,setValues]=useState({}),[filters,setFilters]=useState({}),[draftFilters,setDraftFilters]=useState({}),[page,setPage]=useState(1),[detail,setDetail]=useState(null);
 const [lookupRows,setLookupRows]=useState({});
 const requestSeq=useRef(0);
 const cfg=tabs.find(t=>t.key===tab) || tabs[0];
 const load=useCallback(async()=>{
  const requestId=++requestSeq.current;
  setBusy(true);setNotice(null);
  try {
   const q={...filters};
   if(cfg.pagination === "offset") {q.limit=20;q.offset=(page-1)*20;}
   else if(cfg.pagination !== false){q.limit=20;q.page=page;}
   const res=assertSuccess(await api.get(`/${definition.slug}/${cfg.endpoint || tab}`,{params:q}));
   if(requestId===requestSeq.current) setRows(rowsOf(res));
  } catch(e) {
   if(requestId===requestSeq.current){setRows([]);setNotice({kind:"danger",text:errorText(e)});}
  } finally {if(requestId===requestSeq.current)setBusy(false);}
 },[definition.slug,cfg.endpoint,tab,cfg.pagination,filters,page]);
 useEffect(()=>{load();return ()=>{requestSeq.current+=1;};},[load]);
 const switchTab=(key)=>{
  requestSeq.current+=1;
  setTab(key);setFilters({});setDraftFilters({});setPage(1);setRows([]);
  setNotice(null);setDetail(null);setModal(null);setLookupRows({});
 };
 const open=(kind,row=null)=>{
  const fields=kind==="execute" ? definition.executeFields : cfg.fields;
  const defaults=initial(fields || []);
  if(row)for(const f of fields || [])if(row[f.key]!==undefined && row[f.key]!==null)
   defaults[f.key]=f.type === "json" ? JSON.stringify(row[f.key],null,2) : row[f.key];
  setValues(defaults);setModal({kind,row});setLookupRows({});
  const lookups=[...new Set((fields||[]).filter(f=>f.lookup?.endpoint).map(f=>f.lookup.endpoint))];
  if(lookups.length){
   Promise.all(lookups.map(async endpoint=>{
    try {const res=assertSuccess(await api.get(`/${definition.slug}/${endpoint}`,{params:{limit:100,page:1}}));
     return [endpoint,rowsOf(res)];}
    catch{return [endpoint,[]];}
   })).then(entries=>setLookupRows(Object.fromEntries(entries)));
  }
 };
 const save=async()=>{
  if(!modal)return;
  setBusy(true);
  try {
   const kind=modal.kind,fields=kind==="execute"?definition.executeFields:cfg.fields;
   const payload=serialize(values,fields||[]);
   let endpoint=kind==="execute"?(definition.executePath||"execute"):(cfg.endpoint||tab);
   let method="post";
   if(kind==="edit"){
    if(!cfg.id||!modal.row?.[cfg.id])throw new Error(`Cannot edit: missing ${cfg.id||"record ID"}`);
    if(cfg.saveVersionByPost)payload[cfg.id]=modal.row[cfg.id];
    else{endpoint+=`/${encodeURIComponent(modal.row[cfg.id])}`;method="put";}
   }
   assertSuccess(await api[method](`/${definition.slug}/${endpoint}`,payload));
   setModal(null);setNotice({kind:"success",text:"Saved successfully."});await load();
  }catch(e){setNotice({kind:"danger",text:errorText(e)});}
  finally{setBusy(false);}
 };
 const exportRows=async()=>{
  setBusy(true);
  try {
   const res=await api.post(`/${definition.slug}/export`,{...filters,format:"CSV"},{responseType:"blob"});
   const type=res.headers?.["content-type"]||"";
   if(type.includes("json"))throw new Error("The server returned an error instead of a CSV file");
   const blob=new Blob([res.data],{type:type||"text/csv"});
   const url=URL.createObjectURL(blob),link=document.createElement("a");
   link.href=url;link.download=`${definition.slug}-${tab}.csv`;
   document.body.appendChild(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(e){setNotice({kind:"danger",text:errorText(e)});}
  finally{setBusy(false);}
 };
 const action=async(kind,row)=>{
  if(!cfg.id||!row?.[cfg.id]){setNotice({kind:"danger",text:`Cannot ${kind}: missing ${cfg.id||"record ID"}`});return;}
  setBusy(true);
  try {
   assertSuccess(await api.post(`/${definition.slug}/inbox/${encodeURIComponent(row[cfg.id])}/${kind}`,{}));
   setNotice({kind:"success",text:`${human(kind)} request accepted.`});await load();
  }catch(e){setNotice({kind:"danger",text:errorText(e)});}
  finally{setBusy(false);}
 };
 const cols=cfg.columns || [...new Set(rows.flatMap(r=>Object.keys(r||{})))].slice(0,9);
 return <div className="connectivity-page"><PageHeader title={definition.title} subtitle="Connectivity configuration, monitoring and audit" />
 <Card className="connectivity-panel"><Card.Body>
  <Nav variant="tabs" activeKey={tab} onSelect={switchTab} className="connectivity-tabs">{tabs.map(t=><Nav.Item key={t.key}><Nav.Link eventKey={t.key}>{t.label || modes[t.key] || human(t.key)}</Nav.Link></Nav.Item>)}</Nav>
  {notice && <Alert variant={notice.kind} dismissible onClose={()=>setNotice(null)} className="mt-3">{notice.text}</Alert>}
  <div className="connectivity-toolbar"><Form onSubmit={e=>{e.preventDefault();setPage(1);setFilters({...draftFilters});}} className="connectivity-filter-form">{(cfg.filters||[]).map(f=><Form.Group key={f} className="connectivity-filter"><Form.Label>{human(f)}</Form.Label><Form.Control size="sm" value={draftFilters[f]||""} placeholder={human(f)} onChange={e=>setDraftFilters(p=>({...p,[f]:e.target.value}))}/></Form.Group>)}{cfg.filters?.length>0&&<Button type="submit" size="sm" variant="outline-primary">Search</Button>}</Form>
  <div className="connectivity-buttons"><Button size="sm" variant="outline-secondary" onClick={load} disabled={busy}>Refresh</Button>{cfg.canCreate && <Button size="sm" onClick={()=>open("create")} disabled={busy}>+ Add {cfg.singular || "Record"}</Button>}{cfg.canExecute && <Button size="sm" variant="outline-primary" onClick={()=>open("execute")} disabled={busy}>Submit Event</Button>}{cfg.canExport && <Button size="sm" variant="outline-success" onClick={exportRows} disabled={busy}>Export CSV</Button>}</div></div>
  <div className="connectivity-table-wrap"><Table striped hover responsive size="sm" className="connectivity-table"><thead><tr>{cols.map(c=><th key={c}>{human(c)}</th>)}{(cfg.canEdit || cfg.actions?.length || cfg.detail) && <th>Actions</th>}</tr></thead><tbody>{busy?<tr><td colSpan={cols.length+1} className="text-center py-4"><Spinner animation="border" size="sm"/> Loading…</td></tr>:rows.length===0?<tr><td colSpan={cols.length+1} className="text-center py-4 text-muted">No records found.</td></tr>:rows.map((r,i)=><tr key={r[cfg.id] || i}>{cols.map(c=><td key={c} title={asText(r[c])}>{asText(r[c])}</td>)}{(cfg.canEdit || cfg.actions?.length || cfg.detail)&&<td className="connectivity-actions">{cfg.canEdit && <Button size="sm" variant="outline-primary" onClick={()=>open("edit",r)}>Edit</Button>}{cfg.detail && <Button size="sm" variant="outline-secondary" onClick={()=>setDetail(r)}>View</Button>}{cfg.actions?.map(a=><Button key={a} size="sm" variant="outline-warning" disabled={busy || (a==="process" && !["RECEIVED","PENDING"].includes(String(r.processing_status||"").toUpperCase())) || (a==="retry" && !["FAILED","DEAD_LETTER"].includes(String(r.processing_status||"").toUpperCase()))} onClick={()=>action(a,r)}>{human(a)}</Button>)}</td>}</tr>)}</tbody></Table></div>
 {cfg.pagination!==false && <div className="connectivity-pagination"><span>Page {page} · {rows.length} displayed</span><div><Button size="sm" variant="outline-secondary" disabled={page===1||busy} onClick={()=>setPage(p=>p-1)}>Previous</Button> <Button size="sm" variant="outline-secondary" disabled={rows.length<20||busy} onClick={()=>setPage(p=>p+1)}>Next</Button></div></div>}
 </Card.Body></Card>
 <Modal show={!!modal} onHide={()=>setModal(null)} size="lg" centered scrollable><Modal.Header closeButton><Modal.Title>{modal?.kind === "execute"?"Submit Event":modal?.kind === "edit"?"Update / Version Record":"New Record"}</Modal.Title></Modal.Header><Modal.Body><Form id="connectivity-save-form" onSubmit={e=>{e.preventDefault();save();}}><div className="connectivity-form-grid">{(modal?.kind==="execute"?definition.executeFields:cfg.fields)?.map(f=><Form.Group key={f.key} className={f.type==="json"?"connectivity-wide":""}><Form.Label>{f.label||human(f.key)}{f.required&&" *"}</Form.Label>{f.type==="boolean"?<Form.Check type="switch" checked={Boolean(values[f.key])} onChange={e=>setValues(v=>({...v,[f.key]:e.target.checked}))}/>:(f.lookup && lookupRows[f.lookup.endpoint]?.length) ? <Form.Select required={f.required} value={values[f.key]??""} onChange={e=>setValues(v=>({...v,[f.key]:e.target.value}))}><option value="">Select {f.label||human(f.key)}…</option>{lookupRows[f.lookup.endpoint].filter(r=>!values.company_id||!r.company_id||String(r.company_id)===String(values.company_id)).map(r=><option key={r[f.lookup.id]} value={r[f.lookup.id]}>{r[f.lookup.label]||r[f.lookup.id]}</option>)}</Form.Select>:f.options?<Form.Select required={f.required} value={values[f.key]??""} onChange={e=>setValues(v=>({...v,[f.key]:e.target.value}))}><option value="">Select…</option>{f.options.map(o=><option key={o} value={o}>{o}</option>)}</Form.Select>:f.type==="json"?<Form.Control as="textarea" rows={4} value={values[f.key]??""} onChange={e=>setValues(v=>({...v,[f.key]:e.target.value}))} placeholder="{}"/>:<Form.Control required={f.required} type={f.type==="number"?"number":dateFields.includes(f.key)?"datetime-local":"text"} step={f.type==="number"?"any":undefined} value={values[f.key]??""} onChange={e=>setValues(v=>({...v,[f.key]:e.target.value}))} placeholder={f.placeholder||f.label||human(f.key)}/>}</Form.Group>)}</div></Form></Modal.Body><Modal.Footer><Button variant="outline-secondary" onClick={()=>setModal(null)}>Cancel</Button><Button type="submit" form="connectivity-save-form" disabled={busy}>{busy?"Saving…":"Save"}</Button></Modal.Footer></Modal>
 <Modal show={!!detail} onHide={()=>setDetail(null)} size="lg"><Modal.Header closeButton><Modal.Title>Record details</Modal.Title></Modal.Header><Modal.Body><pre className="connectivity-json">{JSON.stringify(detail,null,2)}</pre></Modal.Body></Modal>
 </div>;
}
