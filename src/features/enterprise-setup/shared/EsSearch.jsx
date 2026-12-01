import React from "react";
import "./EsSearch.css";

/**
 * Compact in-table search used on every Enterprise Setup page.
 * Replaces the old toolbar (search + refresh + download).
 */
export default function EsSearch({ value, onChange, placeholder = "Search..." }) {
  return (
    <div className="es-tablebar">
      <label className="es-search">
        <svg className="es-search__icon" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M13.2 13.2 17 17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <input
          type="text"
          value={value || ""}
          placeholder={placeholder}
          onChange={(e) => onChange && onChange(e.target.value)}
          aria-label={placeholder}
        />
        {value ? (
          <button type="button" className="es-search__clear" onClick={() => onChange && onChange("")} aria-label="Clear search">
            &times;
          </button>
        ) : null}
      </label>
    </div>
  );
}
