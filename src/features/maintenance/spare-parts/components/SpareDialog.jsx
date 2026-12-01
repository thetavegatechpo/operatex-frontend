import { Message } from "../../components/MaintenanceUI.jsx";

import React from "react";

export function SpareDialog({
  busy,
  setModal,
  modal,
  selected,
  save,
  spareForm,
  setSpareForm,
  stockForm,
  setStockForm,
  issueForm,
  orders,
  setIssueForm,
  spares,
  chosenSpare,
  error,
}) {
  return (
    <div className="oxsp-overlay" onClick={() => !busy && setModal("")}>
      <section
        className="oxsp-dialog"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="oxsp-row">
          <h2>
            {modal === "spare"
              ? selected
                ? "Edit spare"
                : "Add spare"
              : modal === "stock"
                ? "Configure stock source"
                : "Record maintenance usage"}
          </h2>
          <button
            className="oxsp-close"
            onClick={() => setModal("")}
            disabled={busy}
          >
            ✕
          </button>
        </div>
        <form onSubmit={save} className="oxsp-form">
          {modal === "spare" && (
            <>
              <label>
                Spare code
                <input
                  required
                  maxLength={60}
                  disabled={!!selected}
                  value={spareForm.spare_code}
                  onChange={(e) =>
                    setSpareForm({ ...spareForm, spare_code: e.target.value })
                  }
                />
              </label>
              <label>
                Spare name
                <input
                  required
                  maxLength={150}
                  value={spareForm.spare_name}
                  onChange={(e) =>
                    setSpareForm({ ...spareForm, spare_name: e.target.value })
                  }
                />
              </label>
              <div className="oxsp-two">
                <label>
                  Unit
                  <input
                    required
                    maxLength={20}
                    value={spareForm.unit}
                    onChange={(e) =>
                      setSpareForm({ ...spareForm, unit: e.target.value })
                    }
                  />
                </label>
                <label>
                  Minimum stock target
                  <input
                    type="number"
                    min="0"
                    step="0.001"
                    value={spareForm.min_stock}
                    onChange={(e) =>
                      setSpareForm({ ...spareForm, min_stock: e.target.value })
                    }
                  />
                </label>
              </div>
              <label className="oxsp-check">
                <input
                  type="checkbox"
                  checked={spareForm.is_active}
                  onChange={(e) =>
                    setSpareForm({ ...spareForm, is_active: e.target.checked })
                  }
                />{" "}
                Active spare
              </label>
            </>
          )}
          {modal === "stock" && (
            <>
              <p className="oxsp-sub">{selected?.spare_name}</p>
              <label>
                Stock handling
                <select
                  value={stockForm.stock_source}
                  onChange={(e) =>
                    setStockForm({ ...stockForm, stock_source: e.target.value })
                  }
                >
                  <option value="EXTERNAL">
                    External inventory / ERP issue
                  </option>
                  <option value="NOT_TRACKED">Not tracked</option>
                </select>
              </label>
              <label>
                Effective from
                <input
                  type="datetime-local"
                  required
                  value={stockForm.effective_from}
                  onChange={(e) =>
                    setStockForm({
                      ...stockForm,
                      effective_from: e.target.value,
                    })
                  }
                />
              </label>
              <label className="oxsp-check">
                <input
                  type="checkbox"
                  checked={stockForm.warn_below_min}
                  onChange={(e) =>
                    setStockForm({
                      ...stockForm,
                      warn_below_min: e.target.checked,
                    })
                  }
                />{" "}
                Enable min-stock warning when a real stock feed becomes
                available
              </label>
              <div className="oxsp-tip">
                Config revisions are versioned. No physical stock will be
                deducted by this action.
              </div>
            </>
          )}
          {modal === "issue" && (
            <>
              <label>
                Running maintenance execution
                <select
                  required
                  value={issueForm.execution_id}
                  onChange={(e) => {
                    const o = orders.find(
                      (x) => x.execution_id === e.target.value,
                    );
                    setIssueForm({
                      ...issueForm,
                      execution_id: e.target.value,
                      maintenance_id: o?.maintenance_id || "",
                    });
                  }}
                >
                  <option value="">Select active work order / execution</option>
                  {orders.map((o) => (
                    <option key={o.execution_id} value={o.execution_id}>
                      {o.machine_name || o.machine_id} ·{" "}
                      {o.maintenance_id.slice(0, 8)} ·{" "}
                      {o.execution_id.slice(0, 8)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Spare
                <select
                  required
                  value={issueForm.spare_id}
                  onChange={(e) =>
                    setIssueForm({ ...issueForm, spare_id: e.target.value })
                  }
                >
                  <option value="">Select registered spare</option>
                  {spares
                    .filter((s) => s.is_active && s.stock_config_id)
                    .map((s) => (
                      <option key={s.spare_id} value={s.spare_id}>
                        {s.spare_name} ({s.spare_code})
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Quantity{chosenSpare ? ` (${chosenSpare.unit})` : ""}
                <input
                  type="number"
                  required
                  step="0.001"
                  min="0.001"
                  value={issueForm.qty}
                  onChange={(e) =>
                    setIssueForm({ ...issueForm, qty: e.target.value })
                  }
                />
              </label>
              {chosenSpare?.stock_source === "EXTERNAL" && (
                <label>
                  External inventory issue reference
                  <input
                    required
                    maxLength={200}
                    value={issueForm.inventory_issue_reference}
                    onChange={(e) =>
                      setIssueForm({
                        ...issueForm,
                        inventory_issue_reference: e.target.value,
                      })
                    }
                  />
                </label>
              )}
              <div className="oxsp-tip">
                Usage is recorded only against an active maintenance execution.
                For EXTERNAL stock, the inventory issue must already exist in
                your external system.
              </div>
            </>
          )}
          {error && <Message error>{error}</Message>}
          <div className="oxsp-dialogactions">
            <button
              type="button"
              className="oxsp-secondary"
              onClick={() => setModal("")}
            >
              Cancel
            </button>
            <button className="oxsp-primary" disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
