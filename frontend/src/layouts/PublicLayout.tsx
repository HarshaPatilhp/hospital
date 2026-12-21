import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  Ambulance,
  CalendarCheck,
  FileSearch,
  Lock,
  MapPin,
  Menu,
  PackageCheck,
  PhoneCall,
  UserCircle2,
  Video,
  X,
} from 'lucide-react';
import { Button } from '../components/ui';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { useBranches, useHospitalSettings, useSelectedBranch } from '../hooks/useHospitalSettings';
import { getDashboardHomeForUser } from '../utils/cn';

const NAV_LINKS = [
  { to: '/departments', label: 'Specialties' },
  { to: '/doctors', label: 'Doctors' },
  { to: '/health-packages', label: 'Health Packages' },
  { to: '/home-care', label: 'Home Care' },
  { to: '/second-opinion', label: 'Second Opinion' },
  { to: '/international-patients', label: 'International' },
  { to: '/locations', label: 'Locations' },
];

const QUICK_RAIL = [
  { to: '/book-appointment', label: 'Book OPD', icon: CalendarCheck, tone: 'text-blue-400 hover:bg-blue-500/15' },
  { to: '/book-appointment?mode=TELECONSULT', label: 'Video Consult', icon: Video, tone: 'text-cyan-400 hover:bg-cyan-500/15' },
  { to: '/health-packages', label: 'Health Checkup', icon: PackageCheck, tone: 'text-emerald-400 hover:bg-emerald-500/15' },
  { to: '/second-opinion', label: 'Second Opinion', icon: FileSearch, tone: 'text-amber-300 hover:bg-amber-500/15' },
  { to: '/emergency-ambulance', label: '24x7 Ambulance', icon: Ambulance, tone: 'text-rose-400 bg-rose-500/10 hover:bg-rose-500/20' },
];

