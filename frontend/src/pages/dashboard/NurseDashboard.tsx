import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HeartPulse } from 'lucide-react';
import { api } from '../../api/client';
import { PermissionField, PermissionGate } from '../../components/PermissionGate';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Textarea } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { PERMISSIONS } from '../../types';

export function NurseDashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedAdmId, setSelectedAdmId] = useState('');

  const [temp, setTemp] = useState('37.0');
  const [pulse, setPulse] = useState('78');
  const [sys, setSys] = useState('120');
  const [dia, setDia] = useState('80');
  const [spo2, setSpo2] = useState('98');
  const [noteText, setNoteText] = useState('');
  const [medName, setMedName] = useState('');
  const [dose, setDose] = useState('');

  const { data: admissions = [] } = useQuery({
    queryKey: ['nursing-patients'],
    queryFn: () =>
      api.get<
        {
          id: string;
          admissionCode: string;
          patientId: string;
          patient: { fullName: string; uhid: string; allergies?: string[] };
          attendingDoctor: { user: { fullName: string } };
          bedAssignments: { bed: { bedCode: string } }[];
          diagnoses?: { id: string; title: string; certainty: string; icdCode: string | null }[];
          vitals: { id: string; temperatureC: string | null; pulseBpm: number | null; systolicBp: number | null; diastolicBp: number | null; spo2Percent: number | null; outOfRangeFlag: boolean; recordedAt: string }[];
          marRecords: { id: string; medicationName: string; doseGiven: string; administeredAt: string }[];
          nursingNotes: { id: string; content: string; createdAt: string }[];
        }[]
      >('/nursing/patients'),
  });

  const active = admissions.find((a) => a.id === selectedAdmId) || admissions[0];

  const logVitals = useMutation({
    mutationFn: () =>
      api.post<{ outOfRangeFlag: boolean }>('/nursing/vitals', {
        patientId: active!.patientId,
        admissionId: active!.id,
        temperatureC: Number(temp),
        pulseBpm: Number(pulse),
        systolicBp: Number(sys),
        diastolicBp: Number(dia),
        spo2Percent: Number(spo2),
      }),
    onSuccess: (r) => {
      toast({
        tone: r.outOfRangeFlag ? 'warning' : 'success',
        title: r.outOfRangeFlag ? 'Vitals Flagged for Clinician Review' : 'Vitals Recorded',
      });
      queryClient.invalidateQueries({ queryKey: ['nursing-patients'] });
    },
  });

  const logNote = useMutation({
    mutationFn: () => api.post('/nursing/notes', { patientId: active!.patientId, admissionId: active!.id, noteType: 'OBSERVATION', content: noteText }),
    onSuccess: () => {
      setNoteText('');
      toast({ tone: 'success', title: 'Nursing Note Saved' });
      queryClient.invalidateQueries({ queryKey: ['nursing-patients'] });
    },
  });

  const logMar = useMutation({
    mutationFn: () => api.post('/nursing/mar', { admissionId: active!.id, medicationName: medName, doseGiven: dose, route: 'ORAL', status: 'ADMINISTERED' }),
    onSuccess: () => {
      setMedName('');
      setDose('');
      toast({ tone: 'success', title: 'MAR Logged' });
      queryClient.invalidateQueries({ queryKey: ['nursing-patients'] });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><HeartPulse className="h-6 w-6 text-[var(--accent)]" /> Nursing Station Dashboard</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Ward patient monitoring, vitals, MAR, and nursing notes. Clinical diagnoses appear strictly read-only without edit controls.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-4">
          <CardHeader><CardTitle>Assigned Ward Patients</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {admissions.map((adm) => (
              <button
                key={adm.id}
                type="button"
                onClick={() => setSelectedAdmId(adm.id)}
                className={`w-full text-left rounded-lg border p-3 text-xs ${active?.id === adm.id ? 'border-[var(--primary)] bg-blue-500/15' : 'border-[var(--border)] bg-[var(--surface-elevated)]/40'}`}
              >
                <div className="flex justify-between font-semibold">
                  <span>{adm.patient.fullName}</span>
                  {adm.bedAssignments[0] && <Badge tone="cyan">{adm.bedAssignments[0].bed.bedCode}</Badge>}
                </div>
                <div className="text-[var(--text-secondary)] mt-0.5">{adm.admissionCode} • {adm.attendingDoctor.user.fullName}</div>
              </button>
            ))}
          </CardContent>
        </Card>

        <div className="lg:col-span-8 space-y-5">
          {active && (
            <>
              {/* Permission-aware read-only clinical context */}
              <Card>
                <CardHeader><CardTitle>Patient Clinical Context (Read-Only)</CardTitle></CardHeader>
                <CardContent className="grid sm:grid-cols-2 gap-3">
                  <PermissionField
                    label="Attending Diagnosis"
                    value={active.diagnoses?.map((d) => `${d.title} (${d.certainty})`).join('; ') || 'No diagnosis documented'}
                    viewPermission={PERMISSIONS.PATIENT_DIAGNOSIS_VIEW}
                    editPermission={PERMISSIONS.PATIENT_DIAGNOSIS_EDIT}
                  />
                  <PermissionField
                    label="Allergies"
                    value={active.patient.allergies?.join(', ') || 'None'}
                    viewPermission={PERMISSIONS.PATIENT_ALLERGIES_VIEW}
                    editPermission={PERMISSIONS.PATIENT_ALLERGIES_EDIT}
                  />
                </CardContent>
              </Card>

              <PermissionGate permission={PERMISSIONS.NURSING_VITALS_CREATE}>
                <Card>
                  <CardHeader><CardTitle>Record Vital Signs</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      <div><Label>Temp °C</Label><Input value={temp} onChange={(e) => setTemp(e.target.value)} /></div>
                      <div><Label>Pulse</Label><Input value={pulse} onChange={(e) => setPulse(e.target.value)} /></div>
                      <div><Label>Sys BP</Label><Input value={sys} onChange={(e) => setSys(e.target.value)} /></div>
                      <div><Label>Dia BP</Label><Input value={dia} onChange={(e) => setDia(e.target.value)} /></div>
                      <div><Label>SpO2 %</Label><Input value={spo2} onChange={(e) => setSpo2(e.target.value)} /></div>
                    </div>
                    <Button size="sm" onClick={() => logVitals.mutate()}>Log Vitals</Button>
                    <div className="space-y-1 pt-2 border-t border-[var(--border)] text-xs">
                      {active.vitals.map((v) => (
                        <div key={v.id} className="flex justify-between">
                          <span>T:{v.temperatureC}°C • P:{v.pulseBpm} • BP:{v.systolicBp}/{v.diastolicBp} • SpO2:{v.spo2Percent}%</span>
                          {v.outOfRangeFlag && <Badge tone="rose">Escalation Review</Badge>}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </PermissionGate>

              <div className="grid md:grid-cols-2 gap-5">
                <PermissionGate permission={PERMISSIONS.NURSING_MAR_CREATE}>
                  <Card>
                    <CardHeader><CardTitle>MAR Medication Log</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                      <Input value={medName} onChange={(e) => setMedName(e.target.value)} placeholder="Medication" />
                      <Input value={dose} onChange={(e) => setDose(e.target.value)} placeholder="Dose given" />
                      <Button size="sm" disabled={!medName || !dose} onClick={() => logMar.mutate()}>Record MAR</Button>
                      {active.marRecords.map((m) => <div key={m.id} className="text-xs text-[var(--text-secondary)]">• {m.medicationName} ({m.doseGiven})</div>)}
                    </CardContent>
                  </Card>
                </PermissionGate>

                <PermissionGate permission={PERMISSIONS.NURSING_NOTES_CREATE}>
                  <Card>
                    <CardHeader><CardTitle>Shift Nursing Notes</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                      <Textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Nursing observation..." />
                      <Button size="sm" disabled={!noteText} onClick={() => logNote.mutate()}>Save Note</Button>
                      {active.nursingNotes.map((n) => <div key={n.id} className="text-xs text-[var(--text-secondary)]">• {n.content}</div>)}
                    </CardContent>
                  </Card>
                </PermissionGate>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
