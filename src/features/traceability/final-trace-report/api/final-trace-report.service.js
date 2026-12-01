import api from '../../../../shared/api/client.js';
export async function getUnitTrace(serial){
 const r=await api.get('/traceability/final-trace-report/unit',{params:{serial}});
 return r?.data?.data??r?.data;
}
