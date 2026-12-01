import React from "react";

import { Alert, Button, Col, Form, Modal, Row } from "react-bootstrap";

import { field } from "./viewHelpers.jsx";

export function StrategyEditor({
  modal,
  busy,
  setModal,
  save,
  revisionOf,
  freq,
  chooseFreq,
  setFreq,
  strategy,
  choose,
  machines,
  setStrategy,
  templates,
  frequencies,
  conditionRules,
}) {
  return (
    <Modal
      show={!!modal}
      onHide={() => !busy && setModal(null)}
      centered
      size="lg"
      scrollable
      className="pm-modal"
    >
      <Form onSubmit={save}>
        <Modal.Header closeButton>
          <Modal.Title>
            {revisionOf
              ? "Create Draft Revision"
              : modal === "frequency"
                ? "Add Frequency Configuration"
                : "Add PM Strategy"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {modal === "frequency" ? (
            <>
              <Alert variant="light" className="pm-context">
                Create TIME, RUNTIME, or COUNT frequency rules. Runtime/count
                due calculation requires trusted gateway evidence.
              </Alert>
              <Row className="g-2">
                <Col md={6}>
                  {field(
                    "frequency_code",
                    "Frequency code *",
                    freq.frequency_code,
                    chooseFreq,
                    { required: true, maxLength: 60 },
                  )}
                </Col>
                <Col md={3}>
                  {field(
                    "frequency_value",
                    "Every *",
                    freq.frequency_value,
                    chooseFreq,
                    {
                      required: true,
                      type: "number",
                      min: "0.001",
                      step: "0.001",
                    },
                  )}
                </Col>
                <Col md={3}>
                  <Form.Label className="pm-label">Unit *</Form.Label>
                  <Form.Select
                    value={freq.frequency_unit}
                    onChange={(e) =>
                      chooseFreq("frequency_unit", e.target.value)
                    }
                  >
                    {(freq.trigger_type === "TIME"
                      ? ["DAY", "WEEK", "MONTH"]
                      : freq.trigger_type === "RUNTIME"
                        ? ["HOUR"]
                        : ["CYCLE"]
                    ).map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </Form.Select>
                </Col>
                <Col md={6}>
                  <Form.Label className="pm-label">Trigger type *</Form.Label>
                  <Form.Select
                    value={freq.trigger_type}
                    onChange={(e) =>
                      setFreq((f) => ({
                        ...f,
                        trigger_type: e.target.value,
                        frequency_unit:
                          e.target.value === "TIME"
                            ? "DAY"
                            : e.target.value === "RUNTIME"
                              ? "HOUR"
                              : "CYCLE",
                        frequency_value: "1",
                      }))
                    }
                  >
                    {["TIME", "RUNTIME", "COUNT"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </Form.Select>
                </Col>
                <Col md={6}>
                  <Form.Label className="pm-label">
                    Recurrence basis *
                  </Form.Label>
                  <Form.Select
                    value={freq.recurrence_basis}
                    onChange={(e) =>
                      chooseFreq("recurrence_basis", e.target.value)
                    }
                  >
                    <option value="FIXED_ANCHOR">Fixed anchor</option>
                    <option value="LAST_SUCCESS">
                      Last successful maintenance
                    </option>
                  </Form.Select>
                </Col>
                <Col md={6}>
                  {field(
                    "anchor_ts",
                    "Anchor date/time *",
                    freq.anchor_ts,
                    chooseFreq,
                    { type: "datetime-local", required: true },
                  )}
                </Col>
                <Col md={6}>
                  {field(
                    "effective_from",
                    "Effective from *",
                    freq.effective_from,
                    chooseFreq,
                    { type: "datetime-local", required: true },
                  )}
                </Col>
              </Row>
            </>
          ) : (
            <>
              <Alert variant="light" className="pm-context">
                Create a machine-specific strategy draft. Machine, frequency or
                condition rule, and template must already exist.
              </Alert>
              <Row className="g-2">
                <Col md={6}>
                  {field(
                    "strategy_code",
                    "Strategy code *",
                    strategy.strategy_code,
                    choose,
                    { required: true, maxLength: 60 },
                  )}
                </Col>
                <Col md={6}>
                  {field(
                    "strategy_name",
                    "Strategy name *",
                    strategy.strategy_name,
                    choose,
                    { required: true, maxLength: 150 },
                  )}
                </Col>
                <Col md={6}>
                  <Form.Label className="pm-label">Machine *</Form.Label>
                  {machines.length ? (
                    <Form.Select
                      value={strategy.machine_id}
                      required
                      onChange={(e) =>
                        setStrategy((old) => ({
                          ...old,
                          machine_id: e.target.value,
                          condition_rule_id: "",
                        }))
                      }
                    >
                      <option value="">Select machine</option>
                      {machines.map((m) => (
                        <option value={m.machine_id} key={m.machine_id}>
                          {m.machine_name || m.machine_id}
                        </option>
                      ))}
                    </Form.Select>
                  ) : (
                    <Form.Control
                      required
                      placeholder="Machine UUID"
                      value={strategy.machine_id}
                      onChange={(e) =>
                        setStrategy((old) => ({
                          ...old,
                          machine_id: e.target.value,
                          condition_rule_id: "",
                        }))
                      }
                    />
                  )}
                </Col>
                <Col md={6}>
                  <Form.Label className="pm-label">
                    Maintenance checklist template *
                  </Form.Label>
                  {templates.length ? (
                    <Form.Select
                      value={strategy.activity_template_id}
                      required
                      onChange={(e) =>
                        choose("activity_template_id", e.target.value)
                      }
                    >
                      <option value="">Select template</option>
                      {templates.map((t) => (
                        <option
                          value={t.activity_template_id}
                          key={t.activity_template_id}
                        >
                          {t.template_name || "Unnamed template"}
                        </option>
                      ))}
                    </Form.Select>
                  ) : (
                    <Form.Control
                      disabled
                      placeholder="No templates available"
                    />
                  )}
                </Col>
                <Col md={6}>
                  <Form.Label className="pm-label">Trigger *</Form.Label>
                  <Form.Select
                    value={strategy.trigger_type}
                    onChange={(e) =>
                      setStrategy((s) => ({
                        ...s,
                        trigger_type: e.target.value,
                        frequency_id: "",
                        condition_rule_id: "",
                      }))
                    }
                  >
                    {["TIME", "RUNTIME", "COUNT", "CONDITION"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </Form.Select>
                </Col>
                {strategy.trigger_type !== "CONDITION" ? (
                  <Col md={6}>
                    <Form.Label className="pm-label">
                      Frequency rule *
                    </Form.Label>
                    <Form.Select
                      value={strategy.frequency_id}
                      required
                      onChange={(e) => choose("frequency_id", e.target.value)}
                    >
                      <option value="">Select frequency</option>
                      {frequencies
                        .filter(
                          (f) =>
                            f.trigger_type === strategy.trigger_type &&
                            (f.is_active ||
                              f.frequency_id === strategy.frequency_id),
                        )
                        .map((f) => (
                          <option value={f.frequency_id} key={f.frequency_id}>
                            {f.frequency_code} · {f.frequency_value}{" "}
                            {f.frequency_unit}
                          </option>
                        ))}
                    </Form.Select>
                  </Col>
                ) : (
                  <Col md={6}>
                    <Form.Label className="pm-label">
                      Condition rule *
                    </Form.Label>
                    <Form.Select
                      required
                      value={strategy.condition_rule_id}
                      onChange={(e) =>
                        choose("condition_rule_id", e.target.value)
                      }
                    >
                      <option value="">Select a condition rule</option>
                      {conditionRules
                        .filter(
                          (r) =>
                            r.machine_id === strategy.machine_id &&
                            (r.is_active ||
                              r.rule_id === strategy.condition_rule_id),
                        )
                        .map((r) => (
                          <option key={r.rule_id} value={r.rule_id}>
                            {r.rule_name || r.rule_code} · {r.parameter_code}
                          </option>
                        ))}
                    </Form.Select>
                  </Col>
                )}
                {["RUNTIME", "COUNT"].includes(strategy.trigger_type) && (
                  <>
                    <Col md={6}>
                      {field(
                        "counter_parameter_code",
                        "Counter parameter code *",
                        strategy.counter_parameter_code,
                        choose,
                        { required: true },
                      )}
                    </Col>
                    <Col md={6}>
                      {field(
                        "initial_counter_value",
                        "Normalized initial counter *",
                        strategy.initial_counter_value,
                        choose,
                        {
                          required: true,
                          type: "number",
                          min: "0",
                          step: "any",
                        },
                      )}
                    </Col>
                    <Col md={12}>
                      {field(
                        "counter_baseline_evidence",
                        "Baseline source evidence JSON *",
                        strategy.counter_baseline_evidence,
                        choose,
                        {
                          required: true,
                          placeholder: '{"epoch":"...","source_key":"..."}',
                        },
                      )}
                    </Col>
                  </>
                )}
                <Col md={6}>
                  {field(
                    "effective_from",
                    "Effective from *",
                    strategy.effective_from,
                    choose,
                    { type: "datetime-local", required: true },
                  )}
                </Col>
              </Row>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="outline-secondary"
            onClick={() => setModal(null)}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button className="pm-btn-primary" type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save Configuration"}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
