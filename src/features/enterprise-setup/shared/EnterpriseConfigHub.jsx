import React, { useState } from 'react';
import { Drawer, Btn } from './ui/Kit.jsx';
/** A common Configuration entry point; calls real existing forms, not placeholder screens. */
export default function EnterpriseConfigHub({ title='Configuration', actions = [] }) {
  const [open, setOpen] = useState(false);
  return <>
    <Btn onClick={() => setOpen(true)}>⚙ Configuration</Btn>
    <Drawer show={open} onClose={() => setOpen(false)} title={title} subtitle="Select the master or configuration you want to manage." width={520}>
      <div className="es-config-items">
        {actions.map((action, index) => <button key={index} type="button" className="es-config-item" onClick={() => {setOpen(false);action.onClick();}}>
          <span className="es-config-item__icon">{index + 1}</span>
          <span><strong>{action.label}</strong><small>{action.description || 'Open configuration'}</small></span>
          <span className="es-config-item__arrow">›</span>
        </button>)}
      </div>
    </Drawer>
  </>;
}
