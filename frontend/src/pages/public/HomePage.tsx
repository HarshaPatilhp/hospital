import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Activity,
  Ambulance,
  ArrowRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileCheck2,
  FileSearch,
  Globe2,
  HeartPulse,
  Home,
  Lock,
  MapPin,
  PackageCheck,
  PhoneCall,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCircle2,
  Video,
} from 'lucide-react';
import { api } from '../../api/client';
import { MedicalHeroVisual } from '../../components/MedicalVisuals';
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
  Skeleton,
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
import type { DepartmentDto, DoctorPublicDto, HealthPackageDto } from '../../types';

type HeroFinderTab = 'DOCTOR' | 'VIDEO' | 'PACKAGE' | 'EMERGENCY';

export function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: hospital } = useHospitalSettings();
  const { data: branches = [] } = useBranches();
  const [selectedBranchId, setSelectedBranchId] = useSelectedBranch();
  const { data: coeList = [], isLoading: coeLoading } = useCentresOfExcellence();
  const { data: featuredPackages = [] } = useHealthPackages(true);

  const [finderTab, setFinderTab] = useState<HeroFinderTab>('DOCTOR');
  const [searchDeptId, setSearchDeptId] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [finderVideoOnly, setFinderVideoOnly] = useState(false);

  const [previewDocId, setPreviewDocId] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);

  // Health package quick booking modal state
  const [bookingPkg, setBookingPkg] = useState<HealthPackageDto | null>(null);
  const [pkgPatientName, setPkgPatientName] = useState(user?.fullName || '');
  const [pkgPhone, setPkgPhone] = useState(user?.phone || '');
  const [pkgEmail, setPkgEmail] = useState(user?.email || '');
  const [pkgDate, setPkgDate] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [pkgBranch, setPkgBranch] = useState('');
  const [pkgConfirmation, setPkgConfirmation] = useState<{ bookingCode: string } | null>(null);

  const { data: departments = [] } = useQuery({
    queryKey: ['public-departments'],
    queryFn: () => api.get<DepartmentDto[]>('/public/departments'),
  });

  const { data: doctors = [] } = useQuery({
    queryKey: ['public-doctors', selectedBranchId],
    queryFn: () =>
      api.get<DoctorPublicDto[]>(
        `/public/doctors${selectedBranchId ? `?branchId=${encodeURIComponent(selectedBranchId)}` : ''}`
      ),
  });

  const activeBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) || branches.find((b) => b.isMainCampus),
    [branches, selectedBranchId]
  );

  const effectivePreviewDocId =
    previewDocId && doctors.some((d) => d.id === previewDocId) ? previewDocId : doctors[0]?.id || '';

  const { data: previewSlots = [] } = useQuery({
    queryKey: ['preview-slots', effectivePreviewDocId],
    queryFn: () =>
      api.get<{ id: string; slotStart: string }[]>(
        `/appointments/slots?doctorId=${effectivePreviewDocId}`
      ),
    enabled: Boolean(effectivePreviewDocId),
  });

  const { data: services = [] } = useQuery({
    queryKey: ['public-services'],
    queryFn: () =>
      api.get<
        { id: string; name: string; category: string; description: string; baseFee: string | number | null; isSampleData: boolean }[]
      >('/public/services'),
  });

  const { data: facilities = [] } = useQuery({
    queryKey: ['public-facilities'],
    queryFn: () =>
      api.get<{ id: string; name: string; category: string; description: string; availability: string }[]>(
        '/public/facilities'
      ),
  });

  const { data: articles = [] } = useQuery({
    queryKey: ['public-articles'],
    queryFn: () =>
      api.get<
        { id: string; title: string; category: string; summary: string; readMinutes: number; isSampleData: boolean }[]
      >('/public/articles'),
  });

  const { data: testimonials = [] } = useQuery({
    queryKey: ['public-testimonials'],
    queryFn: () =>
      api.get<
        { id: string; patientAlias: string; department: string; quote: string; isSampleData: boolean }[]
      >('/public/testimonials'),
  });

  const { data: faqs = [] } = useQuery({
    queryKey: ['public-faqs'],
    queryFn: () => api.get<{ id: string; category: string; question: string; answer: string }[]>('/public/faqs'),
  });

  const bookPackageMutation = useMutation({
    mutationFn: () =>
      api.post<{ bookingCode: string }>('/services-hub/package-bookings', {
        packageId: bookingPkg!.id,
        branchName: pkgBranch || activeBranch?.name || undefined,
        patientName: pkgPatientName,
        phone: pkgPhone,
        email: pkgEmail,
        preferredDate: pkgDate,
      }),
    onSuccess: (res) => {
      setPkgConfirmation(res);
      toast({ tone: 'success', title: `Health Checkup Scheduled (${res.bookingCode})` });
    },
    onError: (err: Error) => toast({ tone: 'error', title: 'Could Not Schedule Checkup', description: err.message }),
  });

  const handleDoctorFinderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (selectedBranchId) params.set('branchId', selectedBranchId);
    if (searchDeptId) params.set('departmentId', searchDeptId);
    if (searchKeyword.trim()) params.set('search', searchKeyword.trim());
    if (finderVideoOnly) params.set('videoOnly', 'true');
    navigate(`/doctors?${params.toString()}`);
  };

  const videoDoctors = doctors.filter((d) => d.supportsVideoConsult);

  return (
    <div className="space-y-20 pb-20">
      {/* Immersive Hero + Manipal-Inspired Multi-Tab Quick Action Console */}
      <section className="relative border-b border-[var(--border)] overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(59,130,246,0.18),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(34,211,238,0.12),_transparent_55%)] pointer-events-none" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 py-12 lg:py-16 grid lg:grid-cols-12 gap-8 items-start">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-medium text-[var(--accent)]">
                <Sparkles className="h-3.5 w-3.5" />
                Multi-Specialty Clinical Excellence • Digital Hospital Ecosystem
              </div>
              {activeBranch && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs text-[var(--text-secondary)]">
                  <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" />
                  {activeBranch.city}
                </div>
              )}
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight leading-[1.08]">
              Trusted Clinical Excellence.{' '}
              <span className="bg-gradient-to-r from-blue-400 via-cyan-300 to-emerald-300 bg-clip-text text-transparent">
                Every Specialty Unified.
              </span>
            </h1>

            <p className="text-base text-[var(--text-secondary)] max-w-2xl leading-relaxed">
              {hospital?.hospitalName ?? 'K. SUVIDHA HOSPITAL'} brings multi-campus specialist clinics,
              video consultations, preventive health checkups, home care, second opinions, and
              role-secured medical records into one unified patient-first platform.
            </p>

            {/* Primary Actions + Separate Patient & Staff Logins */}
            <div className="flex flex-wrap items-center gap-2.5">
              <Link to="/book-appointment">
                <Button size="lg" variant="primary">
                  <CalendarCheck className="h-4 w-4" />
                  Book OPD / Video Consult
                </Button>
              </Link>
              <Link to="/patient/login">
                <Button size="lg" variant="secondary">
                  <UserCircle2 className="h-4 w-4" />
                  Patient Portal
                </Button>
              </Link>
              <Link to="/staff/login">
                <Button size="lg" variant="outline">
                  <Lock className="h-4 w-4 text-[var(--accent)]" />
                  Staff Login
                </Button>
              </Link>
              <Link to="/emergency-ambulance">
                <Button size="lg" variant="danger">
                  <Ambulance className="h-4 w-4" />
                  24x7 Ambulance
                </Button>
              </Link>
            </div>

            {/* Manipal-Style Multi-Mode Care Finder Console */}
            <Card className="border-[var(--primary)]/35 bg-[var(--surface)]/95 shadow-xl">
              <div className="flex flex-wrap gap-1 border-b border-[var(--border)] p-2 bg-[var(--surface-elevated)]/60 rounded-t-xl">
                {(
                  [
                    ['DOCTOR', 'Find a Doctor', Stethoscope],
                    ['VIDEO', 'Video Consult', Video],
                    ['PACKAGE', 'Health Packages', PackageCheck],
                    ['EMERGENCY', 'Emergency 24x7', Ambulance],
                  ] as const
                ).map(([key, label, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFinderTab(key)}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                      finderTab === key
                        ? key === 'EMERGENCY'
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          : 'bg-blue-500/20 text-[var(--accent)] border border-blue-500/40'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              <CardContent className="p-4">
                {finderTab === 'DOCTOR' && (
                  <form onSubmit={handleDoctorFinderSubmit} className="space-y-3">
                    <div className="grid sm:grid-cols-3 gap-2.5">
                      <Select value={selectedBranchId} onChange={(e) => setSelectedBranchId(e.target.value)} className="h-9 text-xs">
                        <option value="">All Campuses</option>
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>{b.city} ({b.code})</option>
                        ))}
                      </Select>
                      <Select value={searchDeptId} onChange={(e) => setSearchDeptId(e.target.value)} className="h-9 text-xs">
                        <option value="">All Specialties</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </Select>
                      <div className="relative">
                        <Search className="h-3.5 w-3.5 text-[var(--text-secondary)] absolute left-3 top-2.5" />
                        <Input
                          value={searchKeyword}
                          onChange={(e) => setSearchKeyword(e.target.value)}
                          placeholder="Doctor or condition..."
                          className="h-9 pl-8 text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={finderVideoOnly}
                          onChange={(e) => setFinderVideoOnly(e.target.checked)}
                          className="rounded border-[var(--border)]"
                        />
                        Only doctors available for Video Consultation
                      </label>
                      <Button type="submit" size="sm">
                        Search Specialists <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </form>
                )}

                {finderTab === 'VIDEO' && (
                  <div className="space-y-3">
                    <div className="text-xs text-[var(--text-secondary)]">
                      Consult top specialists online from home via scheduled <strong className="text-[var(--accent)]">Teleconsult</strong> slots:
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {videoDoctors.slice(0, 4).map((doc) => (
                        <Link
                          key={doc.id}
                          to={`/book-appointment?doctorId=${doc.id}&mode=TELECONSULT`}
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-2.5 hover:border-[var(--accent)] transition-colors flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{doc.user.fullName}</div>
                            <div className="text-[11px] text-[var(--accent)] truncate">{doc.department.name}</div>
                          </div>
                          <Badge tone="cyan" className="shrink-0">Video</Badge>
                        </Link>
                      ))}
                    </div>
                    <div className="flex justify-end">
                      <Link to="/doctors?videoOnly=true">
                        <Button size="sm" variant="outline">View All Video Doctors <ArrowRight className="h-3.5 w-3.5" /></Button>
                      </Link>
                    </div>
                  </div>
                )}

                {finderTab === 'PACKAGE' && (
                  <div className="space-y-3">
                    <div className="grid sm:grid-cols-3 gap-2.5">
                      {featuredPackages.slice(0, 3).map((pkg) => (
                        <div
                          key={pkg.id}
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/60 p-2.5 flex flex-col justify-between gap-2"
                        >
                          <div>
                            <div className="text-xs font-bold line-clamp-1">{pkg.name}</div>
                            <div className="text-[11px] text-[var(--text-secondary)]">
                              {pkg.includedTests.length} Tests • INR {Number(pkg.price).toFixed(0)}
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setPkgConfirmation(null);
                              setBookingPkg(pkg);
                            }}
                          >
                            Book Checkup
                          </Button>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-end">
                      <Link to="/health-packages">
                        <Button size="sm">Explore All Packages <ArrowRight className="h-3.5 w-3.5" /></Button>
                      </Link>
                    </div>
                  </div>
                )}

                {finderTab === 'EMERGENCY' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="text-sm font-bold text-rose-300 flex items-center gap-2">
                          <PhoneCall className="h-4 w-4" />
                          24x7 Command Helpline: {activeBranch?.emergencyPhone ?? hospital?.emergencyPhone}
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">
                          In a life-threatening emergency, call national emergency services (108 / 112) or visit the nearest Trauma Reception immediately.
                        </p>
                      </div>
                      <Link to="/emergency-ambulance">
                        <Button size="sm" variant="danger">
                          <Ambulance className="h-4 w-4" /> Request Hospital Ambulance
                        </Button>
                      </Link>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
                <div className="text-[11px] font-semibold text-rose-300 flex items-center gap-1.5">
                  <PhoneCall className="h-3.5 w-3.5" /> 24x7 Trauma
                </div>
                <div className="text-xs font-bold mt-1 truncate">{activeBranch?.emergencyPhone ?? hospital?.emergencyPhone}</div>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
                <div className="text-[11px] font-semibold text-[var(--accent)] flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5" /> Field Privacy
                </div>
                <div className="text-xs font-bold mt-1">Granular RBAC</div>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
                <div className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1.5">
                  <FileCheck2 className="h-3.5 w-3.5" /> Lab Safety
                </div>
                <div className="text-xs font-bold mt-1">Pathologist Verified</div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="lg:col-span-5 space-y-4"
          >
            <MedicalHeroVisual />

            {/* Live Appointment Slot Preview */}
            <Card className="border-[var(--primary)]/30">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[var(--accent)]" /> Quick Slot Preview
                  </span>
                  <Badge tone="cyan">Live Availability</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Select
                  value={effectivePreviewDocId}
                  onChange={(e) => setPreviewDocId(e.target.value)}
                  className="h-9 text-xs"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.user.fullName} — {d.department.name}
                    </option>
                  ))}
                </Select>
                <div className="grid grid-cols-3 gap-2">
                  {previewSlots.slice(0, 3).map((s) => (
                    <Link
                      key={s.id}
                      to={`/book-appointment?doctorId=${effectivePreviewDocId}&slotId=${s.id}`}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] p-2 text-center text-[11px] hover:border-[var(--accent)] transition-colors"
                    >
                      <div className="font-semibold">{new Date(s.slotStart).toLocaleDateString()}</div>
                      <div className="text-[var(--accent)]">
                        {new Date(s.slotStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </section>

      {hospital?.isDemoConfigured && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 -mt-12">
          <Alert tone="amber" title="Configurable Demo Environment">
            {hospital.demoNoticeText}
          </Alert>
        </section>
      )}

      {/* Multi-Campus Hospital Locations Strip */}
      {branches.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Badge tone="cyan">Hospital Network</Badge>
              <h2 className="mt-2 text-3xl font-bold">Campuses &amp; Specialty Locations</h2>
            </div>
            <Link to="/locations">
              <Button variant="outline" size="sm">All Locations <ArrowRight className="h-4 w-4" /></Button>
            </Link>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {branches.map((b) => {
              const isSelected = selectedBranchId === b.id;
              return (
                <Card
                  key={b.id}
                  className={`transition-colors ${
                    isSelected ? 'border-[var(--accent)] bg-cyan-500/5' : 'hover:border-[var(--primary)]/50'
                  }`}
                >
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tone={b.isMainCampus ? 'blue' : 'neutral'}>
                        {b.isMainCampus ? 'Flagship Campus' : b.code}
                      </Badge>
                      {b.isSampleData && <Badge tone="amber">Sample Campus</Badge>}
                    </div>
                    <CardTitle className="pt-2 text-base">{b.name}</CardTitle>
                    <div className="text-xs text-[var(--accent)] flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {b.city}, {b.state}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs text-[var(--text-secondary)]">
                    <div>{b.addressLine}</div>
                    <div>OPD: {b.opdHours}</div>
                    <div className="text-rose-300 font-semibold">Emergency: {b.emergencyPhone}</div>
                    <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                      <Button
                        size="sm"
                        variant={isSelected ? 'primary' : 'outline'}
                        onClick={() => setSelectedBranchId(isSelected ? '' : b.id)}
                      >
                        {isSelected ? 'Selected Campus' : 'Filter by Campus'}
                      </Button>
                      <Link to={`/doctors?branchId=${b.id}`} className="text-[var(--accent)] font-semibold hover:underline">
                        {b._count?.doctors ?? 0} Specialists →
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* Centres of Excellence Showcase (Manipal-Style Specialty Flagships) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="blue">Centres of Excellence</Badge>
            <h2 className="mt-2 text-3xl font-bold">Super-Specialty Clinical Institutes</h2>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              Dedicated multidisciplinary teams combining specialist consultations, diagnostic precision, and inpatient care.
            </p>
          </div>
          <Link to="/departments">
            <Button variant="outline" size="sm">All Departments <ArrowRight className="h-4 w-4" /></Button>
          </Link>
        </div>

        {coeLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-48" />)}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {coeList.map((d, idx) => (
              <motion.div
                key={d.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.04 }}
                whileHover={{ y: -4 }}
              >
                <Card className="h-full flex flex-col justify-between hover:border-[var(--primary)]/60 transition-colors">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="h-10 w-10 rounded-lg bg-blue-500/15 text-[var(--primary-hover)] flex items-center justify-center">
                        <Activity className="h-5 w-5" />
                      </div>
                      {d.isSampleData && <Badge tone="amber">Sample</Badge>}
                    </div>
                    <CardTitle className="pt-2 text-base">{d.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs text-[var(--text-secondary)] flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <p className="leading-relaxed">{d.summary}</p>
                      {d.technologyHighlight && (
                        <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/5 px-2.5 py-1.5 text-[11px] text-[var(--accent)]">
                          {d.technologyHighlight}
                        </div>
                      )}
                    </div>
                    <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between">
                      <Link to={`/doctors?departmentId=${d.id}`} className="font-semibold text-[var(--primary-hover)] hover:underline">
                        Find Doctors ({d._count?.doctors ?? 0})
                      </Link>
                      <Link to={`/second-opinion?specialty=${encodeURIComponent(d.name)}`} className="text-[var(--text-secondary)] hover:text-[var(--accent)]">
                        2nd Opinion
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* Preventive Health Checkup Packages */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="emerald">Preventive Healthcare</Badge>
            <h2 className="mt-2 text-3xl font-bold">Executive &amp; Family Health Packages</h2>
          </div>
          <Link to="/health-packages">
            <Button variant="outline" size="sm">View All Packages <ArrowRight className="h-4 w-4" /></Button>
          </Link>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {featuredPackages.map((pkg) => (
            <Card key={pkg.id} className="h-full flex flex-col justify-between hover:border-emerald-500/40 transition-colors">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="emerald">{pkg.category}</Badge>
                  {pkg.isSampleData && <Badge tone="amber">Sample</Badge>}
                </div>
                <CardTitle className="pt-2 text-base">{pkg.name}</CardTitle>
                <div className="text-xs text-[var(--text-secondary)]">
                  Target: {pkg.targetGroup} • ~{pkg.durationHours} hrs
                </div>
              </CardHeader>
              <CardContent className="space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-2.5 text-xs">
                  <p className="text-[var(--text-secondary)]">{pkg.summary}</p>
                  <div className="flex flex-wrap gap-1">
                    {pkg.includedTests.slice(0, 4).map((t) => (
                      <span key={t} className="rounded-md bg-[var(--surface-elevated)] border border-[var(--border)] px-2 py-0.5 text-[10px]">
                        {t}
                      </span>
                    ))}
                    {pkg.includedTests.length > 4 && (
                      <span className="text-[10px] text-[var(--accent)] px-1 py-0.5">
                        +{pkg.includedTests.length - 4} more tests
                      </span>
                    )}
                  </div>
                </div>
                <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between">
                  <div>
                    <div className="text-lg font-bold text-[var(--text-primary)]">INR {Number(pkg.price).toFixed(0)}</div>
                    <div className="text-[10px] text-[var(--text-secondary)]">
                      {pkg.fastingRequired ? 'Overnight fasting advised' : 'No fasting needed'}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setPkgConfirmation(null);
                      setBookingPkg(pkg);
                    }}
                  >
                    Book Now
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Specialized Patient Gateways: Home Care, Second Opinion & International Patients */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 grid md:grid-cols-3 gap-6">
        <Card className="border-cyan-500/30 bg-gradient-to-br from-[var(--surface)] to-cyan-950/15">
          <CardHeader>
            <div className="h-11 w-11 rounded-xl bg-cyan-500/15 text-[var(--accent)] flex items-center justify-center">
              <Home className="h-5 w-5" />
            </div>
            <CardTitle className="pt-2">Suvidha Care at Home</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs text-[var(--text-secondary)]">
            <p className="leading-relaxed">
              Doctor home visits, skilled nursing care, doorstep lab sample collection, home physiotherapy, and pharmacy delivery.
            </p>
            <Link to="/home-care" className="block">
              <Button variant="secondary" className="w-full">Schedule Home Care <ArrowRight className="h-4 w-4" /></Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="border-blue-500/30 bg-gradient-to-br from-[var(--surface)] to-blue-950/15">
          <CardHeader>
            <div className="h-11 w-11 rounded-xl bg-blue-500/15 text-[var(--primary-hover)] flex items-center justify-center">
              <FileSearch className="h-5 w-5" />
            </div>
            <CardTitle className="pt-2">Expert Second Opinion</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs text-[var(--text-secondary)]">
            <p className="leading-relaxed">
              Submit complex clinical case summaries for structured Video or In-Person review by senior department specialists.
            </p>
            <Link to="/second-opinion" className="block">
              <Button variant="primary" className="w-full">Request Second Opinion <ArrowRight className="h-4 w-4" /></Button>
            </Link>
          </CardContent>
        </Card>

        <Card className="border-emerald-500/30 bg-gradient-to-br from-[var(--surface)] to-emerald-950/15">
          <CardHeader>
            <div className="h-11 w-11 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <Globe2 className="h-5 w-5" />
            </div>
            <CardTitle className="pt-2">International Patients Desk</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs text-[var(--text-secondary)]">
            <p className="leading-relaxed">
              Dedicated travel coordination with medical visa letters, airport transfers, language interpreters, and pre-travel estimates.
            </p>
            <Link to="/international-patients" className="block">
              <Button variant="outline" className="w-full">International Gateway <ArrowRight className="h-4 w-4" /></Button>
            </Link>
          </CardContent>
        </Card>
      </section>

      {/* Meet Our Clinicians (Branch & Video Consult Aware) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="cyan">Specialists Directory</Badge>
            <h2 className="mt-2 text-3xl font-bold">
              Meet Our Clinicians {activeBranch && selectedBranchId ? `— ${activeBranch.city}` : ''}
            </h2>
          </div>
          <Link to="/doctors">
            <Button variant="outline" size="sm">Full Directory <ArrowRight className="h-4 w-4" /></Button>
          </Link>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {doctors.slice(0, 6).map((doc) => (
            <motion.div key={doc.id} whileHover={{ y: -4 }} transition={{ duration: 0.2 }}>
              <Card className="h-full hover:border-[var(--accent)]/60 transition-colors">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="h-12 w-12 rounded-full bg-gradient-to-br from-blue-600/30 to-cyan-500/30 border border-cyan-500/30 flex items-center justify-center font-bold text-sm text-[var(--accent)]">
                      {doc.user.fullName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="flex flex-wrap justify-end gap-1">
                      {doc.supportsVideoConsult && <Badge tone="cyan">Video</Badge>}
                      {doc.isSampleData && <Badge tone="amber">Sample Profile</Badge>}
                    </div>
                  </div>
                  <CardTitle className="pt-2">{doc.user.fullName}</CardTitle>
                  <div className="text-xs font-medium text-[var(--accent)]">{doc.department.name}</div>
                  {doc.branch && (
                    <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
                      <Building2 className="h-3 w-3" /> {doc.branch.city}
                    </div>
                  )}
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="font-medium">{doc.specialization}</div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {doc.qualifications} • {doc.experienceYears} yrs exp.
                  </div>
                  <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">INR {Number(doc.consultationFee).toFixed(0)}</span>
                    <div className="flex gap-1.5">
                      {doc.supportsVideoConsult && (
                        <Link to={`/book-appointment?doctorId=${doc.id}&mode=TELECONSULT`}>
                          <Button size="sm" variant="outline">Video</Button>
                        </Link>
                      )}
                      <Link to={`/doctors/${doc.id}`}>
                        <Button size="sm">Slots</Button>
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Facilities, Services & Interactive FAQ */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <Badge tone="blue">Services &amp; Facilities</Badge>
          <h2 className="text-2xl font-bold">Hospital Facilities &amp; Patient Services</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {services.map((s) => (
              <Card key={s.id}>
                <CardContent className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Badge tone="cyan">{s.category}</Badge>
                    {s.baseFee && <span className="text-xs font-bold">INR {Number(s.baseFee).toFixed(0)}</span>}
                  </div>
                  <div className="font-semibold text-sm pt-1">{s.name}</div>
                  <p className="text-xs text-[var(--text-secondary)]">{s.description}</p>
                </CardContent>
              </Card>
            ))}
            {facilities.map((f) => (
              <Card key={f.id}>
                <CardContent className="p-4 space-y-1.5">
                  <Badge tone="emerald">{f.availability}</Badge>
                  <div className="font-semibold text-sm pt-1">{f.name}</div>
                  <p className="text-xs text-[var(--text-secondary)]">{f.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <Badge tone="amber">Frequently Asked Questions</Badge>
          <h2 className="text-2xl font-bold">Patient Care &amp; Portal Guide</h2>
          <div className="space-y-3">
            {faqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <Card key={faq.id}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="w-full p-4 flex items-center justify-between text-left text-sm font-semibold"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 text-xs text-[var(--text-secondary)] border-t border-[var(--border)] pt-3">
                      {faq.answer}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Health Articles & Sample Testimonials */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 grid lg:grid-cols-2 gap-8">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold">Health Awareness Articles</h3>
            <Link to="/articles" className="text-xs text-[var(--accent)] hover:underline">View all</Link>
          </div>
          {articles.map((a) => (
            <Card key={a.id}>
              <CardContent className="p-5 space-y-1.5">
                <div className="flex justify-between">
                  <Badge tone="blue">{a.category}</Badge>
                  <span className="text-xs text-[var(--text-secondary)]">{a.readMinutes} min read</span>
                </div>
                <div className="font-semibold text-sm pt-1">{a.title}</div>
                <p className="text-xs text-[var(--text-secondary)]">{a.summary}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold">Patient Testimonials</h3>
            <Badge tone="amber">Sample Placeholders</Badge>
          </div>
          {testimonials.map((t) => (
            <Card key={t.id}>
              <CardContent className="p-5 space-y-2">
                <HeartPulse className="h-4 w-4 text-[var(--accent)]" />
                <p className="text-sm italic">“{t.quote}”</p>
                <div className="text-xs text-[var(--text-secondary)] flex justify-between">
                  <span className="font-semibold text-[var(--text-primary)]">{t.patientAlias}</span>
                  <span>{t.department}</span>
                </div>
              </CardContent>
            </Card>
          ))}

          <Card className="border-[var(--primary)]/30 bg-[var(--surface-elevated)]/60">
            <CardContent className="p-5 flex items-center justify-between gap-4">
              <div className="text-xs space-y-1">
                <div className="font-bold text-sm flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[var(--accent)]" /> Visit or Contact Us
                </div>
                <div className="text-[var(--text-secondary)]">
                  {activeBranch?.addressLine ?? hospital?.addressLine}, {activeBranch?.city ?? hospital?.city} •{' '}
                  {activeBranch?.phone ?? hospital?.primaryPhone}
                </div>
              </div>
              <Link to="/contact">
                <Button size="sm" variant="outline">Contact</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Health Package Direct Booking Modal */}
      <Modal
        open={Boolean(bookingPkg)}
        onClose={() => setBookingPkg(null)}
        title={bookingPkg ? `Schedule: ${bookingPkg.name}` : 'Book Health Checkup'}
      >
        {bookingPkg && pkgConfirmation ? (
          <div className="space-y-4">
            <Alert tone="emerald" title={`Booking Confirmed: ${pkgConfirmation.bookingCode}`}>
              Our preventive wellness desk will send fasting preparation instructions and confirmation details shortly.
            </Alert>
            <div className="flex justify-end gap-2">
              {user?.roles.includes('PATIENT') && (
                <Link to="/dashboard/patient">
                  <Button variant="secondary" onClick={() => setBookingPkg(null)}>View in Patient Portal</Button>
                </Link>
              )}
              <Button onClick={() => setBookingPkg(null)}>Done</Button>
            </div>
          </div>
        ) : bookingPkg ? (
          <div className="space-y-3 text-sm">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)]/50 p-3 flex justify-between items-center text-xs">
              <span>{bookingPkg.category} • {bookingPkg.includedTests.length} Investigations</span>
              <span className="font-bold text-sm text-[var(--accent)]">INR {Number(bookingPkg.price).toFixed(0)}</span>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label>Patient Name</Label><Input value={pkgPatientName} onChange={(e) => setPkgPatientName(e.target.value)} placeholder="Full Name" /></div>
              <div><Label>Mobile Number</Label><Input value={pkgPhone} onChange={(e) => setPkgPhone(e.target.value)} placeholder="+91 98..." /></div>
              <div><Label>Email (optional)</Label><Input value={pkgEmail} onChange={(e) => setPkgEmail(e.target.value)} placeholder="name@example.com" /></div>
              <div><Label>Preferred Date</Label><Input type="date" value={pkgDate} onChange={(e) => setPkgDate(e.target.value)} /></div>
            </div>
            <div>
              <Label>Preferred Campus</Label>
              <Select value={pkgBranch} onChange={(e) => setPkgBranch(e.target.value)}>
                <option value="">{activeBranch?.name ?? 'Main Campus'}</option>
                {branches.map((b) => <option key={b.id} value={b.name}>{b.name}</option>)}
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setBookingPkg(null)}>Cancel</Button>
              <Button
                disabled={!pkgPatientName || pkgPhone.length < 8 || !pkgDate}
                isLoading={bookPackageMutation.isPending}
                onClick={() => bookPackageMutation.mutate()}
              >
                <CheckCircle2 className="h-4 w-4" /> Confirm Package Slot
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
