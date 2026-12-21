import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Siren } from 'lucide-react';
import { api } from '../../api/client';
import { PermissionGate } from '../../components/PermissionGate';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Select, StatusBadge } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { PERMISSIONS } from '../../types';

export function EmergencyDashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isUnknown, setIsUnknown] = useState(false);
  const [patientName, setPatientName] = useState('');
  const [complaint, setComplaint] = useState('');
  const [triageLevel, setTriageLevel] = useState<'RESUSCITATION' | 'EMERGENT' | 'URGENT'>('URGENT');
  const [triagedBy, setTriagedBy] = useState('');

  const { data: cases = [] } = useQuery({
    queryKey: ['emergency-cases'],
    queryFn: () =>
      api.get<{ id: string; emergencyCode: string; chiefComplaint: string; triageLevel: string; status: string; triagedByName: string; patient: { fullName: string; uhid: string; isUnknownEmergency: boolean } }[]>(
        '/emergency/cases'
      ),
  });

  const createCase = useMutation({
    mutationFn: () => api.post<{ emergencyCode: string }>('/emergency/cases', { isUnknownPatient: isUnknown, patientName, chiefComplaint: complaint, triageLevel, triagedByName: triagedBy }),
    onSuccess: (r) => {
      setComplaint('');
      setPatientName('');
      toast({ tone: 'warning', title: `Emergency Case ${r.emergencyCode} Registered` });
      queryClient.invalidateQueries({ queryKey: ['emergency-cases'] });
    },
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/emergency/cases/${id}`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['emergency-cases'] }),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2"><Siren className="h-6 w-6 text-rose-400" /> Emergency Triage &amp; Intake</h1>
      <div className="grid lg:grid-cols-12 gap-6">
        <PermissionGate permission={PERMISSIONS.EMERGENCY_CREATE}>
          <Card className="lg:col-span-5">
            <CardHeader><CardTitle>Rapid Arrival Intake</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <label className="flex items-center gap-2 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 p-2.5 rounded-lg">
                <input type="checkbox" checked={isUnknown} onChange={(e) => setIsUnknown(e.target.checked)} /> Unknown Emergency Arrival
              </label>
              {!isUnknown && <div><Label>Patient Name</Label><Input value={patientName} onChange={(e) => setPatientName(e.target.value)} /></div>}
              <div><Label>Chief Complaint</Label><Input value={complaint} onChange={(e) => setComplaint(e.target.value)} /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><Label>Triage Level</Label><Select value={triageLevel} onChange={(e) => setTriageLevel(e.target.value as typeof triageLevel)}><option value="RESUSCITATION">Resuscitation</option><option value="EMERGENT">Emergent</option><option value="URGENT">Urgent</option></Select></div>
                <div><Label>Triaged By</Label><Input value={triagedBy} onChange={(e) => setTriagedBy(e.target.value)} /></div>
              </div>
              <Button variant="danger" className="w-full" disabled={!complaint || !triagedBy} onClick={() => createCase.mutate()}>Register Emergency Arrival</Button>
            </CardContent>
          </Card>
        </PermissionGate>

        <Card className="lg:col-span-7">
          <CardHeader><CardTitle>Active Emergency Cases</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {cases.map((c) => (
              <div key={c.id} className="rounded-lg border border-[var(--border)] p-3.5 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2 font-bold text-sm">{c.emergencyCode} <StatusBadge status={c.triageLevel} /> <StatusBadge status={c.status} /></div>
                  {c.patient.isUnknownEmergency && <Badge tone="amber">Unknown Identity</Badge>}
                </div>
                <div>{c.patient.fullName} — {c.chiefComplaint} (Triaged by {c.triagedByName})</div>
                <PermissionGate permission={PERMISSIONS.EMERGENCY_TRIAGE_EDIT}>
                  <div className="flex flex-wrap gap-1.5">
                    {['IN_TREATMENT', 'OBSERVATION', 'ADMITTED', 'DISCHARGED'].map((s) => (
                      <Button key={s} size="sm" variant={c.status === s ? 'primary' : 'outline'} onClick={() => updateStatus.mutate({ id: c.id, status: s })}>{s.replace(/_/g, ' ')}</Button>
                    ))}
                  </div>
                </PermissionGate>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
