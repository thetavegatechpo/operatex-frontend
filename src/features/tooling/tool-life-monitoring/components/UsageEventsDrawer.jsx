import React from 'react';
import { Drawer, FactGrid, Timeline, StatusBadge, fmtDateTime, fmtNum } from '../../components';

/** Lifecycle summary plus every recorded usage event. */
export default function UsageEventsDrawer({ lifecycle, events, toolLabel, onClose }) {
  return (
    <Drawer show={!!lifecycle} onClose={onClose} width={480} title={toolLabel} subtitle={lifecycle ? `Slot ${lifecycle.tool_number || '—'}` : ''}>
      {lifecycle && (
        <>
          <FactGrid cols={2} items={[
            ['State', <StatusBadge key="s" value={lifecycle.is_active ? 'ACTIVE' : 'CLOSED'} />], ['Total used', fmtNum(lifecycle.total_used)],
            ['Started', fmtDateTime(lifecycle.started_at)], ['Ended', fmtDateTime(lifecycle.ended_at)],
          ]} />
          <div className="mx-subhead"><h3>Usage events</h3></div>
          <Timeline empty="No usage events in the loaded records." items={events.map((e) => ({ key: e.tool_usage_event_id, title: `+${fmtNum(e.usage_count)} cycles`, meta: `${fmtDateTime(e.event_ts)} · ${e.source_system || 'Unknown source'}` }))} />
        </>
      )}
    </Drawer>
  );
}
