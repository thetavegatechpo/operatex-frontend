import React from 'react';
import { Modal, Button, Form, Row, Col, Spinner } from 'react-bootstrap';
import '../OperateXMasterUnified.css';

/** Standard Master Data drawer, matching Enterprise Setup. Field metadata comes
 * from the existing masters; API handling and validations remain with callers. */
export default function OxMasterForm({ show, title = 'Configuration', fields = [], formData = {}, setFormData, errors = {}, saving = false, isEdit = false, onSave, onClose, children, saveText }) {
  const update = (field, next) => setFormData?.(previous => ({ ...previous, [field.name]: next }));
  const input = field => {
    const value = formData?.[field.name];
    const props = { id: `ox-${field.name}`, name: field.name, disabled: field.disabled, required: Boolean(field.required), isInvalid: Boolean(errors?.[field.name]) };
    const changed = e => field.onChange ? field.onChange(e) : update(field, e.target.value);
    if (field.type === 'checkbox') return <Form.Check type="switch" {...props} checked={Boolean(value)} onChange={e => field.onChange ? field.onChange(e) : update(field, e.target.checked)} label={field.checkboxLabel || 'Enabled'} />;
    if (field.type === 'select' || field.type === 'multiselect') return <Form.Select {...props} multiple={field.type === 'multiselect'} value={field.type === 'multiselect' ? (Array.isArray(value) ? value : []) : (value ?? '')} onChange={e => field.type === 'multiselect' ? update(field, Array.from(e.target.selectedOptions, option => option.value)) : changed(e)}><option value="" disabled={field.type === 'multiselect'}>{field.placeholder || `Select ${field.label}`}</option>{(field.options || []).map((option, i) => <option key={`${option.value}-${i}`} value={option.value}>{option.label}</option>)}</Form.Select>;
    if (field.type === 'textarea') return <Form.Control {...props} as="textarea" rows={3} value={value ?? ''} onChange={changed} />;
    return <Form.Control {...props} type={field.type || 'text'} value={value ?? ''} onChange={changed} placeholder={field.placeholder || ''} />;
  };
  return <Modal className="ox-master-drawer" show={Boolean(show)} onHide={() => !saving && onClose?.()} backdrop="static" keyboard={!saving} size="lg" aria-labelledby="ox-master-drawer-title">
    <Modal.Header closeButton><div><Modal.Title id="ox-master-drawer-title">{title}</Modal.Title><div className="ox-drawer-subtitle">Manage details and settings</div></div></Modal.Header>
    <Modal.Body>
      {fields.length > 0 && <Form id="ox-master-form" onSubmit={event => { event.preventDefault(); onSave?.(); }}><Row className="g-3">{fields.map((field, i) => <Col xs={12} md={field.type === 'textarea' || field.type === 'multiselect' ? 12 : 6} key={`${field.name}-${i}`}><Form.Group><Form.Label htmlFor={`ox-${field.name}`}>{field.label}{field.required ? ' *' : ''}</Form.Label>{input(field)}{errors?.[field.name] && <Form.Control.Feedback type="invalid" className="d-block">{String(errors[field.name])}</Form.Control.Feedback>}</Form.Group></Col>)}</Row></Form>}
      {children}
    </Modal.Body>
    <Modal.Footer><Button variant="outline-secondary" onClick={onClose} disabled={saving}>Cancel</Button><Button variant="primary" type={fields.length ? 'submit' : 'button'} form={fields.length ? 'ox-master-form' : undefined} onClick={fields.length ? undefined : onSave} disabled={saving}>{saving ? <><Spinner animation="border" size="sm" /> Saving...</> : saveText || (isEdit ? 'Update' : fields.length ? 'Save' : 'Close')}</Button></Modal.Footer>
  </Modal>;
}
