# OperateX Rules & Alerts Frontend — API-aligned package

Copy the **six module folders** into `src/features/rules-alerts/` (not `src/modules`) to match the import paths shown in Vite `routes.jsx`.

Each module has `api/<module>.service.js`, `pages/<Page>.jsx`, `pages/<Page>.css`. There is no `_shared`, `shared`, index provider or overview page. The only existing shared dependency is the application-level `src/shared/api/client.js`, already used by Tooling.

Three updated screens use the following backend endpoints from the previously supplied six-file backend package:

* Rule Engine: GET /rules, GET /rules/:id, POST /rules, PATCH /rules/:id/status, POST /rules/:id/actions, PUT and DELETE actions, POST /execute, GET /runtime.
* Alert Engine: GET/POST/PUT /rules, GET/POST /rules/:id/escalations, GET/POST /events, GET /events/:id, PATCH /events/:id/status.
* Notification Engine: GET/POST/PUT /channels, PUT /preferences, GET/POST /events, GET /events/:id, PATCH /events/:id/cancel.

`api/client.js` is expected to have a configured `/api` base prefix as in your Tooling module. If not, add the `/api` prefix at the app-wide client level only once.

**IMPORTANT**: backend mount paths must be exactly `app.use('/api/rules-alerts/rule-engine',...)` and corresponding alert/notification mounts. If you instead mount `/api/rule-engine`, update the three service root constants. Backend authenticated `req.user` must expose `company_id` and numeric `user_id`. Backend middleware permissions must authorize the operations.

Rule action creation requires the rule to be INACTIVE; activate only after adding actions. Rule event evaluation is live (not dry-run). INTERLOCK/BYPASS_WORKFLOW execution is intentionally unsupported until authorized gateway integration exists. Alert escalation configuration is persisted but an automatic escalation worker is not included. Notification events are queued only; sending requires the trusted delivery worker. No claim/complete worker endpoints are included in browser UI.

**Note:** The backend does not expose general users catalog/master lookup or full channel_config on GET. Numeric recipient ID is entered manually. Channel editing must re-enter full channel configuration, rather than read masked secrets. These limitations cannot be fixed by frontend alone.

Existing Interlock, Bypass Governance, Audit Trail pages are retained in their Tooling-style paths; their API contracts still require separate runtime testing.

Smoke test: open Rule Engine, verify GET succeeds; create an inactive rule; add a permitted ALERT action using an existing alert rule; activate; evaluate with unique test event key; check history, alerts and notifications. Confirm configured permissions.
