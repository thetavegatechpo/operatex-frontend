import React,{useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {RefreshCw,Search,Inbox,Send,AlertCircle} from 'lucide-react';
import {Head,Panel,Notice,QueryError,Loading,Locked,Status,Button,useRA,useRows,arr,stamp} from '../../_shared/RulesAlertsUI';
import NotificationEngineAdvanced from './NotificationEngineAdvanced';
import '../../_shared/EngineSimple.css';
export default function NotificationEngine(){
 const ctx=useRA('NOTIFICATION_ENGINE'),{api,has}=ctx,qc=useQueryClient();const [search,setSearch]=useState(''),[advanced,setAdvanced]=useState(false),[view,setView]=useState('all');
 const q=useRows(['notification','runtime',0],()=>api.notification.runtime({limit:200,offset:0}),has('READ')&&!advanced);
 const data=arr(q.data),queued=data.filter(x=>['QUEUED','PENDING','RETRY'].includes(x.delivery_status)),failed=data.filter(x=>x.delivery_status==='FAILED');
 const filtered=(view==='all'?data:view==='queued'?queued:failed).filter(x=>[x.subject,x.message,x.recipient_address].some(y=>String(y||'').toLowerCase().includes(search.toLowerCase())));
 if(advanced)return <div className="simple-engine"><div className="engine-return"><Button variant="outline-secondary" onClick={()=>setAdvanced(false)}>← Back to notifications</Button></div><NotificationEngineAdvanced/></div>;
 return <div className="ra-page simple-engine"><Head title="Notifications" subtitle="See messages queued for users and their actual delivery status" actions={<Button variant="outline-secondary" onClick={()=>qc.invalidateQueries({queryKey:['rules-alerts','notification']})}><RefreshCw size={15}/> Refresh</Button>}/><Locked ctx={ctx}/>{has('READ')&&<>
 <div className="engine-overview"><div><strong>{data.length}</strong><span>Loaded messages</span></div><div><strong>{queued.length}</strong><span>Waiting / retry</span></div><div><strong>{failed.length}</strong><span>Failed</span></div></div>
 <div className="engine-switch"><button className={view==='all'?'current':''} onClick={()=>setView('all')}>All messages</button><button className={view==='queued'?'current':''} onClick={()=>setView('queued')}>Pending</button><button className={view==='failed'?'current':''} onClick={()=>setView('failed')}>Failed</button></div>
 <Panel title="Notification history" extra={<label className="engine-search"><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search recipient or message"/></label>}><QueryError query={q}/><Loading query={q}/><div className="engine-list">{filtered.map(x=><div className="engine-line" key={x.notification_id}><div className="engine-line-main"><div className="engine-line-heading"><b>{x.subject||x.message||'Notification'}</b><Status value={x.delivery_status}/></div><small>{x.recipient_address||x.recipient_user_id||'Unspecified recipient'} · {stamp(x.created_at)} · Attempts: {x.attempt_count??0}</small>{x.last_error&&<small className="engine-error">{x.last_error}</small>}</div></div>)}{!q.isLoading&&!filtered.length&&<div className="engine-empty">No notifications in this view</div>}</div></Panel>
 <div className="engine-foot"><span>Current backend supports IN_APP queue records. A queued message is not proof of delivery; Email, SMS and WhatsApp are not implemented.</span>{has('WRITE')&&<Button variant="link" onClick={()=>setAdvanced(true)}>Settings</Button>}</div></>}
 </div>;
}
