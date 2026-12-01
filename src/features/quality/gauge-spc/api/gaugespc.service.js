import api from '../../../../shared/api/client.js';

// Reuse the same Axios client, authentication and backend base URL as Setup Approval.
// The shared client already prefixes /api as configured by the application.
const BASE = '/gauge-spc';

function unwrap(response, endpoint) {
  const body = response?.data;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new Error(`Gauge/SPC ${endpoint}: backend did not return a JSON object`);
  }
  if (body.success === false) {
    throw new Error(body.message || `Gauge/SPC ${endpoint} failed`);
  }
  if (!Object.prototype.hasOwnProperty.call(body, 'data') || body.data == null) {
    throw new Error(`Gauge/SPC ${endpoint}: missing response data`);
  }
  return body.data;
}
function catalog(data, required, endpoint) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || required.some(k => !Array.isArray(data[k]))) {
    throw new Error(`Gauge/SPC ${endpoint}: invalid catalog shape (${required.join(', ')})`);
  }
  return data;
}
async function get(path, params) {
  return unwrap(await api.get(`${BASE}${path}`, { params, headers: { 'Cache-Control': 'no-cache' } }), path);
}
async function post(path, body) {
  return unwrap(await api.post(`${BASE}${path}`, body), path);
}

// Permission probes deliberately use the backend's existing authorization middleware.
// Only HTTP 403 means permission denied. Network, auth and server errors must be visible.
async function probePermission(action) {
  try {
    const value = await get(`/permissions/${action}`);
    return value?.allowed === true;
  } catch (error) {
    if (error?.response?.status === 403) return false;
    throw error;
  }
}

export const gaugeSpcApi = {
  canConfigure: () => probePermission('configure'),
  canExecute: () => probePermission('execute'),
  master: async () => catalog(await get('/master'), ['machines','calibrationGauges','parts','processes','shifts'], '/master'),
  config: async () => catalog(await get('/config'), ['parameters','rules','formulas'], '/config'),
  addParameter: body => post('/config', body),
  addFormula: body => post('/formulas', body),
  addRule: body => post('/rules', body),
  execute: body => post('/execute', body),
  runtime: async (parameterId = '') => catalog(
    await get('/runtime', { limit: 150, ...(parameterId ? { parameter_id: parameterId } : {}) }),
    ['measurements','spc','alerts'], '/runtime'
  ),
  report: (parameterId = '') => get('/report', { limit: 500, ...(parameterId ? { parameter_id: parameterId } : {}) }),
  async exportCsv(parameterId = '') {
    const response = await api.post(`${BASE}/export`, { parameter_id: parameterId || null }, { responseType: 'blob' });
    const contentType = response.headers?.['content-type'] || '';
    if (contentType.includes('application/json')) {
      const message = await response.data.text().catch(() => 'Export failed');
      throw new Error(message);
    }
    const url = URL.createObjectURL(response.data);
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = 'gauge-spc-measurements.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      URL.revokeObjectURL(url);
    }
  }
};
