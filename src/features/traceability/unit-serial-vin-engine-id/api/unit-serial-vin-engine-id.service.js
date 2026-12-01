import api from "../../../../shared/api/client.js";

// Existing app.js mounts this route under /api/traceability/...
// api client already supplies the /api base URL and bearer token.
const ROOT = "/traceability/unit-serial-vin-engine-id";
const unwrap = (response) => response.data?.data ?? response.data;

export const identityApi = {
  lines: async () => unwrap(await api.get("/line-master/master")),
  partRevisions: async () => unwrap(await api.get("/part-master/config/revision")),
  routes: async () => unwrap(await api.get("/route-station-master/route-master")),
  productionPlans: async () => unwrap(await api.get("/production-plan/master")),
  planEntries: async (planId) => unwrap(await api.get("/production-plan/config", { params: { plan_id: planId } })),
  identifierRules: async () => unwrap(await api.get(`${ROOT}/identifier-rules`)),
  saveIdentifierRule: async (payload) => unwrap(await api.post(`${ROOT}/identifier-rules`,payload)),
  identifiers: async (unitId) => unwrap(await api.get(`${ROOT}/identifiers/${encodeURIComponent(unitId)}`)),
  classifyPrimary: async (unitId,identifier_type) => unwrap(await api.post(`${ROOT}/identifiers/${encodeURIComponent(unitId)}/classify-primary`,{identifier_type})),
  addIdentifier: async (unitId,payload) => unwrap(await api.post(`${ROOT}/identifiers/${encodeURIComponent(unitId)}`,payload)),
  resolveIdentifier: async (type,value) => unwrap(await api.get(`${ROOT}/identifiers/resolve`,{params:{identifier_type:type,identifier_value:value}})),
  config: async (signal) => unwrap(await api.get(`${ROOT}/config`, { signal })),
  saveConfig: async (payload) => unwrap(await api.post(`${ROOT}/config`, payload)),
  units: async (params, signal) => unwrap(await api.get(`${ROOT}/master`, { params, signal })),
  register: async (payload) => unwrap(await api.post(`${ROOT}/master`, payload)),
  updateUnit: async (unitId, payload) => unwrap(await api.put(`${ROOT}/master/${encodeURIComponent(unitId)}`, payload)),
  events: async (params, signal) => unwrap(await api.get(`${ROOT}/runtime`, { params, signal })),
  execute: async (payload) => unwrap(await api.post(`${ROOT}/execute`, payload)),
  report: async (params, signal) => unwrap(await api.get(`${ROOT}/report`, { params, signal })),
  exportCsv: async (filters) => {
    const response = await api.post(`${ROOT}/export`, filters, { responseType: "blob", timeout: 60000 });
    const type = response.headers?.["content-type"] || "";
    if (type.includes("json")) throw new Error("The server did not return a CSV export.");
    return response.data;
  }
};

export const apiError = (error) => {
  const payload = error?.response?.data;
  if (payload instanceof Blob) return `Request failed (${error.response?.status || "unknown"}).`;
  const detail = payload?.errors?.[0];
  const message = detail?.message || payload?.message || error?.message || "Request failed";
  if (error?.response?.status === 403) return `${message} — Permission denied. Ask your administrator to assign the required Traceability permission.`;
  if (error?.response?.status === 401) return "Session expired or not authenticated. Sign in again.";
  return message;
};
