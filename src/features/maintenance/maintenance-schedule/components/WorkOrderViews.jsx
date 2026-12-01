import React from "react";
import { Btn, Grid, Pill } from "../../../../shared/ui/Kit.jsx";
import {
  Panel,
  Status,
  statusLabel,
  surfaceTone,
} from "../../components/MaintenanceUI.jsx";
import { dateWeekday, dateHeading } from "./calendarLabels.js";
import {
  dueStatus,
  plantDateTime,
  plantDay,
  shiftDay,
  technicianName,
} from "./workOrderModel.js";
import { PAGE_SIZE } from "../hooks/useScheduleData.js";

export function WorkOrderStatus({ order }) {
  const due = dueStatus(order);
  return (
    <div className="mnt-row mnt-status-pair">
      <Status value={order.status} />
      {due && (
        <Pill tone={surfaceTone(due)}>
          {due === "DUE" ? "Due today" : statusLabel(due)}
        </Pill>
      )}
    </div>
  );
}

export function WorkOrdersGrid({ rows, technicians, loading, onOpen }) {
  const columns = [
    {
      key: "strategy_name",
      label: "Work order",
      render: (row) => (
        <div className="kit-main">
          <b>{row.strategy_name}</b>
          <small>{row.machine_name || "Machine unavailable"}</small>
        </div>
      ),
    },
    {
      key: "due_date",
      label: "Scheduled",
      render: (row) => plantDateTime(row.due_date),
    },
    { key: "checksheet_name", label: "Checksheet" },
    {
      key: "assigned_to",
      label: "Technician",
      render: (row) => technicianName(row, technicians),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <WorkOrderStatus order={row} />,
    },
  ];
  return (
    <Grid
      columns={columns}
      rows={rows}
      rowKey="maintenance_id"
      loading={loading}
      empty="No work orders match this view."
      actions={(row) => (
        <Btn onClick={() => onOpen(row)}>
          {["COMPLETED", "CANCELLED"].includes(row.status)
            ? "View history"
            : "Open work order"}
        </Btn>
      )}
    />
  );
}

export function WorkOrderCalendar({
  start,
  day,
  onDay,
  rows,
  technicians,
  loading,
  onOpen,
}) {
  const dates = Array.from({ length: 7 }, (_, index) => shiftDay(start, index));
  const today = plantDay();
  const daily = rows.filter((order) => plantDay(order.due_date) === day);
  return (
    <>
      <Panel
        title="Weekly calendar"
        actions={
          <div className="mnt-row">
            <Btn
              aria-label="Previous week"
              onClick={() => onDay(shiftDay(day, -7))}
            >
              ‹
            </Btn>
            <Btn onClick={() => onDay(today)}>Today</Btn>
            <Btn aria-label="Next week" onClick={() => onDay(shiftDay(day, 7))}>
              ›
            </Btn>
          </div>
        }
      >
        <div className="mnt-week" aria-label="Select a scheduled day">
          {dates.map((date) => {
            const orders = rows.filter(
              (order) => plantDay(order.due_date) === date,
            );
            const overdue = orders.filter(
              (order) => dueStatus(order) === "OVERDUE",
            ).length;
            return (
              <button
                type="button"
                key={date}
                onClick={() => onDay(date)}
                aria-pressed={day === date}
              >
                <span>{dateWeekday(date)}</span>
                <b>{Number(date.slice(-2))}</b>
                <small>{loading ? "—" : `${orders.length} jobs`}</small>
                {overdue > 0 && (
                  <small className="mnt-late">{overdue} late</small>
                )}
              </button>
            );
          })}
        </div>
      </Panel>
      <Panel title={dateHeading(day)}>
        <WorkOrdersGrid
          rows={daily}
          technicians={technicians}
          loading={loading}
          onOpen={onOpen}
        />
      </Panel>
    </>
  );
}

export function WorkOrderFilters({ value, onChange, machines, management }) {
  const change = (key, event) =>
    onChange({ ...value, [key]: event.target.value });
  return (
    <div className="mnt-fields">
      <label className="mnt-field">
        Schedule
        <select value={value.period} onChange={(e) => change("period", e)}>
          <option value="DUE">Due now and overdue</option>
          <option value="TODAY">Today</option>
          <option value="OVERDUE">Overdue</option>
          <option value="UPCOMING">Upcoming</option>
          <option value="ALL">All dates</option>
        </select>
      </label>
      {management && (
        <>
          <label className="mnt-field">
            Machine
            <select
              value={value.machine_id}
              onChange={(e) => change("machine_id", e)}
            >
              <option value="">All machines</option>
              {machines.map((row) => (
                <option key={row.machine_id} value={row.machine_id}>
                  {row.machine_name}
                </option>
              ))}
            </select>
          </label>
          <label className="mnt-field">
            Work status
            <select value={value.status} onChange={(e) => change("status", e)}>
              <option value="">All statuses</option>
              {[
                "PENDING",
                "IN_PROGRESS",
                "AWAITING_APPROVAL",
                "COMPLETED",
                "CANCELLED",
              ].map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </select>
          </label>
          <label className="mnt-field">
            Frequency
            <select
              value={value.frequency}
              onChange={(e) => change("frequency", e)}
            >
              {Object.entries({
                ALL: "All frequencies",
                DAY: "Daily",
                WEEK: "Weekly",
                MONTH: "Monthly",
                HOUR: "Runtime",
                CYCLE: "Cycles",
              }).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
    </div>
  );
}

export function WorkOrderPagination({ page, rows, loading, onChange }) {
  return (
    <div className="mnt-panel-head mnt-page-controls">
      <span>
        Page {page} · {rows.length} work orders
      </span>
      <div className="mnt-row">
        <Btn disabled={page <= 1 || loading} onClick={() => onChange(page - 1)}>
          Previous
        </Btn>
        <Btn
          disabled={rows.length < PAGE_SIZE || loading}
          onClick={() => onChange(page + 1)}
        >
          Next
        </Btn>
      </div>
    </div>
  );
}
