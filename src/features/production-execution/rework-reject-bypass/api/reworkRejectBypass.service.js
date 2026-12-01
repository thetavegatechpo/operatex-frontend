import api from '../../../../shared/api/client.js';
const ROOT='/rework-reject-bypass/desk';
const unwrap=r=>r?.data?.data??r?.data;
export const exceptionDeskApi={
 resolve:async identifier=>unwrap(await api.get(`${ROOT}/resolve`,{params:{identifier}})),
 history:async identifier=>unwrap(await api.get(`${ROOT}/history`,{params:{identifier}})),
 execute:async body=>unwrap(await api.post(`${ROOT}/execute`,body)),
};
export default exceptionDeskApi;
