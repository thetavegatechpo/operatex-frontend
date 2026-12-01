import React from 'react';
import { Btn } from '../../../shared/ui/Kit.jsx';
import { ChevronIcon } from './Icons.jsx';
import { dayLabel, shiftDay, weekStart } from './format.js';

/**
 * Week selector. `marksFor(dayKey)` returns an array of tones ('ok'|'warn'|'bad'|'info'|'mute') shown as dots.
 */
export function WeekStrip({ day, today, onSelect, marksFor }) {
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(weekStart(day), i));
  return (
    <div className="mx-week">
      <div className="mx-week__nav">
        <Btn icon={<ChevronIcon dir="left" />} onClick={() => onSelect(shiftDay(day, -7))} aria-label="Previous week" />
        <Btn onClick={() => onSelect(today)}>Today</Btn>
        <Btn icon={<ChevronIcon />} onClick={() => onSelect(shiftDay(day, 7))} aria-label="Next week" />
      </div>
      <div className="mx-week__days">
        {days.map((k) => (
          <button key={k} type="button" className={`${k === day ? 'is-selected' : ''} ${k === today ? 'is-today' : ''}`} onClick={() => onSelect(k)}>
            <small>{dayLabel(k).split(' ')[0]}</small>
            <strong>{Number(k.slice(8))}</strong>
            <span className="mx-week__dots">{marksFor(k).slice(0, 4).map((t, i) => <i key={i} className={`mx-tone-${t}`} />)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
