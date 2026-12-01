import api from '../../../../shared/api/client.js';
const base='/maintenance/spare-parts';
const unwrap=p=>p.then(r=>{if(r?.data?.success===false)throw Error(r.data.message||'Request failed');return r.data?.data??r.data;});
export const spareApi={
 access:()=>unwrap(api.get(`${base}/access`)),dashboard:()=>unwrap(api.get(`${base}/dashboard`)),
 spares:(search='')=>unwrap(api.get(`${base}/spares`,{params:{search}})),
 usage:()=>unwrap(api.get(`${base}/usage`)),workOrders:()=>unwrap(api.get(`${base}/work-orders`)),
 create:x=>unwrap(api.post(`${base}/spares`,x)),update:(id,x)=>unwrap(api.put(`${base}/spares/${id}`,x)),
 stock:(id,x)=>unwrap(api.post(`${base}/spares/${id}/stock-config`,x)),
 consume:x=>unwrap(api.post(`${base}/consumptions`,x))
};
