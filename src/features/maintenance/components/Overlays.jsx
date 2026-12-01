import React, { useId } from 'react';
import { Drawer, Btn, Confirm } from '../../../shared/ui/Kit.jsx';
import { FactGrid } from './Data.jsx';
import { humanize } from './format.js';

export { Drawer, Confirm };

/** Right-hand drawer containing a form with Cancel / Submit in the footer. */
export function FormDrawer({ show, title, subtitle, onClose, onSubmit, busy, submitLabel = 'Save', submitDisabled, width = 560, level = 1, children, footerStart }) {
  const id = useId();
  return (
    <Drawer
      show={show} onClose={busy ? () => {} : onClose} title={title} subtitle={subtitle} width={width} level={level}
      footer={(
        <>
          {footerStart && <div className="mx-drawer-foot__start">{footerStart}</div>}
          <Btn onClick={onClose} disabled={busy}>Cancel</Btn>
          <Btn variant="solid" type="submit" form={id} disabled={busy || submitDisabled}>{busy ? 'Saving…' : submitLabel}</Btn>
        </>
      )}
    >
      <form id={id} className="mx-formstack" onSubmit={(e) => { e.preventDefault(); onSubmit?.(e); }}>{children}</form>
    </Drawer>
  );
}

/** Read-only drawer for audit records: key facts first, raw JSON behind a toggle. */
export function EvidenceDrawer({ record, title = 'Recorded evidence', onClose }) {
  const entries = record ? Object.entries(record) : [];
  const simple = entries.filter(([, v]) => v === null || ['string', 'number', 'boolean'].includes(typeof v));
  return (
    <Drawer show={!!record} onClose={onClose} title={title} width={560}>
      {record && (
        <>
          <FactGrid cols={1} items={simple.map(([k, v]) => [humanize(k), String(v ?? '—')])} />
          <details className="mx-raw">
            <summary>Raw record</summary>
            <pre>{JSON.stringify(record, null, 2)}</pre>
          </details>
        </>
      )}
    </Drawer>
  );
}
