import api from '../../../../shared/api/client.js';

const BASE = '/traceability/process-result';
const read = (response) => response?.data?.data ?? response?.data ?? {};
export const recordsOf = (data) => Array.isArray(data) ? data : Array.isArray(data?.records) ? data.records : [];
export const processResultApi = {
  status: async () => read(await api.get(`${BASE}/status`)),
  // Uses the existing Route/Station Master step lookup used by Barcode Validation.
  steps: async () => recordsOf(read(await api.get('/route-station-master/config/step'))),
  config: async (stepId) => read(await api.get(`${BASE}/config`, { params: { route_step_id: stepId } })),
  createConfig: async (data) => read(await api.post(`${BASE}/config`, data)),
  updateConfig: async (id, data) => read(await api.patch(`${BASE}/config/${id}`, data)),
  runtime: async (params) => read(await api.get(`${BASE}/runtime`, { params })),
  execute: async (data, isRework = false) => read(await api.post(`${BASE}/execute${isRework ? '/rework' : ''}`, data, { timeout: 25000 })),
  history: async (params) => read(await api.get(`${BASE}/history`, { params })),
  report: async (params) => read(await api.get(`${BASE}/report`, { params })),
  exportCsv: async (filters) => {
    const response = await api.post(`${BASE}/export`, filters, { responseType: 'blob', timeout: 60000 });
    const type = String(response.headers?.['content-type'] || '');
    if (type.includes('application/json')) {
      const body = JSON.parse(await response.data.text());
      throw new Error(body.errors?.[0]?.message || body.message || 'Export failed');
    }
    return response.data;
  },
};
export const processResultError = (error) => {
  const message = error?.response?.data?.errors?.[0]?.message || error?.response?.data?.message || error?.message || 'Request failed';
  if (error?.response?.status === 401) return 'Your session has expired. Sign in again.';
  if (error?.response?.status === 403) return `Permission denied. Ask your administrator for Process Result access. ${message}`;
  return message;
};
