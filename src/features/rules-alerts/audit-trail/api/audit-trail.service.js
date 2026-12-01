import api from '../../../../shared/api/client.js';
const ROOT = '/rules-alerts/audit-trail';
export const unwrap = (r) => r?.data?.data ?? r?.data ?? r;
export const records = (r) => { const x = unwrap(r); return Array.isArray(x) ? x : (x?.rows ?? x?.items ?? x?.results ?? x?.records ?? x?.data ?? []); };
export const errorMessage = e => e?.response?.data?.message || e?.message || 'Request failed';
export const audit_trailApi = {

runtime: (params={limit:50,offset:0}) => api.get(`${ROOT}/runtime`,{params}),
config: () => api.get(`${ROOT}/config`),
sensitive: () => api.get(`${ROOT}/sensitive`),
};
