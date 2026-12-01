import React from "react";
import { Badge, Card, Col, Form } from "react-bootstrap";
import { useQuery } from "@tanstack/react-query";
import api from "../../../../shared/api/client.js";
import { rowsFromBreakdownResponse } from "../api/breakdownManagement.service.js";

export const VIEW_RUNTIME = "RUNTIME";
export const VIEW_REASON = "REASON";
export const VIEW_TECHNICIAN = "TECHNICIAN";
export const VIEW_ESCALATION = "ESCALATION";
export const VIEW_REPORT = "REPORT";
export const localDate = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
export const localDateTime = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
export const emptyFilters = {
  company_id: "",
  plant_id: "",
  line_id: "",
  machine_id: "",
  shift_id: "",
  breakdown_reason_id: "",
  technician_id: "",
  status: "",
  business_date: "",
  from_date: "",
  to_date: "",
  limit: 100,
  offset: 0,
};
export const breakdownInitial = {
  company_id: "",
  plant_id: "",
  line_id: "",
  machine_id: "",
  shift_id: "",
  business_date: localDate(),
  breakdown_start_ts: localDateTime(),
  breakdown_end_ts: "",
  breakdown_reason_id: "",
  status: "OPEN",
  breakdown_location: "",
  breakdown_reason_detail: "",
  problem_area: "",
  physical_phenomenon: "",
  action_taken: "",
  root_cause: "",
  technician_id: "",
  responsibility: "",
  remark: "",
  priority: "HIGH",
  severity: "MAJOR",
  source_system: "OPERATEX_UI",
};
export const reasonInitial = {
  company_id: "",
  reason_code: "",
  reason_name: "",
  category: "MECHANICAL",
  description: "",
  is_planned: false,
  affects_availability: true,
  default_priority: "HIGH",
  default_severity: "MAJOR",
  status: "ACTIVE",
};
export const technicianInitial = {
  company_id: "",
  plant_id: "",
  technician_code: "",
  technician_name: "",
  skill_category: "MECHANICAL",
  responsibility: "",
  mobile_no: "",
  email: "",
  escalation_rank: 1,
  status: "ACTIVE",
};
export const escalationInitial = {
  company_id: "",
  plant_id: "",
  line_id: "",
  machine_id: "",
  breakdown_reason_id: "",
  severity: "MAJOR",
  escalation_level: 1,
  threshold_min: 15,
  repeat_interval_min: 30,
  technician_id: "",
  responsibility: "",
  notification_channels: ["IN_APP"],
  threshold_basis: "BREAKDOWN_START",
  is_active: true,
};
export const actionInitial = {
  action: "ACKNOWLEDGE",
  technician_id: "",
  responsibility: "",
  diagnosis: "",
  action_taken: "",
  root_cause: "",
  restored_ts: "",
  production_resumed_ts: "",
  breakdown_end_ts: "",
  reason: "",
  remark: "",
};
export const loadFilters = (maintenanceRoute) => {
  const filterKey = maintenanceRoute
    ? "operatex.breakdown-maintenance.filters.v2"
    : "operatex.breakdown-management.filters.v1";
  const defaults = {
    ...emptyFilters,
    business_date: maintenanceRoute ? "" : localDate(),
  };
  if (typeof window === "undefined") return { ...defaults };
  try {
    return {
      ...defaults,
      ...JSON.parse(window.localStorage.getItem(filterKey) || "{}"),
    };
  } catch (_) {
    return { ...defaults };
  }
};
export const hasValue = (value) =>
  value !== undefined && value !== null && value !== "";
export const same = (a, b) => String(a ?? "") === String(b ?? "");
export const safe = (value) => (hasValue(value) ? String(value) : "-");
export const toIso = (value) => {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
};
export const asRows = (value, keys = []) =>
  rowsFromBreakdownResponse(value, keys);
