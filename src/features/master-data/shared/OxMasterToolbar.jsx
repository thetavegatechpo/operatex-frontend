import React from "react";
import { Search, ArrowClockwise, FileEarmarkText, Download } from "react-bootstrap-icons";
import "../OperateXMasterUnified.css";

/** Shared Enterprise Setup-style filter and report bar. Existing callbacks remain intact. */
export default function OxMasterToolbar({ searchText = "", onSearch, status = "ALL", onStatusChange, onRefresh, onReport, onExport, placeholder = "Search records...", statusOptions }) {
  const options = statusOptions || [
    { value: "ALL", label: "All" },
    { value: "ACTIVE", label: "Active" },
    { value: "INACTIVE", label: "Inactive" },
    { value: "SUSPENDED", label: "Suspended" },
    { value: "RETIRED", label: "Retired" },
  ];
  return <section className="ox-master-tablebar" aria-label="Record filters and actions">
    <div className="ox-master-status-tabs" role="group" aria-label="Filter by status">
      {options.map(item => <button key={item.value} type="button" className={status === item.value ? "is-selected" : ""} onClick={() => onStatusChange?.(item.value)} aria-pressed={status === item.value}>{item.label}</button>)}
    </div>
    <div className="ox-master-table-tools">
      <label className="ox-master-search"><Search aria-hidden="true" /><input aria-label="Search records" value={searchText ?? ""} onChange={e => onSearch?.(e.target.value)} placeholder={placeholder}/></label>
      {onRefresh && <button type="button" className="ox-master-icon-action" onClick={onRefresh} title="Refresh" aria-label="Refresh"><ArrowClockwise /></button>}
      {onReport && <button type="button" className="ox-master-secondary-action" onClick={onReport}><FileEarmarkText /> <span>Report</span></button>}
      {onExport && <button type="button" className="ox-master-icon-action" onClick={onExport} title="Export" aria-label="Export"><Download /></button>}
    </div>
  </section>;
}
