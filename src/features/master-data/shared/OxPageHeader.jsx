import React from 'react';
import '../OperateXMasterUnified.css';
/** Enterprise Setup standard page title and actions. */
export default function OxPageHeader({title,subtitle,children}) {
 return <header className="ox-standalone-header"><div className="ox-header-copy"><div className="ox-header-eyebrow">MASTER DATA</div><h1>{title}</h1><p>{subtitle || 'Manage master records and configuration'}</p></div><div className="ox-header-actions">{children}</div></header>;
}
