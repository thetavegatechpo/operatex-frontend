import React, { useEffect, useState } from "react";
import { Alert, Button, Col, Form, Modal, Row } from "react-bootstrap";
import {
  breakdownInitial,
  same,
  toIso,
  ScopeFields,
  Field,
  reasonInitial,
  technicianInitial,
  escalationInitial,
} from "./BreakdownFields.jsx";

export function AddBreakdownModal({
  show,
  onHide,
  lookups,
  reasons,
  technicians,
  onSave,
  busy,
}) {
  const [form, setForm] = useState(breakdownInitial);
  useEffect(() => {
    if (show) setForm({ ...breakdownInitial });
  }, [show]);
  const set = (key, value) => setForm((old) => ({ ...old, [key]: value }));
  const scopedReasons = reasons.filter(
    (row) => !form.company_id || same(row.company_id, form.company_id),
  );
  const scopedTechs = technicians.filter(
    (row) =>
      (!form.company_id || same(row.company_id, form.company_id)) &&
      (!form.plant_id || !row.plant_id || same(row.plant_id, form.plant_id)),
  );
  const submit = (event) => {
    event.preventDefault();
    onSave({
      action: "CREATE_BREAKDOWN",
      ...form,
      status: "OPEN", // Reporting can never create a closed incident.
      shift_id: Number(form.shift_id),
      breakdown_start_ts: toIso(form.breakdown_start_ts),
      breakdown_end_ts: toIso(form.breakdown_end_ts),
      restored_ts: undefined,
      production_resumed_ts: undefined,
    });
  };
  return (
    <Modal show={show} onHide={onHide} size="xl" centered backdrop="static">
      <Form onSubmit={submit}>
        <Modal.Header closeButton className="bd-modal-header">
          <Modal.Title>Add Breakdown</Modal.Title>
        </Modal.Header>
        <Modal.Body className="p-4">
          <Alert variant="light" className="bd-help">
            Create the maintenance ticket when the breakdown starts. Every field
            marked * is compulsory.
          </Alert>
          <Row className="g-3">
            <ScopeFields
              form={form}
              setForm={setForm}
              lookups={lookups}
              includeShift
            />
            <Col md={6} lg={3}>
              <Field
                label="Business Date"
                type="date"
                required
                value={form.business_date}
                onChange={(e) => set("business_date", e.target.value)}
              />
            </Col>
            <Col md={6} lg={3}>
              <Field
                label="Breakdown Start"
                type="datetime-local"
                required
                value={form.breakdown_start_ts}
                onChange={(e) => set("breakdown_start_ts", e.target.value)}
              />
            </Col>
            <Col md={6} lg={3}>
              <Field label="Initial status" value="OPEN" disabled />
              <small className="text-muted">
                Only maintenance closure authorization can close a reported
                breakdown.
              </small>
            </Col>

            <Col md={6} lg={3}>
              <Field
                label="Breakdown Reason"
                as="select"
                required
                value={form.breakdown_reason_id}
                onChange={(e) => set("breakdown_reason_id", e.target.value)}
              >
                <option value="">Select reason</option>
                {scopedReasons.map((row) => (
                  <option
                    key={row.breakdown_reason_id}
                    value={row.breakdown_reason_id}
                  >
                    {row.reason_code} - {row.reason_name}
                  </option>
                ))}
              </Field>
            </Col>
            <Col md={6} lg={3}>
              <Field
                label="Location"
                required
                value={form.breakdown_location}
                onChange={(e) => set("breakdown_location", e.target.value)}
                placeholder="CNC spindle assembly"
              />
            </Col>
            <Col md={6} lg={3}>
              <Field
                label="Problem Area"
                required
                value={form.problem_area}
                onChange={(e) => set("problem_area", e.target.value)}
                placeholder="Spindle drive"
              />
            </Col>
            <Col md={6} lg={3}>
              <Field
                label="Physical Phenomenon"
                required
                value={form.physical_phenomenon}
                onChange={(e) => set("physical_phenomenon", e.target.value)}
                placeholder="Noise, heat, trip..."
              />
            </Col>
            <Col md={6}>
              <Field
                label="Breakdown Reason Detail"
                as="textarea"
                required
                value={form.breakdown_reason_detail}
                onChange={(e) => set("breakdown_reason_detail", e.target.value)}
              />
            </Col>
            <Col md={6}>
              <Field
                label="Technician"
                as="select"
                required
                value={form.technician_id}
                onChange={(e) => {
                  const id = e.target.value;
                  const tech = scopedTechs.find((row) =>
                    same(row.technician_id, id),
                  );
                  setForm((old) => ({
                    ...old,
                    technician_id: id,
                    responsibility: tech?.responsibility || old.responsibility,
                  }));
                }}
              >
                <option value="">Select technician</option>
                {scopedTechs.map((row) => (
                  <option key={row.technician_id} value={row.technician_id}>
                    {row.technician_code} - {row.technician_name}
                  </option>
                ))}
              </Field>
            </Col>
            <Col md={6}>
              <Field
                label="Responsibility"
                required
                value={form.responsibility}
                onChange={(e) => set("responsibility", e.target.value)}
              />
            </Col>
            <Col md={3}>
              <Field
                label="Priority"
                as="select"
                required
                value={form.priority}
                onChange={(e) => set("priority", e.target.value)}
              >
                {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Field>
            </Col>
            <Col md={3}>
              <Field
                label="Severity"
                as="select"
                required
                value={form.severity}
                onChange={(e) => set("severity", e.target.value)}
              >
                {["MINOR", "MAJOR", "CRITICAL"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Field>
            </Col>

            <Col md={12}>
              <Field
                label="Remark"
                as="textarea"
                required
                value={form.remark}
                onChange={(e) => set("remark", e.target.value)}
              />
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onHide}>
            Cancel
          </Button>
          <Button type="submit" className="bd-primary" disabled={busy}>
            {busy ? "Saving..." : "Create Breakdown"}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
export function MasterModal({ show, onHide, type, lookups, onSave, busy }) {
  const [form, setForm] = useState(
    type === "reason" ? reasonInitial : technicianInitial,
  );
  useEffect(() => {
    if (show)
      setForm(
        type === "reason" ? { ...reasonInitial } : { ...technicianInitial },
      );
  }, [show, type]);
  const set = (key, value) => setForm((old) => ({ ...old, [key]: value }));
  return (
    <Modal show={show} onHide={onHide} size="lg" centered>
      <Form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(type, {
            ...form,
            escalation_rank:
              type === "technician" ? Number(form.escalation_rank) : undefined,
          });
        }}
      >
        <Modal.Header closeButton className="bd-modal-header">
          <Modal.Title>
            Add {type === "reason" ? "Breakdown Reason" : "Technician"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="p-4">
          <Row className="g-3">
            <Col md={6}>
              <Field
                label="Company"
                as="select"
                required
                value={form.company_id}
                onChange={(e) => set("company_id", e.target.value)}
              >
                <option value="">Select company</option>
                {lookups.companies.map((row) => (
                  <option key={row.company_id} value={row.company_id}>
                    {row.company_name || row.company_code}
                  </option>
                ))}
              </Field>
            </Col>
            {type === "reason" ? (
              <>
                <Col md={6}>
                  <Field
                    label="Reason Code"
                    required
                    value={form.reason_code}
                    onChange={(e) => set("reason_code", e.target.value)}
                  />
                </Col>
                <Col md={6}>
                  <Field
                    label="Reason Name"
                    required
                    value={form.reason_name}
                    onChange={(e) => set("reason_name", e.target.value)}
                  />
                </Col>
                <Col md={6}>
                  <Field
                    label="Category"
                    required
                    value={form.category}
                    onChange={(e) => set("category", e.target.value)}
                  />
                </Col>
                <Col md={12}>
                  <Field
                    label="Description"
                    as="textarea"
                    value={form.description}
                    onChange={(e) => set("description", e.target.value)}
                  />
                </Col>
                <Col md={4}>
                  <Field
                    label="Default Priority"
                    as="select"
                    value={form.default_priority}
                    onChange={(e) => set("default_priority", e.target.value)}
                  >
                    {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </Field>
                </Col>
                <Col md={4}>
                  <Field
                    label="Default Severity"
                    as="select"
                    value={form.default_severity}
                    onChange={(e) => set("default_severity", e.target.value)}
                  >
                    {["MINOR", "MAJOR", "CRITICAL"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </Field>
                </Col>
                <Col md={4} className="d-flex align-items-end gap-3 pb-2">
                  <Form.Check
                    type="switch"
                    label="Planned"
                    checked={form.is_planned}
                    onChange={(e) => set("is_planned", e.target.checked)}
                  />
                  <Form.Check
                    type="switch"
                    label="Availability"
                    checked={form.affects_availability}
                    onChange={(e) =>
                      set("affects_availability", e.target.checked)
                    }
                  />
                </Col>
              </>
            ) : (
              <>
                <Col md={6}>
                  <Field
                    label="Plant"
                    as="select"
                    value={form.plant_id}
                    onChange={(e) => set("plant_id", e.target.value)}
                  >
                    <option value="">All plants</option>
                    {lookups.plants
                      .filter(
                        (row) =>
                          !form.company_id ||
                          !row.company_id ||
                          same(row.company_id, form.company_id),
                      )
                      .map((row) => (
                        <option
                          key={row.plant_id || row.shop_id}
                          value={row.plant_id || row.shop_id}
                        >
                          {row.plant_name || row.shop_name}
                        </option>
                      ))}
                  </Field>
                </Col>
                <Col md={6}>
                  <Field
                    label="Technician Code"
                    required
                    value={form.technician_code}
                    onChange={(e) => set("technician_code", e.target.value)}
                  />
                </Col>
                <Col md={6}>
                  <Field
                    label="Technician Name"
                    required
                    value={form.technician_name}
                    onChange={(e) => set("technician_name", e.target.value)}
                  />
                </Col>
                <Col md={6}>
                  <Field
                    label="Skill Category"
                    required
                    value={form.skill_category}
                    onChange={(e) => set("skill_category", e.target.value)}
                  />
                </Col>
                <Col md={6}>
                  <Field
                    label="Responsibility"
                    required
                    value={form.responsibility}
                    onChange={(e) => set("responsibility", e.target.value)}
                  />
                </Col>
                <Col md={4}>
                  <Field
                    label="Mobile No."
                    value={form.mobile_no}
                    onChange={(e) => set("mobile_no", e.target.value)}
                  />
                </Col>
                <Col md={5}>
                  <Field
                    label="Email"
                    type="email"
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                  />
                </Col>
                <Col md={3}>
                  <Field
                    label="Escalation Rank"
                    type="number"
                    min="1"
                    value={form.escalation_rank}
                    onChange={(e) => set("escalation_rank", e.target.value)}
                  />
                </Col>
              </>
            )}
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onHide}>
            Cancel
          </Button>
          <Button type="submit" className="bd-primary" disabled={busy}>
            Save
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
export function EscalationModal({
  show,
  onHide,
  lookups,
  reasons,
  technicians,
  onSave,
  busy,
}) {
  const [form, setForm] = useState(escalationInitial);
  useEffect(() => {
    if (show) setForm({ ...escalationInitial });
  }, [show]);
  const set = (key, value) => setForm((old) => ({ ...old, [key]: value }));
  return (
    <Modal show={show} onHide={onHide} size="xl" centered>
      <Form
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            ...form,
            escalation_level: Number(form.escalation_level),
            threshold_min: Number(form.threshold_min),
            repeat_interval_min: Number(form.repeat_interval_min),
            rule_config: { basis: form.threshold_basis },
          });
        }}
      >
        <Modal.Header closeButton className="bd-modal-header">
          <Modal.Title>Add Escalation Rule</Modal.Title>
        </Modal.Header>
        <Modal.Body className="p-4">
          <Alert variant="light" className="bd-help">
            Leave plant, line, machine or reason blank to create a broader rule.
            The backend selects the most specific matching rule.
          </Alert>
          <Row className="g-3">
            <ScopeFields
              form={form}
              setForm={setForm}
              lookups={lookups}
              optional
              companyRequired
            />
            <Col md={4}>
              <Field
                label="Breakdown Reason"
                as="select"
                value={form.breakdown_reason_id}
                onChange={(e) => set("breakdown_reason_id", e.target.value)}
              >
                <option value="">All reasons</option>
                {reasons.map((row) => (
                  <option
                    key={row.breakdown_reason_id}
                    value={row.breakdown_reason_id}
                  >
                    {row.reason_name}
                  </option>
                ))}
              </Field>
            </Col>
            <Col md={2}>
              <Field
                label="Severity"
                as="select"
                required
                value={form.severity}
                onChange={(e) => set("severity", e.target.value)}
              >
                {["MINOR", "MAJOR", "CRITICAL"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Field>
            </Col>
            <Col md={2}>
              <Field
                label="Level"
                type="number"
                min="1"
                required
                value={form.escalation_level}
                onChange={(e) => set("escalation_level", e.target.value)}
              />
            </Col>
            <Col md={2}>
              <Field
                label="Threshold (min)"
                type="number"
                min="1"
                required
                value={form.threshold_min}
                onChange={(e) => set("threshold_min", e.target.value)}
              />
            </Col>
            <Col md={2}>
              <Field
                label="Repeat (min)"
                type="number"
                min="1"
                value={form.repeat_interval_min}
                onChange={(e) => set("repeat_interval_min", e.target.value)}
              />
            </Col>
            <Col md={4}>
              <Field
                label="Threshold Basis"
                as="select"
                value={form.threshold_basis}
                onChange={(e) => set("threshold_basis", e.target.value)}
              >
                {["BREAKDOWN_START", "ACKNOWLEDGED", "REPAIR_STARTED"].map(
                  (x) => (
                    <option key={x}>{x.replaceAll("_", " ")}</option>
                  ),
                )}
              </Field>
            </Col>
            <Col md={4}>
              <Field
                label="Escalate To"
                as="select"
                value={form.technician_id}
                onChange={(e) => set("technician_id", e.target.value)}
              >
                <option value="">No fixed technician</option>
                {technicians.map((row) => (
                  <option key={row.technician_id} value={row.technician_id}>
                    {row.technician_name}
                  </option>
                ))}
              </Field>
            </Col>
            <Col md={4}>
              <Field
                label="Responsibility"
                required
                value={form.responsibility}
                onChange={(e) => set("responsibility", e.target.value)}
              />
            </Col>
            <Col md={12}>
              <Form.Label className="bd-label">
                Notification Channels
              </Form.Label>
              <div className="d-flex gap-4">
                {["IN_APP", "EMAIL", "SMS", "WHATSAPP"].map((channel) => (
                  <Form.Check
                    key={channel}
                    label={channel}
                    checked={form.notification_channels.includes(channel)}
                    onChange={(e) =>
                      set(
                        "notification_channels",
                        e.target.checked
                          ? [...form.notification_channels, channel]
                          : form.notification_channels.filter(
                              (x) => x !== channel,
                            ),
                      )
                    }
                  />
                ))}
              </div>
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onHide}>
            Cancel
          </Button>
          <Button type="submit" className="bd-primary" disabled={busy}>
            Save Rule
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
