import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Download, Settings, ShieldCheck, Users } from 'lucide-react';
import { api, getStoredTokens } from '../../api/client';
import { InteractiveBarChart } from '../../components/MedicalVisuals';
import { CareRequestsCoordinator } from '../../components/CareRequestsCoordinator';
import { PermissionField, PermissionGate } from '../../components/PermissionGate';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, Input, Label, Select, StatCard, StatusBadge } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { PERMISSIONS } from '../../types';

export function ManagerDashboard() {
  const [deptId, setDeptId] = useState('');
  const { data: depts = [] } = useQuery({ queryKey: ['public-departments'], queryFn: () => api.get<{ id: string; name: string }[]>('/public/departments') });
  const { data } = useQuery({
    queryKey: ['analytics-dashboard', deptId],
    queryFn: () =>
      api.get<{
        kpis: {
          totalPatients: number;
          todayAppointments: number;
          waitingPatients: number;
          activeAdmissions: number;
          bedOccupancyPercent: number;
          pendingLabOrders: number;
          outstandingBalance: number;
          dailyRevenue: number;
          totalRevenue: number;
          lowStockCount: number;
          avgLabTurnaroundHours: number;
        };
        departmentActivity: { id: string; name: string; appointmentsCount: number; admissionsCount: number }[];
      }>(`/analytics/dashboard${deptId ? `?departmentId=${deptId}` : ''}`),
  });

  const exportCsv = async () => {
    const { accessToken } = getStoredTokens();
    const base = import.meta.env.VITE_API_BASE_URL || '/api/v1';
    const res = await fetch(`${base}/analytics/export`, { headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {} });
    const text = await res.text();
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'suvidha-operational-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const k = data?.kpis;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><BarChart3 className="h-6 w-6 text-[var(--accent)]" /> Hospital Manager &amp; Executive Analytics</h1>
          <p className="text-xs text-[var(--text-secondary)]">Real-time operational metrics, bed occupancy, lab turnaround, and revenue trends.</p>
        </div>
        <div className="flex gap-2">
          <Select value={deptId} onChange={(e) => setDeptId(e.target.value)} className="w-44 h-9 text-xs">
            <option value="">All Departments</option>
            {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
          <Button size="sm" variant="outline" onClick={exportCsv}><Download className="h-4 w-4" /> Export CSV</Button>
        </div>
      </div>

      {k && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard label="Registered Patients" value={k.totalPatients} tone="blue" />
          <StatCard label="Today Appointments" value={k.todayAppointments} tone="cyan" />
          <StatCard label="Bed Occupancy" value={`${k.bedOccupancyPercent}%`} hint={`${k.activeAdmissions} active IPD`} tone="amber" />
          <StatCard label="Pending Lab Orders" value={k.pendingLabOrders} hint={`Avg TAT: ${k.avgLabTurnaroundHours}h`} tone="blue" />
          <StatCard label="Total Revenue" value={`INR ${k.totalRevenue.toFixed(0)}`} hint={`Due: INR ${k.outstandingBalance.toFixed(0)}`} tone="emerald" />
        </div>
      )}

      <Card>
        <CardHeader><CardTitle>Department Workload Distribution</CardTitle></CardHeader>
        <CardContent>
          {data?.departmentActivity && (
            <InteractiveBarChart
              data={data.departmentActivity.map((d) => ({
                label: d.name,
                primaryValue: d.appointmentsCount,
                secondaryValue: d.admissionsCount,
              }))}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function HospitalAdminDashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [hospName, setHospName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [selectedPt, setSelectedPt] = useState<{ id: string; uhid: string; fullName: string; phone?: string | null; address?: string | null } | null>(null);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffCode, setStaffCode] = useState('');
  const [staffRole, setStaffRole] = useState('NURSE');

  useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => {
      const s = await api.get<{ hospitalName: string; emergencyPhone: string }>('/admin/settings');
      setHospName(s.hospitalName);
      setEmergencyPhone(s.emergencyPhone);
      return s;
    },
  });

  const { data: doctors = [] } = useQuery({
    queryKey: ['admin-doctors'],
    queryFn: () => api.get<{ id: string; specialization: string; isActive: boolean; isSampleData: boolean; user: { fullName: string }; department: { name: string } }[]>('/admin/doctors'),
  });

  const { data: staff = [] } = useQuery({
    queryKey: ['admin-staff'],
    queryFn: () => api.get<{ id: string; fullName: string; email: string; status: string; roleAssignments: { role: { code: string } }[] }[]>('/admin/staff'),
  });

  const { data: patients = [] } = useQuery({
    queryKey: ['admin-patients'],
    queryFn: () => api.get<{ id: string; uhid: string; fullName: string; phone?: string | null; address?: string | null }[]>('/patients'),
  });

  const saveConfig = useMutation({
    mutationFn: () => api.patch('/admin/settings', { hospitalName: hospName, emergencyPhone }),
    onSuccess: () => { toast({ tone: 'success', title: 'Hospital Configuration Saved' }); queryClient.invalidateQueries({ queryKey: ['public-hospital'] }); },
  });

  const toggleDoc = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api.patch(`/admin/doctors/${id}`, { isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-doctors'] }),
  });

  const createStaff = useMutation({
    mutationFn: () =>
      api.post('/admin/staff', {
        fullName: staffName,
        email: staffEmail,
        phone: '9800000099',
        password: 'Suvidha@2026!',
        roleCode: staffRole,
        employeeCode: staffCode,
        designation: staffRole.replace(/_/g, ' '),
      }),
    onSuccess: () => {
      setStaffName('');
      setStaffEmail('');
      setStaffCode('');
      toast({ tone: 'success', title: 'Staff Account Created' });
      queryClient.invalidateQueries({ queryKey: ['admin-staff'] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Settings className="h-6 w-6 text-[var(--accent)]" /> Hospital Administration Dashboard</h1>
        <p className="text-xs text-[var(--text-secondary)]">Hospital settings, doctor activation, staff provisioning, and permission-projected patient registry.</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <PermissionGate permission={PERMISSIONS.HOSPITAL_CONFIG_EDIT}>
          <Card>
            <CardHeader><CardTitle>Hospital Configuration</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div><Label>Hospital Name</Label><Input value={hospName} onChange={(e) => setHospName(e.target.value)} /></div>
              <div><Label>Emergency Helpline</Label><Input value={emergencyPhone} onChange={(e) => setEmergencyPhone(e.target.value)} /></div>
              <Button size="sm" onClick={() => saveConfig.mutate()}>Update Settings</Button>
            </CardContent>
          </Card>
        </PermissionGate>

        <PermissionGate permission={PERMISSIONS.DOCTOR_MANAGE}>
          <Card>
            <CardHeader><CardTitle>Doctors Roster</CardTitle></CardHeader>
            <CardContent className="space-y-2.5">
              {doctors.map((d) => (
                <div key={d.id} className="rounded border border-[var(--border)] p-3 flex justify-between items-center text-xs">
                  <div>
                    <div className="font-semibold text-sm">{d.user.fullName}</div>
                    <div className="text-[var(--text-secondary)]">{d.department.name} • {d.specialization}</div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => toggleDoc.mutate({ id: d.id, isActive: !d.isActive })}>{d.isActive ? 'Deactivate' : 'Activate'}</Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </PermissionGate>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <PermissionGate permission={PERMISSIONS.STAFF_CREATE}>
          <Card className="lg:col-span-4 h-fit">
            <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-4 w-4 text-[var(--accent)]" /> Provision Staff</CardTitle></CardHeader>
            <CardContent className="space-y-2.5">
              <Input value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Full Name" />
              <Input value={staffEmail} onChange={(e) => setStaffEmail(e.target.value)} placeholder="Email" />
              <Input value={staffCode} onChange={(e) => setStaffCode(e.target.value)} placeholder="Staff Code (EMP-...)" />
              <Select value={staffRole} onChange={(e) => setStaffRole(e.target.value)}>
                <option value="NURSE">Nurse</option><option value="RECEPTIONIST">Receptionist</option><option value="LAB_TECHNICIAN">Lab Tech</option><option value="PHARMACIST">Pharmacist</option><option value="BILLING_EXECUTIVE">Billing</option>
              </Select>
              <Button size="sm" disabled={!staffName || !staffEmail || !staffCode} onClick={() => createStaff.mutate()}>Create Staff</Button>
            </CardContent>
          </Card>
        </PermissionGate>

        <Card className="lg:col-span-8">
          <CardHeader><CardTitle>Staff &amp; Personnel Directory</CardTitle></CardHeader>
          <CardContent>
            <DataTable
              rows={staff}
              searchableText={(u) => `${u.fullName} ${u.email}`}
              columns={[
                { key: 'name', header: 'Name', render: (u) => <span className="font-semibold">{u.fullName}</span> },
                { key: 'email', header: 'Email', render: (u) => u.email },
                { key: 'role', header: 'Role', render: (u) => u.roleAssignments.map((r) => <Badge key={r.role.code} tone="blue">{r.role.code}</Badge>) },
                { key: 'st', header: 'Status', render: (u) => <StatusBadge status={u.status} /> },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Patient Registry (Field-Level Permissions Active)</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            rows={patients}
            searchableText={(p) => `${p.uhid} ${p.fullName}`}
            columns={[
              { key: 'uhid', header: 'UHID', render: (p) => <span className="font-mono text-[var(--accent)]">{p.uhid}</span> },
              { key: 'name', header: 'Name', render: (p) => p.fullName },
              { key: 'phone', header: 'Phone', render: (p) => p.phone ?? 'Hidden' },
              { key: 'act', header: 'Inspect', render: (p) => <Button size="sm" variant="outline" onClick={() => setSelectedPt(p)}>Inspect Fields</Button> },
            ]}
          />
          {selectedPt && (
            <div className="grid sm:grid-cols-3 gap-3 pt-3 border-t border-[var(--border)]">
              <PermissionField
                label="Phone"
                value={selectedPt.phone}
                viewPermission={PERMISSIONS.PATIENT_PHONE_VIEW}
                editPermission={PERMISSIONS.PATIENT_PHONE_EDIT}
                onSave={async (v) => {
                  await api.patch(`/patients/${selectedPt.id}/record`, { phone: v });
                  toast({ tone: 'success', title: 'Updated' });
                  queryClient.invalidateQueries({ queryKey: ['admin-patients'] });
                }}
              />
              <PermissionField label="Address (Read-Only for Admin)" value={selectedPt.address} viewPermission={PERMISSIONS.PATIENT_ADDRESS_VIEW} editPermission={PERMISSIONS.PATIENT_ADDRESS_EDIT} />
              <PermissionField label="Diagnosis" value="Protected" viewPermission={PERMISSIONS.PATIENT_DIAGNOSIS_VIEW} editPermission={PERMISSIONS.PATIENT_DIAGNOSIS_EDIT} />
            </div>
          )}
        </CardContent>
      </Card>

      <CareRequestsCoordinator />
    </div>
  );
}

export function SuperAdminDashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedRoleId, setSelectedRoleId] = useState('');

  const { data: rbac } = useQuery({
    queryKey: ['admin-roles'],
    queryFn: () =>
      api.get<{
        roles: { id: string; code: string; name: string; description: string; permissions: { permission: { id: string; code: string } }[] }[];
        allPermissions: { id: string; code: string; resource: string }[];
      }>('/admin/roles'),
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['admin-audit'],
    queryFn: () => api.get<{ id: string; action: string; resourceType: string; actorRole: string | null; createdAt: string; actor?: { fullName: string } | null }[]>('/admin/audit-logs'),
  });

  const activeRole = rbac?.roles.find((r) => r.id === selectedRoleId) || rbac?.roles[0];
  const grantedIds = new Set(activeRole?.permissions.map((p) => p.permission.id) ?? []);

  const updatePerms = useMutation({
    mutationFn: (permissionIds: string[]) => api.patch(`/admin/roles/${activeRole!.id}/permissions`, { permissionIds }),
    onSuccess: () => {
      toast({ tone: 'success', title: `Updated Permissions for ${activeRole?.code}` });
      queryClient.invalidateQueries({ queryKey: ['admin-roles'] });
    },
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><ShieldCheck className="h-6 w-6 text-[var(--accent)]" /> Super Admin &amp; RBAC Governance</h1>
        <p className="text-xs text-[var(--text-secondary)]">Live role permission matrix governance and immutable security audit log monitoring.</p>
      </div>

      <PermissionGate permission={PERMISSIONS.STAFF_MANAGE_PERMISSIONS}>
        <Card>
          <CardHeader><CardTitle>Live RBAC Permission Matrix</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Select value={activeRole?.id || ''} onChange={(e) => setSelectedRoleId(e.target.value)} className="max-w-sm">
              {rbac?.roles.map((r) => <option key={r.id} value={r.id}>{r.code} — {r.description}</option>)}
            </Select>
            {activeRole && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-80 overflow-y-auto p-1">
                {rbac?.allPermissions.map((p) => {
                  const checked = grantedIds.has(p.id);
                  return (
                    <label key={p.id} className="flex items-center gap-2 rounded border border-[var(--border)] bg-[var(--surface-elevated)]/50 px-3 py-2 text-xs">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...Array.from(grantedIds), p.id]
                            : Array.from(grantedIds).filter((id) => id !== p.id);
                          updatePerms.mutate(next);
                        }}
                      />
                      <span className="font-mono">{p.code}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </PermissionGate>

      <PermissionGate permission={PERMISSIONS.AUDIT_VIEW}>
        <Card>
          <CardHeader><CardTitle>Security &amp; Compliance Audit Log</CardTitle></CardHeader>
          <CardContent>
            <DataTable
              rows={auditLogs}
              searchableText={(l) => `${l.action} ${l.resourceType} ${l.actorRole || ''}`}
              columns={[
                { key: 'act', header: 'Action', render: (l) => <Badge tone={l.action.includes('DENIED') ? 'rose' : 'blue'}>{l.action}</Badge> },
                { key: 'res', header: 'Resource', render: (l) => l.resourceType },
                { key: 'actor', header: 'Actor', render: (l) => `${l.actor?.fullName || 'System'} (${l.actorRole || '-'})` },
                { key: 'time', header: 'Timestamp', render: (l) => new Date(l.createdAt).toLocaleString() },
              ]}
            />
          </CardContent>
        </Card>
      </PermissionGate>

      <HospitalAdminDashboard />
    </div>
  );
}
