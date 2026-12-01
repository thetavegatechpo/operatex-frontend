import api from '../../../../shared/api/client.js';
const root='/maintenance/condition-monitoring';
const data=p=>p.then(r=>r?.data?.data??r?.data);
export const getStatus=()=>data(api.get(`${root}/status`));
export const getDashboard=(machineId)=>data(api.get(`${root}/dashboard`,{params:machineId?{machine_id:machineId}:{}}));
export const getTelemetry=(machineId,limit=300)=>data(api.get(`${root}/telemetry`,{params:{...(machineId?{machine_id:machineId}:{}),limit}}));
export const getRules=()=>data(api.get(`${root}/rules`));
export const createRule=body=>data(api.post(`${root}/rules`,body));
export const updateRule=(id,body)=>data(api.put(`${root}/rules/${id}`,body));
export const getHistory=id=>data(api.get(`${root}/rules/${id}/history`,{params:{limit:150}}));
export const acknowledgeAlert=id=>data(api.post(`${root}/alerts/${id}/acknowledge`));
export const manualReading=body=>data(api.post(`${root}/readings/manual`,body));
export const syncConnectivity=(machine_id)=>data(api.post(`${root}/sync-connectivity`,machine_id?{machine_id}:{limit:250}));

export const getWorklist=(machineId)=>data(api.get(`${root}/worklist`,{params:machineId?{machine_id:machineId}:{}}));

export const getAutomationStatus=()=>data(api.get(`${root}/automation/status`));
export const runAutomation=()=>data(api.post(`${root}/automation/run`,{}));
