import api from "../../../../shared/api/client.js";

const BASE = "/shift-calendar";

const shiftService = {
    // ---------- Shift master ----------
    getLineAssignments: () => api.get(`${BASE}/master/line-assignments`),
    saveLineAssignments: (id, line_ids) => api.put(`${BASE}/master/${id}/lines`, { line_ids }),
    getMaster: () => api.get(`${BASE}/master`),
    getMasterById: (id) => api.get(`${BASE}/master/${id}`),
    createMaster: (data) => api.post(`${BASE}/master`, data),
    updateMaster: (id, data) => api.put(`${BASE}/master/${id}`, data),
    deleteMaster: (id) => api.delete(`${BASE}/master/${id}`),

    // ---------- Configuration (breaks / calendar / holidays) ----------
    getConfig: () => api.get(`${BASE}/config`),
    getConfigById: (id) => api.get(`${BASE}/config/${id}`),
    getBreaks: (shiftId) => api.get(`${BASE}/config/${shiftId}/breaks`),
    getCalendars: (shiftId) => api.get(`${BASE}/config/${shiftId}/calendars`),
    getHolidays: (shiftId) => api.get(`${BASE}/config/${shiftId}/holidays`),
    saveConfig: (data) => api.post(`${BASE}/config`, data),
    // data must include config_type (BREAK | CALENDAR | HOLIDAY)
    updateConfig: (id, data) => api.put(`${BASE}/config/${id}`, data),
    deleteConfig: (id, configType) =>
        api.delete(`${BASE}/config/${id}`, { params: { config_type: configType } }),

    // ---------- Runtime / execute ----------
    getRuntime: (params) => api.get(`${BASE}/runtime`, { params }),
    execute: (data) => api.post(`${BASE}/execute`, data),

    // ---------- Report / export ----------
    getReport: (params) => api.get(`${BASE}/report`, { params }),
    exportData: (data) => api.post(`${BASE}/export`, data, { responseType: "blob" }),
};

export default shiftService;
