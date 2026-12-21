import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, CalendarCheck, CheckCircle2, Clock, Mail, MapPin, Phone, Search, Stethoscope, Video } from 'lucide-react';
import { api } from '../../api/client';
import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Select, Textarea } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useBranches, useHospitalSettings, useSelectedBranch } from '../../hooks/useHospitalSettings';
import type { DepartmentDto, DoctorPublicDto } from '../../types';

export function AboutPage() {
  const { data: hospital } = useHospitalSettings();
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-12 space-y-6">
      <Badge tone="blue">About K. SUVIDHA HOSPITAL</Badge>
      <h1 className="text-3xl font-bold">{hospital?.hospitalName ?? 'K. SUVIDHA HOSPITAL'}</h1>
      <p className="text-[var(--text-secondary)]">{hospital?.tagline}</p>
      <div className="grid sm:grid-cols-2 gap-6">
        <Card><CardHeader><CardTitle>Institutional Profile</CardTitle></CardHeader><CardContent className="text-sm text-[var(--text-secondary)] space-y-2"><div>Campus: {hospital?.addressLine}, {hospital?.city}</div><div>OPD: {hospital?.opdHours}</div><div>Visiting: {hospital?.visitingHours}</div></CardContent></Card>
        <Card><CardHeader><CardTitle>Clinical Safety &amp; Privacy</CardTitle></CardHeader><CardContent className="text-sm text-[var(--text-secondary)] space-y-2"><p>Clinician-led care across OPD, IPD, Nursing, Diagnostics, and Pharmacy.</p><p>Field-level RBAC protects patient identity and medical notes across every portal.</p></CardContent></Card>
      </div>
    </div>
  );
}

