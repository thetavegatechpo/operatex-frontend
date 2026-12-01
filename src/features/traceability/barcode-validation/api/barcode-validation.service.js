import api from '../../../../shared/api/client.js';

const ROOT='/traceability/barcode-validation';
const unpack=res=>res?.data?.data ?? res?.data;
const rows=data=>Array.isArray(data)?data:Array.isArray(data?.records)?data.records:Array.isArray(data?.data)?data.data:[];
export const barcodeApi={
  master:async()=>unpack(await api.get(`${ROOT}/master`)),
  rules:async(params={})=>unpack(await api.get(`${ROOT}/config`,{params})),
  saveRule:async(payload)=>unpack(await api.post(`${ROOT}/config`,payload)),
  execute:async(payload)=>unpack(await api.post(`${ROOT}/execute`,payload,{timeout:20000})),
  history:async(params={})=>unpack(await api.get(`${ROOT}/runtime`,{params})),
  report:async(params={})=>unpack(await api.get(`${ROOT}/report`,{params})),
  steps:async()=>{const m=unpack(await api.get(`${ROOT}/master`));return m?.steps||[];},
  context:async(identifier)=>unpack(await api.get(`${ROOT}/context`,{params:{identifier}})),
  requirements:async(params)=>unpack(await api.get(`${ROOT}/requirements`,{params})),
  exportCsv:async(filters)=>{
    const res=await api.post(`${ROOT}/export`,filters,{responseType:'blob',timeout:60000});
    const contentType=String(res.headers?.['content-type']||'');
    if(contentType.includes('application/json')){
      let reason='Could not export the report';
      try{const body=JSON.parse(await res.data.text());reason=body.errors?.[0]?.message||body.message||reason;}catch{};
      throw new Error(reason);
    }
    return res.data;
  }
};
export const listRecords=rows;
export function barcodeError(err){
 const payload=err?.response?.data;
 const message=payload?.errors?.[0]?.message||payload?.message||err?.message||'Request failed';
 if(err?.response?.status===403)return `Access denied. Ask your administrator to assign the Barcode Validation permission. (${message})`;
 if(err?.response?.status===401)return 'Please sign in again.';
 return message;
}
