import React from "react";

import { Button, Col, Form, Row, Spinner, Table } from "react-bootstrap";

import { Download, Plus, Search } from "react-bootstrap-icons";

import {
  VIEW_RUNTIME,
  Field,
  emptyFilters,
  VIEW_REPORT,
  safe,
  displayDateTime,
  displayDuration,
  StateBadge,
} from "./BreakdownFields.jsx";

export function BreakdownTickets({
  view,
  filters,
  setFilter,
  lookups,
  plants,
  lines,
  machines,
  search,
  setSearch,
  setFilters,
  download,
  runtimeQ,
  reportQ,
  visibleRows,
  setTicketId,
}) {
  return (
    <>
      <div className="bd-live-note">
        {view === VIEW_RUNTIME
          ? "Live tickets refresh automatically every 10 seconds. Use Open ticket to follow the complete repair workflow."
          : "Report uses the selected date and scope filters and can be exported to CSV."}
      </div>
      <div className="bd-filter">
        <Row className="g-2">
          <Col md={4} lg={2}>
            <Field
              label="Company"
              as="select"
              value={filters.company_id}
              onChange={(e) =>
                setFilter("company_id", e.target.value, [
                  "plant_id",
                  "line_id",
                  "machine_id",
                ])
              }
            >
              <option value="">All</option>
              {lookups.companies.map((row) => (
                <option key={row.company_id} value={row.company_id}>
                  {row.company_name || row.company_code}
                </option>
              ))}
            </Field>
          </Col>
          <Col md={4} lg={2}>
            <Field
              label="Plant"
              as="select"
              value={filters.plant_id}
              onChange={(e) =>
                setFilter("plant_id", e.target.value, ["line_id", "machine_id"])
              }
            >
              <option value="">All</option>
              {plants.map((row) => (
                <option
                  key={row.plant_id || row.shop_id}
                  value={row.plant_id || row.shop_id}
                >
                  {row.plant_name || row.shop_name}
                </option>
              ))}
            </Field>
          </Col>
          <Col md={4} lg={2}>
            <Field
              label="Line"
              as="select"
              value={filters.line_id}
              onChange={(e) =>
                setFilter("line_id", e.target.value, ["machine_id"])
              }
            >
              <option value="">All</option>
              {lines.map((row) => (
                <option key={row.line_id} value={row.line_id}>
                  {row.line_name || row.line_code}
                </option>
              ))}
            </Field>
          </Col>
          <Col md={4} lg={2}>
            <Field
              label="Machine"
              as="select"
              value={filters.machine_id}
              onChange={(e) => setFilter("machine_id", e.target.value)}
            >
              <option value="">All</option>
              {machines.map((row) => (
                <option key={row.machine_id} value={row.machine_id}>
                  {row.machine_name || row.machine_code}
                </option>
              ))}
            </Field>
          </Col>
          <Col md={4} lg={2}>
            <Field
              label="Status"
              as="select"
              value={filters.status}
              onChange={(e) => setFilter("status", e.target.value)}
            >
              <option value="">All</option>
              <option>OPEN</option>
              <option>CLOSED</option>
            </Field>
          </Col>
          <Col md={4} lg={2}>
            <Field
              label="Business Date"
              type="date"
              value={filters.business_date}
              onChange={(e) => setFilter("business_date", e.target.value)}
            />
          </Col>
          <Col md={6} lg={3}>
            <div className="bd-search">
              <Search />
              <Form.Control
                placeholder="Search visible tickets"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </Col>
          <Col md={6} lg={3} className="d-flex align-items-end gap-2">
            <Button
              variant="outline-primary"
              className="w-100"
              onClick={() => setFilters({ ...emptyFilters })}
            >
              Reset Filters
            </Button>
            {view === VIEW_REPORT && (
              <Button variant="outline-primary" onClick={download}>
                <Download />
              </Button>
            )}
          </Col>
        </Row>
      </div>
      <div className="table-responsive">
        <Table hover className="bd-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Machine</th>
              <th>Shift</th>
              <th>Start</th>
              <th>Duration</th>
              <th>Reason</th>
              <th>Location</th>
              <th>Technician</th>
              <th>Severity</th>
              <th>Status</th>
              <th>Activities</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {(runtimeQ.isLoading || reportQ.isLoading) && (
              <tr>
                <td colSpan="12" className="text-center p-5">
                  <Spinner animation="border" />
                </td>
              </tr>
            )}
            {!visibleRows.length &&
              !(runtimeQ.isLoading || reportQ.isLoading) && (
                <tr>
                  <td colSpan="12" className="text-center text-muted p-5">
                    No breakdown record found.
                  </td>
                </tr>
              )}
            {visibleRows.map((row) => (
              <tr key={row.breakdown_event_id}>
                <td>{safe(String(row.business_date || "").slice(0, 10))}</td>
                <td>
                  <strong>{row.machine_name || row.machine_code}</strong>
                </td>
                <td>{row.shift_name || "—"}</td>
                <td>{displayDateTime(row.breakdown_start_ts)}</td>
                <td>{displayDuration(row.duration_sec)}</td>
                <td>{row.reason_name}</td>
                <td>{row.breakdown_location}</td>
                <td>{row.technician_name}</td>
                <td>
                  <StateBadge value={row.severity} />
                </td>
                <td>
                  <StateBadge value={row.status} />
                </td>
                <td>{row.activity_count ?? "-"}</td>
                <td>
                  <Button
                    size="sm"
                    variant="outline-primary"
                    onClick={() => setTicketId(row.breakdown_event_id)}
                  >
                    Open ticket
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </>
  );
}

export function BreakdownReasonMaster({
  search,
  setSearch,
  setMasterType,
  filteredReasons,
  mutation,
}) {
  return (
    <>
      <div className="bd-toolbar">
        <div className="bd-search">
          <Search />
          <Form.Control
            placeholder="Search reasons"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button className="bd-primary" onClick={() => setMasterType("reason")}>
          <Plus /> Add Reason
        </Button>
      </div>
      <div className="table-responsive">
        <Table hover className="bd-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Name</th>
              <th>Category</th>
              <th>Priority</th>
              <th>Severity</th>
              <th>Planned</th>
              <th>Availability</th>
              <th>Version</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredReasons.map((row) => (
              <tr key={row.breakdown_reason_id}>
                <td>{row.reason_code}</td>
                <td>{row.reason_name}</td>
                <td>{row.category}</td>
                <td>{row.default_priority}</td>
                <td>{row.default_severity}</td>
                <td>{row.is_planned ? "Yes" : "No"}</td>
                <td>{row.affects_availability ? "Yes" : "No"}</td>
                <td>v{row.version_no}</td>
                <td>
                  <StateBadge value={row.status} />
                </td>
                <td>
                  <Button
                    size="sm"
                    variant="outline-danger"
                    disabled={row.status === "INACTIVE"}
                    onClick={() =>
                      mutation.mutate({
                        kind: "deactivate-master",
                        type: "reason",
                        id: row.breakdown_reason_id,
                      })
                    }
                  >
                    Deactivate
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </>
  );
}

export function TechnicianMaster({
  search,
  setSearch,
  setMasterType,
  filteredTechs,
  mutation,
}) {
  return (
    <>
      <div className="bd-toolbar">
        <div className="bd-search">
          <Search />
          <Form.Control
            placeholder="Search technicians"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button
          className="bd-primary"
          onClick={() => setMasterType("technician")}
        >
          <Plus /> Add Technician
        </Button>
      </div>
      <div className="table-responsive">
        <Table hover className="bd-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Name</th>
              <th>Plant</th>
              <th>Skill</th>
              <th>Responsibility</th>
              <th>Contact</th>
              <th>Rank</th>
              <th>Version</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredTechs.map((row) => (
              <tr key={row.technician_id}>
                <td>{row.technician_code}</td>
                <td>{row.technician_name}</td>
                <td>{row.plant_name || "All"}</td>
                <td>{row.skill_category}</td>
                <td>{row.responsibility}</td>
                <td>{row.mobile_no || row.email || "-"}</td>
                <td>{row.escalation_rank}</td>
                <td>v{row.version_no}</td>
                <td>
                  <StateBadge value={row.status} />
                </td>
                <td>
                  <Button
                    size="sm"
                    variant="outline-danger"
                    disabled={row.status === "INACTIVE"}
                    onClick={() =>
                      mutation.mutate({
                        kind: "deactivate-master",
                        type: "technician",
                        id: row.technician_id,
                      })
                    }
                  >
                    Deactivate
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </>
  );
}

export function EscalationRules({ setShowEscalation, configRows, mutation }) {
  return (
    <>
      <div className="bd-toolbar">
        <span className="text-muted">
          Dynamic threshold rules are resolved from the most specific scope.
        </span>
        <Button className="bd-primary" onClick={() => setShowEscalation(true)}>
          <Plus /> Add Escalation Rule
        </Button>
      </div>
      <div className="table-responsive">
        <Table hover className="bd-table">
          <thead>
            <tr>
              <th>Scope</th>
              <th>Reason</th>
              <th>Severity</th>
              <th>Level</th>
              <th>Threshold</th>
              <th>Repeat</th>
              <th>Basis</th>
              <th>Technician</th>
              <th>Channels</th>
              <th>Version</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {configRows.map((row) => (
              <tr key={row.escalation_config_id}>
                <td>
                  {row.machine_name ||
                    row.line_name ||
                    row.plant_name ||
                    row.company_name}
                </td>
                <td>{row.reason_name || "All"}</td>
                <td>{row.severity}</td>
                <td>{row.escalation_level}</td>
                <td>{row.threshold_min} min</td>
                <td>
                  {row.repeat_interval_min
                    ? `${row.repeat_interval_min} min`
                    : "Once"}
                </td>
                <td>{row.rule_config?.basis || "BREAKDOWN_START"}</td>
                <td>{row.technician_name || row.responsibility}</td>
                <td>{(row.notification_channels || []).join(", ")}</td>
                <td>v{row.version_no}</td>
                <td>
                  <Button
                    size="sm"
                    variant="outline-danger"
                    disabled={!row.is_active}
                    onClick={() =>
                      mutation.mutate({
                        kind: "deactivate-config",
                        id: row.escalation_config_id,
                      })
                    }
                  >
                    Deactivate
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </>
  );
}
