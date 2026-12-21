import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Search, UserPlus } from 'lucide-react';
import { api } from '../../api/client';
import { CareRequestsCoordinator } from '../../components/CareRequestsCoordinator';
import { PermissionField, PermissionGate } from '../../components/PermissionGate';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, Input, Label, Select, StatusBadge } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { PERMISSIONS } from '../../types';

export function ReceptionDashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [searchQ, setSearchQ] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<{ id: string; uhid: string; fullName: string; phone?: string | null; email?: string | null; address?: string | null } | null>(null);

  const [walkName, setWalkName] = useState('');
  const [walkPhone, setWalkPhone] = useState('');
  const [walkDocId, setWalkDocId] = useState('');
  const [walkComplaint, setWalkComplaint] = useState('');

  const { data: patients = [] } = useQuery({
    queryKey: ['reception-patients'],
    queryFn: () => api.get<{ id: string; uhid: string; fullName: string; gender: string; phone?: string | null; email?: string | null; address?: string | null }[]>('/patients'),
  });

  const { data: searchRes } = useQuery({
    queryKey: ['reception-search', searchQ],
    queryFn: () =>
      api.get<{
        patients: { id: string; uhid: string; fullName: string; phone?: string | null }[];
        appointments: { id: string; appointmentCode: string; status: string; scheduledStart: string; patient: { fullName: string }; doctor: { user: { fullName: string } } }[];
      }>(`/reception/search?q=${encodeURIComponent(searchQ)}`),
    enabled: searchQ.trim().length >= 2,
  });

  const { data: queue = [] } = useQuery({
    queryKey: ['reception-queue'],
    queryFn: () =>
      api.get<{ id: string; visitCode: string; tokenNumber: number; status: string; patient: { fullName: string; uhid: string }; doctor: { user: { fullName: string } }; department: { name: string } }[]>(
        '/reception/queue'
      ),
  });

  const { data: doctors = [] } = useQuery({
    queryKey: ['reception-doc-avail'],
    queryFn: () => api.get<{ id: string; consultationFee: string | number; user: { fullName: string }; department: { name: string } }[]>('/reception/doctor-availability'),
  });

  const checkIn = useMutation({
    mutationFn: (appointmentId: string) => api.post<{ tokenNumber: number }>(`/reception/check-in/${appointmentId}`),
    onSuccess: (v) => {
      toast({ tone: 'success', title: `Checked In — Token #${v.tokenNumber}` });
      queryClient.invalidateQueries({ queryKey: ['reception-queue'] });
      queryClient.invalidateQueries({ queryKey: ['reception-search', searchQ] });
    },
  });

  const walkIn = useMutation({
    mutationFn: () =>
      api.post<{ visit: { tokenNumber: number } }>('/reception/walk-in', {
        patientInput: { fullName: walkName, phone: walkPhone, gender: 'PREFER_NOT_TO_SAY' },
        doctorId: walkDocId,
        chiefComplaint: walkComplaint,
        consultationFeePaid: true,
        paymentMethod: 'CASH',
      }),
    onSuccess: (res) => {
      setWalkName('');
      setWalkPhone('');
      setWalkComplaint('');
      toast({ tone: 'success', title: `Walk-In Registered (Token #${res.visit.tokenNumber})` });
      queryClient.invalidateQueries({ queryKey: ['reception-queue'] });
      queryClient.invalidateQueries({ queryKey: ['reception-patients'] });
    },
    onError: (e: Error) => toast({ tone: 'error', title: 'Walk-in Failed', description: e.message }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><ClipboardList className="h-6 w-6 text-[var(--accent)]" /> Reception &amp; Front Desk Dashboard</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Demographics &amp; scheduling workspace. Clinical notes and diagnoses are strictly excluded by RBAC field projection.
        </p>
      </div>

      {/* Omnibox Appointment & Patient Search */}
      <Card>
        <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Search className="h-4 w-4 text-[var(--accent)]" /> Appointment Check-In &amp; Quick Search</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Input value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Search UHID, Appointment Code (APT-...), Name, or Phone..." />
          {searchRes && (
            <div className="grid md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-2">
                {searchRes.appointments.map((a) => (
                  <div key={a.id} className="rounded-lg border border-[var(--border)] p-3 flex justify-between items-center">
                    <div>
                      <div className="font-semibold">{a.appointmentCode} — {a.patient.fullName}</div>
                      <div className="text-[var(--text-secondary)]">{a.doctor.user.fullName}</div>
                    </div>
                    {a.status === 'CONFIRMED' ? (
                      <PermissionGate permission={PERMISSIONS.APPOINTMENT_CHECKIN}>
                        <Button size="sm" onClick={() => checkIn.mutate(a.id)}>Check In</Button>
                      </PermissionGate>
                    ) : (
                      <StatusBadge status={a.status} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid lg:grid-cols-12 gap-6">
        <PermissionGate permission={PERMISSIONS.PATIENT_CREATE}>
          <Card className="lg:col-span-5">
            <CardHeader><CardTitle className="flex items-center gap-2"><UserPlus className="h-4 w-4 text-[var(--accent)]" /> Walk-In OPD Registration</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid sm:grid-cols-2 gap-2">
                <div><Label>Full Name</Label><Input value={walkName} onChange={(e) => setWalkName(e.target.value)} /></div>
                <div><Label>Mobile</Label><Input value={walkPhone} onChange={(e) => setWalkPhone(e.target.value)} /></div>
              </div>
              <div>
                <Label>Specialist</Label>
                <Select value={walkDocId} onChange={(e) => setWalkDocId(e.target.value)}>
                  <option value="">Choose Doctor...</option>
                  {doctors.map((d) => <option key={d.id} value={d.id}>{d.user.fullName} ({d.department.name}) — INR {Number(d.consultationFee).toFixed(0)}</option>)}
                </Select>
              </div>
              <div><Label>Visit Reason</Label><Input value={walkComplaint} onChange={(e) => setWalkComplaint(e.target.value)} /></div>
              <Button disabled={!walkName || !walkPhone || !walkDocId} isLoading={walkIn.isPending} onClick={() => walkIn.mutate()}>Register Walk-In &amp; Issue Token</Button>
            </CardContent>
          </Card>
        </PermissionGate>

        <Card className="lg:col-span-7">
          <CardHeader><CardTitle>Live OPD Waiting Room Queue</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {queue.map((q) => (
              <div key={q.id} className="rounded-lg border border-[var(--border)] p-3 flex justify-between items-center text-xs">
                <div>
                  <div className="flex items-center gap-2"><Badge tone="cyan">Token #{q.tokenNumber}</Badge><span className="font-semibold text-sm">{q.patient.fullName}</span></div>
                  <div className="text-[var(--text-secondary)] mt-0.5">{q.doctor.user.fullName} ({q.department.name})</div>
                </div>
                <StatusBadge status={q.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Field-Level Permission Table & Inspector */}
      <Card>
        <CardHeader><CardTitle>Patient Registry (Basic Demographics Only)</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            rows={patients}
            searchableText={(r) => `${r.uhid} ${r.fullName} ${r.phone || ''}`}
            columns={[
              { key: 'uhid', header: 'UHID', render: (r) => <span className="font-mono text-[var(--accent)]">{r.uhid}</span> },
              { key: 'name', header: 'Patient Name', render: (r) => <span className="font-semibold">{r.fullName}</span> },
              { key: 'phone', header: 'Phone', render: (r) => r.phone ?? '—' },
              { key: 'actions', header: 'Inspect', render: (r) => <Button size="sm" variant="outline" onClick={() => setSelectedPatient(r)}>Details</Button> },
            ]}
          />
          {selectedPatient && (
            <div className="grid sm:grid-cols-3 gap-3 pt-3 border-t border-[var(--border)]">
              <PermissionField
                label="Phone"
                value={selectedPatient.phone}
                viewPermission={PERMISSIONS.PATIENT_PHONE_VIEW}
                editPermission={PERMISSIONS.PATIENT_PHONE_EDIT}
                onSave={async (v) => {
                  await api.patch(`/patients/${selectedPatient.id}/record`, { phone: v });
                  toast({ tone: 'success', title: 'Phone Updated' });
                  queryClient.invalidateQueries({ queryKey: ['reception-patients'] });
                }}
              />
              <PermissionField
                label="Email"
                value={selectedPatient.email}
                viewPermission={PERMISSIONS.PATIENT_EMAIL_VIEW}
                editPermission={PERMISSIONS.PATIENT_EMAIL_EDIT}
                onSave={async (v) => {
                  await api.patch(`/patients/${selectedPatient.id}/record`, { email: v });
                  toast({ tone: 'success', title: 'Email Updated' });
                  queryClient.invalidateQueries({ queryKey: ['reception-patients'] });
                }}
              />
              {/* Notice: Diagnosis & Allergies fields are completely hidden for Receptionist */}
              <PermissionField
                label="Clinical Diagnosis"
                value="Restricted"
                viewPermission={PERMISSIONS.PATIENT_DIAGNOSIS_VIEW}
                editPermission={PERMISSIONS.PATIENT_DIAGNOSIS_EDIT}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <CareRequestsCoordinator />
    </div>
  );
}
