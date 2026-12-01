import React from 'react';
import { Field } from '../../../shared/ui/Kit.jsx';

/* Every field takes `onChange(value, event)` so pages never touch event objects. */
const lab = (label, required) => (required && label ? `${label} *` : label);

export function FormGrid({ cols = 2, children }) {
  return <div className={`kit-formgrid mx-formgrid mx-formgrid--${cols}`}>{children}</div>;
}

export function FormSection({ title, hint, children }) {
  return (
    <fieldset className="mx-fieldset">
      <legend>{title}</legend>
      {hint && <p>{hint}</p>}
      {children}
    </fieldset>
  );
}

export function TextField({ label, hint, span, required, onChange, ...rest }) {
  return (
    <Field label={lab(label, required)} hint={hint} span={span}>
      <input className="kit-input" required={required} onChange={(e) => onChange?.(e.target.value, e)} {...rest} />
    </Field>
  );
}

export const NumberField = (props) => <TextField type="number" step="any" {...props} />;
export const DateTimeField = (props) => <TextField type="datetime-local" {...props} />;
export const DateField = (props) => <TextField type="date" {...props} />;

export function TextAreaField({ label, hint, span, required, rows = 3, onChange, ...rest }) {
  return (
    <Field label={lab(label, required)} hint={hint} span={span}>
      <textarea className="kit-input" rows={rows} required={required} onChange={(e) => onChange?.(e.target.value, e)} {...rest} />
    </Field>
  );
}

/** options: ['A','B'] or [{ value, label }] */
export function SelectField({ label, hint, span, required, options = [], placeholder, onChange, value, ...rest }) {
  const list = options.map((o) => (typeof o === 'object' ? o : { value: o, label: String(o).replace(/_/g, ' ') }));
  return (
    <Field label={lab(label, required)} hint={hint} span={span}>
      <select className="kit-input" required={required} value={value ?? ''} onChange={(e) => onChange?.(e.target.value, e)} {...rest}>
        {placeholder !== undefined && placeholder !== false && <option value="">{placeholder}</option>}
        {list.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

export function SwitchField({ label, checked, onChange, disabled, hint, span }) {
  return (
    <div className="mx-switchfield" style={span ? { gridColumn: `span ${span}` } : undefined}>
      <label className="kit-switch">
        <input type="checkbox" checked={!!checked} disabled={disabled} onChange={(e) => onChange?.(e.target.checked, e)} />
        {label}
      </label>
      {hint && <small>{hint}</small>}
    </div>
  );
}

/** Multi-select as toggle chips. */
export function ChipGroup({ label, options, value = [], onChange, span }) {
  const toggle = (o) => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o]);
  return (
    <div className="kit-field" style={span ? { gridColumn: `span ${span}` } : undefined}>
      <span>{label}</span>
      <div className="mx-chipgroup">
        {options.map((o) => (
          <button key={o} type="button" className={value.includes(o) ? 'is-on' : ''} onClick={() => toggle(o)}>{String(o).replace(/_/g, ' ')}</button>
        ))}
      </div>
    </div>
  );
}

/* ---------- compact inline filter controls ---------- */
export function FilterSelect({ label, value, onChange, options, placeholder = 'All' }) {
  return (
    <label className="mx-filter">
      <span>{label}</span>
      <SelectInput value={value} onChange={onChange} options={options} placeholder={placeholder} />
    </label>
  );
}
export function FilterInput({ label, value, onChange, type = 'text', placeholder }) {
  return (
    <label className="mx-filter">
      <span>{label}</span>
      <input className="kit-input" type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
export function SelectInput({ value, onChange, options = [], placeholder }) {
  const list = options.map((o) => (typeof o === 'object' ? o : { value: o, label: String(o).replace(/_/g, ' ') }));
  return (
    <select className="kit-input" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
      {placeholder !== undefined && placeholder !== false && <option value="">{placeholder}</option>}
      {list.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
