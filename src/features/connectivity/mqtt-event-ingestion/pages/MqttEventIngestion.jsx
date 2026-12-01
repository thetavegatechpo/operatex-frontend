import React, {useState} from 'react';
import ConnectivityAdapter from '../../_shared/pages/ConnectivityAdapter.jsx';
import definition from '../api/definition.js';
import MqttSensorReadings from './MqttSensorReadings.jsx';
import './MqttEventIngestion.css';
export default function MqttEventIngestion(){
 const [view,setView]=useState('sensor');
 return <div className="mqtt-enhanced"><div className="mqtt-view-switch"><button className={view==='sensor'?'active':''} onClick={()=>setView('sensor')}>Sensor Readings</button><button className={view==='config'?'active':''} onClick={()=>setView('config')}>MQTT Configuration & Inbox</button></div>{view==='sensor'?<MqttSensorReadings/>:<ConnectivityAdapter definition={definition}/>}</div>;
}
