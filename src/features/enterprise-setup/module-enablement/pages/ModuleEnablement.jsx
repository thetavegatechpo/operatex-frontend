import "../../EnterpriseSetupClean.css";
import "../../EnterpriseSetupPro.css";
import { PageHead, Btn, Drawer } from "../../shared/ui/Kit.jsx";
import React, { useCallback, useEffect, useState } from "react";
import { Alert, Button, Form, Spinner } from "react-bootstrap";
import moduleService from "../api/module.service.js";
import "./ModuleEnablement.css";
import "../../shared/EnterpriseSetupUnified.css";

export default function ModuleEnablement() {
  const [groups, setGroups] = useState([]);
  const [configOpen, setConfigOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await moduleService.getGroups();
      setGroups(Array.isArray(response?.data?.data) ? response.data.data : []);
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to load company modules.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggleGroup = async (group) => {
    if (saving || !group.is_provisioned) return;
    const nextEnabled = !Boolean(group.is_enabled);
    setSaving(group.module_group);
    setError("");
    try {
      await moduleService.updateGroup({
        module_group: group.module_group,
        is_enabled: nextEnabled,
      });
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to update module access.");
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="opx-module-page">
      <PageHead crumb="Enterprise Setup" title="Module Enablement" subtitle="Review enabled modules. Manage access from Configuration.">
        <Btn onClick={() => setConfigOpen(true)}>⚙ Configuration</Btn>
      </PageHead>
      {error && <Alert variant="danger">{error}</Alert>}
      {loading ? (
        <div className="opx-module-loading"><Spinner animation="border" size="sm" /> Loading modules...</div>
      ) : groups.length === 0 ? (
        <div className="opx-module-empty">No main modules are configured in the active module catalog.</div>
      ) : (
        <div className="opx-module-grid">
          {groups.map((group) => {
            const provisioned = Boolean(group.is_provisioned);
            const enabled = Boolean(group.is_enabled);
            const isSaving = saving === group.module_group;
            return (
              <div className="opx-module-card" key={group.module_group}>
                <div className="opx-module-top">
                  <div className="opx-module-text">
                    <h3>{group.module_group}</h3>
                    <p>{group.module_count || 0} submodules included</p>
                  </div>
                  <span className={`opx-module-status ${!provisioned ? "unlicensed" : enabled ? "enabled" : "disabled"}`}>
                    {!provisioned ? "Not licensed" : enabled ? "Enabled" : "Disabled"}
                  </span>
                </div>
                <div className="opx-module-footer">
                  <span className={`opx-module-status ${!provisioned ? "unlicensed" : enabled ? "enabled" : "disabled"}`}>
                    {!provisioned ? "Not licensed" : isSaving ? "Saving..." : enabled ? "Enabled" : "Disabled"}
                  </span>
                  {!provisioned && <span className="opx-module-note">License setup required</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Drawer show={configOpen} onClose={() => setConfigOpen(false)} title="Module configuration"
        subtitle="Enable or disable provisioned modules. Changes are saved immediately." width={560}>
        <div className="es-config-items">
          {groups.map(group => {
            const provisioned = Boolean(group.is_provisioned);
            const enabled = Boolean(group.is_enabled);
            return <div className="es-config-item" key={group.module_group}>
              <span className="es-config-item__icon">⚙</span>
              <span style={{flex:1}}><strong>{group.module_group}</strong>
                <small>{group.module_count || 0} submodules · {!provisioned ? "Not licensed" : enabled ? "Enabled" : "Disabled"}</small></span>
              <Form.Check type="switch"
                id={`config-module-${String(group.module_group).replace(/[^a-z0-9]/gi, "-")}`}
                checked={enabled} disabled={!provisioned || saving !== null}
                onChange={() => toggleGroup(group)}
                aria-label={`Enable ${group.module_group}`} />
            </div>;
          })}
        </div>
        {error && <Alert variant="danger" className="mt-3">{error}</Alert>}
      </Drawer>
    </div>
  );
}
