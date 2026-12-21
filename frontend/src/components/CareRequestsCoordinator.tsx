import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ambulance, Globe2, Home, PackageCheck, FileSearch } from 'lucide-react';
import { api } from '../api/client';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, StatusBadge } from './ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PERMISSIONS, type AdminCareRequestsDto } from '../types';

export function CareRequestsCoordinator() {
  const { hasPermission } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ['admin-care-requests'],
    queryFn: () => api.get<AdminCareRequestsDto>('/services-hub/admin/requests'),
  });

  const canEditSchedule =
    hasPermission(PERMISSIONS.APPOINTMENT_EDIT) ||
    hasPermission(PERMISSIONS.HOSPITAL_CONFIG_EDIT) ||
    hasPermission(PERMISSIONS.EMERGENCY_TRIAGE_EDIT);

  const updateMutation = useMutation({
    mutationFn: ({ type, id, status }: { type: string; id: string; status: string }) =>
      api.patch(`/services-hub/admin/requests/${type}/${id}`, { status }),
    onSuccess: () => {
      toast({ tone: 'success', title: 'Care Request Status Updated' });
      queryClient.invalidateQueries({ queryKey: ['admin-care-requests'] });
    },
    onError: (err: Error) => toast({ tone: 'error', title: 'Update Failed', description: err.message }),
  });

  const totalCount =
    (data?.ambulanceDispatches.length ?? 0) +
    (data?.packageBookings.length ?? 0) +
    (data?.homeCareRequests.length ?? 0) +
    (data?.secondOpinions.length ?? 0) +
    (data?.internationalEnquiries.length ?? 0);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <PackageCheck className="h-5 w-5 text-[var(--accent)]" />
            Care Programs, Ambulance &amp; International Coordinator Queue
          </CardTitle>
          <Badge tone="cyan">{totalCount} Tracked Requests</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {totalCount === 0 ? (
          <EmptyState
            title="No External Care Requests Yet"
            description="Health package bookings, home care visits, second opinions, ambulance dispatches, and international enquiries will appear here."
          />
        ) : (
          <div className="grid lg:grid-cols-2 gap-4 text-xs">
            {/* Ambulance Dispatch Requests */}
            {data && data.ambulanceDispatches.length > 0 && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-3 space-y-2">
                <div className="font-bold text-sm text-rose-300 flex items-center gap-1.5">
                  <Ambulance className="h-4 w-4" /> Ambulance Dispatch Queue
                </div>
                {data.ambulanceDispatches.map((a) => (
                  <div key={a.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-mono font-bold">{a.dispatchCode}</span>
                      <StatusBadge status={a.status} />
                    </div>
                    <div>{a.callerName} ({a.phone}) • {a.ambulanceType.replace(/_/g, ' ')}</div>
                    <div className="text-[var(--text-secondary)]">{a.pickupAddress}</div>
                    {canEditSchedule && a.status === 'DISPATCH_REQUESTED' && (
                      <Button size="sm" variant="danger" onClick={() => updateMutation.mutate({ type: 'ambulance-dispatch', id: a.id, status: 'DISPATCHED' })}>
                        Mark Dispatched
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Health Package Bookings */}
            {data && data.packageBookings.length > 0 && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 space-y-2">
                <div className="font-bold text-sm text-emerald-300 flex items-center gap-1.5">
                  <PackageCheck className="h-4 w-4" /> Preventive Health Checkups
                </div>
                {data.packageBookings.map((b) => (
                  <div key={b.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-mono font-bold">{b.bookingCode}</span>
                      <StatusBadge status={b.status} />
                    </div>
                    <div>{b.patientName} • {b.package.name}</div>
                    <div className="text-[var(--text-secondary)]">Date: {new Date(b.preferredDate).toLocaleDateString()} • {b.phone}</div>
                    {canEditSchedule && b.status === 'SCHEDULED' && (
                      <Button size="sm" variant="outline" onClick={() => updateMutation.mutate({ type: 'package-booking', id: b.id, status: 'COMPLETED' })}>
                        Mark Completed
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Home Care Requests */}
            {data && data.homeCareRequests.length > 0 && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 space-y-2">
                <div className="font-bold text-sm text-cyan-300 flex items-center gap-1.5">
                  <Home className="h-4 w-4" /> Home Care Visits
                </div>
                {data.homeCareRequests.map((h) => (
                  <div key={h.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-mono font-bold">{h.requestCode}</span>
                      <StatusBadge status={h.status} />
                    </div>
                    <div>{h.patientName} • {h.serviceType.replace(/_/g, ' ')}</div>
                    <div className="text-[var(--text-secondary)]">{h.address}, {h.city} • {h.phone}</div>
                    {canEditSchedule && h.status === 'REQUESTED' && (
                      <Button size="sm" variant="outline" onClick={() => updateMutation.mutate({ type: 'home-care', id: h.id, status: 'COMPLETED' })}>
                        Mark Completed
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Second Opinions & International Desk */}
            {data && (data.secondOpinions.length > 0 || data.internationalEnquiries.length > 0) && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/30 p-3 space-y-2">
                <div className="font-bold text-sm text-blue-300 flex items-center gap-1.5">
                  <FileSearch className="h-4 w-4" /> Second Opinions &amp; <Globe2 className="h-4 w-4 ml-1" /> International Desk
                </div>
                {data.secondOpinions.map((s) => (
                  <div key={s.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-mono font-bold">{s.requestCode}</span>
                      <StatusBadge status={s.status} />
                    </div>
                    <div>{s.patientName} • {s.specialty} ({s.consultationMode})</div>
                    {canEditSchedule && s.status === 'SUBMITTED' && (
                      <Button size="sm" variant="outline" onClick={() => updateMutation.mutate({ type: 'second-opinion', id: s.id, status: 'IN_REVIEW' })}>
                        Assign Clinician Review
                      </Button>
                    )}
                  </div>
                ))}
                {data.internationalEnquiries.map((i) => (
                  <div key={i.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-mono font-bold">{i.enquiryCode}</span>
                      <StatusBadge status={i.status} />
                    </div>
                    <div>{i.patientName} ({i.country}) • {i.preferredSpecialty}</div>
                    {canEditSchedule && i.status === 'NEW' && (
                      <Button size="sm" variant="outline" onClick={() => updateMutation.mutate({ type: 'international-enquiry', id: i.id, status: 'CONTACTED' })}>
                        Mark Contacted
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
