import Table from "../../../../shared/components/SmartTable.jsx";

import React from "react";

import { Alert, Badge, Button, Card, Col, Form, Row } from "react-bootstrap";

import { Plus, Search, Wrench } from "react-bootstrap-icons";

import {
  Metrics,
  Panel,
  Distribution,
  Message,
} from "../../components/MaintenanceUI.jsx";

import { showDate } from "./viewHelpers.jsx";

export function StrategyOverview({
  dataReady,
  activeStrategies,
  activeMachines,
  access,
  currentStrategiesWithEvents,
  overviewRows,
  busy,
  openHistory,
  machineName,
  metricFor,
  counterFormat,
  counterByStrategy,
  triggerSummary,
  evaluate,
  evaluation,
}) {
  return (
    <>
      <Metrics
        items={[
          {
            label: "Active strategies",
            value: dataReady ? activeStrategies.length : undefined,
            tone: "ok",
          },
          {
            label: "Machines covered",
            value: dataReady ? activeMachines : undefined,
          },
          {
            label: "Strategies with due events",
            value:
              dataReady && access.report
                ? currentStrategiesWithEvents
                : undefined,
            tone: "info",
          },
        ]}
      />
      <div className="pm-command-grid">
        <section className="pm-command-main">
          <div className="pm-command-title">
            <div>
              <strong>Active machine strategies</strong>
            </div>
            <Badge bg="light" text="dark">
              {overviewRows.length} active
            </Badge>
          </div>
          <div className="pm-radar-list">
            {overviewRows.length === 0 ? (
              <div className="pm-empty">
                {busy ? "Loading..." : "No active strategies found."}
              </div>
            ) : (
              overviewRows.map((r) => (
                <button
                  type="button"
                  key={r.strategy_id}
                  className="pm-radar-row"
                  disabled={!access.report}
                  onClick={() => openHistory(r.strategy_id)}
                >
                  <div className="pm-machine-avatar">
                    <Wrench />
                  </div>
                  <div className="pm-radar-description">
                    <strong>{r.strategy_name}</strong>
                    <small>
                      {machineName(r.machine_id)} <span>·</span>{" "}
                      {r.trigger_type} <span>·</span> {r.frequencyLabel}
                    </small>
                  </div>
                  {["COUNT", "RUNTIME"].includes(r.trigger_type) ? (
                    <div className="pm-counter-compact">
                      {(() => {
                        const m = metricFor(r);
                        return !m.available ? (
                          <div className="pm-counter-unavailable">
                            <span>—</span>
                            <small>{m.label}</small>
                          </div>
                        ) : (
                          <>
                            <div className="pm-counter-numbers">
                              <span>
                                <small>Current</small>
                                <strong>
                                  {counterFormat(m.value, r.trigger_type)}
                                </strong>
                              </span>
                              <span>
                                <small>Next due</small>
                                <strong>
                                  {counterFormat(m.next, r.trigger_type)}
                                </strong>
                              </span>
                              <span>
                                <small>Remaining</small>
                                <strong>
                                  {counterFormat(m.remain, r.trigger_type)}{" "}
                                  {m.unit}
                                </strong>
                              </span>
                            </div>
                            <div className="pm-counter-meter">
                              <span style={{ width: `${m.pct}%` }} />
                            </div>
                            <small
                              className={
                                m.stale
                                  ? "pm-counter-status stale"
                                  : "pm-counter-status"
                              }
                            >
                              {m.label} ·{" "}
                              {showDate(
                                counterByStrategy.get(String(r.strategy_id))
                                  ?.sample_ts,
                              )}
                            </small>
                          </>
                        );
                      })()}
                    </div>
                  ) : (
                    <div className="pm-evidence-col">
                      <strong>
                        {r.eventCount} <small>events</small>
                      </strong>
                      <small>
                        {r.latest
                          ? `Latest ${showDate(r.latest.due_ts || r.latest.due_date)}`
                          : "No due event recorded"}
                      </small>
                    </div>
                  )}
                  {access.report && (
                    <span className="pm-radar-next">Due events →</span>
                  )}
                </button>
              ))
            )}
          </div>
        </section>
        <Panel title="Trigger coverage">
          <Distribution
            total={activeStrategies.length}
            items={triggerSummary.map(({ trigger, count }) => ({
              label: trigger,
              value: count,
              tone: "info",
            }))}
          />
          {access.execute && (
            <Button
              className="mt-3"
              variant="outline-secondary"
              disabled={busy}
              onClick={evaluate}
            >
              Evaluate calendar due
            </Button>
          )}
        </Panel>
      </div>
      {evaluation && (
        <Message>
          {evaluation.generated} due events generated.{" "}
          {evaluation.skipped?.length || 0} skipped.
        </Message>
      )}
    </>
  );
}

