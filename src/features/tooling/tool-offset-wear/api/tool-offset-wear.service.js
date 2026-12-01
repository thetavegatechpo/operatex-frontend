import api from '../../../../shared/api/client.js';
const ROOT='/tool-offset-wear';
export const offsetWearApi={
 status:()=>api.get(`${ROOT}/status`),
 installations:company_id=>api.get(`${ROOT}/installations`,{params:{company_id}}),
 overview:company_id=>api.get(`${ROOT}/overview`,{params:{company_id}}),
 offsetConfigs:company_id=>api.get(`${ROOT}/offset-configs`,{params:{company_id}}),
 wearConfigs:company_id=>api.get(`${ROOT}/wear-configs`,{params:{company_id}}),
 offsetEvents:company_id=>api.get(`${ROOT}/offset-events`,{params:{company_id,limit:100}}),
 wearEvents:company_id=>api.get(`${ROOT}/wear-events`,{params:{company_id,limit:100}}),
 createOffsetConfig:payload=>api.post(`${ROOT}/offset-configs`,payload),
 createWearConfig:payload=>api.post(`${ROOT}/wear-configs`,payload),
 createOffsetEvent:payload=>api.post(`${ROOT}/offset-events`,payload),
 createWearEvent:payload=>api.post(`${ROOT}/wear-events`,payload)
};
export const unwrapList=response=>{const d=response?.data?.data??response?.data??response;return Array.isArray(d)?d:Array.isArray(d?.rows)?d.rows:[];};
export const apiError=e=>e?.response?.data?.message||e?.message||'Request failed';
