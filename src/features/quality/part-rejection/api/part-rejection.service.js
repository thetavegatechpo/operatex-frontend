import api from '../../../../shared/api/client.js';

// Use the same authenticated Axios client and /api baseURL as Gauge/SPC and Setup Approval.
// Backend mounts the Part Rejection router at /api/quality/part-rejection.
const BASE = '/quality/part-rejection';

function unwrap(response, endpoint) {
  const body = response?.data;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new Error(`Part Rejection ${endpoint}: expected a JSON API response`);
  }
  if (body.success === false) {
    throw new Error(body.message || `Part Rejection ${endpoint} failed`);
  }
  if (!Object.prototype.hasOwnProperty.call(body, 'data')) {
    throw new Error(`Part Rejection ${endpoint}: missing response data`);
  }
  return body.data;
}

const get = async (path, params) =>
  unwrap(await api.get(`${BASE}${path}`, { params }), path);
const post = async (path, body) =>
  unwrap(await api.post(`${BASE}${path}`, body), path);
const put = async (path, body) =>
  unwrap(await api.put(`${BASE}${path}`, body), path);
const patch = async (path, body) =>
  unwrap(await api.patch(`${BASE}${path}`, body), path);

export const partRejectionApi = {
  reasons: () => get('/reasons'),
  rules: () => get('/rules'),
  options: (kind, params = {}) => get(`/options/${encodeURIComponent(kind)}`, params),
  addReason: (body) => post('/reasons', body),
  editReason: (id, body) => put(`/reasons/${encodeURIComponent(id)}`, body),
  addRule: (body) => post('/rules', body),
  deactivateRule: (id) => patch(`/rules/${encodeURIComponent(id)}/deactivate`, {}),
  setPostProductionRule: (id, enabled) => patch(`/rules/${encodeURIComponent(id)}/post-production`, {allow_post_production:enabled}),
  execute: (body) => post('/execute', body),
  resolveBarcode: (params) => get('/resolve-barcode', params),
  history: () => get('/history', { limit: 100 }),
  losses: () => get('/losses', { limit: 100 }),
  dashboard: (from, to) => get('/dashboard', { from, to }),
};