export function DepartmentsPage() {
  const { data: departments = [] } = useQuery({
    queryKey: ['public-departments'],
    queryFn: () => api.get<DepartmentDto[]>('/public/departments'),
  });
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 space-y-6">
      <div className="space-y-1">
        <Badge tone="blue">Clinical Institutes &amp; Departments</Badge>
        <h1 className="text-3xl font-bold">Centres of Excellence &amp; Specialties</h1>
      </div>
      <div className="grid md:grid-cols-2 gap-5">
        {departments.map((d) => (
          <Card key={d.id} className={d.isCentreOfExcellence ? 'border-[var(--primary)]/35' : ''}>
            <CardHeader>
              <div className="flex justify-between items-start gap-2">
                <CardTitle>{d.name}</CardTitle>
                <div className="flex gap-1.5 shrink-0">
                  {d.isCentreOfExcellence && <Badge tone="cyan">Centre of Excellence</Badge>}
                  {d.isSampleData && <Badge tone="amber">Sample</Badge>}
                </div>
              </div>
            </CardHeader>
            <CardContent className="text-sm text-[var(--text-secondary)] space-y-3">
              <p>{d.description}</p>
              {d.technologyHighlight && (
                <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/5 px-3 py-1.5 text-xs text-[var(--accent)]">
                  {d.technologyHighlight}
                </div>
              )}
              <div className="flex justify-between items-center pt-2 border-t border-[var(--border)] text-xs">
                <span className="flex items-center gap-1"><Building2 className="h-3.5 w-3.5" /> {d.floorOrWing || 'Main Block'} • {d._count?.doctors ?? 0} Doctor(s)</span>
                <div className="flex gap-2">
                  <Link to={`/second-opinion?specialty=${encodeURIComponent(d.name)}`}><Button size="sm" variant="ghost">2nd Opinion</Button></Link>
                  <Link to={`/doctors?departmentId=${d.id}`}><Button size="sm" variant="outline">View Doctors</Button></Link>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function DoctorsPage() {
  const [searchParams] = useSearchParams();
  const [globalBranchId] = useSelectedBranch();
  const { data: branches = [] } = useBranches();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [departmentId, setDepartmentId] = useState(searchParams.get('departmentId') || '');
  const [branchId, setBranchId] = useState(searchParams.get('branchId') ?? globalBranchId);
  const [videoOnly, setVideoOnly] = useState(searchParams.get('videoOnly') === 'true');

  useEffect(() => {
    if (!searchParams.get('branchId')) {
      setBranchId(globalBranchId);
    }
  }, [globalBranchId, searchParams]);

  const { data: departments = [] } = useQuery({ queryKey: ['public-departments'], queryFn: () => api.get<DepartmentDto[]>('/public/departments') });
  const { data: doctors = [] } = useQuery({
    queryKey: ['public-doctors', departmentId, branchId, videoOnly, search],
    queryFn: () => {
      const p = new URLSearchParams();
      if (departmentId) p.set('departmentId', departmentId);
      if (branchId) p.set('branchId', branchId);
      if (videoOnly) p.set('videoOnly', 'true');
      if (search) p.set('search', search);
      return api.get<DoctorPublicDto[]>(`/public/doctors?${p.toString()}`);
    },
  });
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold">Our Medical Specialists</h1>
        <Badge tone="cyan">{doctors.length} Specialist(s)</Badge>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)]">
        <div className="relative">
          <Search className="h-4 w-4 text-[var(--text-secondary)] absolute left-3 top-3" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search doctors or specialties..." className="pl-9" />
        </div>
        <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
          <option value="">All Campuses</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.city} ({b.code})</option>)}
        </Select>
        <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
          <option value="">All Departments</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </Select>
        <label className="flex items-center gap-2 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/40 text-xs font-medium cursor-pointer">
          <input type="checkbox" checked={videoOnly} onChange={(e) => setVideoOnly(e.target.checked)} />
          <Video className="h-3.5 w-3.5 text-[var(--accent)]" />
          Video Consult Available
        </label>
      </div>
      <div className="grid md:grid-cols-3 gap-5">
        {doctors.map((doc) => (
          <Card key={doc.id}>
            <CardHeader>
              <div className="flex justify-between items-start gap-2">
                <Stethoscope className="h-5 w-5 text-[var(--accent)]" />
                <div className="flex flex-wrap gap-1 justify-end">
                  {doc.supportsVideoConsult && <Badge tone="cyan">Video Consult</Badge>}
                  {doc.isSampleData && <Badge tone="amber">Sample</Badge>}
                </div>
              </div>
              <CardTitle className="pt-2">{doc.user.fullName}</CardTitle>
              <div className="text-xs text-[var(--accent)]">{doc.department.name}</div>
              {doc.branch && (
                <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {doc.branch.city}
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>{doc.specialization}</div>
              <div className="text-xs text-[var(--text-secondary)]">{doc.qualifications} • {doc.experienceYears} yrs</div>
              <div className="flex justify-between items-center pt-2 border-t border-[var(--border)] gap-2">
                <span className="text-xs font-semibold">INR {Number(doc.consultationFee).toFixed(0)}</span>
                <div className="flex gap-1.5">
                  {doc.supportsVideoConsult && (
                    <Link to={`/book-appointment?doctorId=${doc.id}&mode=TELECONSULT`}><Button size="sm" variant="outline">Video</Button></Link>
                  )}
                  <Link to={`/doctors/${doc.id}`}><Button size="sm">Slots &amp; Bio</Button></Link>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function DoctorProfilePage() {
  const { id } = useParams();
  const { data: doc } = useQuery({
    queryKey: ['public-doctor', id],
    queryFn: () =>
      api.get<{
        id: string;
        specialization: string;
        qualifications: string;
        consultationFee: string | number;
        registrationNumber: string;
        bio: string;
        supportsVideoConsult: boolean;
        isSampleData: boolean;
        user: { fullName: string };
        department: { name: string };
        branch?: { id: string; name: string; city: string; addressLine: string } | null;
        slots: { id: string; slotStart: string; bookedCount: number; maxCapacity: number }[];
      }>(`/public/doctors/${id}`),
    enabled: Boolean(id),
  });
  if (!doc) return <div className="mx-auto max-w-4xl px-4 py-12 text-sm text-[var(--text-secondary)]">Loading doctor profile...</div>;
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-6">
      <Card>
        <CardContent className="p-6 flex flex-col md:flex-row justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <Badge tone="blue">{doc.department.name}</Badge>
              {doc.supportsVideoConsult && <Badge tone="cyan">Video Consultation</Badge>}
              {doc.isSampleData && <Badge tone="amber">Sample Profile</Badge>}
            </div>
            <h1 className="text-2xl font-bold">{doc.user.fullName}</h1>
            <div className="text-sm text-[var(--accent)]">{doc.specialization}</div>
            {doc.branch && (
              <div className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" /> {doc.branch.name} — {doc.branch.addressLine}
              </div>
            )}
            <p className="text-sm text-[var(--text-secondary)]">{doc.bio}</p>
            <div className="text-xs text-[var(--text-secondary)]">{doc.qualifications} • Reg: {doc.registrationNumber}</div>
          </div>
          <div className="shrink-0 bg-[var(--surface-elevated)] rounded-xl p-5 border border-[var(--border)] space-y-2.5 min-w-[200px]">
            <div className="text-xs text-[var(--text-secondary)]">Consultation Fee</div>
            <div className="text-2xl font-bold">INR {Number(doc.consultationFee).toFixed(0)}</div>
            <Link to={`/book-appointment?doctorId=${doc.id}&mode=OPD`} className="block"><Button className="w-full">Book OPD Slot</Button></Link>
            {doc.supportsVideoConsult && (
              <Link to={`/book-appointment?doctorId=${doc.id}&mode=TELECONSULT`} className="block">
                <Button variant="outline" className="w-full"><Video className="h-4 w-4" /> Video Consult</Button>
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Open Time Slots</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-4 gap-2.5">
          {doc.slots.filter((s) => s.bookedCount < s.maxCapacity).slice(0, 12).map((s) => (
            <Link key={s.id} to={`/book-appointment?doctorId=${doc.id}&slotId=${s.id}`} className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-3 text-xs hover:border-[var(--accent)]">
              <div className="font-semibold">{new Date(s.slotStart).toLocaleDateString()}</div>
              <div className="text-[var(--accent)] flex items-center gap-1 mt-0.5"><Clock className="h-3 w-3" /> {new Date(s.slotStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function BookAppointmentPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const [globalBranchId] = useSelectedBranch();
  const { data: branches = [] } = useBranches();

  const initialMode = searchParams.get('mode') === 'TELECONSULT' ? 'TELECONSULT' : 'OPD';
  const [branchId, setBranchId] = useState(searchParams.get('branchId') || globalBranchId);
  const [departmentId, setDepartmentId] = useState(searchParams.get('departmentId') || '');
  const [appointmentType, setAppointmentType] = useState<'OPD' | 'TELECONSULT' | 'FOLLOW_UP'>(initialMode);
  const [doctorId, setDoctorId] = useState(searchParams.get('doctorId') || '');
  const [slotId, setSlotId] = useState(searchParams.get('slotId') || '');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [booked, setBooked] = useState<{ appointmentCode: string; scheduledStart: string; appointmentType?: string } | null>(null);

  const { data: departments = [] } = useQuery({ queryKey: ['public-departments'], queryFn: () => api.get<DepartmentDto[]>('/public/departments') });
  const { data: doctors = [] } = useQuery({
    queryKey: ['public-doctors', departmentId, branchId, appointmentType],
    queryFn: () => {
      const p = new URLSearchParams();
      if (departmentId) p.set('departmentId', departmentId);
      if (branchId) p.set('branchId', branchId);
      if (appointmentType === 'TELECONSULT') p.set('videoOnly', 'true');
      return api.get<DoctorPublicDto[]>(`/public/doctors?${p.toString()}`);
    },
  });
  const { data: slots = [] } = useQuery({
    queryKey: ['available-slots', doctorId],
    queryFn: () => api.get<{ id: string; slotStart: string }[]>(`/appointments/slots?doctorId=${doctorId}`),
    enabled: Boolean(doctorId),
  });

  const selectedDoc = doctors.find((d) => d.id === doctorId);

  const bookMutation = useMutation({
    mutationFn: () =>
      api.post<{ appointmentCode: string; scheduledStart: string; appointmentType: string }>('/appointments', {
        doctorId,
        branchId: selectedDoc?.branch?.id || branchId || undefined,
        slotId,
        appointmentType,
        chiefComplaint,
      }),
    onSuccess: (data) => {
      setBooked(data);
      toast({ tone: 'success', title: `Appointment Confirmed (${data.appointmentCode})` });
    },
    onError: (err: Error) => toast({ tone: 'error', title: 'Booking Failed', description: err.message }),
  });

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold">Book OPD or Video Consultation</h1>
        <Badge tone={appointmentType === 'TELECONSULT' ? 'cyan' : 'blue'}>
          {appointmentType === 'TELECONSULT' ? 'Video Teleconsult' : 'Hospital OPD Visit'}
        </Badge>
      </div>
      {!user && (
        <Alert tone="blue" title="Sign in via Patient Portal to Confirm">
          Please <Link to="/patient/login" className="underline font-semibold">sign in to the Patient Portal</Link> or{' '}
          <Link to="/patient/register" className="underline font-semibold">register as a new patient</Link>.
        </Alert>
      )}
      {booked ? (
        <Card className="border-emerald-500/40">
          <CardContent className="p-6 space-y-3">
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-lg"><CheckCircle2 className="h-6 w-6" /> Booking Confirmed: {booked.appointmentCode}</div>
            <div className="text-sm text-[var(--text-secondary)]">
              Mode: {booked.appointmentType === 'TELECONSULT' ? 'Video Consultation' : 'In-Person OPD'} • Time: {new Date(booked.scheduledStart).toLocaleString()}
            </div>
            <Link to="/dashboard/patient"><Button>View in Patient Dashboard</Button></Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <Label>Consultation Mode</Label>
                <Select value={appointmentType} onChange={(e) => { setAppointmentType(e.target.value as 'OPD' | 'TELECONSULT' | 'FOLLOW_UP'); setSlotId(''); }}>
                  <option value="OPD">In-Person OPD</option>
                  <option value="TELECONSULT">Video Consultation</option>
                  <option value="FOLLOW_UP">Follow-Up Review</option>
                </Select>
              </div>
              <div>
                <Label>Hospital Campus</Label>
                <Select value={branchId} onChange={(e) => { setBranchId(e.target.value); setDoctorId(''); setSlotId(''); }}>
                  <option value="">All Campuses</option>
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.city}</option>)}
                </Select>
              </div>
              <div>
                <Label>Department</Label>
                <Select value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); setDoctorId(''); setSlotId(''); }}>
                  <option value="">All Departments</option>
                  {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </div>
              <div>
                <Label>Specialist</Label>
                <Select value={doctorId} onChange={(e) => { setDoctorId(e.target.value); setSlotId(''); }}>
                  <option value="">Select Doctor...</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.user.fullName} — INR {Number(d.consultationFee).toFixed(0)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            {doctorId && (
              <div>
                <Label>Available Slots</Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto">
                  {slots.map((s) => (
                    <button key={s.id} type="button" onClick={() => setSlotId(s.id)} className={`rounded-lg border p-2.5 text-left text-xs ${slotId === s.id ? 'border-[var(--accent)] bg-cyan-500/15' : 'border-[var(--border)] bg-[var(--surface-elevated)]'}`}>
                      <div className="font-semibold">{new Date(s.slotStart).toLocaleDateString()}</div>
                      <div className="text-[var(--accent)]">{new Date(s.slotStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div><Label>Symptoms / Reason</Label><Input value={chiefComplaint} onChange={(e) => setChiefComplaint(e.target.value)} /></div>
            <Button disabled={!user || !doctorId || !slotId} isLoading={bookMutation.isPending} onClick={() => bookMutation.mutate()}>
              <CalendarCheck className="h-4 w-4" /> Confirm {appointmentType === 'TELECONSULT' ? 'Video Consult' : 'Appointment'}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function ServicesPage() {
  const { data = [] } = useQuery({ queryKey: ['public-services'], queryFn: () => api.get<{ id: string; name: string; category: string; description: string; baseFee: string | number | null }[]>('/public/services') });
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold">Medical Services</h1>
      <div className="grid md:grid-cols-2 gap-4">{data.map((s) => <Card key={s.id}><CardHeader><Badge tone="cyan" className="w-fit">{s.category}</Badge><CardTitle className="pt-1">{s.name}</CardTitle></CardHeader><CardContent className="text-sm text-[var(--text-secondary)]">{s.description}</CardContent></Card>)}</div>
    </div>
  );
}

export function FacilitiesPage() {
  const { data = [] } = useQuery({ queryKey: ['public-facilities'], queryFn: () => api.get<{ id: string; name: string; availability: string; description: string }[]>('/public/facilities') });
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold">Hospital Facilities</h1>
      <div className="grid md:grid-cols-3 gap-4">{data.map((f) => <Card key={f.id}><CardHeader><Badge tone="emerald" className="w-fit">{f.availability}</Badge><CardTitle className="pt-1">{f.name}</CardTitle></CardHeader><CardContent className="text-sm text-[var(--text-secondary)]">{f.description}</CardContent></Card>)}</div>
    </div>
  );
}

export function ArticlesPage() {
  const { data = [] } = useQuery({ queryKey: ['public-articles'], queryFn: () => api.get<{ id: string; title: string; category: string; summary: string; content: string }[]>('/public/articles') });
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold">Health Awareness Articles</h1>
      <div className="space-y-4">{data.map((a) => <Card key={a.id}><CardHeader><Badge tone="blue" className="w-fit">{a.category}</Badge><CardTitle className="pt-1">{a.title}</CardTitle></CardHeader><CardContent className="text-sm text-[var(--text-secondary)] space-y-2"><p className="text-[var(--text-primary)]">{a.summary}</p><p>{a.content}</p></CardContent></Card>)}</div>
    </div>
  );
}

export function CareersPage() {
  const { data = [] } = useQuery({ queryKey: ['public-careers'], queryFn: () => api.get<{ id: string; title: string; departmentName: string; qualifications: string; description: string }[]>('/public/careers') });
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-6">
      <h1 className="text-3xl font-bold">Careers</h1>
      <div className="space-y-4">{data.map((c) => <Card key={c.id}><CardHeader><CardTitle>{c.title}</CardTitle><div className="text-xs text-[var(--accent)]">{c.departmentName}</div></CardHeader><CardContent className="text-sm text-[var(--text-secondary)]">{c.qualifications} — {c.description}</CardContent></Card>)}</div>
    </div>
  );
}

export function PatientInfoPage() {
  const { data: hospital } = useHospitalSettings();
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-5">
      <h1 className="text-3xl font-bold">Patient Information &amp; Guidelines</h1>
      <Card><CardContent className="p-6 text-sm text-[var(--text-secondary)] space-y-2"><p>OPD Hours: {hospital?.opdHours}</p><p>Visiting Hours: {hospital?.visitingHours}</p><p>Please bring prior clinical summaries and government ID for verification.</p></CardContent></Card>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-5">
      <h1 className="text-3xl font-bold">Privacy Policy (DPDP &amp; IT Act Aligned)</h1>
      <Card><CardContent className="p-6 text-sm text-[var(--text-secondary)] space-y-3"><p>Personal and clinical data are accessed strictly via role-based least-privilege permissions and field-level API projections.</p><p>Requires final hospital DPO legal sign-off before production launch.</p></CardContent></Card>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-5">
      <h1 className="text-3xl font-bold">Terms &amp; Conditions</h1>
      <Card><CardContent className="p-6 text-sm text-[var(--text-secondary)] space-y-3"><p>Portal tools support appointment booking, billing, and verified record access and do not substitute emergency triage.</p></CardContent></Card>
    </div>
  );
}

export function FaqPage() {
  const { data = [] } = useQuery({ queryKey: ['public-faqs'], queryFn: () => api.get<{ id: string; category: string; question: string; answer: string }[]>('/public/faqs') });
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-4">
      <h1 className="text-3xl font-bold">Frequently Asked Questions</h1>
      {data.map((f) => <Card key={f.id}><CardHeader><Badge tone="cyan" className="w-fit">{f.category}</Badge><CardTitle className="pt-1">{f.question}</CardTitle></CardHeader><CardContent className="text-sm text-[var(--text-secondary)]">{f.answer}</CardContent></Card>)}
    </div>
  );
}

const contactSchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(8),
  email: z.string().email().optional().or(z.literal('')),
  subject: z.string().min(3),
  message: z.string().min(5),
});

export function ContactPage() {
  const { data: hospital } = useHospitalSettings();
  const { toast } = useToast();
  const form = useForm<z.infer<typeof contactSchema>>({ resolver: zodResolver(contactSchema) });
  const mutation = useMutation({
    mutationFn: (v: z.infer<typeof contactSchema>) => api.post('/public/contact', v),
    onSuccess: () => { form.reset(); toast({ tone: 'success', title: 'Enquiry Sent' }); },
  });
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-12 grid md:grid-cols-5 gap-6">
      <Card className="md:col-span-2 h-fit">
        <CardHeader><CardTitle>Hospital Contact</CardTitle></CardHeader>
        <CardContent className="text-xs text-[var(--text-secondary)] space-y-3">
          <div className="flex gap-2"><MapPin className="h-4 w-4 text-[var(--accent)]" /> {hospital?.addressLine}, {hospital?.city}</div>
          <div className="flex gap-2 text-rose-400"><Phone className="h-4 w-4" /> {hospital?.emergencyPhone}</div>
          <div className="flex gap-2"><Mail className="h-4 w-4 text-[var(--primary-hover)]" /> {hospital?.email}</div>
        </CardContent>
      </Card>
      <Card className="md:col-span-3">
        <CardHeader><CardTitle>Send Enquiry</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label>Name</Label><Input {...form.register('name')} /></div>
              <div><Label>Phone</Label><Input {...form.register('phone')} /></div>
            </div>
            <div><Label>Subject</Label><Input {...form.register('subject')} /></div>
            <div><Label>Message</Label><Textarea {...form.register('message')} /></div>
            <Button type="submit" isLoading={mutation.isPending}>Submit</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

const feedbackSchema = z.object({ patientName: z.string().optional(), rating: z.number().min(1).max(5), comments: z.string().min(5) });

export function FeedbackPage() {
  const { toast } = useToast();
  const form = useForm<z.infer<typeof feedbackSchema>>({ resolver: zodResolver(feedbackSchema), defaultValues: { rating: 5 } });
  const mutation = useMutation({
    mutationFn: (v: z.infer<typeof feedbackSchema>) => api.post('/public/feedback', v),
    onSuccess: () => { form.reset({ rating: 5 }); toast({ tone: 'success', title: 'Feedback Submitted' }); },
  });
  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-12">
      <Card>
        <CardHeader><CardTitle>Patient Feedback</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-3">
            <div><Label>Name (Optional)</Label><Input {...form.register('patientName')} /></div>
            <div><Label>Rating</Label><Select {...form.register('rating', { valueAsNumber: true })}><option value={5}>5 — Excellent</option><option value={4}>4 — Good</option><option value={3}>3 — Satisfactory</option><option value={2}>2 — Fair</option><option value={1}>1 — Poor</option></Select></div>
            <div><Label>Comments</Label><Textarea {...form.register('comments')} /></div>
            <Button type="submit" isLoading={mutation.isPending}>Submit Feedback</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
