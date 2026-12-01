import React from "react";
import { Form } from "react-bootstrap";

export const showDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? String(value)
    : d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};
export const field = (name, label, value, onChange, extra = {}) => (
  <Form.Group className="mb-2">
    <Form.Label className="pm-label">{label}</Form.Label>
    <Form.Control
      name={name}
      value={value}
      onChange={(e) => onChange(name, e.target.value)}
      {...extra}
    />
  </Form.Group>
);
