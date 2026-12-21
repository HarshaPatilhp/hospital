import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import {
  Ambulance,
  Building2,
  CheckCircle2,
  Clock,
  FileSearch,
  Globe2,
  HeartHandshake,
  Home,
  MapPin,
  PackageCheck,
  PhoneCall,
  ShieldAlert,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { api } from '../../api/client';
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
  Modal,
  Select,
  Textarea,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  useBranches,
  useCentresOfExcellence,
  useHealthPackages,
  useHospitalSettings,
  useSelectedBranch,
} from '../../hooks/useHospitalSettings';
import type { HealthPackageDto } from '../../types';

export function HealthPackagesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: packages = [] } = useHealthPackages(false);
  const { data: branches = [] } = useBranches();
  const [selectedBranchId] = useSelectedBranch();
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [bookingPkg, setBookingPkg] = useState<HealthPackageDto | null>(null);
  const [patientName, setPatientName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [branchName, setBranchName] = useState('');
  const [preferredDate, setPreferredDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [confirmedCode, setConfirmedCode] = useState<string | null>(null);

  const activeBranch = branches.find((b) => b.id === selectedBranchId) || branches.find((b) => b.isMainCampus);

  const categories = useMemo(() => ['ALL', ...Array.from(new Set(packages.map((p) => p.category)))], [packages]);
  const filtered = useMemo(
    () => (categoryFilter === 'ALL' ? packages : packages.filter((p) => p.category === categoryFilter)),
    [packages, categoryFilter]
  );

  const bookMutation = useMutation({
    mutationFn: () =>
      api.post<{ bookingCode: string }>('/services-hub/package-bookings', {
        packageId: bookingPkg!.id,
        branchName: branchName || activeBranch?.name || undefined,
        patientName,
        phone,
        email,
        preferredDate,
        notes,
      }),
    onSuccess: (res) => {
      setConfirmedCode(res.bookingCode);
      toast({ tone: 'success', title: `Checkup Booked (${res.bookingCode})` });
    },
    onError: (err: Error) => toast({ tone: 'error', title: 'Booking Failed', description: err.message }),
  });

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-2">
        <Badge tone="emerald">Preventive Healthcare Packages</Badge>
        <h1 className="text-3xl font-bold">Comprehensive Health Checkup Programs</h1>
        <p className="text-sm text-[var(--text-secondary)] max-w-3xl">
          Physician-guided diagnostic screening panels across cardiac, metabolic, women&apos;s health, and senior wellness categories.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <Button
            key={cat}
            size="sm"
            variant={categoryFilter === cat ? 'primary' : 'outline'}
            onClick={() => setCategoryFilter(cat)}
          >
            {cat === 'ALL' ? 'All Categories' : cat}
          </Button>
        ))}
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((pkg) => (
          <Card key={pkg.id} className="h-full flex flex-col justify-between">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <Badge tone="emerald">{pkg.category}</Badge>
                {pkg.isSampleData && <Badge tone="amber">Sample Package</Badge>}
              </div>
              <CardTitle className="pt-2">{pkg.name}</CardTitle>
              <div className="text-xs text-[var(--text-secondary)] flex items-center gap-3">
                <span>{pkg.targetGroup}</span>
                <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> ~{pkg.durationHours} hrs</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 flex-1 flex flex-col justify-between">
              <div className="space-y-3 text-xs">
                <p className="text-[var(--text-secondary)]">{pkg.summary}</p>
                <div className="space-y-1.5">
                  <div className="font-semibold text-[var(--text-primary)]">Included Tests &amp; Consults ({pkg.includedTests.length}):</div>
                  <ul className="space-y-1 text-[var(--text-secondary)]">
                    {pkg.includedTests.map((t) => (
                      <li key={t} className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        <span>{t}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between">
                <div>
                  <div className="text-xl font-bold">INR {Number(pkg.price).toFixed(0)}</div>
                  <div className="text-[11px] text-[var(--accent)]">
                    {pkg.fastingRequired ? 'Overnight fasting required' : 'Fasting not required'}
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    setConfirmedCode(null);
                    setBookingPkg(pkg);
                  }}
                >
                  <PackageCheck className="h-4 w-4" /> Book Checkup
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal
        open={Boolean(bookingPkg)}
        onClose={() => setBookingPkg(null)}
        title={bookingPkg ? `Book ${bookingPkg.name}` : 'Book Health Checkup'}
      >
        {bookingPkg && confirmedCode ? (
          <div className="space-y-4">
            <Alert tone="emerald" title={`Health Package Scheduled: ${confirmedCode}`}>
              Confirmed for {preferredDate}. If signed in, view this booking inside your Patient Portal Care Programs tab.
            </Alert>
            <div className="flex justify-end gap-2">
              <Button onClick={() => setBookingPkg(null)}>Close</Button>
            </div>
          </div>
        ) : bookingPkg ? (
          <div className="space-y-3 text-sm">
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label>Patient Name</Label><Input value={patientName} onChange={(e) => setPatientName(e.target.value)} /></div>
              <div><Label>Mobile Number</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
              <div><Label>Email (optional)</Label><Input value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <div><Label>Preferred Date</Label><Input type="date" value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)} /></div>
            </div>
            <div>
              <Label>Preferred Hospital Campus</Label>
              <Select value={branchName} onChange={(e) => setBranchName(e.target.value)}>
                <option value="">{activeBranch?.name ?? 'Main Campus'}</option>
                {branches.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
              </Select>
            </div>
            <div><Label>Preparation / Scheduling Notes</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional medical context or morning slot preference..." /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setBookingPkg(null)}>Cancel</Button>
              <Button
                disabled={!patientName || phone.length < 8 || !preferredDate}
                isLoading={bookMutation.isPending}
                onClick={() => bookMutation.mutate()}
              >
                Confirm Booking (INR {Number(bookingPkg.price).toFixed(0)})
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

const HOME_SERVICES = [
  { id: 'DOCTOR_AT_HOME', label: 'Doctor Home Visit', desc: 'Scheduled physician assessment at residence for non-emergency consultations.' },
  { id: 'HOME_NURSING', label: 'Skilled Nursing at Home', desc: 'Wound dressing, post-surgical monitoring, vitals, and IV/medication support.' },
  { id: 'HOME_LAB_COLLECTION', label: 'Home Sample Collection', desc: 'Certified phlebotomists collecting morning fasting blood/urine panels safely.' },
  { id: 'PHYSIOTHERAPY', label: 'Home Physiotherapy', desc: 'Orthopedic, neurological, and post-arthroplasty rehabilitation sessions.' },
  { id: 'EQUIPMENT_RENTAL', label: 'Medical Equipment Support', desc: 'Hospital beds, oxygen concentrators, and multipara home monitoring coordination.' },
  { id: 'PHARMACY_DELIVERY', label: 'Prescription Medicine Delivery', desc: 'Hospital pharmacy doorstep fulfillment against valid clinician prescriptions.' },
] as const;

export function HomeCarePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [serviceType, setServiceType] = useState<(typeof HOME_SERVICES)[number]['id']>('HOME_LAB_COLLECTION');
  const [patientName, setPatientName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [preferredDate, setPreferredDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [requestCode, setRequestCode] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      api.post<{ requestCode: string }>('/services-hub/home-care', {
        serviceType,
        patientName,
        phone,
        address,
        city,
        preferredDate,
        notes,
      }),
    onSuccess: (res) => {
      setRequestCode(res.requestCode);
      toast({ tone: 'success', title: `Home Care Requested (${res.requestCode})` });
    },
    onError: (err: Error) => toast({ tone: 'error', title: 'Request Failed', description: err.message }),
  });

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-2">
        <Badge tone="cyan">Suvidha Care at Home</Badge>
        <h1 className="text-3xl font-bold flex items-center gap-2"><Home className="h-7 w-7 text-[var(--accent)]" /> Hospital-Grade Home Healthcare</h1>
        <p className="text-sm text-[var(--text-secondary)] max-w-3xl">
          Continuity of clinical care delivered safely at your home by trained medical, nursing, diagnostics, and physiotherapy teams.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {HOME_SERVICES.map((svc) => (
          <Card
            key={svc.id}
            onClick={() => setServiceType(svc.id)}
            className={`cursor-pointer transition-colors ${
              serviceType === svc.id ? 'border-[var(--accent)] bg-cyan-500/10' : 'hover:border-[var(--primary)]/40'
            }`}
          >
            <CardContent className="p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm">{svc.label}</span>
                {serviceType === svc.id && <Badge tone="cyan">Selected</Badge>}
              </div>
              <p className="text-xs text-[var(--text-secondary)]">{svc.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle>Request Home Visit</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {requestCode ? (
            <Alert tone="emerald" title={`Home Care Request Registered: ${requestCode}`}>
              Our Home Care Coordinator will confirm technician/nurse dispatch timing by phone.{' '}
              {user?.roles.includes('PATIENT') && <Link to="/dashboard/patient" className="underline font-semibold">Track inside Patient Dashboard</Link>}
            </Alert>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label>Selected Service</Label>
                <Select value={serviceType} onChange={(e) => setServiceType(e.target.value as (typeof HOME_SERVICES)[number]['id'])}>
                  {HOME_SERVICES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </Select>
              </div>
              <div><Label>Preferred Visit Date</Label><Input type="date" value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)} /></div>
              <div><Label>Patient Full Name</Label><Input value={patientName} onChange={(e) => setPatientName(e.target.value)} /></div>
              <div><Label>Contact Phone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
              <div><Label>City</Label><Input value={city} onChange={(e) => setCity(e.target.value)} /></div>
              <div><Label>Complete Home Address</Label><Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House/Flat, Street, Landmark" /></div>
              <div className="sm:col-span-2"><Label>Clinical Notes / Timing Preference</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
              <div className="sm:col-span-2">
                <Button
                  disabled={!patientName || phone.length < 8 || address.length < 5}
                  isLoading={mutation.isPending}
                  onClick={() => mutation.mutate()}
                >
                  <CheckCircle2 className="h-4 w-4" /> Submit Home Care Request
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function SecondOpinionPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: coeList = [] } = useCentresOfExcellence();

  const [patientName, setPatientName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [specialty, setSpecialty] = useState(searchParams.get('specialty') || 'Cardiac Sciences & Heart Institute');
  const [consultationMode, setConsultationMode] = useState<'VIDEO' | 'IN_PERSON'>('VIDEO');
  const [caseSummary, setCaseSummary] = useState('');
  const [requestCode, setRequestCode] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      api.post<{ requestCode: string }>('/services-hub/second-opinions', {
        patientName,
        phone,
        email,
        specialty,
        consultationMode,
        caseSummary,
      }),
    onSuccess: (res) => {
      setRequestCode(res.requestCode);
      toast({ tone: 'success', title: `Case Submitted (${res.requestCode})` });
    },
    onError: (err: Error) => toast({ tone: 'error', title: 'Submission Failed', description: err.message }),
  });

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-6">
      <Badge tone="blue">Clinical Second Opinion Board</Badge>
      <h1 className="text-3xl font-bold flex items-center gap-2"><FileSearch className="h-7 w-7 text-[var(--accent)]" /> Expert Second Opinion</h1>
      <Alert tone="blue" title="Specialist Physician Review">
        All second-opinion requests are evaluated directly by licensed senior clinicians — never automated AI diagnosis.
      </Alert>

      <Card>
        <CardHeader><CardTitle>Case Submission Form</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {requestCode ? (
            <Alert tone="emerald" title={`Second Opinion Request Submitted: ${requestCode}`}>
              Our clinical coordinator will schedule your {consultationMode.toLowerCase()} specialist review and request prior reports securely.
            </Alert>
          ) : (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div><Label>Patient Name</Label><Input value={patientName} onChange={(e) => setPatientName(e.target.value)} /></div>
                <div><Label>Phone Number</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
                <div><Label>Email</Label><Input value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div>
                  <Label>Consultation Mode</Label>
                  <Select value={consultationMode} onChange={(e) => setConsultationMode(e.target.value as 'VIDEO' | 'IN_PERSON')}>
                    <option value="VIDEO">Online Video Review</option>
                    <option value="IN_PERSON">In-Person Campus Consultation</option>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Specialty / Centre of Excellence</Label>
                <Select value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
                  {coeList.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  <option value="Internal Medicine / Multi-System">Internal Medicine / Multi-System</option>
                </Select>
              </div>
              <div>
                <Label>Clinical History &amp; Questions for Specialist (min 10 chars)</Label>
                <Textarea
                  value={caseSummary}
                  onChange={(e) => setCaseSummary(e.target.value)}
                  placeholder="Briefly summarize prior diagnosis, recommended procedure, current medications, and specific questions..."
                />
              </div>
              <Button
                disabled={!patientName || phone.length < 8 || caseSummary.trim().length < 10}
                isLoading={mutation.isPending}
                onClick={() => mutation.mutate()}
              >
                <Stethoscope className="h-4 w-4" /> Submit Second Opinion Request
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function InternationalPatientsPage() {
  const { toast } = useToast();
  const { data: coeList = [] } = useCentresOfExcellence();
  const [patientName, setPatientName] = useState('');
  const [country, setCountry] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [preferredSpecialty, setPreferredSpecialty] = useState('Cardiac Sciences & Heart Institute');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [requiresVisaLetter, setRequiresVisaLetter] = useState(true);
  const [requiresPickup, setRequiresPickup] = useState(true);
  const [medicalSummary, setMedicalSummary] = useState('');
  const [enquiryCode, setEnquiryCode] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      api.post<{ enquiryCode: string }>('/services-hub/international-enquiries', {
        patientName,
        country,
        phone,
        email,
        preferredSpecialty,
        preferredLanguage,
        requiresVisaLetter,
        requiresPickup,
        medicalSummary,
      }),
    onSuccess: (res) => {
      setEnquiryCode(res.enquiryCode);
      toast({ tone: 'success', title: `International Enquiry Received (${res.enquiryCode})` });
    },
    onError: (err: Error) => toast({ tone: 'error', title: 'Submission Failed', description: err.message }),
  });

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-2">
        <Badge tone="emerald">International Healthcare Desk</Badge>
        <h1 className="text-3xl font-bold flex items-center gap-2"><Globe2 className="h-7 w-7 text-[var(--accent)]" /> International Patients Gateway</h1>
        <p className="text-sm text-[var(--text-secondary)] max-w-3xl">
          Dedicated end-to-end care coordination for overseas patients including pre-arrival specialist review, medical visa letters, airport assistance, and interpreter support.
        </p>
      </div>

      <div className="grid sm:grid-cols-4 gap-4 text-xs">
        {[
          ['1. Case & Cost Estimate', 'Receive tentative treatment plan & duration estimate before travel.'],
          ['2. Medical Visa Letter', 'Official hospital invitation documentation for embassies & high commissions.'],
          ['3. Airport & Stay Support', 'Arrival coordination and nearby accommodation guidance.'],
          ['4. Multilingual Care', 'Dedicated coordinator for translation & discharge planning.'],
        ].map(([title, desc]) => (
          <Card key={title}><CardContent className="p-4 space-y-1"><div className="font-bold text-sm text-[var(--accent)]">{title}</div><div className="text-[var(--text-secondary)]">{desc}</div></CardContent></Card>
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><HeartHandshake className="h-5 w-5 text-[var(--accent)]" /> Connect with International Care Desk</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {enquiryCode ? (
            <Alert tone="emerald" title={`International Enquiry Logged: ${enquiryCode}`}>
              Our International Patient Desk will email your preliminary coordination schedule within 24 business hours.
            </Alert>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              <div><Label>Patient Name (as on passport)</Label><Input value={patientName} onChange={(e) => setPatientName(e.target.value)} /></div>
              <div><Label>Country of Residence</Label><Input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g., UAE, Kenya, Bangladesh, UK" /></div>
              <div><Label>WhatsApp / Phone Number</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
              <div><Label>Email Address</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <div>
                <Label>Specialty Needed</Label>
                <Select value={preferredSpecialty} onChange={(e) => setPreferredSpecialty(e.target.value)}>
                  {coeList.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  <option value="Multi-Specialty Evaluation">Multi-Specialty Evaluation</option>
                </Select>
              </div>
              <div><Label>Preferred Language</Label><Input value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)} /></div>
              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <input type="checkbox" checked={requiresVisaLetter} onChange={(e) => setRequiresVisaLetter(e.target.checked)} />
                Requires Medical Visa Invitation Letter
              </label>
              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <input type="checkbox" checked={requiresPickup} onChange={(e) => setRequiresPickup(e.target.checked)} />
                Requires Airport Transfer Coordination
              </label>
              <div className="sm:col-span-2">
                <Label>Clinical Condition Summary</Label>
                <Textarea value={medicalSummary} onChange={(e) => setMedicalSummary(e.target.value)} placeholder="Share diagnosis, procedure sought, and preferred travel dates..." />
              </div>
              <div className="sm:col-span-2">
                <Button
                  disabled={!patientName || !country || !phone || !email || medicalSummary.trim().length < 10}
                  isLoading={mutation.isPending}
                  onClick={() => mutation.mutate()}
                >
                  Submit International Enquiry
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function EmergencyAmbulancePage() {
  const { toast } = useToast();
  const { data: hospital } = useHospitalSettings();
  const { data: branches = [] } = useBranches();
  const [callerName, setCallerName] = useState('');
  const [phone, setPhone] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [branchName, setBranchName] = useState('');
  const [ambulanceType, setAmbulanceType] = useState<'ALS_CRITICAL_CARE' | 'BLS_SUPPORT' | 'CARDIAC_TRANSFER' | 'NEONATAL_TRANSFER'>('ALS_CRITICAL_CARE');
  const [emergencySummary, setEmergencySummary] = useState('');
  const [dispatchCode, setDispatchCode] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      api.post<{ dispatchCode: string }>('/services-hub/ambulance-dispatch', {
        callerName,
        phone,
        pickupAddress,
        landmark,
        branchName: branchName || branches[0]?.name || undefined,
        ambulanceType,
        emergencySummary,
      }),
    onSuccess: (res) => {
      setDispatchCode(res.dispatchCode);
      toast({ tone: 'success', title: `Dispatch Logged (${res.dispatchCode})` });
    },
    onError: (err: Error) => toast({ tone: 'error', title: 'Could Not Log Request', description: err.message }),
  });

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-12 space-y-6">
      <Alert tone="rose" title="Critical Medical Emergency Notice">
        <div className="flex items-start gap-2">
          <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            In life-threatening emergencies (chest pain, stroke signs, severe trauma, breathing difficulty, unconsciousness),{' '}
            <strong>call national emergency services (108 / 112)</strong> or dial our 24x7 Trauma Command ({hospital?.emergencyPhone}) directly right away. This online form assists ambulance dispatch coordination and does not substitute immediate emergency calls.
          </div>
        </div>
      </Alert>

      <div className="grid md:grid-cols-3 gap-4">
        {branches.map((b) => (
          <Card key={b.id} className="border-rose-500/30">
            <CardContent className="p-4 space-y-1 text-xs">
              <div className="font-bold text-sm">{b.city} Emergency Desk</div>
              <div className="text-[var(--text-secondary)]">{b.addressLine}</div>
              <div className="text-rose-300 font-bold flex items-center gap-1.5 pt-1">
                <PhoneCall className="h-3.5 w-3.5" /> {b.emergencyPhone}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-rose-500/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-rose-300">
            <Ambulance className="h-5 w-5" /> Request 24x7 Hospital Ambulance Dispatch
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {dispatchCode ? (
            <Alert tone="amber" title={`Ambulance Request Logged: ${dispatchCode}`}>
              Keep your phone reachable for immediate callback verification from our Emergency Transport Desk. If symptoms worsen, call {hospital?.emergencyPhone} or 108 immediately.
            </Alert>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              <div><Label>Caller Name</Label><Input value={callerName} onChange={(e) => setCallerName(e.target.value)} /></div>
              <div><Label>Callback Mobile Number</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
              <div>
                <Label>Ambulance Type</Label>
                <Select value={ambulanceType} onChange={(e) => setAmbulanceType(e.target.value as typeof ambulanceType)}>
                  <option value="ALS_CRITICAL_CARE">ALS Critical Care (Ventilator &amp; Paramedic)</option>
                  <option value="CARDIAC_TRANSFER">Cardiac ICU Transfer Unit</option>
                  <option value="NEONATAL_TRANSFER">Neonatal Transport Incubator</option>
                  <option value="BLS_SUPPORT">Basic Life Support (BLS)</option>
                </Select>
              </div>
              <div>
                <Label>Destination Campus</Label>
                <Select value={branchName} onChange={(e) => setBranchName(e.target.value)}>
                  <option value="">Nearest K. Suvidha Campus</option>
                  {branches.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
                </Select>
              </div>
              <div><Label>Pickup Address</Label><Input value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} placeholder="Street, House/Apartment, Area" /></div>
              <div><Label>Nearest Landmark (optional)</Label><Input value={landmark} onChange={(e) => setLandmark(e.target.value)} /></div>
              <div className="sm:col-span-2"><Label>Situation Summary</Label><Textarea value={emergencySummary} onChange={(e) => setEmergencySummary(e.target.value)} placeholder="Patient consciousness, condition, floor/lift access details..." /></div>
              <div className="sm:col-span-2">
                <Button
                  variant="danger"
                  disabled={!callerName || phone.length < 8 || pickupAddress.length < 5 || emergencySummary.length < 5}
                  isLoading={mutation.isPending}
                  onClick={() => mutation.mutate()}
                >
                  <Ambulance className="h-4 w-4" /> Send Ambulance Dispatch Alert
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function LocationsPage() {
  const { data: branches = [] } = useBranches();
  const [selectedBranchId, setSelectedBranchId] = useSelectedBranch();

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-2">
        <Badge tone="cyan">Hospital Campuses</Badge>
        <h1 className="text-3xl font-bold flex items-center gap-2"><Building2 className="h-7 w-7 text-[var(--accent)]" /> Locations &amp; Specialty Network</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Select a preferred campus to personalize doctor directories, OPD slots, and emergency contact details across the portal.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {branches.map((b) => {
          const isSelected = selectedBranchId === b.id;
          return (
            <Card key={b.id} className={isSelected ? 'border-[var(--accent)] bg-cyan-500/5' : ''}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={b.isMainCampus ? 'blue' : 'neutral'}>{b.isMainCampus ? 'Main Campus' : b.code}</Badge>
                  {b.isSampleData && <Badge tone="amber">Sample Location</Badge>}
                </div>
                <CardTitle className="pt-2">{b.name}</CardTitle>
                <div className="text-xs text-[var(--accent)] flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {b.city}, {b.state}</div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-[var(--text-secondary)]">
                <div>{b.addressLine}</div>
                <div><strong>OPD:</strong> {b.opdHours}</div>
                <div><strong>Phone:</strong> {b.phone}</div>
                <div className="text-rose-300 font-semibold"><strong>Emergency:</strong> {b.emergencyPhone}</div>
                <div className="flex flex-wrap gap-2 pt-3 border-t border-[var(--border)]">
                  <Button size="sm" variant={isSelected ? 'primary' : 'outline'} onClick={() => setSelectedBranchId(isSelected ? '' : b.id)}>
                    <Sparkles className="h-3.5 w-3.5" /> {isSelected ? 'Active Filter' : 'Select Campus'}
                  </Button>
                  <Link to={`/doctors?branchId=${b.id}`}>
                    <Button size="sm" variant="secondary">Doctors ({b._count?.doctors ?? 0})</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
