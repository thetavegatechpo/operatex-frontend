import React from 'react';
import { Offcanvas } from 'react-bootstrap';
import './EnterpriseModal.css';

/** Legacy Modal API rendered with the Shift Master right-hand drawer design.
 * This keeps existing data bindings, validation, submit actions, and callbacks intact.
 */
function EnterpriseModal({ show, onHide, children, size, backdrop = true, keyboard = true, ...rest }) {
  return <Offcanvas show={show} onHide={onHide} placement="end" scroll={false}
    backdrop={backdrop === 'static' ? 'static' : backdrop} keyboard={keyboard}
    className={`es-form-drawer es-form-drawer--${size || 'lg'}`}>
    {children}
  </Offcanvas>;
}
EnterpriseModal.Header = function Header({ children, closeButton, ...props }) {
  return <Offcanvas.Header closeButton={closeButton} {...props} className="es-form-drawer__header">{children}</Offcanvas.Header>;
};
EnterpriseModal.Title = function Title({ children, ...props }) {
  return <Offcanvas.Title {...props} className="es-form-drawer__title">{children}</Offcanvas.Title>;
};
EnterpriseModal.Body = function Body({ children, ...props }) {
  return <Offcanvas.Body {...props} className="es-form-drawer__body">{children}</Offcanvas.Body>;
};
EnterpriseModal.Footer = function Footer({ children, ...props }) {
  return <div {...props} className="es-form-drawer__footer">{children}</div>;
};
export default EnterpriseModal;
