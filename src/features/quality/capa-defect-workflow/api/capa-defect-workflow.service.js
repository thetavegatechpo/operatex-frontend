const BASE='/api/quality/capa-defect';
async function request(path,method='GET',body){const response=await fetch(BASE+path,{method,credentials:'include',headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const payload=await response.json().catch(()=>null);if(!response.ok||!payload?.success)throw new Error(payload?.message||`Request failed (${response.status})`);return payload.data;}
export const capaApi={
 dashboard:()=>request('/dashboard'),templates:()=>request('/templates'),workflows:()=>request('/workflows'),defects:()=>request('/defects'),capas:()=>request('/capas'),detail:id=>request(`/capas/${id}`),options:kind=>request(`/options/${kind}`),
 addTemplate:body=>request('/templates','POST',body),addWorkflow:body=>request('/workflows','POST',body),disableTemplate:id=>request(`/templates/${id}/deactivate`,'PATCH'),disableWorkflow:id=>request(`/workflows/${id}/deactivate`,'PATCH'),
 open:body=>request('/defects','POST',body),action:(id,body)=>request(`/capas/${id}/actions`,'POST',body),closeCapa:(id,body)=>request(`/capas/${id}/close`,'POST',body),transition:(id,body)=>request(`/defects/${id}/transition`,'POST',body)
};
export const key=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
