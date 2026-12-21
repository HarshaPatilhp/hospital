import { useAuth } from '../context/AuthContext';

export function usePermissions() {
  const { user, hasPermission, hasAnyPermission, hasRole } = useAuth();
  return {
    permissions: user?.permissions ?? [],
    roles: user?.roles ?? [],
    hasPermission,
    hasAnyPermission,
    hasRole,
  };
}
