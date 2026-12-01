# OperateX Master Data — Enterprise Setup UI alignment

This frontend folder can replace the application's existing `master-data` frontend folder. It is not a standalone React application. Keep the main app's `shared/components`, installed `react-bootstrap` and `react-bootstrap-icons`, React Router and services as they were.

## Updated shared UI
- All 12 master pages use the same orange primary action style, white surfaces, compact tables, input styling, and drawer styling.
- Ten pages with `SearchToolbar` now use `shared/OxMasterToolbar.jsx`: status tabs, search, refresh, report and export. Runtime/Execute no longer appear on that toolbar; existing handlers/components remain in code rather than being deleted.
- Ten pages with configuration buttons use `shared/OxConfigHub.jsx`: the Configuration button opens a full-height right-side drawer listing all existing configuration actions and preserving their callbacks.
- React Bootstrap modal forms on the other modules are displayed as side drawers using `ox-master-drawer`; form controls and footer buttons use common styling.
- Machine Master: dedicated header, `shared/OxMasterForm.jsx` for Add/Edit and capability/group forms, and restored **Group Config** action (in addition to Capability Config).
- Station Master: connected its search input to filtering by station number, name, type and line; added status tabs.
- Model Master: removes the KPI stats and restyles its Add/Edit form to the same drawer design.

## Testing / integration caveats
- The supplied ZIP has module pages and services, NOT the root React app, theme variables, webpack/vite configuration or `shared/components`. It is not possible to perform a complete browser build or API workflow test from this artifact alone.
- TypeScript's JSX parser validated the updated JSX source files (syntax only). End-to-end testing against the running app and backend is still required.
- Existing workflow controls in subordinate dialogs and specialist screens have NOT been rebuilt to be pixel-identical to the Enterprise Setup Kit. The design CSS standardizes those controls but is intentionally scoped to avoid breaking operational functionality.
- The underlying backend and database are unchanged.
