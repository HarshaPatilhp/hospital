import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { z } from 'zod';
import { CalendarCheck, KeyRound, Lock, ShieldAlert, ShieldCheck, Smartphone, UserCircle2, UserPlus } from 'lucide-react';
import { api } from '../../api/client';
import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Select } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getDashboardHomeForUser } from '../../utils/cn';

const patientLoginSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter Patient UHID, mobile number, or email'),
  password: z.string().min(1, 'Password is required'),
});

export function PatientLoginPage() {
  const { loginPatient, loginPatientWithOtp } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [error, setError] = useState('');
  const [otpTarget, setOtpTarget] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | undefined>();

  const form = useForm<z.infer<typeof patientLoginSchema>>({ resolver: zodResolver(patientLoginSchema) });

  const onPasswordLogin = async (v: z.infer<typeof patientLoginSchema>) => {
    setError('');
    try {
      const user = await loginPatient(v.identifier, v.password);
      toast({ tone: 'success', title: `Welcome back, ${user.fullName}` });
      navigate(getDashboardHomeForUser(user));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to sign in');
    }
  };

  const handleRequestOtp = async () => {
    setError('');
    try {
      const res = await api.post<{ message: string; devOtpPreview?: string }>('/auth/otp/request', {
        target: otpTarget,
        purpose: 'LOGIN_OTP',
      });
      setDevOtpHint(res.devOtpPreview);
      setOtpSent(true);
      toast({ tone: 'info', title: 'Verification OTP Sent' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to request OTP');
    }
  };

  const handleOtpLogin = async () => {
    setError('');
    try {
      const user = await loginPatientWithOtp(otpTarget, otpCode);
      toast({ tone: 'success', title: `Welcome, ${user.fullName}` });
      navigate(getDashboardHomeForUser(user));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid OTP');
    }
  };

  const showDemo = import.meta.env.VITE_ENABLE_DEMO_HINTS === 'true';

  return (
    <div className="mx-auto max-w-md px-4 py-12 space-y-5">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="border-cyan-500/30">
          <CardHeader className="text-center space-y-2">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white flex items-center justify-center shadow-lg shadow-cyan-500/20">
              <UserCircle2 className="h-6 w-6" />
            </div>
            <Badge tone="cyan" className="mx-auto w-fit">Patient Portal Login</Badge>
            <CardTitle className="text-2xl">Welcome to Your Health Portal</CardTitle>
            <p className="text-xs text-[var(--text-secondary)]">
              Access upcoming appointments, prescriptions, verified lab reports, and billing receipts.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-lg bg-[var(--surface-elevated)] p-1">
              <button
                type="button"
                onClick={() => setMode('password')}
                className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                  mode === 'password' ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)]'
                }`}
              >
                Password Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('otp')}
                className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                  mode === 'otp' ? 'bg-[var(--primary)] text-white' : 'text-[var(--text-secondary)]'
                }`}
              >
                OTP Sign In
              </button>
            </div>

            {error && <Alert tone="rose">{error}</Alert>}

            {mode === 'password' ? (
              <form onSubmit={form.handleSubmit(onPasswordLogin)} className="space-y-4">
                <div>
                  <Label>Patient ID (UHID), Mobile Number, or Email</Label>
                  <Input {...form.register('identifier')} placeholder="KSH-DEMO-0001 / 9000000099 / email" />
                </div>
                <div>
                  <Label>Password</Label>
                  <Input type="password" {...form.register('password')} placeholder="••••••••" />
                </div>
                <Button type="submit" className="w-full" isLoading={form.formState.isSubmitting}>
                  Enter Patient Portal
                </Button>
              </form>
            ) : (
              <div className="space-y-3">
                <div>
                  <Label>Registered Mobile or Email</Label>
                  <Input value={otpTarget} onChange={(e) => setOtpTarget(e.target.value)} placeholder="9000000099 or patient@suvidha.demo" />
                </div>
                {!otpSent ? (
                  <Button className="w-full" variant="secondary" disabled={!otpTarget} onClick={handleRequestOtp}>
                    <Smartphone className="h-4 w-4" /> Send Login OTP
                  </Button>
                ) : (
                  <>
                    {devOtpHint && <Alert tone="amber">Dev OTP Preview: <strong>{devOtpHint}</strong></Alert>}
                    <div>
                      <Label>6-Digit OTP</Label>
                      <Input value={otpCode} onChange={(e) => setOtpCode(e.target.value)} maxLength={6} />
                    </div>
                    <Button className="w-full" disabled={otpCode.length !== 6} onClick={handleOtpLogin}>
                      Verify &amp; Sign In
                    </Button>
                  </>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-[var(--border)]">
              <Link to="/patient/register" className="text-[var(--accent)] font-semibold hover:underline">
                Register New Patient
              </Link>
              <Link to="/patient/forgot-password" className="text-[var(--text-secondary)] hover:underline">
                Forgot Password?
              </Link>
            </div>
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
              <Link to="/book-appointment" className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]">
                <CalendarCheck className="h-3.5 w-3.5" /> Browse OPD Slots
              </Link>
              <Link to="/staff/login" className="hover:text-[var(--text-primary)]">
                Hospital Staff? Use Staff Login →
              </Link>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {showDemo && (
        <Card className="border-amber-500/30">
          <CardContent className="p-4 flex items-center justify-between text-xs">
            <span>Demo Patient Account (`KSH-DEMO-0001`)</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setMode('password');
                form.setValue('identifier', 'patient@suvidha.demo');
                form.setValue('password', 'Suvidha@2026!');
              }}
            >
              Fill Patient Demo
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

const staffLoginSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter Staff ID, Doctor Reg No, or Staff Email'),
  password: z.string().min(1, 'Password is required'),
});

const STAFF_DEMO_ACCOUNTS = [
  { label: 'Doctor (Sharma)', id: 'DOC-SHARMA-01' },
  { label: 'Nurse', id: 'EMP-NUR-01' },
  { label: 'Receptionist', id: 'EMP-REC-01' },
  { label: 'Lab Tech', id: 'EMP-LAB-01' },
  { label: 'Lab Approver', id: 'EMP-LAP-01' },
  { label: 'Pharmacist', id: 'EMP-PHM-01' },
  { label: 'Billing', id: 'EMP-BIL-01' },
  { label: 'Manager', id: 'EMP-MGR-01' },
  { label: 'Hospital Admin', id: 'EMP-ADM-01' },
  { label: 'Super Admin', id: 'EMP-SUP-01' },
];

export function StaffLoginPage() {
  const { loginStaff } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const form = useForm<z.infer<typeof staffLoginSchema>>({ resolver: zodResolver(staffLoginSchema) });

  const onStaffLogin = async (v: z.infer<typeof staffLoginSchema>) => {
    setError('');
    try {
      const user = await loginStaff(v.identifier, v.password);
      toast({ tone: 'success', title: `Authenticated (${user.roles[0]})` });
      navigate(getDashboardHomeForUser(user));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Staff authentication failed');
    }
  };

  const showDemo = import.meta.env.VITE_ENABLE_DEMO_HINTS === 'true';

  return (
    <div className="mx-auto max-w-md px-4 py-12 space-y-5">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="border-blue-500/40">
          <CardHeader className="text-center space-y-2">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-blue-600/20 border border-blue-500/40 text-blue-400 flex items-center justify-center">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <Badge tone="blue" className="mx-auto w-fit">Authorized Personnel Only</Badge>
            <CardTitle className="text-2xl">Hospital Staff Login</CardTitle>
            <p className="text-xs text-[var(--text-secondary)]">
              Access is routed strictly by your server-assigned clinical or administrative role.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert tone="blue" className="text-xs">
              <div className="flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  All clinical record views, edits, lab verifications, and billing transactions are
                  audited under healthcare privacy rules. Role self-assignment is disabled.
                </span>
              </div>
            </Alert>

            {error && <Alert tone="rose">{error}</Alert>}

            <form onSubmit={form.handleSubmit(onStaffLogin)} className="space-y-4">
              <div>
                <Label>Staff ID / Doctor Reg No. / Official Email</Label>
                <Input {...form.register('identifier')} placeholder="EMP-REC-01 / DOC-SHARMA-01 / email" />
              </div>
              <div>
                <Label>Password</Label>
                <Input type="password" {...form.register('password')} placeholder="••••••••" />
              </div>
              <Button type="submit" className="w-full" isLoading={form.formState.isSubmitting}>
                <Lock className="h-4 w-4" /> Sign In to Staff Workspace
              </Button>
            </form>

            <div className="flex items-center justify-between text-xs pt-2 border-t border-[var(--border)]">
              <Link to="/staff/forgot-password" className="text-[var(--text-secondary)] hover:underline">
                Reset Staff Password
              </Link>
              <Link to="/patient/login" className="text-[var(--accent)] hover:underline">
                Patient Portal →
              </Link>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {showDemo && (
        <Card className="border-amber-500/30">
          <CardHeader className="pb-2">
            <div className="flex justify-between items-center">
              <CardTitle className="text-xs">Dev Quick-Fill (Staff Roles)</CardTitle>
              <Badge tone="amber">Dev Only</Badge>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {STAFF_DEMO_ACCOUNTS.map((acc) => (
              <Button
                key={acc.id}
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  form.setValue('identifier', acc.id);
                  form.setValue('password', 'Suvidha@2026!');
                }}
              >
                {acc.label}
              </Button>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

const registerSchema = z
  .object({
    fullName: z.string().min(2),
    phone: z.string().min(8).optional().or(z.literal('')),
    email: z.string().email().optional().or(z.literal('')),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']),
    dateOfBirth: z.string().optional(),
    password: z.string().min(8),
    acceptTerms: z.boolean().refine((v) => v === true, 'Must accept terms'),
  })
  .refine((d) => Boolean(d.phone) || Boolean(d.email), { message: 'Phone or email required', path: ['phone'] });

export function PatientRegisterPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [target, setTarget] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState<string | undefined>();
  const [error, setError] = useState('');

  const form = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { gender: 'PREFER_NOT_TO_SAY', acceptTerms: false },
  });

  const onSubmit = async (v: z.infer<typeof registerSchema>) => {
    setError('');
    try {
      const res = await api.post<{ uhid: string; verificationTarget: string; devOtpPreview?: string }>(
        '/auth/patient/register',
        v
      );
      setTarget(res.verificationTarget);
      setDevOtp(res.devOtpPreview);
      setStep('otp');
      toast({ tone: 'success', title: `Registered (${res.uhid})`, description: 'Verify OTP to activate account.' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Registration failed');
    }
  };

  const handleVerify = async () => {
    setError('');
    try {
      await api.post('/auth/otp/verify', { target, purpose: 'REGISTER_VERIFY', otp });
      toast({ tone: 'success', title: 'Account Verified', description: 'You may now sign in.' });
      navigate('/patient/login');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'OTP failed');
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <Card>
        <CardHeader>
          <Badge tone="cyan" className="w-fit"><UserPlus className="h-3.5 w-3.5 mr-1" /> New Patient</Badge>
          <CardTitle className="text-xl pt-1">Create Your Patient Portal Account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && <Alert tone="rose">{error}</Alert>}
          {step === 'form' ? (
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
              <div><Label>Full Name</Label><Input {...form.register('fullName')} /></div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div><Label>Mobile Number</Label><Input {...form.register('phone')} /></div>
                <div><Label>Email</Label><Input {...form.register('email')} /></div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label>Gender</Label>
                  <Select {...form.register('gender')}>
                    <option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option><option value="PREFER_NOT_TO_SAY">Unspecified</option>
                  </Select>
                </div>
                <div><Label>Date of Birth</Label><Input type="date" {...form.register('dateOfBirth')} /></div>
              </div>
              <div><Label>Password (8+ chars)</Label><Input type="password" {...form.register('password')} /></div>
              <label className="flex items-start gap-2 text-xs text-[var(--text-secondary)]">
                <input type="checkbox" {...form.register('acceptTerms')} className="mt-0.5" />
                <span>I accept the <Link to="/terms" className="text-[var(--accent)] underline">Terms</Link> &amp; <Link to="/privacy-policy" className="text-[var(--accent)] underline">Privacy Policy</Link>.</span>
              </label>
              <Button type="submit" className="w-full" isLoading={form.formState.isSubmitting}>Register &amp; Send OTP</Button>
            </form>
          ) : (
            <div className="space-y-3">
              {devOtp && <Alert tone="amber">Dev OTP Preview: <strong>{devOtp}</strong></Alert>}
              <div><Label>Enter 6-Digit OTP sent to {target}</Label><Input value={otp} onChange={(e) => setOtp(e.target.value)} maxLength={6} /></div>
              <Button className="w-full" onClick={handleVerify}>Verify &amp; Activate</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [target, setTarget] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtp, setDevOtp] = useState<string | undefined>();
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const sendOtp = async () => {
    const res = await api.post<{ devOtpPreview?: string }>('/auth/password/forgot', { target });
    setDevOtp(res.devOtpPreview);
    setOtpSent(true);
    toast({ tone: 'info', title: 'Reset OTP Sent' });
  };

  const reset = async () => {
    await api.post('/auth/password/reset', { target, otp, newPassword });
    toast({ tone: 'success', title: 'Password Updated' });
    navigate('/patient/login');
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-[var(--accent)]" /> Reset Password</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {!otpSent ? (
            <>
              <Label>Registered Email or Mobile</Label>
              <Input value={target} onChange={(e) => setTarget(e.target.value)} />
              <Button className="w-full" onClick={sendOtp}>Send Reset Code</Button>
            </>
          ) : (
            <>
              {devOtp && <Alert tone="amber">Dev OTP Preview: <strong>{devOtp}</strong></Alert>}
              <Label>6-Digit OTP</Label><Input value={otp} onChange={(e) => setOtp(e.target.value)} />
              <Label>New Password</Label><Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              <Button className="w-full" onClick={reset}>Update Password</Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
