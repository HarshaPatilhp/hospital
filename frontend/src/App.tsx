import { Navigate, Route, Routes } from 'react-router-dom';
import { DashboardLayout } from './layouts/DashboardLayout';
import { PublicLayout } from './layouts/PublicLayout';
import { ForgotPasswordPage, PatientLoginPage, PatientRegisterPage, StaffLoginPage } from './pages/auth/AuthPages';
import { HospitalAdminDashboard, ManagerDashboard, SuperAdminDashboard } from './pages/dashboard/AdminAndGovernanceDashboards';
import { BillingDashboard } from './pages/dashboard/BillingDashboard';
import { DoctorDashboard } from './pages/dashboard/DoctorDashboard';
import { EmergencyDashboard } from './pages/dashboard/EmergencyDashboard';
import { LabDashboard } from './pages/dashboard/LabDashboard';
import { NurseDashboard } from './pages/dashboard/NurseDashboard';
import { OperationsDashboard } from './pages/dashboard/OperationsDashboard';
import { PatientDashboard } from './pages/dashboard/PatientDashboard';
import { PharmacyDashboard } from './pages/dashboard/PharmacyDashboard';
import { ReceptionDashboard } from './pages/dashboard/ReceptionDashboard';
import { HomePage } from './pages/public/HomePage';
import {
  EmergencyAmbulancePage,
  HealthPackagesPage,
  HomeCarePage,
  InternationalPatientsPage,
  LocationsPage,
  SecondOpinionPage,
} from './pages/public/ManipalFeaturePages';
import {
  AboutPage,
  ArticlesPage,
  BookAppointmentPage,
  CareersPage,
  ContactPage,
  DepartmentsPage,
  DoctorProfilePage,
  DoctorsPage,
  FacilitiesPage,
  FaqPage,
  FeedbackPage,
  PatientInfoPage,
  PrivacyPolicyPage,
  ServicesPage,
  TermsPage,
} from './pages/public/PublicSubpages';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { PERMISSIONS } from './types';

export function App() {
  return (
    <Routes>
      {/* Public Hospital Website + Separate Patient & Staff Logins */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/departments" element={<DepartmentsPage />} />
        <Route path="/doctors" element={<DoctorsPage />} />
        <Route path="/doctors/:id" element={<DoctorProfilePage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/facilities" element={<FacilitiesPage />} />
        <Route path="/health-packages" element={<HealthPackagesPage />} />
        <Route path="/home-care" element={<HomeCarePage />} />
        <Route path="/second-opinion" element={<SecondOpinionPage />} />
        <Route path="/international-patients" element={<InternationalPatientsPage />} />
        <Route path="/emergency-ambulance" element={<EmergencyAmbulancePage />} />
        <Route path="/locations" element={<LocationsPage />} />
        <Route path="/book-appointment" element={<BookAppointmentPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/patient-info" element={<PatientInfoPage />} />
        <Route path="/articles" element={<ArticlesPage />} />
        <Route path="/careers" element={<CareersPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/feedback" element={<FeedbackPage />} />
        <Route path="/faq" element={<FaqPage />} />

        {/* Dedicated Separated Login Routes */}
        <Route path="/patient/login" element={<PatientLoginPage />} />
        <Route path="/patient/register" element={<PatientRegisterPage />} />
        <Route path="/patient/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/staff/login" element={<StaffLoginPage />} />
        <Route path="/staff/forgot-password" element={<ForgotPasswordPage />} />

        {/* Legacy convenience redirects */}
        <Route path="/login" element={<Navigate to="/patient/login" replace />} />
        <Route path="/register" element={<Navigate to="/patient/register" replace />} />
      </Route>

      {/* Role-Based Protected Dashboards */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route
          path="patient"
          element={
            <ProtectedRoute requiredPermission={PERMISSIONS.PATIENT_OWN} loginPath="/patient/login">
              <PatientDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="doctor"
          element={
            <ProtectedRoute requiredPermission={PERMISSIONS.MEDICAL_RECORD_CREATE}>
              <DoctorDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="nurse"
          element={
            <ProtectedRoute requiredPermission={PERMISSIONS.NURSING_VITALS_CREATE}>
              <NurseDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="reception"
          element={
            <ProtectedRoute requiredPermission={PERMISSIONS.APPOINTMENT_CHECKIN}>
              <ReceptionDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="emergency"
          element={
            <ProtectedRoute requiredPermission={PERMISSIONS.EMERGENCY_VIEW}>
              <EmergencyDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="operations"
          element={
            <ProtectedRoute requiredPermission={PERMISSIONS.WARD_VIEW}>
              <OperationsDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="lab"
          element={
            <ProtectedRoute requiredPermission={PERMISSIONS.LAB_REPORT_VIEW}>
              <LabDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="pharmacy"
          element={
            <ProtectedRoute requiredPermission={PERMISSIONS.PHARMACY_VIEW}>
              <PharmacyDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="billing"
          element={
            <ProtectedRoute requiredPermission={PERMISSIONS.BILLING_VIEW_ALL}>
              <BillingDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="manager"
          element={
            <ProtectedRoute requiredPermission={PERMISSIONS.ANALYTICS_VIEW}>
              <ManagerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin"
          element={
            <ProtectedRoute requiredPermission={PERMISSIONS.HOSPITAL_CONFIG_EDIT}>
              <HospitalAdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="super-admin"
          element={
            <ProtectedRoute requiredPermission={PERMISSIONS.STAFF_MANAGE_PERMISSIONS}>
              <SuperAdminDashboard />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
