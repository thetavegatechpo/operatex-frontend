import React, { useState } from 'react';
import { Modal, Button } from 'react-bootstrap';
import { Gear, ChevronRight } from 'react-bootstrap-icons';
import '../OperateXMasterUnified.css';

/** Common Enterprise Setup-style configuration workspace.
 * Uses the caller's pre-existing action handlers and services. */
export default function OxConfigHub({children, title='Configuration'}) {
  const [open, setOpen] = useState(false);
  const items = React.Children.toArray(children).filter(React.isValidElement);
  return <>
    <Button type="button" className="ox-config-trigger" variant="outline-secondary" onClick={() => setOpen(true)}><Gear aria-hidden="true" /> Configuration</Button>
    <Modal className="ox-master-drawer ox-config-drawer" show={open} onHide={() => setOpen(false)} backdrop="static" animation={false}>
      <Modal.Header closeButton><div><Modal.Title>{title}</Modal.Title><div className="ox-drawer-subtitle">Select a configuration to manage</div></div></Modal.Header>
      <Modal.Body><div className="ox-config-option-list">{items.map((item,index) => {
        const original = item.props.onClick;
        return <button type="button" className="ox-config-option" key={item.key ?? index} onClick={event => { setOpen(false); original?.(event); }}><span className="ox-config-option-icon"><Gear aria-hidden="true" /></span><span className="ox-config-option-title">{item.props.children}</span><ChevronRight className="ox-config-option-arrow" aria-hidden="true" /></button>;
      })}</div></Modal.Body>
      <Modal.Footer><Button variant="outline-secondary" onClick={() => setOpen(false)}>Close</Button></Modal.Footer>
    </Modal>
  </>;
}
