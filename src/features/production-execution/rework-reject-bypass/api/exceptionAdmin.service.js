import api from '../../../../shared/api/client.js';
const BASE = '/rework-reject-bypass';
const unwrap = response => response?.data?.data ?? response?.data;
export const exceptionAdminApi = {
  masters: async company_id => unwrap(await api.get(`${BASE}/master`, {params:{company_id}})),
  events: async company_id => unwrap(await api.get(`${BASE}/runtime`, {params:{company_id}})),
  create: async (type, payload) => unwrap(await api.post(`${BASE}/master/${type}`,payload)),
  update: async (type, id, payload) => unwrap(await api.put(`${BASE}/master/${type}/${id}`,payload)),
  deactivate: async (type, id) => unwrap(await api.delete(`${BASE}/master/${type}/${id}`)),
  catalog: async () => unwrap(await api.get('/line-indexing-unit-movement/visualization/bootstrap')),
};
