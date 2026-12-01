import api from '../../../../shared/api/client.js';
export const dataOf = response => response?.data?.data ?? response?.data ?? response;
export const listOf = response => { const x=dataOf(response); return Array.isArray(x)?x:Array.isArray(x?.rows)?x.rows:Array.isArray(x?.items)?x.items:Array.isArray(x?.data)?x.data:[]; };
export const messageOf = error => error?.response?.data?.message || error?.response?.data?.error || error?.message || 'Request failed';
const root='/rules-alerts/rule-engine';
export const ruleApi={
 rules:(params={limit:100,offset:0})=>api.get(`${root}/rules`,{params}),
 get:id=>api.get(`${root}/rules/${encodeURIComponent(id)}`),
 create:body=>api.post(`${root}/rules`,body),
 setStatus:(id,is_active)=>api.patch(`${root}/rules/${encodeURIComponent(id)}/status`,{is_active}),
 addAction:(id,body)=>api.post(`${root}/rules/${encodeURIComponent(id)}/actions`,body),
 updateAction:(id,actionId,body)=>api.put(`${root}/rules/${encodeURIComponent(id)}/actions/${encodeURIComponent(actionId)}`,body),
 removeAction:(id,actionId)=>api.delete(`${root}/rules/${encodeURIComponent(id)}/actions/${encodeURIComponent(actionId)}`),
 execute:body=>api.post(`${root}/execute`,body),
 history:(params={limit:100,offset:0})=>api.get(`${root}/runtime`,{params})
};
