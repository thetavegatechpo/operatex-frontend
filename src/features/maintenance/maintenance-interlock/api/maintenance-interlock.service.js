import api from '../../../../shared/api/client.js';
const base='/maintenance/maintenance-interlock';
const unwrap=promise=>promise.then(response=>{const body=response.data;if(body?.success===false)throw new Error(body.message||'Request failed');return body?.data??body;});
export const interlockApi={
  access:()=>unwrap(api.get(`${base}/access`)),
  dashboard:()=>unwrap(api.get(`${base}/dashboard`)),
  events:(params={})=>unwrap(api.get(`${base}/events`,{params})),
  commands:(params={})=>unwrap(api.get(`${base}/commands`,{params})),
  mappings:()=>unwrap(api.get(`${base}/command-mappings`)),
  createPolicy:data=>unwrap(api.post(`${base}/policies`,data)),
  updatePolicy:(id,data)=>unwrap(api.patch(`${base}/policies/${id}`,data))
};
