import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Pill } from 'lucide-react';
import { api } from '../../api/client';
import { PermissionGate } from '../../components/PermissionGate';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, Input, Label, Select, StatusBadge } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { PERMISSIONS } from '../../types';

export function PharmacyDashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [medId, setMedId] = useState('');
  const [batchNo, setBatchNo] = useState('');
  const [expiry, setExpiry] = useState('');
  const [qty, setQty] = useState(50);

  const { data: medicines = [] } = useQuery({
    queryKey: ['pharmacy-medicines'],
    queryFn: () =>
      api.get<{ id: string; sku: string; brandName: string; genericName: string; strength: string; totalAvailable: number; isLowStock: boolean; expiringSoonCount: number; defaultSellingPrice: string | number }[]>(
        '/pharmacy/medicines'
      ),
  });

  const { data: prescriptions = [] } = useQuery({
    queryKey: ['pharmacy-prescriptions'],
    queryFn: () =>
      api.get<{ id: string; prescriptionCode: string; status: string; patient: { fullName: string }; doctor: { user: { fullName: string } }; items: { id: string; medicineId: string | null; medicineName: string; quantityPrescribed: number; quantityDispensed: number }[] }[]>(
        '/pharmacy/prescriptions'
      ),
  });

  const addBatch = useMutation({
    mutationFn: () => api.post('/pharmacy/batches', { medicineId: medId, batchNumber: batchNo, expiryDate: expiry, quantityReceived: Number(qty), purchasePrice: 5, sellingPrice: 8 }),
    onSuccess: () => {
      setBatchNo('');
      toast({ tone: 'success', title: 'Medicine Batch Added' });
      queryClient.invalidateQueries({ queryKey: ['pharmacy-medicines'] });
    },
  });

  const dispense = useMutation({
    mutationFn: (rx: (typeof prescriptions)[number]) =>
      api.post<{ dispense: { dispenseCode: string } }>('/pharmacy/dispense', {
        prescriptionId: rx.id,
        items: rx.items
          .filter((i) => i.medicineId && i.quantityPrescribed > i.quantityDispensed)
          .map((i) => ({ prescriptionItemId: i.id, medicineId: i.medicineId!, quantity: i.quantityPrescribed - i.quantityDispensed })),
        createInvoice: true,
      }),
    onSuccess: (r) => {
      toast({ tone: 'success', title: `Dispensed (${r.dispense.dispenseCode})` });
      queryClient.invalidateQueries({ queryKey: ['pharmacy-medicines'] });
      queryClient.invalidateQueries({ queryKey: ['pharmacy-prescriptions'] });
    },
    onError: (e: Error) => toast({ tone: 'error', title: 'Dispense Failed', description: e.message }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Pill className="h-6 w-6 text-[var(--accent)]" /> Pharmacy Management Dashboard</h1>
        <p className="text-xs text-[var(--text-secondary)]">FEFO batch inventory, low-stock &amp; expiry monitoring, and prescription-gated dispensing.</p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8">
          <CardHeader><CardTitle>Medicine Inventory Catalog</CardTitle></CardHeader>
          <CardContent>
            <DataTable
              rows={medicines}
              searchableText={(m) => `${m.sku} ${m.brandName} ${m.genericName}`}
              columns={[
                { key: 'brand', header: 'Medicine', render: (m) => <div><div className="font-semibold">{m.brandName}</div><div className="text-[11px] text-[var(--text-secondary)]">{m.genericName} {m.strength}</div></div> },
                { key: 'stock', header: 'Stock', render: (m) => <Badge tone={m.isLowStock ? 'rose' : 'emerald'}>{m.totalAvailable}</Badge> },
                { key: 'alert', header: 'Alerts', render: (m) => m.isLowStock ? <Badge tone="amber"><AlertTriangle className="h-3 w-3 mr-1" /> Low Stock</Badge> : m.expiringSoonCount > 0 ? <Badge tone="rose">Expiring</Badge> : <Badge tone="cyan">Healthy</Badge> },
                { key: 'mrp', header: 'MRP', render: (m) => `INR ${Number(m.defaultSellingPrice).toFixed(2)}` },
              ]}
            />
          </CardContent>
        </Card>

        <PermissionGate permission={PERMISSIONS.PHARMACY_MANAGE}>
          <Card className="lg:col-span-4 h-fit">
            <CardHeader><CardTitle>Batch Stock Intake</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div><Label>Medicine</Label><Select value={medId} onChange={(e) => setMedId(e.target.value)}><option value="">Choose...</option>{medicines.map((m) => <option key={m.id} value={m.id}>{m.brandName}</option>)}</Select></div>
              <div><Label>Batch No</Label><Input value={batchNo} onChange={(e) => setBatchNo(e.target.value)} /></div>
              <div><Label>Expiry</Label><Input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} /></div>
              <div><Label>Quantity</Label><Input type="number" value={qty} onChange={(e) => setQty(Number(e.target.value))} /></div>
              <Button size="sm" className="w-full" disabled={!medId || !batchNo || !expiry} onClick={() => addBatch.mutate()}>Receive Batch</Button>
            </CardContent>
          </Card>
        </PermissionGate>
      </div>

      <Card>
        <CardHeader><CardTitle>Active Prescriptions Queue</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {prescriptions.map((rx) => {
            const canDispense = rx.status !== 'DISPENSED' && rx.items.some((i) => i.medicineId && i.quantityPrescribed > i.quantityDispensed);
            return (
              <div key={rx.id} className="rounded-lg border border-[var(--border)] p-3.5 flex flex-wrap justify-between items-center gap-3 text-xs">
                <div>
                  <div className="flex items-center gap-2 font-bold text-sm">{rx.prescriptionCode} <StatusBadge status={rx.status} /></div>
                  <div className="text-[var(--text-secondary)]">{rx.patient.fullName} • {rx.doctor.user.fullName}</div>
                </div>
                {canDispense && (
                  <PermissionGate permission={PERMISSIONS.PHARMACY_DISPENSE}>
                    <Button size="sm" onClick={() => dispense.mutate(rx)}>Dispense &amp; Generate Bill</Button>
                  </PermissionGate>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
