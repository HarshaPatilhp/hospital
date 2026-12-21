import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Printer } from 'lucide-react';
import { api } from '../../api/client';
import { PermissionGate } from '../../components/PermissionGate';
import { Button, Card, CardContent, CardHeader, CardTitle, DataTable, Input, Label, Modal, Select, StatusBadge } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { PERMISSIONS } from '../../types';

export function BillingDashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [ptQuery, setPtQuery] = useState('');
  const [patientId, setPatientId] = useState('');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState(500);
  const [payInv, setPayInv] = useState<{ id: string; invoiceNumber: string; balanceDue: string | number } | null>(null);
  const [payAmt, setPayAmt] = useState(0);
  const [payMethod, setPayMethod] = useState<'UPI' | 'CARD' | 'CASH' | 'GATEWAY'>('UPI');

  const { data: invoices = [] } = useQuery({
    queryKey: ['billing-invoices'],
    queryFn: () =>
      api.get<{ id: string; invoiceNumber: string; status: string; totalAmount: string | number; paidAmount: string | number; balanceDue: string | number; patient: { fullName: string; uhid: string } }[]>(
        '/billing/invoices'
      ),
  });

  const { data: patients = [] } = useQuery({
    queryKey: ['billing-pts', ptQuery],
    queryFn: () => api.get<{ id: string; uhid: string; fullName: string }[]>(`/patients?q=${encodeURIComponent(ptQuery)}`),
    enabled: ptQuery.trim().length >= 2,
  });

  const createInv = useMutation({
    mutationFn: () =>
      api.post<{ invoiceNumber: string }>('/billing/invoices', {
        patientId,
        issueImmediately: true,
        items: [{ category: 'SERVICE', description: desc, quantity: 1, unitPrice: Number(amount) }],
      }),
    onSuccess: (r) => {
      setDesc('');
      toast({ tone: 'success', title: `Issued ${r.invoiceNumber}` });
      queryClient.invalidateQueries({ queryKey: ['billing-invoices'] });
    },
  });

  const pay = useMutation({
    mutationFn: () => api.post<{ payment: { paymentCode: string } }>(`/billing/invoices/${payInv!.id}/payments`, { amount: Number(payAmt), method: payMethod }),
    onSuccess: (r) => {
      setPayInv(null);
      toast({ tone: 'success', title: `Receipt ${r.payment.paymentCode} Recorded` });
      queryClient.invalidateQueries({ queryKey: ['billing-invoices'] });
    },
    onError: (e: Error) => toast({ tone: 'error', title: 'Payment Failed', description: e.message }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><CreditCard className="h-6 w-6 text-[var(--accent)]" /> Billing &amp; Finance Dashboard</h1>
        <p className="text-xs text-[var(--text-secondary)]">Itemized invoicing, immutable finalized ledgers, and multi-mode payment receipts.</p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <PermissionGate permission={PERMISSIONS.BILLING_CREATE}>
          <Card className="lg:col-span-4 h-fit">
            <CardHeader><CardTitle>New Invoice</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div>
                <Label>Find Patient</Label>
                <Input value={ptQuery} onChange={(e) => setPtQuery(e.target.value)} placeholder="Name or UHID..." />
                {patients.length > 0 && (
                  <Select value={patientId} onChange={(e) => setPatientId(e.target.value)} className="mt-2">
                    <option value="">Select patient...</option>
                    {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName} ({p.uhid})</option>)}
                  </Select>
                )}
              </div>
              <div><Label>Description</Label><Input value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
              <div><Label>Amount (INR)</Label><Input type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></div>
              <Button disabled={!patientId || !desc} onClick={() => createInv.mutate()}>Issue Invoice</Button>
            </CardContent>
          </Card>
        </PermissionGate>

        <Card className="lg:col-span-8">
          <CardHeader><CardTitle>Invoices Ledger</CardTitle></CardHeader>
          <CardContent>
            <DataTable
              rows={invoices}
              searchableText={(r) => `${r.invoiceNumber} ${r.patient.fullName} ${r.status}`}
              columns={[
                { key: 'inv', header: 'Invoice #', render: (r) => <span className="font-mono font-bold">{r.invoiceNumber}</span> },
                { key: 'pt', header: 'Patient', render: (r) => r.patient.fullName },
                { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
                { key: 'due', header: 'Balance', render: (r) => `INR ${Number(r.balanceDue).toFixed(2)}` },
                {
                  key: 'act',
                  header: 'Actions',
                  render: (r) => (
                    <div className="flex gap-1.5">
                      {Number(r.balanceDue) > 0 && (
                        <PermissionGate permission={PERMISSIONS.BILLING_PAYMENT_RECORD}>
                          <Button size="sm" onClick={() => { setPayInv(r); setPayAmt(Number(r.balanceDue)); }}>Pay</Button>
                        </PermissionGate>
                      )}
                      <Button size="sm" variant="outline" className="no-print" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /></Button>
                    </div>
                  ),
                },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      <Modal open={Boolean(payInv)} onClose={() => setPayInv(null)} title={`Collect Payment — ${payInv?.invoiceNumber ?? ''}`}>
        <div className="space-y-3">
          <div><Label>Amount (INR)</Label><Input type="number" value={payAmt} onChange={(e) => setPayAmt(Number(e.target.value))} /></div>
          <div>
            <Label>Method</Label>
            <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value as typeof payMethod)}>
              <option value="UPI">UPI</option><option value="CARD">Card</option><option value="CASH">Cash</option><option value="GATEWAY">Online Gateway</option>
            </Select>
          </div>
          <Button className="w-full" onClick={() => pay.mutate()}>Confirm Payment</Button>
        </div>
      </Modal>
    </div>
  );
}
