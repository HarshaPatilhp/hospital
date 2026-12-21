import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BedDouble } from 'lucide-react';
import { api } from '../../api/client';
import { PermissionGate } from '../../components/PermissionGate';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal, Select, StatusBadge, Textarea } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { PERMISSIONS } from '../../types';

export function OperationsDashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [ptQ, setPtQ] = useState('');
  const [patientId, setPatientId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [deptId, setDeptId] = useState('');
  const [bedId, setBedId] = useState('');
  const [reason, setReason] = useState('');
  const [dischargeId, setDischargeId] = useState<string | null>(null);
  const [summary, setSummary] = useState('');

  const { data: wards = [] } = useQuery({
    queryKey: ['operations-wards'],
    queryFn: () =>
      api.get<{ id: string; name: string; wardType: string; dailyBedRate: string | number; beds: { id: string; bedCode: string; status: string; assignments: { admission: { patient: { fullName: string } } }[] }[] }[]>(
        '/operations/wards'
      ),
  });
  const { data: admissions = [] } = useQuery({
    queryKey: ['operations-admissions'],
    queryFn: () =>
      api.get<{ id: string; admissionCode: string; status: string; patient: { fullName: string }; department: { name: string }; bedAssignments: { releasedAt: string | null; bed: { bedCode: string } }[] }[]>(
        '/operations/admissions'
      ),
  });
  const { data: doctors = [] } = useQuery({
    queryKey: ['public-doctors'],
    queryFn: () => api.get<{ id: string; user: { fullName: string }; department: { id: string; name: string } }[]>('/public/doctors'),
  });
  const { data: pts = [] } = useQuery({
    queryKey: ['ops-pts', ptQ],
    queryFn: () => api.get<{ id: string; uhid: string; fullName: string }[]>(`/patients?q=${encodeURIComponent(ptQ)}`),
    enabled: ptQ.trim().length >= 2,
  });

  const admit = useMutation({
    mutationFn: () => api.post<{ admissionCode: string }>('/operations/admissions', { patientId, attendingDoctorId: doctorId, departmentId: deptId, bedId, admissionReason: reason }),
    onSuccess: (r) => {
      setReason('');
      toast({ tone: 'success', title: `Admitted (${r.admissionCode})` });
      queryClient.invalidateQueries({ queryKey: ['operations-wards'] });
      queryClient.invalidateQueries({ queryKey: ['operations-admissions'] });
    },
    onError: (e: Error) => toast({ tone: 'error', title: 'Admission Error', description: e.message }),
  });

  const discharge = useMutation({
    mutationFn: () =>
      api.post(`/operations/admissions/${dischargeId}/discharge`, {
        clinicalSummary: summary,
        conditionAtDischarge: 'Stable',
        medicationsAdvice: 'Continue discharge medications',
        followUpInstructions: 'Follow up in OPD within 7 days',
      }),
    onSuccess: () => {
      setDischargeId(null);
      setSummary('');
      toast({ tone: 'success', title: 'Patient Discharged & Bed Released' });
      queryClient.invalidateQueries({ queryKey: ['operations-wards'] });
      queryClient.invalidateQueries({ queryKey: ['operations-admissions'] });
    },
  });

  const availableBeds = wards.flatMap((w) => w.beds.filter((b) => b.status === 'AVAILABLE').map((b) => ({ ...b, wardName: w.name })));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2"><BedDouble className="h-6 w-6 text-[var(--accent)]" /> Wards &amp; IPD Bed Management</h1>
      <div className="grid md:grid-cols-3 gap-5">
        {wards.map((w) => (
          <Card key={w.id}>
            <CardHeader><div className="flex justify-between"><CardTitle>{w.name}</CardTitle><Badge tone="blue">{w.wardType}</Badge></div></CardHeader>
            <CardContent className="grid grid-cols-2 gap-2">
              {w.beds.map((b) => (
                <div key={b.id} className={`rounded-lg border p-2.5 text-xs ${b.status === 'AVAILABLE' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-rose-500/30 bg-rose-500/10 text-rose-300'}`}>
                  <div className="font-bold">{b.bedCode}</div>
                  <div>{b.status}</div>
                  {b.assignments[0] && <div className="truncate text-[10px]">{b.assignments[0].admission.patient.fullName}</div>}
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <PermissionGate permission={PERMISSIONS.ADMISSION_CREATE}>
          <Card className="lg:col-span-5">
            <CardHeader><CardTitle>Admit Patient &amp; Lock Bed</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div><Label>Search Patient</Label><Input value={ptQ} onChange={(e) => setPtQ(e.target.value)} />{pts.length > 0 && <Select value={patientId} onChange={(e) => setPatientId(e.target.value)} className="mt-2"><option value="">Choose...</option>{pts.map((p) => <option key={p.id} value={p.id}>{p.fullName} ({p.uhid})</option>)}</Select>}</div>
              <div><Label>Attending Doctor</Label><Select value={doctorId} onChange={(e) => { const d = doctors.find((x) => x.id === e.target.value); setDoctorId(e.target.value); if (d) setDeptId(d.department.id); }}><option value="">Select...</option>{doctors.map((d) => <option key={d.id} value={d.id}>{d.user.fullName}</option>)}</Select></div>
              <div><Label>Available Bed</Label><Select value={bedId} onChange={(e) => setBedId(e.target.value)}><option value="">Select bed...</option>{availableBeds.map((b) => <option key={b.id} value={b.id}>{b.bedCode} — {b.wardName}</option>)}</Select></div>
              <div><Label>Reason</Label><Textarea value={reason} onChange={(e) => setReason(e.target.value)} /></div>
              <Button disabled={!patientId || !doctorId || !bedId || !reason} onClick={() => admit.mutate()}>Confirm Admission</Button>
            </CardContent>
          </Card>
        </PermissionGate>

        <Card className="lg:col-span-7">
          <CardHeader><CardTitle>Admissions Registry</CardTitle></CardHeader>
          <CardContent className="space-y-2.5">
            {admissions.map((a) => (
              <div key={a.id} className="rounded-lg border border-[var(--border)] p-3 flex justify-between items-center text-xs">
                <div>
                  <div className="flex items-center gap-2 font-bold text-sm">{a.admissionCode} <StatusBadge status={a.status} /></div>
                  <div className="text-[var(--text-secondary)]">{a.patient.fullName} • {a.department.name}</div>
                </div>
                {a.status !== 'DISCHARGED' && (
                  <PermissionGate permission={PERMISSIONS.ADMISSION_DISCHARGE}>
                    <Button size="sm" variant="outline" onClick={() => setDischargeId(a.id)}>Discharge</Button>
                  </PermissionGate>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Modal open={Boolean(dischargeId)} onClose={() => setDischargeId(null)} title="Finalize IPD Discharge">
        <div className="space-y-3">
          <Label>Clinical Discharge Summary</Label>
          <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} />
          <Button className="w-full" disabled={!summary} onClick={() => discharge.mutate()}>Complete Discharge &amp; Release Bed</Button>
        </div>
      </Modal>
    </div>
  );
}
