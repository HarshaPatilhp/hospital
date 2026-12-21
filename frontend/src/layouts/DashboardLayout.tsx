import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  BedDouble,
  Bell,
  ChevronRight,
  ClipboardList,
  CreditCard,
  FlaskConical,
  HeartPulse,
  Home,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Pill,
  Settings,
  ShieldCheck,
  Siren,
  Stethoscope,
  UserCheck,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { ThemeToggle } from '../components/ThemeToggle';
import { Badge, Button } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useHospitalSettings } from '../hooks/useHospitalSettings';
import { PERMISSIONS, ROLE_CODES, type PermissionCode } from '../types';

interface SidebarItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  show: boolean;
}

export function DashboardLayout() {
  const { user, logout, hasPermission, hasRole } = useAuth();
  const { data: hospital } = useHospitalSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const { data: notifications = [] } = useQuery({
    queryKey: ['my-notifications'],
    queryFn: () =>
      api.get<{ id: string; title: string; message: string; readAt: string | null; createdAt: string }[]>(
        '/notifications'
      ),
    enabled: Boolean(user),
    refetchInterval: 30000,
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-notifications'] }),
  });

  const unread = notifications.filter((n) => !n.readAt).length;
  const can = (p: PermissionCode) => hasPermission(p);

  const navItems: SidebarItem[] = [
    {
      to: '/dashboard/patient',
      label: 'Patient Portal',
      icon: <UserCheck className="h-4 w-4 shrink-0" />,
      show: hasRole(ROLE_CODES.PATIENT) || can(PERMISSIONS.PATIENT_OWN),
    },
    {
      to: '/dashboard/doctor',
      label: 'Doctor Workspace',
      icon: <Stethoscope className="h-4 w-4 shrink-0" />,
      show: hasRole(ROLE_CODES.DOCTOR),
    },
    {
      to: '/dashboard/nurse',
      label: 'Nursing Station',
      icon: <HeartPulse className="h-4 w-4 shrink-0" />,
      show: hasRole(ROLE_CODES.NURSE) || can(PERMISSIONS.NURSING_VITALS_CREATE),
    },
    {
      to: '/dashboard/reception',
      label: 'Reception & OPD',
      icon: <ClipboardList className="h-4 w-4 shrink-0" />,
      show: can(PERMISSIONS.APPOINTMENT_CHECKIN) || hasRole(ROLE_CODES.RECEPTIONIST),
    },
    {
      to: '/dashboard/emergency',
      label: 'Emergency Triage',
      icon: <Siren className="h-4 w-4 shrink-0" />,
      show: can(PERMISSIONS.EMERGENCY_VIEW),
    },
    {
      to: '/dashboard/operations',
      label: 'Wards & IPD Beds',
      icon: <BedDouble className="h-4 w-4 shrink-0" />,
      show: can(PERMISSIONS.WARD_VIEW) && !hasRole(ROLE_CODES.PATIENT),
    },
    {
      to: '/dashboard/lab',
      label: 'Laboratory',
      icon: <FlaskConical className="h-4 w-4 shrink-0" />,
      show: can(PERMISSIONS.LAB_REPORT_VIEW) && !hasRole(ROLE_CODES.PATIENT),
    },
    {
      to: '/dashboard/pharmacy',
      label: 'Pharmacy',
      icon: <Pill className="h-4 w-4 shrink-0" />,
      show: can(PERMISSIONS.PHARMACY_VIEW) && !hasRole(ROLE_CODES.PATIENT),
    },
    {
      to: '/dashboard/billing',
      label: 'Billing & Finance',
      icon: <CreditCard className="h-4 w-4 shrink-0" />,
      show: can(PERMISSIONS.BILLING_VIEW_ALL),
    },
    {
      to: '/dashboard/manager',
      label: 'Hospital Manager',
      icon: <BarChart3 className="h-4 w-4 shrink-0" />,
      show: can(PERMISSIONS.ANALYTICS_VIEW),
    },
    {
      to: '/dashboard/admin',
      label: 'Hospital Admin',
      icon: <Settings className="h-4 w-4 shrink-0" />,
      show: can(PERMISSIONS.HOSPITAL_CONFIG_EDIT) || can(PERMISSIONS.STAFF_VIEW),
    },
    {
      to: '/dashboard/super-admin',
      label: 'Super Admin RBAC',
      icon: <ShieldCheck className="h-4 w-4 shrink-0" />,
      show: can(PERMISSIONS.STAFF_MANAGE_PERMISSIONS) || hasRole(ROLE_CODES.SUPER_ADMIN),
    },
  ].filter((x) => x.show);

  const sectionTitle =
    navItems.find((i) => location.pathname.startsWith(i.to))?.label || 'Workspace';

  const handleLogout = async () => {
    const wasPatient = hasRole(ROLE_CODES.PATIENT) && user?.roles.length === 1;
    await logout();
    navigate(wasPatient ? '/patient/login' : '/staff/login');
  };

  return (
    <div className="min-h-screen flex bg-[var(--background)] text-[var(--text-primary)]">
      {/* Desktop Collapsible Sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 76 : 256 }}
        transition={{ duration: 0.2 }}
        className="hidden lg:flex flex-col border-r border-[var(--border)] bg-[var(--surface)] shrink-0"
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--border)]">
          {!collapsed && (
            <Link to="/" className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500 text-white flex items-center justify-center shrink-0">
                <Activity className="h-4 w-4" />
              </div>
              <div className="truncate">
                <div className="text-xs font-bold tracking-wide truncate">K. SUVIDHA</div>
                <div className="text-[10px] text-[var(--accent)]">Digital Hospital</div>
              </div>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
            aria-label="Toggle Sidebar"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              title={item.label}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--primary)]/15 text-[var(--primary-hover)] border border-[var(--primary)]/30'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              {item.icon}
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="p-2.5 border-t border-[var(--border)] space-y-1">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
          >
            <Home className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Public Website</span>}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-xs text-rose-400 hover:bg-rose-500/10"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </motion.aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 bg-[var(--surface)] border-r border-[var(--border)] flex flex-col p-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">K. SUVIDHA HOSPITAL</span>
              <button type="button" onClick={() => setMobileOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <nav className="flex-1 space-y-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-[var(--primary)]/20 text-[var(--primary-hover)]' : 'text-[var(--text-secondary)]'
                    }`
                  }
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
            <Button variant="danger" size="sm" onClick={handleLogout}>Sign Out</Button>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-[var(--border)] glass-surface px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]"
              aria-label="Open Menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] truncate">
              <span className="hidden sm:inline">{hospital?.hospitalName ?? 'K. SUVIDHA HOSPITAL'}</span>
              <ChevronRight className="h-3.5 w-3.5 hidden sm:inline" />
              <span className="font-semibold text-[var(--text-primary)] truncate">{sectionTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 relative">
            <ThemeToggle />

            {/* Notification Center */}
            <button
              type="button"
              onClick={() => {
                setNotifOpen((o) => !o);
                setProfileOpen(false);
              }}
              className="relative rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              aria-label="Notification Center"
            >
              <Bell className="h-4 w-4" />
              {unread > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[16px] rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white flex items-center justify-center">
                  {unread}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl p-3 z-50">
                <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
                  <span className="text-xs font-semibold">Notifications</span>
                  <button type="button" onClick={() => setNotifOpen(false)} className="text-xs text-[var(--text-secondary)]">Close</button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border)] mt-1">
                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[var(--text-secondary)]">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className={`py-2.5 px-2 text-xs ${n.readAt ? 'opacity-60' : 'bg-blue-500/5'}`}>
                        <div className="font-semibold">{n.title}</div>
                        <div className="text-[var(--text-secondary)] mt-0.5">{n.message}</div>
                        {!n.readAt && (
                          <button
                            type="button"
                            onClick={() => markReadMutation.mutate(n.id)}
                            className="mt-1 text-[var(--accent)] font-medium hover:underline"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* User Profile Menu */}
            <button
              type="button"
              onClick={() => {
                setProfileOpen((o) => !o);
                setNotifOpen(false);
              }}
              className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-left"
            >
              <div className="h-6 w-6 rounded-full bg-blue-600/30 text-blue-300 flex items-center justify-center text-xs font-bold">
                {user?.fullName?.slice(0, 2).toUpperCase()}
              </div>
              <div className="hidden sm:block leading-tight">
                <div className="text-xs font-semibold max-w-[140px] truncate">{user?.fullName}</div>
                <div className="text-[10px] text-[var(--accent)]">{user?.roles[0]?.replace(/_/g, ' ')}</div>
              </div>
            </button>

            {profileOpen && (
              <div className="absolute right-0 top-12 w-64 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl p-4 z-50 space-y-3 text-xs">
                <div>
                  <div className="font-bold text-sm">{user?.fullName}</div>
                  <div className="text-[var(--text-secondary)]">{user?.email || user?.phone}</div>
                  {(user?.uhid || user?.employeeCode) && (
                    <div className="mt-1 text-[var(--accent)] font-mono">
                      ID: {user.uhid || user.employeeCode}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  {user?.roles.map((r) => (
                    <Badge key={r} tone="blue">{r}</Badge>
                  ))}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Granted Permissions: {user?.permissions.length ?? 0}
                </div>
                <Button variant="danger" size="sm" className="w-full" onClick={handleLogout}>
                  Sign Out
                </Button>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
