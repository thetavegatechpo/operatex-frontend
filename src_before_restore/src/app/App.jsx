import React, { Suspense } from 'react';
import { BrowserRouter } from 'react-router-dom';
import AppRoutes from './routes.jsx';
import WorkspaceBoundary from '../shared/components/WorkspaceBoundary.jsx';
import useOperateXPermissions from '../features/auth/hooks/useOperateXPermissions.js';
import api from '../shared/api/client.js';
import { RulesAlertsProvider } from '../features/rules-alerts/_shared/RulesAlertsUI.jsx';

// Use the host's existing authenticated axios instance; never create a second auth client.
const rulesAlertsRequest = config => api.request(config);

function RulesAlertsHost({ children }) {
  const { isSuccess, hasPermission } = useOperateXPermissions();
  // Until the live permission endpoint succeeds, READ uses the existing
  // protected-backend probe; WRITE/EVALUATE remain denied.
  const can = isSuccess ? hasPermission : undefined;
  return <RulesAlertsProvider request={rulesAlertsRequest} can={can}>{children}</RulesAlertsProvider>;
}

export default function App() {
  return <WorkspaceBoundary>
    <RulesAlertsHost>
      <BrowserRouter>
        <Suspense fallback={<div className="ox-visual-empty" role="status">Loading workspace…</div>}>
          <AppRoutes />
        </Suspense>
      </BrowserRouter>
    </RulesAlertsHost>
  </WorkspaceBoundary>;
}
