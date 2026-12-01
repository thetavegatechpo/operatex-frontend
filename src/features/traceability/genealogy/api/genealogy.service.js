import api from '../../../../shared/api/client.js';

const ROOT = '/traceability/genealogy';
const unwrap = (response) => response?.data?.data ?? response?.data ?? {};
export const genealogyError = (e) => {
  const message = e?.response?.data?.errors?.[0]?.message || e?.response?.data?.message || e?.message || 'Unable to load genealogy';
  if (e?.response?.status === 401) return 'Your session has expired. Sign in again.';
  if (e?.response?.status === 403) return 'You do not have permission to view this information.';
  return message;
};
export const genealogyApi = {
  status: async () => unwrap(await api.get(`${ROOT}/status`)),
  overview: async (params) => unwrap(await api.get(`${ROOT}/overview`, { params, timeout: 40000 })),
  graph: async (params) => unwrap(await api.get(`${ROOT}/graph`, { params })),
  timeline: async (params) => unwrap(await api.get(`${ROOT}/timeline`, { params })),
  forward: async (params) => unwrap(await api.get(`${ROOT}/forward`, { params })),
  exportTimeline: async (query) => {
    const response = await api.post(`${ROOT}/export`, query, { responseType: 'blob', timeout: 60000 });
    const blob = response.data;
    const type = (response.headers?.['content-type'] || blob?.type || '').toLowerCase();
    if (type.includes('application/json')) {
      const msg = JSON.parse(await blob.text());
      throw new Error(msg?.errors?.[0]?.message || msg?.message || 'Export failed');
    }
    return blob;
  },
};
