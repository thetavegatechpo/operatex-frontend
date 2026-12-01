import React from "react";
import "./RuntimeInsights.css";

/* ConfigFlow — shows the setup flow of a module as numbered, connected steps.
   steps: [{ key, title, hint, count, type }]  type: 'config' (opens a section), 'action' (record something), 'view' (runtime)
   active: key of the configuration section currently shown in the drawer
   onSelect(key, step) is called when a step is clicked. */
export default function ConfigFlow({ steps = [], active, onSelect }) {
  return (
    <div className="ox-flow" role="list">
      {steps.map((s, i) => (
        <button
          key={s.key}
          type="button"
          role="listitem"
          className={`ox-flow-step ${s.key === active ? "is-on" : ""} ${s.type === "action" ? "is-action" : ""} ${s.type === "view" ? "is-view" : ""}`}
          onClick={() => onSelect && onSelect(s.key, s)}
        >
          <span className="ox-flow-no">{i + 1}</span>
          <span className="ox-flow-text"><strong>{s.title}</strong>{s.hint && <small>{s.hint}</small>}</span>
          {s.count !== undefined && s.count !== null && <span className="ox-flow-count">{s.count}</span>}
        </button>
      ))}
    </div>
  );
}
