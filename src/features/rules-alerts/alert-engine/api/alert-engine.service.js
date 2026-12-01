import api from '../../../../shared/api/client.js';
export const dataOf = response => response?.data?.data ?? response?.data ?? response;
export const listOf = response => { const x=dataOf(response); return Array.isArray(x)?x:Array.isArray(x?.rows)?x.rows:Array.isArray(x?.items)?x.items:Array.isArray(x?.data)?x.data:[]; };
export const messageOf = error => error?.response?.data?.message || error?.response?.data?.error || error?.message || 'Request failed';
const root='/rules-alerts/alert-engine';
export const alertApi={
 rules:(params={limit:100,offset:0})=>api.get(`${root}/rules`,{params}),
 ruleOptions:()=>api.get(`/rules-alerts/rule-engine/rules`,{params:{limit:100}}),
 createRule:body=>api.post(`${root}/rules`,body),
 updateRule:(id,body)=>api.put(`${root}/rules/${encodeURIComponent(id)}`,body),
 escalations:id=>api.get(`${root}/rules/${encodeURIComponent(id)}/escalations`),
 addEscalation:(id,body)=>api.post(`${root}/rules/${encodeURIComponent(id)}/escalations`,body),
 events:(params={limit:100,offset:0})=>api.get(`${root}/events`,{params}),
 event:id=>api.get(`${root}/events/${encodeURIComponent(id)}`),
 createEvent:body=>api.post(`${root}/events`,body),
 transition:(id,status,remarks)=>api.patch(`${root}/events/${encodeURIComponent(id)}/status`,{status,remarks})
};
