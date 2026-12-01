import api from '../../../../shared/api/client.js';
const ROOT = '/interlock-engine';
export const unwrap = (r) => r?.data?.data ?? r?.data ?? r;
export const records = (r) => { const x = unwrap(r); return Array.isArray(x) ? x : (x?.rows ?? x?.items ?? x?.results ?? x?.records ?? x?.data ?? []); };
export const errorMessage = e => e?.response?.data?.message || e?.message || 'Request failed';
export const interlock_engineApi = {

config: (params={include_inactive:true}) => api.get(`${ROOT}/config`,{params}),
runtime: (params={limit:100}) => api.get(`${ROOT}/runtime`,{params}),
overview: (params={limit:200}) => api.get(`${ROOT}/overview`,{params}),
latest: params => api.get(`${ROOT}/latest`,{params}),
blockers: params => api.get(`${ROOT}/blockers`,{params}),
createPolicy: body => api.post(`${ROOT}/config`,body),
updatePolicy: (id,body) => api.patch(`${ROOT}/config/${encodeURIComponent(id)}`,body),
};
