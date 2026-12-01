const BASE='/api/quality/quality-notification';
async function request(path,{method='GET',body,signal}={}){const res=await fetch(`${BASE}${path}`,{method,credentials:'include',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal});let payload;try{payload=await res.json();}catch{throw new Error(`HTTP ${res.status}`);}if(!res.ok||!payload.success)throw new Error(payload.message||`Request failed (${res.status})`);return payload.data;}
export const qualityNotificationApi={
 dashboard:()=>request('/dashboard'),categories:()=>request('/categories'),createCategory:v=>request('/categories',{method:'POST',body:v}),updateCategory:(id,v)=>request(`/categories/${encodeURIComponent(id)}`,{method:'PUT',body:v}),
 rules:()=>request('/rules'),createRule:v=>request('/rules',{method:'POST',body:v}),deactivateRule:id=>request(`/rules/${encodeURIComponent(id)}/deactivate`,{method:'PATCH'}),
 notifications:q=>request('/notifications?'+new URLSearchParams(Object.entries(q||{}).filter(([,v])=>v!==null&&v!==undefined&&v!==''))),createNotification:v=>request('/notifications',{method:'POST',body:v}),
 acknowledge:id=>request(`/notifications/${encodeURIComponent(id)}/acknowledge`,{method:'POST'}),close:(id,remarks)=>request(`/notifications/${encodeURIComponent(id)}/close`,{method:'POST',body:{remarks}}),assign:(id,assigned_to)=>request(`/notifications/${encodeURIComponent(id)}/assign`,{method:'POST',body:{assigned_to}}),
 options:kind=>request(`/options/${kind}`)
};
