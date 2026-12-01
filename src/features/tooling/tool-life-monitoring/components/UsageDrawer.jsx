import React, { useEffect, useState } from 'react';
import { FormDrawer, FormGrid, SelectField, NumberField, FactGrid, StatusBadge, LifeBar, Notice, fmtNum, partName } from '../../components';

/** Record authorised usage: a cycle increment, or the full cumulative CNC reading. */
export default function UsageDrawer({ show, tool, config, parts, toolLabel, busy, onClose, onSave }) {
  const [part, setPart] = useState('');
  const [count, setCount] = useState('');
  const [problem, setProblem] = useState('');
  useEffect(() => { if (show) { setPart(tool?.current_part_id || ''); setCount(''); setProblem(''); } }, [show, tool?.tool_life_result_id]); // eslint-disable-line react-hooks/exhaustive-deps
  const isCnc = config?.life_source === 'CNC_COUNTER';

  const submit = () => {
    const value = Number(count);
    if (count === '' || !Number.isSafeInteger(value) || value < (isCnc ? 0 : 1)) { setProblem(isCnc ? 'Enter a valid cumulative CNC reading.' : 'Enter a valid positive cycle count.'); return; }
    setProblem('');
    onSave(tool, { part_id: part, isCnc, value });
  };

  return (
    <FormDrawer show={show} width={520} title="Record tool usage" subtitle={tool ? `${toolLabel} · Slot ${tool.tool_number || '—'}` : ''} busy={busy} submitDisabled={!config} onClose={onClose} onSubmit={submit} submitLabel="Validate & save usage">
      {tool && (
        <>
          <FactGrid cols={2} items={[['Condition', <StatusBadge key="s" value={tool.life_status} />], ['Remaining', fmtNum(tool.remaining_life)]]} />
          <LifeBar used={tool.total_used} max={tool.max_life_count} status={tool.life_status} />
        </>
      )}
      {!config && <Notice tone="warn">This tool has no active life configuration, so usage cannot be recorded.</Notice>}
      <FormGrid cols={1}>
        <SelectField label="Current part" required placeholder="Select part" value={part} onChange={setPart} options={parts.map((p) => ({ value: p.part_id, label: partName(p) }))} />
        <NumberField label={isCnc ? 'CNC cumulative reading' : 'Cycles to add'} required min={isCnc ? '0' : '1'} step="1" value={count} onChange={setCount}
          hint={isCnc ? 'Enter the full counter reading, not the difference.' : 'Enter only new cycles to avoid duplicates.'} />
      </FormGrid>
      {problem && <Notice tone="bad">{problem}</Notice>}
    </FormDrawer>
  );
}
