import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FlaskConical, ShieldCheck } from 'lucide-react';
import { api } from '../../api/client';
import { PermissionGate } from '../../components/PermissionGate';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, StatusBadge } from '../../components/ui';
import { usePermissions } from '../../hooks/usePermissions';
import { useToast } from '../../context/ToastContext';
import { PERMISSIONS } from '../../types';

export function LabDashboard() {
  const { hasPermission } = usePermissions();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState('');
  const [vals, setVals] = useState<Record<string, { valueText: string; isAbnormal: boolean; isCritical: boolean }>>({});

  const { data: orders = [] } = useQuery({
    queryKey: ['lab-orders'],
    queryFn: () =>
      api.get<
        {
          id: string;
          orderCode: string;
          status: string;
          priority: string;
          patient: { fullName: string; uhid: string };
          items: { id: string; test: { code: string; name: string; specimenType: string; unit: string | null }; result?: { valueText: string; isAbnormal: boolean } | null }[];
          samples: { id: string; sampleBarcode: string }[];
        }[]
      >('/lab/orders'),
  });

  const active = orders.find((o) => o.id === selectedId) || orders[0];

  const collect = useMutation({
    mutationFn: () => api.patch<{ sampleBarcode: string }>(`/lab/orders/${active!.id}/collect`, { specimenType: active!.items[0]?.test.specimenType || 'Specimen' }),
    onSuccess: (s) => {
      toast({ tone: 'success', title: `Sample Collected (${s.sampleBarcode})` });
      queryClient.invalidateQueries({ queryKey: ['lab-orders'] });
    },
  });

  const enterResults = useMutation({
    mutationFn: () =>
      api.post(`/lab/orders/${active!.id}/results`, {
        results: active!.items.map((i) => ({
          orderItemId: i.id,
          valueText: vals[i.id]?.valueText || i.result?.valueText || '',
          unit: i.test.unit,
          isAbnormal: vals[i.id]?.isAbnormal || false,
          isCritical: vals[i.id]?.isCritical || false,
        })),
      }),
    onSuccess: () => {
      toast({ tone: 'success', title: 'Results Entered — Awaiting Approver Verification' });
      queryClient.invalidateQueries({ queryKey: ['lab-orders'] });
    },
  });

  const verify = useMutation({
    mutationFn: (decision: 'VERIFIED' | 'REJECTED_FOR_RETEST') => api.post(`/lab/orders/${active!.id}/verify`, { decision }),
    onSuccess: () => {
      toast({ tone: 'success', title: 'Verification Recorded' });
      queryClient.invalidateQueries({ queryKey: ['lab-orders'] });
    },
  });

  const canEnter = hasPermission(PERMISSIONS.LAB_REPORT_ENTER_RESULT);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><FlaskConical className="h-6 w-6 text-[var(--accent)]" /> Laboratory &amp; Diagnostics Dashboard</h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Dual-stage workflow: Technicians collect samples and enter values; only Laboratory Approvers with `lab_report.verify` see verification controls.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5">
          <CardHeader><CardTitle>Investigation Queue</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {orders.map((o) => (
              <button key={o.id} type="button" onClick={() => setSelectedId(o.id)} className={`w-full text-left rounded-lg border p-3 text-xs ${active?.id === o.id ? 'border-[var(--primary)] bg-blue-500/15' : 'border-[var(--border)] bg-[var(--surface-elevated)]/40'}`}>
                <div className="flex justify-between font-bold"><span>{o.orderCode}</span><StatusBadge status={o.status} /></div>
                <div className="mt-1 font-medium text-sm">{o.patient.fullName}</div>
              </button>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          {!active ? (
            <CardContent className="p-8 text-center text-sm text-[var(--text-secondary)]">No investigation orders found.</CardContent>
          ) : (
            <CardContent className="p-5 space-y-4">
              <div className="flex justify-between items-center border-b border-[var(--border)] pb-3">
                <div><div className="font-bold text-lg">{active.orderCode}</div><div className="text-xs text-[var(--text-secondary)]">{active.patient.fullName}</div></div>
                <StatusBadge status={active.status} />
              </div>

              {active.samples.length === 0 && (
                <PermissionGate permission={PERMISSIONS.LAB_REPORT_ENTER_RESULT}>
                  <Button size="sm" variant="secondary" onClick={() => collect.mutate()}>Collect Sample &amp; Generate Barcode</Button>
                </PermissionGate>
              )}

              {active.items.map((item) => {
                const cur = vals[item.id] ?? { valueText: item.result?.valueText || '', isAbnormal: item.result?.isAbnormal || false, isCritical: false };
                return (
                  <div key={item.id} className="rounded-lg border border-[var(--border)] p-3 space-y-2 text-xs">
                    <div className="font-semibold text-sm">{item.test.name} ({item.test.code})</div>
                    {canEnter && active.status !== 'PUBLISHED' ? (
                      <>
                        <Label>Result ({item.test.unit || 'text'})</Label>
                        <Input value={cur.valueText} onChange={(e) => setVals((p) => ({ ...p, [item.id]: { ...cur, valueText: e.target.value } }))} />
                        <div className="flex gap-4">
                          <label className="flex items-center gap-1"><input type="checkbox" checked={cur.isAbnormal} onChange={(e) => setVals((p) => ({ ...p, [item.id]: { ...cur, isAbnormal: e.target.checked } }))} /> Abnormal</label>
                          <label className="flex items-center gap-1 text-rose-400"><input type="checkbox" checked={cur.isCritical} onChange={(e) => setVals((p) => ({ ...p, [item.id]: { ...cur, isCritical: e.target.checked } }))} /> Critical</label>
                        </div>
                      </>
                    ) : (
                      <div>Value: <strong>{item.result?.valueText || 'Pending'}</strong></div>
                    )}
                  </div>
                );
              })}

              <div className="flex flex-wrap gap-2">
                <PermissionGate permission={PERMISSIONS.LAB_REPORT_ENTER_RESULT}>
                  {active.status !== 'PUBLISHED' && <Button onClick={() => enterResults.mutate()}>Submit Results</Button>}
                </PermissionGate>
                {/* Only LAB_APPROVER sees Verify/Publish */}
                <PermissionGate permission={PERMISSIONS.LAB_REPORT_VERIFY} fallback={<Badge tone="amber">Verification Restricted to Lab Approver</Badge>}>
                  {active.status === 'UNDER_VERIFICATION' && (
                    <>
                      <Button variant="secondary" onClick={() => verify.mutate('VERIFIED')}><ShieldCheck className="h-4 w-4" /> Verify &amp; Publish</Button>
                      <Button variant="danger" onClick={() => verify.mutate('REJECTED_FOR_RETEST')}>Reject</Button>
                    </>
                  )}
                </PermissionGate>
              </div>
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}
