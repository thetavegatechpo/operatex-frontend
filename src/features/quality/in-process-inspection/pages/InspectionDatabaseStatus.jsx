import React, {useEffect,useState,useRef} from 'react';
import inspectionApi from '../api/inprocessInspectionService';
import './InspectionDatabaseStatus.css';

/** Optional status component above IPC KPI cards. Does not change existing inspection forms. */
export default function InspectionDatabaseStatus({onData, refreshKey=0}) {
  const [state,setState] = useState({kind:'loading',last:null,error:''});
  const pending=useRef(false);
  useEffect(()=>{
    let active=true;
    const check=async()=>{
      if(pending.current) return;
      pending.current=true;
      try {
        const response=await inspectionApi.getRuns({limit:1});
        if(!active)return;
        setState({kind:'ready',last:new Date(),error:''});
        onData?.(response);
      } catch(e) {
        if(!active)return;
        const message=e?.response?.data?.message||e?.message||'Connection failed';
        setState(prev=>({kind:'error',last:prev.last,error:message}));
      } finally {pending.current=false;}
    };
    check();
    return()=>{active=false;};
  },[refreshKey]);
  if(state.kind==='ready')return <p className="ipc-db-ready" role="status">Inspection data connected · Last checked {state.last?.toLocaleTimeString()}</p>;
  if(state.kind==='loading')return <p role="status">Checking inspection data…</p>;
  return <div className="ipc-db-error" role="alert"><strong>Inspection data unavailable.</strong> {state.error}<p>Do not interpret dashboard zero values as actual inspection counts until data reloads successfully.</p></div>;
}
