import React, {useState} from 'react';
import {Btn,Drawer} from '../ui/Kit.jsx';
import './MasterDataEnterprise.css';
/* Adapter for the existing header buttons. Original action handlers remain untouched. */
export default function MasterActionGroup({children}) {
 const [open,setOpen]=useState(false);
 const buttons=React.Children.toArray(children).filter(React.isValidElement);
 const label=el=>React.Children.toArray(el.props.children).map(v=>typeof v==='string'?v:'').join(' ').replace(/\s+/g,' ').trim();
 const adds=buttons.filter(el=>/\b(add|create|new)\b/i.test(label(el)));
 const configs=buttons.filter(el=>!adds.includes(el));
 return <><div className="kit-head__actions">
 {configs.length>0&&<Btn onClick={()=>setOpen(true)}>⚙ Configuration</Btn>}
 {adds.map((el,i)=>React.cloneElement(el,{key:i,className:`${el.props.className||''} ox-kit-add`}))}
 </div>
 <Drawer title="Configuration" subtitle="Choose what you want to manage" show={open} onClose={()=>setOpen(false)} footer={<Btn onClick={()=>setOpen(false)}>Close</Btn>}>
 <div className="ox-kit-config-list">{configs.map((el,i)=><button className="ox-kit-config-option" key={i} onClick={()=>{setOpen(false);el.props.onClick?.()}}><span>{label(el)}</span><span>›</span></button>)}</div>
 </Drawer></>;
}
