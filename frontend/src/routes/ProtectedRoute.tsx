import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Alert } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import type { PermissionCode } from '../types';

export function ProtectedRoute({
  children,
  requiredPermission,
  loginPath = '/staff/login',
}: {
  children: React.ReactNode;
  requiredPermission?: PermissionCode;
  loginPath?: string;
}) {
  const { user, isLoading, hasPermission } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--background)] text-sm text-[var(--text-secondary)]">
        Verifying session &amp; permissions...
      </div>
    );
  }

  if (!user) {
    return <Navigate to={loginPath} state={{ from: location.pathname }} replace />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return (
      <Alert tone="rose" title="Access Denied (403)">
        Your account does not hold the required permission ({requiredPermission}) to view this module.
      </Alert>
    );
  }

  return <>{children}</>;
}
