import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, clearStoredTokens, getStoredTokens, setStoredTokens } from '../api/client';
import { ROLE_CODES, type AuthUser, type PermissionCode, type RoleCode } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  loginPatient: (identifier: string, password: string) => Promise<AuthUser>;
  loginPatientWithOtp: (target: string, otp: string) => Promise<AuthUser>;
  loginStaff: (identifier: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasPermission: (perm: PermissionCode) => boolean;
  hasAnyPermission: (...perms: PermissionCode[]) => boolean;
  hasRole: (role: RoleCode) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const me = await api.get<AuthUser>('/auth/me');
      setUser(me);
    } catch {
      clearStoredTokens();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const loginPatient = async (identifier: string, password: string) => {
    const res = await api.post<{ accessToken: string; refreshToken: string; user: AuthUser }>(
      '/auth/patient/login',
      { identifier, password }
    );
    setStoredTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
    return res.user;
  };

  const loginPatientWithOtp = async (target: string, otp: string) => {
    const res = await api.post<{ accessToken: string; refreshToken: string; user: AuthUser }>(
      '/auth/patient/otp/login',
      { target, otp }
    );
    setStoredTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
    return res.user;
  };

  const loginStaff = async (identifier: string, password: string) => {
    const res = await api.post<{ accessToken: string; refreshToken: string; user: AuthUser }>(
      '/auth/staff/login',
      { identifier, password }
    );
    setStoredTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors on logout
    }
    clearStoredTokens();
    setUser(null);
  };

  const hasPermission = useCallback(
    (perm: PermissionCode) => {
      if (!user) return false;
      if (user.roles.includes(ROLE_CODES.SUPER_ADMIN)) return true;
      return user.permissions.includes(perm);
    },
    [user]
  );

  const hasAnyPermission = useCallback(
    (...perms: PermissionCode[]) => perms.some((p) => hasPermission(p)),
    [hasPermission]
  );

  const hasRole = useCallback((role: RoleCode) => Boolean(user?.roles.includes(role)), [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        loginPatient,
        loginPatientWithOtp,
        loginStaff,
        logout,
        refreshUser,
        hasPermission,
        hasAnyPermission,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
