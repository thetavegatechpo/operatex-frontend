import React from 'react';
import { PageHead, StatTile, Segmented, Btn, ToastHost } from '../../../shared/ui/Kit.jsx';
import { RefreshIcon } from './Icons.jsx';
import './maintenance-ui.css';

/* ---------- page frame: heading, actions, feedback, content ---------- */
export function MaintPage({ title, subtitle, actions, feedback, children }) {
  return (
    <main className="kit-page mx-page">
      <PageHead crumb="OperateX / Maintenance" title={title} subtitle={subtitle}>{actions}</PageHead>
      {feedback && <Feedback feedback={feedback} />}
      {children}
    </main>
  );
}

export function RefreshButton({ onClick, loading }) {
  return <Btn icon={<RefreshIcon spinning={loading} />} onClick={onClick} disabled={loading}>Refresh</Btn>;
}

/* ---------- messages ---------- */
export function Notice({ tone = 'info', title, children, onClose, action }) {
  return (
    <div className={`mx-notice mx-notice--${tone}`} role={tone === 'bad' ? 'alert' : 'status'}>
      <div className="mx-notice__text">{title && <b>{title}</b>}<span>{children}</span></div>
      {action}
      {onClose && <button type="button" className="mx-notice__x" onClick={onClose} aria-label="Dismiss">&times;</button>}
    </div>
  );
}

/** Renders the inline error and the success toast of a useFeedback() instance. */
export function Feedback({ feedback }) {
  return (
    <>
      {feedback.error && <Notice tone="bad" onClose={feedback.clear}>{feedback.error}</Notice>}
      <ToastHost toast={feedback.toast} />
    </>
  );
}

/* ---------- KPI tiles ---------- */
export function KpiRow({ items }) {
  return (
    <div className="kit-stats">
      {items.map((k) =>
        typeof k.value === 'number' ? (
          <StatTile key={k.label} label={k.label} value={k.value} decimals={k.decimals} suffix={k.suffix} hint={k.hint} tone={k.tone} />
        ) : (
          <div key={k.label} className={`kit-stat kit-stat--${k.tone || 'brand'}`}>
            <span className="kit-stat__label">{k.label}</span>
            <strong className="kit-stat__value">{k.value ?? '—'}</strong>
            {k.hint && <span className="kit-stat__hint">{k.hint}</span>}
          </div>
        ),
      )}
    </div>
  );
}

/* ---------- section card ---------- */
export function Section({ title, subtitle, actions, filters, flush, children, className = '' }) {
  return (
    <section className={`kit-card mx-section ${className}`}>
      {(title || actions) && (
        <div className="kit-card__bar">
          <div className="mx-section__title">{title && <h2>{title}</h2>}{subtitle && <p>{subtitle}</p>}</div>
          {actions && <div className="mx-section__actions">{actions}</div>}
        </div>
      )}
      {filters}
      {flush ? children : <div className="mx-section__body">{children}</div>}
    </section>
  );
}

/* ---------- navigation ---------- */
export function Tabs({ value, onChange, options, size }) {
  return <div className="mx-tabs"><Segmented options={options} value={value} onChange={onChange} size={size} /></div>;
}

/* ---------- filters ---------- */
export function FilterBar({ children, onReset, summary }) {
  return (
    <div className="mx-filters">
      {children}
      {(onReset || summary) && (
        <div className="mx-filters__end">
          {summary && <span className="mx-muted">{summary}</span>}
          {onReset && <Btn onClick={onReset}>Reset</Btn>}
        </div>
      )}
    </div>
  );
}

/* ---------- layout helpers ---------- */
export function Split({ children, ratio = 'wide' }) {
  return <div className={`mx-split mx-split--${ratio}`}>{children}</div>;
}
export function Stack({ children }) {
  return <div className="mx-stack">{children}</div>;
}
export function CardGrid({ children, min }) {
  return <div className="mx-cards" style={min ? { '--mx-min': `${min}px` } : undefined}>{children}</div>;
}
