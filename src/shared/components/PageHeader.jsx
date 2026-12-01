import "./MasterDataEnterprise.css";
import React, {useState} from 'react';
import {PageHead, Btn, Drawer} from "../ui/Kit.jsx";
// Preserve each module's own callbacks, but place secondary configuration actions in the same drawer used by Enterprise Setup.
export default function PageHeader({title,subtitle,children}) {
 const [showConfig,setShowConfig]=useState(false);
 const items=React.Children.toArray(children).filter(React.isValidElement);
 const getLabel=(child)=>React.Children.toArray(child.props.children).filter(x=>typeof x==='string'||typeof x==='number').join(' ').replace(/\s+/g,' ').trim();
 const add=items.filter(x=>/\b(add|create|new)\b/i.test(getLabel(x)));
 const config=items.filter(x=>!add.includes(x) && /config|mapping|group|capabilit|assignment|rule|setting|link|association/i.test(getLabel(x)));
 const other=items.filter(x=>!add.includes(x)&&!config.includes(x));
 const controls=(arr,cls)=>arr.map((x,i)=>React.cloneElement(x,{key:i,className:`${x.props.className||''} ${cls}`.trim()}));
 return <><PageHead crumb="MASTER DATA" title={title} subtitle={subtitle}>
 {config.length>0&&<Btn icon={<span aria-hidden="true">⚙ </span>} onClick={()=>setShowConfig(true)}>Configuration</Btn>}
 {controls(other,'ox-kit-secondary')}{controls(add,'ox-kit-add')}
 </PageHead>
 <Drawer show={showConfig} onClose={()=>setShowConfig(false)} title={`${title} Configuration`} subtitle="Select the configuration you want to manage" footer={<Btn onClick={()=>setShowConfig(false)}>Close</Btn>}>
 <div className="ox-kit-config-list">{config.map((x,i)=><button key={i} type="button" className="ox-kit-config-option" onClick={()=>{setShowConfig(false);x.props.onClick?.();}}><span>{getLabel(x)}</span><span aria-hidden="true">›</span></button>)}</div>
 </Drawer></>;
}