export const errorText = (error) => {
  const data = error?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length) {
    return data.errors.map((item) => item?.message || item).join(" | ");
  }
  return data?.message || error?.message || "Request failed.";
};
export const displayDateTime = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
};
export const displayDuration = (seconds) => {
  const value = Math.max(0, Number(seconds || 0));
  const days = Math.floor(value / 86400);
  const hours = Math.floor((value % 86400) / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  const secs = Math.floor(value % 60);
  return [
    days && `${days}d`,
    hours && `${hours}h`,
    minutes && `${minutes}m`,
    `${secs}s`,
  ]
    .filter(Boolean)
    .join(" ");
};
export const useLookup = (key, url, keys) =>
  useQuery({
    queryKey: ["breakdown-management", "lookup", key],
    queryFn: async () => asRows(await api.get(url), keys),
    staleTime: 60000,
  });
export const idOf = (row, key) => row?.[key] ?? "";
export const labelOf = (row, name, code, id) =>
  row?.[name] ?? row?.[code] ?? row?.[id] ?? "-";
export function Field({ label, required, as = "input", children, ...props }) {
  return (
    <Form.Group>
      <Form.Label className="bd-label">
        {label}
        {required && <span className="bd-required"> *</span>}
      </Form.Label>
      {as === "select" ? (
        <Form.Select required={required} {...props}>
          {children}
        </Form.Select>
      ) : as === "textarea" ? (
        <Form.Control as="textarea" rows={2} required={required} {...props} />
      ) : (
        <Form.Control required={required} {...props} />
      )}
    </Form.Group>
  );
}
export function StateBadge({ value }) {
  const upper = String(value || "OPEN").toUpperCase();
  const bg =
    upper === "CLOSED" || upper === "ACTIVE"
      ? "success"
      : upper === "OPEN" || upper === "CRITICAL"
        ? "danger"
        : "warning";
  return (
    <Badge bg={bg} className="bd-badge">
      {upper}
    </Badge>
  );
}
export function SummaryCard({ icon: Icon, value, label, tone = "purple" }) {
  return (
    <Card className="bd-summary-card h-100">
      <Card.Body className="d-flex align-items-center gap-3">
        <span className={`bd-summary-icon ${tone}`}>
          <Icon />
        </span>
        <div>
          <strong>{value}</strong>
          <small>{label}</small>
        </div>
      </Card.Body>
    </Card>
  );
}
export function ScopeFields({
  form,
  setForm,
  lookups,
  includeShift = false,
  optional = false,
  companyRequired = false,
}) {
  const plants = lookups.plants.filter(
    (row) =>
      !form.company_id ||
      !row.company_id ||
      same(row.company_id, form.company_id),
  );
  const lines = lookups.lines.filter(
    (row) =>
      !form.plant_id || !row.plant_id || same(row.plant_id, form.plant_id),
  );
  const machines = lookups.machines.filter(
    (row) => !form.line_id || !row.line_id || same(row.line_id, form.line_id),
  );
  const set = (key, value, clear = []) =>
    setForm((old) => ({
      ...old,
      [key]: value,
      ...Object.fromEntries(clear.map((name) => [name, ""])),
    }));
  return (
    <>
      <Col md={6} lg={3}>
        <Field
          label="Company"
          as="select"
          required={companyRequired || !optional}
          value={form.company_id}
          onChange={(e) =>
            set("company_id", e.target.value, [
              "plant_id",
              "line_id",
              "machine_id",
            ])
          }
        >
          <option value="">
            {optional && !companyRequired ? "All companies" : "Select company"}
          </option>
          {lookups.companies.map((row) => (
            <option
              key={idOf(row, "company_id")}
              value={idOf(row, "company_id")}
            >
              {labelOf(row, "company_name", "company_code", "company_id")}
            </option>
          ))}
        </Field>
      </Col>
      <Col md={6} lg={3}>
        <Field
          label="Plant"
          as="select"
          required={!optional}
          value={form.plant_id}
          onChange={(e) =>
            set("plant_id", e.target.value, ["line_id", "machine_id"])
          }
        >
          <option value="">{optional ? "All plants" : "Select plant"}</option>
          {plants.map((row) => (
            <option
              key={idOf(row, "plant_id") || idOf(row, "shop_id")}
              value={idOf(row, "plant_id") || idOf(row, "shop_id")}
            >
              {labelOf(row, "plant_name", "plant_code", "plant_id")}
            </option>
          ))}
        </Field>
      </Col>
      <Col md={6} lg={3}>
        <Field
          label="Line"
          as="select"
          required={!optional}
          value={form.line_id}
          onChange={(e) => set("line_id", e.target.value, ["machine_id"])}
        >
          <option value="">{optional ? "All lines" : "Select line"}</option>
          {lines.map((row) => (
            <option key={idOf(row, "line_id")} value={idOf(row, "line_id")}>
              {labelOf(row, "line_name", "line_code", "line_id")}
            </option>
          ))}
        </Field>
      </Col>
      <Col md={6} lg={3}>
        <Field
          label="Machine"
          as="select"
          required={!optional}
          value={form.machine_id}
          onChange={(e) => set("machine_id", e.target.value)}
        >
          <option value="">
            {optional ? "All machines" : "Select machine"}
          </option>
          {machines.map((row) => (
            <option
              key={idOf(row, "machine_id")}
              value={idOf(row, "machine_id")}
            >
              {labelOf(row, "machine_name", "machine_code", "machine_id")}
            </option>
          ))}
        </Field>
      </Col>
      {includeShift && (
        <Col md={6} lg={3}>
          <Field
            label="Shift No."
            as="select"
            required
            value={form.shift_id}
            onChange={(e) => set("shift_id", e.target.value)}
          >
            <option value="">Select shift</option>
            {lookups.shifts.map((row) => (
              <option key={row.shift_id} value={row.shift_id}>
                {row.shift_name || `Shift ${row.shift_no || row.shift_id}`}
              </option>
            ))}
          </Field>
        </Col>
      )}
    </>
  );
}
export const actionFields = {
  ACKNOWLEDGE: [],
  ASSIGN_TECHNICIAN: ["technician_id", "responsibility"],
  START_REPAIR: [],
  ADD_DIAGNOSIS: ["diagnosis"],
  ADD_ACTION: ["action_taken"],
  ADD_ROOT_CAUSE: ["root_cause"],
  RESTORE_MACHINE: ["restored_ts"],
  VERIFY_PRODUCTION: ["production_resumed_ts"],
  CLOSE_BREAKDOWN: ["breakdown_end_ts"],
  ESCALATE: [],
  REOPEN_BREAKDOWN: ["reason"],
};
export const breakdownWorkflowSteps = [
  {
    action: "ACKNOWLEDGE",
    label: "Acknowledge",
    shortLabel: "Acknowledge",
  },
  {
    action: "ASSIGN_TECHNICIAN",
    label: "Assign Technician",
    shortLabel: "Assign",
  },
  {
    action: "START_REPAIR",
    label: "Start Repair",
    shortLabel: "Repair",
  },
  {
    action: "ADD_DIAGNOSIS",
    label: "Diagnosis",
    shortLabel: "Diagnosis",
  },
  {
    action: "ADD_ACTION",
    label: "Action Taken",
    shortLabel: "Action",
  },
  {
    action: "ADD_ROOT_CAUSE",
    label: "Root Cause",
    shortLabel: "Root Cause",
  },
  {
    action: "RESTORE_MACHINE",
    label: "Restore Machine",
    shortLabel: "Restore",
  },
  {
    action: "VERIFY_PRODUCTION",
    label: "Verify Production",
    shortLabel: "Verify",
  },
  {
    action: "CLOSE_BREAKDOWN",
    label: "Close Breakdown",
    shortLabel: "Close",
  },
];
