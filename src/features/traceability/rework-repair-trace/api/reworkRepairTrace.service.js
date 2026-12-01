import api from '../../../../shared/api/client.js';
const ROOT = "/traceability/rework-repair-trace";
const unwrap = (response) => response?.data?.data ?? response?.data ?? {};
export const repairError = (error) => {
  const payload = error?.response?.data || {};
  if (error?.response?.status === 401) return 'Session expired. Sign in again.';
  if (error?.response?.status === 403) return 'Your account is not authorized for this action.';
  return [payload.error, payload.message].filter(Boolean).join(' — ') || error?.message || 'Request failed';
};
export const repairApi = {
  choices: async (params) => unwrap(await api.get(`${ROOT}/choices`, { params })),
  status: async () => unwrap(await api.get(`${ROOT}/status`)),
  list: async (params) => unwrap(await api.get(`${ROOT}/cases`, { params })),
  detail: async (caseId) => unwrap(await api.get(`${ROOT}/cases/${encodeURIComponent(caseId)}`)),
  open: async (data) => unwrap(await api.post(`${ROOT}/cases`, data)),
  approve: async (data) => unwrap(await api.post(`${ROOT}/approve`, data)),
  reject: async (data) => unwrap(await api.post(`${ROOT}/reject`, data)),
  start: async (data) => unwrap(await api.post(`${ROOT}/start`, data)),
  action: async (data) => unwrap(await api.post(`${ROOT}/action`, data)),
  requestRetest: async (data) => unwrap(await api.post(`${ROOT}/request-retest`, data)),
  close: async (data) => unwrap(await api.post(`${ROOT}/close`, data)),
};
