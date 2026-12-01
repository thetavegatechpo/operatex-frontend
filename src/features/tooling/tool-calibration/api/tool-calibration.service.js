import api from '../../../../shared/api/client.js';
const ROOT='/tool-calibration';
export const toolCalibrationApi={
 status:()=>api.get(`${ROOT}/status`),
 tools:company_id=>api.get(`${ROOT}/tools`,{params:{company_id}}),
 configs:company_id=>api.get(`${ROOT}/configs`,{params:{company_id}}),
 schedules:company_id=>api.get(`${ROOT}/schedules`,{params:{company_id}}),
 overview:company_id=>api.get(`${ROOT}/overview`,{params:{company_id}}),
 events:company_id=>api.get(`${ROOT}/events`,{params:{company_id,limit:100}}),
 createConfig:payload=>api.post(`${ROOT}/configs`,payload),
 perform:payload=>api.post(`${ROOT}/events`,payload)
};
export const unwrap=r=>r?.data?.data??r?.data??r;
export const errMessage=e=>e?.response?.data?.message||e?.message||'Request failed';
