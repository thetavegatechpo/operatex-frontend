import { useContext, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AuthContext } from '../context/AuthContext.jsx';
import api from '../../../shared/api/client.js';

/** Single authenticated source of RBAC truth for every OperateX module.
 *  Codes come from PostgreSQL role_permission_map via /auth/my-permissions.
 *  Never infer permissions from the role name or the frontend menu.
 */
export default function useOperateXPermissions() {
  const { user, token } = useContext(AuthContext);
  const query = useQuery({
    queryKey: ['operatex','my-permissions',user?.user_id,token],
    enabled: Boolean(token && user?.user_id),
    queryFn: async () => {
      const response = await api.get('/auth/my-permissions');
      const result = response?.data;
      if (result?.success !== true) throw new Error(result?.message || 'Permission resolution failed');
      return result.data;
    },
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const codes = useMemo(() => new Set([
    ...(query.data?.permissions || []), ...(query.data?.ui_permissions || []),
  ]), [query.data]);
  const hasPermission = (code) => query.isSuccess && codes.has(code);
  return { ...query, hasPermission, permissions: codes, companyId: query.data?.company_id || null };
}
