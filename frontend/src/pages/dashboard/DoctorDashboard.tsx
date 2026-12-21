import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, ClipboardCheck, Stethoscope } from 'lucide-react';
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
  Input,
  Label,
  Select,
  StatusBadge,
  Textarea,
} from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { PERMISSIONS } from '../../types';

const TABS = [
  'Patient Overview',
  'Medical History',
  'Consultation',
  'Diagnosis',
  'Prescription',
  'Investigations',
  'Treatment Plan',
  'Follow-up',
  'Documents',
] as const;

export function DoctorDashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [activeVisitId, setActiveVisitId] = useState('');
  const [activePatientId, setActivePatientId] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Patient Overview');

  const [chiefComplaint, setChiefComplaint] = useState('');
  const [observations, setObservations] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpNotes, setFollowUpNotes] = useState('');

  const [diagTitle, setDiagTitle] = useState('');
  const [diagIcd, setDiagIcd] = useState('');
  const [rxMedId, setRxMedId] = useState('');
  const [rxName, setRxName] = useState('');
  const [rxDosage, setRxDosage] = useState('1 tab');
  const [rxFreq, setRxFreq] = useState('BD');
  const [rxQty, setRxQty] = useState(10);
  const [testIds, setTestIds] = useState<string[]>([]);
  const [schedDay, setSchedDay] = useState(1);

  const { data: schedule } = useQuery({
    queryKey: ['doctor-schedule'],
    queryFn: () =>
      api.get<{
        appointments: { id: string; scheduledStart: string; status: string; patient: { id: string; uhid: string; fullName: string }; visit?: { id: string; tokenNumber: number } | null }[];
        queueVisits: { id: string; visitCode: string; tokenNumber: number; status: string; patientId: string; patient: { id: string; uhid: string; fullName: string } }[];
      }>('/clinical/schedule'),
  });

  const { data: chart } = useQuery({
    queryKey: ['patient-chart', activePatientId],
    queryFn: () =>
      api.get<{
        id: string;
        uhid: string;
        fullName: string;
        gender: string;
        bloodGroup: string | null;
        phone?: string | null;
        allergies?: string[];
        chronicConditions?: string[];
        consultationNotes?: { id: string; chiefComplaint: string; clinicalObservations: string; createdAt: string }[];
        diagnoses?: { id: string; title: string; certainty: string; icdCode: string | null }[];
        prescriptions?: { id: string; prescriptionCode: string; status: string; items: { id: string; medicineName: string; dosage: string }[] }[];
        labOrders?: { id: string; orderCode: string; status: string; items: { id: string; test: { name: string }; result: { valueText: string; isAbnormal: boolean } | null }[] }[];
        vitalSigns?: { id: string; temperatureC: string | null; pulseBpm: number | null; systolicBp: number | null; diastolicBp: number | null; spo2Percent: number | null }[];
        clinicalDocuments?: { id: string; title: string; documentType: string }[];
      }>(`/clinical/patients/${activePatientId}/chart`),
    enabled: Boolean(activePatientId),
  });

  const { data: labTests = [] } = useQuery({
    queryKey: ['lab-tests'],
    queryFn: () => api.get<{ id: string; code: string; name: string }[]>('/lab/tests'),
  });

  const { data: medicines = [] } = useQuery({
    queryKey: ['pharmacy-medicines'],
    queryFn: () => api.get<{ id: string; brandName: string; genericName: string; strength: string }[]>('/pharmacy/medicines'),
  });

  const saveConsultation = useMutation({
    mutationFn: () =>
      api.post(`/clinical/visits/${activeVisitId}/consultation`, {
        chiefComplaint,
        clinicalObservations: observations,
        treatmentPlan,
        followUpDate: followUpDate || null,
        followUpInstructions: followUpNotes,
      }),
    onSuccess: () => {
      toast({ tone: 'success', title: 'Consultation Saved & Completed' });
      queryClient.invalidateQueries({ queryKey: ['patient-chart', activePatientId] });
      queryClient.invalidateQueries({ queryKey: ['doctor-schedule'] });
    },
    onError: (e: Error) => toast({ tone: 'error', title: 'Error', description: e.message }),
  });

  const saveDiagnosis = useMutation({
    mutationFn: () => api.post(`/clinical/visits/${activeVisitId}/diagnoses`, { title: diagTitle, icdCode: diagIcd || undefined, certainty: 'CONFIRMED' }),
    onSuccess: () => {
      setDiagTitle('');
      setDiagIcd('');
      toast({ tone: 'success', title: 'Diagnosis Recorded' });
      queryClient.invalidateQueries({ queryKey: ['patient-chart', activePatientId] });
    },
  });

  const saveRx = useMutation({
    mutationFn: () =>
      api.post(`/clinical/visits/${activeVisitId}/prescriptions`, {
        items: [{ medicineId: rxMedId || null, medicineName: rxName, dosage: rxDosage, frequency: rxFreq, durationDays: 5, quantityPrescribed: rxQty }],
      }),
    onSuccess: () => {
      setRxName('');
      toast({ tone: 'success', title: 'Prescription Issued to Pharmacy' });
      queryClient.invalidateQueries({ queryKey: ['patient-chart', activePatientId] });
    },
  });

  const orderLabs = useMutation({
    mutationFn: () => api.post('/lab/orders', { patientId: activePatientId, visitId: activeVisitId || null, priority: 'ROUTINE', testIds }),
    onSuccess: () => {
      setTestIds([]);
      toast({ tone: 'success', title: 'Lab Order Created' });
      queryClient.invalidateQueries({ queryKey: ['patient-chart', activePatientId] });
    },
  });

  const genSlots = useMutation({
    mutationFn: () => api.post<{ slotsCreated: number }>('/clinical/doctor/schedules', { dayOfWeek: schedDay, startTime: '09:30', endTime: '13:00', slotDurationMins: 30, generateDaysAhead: 7 }),
    onSuccess: (r) => toast({ tone: 'success', title: `${r.slotsCreated} Slots Generated` }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Stethoscope className="h-6 w-6 text-[var(--accent)]" /> Doctor Clinical Dashboard</h1>
        <p className="text-xs text-[var(--text-secondary)]">Clinician-controlled 9-tab consultation, diagnosis, e-prescription, and investigation workspace.</p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader><CardTitle>Active OPD Queue</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {schedule?.queueVisits.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => { setActiveVisitId(v.id); setActivePatientId(v.patientId); }}
                  className={`w-full text-left rounded-lg border p-3 text-xs ${activeVisitId === v.id ? 'border-[var(--primary)] bg-blue-500/15' : 'border-[var(--border)] bg-[var(--surface-elevated)]/40'}`}
                >
                  <div className="flex justify-between"><Badge tone="cyan">Token #{v.tokenNumber}</Badge><StatusBadge status={v.status} /></div>
                  <div className="font-semibold text-sm mt-1">{v.patient.fullName}</div>
                  <div className="text-[var(--text-secondary)]">{v.patient.uhid}</div>
                </button>
              ))}
              {!schedule?.queueVisits.length && <p className="text-xs text-[var(--text-secondary)]">No patients waiting in queue.</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Scheduled Appointments</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {schedule?.appointments.slice(0, 6).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => { setActivePatientId(a.patient.id); setActiveVisitId(a.visit?.id || ''); }}
                  className="w-full text-left rounded-lg border border-[var(--border)] p-2.5 text-xs hover:border-[var(--primary)]"
                >
                  <div className="flex justify-between"><span className="font-semibold">{a.patient.fullName}</span><StatusBadge status={a.status} /></div>
                  <div className="text-[var(--text-secondary)] mt-0.5">{new Date(a.scheduledStart).toLocaleString()}</div>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Calendar className="h-4 w-4 text-[var(--accent)]" /> Publish OPD Slots</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <Select value={schedDay} onChange={(e) => setSchedDay(Number(e.target.value))} className="h-9 text-xs">
                <option value={1}>Monday</option><option value={2}>Tuesday</option><option value={3}>Wednesday</option><option value={4}>Thursday</option><option value={5}>Friday</option><option value={6}>Saturday</option>
              </Select>
              <Button size="sm" className="w-full" onClick={() => genSlots.mutate()}>Generate 7-Day Slots</Button>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-8">
          {!chart ? (
            <Card><CardContent className="p-10 text-center text-sm text-[var(--text-secondary)]">Select a patient from Queue or Appointments to open the clinical workspace.</CardContent></Card>
          ) : (
            <Card>
              <CardHeader className="border-b border-[var(--border)]">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <CardTitle>{chart.fullName}</CardTitle>
                    <p className="text-xs text-[var(--text-secondary)]">UHID: {chart.uhid} • {chart.gender} • Blood: {chart.bloodGroup || 'Unknown'}</p>
                  </div>
                  {chart.allergies && chart.allergies.length > 0 && <Badge tone="rose">Allergies: {chart.allergies.join(', ')}</Badge>}
                </div>
                <div className="flex flex-wrap gap-1.5 pt-3">
                  {TABS.map((t) => (
                    <Button key={t} size="sm" variant={tab === t ? 'primary' : 'outline'} onClick={() => setTab(t)}>{t}</Button>
                  ))}
                </div>
              </CardHeader>

              <CardContent className="p-5 space-y-4">
                {tab === 'Patient Overview' && (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <PermissionField label="Contact Number (Read-Only for Clinician)" value={chart.phone} viewPermission={PERMISSIONS.PATIENT_PHONE_VIEW} editPermission={PERMISSIONS.PATIENT_PHONE_EDIT} />
                    <PermissionField
                      label="Allergies"
                      value={chart.allergies?.join(', ') || 'None'}
                      viewPermission={PERMISSIONS.PATIENT_ALLERGIES_VIEW}
                      editPermission={PERMISSIONS.PATIENT_ALLERGIES_EDIT}
                      onSave={async (v) => {
                        await api.patch(`/patients/${chart.id}/record`, { allergies: v.split(',').map((s) => s.trim()).filter(Boolean) });
                        queryClient.invalidateQueries({ queryKey: ['patient-chart', activePatientId] });
                        toast({ tone: 'success', title: 'Allergies Updated' });
                      }}
                    />
                  </div>
                )}

                {tab === 'Medical History' && (
                  <div className="space-y-2">
                    {chart.consultationNotes?.map((n) => (
                      <div key={n.id} className="rounded border border-[var(--border)] p-3 text-xs"><div className="font-semibold">{n.chiefComplaint}</div><div className="text-[var(--text-secondary)] mt-1">{n.clinicalObservations}</div></div>
                    ))}
                  </div>
                )}

                {(tab === 'Consultation' || tab === 'Treatment Plan' || tab === 'Follow-up') && (
                  <PermissionGate permission={PERMISSIONS.MEDICAL_RECORD_CREATE}>
                    <div className="space-y-3">
                      {!activeVisitId && <Alert tone="amber">Check in this patient via Reception first to create an active OPD visit token.</Alert>}
                      <div><Label>Chief Complaint</Label><Input value={chiefComplaint} onChange={(e) => setChiefComplaint(e.target.value)} /></div>
                      <div><Label>Clinical Observations</Label><Textarea value={observations} onChange={(e) => setObservations(e.target.value)} /></div>
                      <div><Label>Treatment Plan</Label><Textarea value={treatmentPlan} onChange={(e) => setTreatmentPlan(e.target.value)} /></div>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div><Label>Follow-up Date</Label><Input type="date" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} /></div>
                        <div><Label>Follow-up Notes</Label><Input value={followUpNotes} onChange={(e) => setFollowUpNotes(e.target.value)} /></div>
                      </div>
                      <Button disabled={!activeVisitId || !chiefComplaint || !observations} onClick={() => saveConsultation.mutate()}>
                        <ClipboardCheck className="h-4 w-4" /> Save &amp; Complete Visit
                      </Button>
                    </div>
                  </PermissionGate>
                )}

                {tab === 'Diagnosis' && (
                  <div className="space-y-4">
                    <PermissionGate permission={PERMISSIONS.PATIENT_DIAGNOSIS_EDIT}>
                      <div className="grid sm:grid-cols-3 gap-2">
                        <Input value={diagTitle} onChange={(e) => setDiagTitle(e.target.value)} placeholder="Diagnosis..." className="sm:col-span-2" />
                        <Input value={diagIcd} onChange={(e) => setDiagIcd(e.target.value)} placeholder="ICD Code" />
                      </div>
                      <Button size="sm" disabled={!activeVisitId || !diagTitle} onClick={() => saveDiagnosis.mutate()}>Add Diagnosis</Button>
                    </PermissionGate>
                    <div className="space-y-2">{chart.diagnoses?.map((d) => <div key={d.id} className="rounded border border-[var(--border)] p-2.5 text-xs flex justify-between"><span>{d.title} {d.icdCode && `(${d.icdCode})`}</span><Badge tone="blue">{d.certainty}</Badge></div>)}</div>
                  </div>
                )}

                {tab === 'Prescription' && (
                  <div className="space-y-4">
                    <PermissionGate permission={PERMISSIONS.PRESCRIPTION_CREATE}>
                      <div className="grid sm:grid-cols-2 gap-2">
                        <Select value={rxMedId} onChange={(e) => { const m = medicines.find((x) => x.id === e.target.value); setRxMedId(e.target.value); if (m) setRxName(`${m.brandName} (${m.strength})`); }}>
                          <option value="">Select medicine...</option>
                          {medicines.map((m) => <option key={m.id} value={m.id}>{m.brandName} ({m.strength})</option>)}
                        </Select>
                        <Input value={rxName} onChange={(e) => setRxName(e.target.value)} placeholder="Medicine name" />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <Input value={rxDosage} onChange={(e) => setRxDosage(e.target.value)} placeholder="Dosage" />
                        <Input value={rxFreq} onChange={(e) => setRxFreq(e.target.value)} placeholder="Frequency" />
                        <Input type="number" value={rxQty} onChange={(e) => setRxQty(Number(e.target.value))} placeholder="Qty" />
                      </div>
                      <Button size="sm" disabled={!activeVisitId || !rxName} onClick={() => saveRx.mutate()}>Issue Prescription</Button>
                    </PermissionGate>
                    <div className="space-y-2">{chart.prescriptions?.map((rx) => <div key={rx.id} className="rounded border border-[var(--border)] p-2.5 text-xs"><div className="font-semibold">{rx.prescriptionCode}</div>{rx.items.map((i) => <div key={i.id}>• {i.medicineName} ({i.dosage})</div>)}</div>)}</div>
                  </div>
                )}

                {tab === 'Investigations' && (
                  <div className="space-y-3">
                    <PermissionGate permission={PERMISSIONS.LAB_REPORT_CREATE}>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {labTests.map((t) => (
                          <label key={t.id} className="flex items-center gap-2 rounded border border-[var(--border)] p-2 text-xs">
                            <input type="checkbox" checked={testIds.includes(t.id)} onChange={(e) => setTestIds((p) => (e.target.checked ? [...p, t.id] : p.filter((x) => x !== t.id)))} />
                            <span>{t.code} — {t.name}</span>
                          </label>
                        ))}
                      </div>
                      <Button size="sm" disabled={testIds.length === 0} onClick={() => orderLabs.mutate()}>Order Selected Tests</Button>
                    </PermissionGate>
                    <div className="space-y-2">{chart.labOrders?.map((o) => <div key={o.id} className="rounded border border-[var(--border)] p-2.5 text-xs flex justify-between"><span>{o.orderCode}</span><StatusBadge status={o.status} /></div>)}</div>
                  </div>
                )}

                {tab === 'Documents' && (
                  <div className="text-xs text-[var(--text-secondary)]">
                    {chart.clinicalDocuments?.length ? chart.clinicalDocuments.map((d) => <div key={d.id}>• {d.title}</div>) : 'No external documents uploaded.'}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
