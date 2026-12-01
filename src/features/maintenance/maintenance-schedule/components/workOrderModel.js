export const PLANT_ZONE = "Asia/Kolkata";
const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: PLANT_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const timeFormat = new Intl.DateTimeFormat("en-IN", {
  timeZone: PLANT_ZONE,
  dateStyle: "medium",
  timeStyle: "short",
});

export function plantDay(value = Date.now()) {
  const date = new Date(value);
  if (value == null || !Number.isFinite(date.getTime())) return "";
  const parts = Object.fromEntries(
    dayFormat.formatToParts(date).map(({ type, value: part }) => [type, part]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export function shiftDay(day, offset) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
export function weekStart(day) {
  const date = new Date(`${day}T12:00:00Z`);
  return shiftDay(day, -((date.getUTCDay() + 6) % 7));
}
export const atPlantMidnight = (day) => `${day}T00:00:00+05:30`;
export const plantDateTime = (value) =>
  value && Number.isFinite(Date.parse(value))
    ? timeFormat.format(new Date(value))
    : "—";

export function dueStatus(order, now = Date.now()) {
  if (["COMPLETED", "CANCELLED"].includes(order.status)) return "";
  const due = Date.parse(order.due_date);
  if (!Number.isFinite(due)) return "";
  if (due < now) return "OVERDUE";
  return plantDay(due) === plantDay(now) ? "DUE" : "UPCOMING";
}

export function valueKind(step) {
  const kind = String(step.value_type || "").toUpperCase();
  if (kind.includes("NUM") || ["INTEGER", "DECIMAL"].includes(kind))
    return "number";
  return kind.includes("BOOL") ? "boolean" : "text";
}

export function isOutOfSpec(step, value) {
  if (value === "" || value == null) return false;
  if (valueKind(step) === "number") {
    const number = Number(value);
    return (
      (step.lower_limit != null && number < Number(step.lower_limit)) ||
      (step.upper_limit != null && number > Number(step.upper_limit))
    );
  }
  return (
    valueKind(step) === "boolean" &&
    step.expected_boolean != null &&
    String(value) !== String(step.expected_boolean)
  );
}

export function checklistPayload(steps, answers) {
  const checklist_results = [];
  for (const step of steps) {
    const step_id = step.activity_template_step_id;
    const answer = answers[step_id] || {};
    const value = String(answer.value ?? "").trim();
    const remark = String(answer.remark ?? "").trim();
    const label = step.check_point || `Checkpoint ${step.step_no}`;
    if (!step.is_mandatory && !answer.result && !value && !remark) continue;
    if (
      (!answer.result && !isOutOfSpec(step, value)) ||
      (step.is_mandatory && !value)
    )
      throw new Error(`Complete ${label}.`);
    if (
      value &&
      valueKind(step) === "number" &&
      !Number.isFinite(Number(value))
    )
      throw new Error(`Enter a valid reading for ${label}.`);
    const result = isOutOfSpec(step, value) ? "NOK" : answer.result;
    if (result === "NOK" && !remark)
      throw new Error(`Enter a finding for ${label}.`);
    checklist_results.push({ step_id, value, remark, result });
  }
  if (!checklist_results.length)
    throw new Error("Record at least one checkpoint.");
  return {
    checklist_results,
    result: checklist_results.some((answer) => answer.result === "NOK")
      ? "NOK"
      : "OK",
  };
}

export function technicianName(order, technicians) {
  return (
    order.assigned_technician_name ||
    technicians.find((t) => t.technician_id === order.assigned_to)
      ?.technician_name ||
    (order.assigned_to ? "Assigned technician" : "Unassigned")
  );
}
