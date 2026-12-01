import api from '../../../../shared/api/client.js';
export const dataOf = response => response?.data?.data ?? response?.data ?? response;
export const listOf = response => { const x=dataOf(response); return Array.isArray(x)?x:Array.isArray(x?.rows)?x.rows:Array.isArray(x?.items)?x.items:Array.isArray(x?.data)?x.data:[]; };
export const messageOf = error => error?.response?.data?.message || error?.response?.data?.error || error?.message || 'Request failed';
const root='/rules-alerts/notification-engine';
export const notificationApi={
 channels:()=>api.get(`${root}/channels`),
 createChannel:body=>api.post(`${root}/channels`,body),
 updateChannel:(id,body)=>api.put(`${root}/channels/${encodeURIComponent(id)}`,body),
 preference:body=>api.put(`${root}/preferences`,body),
 events:(params={limit:100,offset:0})=>api.get(`${root}/events`,{params}),
 event:id=>api.get(`${root}/events/${encodeURIComponent(id)}`),
 queue:body=>api.post(`${root}/events`,body),
 cancel:id=>api.patch(`${root}/events/${encodeURIComponent(id)}/cancel`,{})
};
