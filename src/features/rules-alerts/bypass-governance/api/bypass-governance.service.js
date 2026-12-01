import api from '../../../../shared/api/client.js';
const ROOT = '/bypass-governance';
export const unwrap = (r) => r?.data?.data ?? r?.data ?? r;
export const records = (r) => { const x = unwrap(r); return Array.isArray(x) ? x : (x?.rows ?? x?.items ?? x?.results ?? x?.records ?? x?.data ?? []); };
export const errorMessage = e => e?.response?.data?.message || e?.message || 'Request failed';
export const bypass_governanceApi = {

config: (params={include_inactive:true}) => api.get(`${ROOT}/config`,{params}),
runtime: (params={limit:100}) => api.get(`${ROOT}/runtime`,{params}),
overview: params => api.get(`${ROOT}/overview`,{params}),
eligible: () => api.get(`${ROOT}/eligible`),
createPolicy: body => api.post(`${ROOT}/config`,body),
updatePolicy: (id,body) => api.patch(`${ROOT}/config/${encodeURIComponent(id)}`,body),
request: body => api.post(`${ROOT}/request`,body),
active: params => api.get(`${ROOT}/active`,{params}),
revoke: id => api.post(`${ROOT}/request/${encodeURIComponent(id)}/revoke`,{}),
};
