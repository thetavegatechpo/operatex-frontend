import React from 'react';
import { StatusBadge, toneOf } from './Data.jsx';

/** Generic record card — work orders, sensors, strategies. */
export function RecordCard({ title, subtitle, status, statusLabel, lines = [], footer, action, tone, onClick, selected }) {
  const Tag = onClick ? 'button' : 'article';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`mx-card mx-card--${tone || toneOf(status)} ${onClick ? 'is-clickable' : ''} ${selected ? 'is-selected' : ''}`}
    >
      <div className="mx-card__head">
        <div><b>{title}</b>{subtitle && <small>{subtitle}</small>}</div>
        {(status || statusLabel) && <StatusBadge value={status} label={statusLabel} />}
      </div>
      {lines.length > 0 && <ul className="mx-card__lines">{lines.filter(Boolean).map((l, i) => <li key={i}>{l}</li>)}</ul>}
      {(footer || action) && <div className="mx-card__foot"><small>{footer}</small>{action}</div>}
    </Tag>
  );
}

/** Priority row used in "needs attention" lists. */
export function AttentionItem({ tone, status, title, subtitle, detail, action }) {
  return (
    <article className={`mx-attn mx-attn--${tone || toneOf(status)}`}>
      <div className="mx-attn__main">
        {status && <StatusBadge value={status} />}
        <b>{title}</b>
        {subtitle && <small>{subtitle}</small>}
      </div>
      {detail && <div className="mx-attn__detail">{detail}</div>}
      {action && <div className="mx-attn__action">{action}</div>}
    </article>
  );
}

/** Big-number tile used for live sensor values. */
export function ReadingTile({ label, value, unit, caption, status, statusLabel, time, selected, onClick }) {
  return (
    <button type="button" className={`mx-reading ${selected ? 'is-selected' : ''}`} onClick={onClick}>
      <span className="mx-reading__label">{label}</span>
      <strong>{value} <small>{unit}</small></strong>
      {caption && <span className="mx-reading__cap">{caption}</span>}
      <div className="mx-reading__foot"><StatusBadge value={status} label={statusLabel} /><time>{time}</time></div>
    </button>
  );
}

/** Small text button for table rows. */
export function ChipBtn({ children, tone, ...rest }) {
  return <button type="button" className={`kit-chip ${tone ? 'mx-chip--' + tone : ''}`} {...rest}>{children}</button>;
}
