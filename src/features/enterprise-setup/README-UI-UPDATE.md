# Enterprise Setup UI update

## Installation
Replace your frontend `enterprise-setup` folder with this folder (back up the original first).
The code retains the existing service modules and their relative imports. The rest of your OperateX React project is still required.

## Screen behavior
- Shift Master retains its already-modern kit Drawer, configuration, report, and grid.
- Company Master, Plant/Shop Master, Line Master, and User Role Permission use a single shared right-side form/detailed-view drawer, replacing their old Bootstrap centered popup appearance.
- All four have a **Configuration** entry point that calls their actual existing form, config, report, or tab handler.
- User Role Permission retains both the user/role/permission screens and the Department Access PermissionMatrix; they share one parent page.
- Module Enablement shows read-only module state in its overview and exposes working enable/disable switches in a Configuration drawer.
- Existing data calls and form validation handlers are unchanged. No backend/database changes.

## Scope and testing
JSX for all 11 source components parses successfully. The original production repo, dependencies, and backend weren't included, so live build, save, search and permission tests must be run in the user's app. Some legacy master tables remain powered by SmartTable and some tab styling is still controlled by the host app. Runtime/report handlers retained in the source are not deleted (to avoid regressions), although they're not exposed as top-level Runtime/Execute controls.
