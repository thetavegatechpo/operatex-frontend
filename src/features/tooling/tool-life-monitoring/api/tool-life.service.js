
import api from '../../../../shared/api/client.js';

import companyService from '../../../enterprise-setup/company-master/api/company.service.js';
import machineService from '../../../master-data/machine-master/api/machine.service.js';
import partService from '../../../master-data/part-master/api/part.service.js';
import toolService from '../../../master-data/tool-master/api/tool.service.js';

/* ============================================
   API ROUTES
   Shared Axios client handles baseURL,
   authentication and interceptors.
============================================ */
const LIFE = '/tool-life-monitoring';
const REPLACEMENT = '/tool-replacement';

/* ============================================
   ERROR HANDLING
============================================ */

export const toolLifeError = (error) => {
  const status = error?.response?.status;
  const server = error?.response?.data;

  const firstError = Array.isArray(server?.errors)
    ? server.errors[0]
    : null;

  const serverMessage =
    (typeof firstError === 'string'
      ? firstError
      : firstError?.message) ||
    server?.message;

  const requestUrl =
    error?.config?.url || 'Unknown API';

  if (status === 400) {
    return serverMessage || 'Invalid data submitted.';
  }

  if (status === 401) {
    return 'Your session has expired. Please sign in again.';
  }

  if (status === 403) {
    return 'You do not have permission to perform this action.';
  }

  if (status === 404) {
    return `API not found (404): ${requestUrl}. Check backend route registration.`;
  }

  if (status === 409) {
    return serverMessage || 'Conflicting record or duplicate operation.';
  }

  if (status === 422) {
    return serverMessage || 'Validation failed. Check the entered values.';
  }

  if (status >= 500) {
    return serverMessage || 'Backend server error. Please contact administrator.';
  }

  if (!error?.response) {
    return 'Cannot connect to the backend server. Check the API connection.';
  }

  return serverMessage || error?.message || 'Tool Life request failed.';
};

/* ============================================
   MASTER DATA
============================================ */

export const toolLifeMasters = {
  companies: () => companyService.getMaster(),

  machines: () => machineService.getMaster(),

  parts: () => partService.getMaster(),

  tools: () => toolService.getMaster(),
};

/* ============================================
   TOOL LIFE CONFIGURATION
============================================ */

export const toolLifeApi = {
  configs: (params = {}) =>
    api.get(`${LIFE}/config`, { params }),

  config: (id, params = {}) =>
    api.get(
      `${LIFE}/config/${encodeURIComponent(id)}`,
      { params }
    ),

  createConfig: (payload) =>
    api.post(`${LIFE}/config`, payload),

  updateConfig: (id, payload) =>
    api.put(
      `${LIFE}/config/${encodeURIComponent(id)}`,
      payload
    ),

  /* ============================================
     TOOL INSTALLATION
  ============================================ */

  install: (payload) =>
    api.post(`${LIFE}/runtime/install`, payload),

  /* ============================================
     CYCLE / TOOL USAGE
  ============================================ */

  usage: (payload) =>
    api.post(`${LIFE}/runtime/usage`, payload),

  /* ============================================
     CNC COUNTER REBASELINE
     Only use with backend-verified authorization.
  ============================================ */

  rebaseline: (payload) =>
    api.post(`${LIFE}/runtime/rebaseline`, payload),

  /* ============================================
     LIVE MONITORING
  ============================================ */

  current: (params = {}) =>
    api.get(`${LIFE}/runtime/current`, { params }),

  alerts: (params = {}) =>
    api.get(`${LIFE}/runtime/alerts`, { params }),

  /* ============================================
     HISTORY AND USAGE EVENTS
  ============================================ */

  history: (params = {}) =>
    api.get(`${LIFE}/runtime/history`, { params }),

  events: (params = {}) =>
    api.get(`${LIFE}/runtime/events`, { params }),

  /* ============================================
     TOOL REPLACEMENT INTEGRATION
  ============================================ */

  reasons: (params = {}) =>
    api.get(`${REPLACEMENT}/reasons`, { params }),

  approvers: (params = {}) =>
    api.get(`${REPLACEMENT}/eligible-approvers`, {
      params,
    }),

  requestReplacement: (payload) =>
    api.post(`${REPLACEMENT}/requests`, payload),
};

export default toolLifeApi;