export function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: hospital } = useHospitalSettings();
  const { data: branches = [] } = useBranches();
  const [selectedBranchId, setSelectedBranchId] = useSelectedBranch();
  const { user } = useAuth();

  const activeBranch = branches.find((b) => b.id === selectedBranchId) || branches.find((b) => b.isMainCampus);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--background)] text-[var(--text-primary)]">
      {/* Top Emergency & Multi-Campus Utility Bar */}
      <div className="border-b border-[var(--border)] bg-[var(--surface)] text-xs">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <Link
              to="/emergency-ambulance"
              className="inline-flex items-center gap-1.5 font-semibold text-rose-400 hover:text-rose-300 transition-colors"
            >
              <PhoneCall className="h-3.5 w-3.5 animate-pulse" />
              24x7 Emergency: {activeBranch?.emergencyPhone ?? hospital?.emergencyPhone ?? 'Configure Helpline'}
            </Link>

            {/* Campus / City Selector */}
            {branches.length > 0 && (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5">
                <MapPin className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                <select
                  aria-label="Select Hospital Campus"
                  value={selectedBranchId}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  className="bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none cursor-pointer max-w-[200px]"
                >
                  <option value="" className="bg-[var(--surface)]">All Hospital Campuses ({branches.length})</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id} className="bg-[var(--surface)]">
                      {b.city} — {b.isMainCampus ? 'Main Campus' : b.code}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            {hospital?.isDemoConfigured && (
              <span className="hidden sm:inline rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300 border border-amber-500/30">
                Sample Content Active
              </span>
            )}
            <Link to="/services" className="hidden md:inline text-[var(--text-secondary)] hover:text-[var(--accent)]">
              Services
            </Link>
            <Link to="/articles" className="hidden md:inline text-[var(--text-secondary)] hover:text-[var(--accent)]">
              Articles
            </Link>
            <Link to="/patient-info" className="text-[var(--text-secondary)] hover:text-[var(--accent)]">
              Patient Info
            </Link>
            <Link to="/faq" className="text-[var(--text-secondary)] hover:text-[var(--accent)]">
              FAQs
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--border)] glass-surface">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-md shadow-blue-500/20">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm sm:text-base font-bold tracking-tight leading-none">
                {hospital?.hospitalName ?? 'K. SUVIDHA HOSPITAL'}
              </div>
              <div className="text-[11px] text-[var(--accent)] font-medium mt-0.5">
                {activeBranch ? activeBranch.city : 'Multi-Specialty Healthcare Ecosystem'}
              </div>
            </div>
          </Link>

          <nav className="hidden xl:flex items-center gap-0.5">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `px-2.5 py-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-blue-500/15 text-[var(--primary-hover)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Clearly Separated Patient & Staff Login Buttons + Book CTA */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <Link to="/book-appointment">
              <Button variant="secondary" size="sm">
                <CalendarCheck className="h-4 w-4" />
                Book OPD
              </Button>
            </Link>
            {user ? (
              <Link to={getDashboardHomeForUser(user)}>
                <Button variant="primary" size="sm">
                  <UserCircle2 className="h-4 w-4" />
                  Open Dashboard
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/patient/login">
                  <Button variant="primary" size="sm">
                    <UserCircle2 className="h-4 w-4" />
                    Patient Portal
                  </Button>
                </Link>
                <Link to="/staff/login">
                  <Button variant="outline" size="sm">
                    <Lock className="h-3.5 w-3.5 text-[var(--accent)]" />
                    Staff Login
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 space-y-3">
            <div className="grid grid-cols-2 gap-1.5">
              {[
                ...NAV_LINKS,
                { to: '/emergency-ambulance', label: '24x7 Ambulance' },
                { to: '/about', label: 'About Hospital' },
                { to: '/services', label: 'Services' },
                { to: '/facilities', label: 'Facilities' },
                { to: '/articles', label: 'Health Library' },
                { to: '/contact', label: 'Contact Us' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="flex flex-col gap-2 pt-2 border-t border-[var(--border)]">
              <Link to="/book-appointment" onClick={() => setMobileOpen(false)}>
                <Button className="w-full" variant="secondary">Book Appointment</Button>
              </Link>
              {user ? (
                <Link to={getDashboardHomeForUser(user)} onClick={() => setMobileOpen(false)}>
                  <Button className="w-full" variant="primary">Open Dashboard</Button>
                </Link>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link to="/patient/login" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full" variant="primary">Patient Portal</Button>
                  </Link>
                  <Link to="/staff/login" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full" variant="outline">Staff Login</Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Manipal-Style Floating Quick Action Rail (Desktop) */}
      <aside
        aria-label="Quick Care Actions"
        className="hidden xl:flex fixed right-3 top-1/2 -translate-y-1/2 z-30 flex-col gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 p-1.5 shadow-2xl backdrop-blur-md"
      >
        {QUICK_RAIL.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              title={item.label}
              className={`group flex items-center gap-2 rounded-xl px-2.5 py-2 text-[11px] font-semibold transition-all ${item.tone}`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="max-w-0 overflow-hidden whitespace-nowrap group-hover:max-w-[120px] transition-all duration-200">
                {item.label}
              </span>
            </Link>
          );
        })}
      </aside>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2 text-[var(--text-primary)] font-bold text-base">
              <Activity className="h-5 w-5 text-[var(--accent)]" />
              {hospital?.hospitalName ?? 'K. SUVIDHA HOSPITAL'}
            </div>
            <p className="mt-3 text-xs leading-relaxed max-w-sm">
              {hospital?.tagline}
            </p>
            <div className="mt-4 text-xs space-y-1">
              <div>{activeBranch?.addressLine ?? hospital?.addressLine}</div>
              <div>
                {activeBranch?.city ?? hospital?.city}, {activeBranch?.state ?? hospital?.state}{' '}
                {hospital?.postalCode}
              </div>
              <div className="text-rose-400 font-semibold pt-1">
                24x7 Emergency: {activeBranch?.emergencyPhone ?? hospital?.emergencyPhone}
              </div>
              <div>Helpline: {activeBranch?.phone ?? hospital?.primaryPhone}</div>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)] mb-3">
              Care Programs
            </h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/health-packages" className="hover:text-[var(--primary-hover)]">Health Checkup Packages</Link></li>
              <li><Link to="/home-care" className="hover:text-[var(--primary-hover)]">Care at Home Services</Link></li>
              <li><Link to="/second-opinion" className="hover:text-[var(--primary-hover)]">Expert Second Opinion</Link></li>
              <li><Link to="/international-patients" className="hover:text-[var(--primary-hover)]">International Patient Desk</Link></li>
              <li><Link to="/emergency-ambulance" className="hover:text-rose-400 font-medium">24x7 Emergency &amp; Ambulance</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)] mb-3">
              Clinical Directory
            </h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/departments" className="hover:text-[var(--primary-hover)]">Centres of Excellence</Link></li>
              <li><Link to="/doctors" className="hover:text-[var(--primary-hover)]">Find a Doctor</Link></li>
              <li><Link to="/locations" className="hover:text-[var(--primary-hover)]">Hospital Locations</Link></li>
              <li><Link to="/services" className="hover:text-[var(--primary-hover)]">Medical Services</Link></li>
              <li><Link to="/book-appointment" className="hover:text-[var(--primary-hover)]">Book OPD / Video Consult</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)] mb-3">
              Portals &amp; Trust
            </h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/patient/login" className="hover:text-[var(--primary-hover)]">Patient Portal Login</Link></li>
              <li><Link to="/staff/login" className="hover:text-[var(--primary-hover)]">Staff Portal Login</Link></li>
              <li><Link to="/about" className="hover:text-[var(--primary-hover)]">About Hospital</Link></li>
              <li><Link to="/careers" className="hover:text-[var(--primary-hover)]">Careers</Link></li>
              <li><Link to="/privacy-policy" className="hover:text-[var(--primary-hover)]">Privacy &amp; Terms</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[var(--border)] bg-[var(--background)]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 flex flex-col sm:flex-row justify-between gap-2 text-[11px]">
            <span>© {new Date().getFullYear()} {hospital?.hospitalName ?? 'K. SUVIDHA HOSPITAL'}. All rights reserved.</span>
            <span>Clinical Disclaimer: Online booking &amp; ambulance requests do not substitute emergency helpline 108/in-person resuscitation triage.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
