const fmt = (n) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 }).format(
    Number(n) || 0,
  );
const human = (s) => String(s || "").replaceAll("_", " ");
import { Metrics, Distribution } from "../../components/MaintenanceUI.jsx";

import React from "react";

export function StockOverview({ metrics, dashboard, orders, access, opened }) {
  return (
    <>
      <Metrics items={metrics} />
      <div className="oxsp-grid">
        <section className="oxsp-panel">
          <h2>Stock visibility</h2>
          <p>
            Check which parts use external inventory and which have no stock
            tracking.
          </p>
          {dashboard && (
            <Distribution
              total={
                (dashboard.external_stock || 0) +
                (dashboard.not_tracked || 0) +
                (dashboard.without_stock_source || 0)
              }
              items={[
                {
                  label: "External stock",
                  value: dashboard.external_stock || 0,
                  tone: "info",
                },
                {
                  label: "Untracked",
                  value: dashboard.not_tracked || 0,
                  tone: "mute",
                },
                {
                  label: "Missing setup",
                  value: dashboard.without_stock_source || 0,
                  tone: "warn",
                },
              ]}
            />
          )}
        </section>
        <section className="oxsp-panel">
          <h2>Spare usage</h2>
          {access.issue && (
            <div className="oxsp-mini">
              <b>{orders.length}</b>
              <span>
                Running maintenance executions available for spare usage
              </span>
            </div>
          )}
          {access.issue && (
            <button className="oxsp-primary" onClick={() => opened("issue")}>
              Record spare usage
            </button>
          )}
        </section>
      </div>
    </>
  );
}

export function SpareCatalog({
  access,
  opened,
  search,
  setSearch,
  filtered,
  archived,
  setArchived,
}) {
  return (
    <section className="oxsp-panel">
      <div className="oxsp-row">
        <div>
          <h2>{archived ? "Archived spares" : "Spare catalog"}</h2>
          <p>Parts and their maintenance usage totals</p>
        </div>
        {access.config && (
          <div className="mnt-row">
            <button type="button" onClick={() => setArchived(!archived)}>
              {archived ? "Show active spares" : "Archived spares"}
            </button>
            {!archived && (
              <button className="oxsp-primary" onClick={() => opened("spare")}>
                Add spare
              </button>
            )}
          </div>
        )}
      </div>
      <input
        className="oxsp-search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search spare code or name"
      />
      <div className="oxsp-tablewrap">
        <table>
          <thead>
            <tr>
              <th>Part</th>
              <th>Unit</th>
              <th>Min target</th>
              <th>Stock source</th>
              <th>Used quantity</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.spare_id}>
                <td>
                  <b>{r.spare_name}</b>
                  <small>{r.spare_code}</small>
                </td>
                <td>{r.unit}</td>
                <td>{fmt(r.min_stock)}</td>
                <td>
                  <span
                    className={
                      "oxsp-pill " + (!r.stock_source ? "missing" : "")
                    }
                  >
                    {r.stock_source ? human(r.stock_source) : "Not configured"}
                  </span>
                </td>
                <td>
                  {fmt(r.consumed_qty)} {r.unit}
                </td>
                <td>{r.is_active ? "Active" : "Inactive"}</td>
                <td className="oxsp-actions">
                  {access.config && (
                    <>
                      <button onClick={() => opened("spare", r)}>Edit</button>
                      <button onClick={() => opened("stock", r)}>
                        Stock setup
                      </button>
                    </>
                  )}
                  {access.issue && r.is_active && r.stock_config_id && (
                    <button onClick={() => opened("issue", r)}>Use</button>
                  )}
                </td>
              </tr>
            ))}
            {!filtered.length && (
              <tr>
                <td colSpan="7" className="oxsp-empty">
                  No matching spares. Add real parts through Spare Catalog.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function SpareUsage({ access, opened, usage }) {
  return (
    <section className="oxsp-panel">
      <div className="oxsp-row">
        <div>
          <h2>Maintenance consumption history</h2>
          <p>Parts issued against maintenance executions</p>
        </div>
        {access.issue && (
          <button className="oxsp-primary" onClick={() => opened("issue")}>
            + Record usage
          </button>
        )}
      </div>
      {!access.report ? (
        <p>No reporting permission granted.</p>
      ) : (
        <div className="oxsp-tablewrap">
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Spare</th>
                <th>Machine</th>
                <th>Quantity</th>
                <th>Stock source</th>
                <th>Issue reference</th>
              </tr>
            </thead>
            <tbody>
              {usage.map((u) => (
                <tr key={u.event_id}>
                  <td>{new Date(u.consumed_ts).toLocaleString()}</td>
                  <td>
                    <b>{u.spare_name}</b>
                    <small>{u.spare_code}</small>
                  </td>
                  <td>{u.machine_name || u.machine_id}</td>
                  <td>
                    {fmt(u.qty)} {u.unit}
                  </td>
                  <td>{human(u.stock_source)}</td>
                  <td>{u.inventory_issue_reference || "—"}</td>
                </tr>
              ))}
              {!usage.length && (
                <tr>
                  <td colSpan="6" className="oxsp-empty">
                    No recorded maintenance consumption yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function StockSetup({ spares, access, opened }) {
  return (
    <section className="oxsp-panel">
      <h2>Stock source configuration</h2>
      <p>Choose how stock is tracked for each spare.</p>
      <div className="oxsp-cards">
        {spares
          .filter((s) => s.is_active)
          .map((s) => (
            <div className="oxsp-stockcard" key={s.spare_id}>
              <b>{s.spare_name}</b>
              <small>{s.spare_code}</small>
              <span>
                {s.stock_source ? human(s.stock_source) : "Setup required"}
              </span>
              <small>
                Min target: {fmt(s.min_stock)} {s.unit}
              </small>
              {access.config && (
                <button onClick={() => opened("stock", s)}>
                  Configure source
                </button>
              )}
            </div>
          ))}
      </div>
    </section>
  );
}
