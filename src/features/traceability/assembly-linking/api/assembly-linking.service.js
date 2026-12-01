import api from '../../../../shared/api/client.js';

const ROOT = '/traceability/assembly-linking';
const unwrap = (r) => r?.data?.data ?? r?.data ?? {};
export const asRecords = (r) => Array.isArray(r) ? r : Array.isArray(r?.records) ? r.records : [];
export const assemblyError = (e) => {
  const detail = e?.response?.data?.errors?.[0]?.message || e?.response?.data?.message || e?.message || 'Request failed';
  if (e?.response?.status === 401) return 'Session expired. Please sign in again.';
  if (e?.response?.status === 403) return `You do not have permission for this action. Contact your administrator. (${detail})`;
  return detail;
};
export const assemblyApi = {
  status: async () => unwrap(await api.get(`${ROOT}/status`)),
  // Existing Route/Station Master endpoint (same source as Process Result).
  steps: async () => asRecords(unwrap(await api.get('/route-station-master/config/step'))),
  runtime: async (params) => unwrap(await api.get(`${ROOT}/runtime`, { params })),
  validatedScans: async (params) => unwrap(await api.get('/traceability/barcode-validation/runtime', { params })),
  verify: async (body) => unwrap(await api.post(`${ROOT}/verify`, body, { timeout: 25000 })),
  fit: async (body) => unwrap(await api.post(`${ROOT}/fit`, body, { timeout: 30000 })),
  unlink: async (body) => unwrap(await api.post(`${ROOT}/unlink`, body, { timeout: 30000 })),
  replace: async (body) => unwrap(await api.post(`${ROOT}/replace`, body, { timeout: 30000 })),
  history: async (params) => unwrap(await api.get(`${ROOT}/history`, { params })),
  report: async (params) => unwrap(await api.get(`${ROOT}/report`, { params })),
  exportCsv: async (filters) => {
    const r = await api.post(`${ROOT}/export`, filters, { responseType: 'blob', timeout: 60000 });
    if (String(r.headers?.['content-type'] || '').includes('application/json')) {
      const data = JSON.parse(await r.data.text());
      throw new Error(data?.errors?.[0]?.message || data?.message || 'CSV export failed');
    }
    return r.data;
  },
};
