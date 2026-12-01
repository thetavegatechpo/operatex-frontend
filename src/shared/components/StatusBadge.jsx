import React from 'react';
import {StatusPill,Pill} from '../ui/Kit.jsx';
export default function StatusBadge({status}) {
 const s=String(status||'').toUpperCase();
 if(['ACTIVE','INACTIVE','SUSPENDED','MAINTENANCE','RUNNING','COMPLETED','RETIRED'].includes(s)) return <StatusPill status={s}/>;
 return <Pill tone={['FAILED','NOK','REJECTED'].includes(s)?'bad':['PENDING','DRAFT','WARNING'].includes(s)?'warn':'mute'}>{s||'—'}</Pill>;
}
