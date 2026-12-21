import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, CalendarPlus, FileText, FlaskConical, Pill, Printer, Receipt, Shield } from 'lucide-react';
import { api } from '../../api/client';
import { PermissionField, PermissionGate } from '../../components/PermissionGate';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Label,
  Select,
  Skeleton,
  StatCard,
  StatusBadge,
  Textarea,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { PERMISSIONS, type CareRequestsDto } from '../../types';

type Tab = 'overview' | 'appointments' | 'carePrograms' | 'records' | 'labs' | 'billing' | 'profile';

export function PatientDashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>('overview');

  const [depName, setDepName] = useState('');
  const [depRel, setDepRel] = useState('');
  const [corrFix, setCorrFix] = useState('');
  const [corrReason, setCorrReason] = useState('');
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const { data: profile, isLoading: loadingProfile } = useQuery({
    queryKey: ['patient-me'],
    queryFn: () =>
      api.get<{
        id: string;
        uhid: string;
        fullName: string;
        phone?: string | null;
        email?: string | null;
        address?: string | null;
        bloodGroup: string | null;
        allergies?: string[];
        chronicConditions?: string[];
        contacts?: { id: string; name: string; relationship: string; phone: string }[];
        dependents?: { id: string; fullName: string; relationship: string; gender: string }[];
        consents?: { id: string; consentType: string; granted: boolean }[];
      }>('/patients/me'),
  });

  const { data: appointments = [] } = useQuery({
    queryKey: ['my-appointments'],
    queryFn: () =>
      api.get<
        {
          id: string;
          appointmentCode: string;
          scheduledStart: string;
          appointmentType: string;
          status: string;
          doctor: { user: { fullName: string }; department: { name: string } };
          branch?: { name: string; city: string } | null;
          visit?: { tokenNumber: number } | null;
        }[]
      >('/appointments'),
  });

  const { data: careRequests } = useQuery({
    queryKey: ['my-care-requests'],
    queryFn: () => api.get<CareRequestsDto>('/patients/me/care-requests'),
  });

  const { data: records } = useQuery({
    queryKey: ['my-records'],
    queryFn: () =>
      api.get<{
        consultations: { id: string; chiefComplaint: string; clinicalObservations: string; treatmentPlan: string | null; createdAt: string; doctor: { user: { fullName: string } } }[];
        diagnoses: { id: string; title: string; certainty: string; icdCode: string | null }[];
      }>('/patients/me/records'),
  });

  const { data: prescriptions = [] } = useQuery({
    queryKey: ['my-prescriptions'],
    queryFn: () =>
      api.get<
        {
          id: string;
          prescriptionCode: string;
          status: string;
          doctor: { user: { fullName: string } };
          items: { id: string; medicineName: string; dosage: string; frequency: string; durationDays: number }[];
        }[]
      >('/patients/me/prescriptions'),
  });

  const { data: labReports = [] } = useQuery({
    queryKey: ['my-lab-reports'],
    queryFn: () =>
      api.get<
        {
          id: string;
          orderCode: string;
          verificationStatus: string;
          orderedAt: string;
          items: { id: string; testName: string; referenceText: string | null; result: { valueText: string; unit: string | null; isAbnormal: boolean } | null }[];
        }[]
      >('/patients/me/lab-reports'),
  });

  const { data: admissions = [] } = useQuery({
    queryKey: ['my-admissions'],
    queryFn: () =>
      api.get<{ id: string; admissionCode: string; status: string; admittedAt: string; department: { name: string }; dischargeSummary?: { clinicalSummary: string; conditionAtDischarge: string } | null }[]>(
        '/patients/me/admissions'
      ),
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ['my-invoices'],
    queryFn: () =>
      api.get<{ id: string; invoiceNumber: string; status: string; totalAmount: string | number; balanceDue: string | number; createdAt: string; items: { id: string; description: string; quantity: number; lineTotal: string | number }[] }[]>(
        '/patients/me/invoices'
      ),
  });

  const updateProfileField = async (patch: Record<string, unknown>) => {
    await api.patch('/patients/me', patch);
    queryClient.invalidateQueries({ queryKey: ['patient-me'] });
    toast({ tone: 'success', title: 'Profile Updated' });
  };

  const cancelMutation = useMutation({
    mutationFn: () => api.patch(`/appointments/${cancelId}/cancel`, { reason: cancelReason }),
    onSuccess: () => {
      setCancelId(null);
      setCancelReason('');
      toast({ tone: 'info', title: 'Appointment Cancelled' });
      queryClient.invalidateQueries({ queryKey: ['my-appointments'] });
    },
    onError: (e: Error) => toast({ tone: 'error', title: 'Error', description: e.message }),
  });

  const addDependent = useMutation({
    mutationFn: () => api.post('/patients/me/dependents', { fullName: depName, relationship: depRel, gender: 'PREFER_NOT_TO_SAY' }),
    onSuccess: () => {
      setDepName('');
      setDepRel('');
      toast({ tone: 'success', title: 'Dependent Added' });
      queryClient.invalidateQueries({ queryKey: ['patient-me'] });
    },
  });

  const toggleConsent = useMutation({
    mutationFn: (payload: { consentType: string; granted: boolean }) => api.post('/patients/me/consents', payload),
    onSuccess: () => {
      toast({ tone: 'success', title: 'Consent Preference Saved' });
      queryClient.invalidateQueries({ queryKey: ['patient-me'] });
    },
  });

  const correctionMutation = useMutation({
    mutationFn: () => api.post('/patients/me/correction-requests', { recordType: 'PATIENT_RECORD', requestedFix: corrFix, reason: corrReason }),
    onSuccess: () => {
      setCorrFix('');
      setCorrReason('');
      toast({ tone: 'success', title: 'Correction Request Submitted' });
    },
  });

  const upcomingCount = appointments.filter((a) => ['CONFIRMED', 'WAITING', 'CHECKED_IN'].includes(a.status)).length;
  const totalDue = invoices.reduce((sum, i) => sum + Number(i.balanceDue), 0);

  if (loadingProfile) return <div className="space-y-4"><Skeleton className="h-28" /><Skeleton className="h-64" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge tone="cyan">UHID: {profile?.uhid}</Badge>
          <h1 className="text-2xl font-bold mt-1">Welcome, {profile?.fullName}</h1>
          <p className="text-xs text-[var(--text-secondary)]">Your personal clinical records, appointments, lab reports, and billing portal.</p>
        </div>
        <PermissionGate permission={PERMISSIONS.APPOINTMENT_CREATE}>
          <Link to="/book-appointment">
            <Button><CalendarPlus className="h-4 w-4" /> Book Appointment</Button>
          </Link>
        </PermissionGate>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Upcoming Appointments" value={upcomingCount} icon={<CalendarCheck className="h-4 w-4" />} tone="blue" />
        <StatCard label="Active Prescriptions" value={prescriptions.length} icon={<Pill className="h-4 w-4" />} tone="cyan" />
        <StatCard label="Lab Reports" value={labReports.length} icon={<FlaskConical className="h-4 w-4" />} tone="emerald" />
        <StatCard label="Pending Balance" value={`INR ${totalDue.toFixed(0)}`} icon={<Receipt className="h-4 w-4" />} tone={totalDue > 0 ? 'amber' : 'emerald'} />
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3">
        {(
          [
            ['overview', 'Overview'],
            ['appointments', 'Appointments'],
            ['carePrograms', 'Care Programs'],
            ['records', 'Medical Records & Rx'],
            ['labs', 'Lab Reports & IPD'],
            ['billing', 'Billing & Invoices'],
            ['profile', 'Profile & Privacy'],
          ] as [Tab, string][]
        ).map(([k, label]) => (
          <Button key={k} size="sm" variant={tab === k ? 'primary' : 'outline'} onClick={() => setTab(k)}>
            {label}
          </Button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Upcoming &amp; Recent Appointments</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {appointments.slice(0, 4).map((a) => (
                <div key={a.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 flex justify-between items-center text-xs">
                  <div>
                    <div className="font-semibold text-sm">{a.doctor.user.fullName}</div>
                    <div className="text-[var(--text-secondary)]">{a.doctor.department.name} • {new Date(a.scheduledStart).toLocaleString()}</div>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Recent Laboratory Reports</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {labReports.length === 0 ? (
                <EmptyState title="No Lab Reports Yet" description="Verified laboratory reports appear here once approved." />
              ) : (
                labReports.slice(0, 4).map((r) => (
                  <div key={r.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/40 p-3 flex justify-between items-center text-xs">
                    <div>
                      <div className="font-semibold">{r.orderCode}</div>
                      <div className="text-[var(--text-secondary)]">{r.items.map((i) => i.testName).join(', ')}</div>
                    </div>
                    <Badge tone={r.verificationStatus === 'VERIFIED' ? 'emerald' : 'amber'}>{r.verificationStatus.replace(/_/g, ' ')}</Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'appointments' && (
        <div className="space-y-3">
          {appointments.map((a) => (
            <Card key={a.id}>
              <CardContent className="p-4 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm">{a.appointmentCode}</span>
                    <StatusBadge status={a.status} />
                    {a.appointmentType === 'TELECONSULT' && <Badge tone="cyan">Video Consult</Badge>}
                    {a.visit && <Badge tone="cyan">Token #{a.visit.tokenNumber}</Badge>}
                  </div>
                  <div className="text-sm mt-1">
                    {a.doctor.user.fullName} ({a.doctor.department.name})
                    {a.branch ? ` • ${a.branch.city}` : ''}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">{new Date(a.scheduledStart).toLocaleString()}</div>
                </div>
                {['PENDING', 'CONFIRMED'].includes(a.status) && (
                  <PermissionGate permission={PERMISSIONS.APPOINTMENT_CANCEL}>
                    <Button size="sm" variant="danger" onClick={() => setCancelId(a.id)}>Cancel</Button>
                  </PermissionGate>
                )}
              </CardContent>
            </Card>
          ))}
          {cancelId && (
            <Card className="border-rose-500/40">
              <CardHeader><CardTitle>Cancel Appointment</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <Input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="Cancellation reason..." />
                <div className="flex gap-2">
                  <Button variant="danger" size="sm" disabled={!cancelReason} onClick={() => cancelMutation.mutate()}>Confirm Cancel</Button>
                  <Button variant="outline" size="sm" onClick={() => setCancelId(null)}>Dismiss</Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {tab === 'carePrograms' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            <Link to="/health-packages"><Button size="sm" variant="secondary">Book Health Checkup</Button></Link>
            <Link to="/home-care"><Button size="sm" variant="outline">Schedule Home Care</Button></Link>
            <Link to="/second-opinion"><Button size="sm" variant="outline">Request Second Opinion</Button></Link>
          </div>
          <div className="grid lg:grid-cols-3 gap-6">
            <Card>
              <CardHeader><CardTitle className="text-sm">Preventive Health Packages</CardTitle></CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {careRequests?.packageBookings.length ? (
                  careRequests.packageBookings.map((b) => (
                    <div key={b.id} className="rounded-lg border border-[var(--border)] p-3 space-y-1">
                      <div className="flex justify-between items-center"><span className="font-mono font-bold">{b.bookingCode}</span><StatusBadge status={b.status} /></div>
                      <div className="font-semibold text-sm">{b.package.name}</div>
                      <div className="text-[var(--text-secondary)]">Date: {new Date(b.preferredDate).toLocaleDateString()} • INR {Number(b.package.price).toFixed(0)}</div>
                    </div>
                  ))
                ) : (
                  <EmptyState title="No Health Packages" description="Booked preventive packages appear here." />
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Care at Home Visits</CardTitle></CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {careRequests?.homeCareRequests.length ? (
                  careRequests.homeCareRequests.map((h) => (
                    <div key={h.id} className="rounded-lg border border-[var(--border)] p-3 space-y-1">
                      <div className="flex justify-between items-center"><span className="font-mono font-bold">{h.requestCode}</span><StatusBadge status={h.status} /></div>
                      <div className="font-semibold text-sm">{h.serviceType.replace(/_/g, ' ')}</div>
                      <div className="text-[var(--text-secondary)]">{h.address}, {h.city} • {new Date(h.preferredDate).toLocaleDateString()}</div>
                    </div>
                  ))
                ) : (
                  <EmptyState title="No Home Care Requests" description="Doctor visits, home nursing, and home lab collections appear here." />
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Second Opinions</CardTitle></CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                {careRequests?.secondOpinions.length ? (
                  careRequests.secondOpinions.map((s) => (
                    <div key={s.id} className="rounded-lg border border-[var(--border)] p-3 space-y-1">
                      <div className="flex justify-between items-center"><span className="font-mono font-bold">{s.requestCode}</span><StatusBadge status={s.status} /></div>
                      <div className="font-semibold text-sm">{s.specialty}</div>
                      <div className="text-[var(--text-secondary)]">Mode: {s.consultationMode}</div>
                    </div>
                  ))
                ) : (
                  <EmptyState title="No Second Opinions" description="Submitted specialist second-opinion requests appear here." />
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {tab === 'records' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><FileText className="h-4 w-4 text-[var(--accent)]" /> Consultation &amp; Diagnosis History</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {records?.diagnoses.map((d) => (
                <div key={d.id} className="rounded-lg border border-[var(--border)] p-3 text-xs flex justify-between">
                  <span>{d.title} {d.icdCode && `(${d.icdCode})`}</span>
                  <Badge tone="blue">{d.certainty}</Badge>
                </div>
              ))}
              {records?.consultations.map((c) => (
                <div key={c.id} className="rounded-lg border border-[var(--border)] p-3 text-xs space-y-1">
                  <div className="font-semibold text-sm">{c.chiefComplaint}</div>
                  <div className="text-[var(--text-secondary)]">{c.clinicalObservations}</div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Prescriptions</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {prescriptions.map((rx) => (
                <div key={rx.id} className="rounded-lg border border-[var(--border)] p-3 text-xs space-y-1.5">
                  <div className="flex justify-between font-semibold"><span>{rx.prescriptionCode}</span><StatusBadge status={rx.status} /></div>
                  {rx.items.map((it) => <div key={it.id}>• {it.medicineName} — {it.dosage} ({it.frequency}, {it.durationDays}d)</div>)}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'labs' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Verified Laboratory Reports</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {labReports.map((o) => (
                <div key={o.id} className="rounded-lg border border-[var(--border)] p-3 text-xs space-y-2">
                  <div className="flex justify-between font-semibold">
                    <span>{o.orderCode}</span>
                    <Badge tone={o.verificationStatus === 'VERIFIED' ? 'emerald' : 'amber'}>{o.verificationStatus}</Badge>
                  </div>
                  {o.items.map((i) => (
                    <div key={i.id}>• {i.testName}: {i.result ? `${i.result.valueText} ${i.result.unit || ''}` : 'Pending Verification'}</div>
                  ))}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Admissions &amp; Discharge</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {admissions.map((adm) => (
                <div key={adm.id} className="rounded-lg border border-[var(--border)] p-3 text-xs space-y-1.5">
                  <div className="flex justify-between font-semibold"><span>{adm.admissionCode}</span><StatusBadge status={adm.status} /></div>
                  <div>{adm.department.name} • {new Date(adm.admittedAt).toLocaleDateString()}</div>
                  {adm.dischargeSummary && <Alert tone="emerald">{adm.dischargeSummary.clinicalSummary}</Alert>}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'billing' && (
        <div className="space-y-3">
          {invoices.map((inv) => (
            <Card key={inv.id}>
              <CardContent className="p-4 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-sm">{inv.invoiceNumber}</span>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={inv.status} />
                    <Button size="sm" variant="outline" className="no-print" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /> Print</Button>
                  </div>
                </div>
                {inv.items.map((it) => <div key={it.id} className="flex justify-between text-[var(--text-secondary)]"><span>{it.description}</span><span>INR {Number(it.lineTotal).toFixed(2)}</span></div>)}
                <div className="flex justify-between font-bold text-sm pt-2 border-t border-[var(--border)]">
                  <span>Total: INR {Number(inv.totalAmount).toFixed(2)}</span>
                  <span className={Number(inv.balanceDue) > 0 ? 'text-amber-400' : 'text-emerald-400'}>Due: INR {Number(inv.balanceDue).toFixed(2)}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Personal Details (Permission-Controlled Fields)</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <PermissionField
                label="Mobile Phone"
                value={profile?.phone}
                viewPermission={PERMISSIONS.PATIENT_PHONE_VIEW}
                editPermission={PERMISSIONS.PATIENT_PHONE_EDIT}
                onSave={(v) => updateProfileField({ phone: v })}
              />
              <PermissionField
                label="Residential Address"
                value={profile?.address}
                viewPermission={PERMISSIONS.PATIENT_ADDRESS_VIEW}
                editPermission={PERMISSIONS.PATIENT_ADDRESS_EDIT}
                onSave={(v) => updateProfileField({ address: v })}
              />
              {/* Allergies: Patient has view permission ONLY; NO edit icon rendered! */}
              <PermissionField
                label="Recorded Allergies (Clinician Managed)"
                value={profile?.allergies?.join(', ') || 'None'}
                viewPermission={PERMISSIONS.PATIENT_ALLERGIES_VIEW}
                editPermission={PERMISSIONS.PATIENT_ALLERGIES_EDIT}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Shield className="h-4 w-4 text-[var(--accent)]" /> Dependents, Consent &amp; Corrections</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                {profile?.dependents?.map((d) => <div key={d.id} className="text-xs rounded border border-[var(--border)] p-2">{d.fullName} ({d.relationship})</div>)}
                <div className="grid grid-cols-2 gap-2">
                  <Input value={depName} onChange={(e) => setDepName(e.target.value)} placeholder="Dependent name" className="h-9 text-xs" />
                  <Input value={depRel} onChange={(e) => setDepRel(e.target.value)} placeholder="Relationship" className="h-9 text-xs" />
                </div>
                <Button size="sm" disabled={!depName || !depRel} onClick={() => addDependent.mutate()}>Add Dependent</Button>
              </div>
              <div className="space-y-2 border-t border-[var(--border)] pt-3">
                {['SMS_REMINDERS', 'EMAIL_UPDATES', 'FUTURE_AI_ASSIST'].map((ct) => {
                  const granted = profile?.consents?.find((c) => c.consentType === ct)?.granted ?? false;
                  return (
                    <label key={ct} className="flex items-center justify-between text-xs">
                      <span>{ct.replace(/_/g, ' ')}</span>
                      <input type="checkbox" checked={granted} onChange={(e) => toggleConsent.mutate({ consentType: ct, granted: e.target.checked })} />
                    </label>
                  );
                })}
              </div>
              <div className="space-y-2 border-t border-[var(--border)] pt-3">
                <Label>Request Record Correction</Label>
                <Input value={corrFix} onChange={(e) => setCorrFix(e.target.value)} placeholder="Exact correction requested" className="h-9 text-xs" />
                <Textarea value={corrReason} onChange={(e) => setCorrReason(e.target.value)} placeholder="Reason..." />
                <Button size="sm" disabled={!corrFix || !corrReason} onClick={() => correctionMutation.mutate()}>Submit Request</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
