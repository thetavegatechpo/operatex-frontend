import React, { useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Form,
  Modal,
  Row,
  Spinner,
} from "react-bootstrap";
import {
  same,
  actionInitial,
  actionFields,
  breakdownWorkflowSteps,
  localDateTime,
  toIso,
  displayDateTime,
  displayDuration,
  safe,
  Field,
} from "./BreakdownFields.jsx";

export function TicketModal({
  maintenanceRoute,
  show,
  onHide,
  ticket,
  technicians,
  onAction,
  busy,
}) {
  const breakdown = ticket?.breakdown || ticket || {};

  const activities = ticket?.activities || [];

  // ============================================================
  // TECHNICIAN SCOPE
  // ============================================================

  const scopedTechnicians = technicians.filter(
    (row) =>
      !breakdown.company_id || same(row.company_id, breakdown.company_id),
  );

  // ============================================================
  // FORM STATE
  // ============================================================

  const [form, setForm] = useState({
    ...actionInitial,
    action: "ACKNOWLEDGE",
  });

  // ============================================================
  // SELECTED MANUAL STEP
  // ============================================================

  const [currentStep, setCurrentStep] = useState(0);

  // Local submit guard prevents repeated clicks while the action
  // request is running.
  const [submitting, setSubmitting] = useState(false);

  // ============================================================
  // RESET WHEN TICKET OPENS / CHANGES
  // ============================================================

  useEffect(() => {
    if (!show) {
      return;
    }

    setCurrentStep(0);

    setForm({
      ...actionInitial,

      action:
        String(breakdown.status || "").toUpperCase() === "CLOSED"
          ? "REOPEN_BREAKDOWN"
          : "ACKNOWLEDGE",

      technician_id: breakdown.technician_id || "",

      responsibility: breakdown.responsibility || "",
    });
  }, [show, breakdown.breakdown_event_id]);

  // ============================================================
  // CLOSED STATUS
  // ============================================================

  const isClosed = String(breakdown.status || "").toUpperCase() === "CLOSED";

  // ============================================================
  // CURRENT ACTION FIELDS
  // ============================================================

  const fields = actionFields[form.action] || [];

  // ============================================================
  // SELECT WORKFLOW STEP
  //
  // IMPORTANT:
  // Selecting a step DOES NOT execute anything.
  // User manually decides which step should be opened.
  // ============================================================

  const selectStep = (index) => {
    if (index < 0 || index >= breakdownWorkflowSteps.length) {
      return;
    }

    const step = breakdownWorkflowSteps[index];

    setCurrentStep(index);

    setForm((old) => {
      const next = {
        ...old,
        action: step.action,
      };

      // --------------------------------------------
      // Give time-based actions current timestamp
      // only when field is still blank.
      // --------------------------------------------

      if (step.action === "RESTORE_MACHINE" && !next.restored_ts) {
        next.restored_ts = localDateTime();
      }

      if (step.action === "VERIFY_PRODUCTION" && !next.production_resumed_ts) {
        next.production_resumed_ts = localDateTime();
      }

      if (step.action === "CLOSE_BREAKDOWN" && !next.breakdown_end_ts) {
        next.breakdown_end_ts = localDateTime();
      }

      return next;
    });
  };

  // ============================================================
  // PREVIOUS STEP
  // ============================================================

  const previousStep = () => {
    if (currentStep <= 0) {
      return;
    }

    selectStep(currentStep - 1);
  };

  // ============================================================
  // NEXT STEP
  //
  // Manual navigation only.
  // Does NOT call backend.
  // ============================================================

  const nextStep = () => {
    if (currentStep >= breakdownWorkflowSteps.length - 1) {
      return;
    }

    selectStep(currentStep + 1);
  };

  // ============================================================
  // ESCALATE
  //
  // Escalation stays available without making it part of the
  // normal repair -> close workflow.
  // ============================================================

  const selectEscalate = () => {
    setForm((old) => ({
      ...old,
      action: "ESCALATE",
    }));
  };

  // ============================================================
  // REOPEN
  // ============================================================

  const selectReopen = () => {
    setForm((old) => ({
      ...old,
      action: "REOPEN_BREAKDOWN",
      reason: "",
    }));
  };

  // ============================================================
  // SUBMIT CURRENT STEP
  //
  // After the backend save succeeds, automatically select the
  // next workflow step. Previous / Next buttons still work.
  // ============================================================

  const submit = async (event) => {
    event.preventDefault();

    if (!breakdown.breakdown_event_id || busy || submitting) {
      return;
    }

    const submittedAction = form.action;

    if (submittedAction === "CLOSE_BREAKDOWN" && !maintenanceRoute) {
      // Fail closed: backend approval permission and audit must be implemented first.
      window.alert(
        "Closure approval is not configured. An authorized maintenance reviewer must approve closure through a permission-checked backend workflow.",
      );
      return;
    }

    const data = {
      action: submittedAction,

      breakdown_event_id: breakdown.breakdown_event_id,

      expected_version: Number(breakdown.version_no),

      remark: form.remark,
    };

    fields.forEach((field) => {
      data[field] = field.endsWith("_ts") ? toIso(form[field]) : form[field];
    });

    try {
      setSubmitting(true);

      // onAction returns a Promise from mutation.mutateAsync.
      // If the API fails, it rejects and the step does NOT move.
      await onAction(data);

      const savedStepIndex = breakdownWorkflowSteps.findIndex(
        (step) => step.action === submittedAction,
      );

      // ESCALATE / REOPEN are not normal workflow steps.
      // CLOSE is already the final step.
      if (
        savedStepIndex >= 0 &&
        savedStepIndex < breakdownWorkflowSteps.length - 1
      ) {
        selectStep(savedStepIndex + 1);
      }
    } catch (_) {
      // Parent mutation.onError already shows the backend error.
      // Keep the current step selected when save fails.
    } finally {
      setSubmitting(false);
    }
  };

  // ============================================================
  // CURRENT STEP INFORMATION
  // ============================================================

  const currentStepInfo = breakdownWorkflowSteps[currentStep];

  return (
    <Modal show={show} onHide={onHide} size="xl" centered backdrop="static">
      {/* ===================================================== */}
      {/* HEADER */}
      {/* ===================================================== */}

      <Modal.Header closeButton className="bd-modal-header">
        <Modal.Title>Breakdown Ticket</Modal.Title>
      </Modal.Header>

      {/* ===================================================== */}
      {/* BODY */}
      {/* ===================================================== */}

      <Modal.Body className="p-4">
        {!breakdown.breakdown_event_id ? (
          <div className="text-center p-5">
            <Spinner animation="border" />
          </div>
        ) : (
          <>
            {/* ================================================= */}
            {/* TICKET BASIC INFORMATION */}
            {/* ================================================= */}

            <Row className="g-3 bd-ticket-facts">
              {[
                ["Machine", breakdown.machine_name || breakdown.machine_code],

                ["Status", breakdown.status],

                ["Reason", breakdown.reason_name],

                ["Started", displayDateTime(breakdown.breakdown_start_ts)],

                ["Duration", displayDuration(breakdown.duration_sec)],

                ["Technician", breakdown.technician_name],

                ["Location", breakdown.breakdown_location],

                ["Version", `v${breakdown.version_no}`],
              ].map(([label, value]) => (
                <Col md={3} key={label}>
                  <small>{label}</small>

                  <strong>{safe(value)}</strong>
                </Col>
              ))}
            </Row>

            <hr />

            {/* ================================================= */}
            {/* CLOSED BREAKDOWN */}
            {/* ================================================= */}

            {isClosed ? (
              <Row className="g-4">
                <Col lg={5}>
                  <Alert variant="success">
                    This breakdown is closed. To continue working on this
                    ticket, reopen the breakdown first.
                  </Alert>

                  <Form onSubmit={submit} className="d-grid gap-3">
                    <Field label="Action" value="Reopen Breakdown" disabled />

                    <Field
                      label="Reopen Reason"
                      as="textarea"
                      required
                      value={form.reason}
                      onChange={(e) =>
                        setForm((old) => ({
                          ...old,
                          action: "REOPEN_BREAKDOWN",
                          reason: e.target.value,
                        }))
                      }
                    />

                    <Field
                      label="Remark"
                      as="textarea"
                      value={form.remark}
                      onChange={(e) =>
                        setForm((old) => ({
                          ...old,
                          remark: e.target.value,
                        }))
                      }
                    />

                    <Button
                      type="submit"
                      className="bd-primary"
                      disabled={busy}
                      onClick={selectReopen}
                    >
                      {busy ? "Processing..." : "Reopen Breakdown"}
                    </Button>
                  </Form>
                </Col>

                {/* ============================================= */}
                {/* ACTIVITY TIMELINE */}
                {/* ============================================= */}

                <Col lg={7}>
                  <h6>Repair activity timeline</h6>

                  <div className="bd-timeline">
                    {!activities.length && (
                      <p className="text-muted">No repair activity recorded.</p>
                    )}

                    {activities.map((row) => (
                      <div
                        className="bd-timeline-item"
                        key={row.repair_event_id}
                      >
                        <span />

                        <div>
                          <strong>
                            {String(row.activity_type || "ACTIVITY").replaceAll(
                              "_",
                              " ",
                            )}
                          </strong>

                          <small>
                            {displayDateTime(row.activity_ts)}

                            {" · "}

                            {row.technician_name || "System"}
                          </small>

                          <p>
                            {row.action_description ||
                              row.root_cause_note ||
                              row.remark ||
                              `${row.old_status || ""} → ${row.new_status || ""}`}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </Col>
              </Row>
            ) : (
              <>
                {/* ================================================= */}
                {/* MANUAL WORKFLOW STEP BAR */}
                {/* ================================================= */}

                <div className="mb-4">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <div>
                      <h6 className="mb-1">Breakdown Closing Workflow</h6>

                      <small className="text-muted">
                        Save a step to move automatically to the next one. You
                        can still select any step manually or use Previous /
                        Next.
                      </small>
                    </div>

                    <Button
                      size="sm"
                      variant={
                        form.action === "ESCALATE" ? "danger" : "outline-danger"
                      }
                      onClick={selectEscalate}
                    >
                      Escalate
                    </Button>
                  </div>

                  <div className="d-flex flex-wrap gap-2">
                    {breakdownWorkflowSteps.map((step, index) => {
                      const selected = form.action === step.action;

                      return (
                        <Button
                          key={step.action}
                          type="button"
                          size="sm"
                          variant={selected ? "primary" : "outline-secondary"}
                          className={selected ? "bd-primary" : ""}
                          onClick={() => selectStep(index)}
                        >
                          {index + 1}. {step.shortLabel}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                {/* ================================================= */}
                {/* CURRENT STEP */}
                {/* ================================================= */}

                <Row className="g-4">
                  <Col lg={5}>
                    <Card className="border-0 bg-light">
                      <Card.Body>
                        <div className="d-flex justify-content-between align-items-start mb-3">
                          <div>
                            <small className="text-muted">
                              {form.action === "ESCALATE"
                                ? "Special Action"
                                : `Step ${currentStep + 1} of ${
                                    breakdownWorkflowSteps.length
                                  }`}
                            </small>

                            <h5 className="mb-0">
                              {form.action === "ESCALATE"
                                ? "Escalate Breakdown"
                                : currentStepInfo?.label}
                            </h5>
                          </div>

                          <Badge bg="primary">
                            {form.action.replaceAll("_", " ")}
                          </Badge>
                        </div>

                        <Form onSubmit={submit} className="d-grid gap-3">
                          {/* ===================================== */}
                          {/* TECHNICIAN */}
                          {/* ===================================== */}

                          {fields.includes("technician_id") && (
                            <Field
                              label="Technician"
                              as="select"
                              required
                              value={form.technician_id}
                              onChange={(e) => {
                                const id = e.target.value;

                                const technician = scopedTechnicians.find(
                                  (row) => same(row.technician_id, id),
                                );

                                setForm((old) => ({
                                  ...old,

                                  technician_id: id,

                                  responsibility:
                                    technician?.responsibility ||
                                    old.responsibility,
                                }));
                              }}
                            >
                              <option value="">Select technician</option>

                              {scopedTechnicians.map((row) => (
                                <option
                                  key={row.technician_id}
                                  value={row.technician_id}
                                >
                                  {row.technician_code
                                    ? `${row.technician_code} - `
                                    : ""}

                                  {row.technician_name}
                                </option>
                              ))}
                            </Field>
                          )}

                          {/* ===================================== */}
                          {/* RESPONSIBILITY */}
                          {/* ===================================== */}

                          {fields.includes("responsibility") && (
                            <Field
                              label="Responsibility"
                              required
                              value={form.responsibility}
                              onChange={(e) =>
                                setForm((old) => ({
                                  ...old,
                                  responsibility: e.target.value,
                                }))
                              }
                            />
                          )}

                          {/* ===================================== */}
                          {/* DIAGNOSIS */}
                          {/* ===================================== */}

                          {fields.includes("diagnosis") && (
                            <Field
                              label="Diagnosis"
                              as="textarea"
                              required
                              value={form.diagnosis}
                              onChange={(e) =>
                                setForm((old) => ({
                                  ...old,
                                  diagnosis: e.target.value,
                                }))
                              }
                              placeholder="Enter diagnosis..."
                            />
                          )}

                          {/* ===================================== */}
                          {/* ACTION TAKEN */}
                          {/* ===================================== */}

                          {fields.includes("action_taken") && (
                            <Field
                              label="Action Taken"
                              as="textarea"
                              required
                              value={form.action_taken}
                              onChange={(e) =>
                                setForm((old) => ({
                                  ...old,
                                  action_taken: e.target.value,
                                }))
                              }
                              placeholder="Enter repair action..."
                            />
                          )}

                          {/* ===================================== */}
                          {/* ROOT CAUSE */}
                          {/* ===================================== */}

                          {fields.includes("root_cause") && (
                            <Field
                              label="Root Cause"
                              as="textarea"
                              required
                              value={form.root_cause}
                              onChange={(e) =>
                                setForm((old) => ({
                                  ...old,
                                  root_cause: e.target.value,
                                }))
                              }
                              placeholder="Enter root cause..."
                            />
                          )}

                          {/* ===================================== */}
                          {/* RESTORE TIMESTAMP */}
                          {/* ===================================== */}

                          {fields.includes("restored_ts") && (
                            <Field
                              label="Machine Restored Time"
                              type="datetime-local"
                              required
                              value={form.restored_ts}
                              onChange={(e) =>
                                setForm((old) => ({
                                  ...old,
                                  restored_ts: e.target.value,
                                }))
                              }
                            />
                          )}

                          {/* ===================================== */}
                          {/* PRODUCTION RESUMED TIMESTAMP */}
                          {/* ===================================== */}

                          {fields.includes("production_resumed_ts") && (
                            <Field
                              label="Production Resumed Time"
                              type="datetime-local"
                              required
                              value={form.production_resumed_ts}
                              onChange={(e) =>
                                setForm((old) => ({
                                  ...old,

                                  production_resumed_ts: e.target.value,
                                }))
                              }
                            />
                          )}

                          {/* ===================================== */}
                          {/* CLOSE TIMESTAMP */}
                          {/* ===================================== */}

                          {fields.includes("breakdown_end_ts") && (
                            <Field
                              label="Breakdown End Time"
                              type="datetime-local"
                              required
                              value={form.breakdown_end_ts}
                              onChange={(e) =>
                                setForm((old) => ({
                                  ...old,

                                  breakdown_end_ts: e.target.value,
                                }))
                              }
                            />
                          )}

                          {/* ===================================== */}
                          {/* REMARK */}
                          {/* ===================================== */}

                          <Field
                            label="Remark"
                            as="textarea"
                            value={form.remark}
                            onChange={(e) =>
                              setForm((old) => ({
                                ...old,

                                remark: e.target.value,
                              }))
                            }
                            placeholder="Optional remark..."
                          />

                          {/* ===================================== */}
                          {/* EXECUTE CURRENT ACTION */}
                          {/* ===================================== */}

                          <Button
                            type="submit"
                            className="bd-primary"
                            disabled={
                              busy ||
                              submitting ||
                              (!maintenanceRoute &&
                                form.action === "CLOSE_BREAKDOWN")
                            }
                          >
                            {busy || submitting
                              ? "Processing..."
                              : form.action === "ESCALATE"
                                ? "Execute Escalation"
                                : `Save ${currentStepInfo?.label || "Step"}`}
                          </Button>

                          {/* ===================================== */}
                          {!maintenanceRoute &&
                            form.action === "CLOSE_BREAKDOWN" && (
                              <Alert variant="warning" className="mt-2">
                                Closure approval is unavailable for this view.
                              </Alert>
                            )}

                          {/* MANUAL NAVIGATION */}
                          {/* ===================================== */}

                          {form.action !== "ESCALATE" && (
                            <div className="d-flex gap-2">
                              <Button
                                type="button"
                                variant="outline-secondary"
                                className="w-50"
                                disabled={currentStep === 0}
                                onClick={previousStep}
                              >
                                ← Previous Step
                              </Button>

                              <Button
                                type="button"
                                variant="outline-primary"
                                className="w-50"
                                disabled={
                                  currentStep ===
                                  breakdownWorkflowSteps.length - 1
                                }
                                onClick={nextStep}
                              >
                                Next Step →
                              </Button>
                            </div>
                          )}
                        </Form>
                      </Card.Body>
                    </Card>
                  </Col>

                  {/* ================================================= */}
                  {/* REPAIR ACTIVITY TIMELINE */}
                  {/* ================================================= */}

                  <Col lg={7}>
                    <h6>Repair activity timeline</h6>

                    <div className="bd-timeline">
                      {!activities.length && (
                        <p className="text-muted">
                          No repair activity recorded.
                        </p>
                      )}

                      {activities.map((row) => (
                        <div
                          className="bd-timeline-item"
                          key={row.repair_event_id}
                        >
                          <span />

                          <div>
                            <strong>
                              {String(
                                row.activity_type || "ACTIVITY",
                              ).replaceAll("_", " ")}
                            </strong>

                            <small>
                              {displayDateTime(row.activity_ts)}

                              {" · "}

                              {row.technician_name || "System"}
                            </small>

                            <p>
                              {row.action_description ||
                                row.root_cause_note ||
                                row.remark ||
                                `${row.old_status || ""} → ${row.new_status || ""}`}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Col>
                </Row>
              </>
            )}
          </>
        )}
      </Modal.Body>
    </Modal>
  );
}