export function StrategyConfigurations({
  tab,
  setVisibility,
  visibility,
  search,
  setSearch,
  busy,
  canWrite,
  openAdd,
  list,
  machineName,
  startRevision,
  switchStatus,
  showPreview,
  preview,
  setPreview,
}) {
  return (
    <Card className="pm-card">
      <Card.Body>
        <div className="pm-table-title">
          <div>
            <h5>
              {tab === "strategy"
                ? "Strategy Configuration"
                : "Frequency Rules"}
            </h5>
          </div>
          <Button
            variant="outline-secondary"
            size="sm"
            onClick={() =>
              setVisibility(visibility === "active" ? "inactive" : "active")
            }
          >
            {visibility === "active"
              ? "Drafts and past revisions"
              : "Show active revisions"}
          </Button>
        </div>
        <div className="pm-toolbar mb-3">
          <div className="pm-search">
            <Search />
            <Form.Control
              placeholder="Search configurations..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Button
            className="pm-btn-primary"
            disabled={busy || !canWrite}
            onClick={() =>
              openAdd(tab === "strategy" ? "strategy" : "frequency")
            }
          >
            <Plus /> Add {tab === "strategy" ? "Strategy" : "Frequency"}
          </Button>
        </div>
        <div className="pm-table-wrap">
          <Table hover responsive className="pm-table">
            <thead>
              <tr>
                {(tab === "strategy"
                  ? [
                      "Code",
                      "Strategy",
                      "Machine",
                      "Trigger",
                      "Frequency",
                      "Revision",
                      "Status",
                      "Actions",
                    ]
                  : [
                      "Code",
                      "Trigger",
                      "Interval",
                      "Recurrence",
                      "Anchor",
                      "Revision",
                      "Status",
                      "Actions",
                    ]
                ).map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr>
                  <td className="pm-empty" colSpan={8}>
                    No matching configurations
                  </td>
                </tr>
              ) : (
                list.map((r, i) =>
                  tab === "strategy" ? (
                    <tr key={r.strategy_id || i}>
                      <td>
                        <b>{r.strategy_code}</b>
                      </td>
                      <td>{r.strategy_name}</td>
                      <td>{machineName(r.machine_id)}</td>
                      <td>{r.trigger_type}</td>
                      <td>
                        {r.frequency_value
                          ? `${r.frequency_value} ${r.frequency_unit || ""}`
                          : "—"}
                      </td>
                      <td>{r.version_no ?? "—"}</td>
                      <td>
                        <Badge bg={r.is_active ? "success" : "secondary"}>
                          {r.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td>
                        {canWrite && (
                          <div className="d-flex gap-2 flex-wrap">
                            <Button
                              size="sm"
                              variant="outline-secondary"
                              onClick={() => startRevision("strategy", r)}
                            >
                              Revision
                            </Button>
                            <Button
                              size="sm"
                              variant={
                                r.is_active
                                  ? "outline-danger"
                                  : "outline-success"
                              }
                              onClick={() =>
                                switchStatus(
                                  "strategy",
                                  r.strategy_id,
                                  r.is_active,
                                )
                              }
                            >
                              {r.is_active ? "Suspend" : "Activate"}
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : (
                    <tr key={r.frequency_id || i}>
                      <td>
                        <b>{r.frequency_code}</b>
                      </td>
                      <td>{r.trigger_type}</td>
                      <td>
                        {r.frequency_value} {r.frequency_unit}
                      </td>
                      <td>{r.recurrence_basis}</td>
                      <td>{showDate(r.anchor_ts)}</td>
                      <td>{r.version_no ?? "—"}</td>
                      <td>
                        <Badge bg={r.is_active ? "success" : "secondary"}>
                          {r.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td>
                        <div className="d-flex gap-2 flex-wrap">
                          <Button
                            size="sm"
                            variant="outline-primary"
                            onClick={() => showPreview(r)}
                          >
                            Preview
                          </Button>
                          {canWrite && (
                            <>
                              <Button
                                size="sm"
                                variant="outline-secondary"
                                onClick={() => startRevision("frequency", r)}
                              >
                                Revision
                              </Button>
                              <Button
                                size="sm"
                                variant={
                                  r.is_active
                                    ? "outline-danger"
                                    : "outline-success"
                                }
                                onClick={() =>
                                  switchStatus(
                                    "frequency",
                                    r.frequency_id,
                                    r.is_active,
                                  )
                                }
                              >
                                {r.is_active ? "Suspend" : "Activate"}
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ),
                )
              )}
            </tbody>
          </Table>
        </div>
        {preview && tab === "frequency" && (
          <Alert variant="info">
            <strong>Calendar preview: {preview.frequency_code}</strong>
            <div className="small">{preview.timezone_basis}</div>
            <div>
              {preview.occurrences?.map((x) => (
                <Badge key={x.ordinal} bg="light" text="dark" className="me-2">
                  #{x.ordinal} · {showDate(x.due_ts)}
                </Badge>
              ))}
            </div>
            <Button
              variant="outline-secondary"
              size="sm"
              onClick={() => setPreview(null)}
            >
              Close
            </Button>
          </Alert>
        )}
      </Card.Body>
    </Card>
  );
}

export function DueEventHistory({
  historyOpen,
  setHistoryOpen,
  setPage,
  detailId,
  setDetailId,
  machineFilter,
  setMachineFilter,
  machines,
  dateFrom,
  setDateFrom,
  dateTo,
  setDateTo,
  setSearch,
  search,
  historyRows,
  page,
  maxPage,
  historyPage,
  strategies,
  machineName,
}) {
  return (
    <Card className="pm-card">
      <Card.Body>
        <div className="pm-table-title">
          <div>
            <h5>Due-event evidence</h5>
            <small>
              Audit history is preserved. Default view shows only events from
              currently active strategy revisions.
            </small>
          </div>
          <Form.Check
            type="switch"
            id="pm-all-history"
            label="Include inactive history"
            checked={historyOpen}
            onChange={(e) => {
              setHistoryOpen(e.target.checked);
              setPage(1);
            }}
          />
        </div>
        {detailId && (
          <div className="pm-selected-filter">
            Viewing one strategy{" "}
            <Button
              variant="outline-secondary"
              size="sm"
              onClick={() => {
                setDetailId("");
                setPage(1);
              }}
            >
              Clear selection
            </Button>
          </div>
        )}
        <div className="pm-filters">
          <Row className="g-2 align-items-end">
            <Col md={3}>
              <Form.Label>Machine</Form.Label>
              <Form.Select
                value={machineFilter}
                onChange={(e) => {
                  setMachineFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All machines</option>
                {machines.map((m) => (
                  <option key={m.machine_id} value={m.machine_id}>
                    {m.machine_name}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={3}>
              <Form.Label>From date</Form.Label>
              <Form.Control
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
              />
            </Col>
            <Col md={3}>
              <Form.Label>To date</Form.Label>
              <Form.Control
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
              />
            </Col>
            <Col md={3}>
              <Button
                variant="outline-secondary"
                onClick={() => {
                  setMachineFilter("");
                  setDateFrom("");
                  setDateTo("");
                  setSearch("");
                  setPage(1);
                }}
              >
                Reset filters
              </Button>
            </Col>
          </Row>
        </div>
        <div className="pm-toolbar mt-3 mb-2">
          <div className="pm-search">
            <Search />
            <Form.Control
              placeholder="Search due evidence"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <small>
            {historyRows.length} matching records · page{" "}
            {Math.min(page, maxPage)} / {maxPage}
          </small>
        </div>
        <div className="pm-table-wrap">
          <Table hover responsive className="pm-table">
            <thead>
              <tr>
                <th>Maintenance strategy</th>
                <th>Machine</th>
                <th>Trigger</th>
                <th>Due date</th>
                <th>Event</th>
              </tr>
            </thead>
            <tbody>
              {historyPage.length ? (
                historyPage.map((r, i) => {
                  const strategyRef = strategies.find(
                    (s) => String(s.strategy_id) === String(r.strategy_id),
                  );
                  return (
                    <tr key={r.due_event_id || r.occurrence_key || i}>
                      <td>
                        <strong>
                          {r.strategy_name ||
                            strategyRef?.strategy_name ||
                            r.strategy_code ||
                            "PM strategy"}
                        </strong>
                      </td>
                      <td>{machineName(r.machine_id)}</td>
                      <td>
                        <Badge bg="light" text="dark">
                          {strategyRef?.trigger_type || "—"}
                        </Badge>
                      </td>
                      <td>{showDate(r.due_ts || r.due_date)}</td>
                      <td>{r.event_status || r.status || "Recorded"}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="pm-empty">
                    No matching due records
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </div>
        <div className="pm-pager">
          <small>
            Showing {historyPage.length} of {historyRows.length} loaded matches
          </small>
          <div>
            <Button
              size="sm"
              variant="outline-secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Previous
            </Button>
            <span>
              {Math.min(page, maxPage)} / {maxPage}
            </span>
            <Button
              size="sm"
              variant="outline-secondary"
              disabled={page >= maxPage}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card.Body>
    </Card>
  );
}
