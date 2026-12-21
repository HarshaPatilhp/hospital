export const ROLE_CODES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  HOSPITAL_ADMIN: 'HOSPITAL_ADMIN',
  HOSPITAL_MANAGER: 'HOSPITAL_MANAGER',
  DOCTOR: 'DOCTOR',
  NURSE: 'NURSE',
  RECEPTIONIST: 'RECEPTIONIST',
  LAB_TECHNICIAN: 'LAB_TECHNICIAN',
  LAB_APPROVER: 'LAB_APPROVER',
  PHARMACIST: 'PHARMACIST',
  BILLING_EXECUTIVE: 'BILLING_EXECUTIVE',
  PATIENT: 'PATIENT',
} as const;

export type RoleCode = (typeof ROLE_CODES)[keyof typeof ROLE_CODES];

export const PERMISSIONS = {
  PATIENT_VIEW: 'patient.view',
  PATIENT_CREATE: 'patient.create',
  PATIENT_EDIT: 'patient.edit',
  PATIENT_DELETE: 'patient.delete',
  PATIENT_OWN: 'patient.own',
  PATIENT_PHONE_VIEW: 'patient.phone.view',
  PATIENT_PHONE_EDIT: 'patient.phone.edit',
  PATIENT_EMAIL_VIEW: 'patient.email.view',
  PATIENT_EMAIL_EDIT: 'patient.email.edit',
  PATIENT_ADDRESS_VIEW: 'patient.address.view',
  PATIENT_ADDRESS_EDIT: 'patient.address.edit',
  PATIENT_ALLERGIES_VIEW: 'patient.allergies.view',
  PATIENT_ALLERGIES_EDIT: 'patient.allergies.edit',
  PATIENT_DIAGNOSIS_VIEW: 'patient.diagnosis.view',
  PATIENT_DIAGNOSIS_EDIT: 'patient.diagnosis.edit',
  PATIENT_GOVT_ID_VIEW: 'patient.govt_id.view',
  PATIENT_GOVT_ID_EDIT: 'patient.govt_id.edit',

  APPOINTMENT_VIEW: 'appointment.view',
  APPOINTMENT_VIEW_ALL: 'appointment.view.all',
  APPOINTMENT_CREATE: 'appointment.create',
  APPOINTMENT_EDIT: 'appointment.edit',
  APPOINTMENT_CANCEL: 'appointment.cancel',
  APPOINTMENT_CHECKIN: 'appointment.checkin',

  MEDICAL_RECORD_VIEW: 'medical_record.view',
  MEDICAL_RECORD_CREATE: 'medical_record.create',
  MEDICAL_RECORD_EDIT: 'medical_record.edit',
  PRESCRIPTION_VIEW: 'prescription.view',
  PRESCRIPTION_CREATE: 'prescription.create',
  PRESCRIPTION_EDIT: 'prescription.edit',

  LAB_REPORT_VIEW: 'lab_report.view',
  LAB_REPORT_CREATE: 'lab_report.create',
  LAB_REPORT_ENTER_RESULT: 'lab_report.enter_result',
  LAB_REPORT_VERIFY: 'lab_report.verify',

  NURSING_VIEW: 'nursing.view',
  NURSING_VITALS_CREATE: 'nursing.vitals.create',
  NURSING_NOTES_CREATE: 'nursing.notes.create',
  NURSING_MAR_CREATE: 'nursing.mar.create',
  WARD_VIEW: 'ward.view',
  WARD_MANAGE: 'ward.manage',
  ADMISSION_CREATE: 'admission.create',
  ADMISSION_DISCHARGE: 'admission.discharge',

  EMERGENCY_VIEW: 'emergency.view',
  EMERGENCY_CREATE: 'emergency.create',
  EMERGENCY_TRIAGE_EDIT: 'emergency.triage.edit',

  PHARMACY_VIEW: 'pharmacy.view',
  PHARMACY_MANAGE: 'pharmacy.manage',
  PHARMACY_DISPENSE: 'pharmacy.dispense',

  BILLING_VIEW: 'billing.view',
  BILLING_VIEW_ALL: 'billing.view.all',
  BILLING_CREATE: 'billing.create',
  BILLING_EDIT: 'billing.edit',
  BILLING_PAYMENT_RECORD: 'billing.payment.record',
  BILLING_DISCOUNT_APPLY: 'billing.discount.apply',
  BILLING_REFUND: 'billing.refund',

  STAFF_VIEW: 'staff.view',
  STAFF_CREATE: 'staff.create',
  STAFF_EDIT: 'staff.edit',
  STAFF_MANAGE_PERMISSIONS: 'staff.manage_permissions',
  DOCTOR_MANAGE: 'doctor.manage',
  DEPARTMENT_MANAGE: 'department.manage',
  HOSPITAL_CONFIG_EDIT: 'hospital.config.edit',
  ANALYTICS_VIEW: 'analytics.view',
  AUDIT_VIEW: 'audit.view',
  CLINICAL_DOCUMENT_UPLOAD: 'clinical_document.upload',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export interface AuthUser {
  id: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  status: string;
  roles: RoleCode[];
  permissions: PermissionCode[];
  patientId: string | null;
  doctorId: string | null;
  staffId: string | null;
  uhid?: string | null;
  employeeCode?: string | null;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: { page?: number; limit?: number; total?: number };
}

export interface ApiErrorResponse {
  success: false;
  error: { code: string; message: string; details?: unknown };
}

export interface HospitalSettingsDto {
  id: string;
  hospitalName: string;
  tagline: string;
  registrationNumber: string | null;
  addressLine: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  primaryPhone: string;
  emergencyPhone: string;
  ambulancePhone: string | null;
  email: string;
  opdHours: string;
  emergencyHours: string;
  visitingHours: string;
  defaultSlotMinutes: number;
  cancellationWindowHours: number;
  taxPercentage: string | number;
  currencyCode: string;
  isDemoConfigured: boolean;
  demoNoticeText: string;
}

export interface HospitalBranchDto {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  addressLine: string;
  phone: string;
  emergencyPhone: string;
  opdHours: string;
  isMainCampus: boolean;
  isSampleData: boolean;
  isActive: boolean;
  _count?: { doctors: number };
}

export interface DepartmentDto {
  id: string;
  code: string;
  name: string;
  slug: string;
  summary: string;
  description: string;
  floorOrWing: string | null;
  iconName: string;
  isCentreOfExcellence: boolean;
  technologyHighlight: string | null;
  isSampleData: boolean;
  _count?: { doctors: number; services: number };
}

export interface DoctorPublicDto {
  id: string;
  specialization: string;
  qualifications: string;
  experienceYears: number;
  consultationFee: string | number;
  supportsVideoConsult: boolean;
  isSampleData: boolean;
  user: { fullName: string };
  department: { id: string; name: string; slug?: string; isCentreOfExcellence?: boolean };
  branch?: { id: string; code: string; name: string; city: string } | null;
}

export interface HealthPackageDto {
  id: string;
  code: string;
  name: string;
  category: string;
  targetGroup: string;
  summary: string;
  includedTests: string[];
  fastingRequired: boolean;
  price: string | number;
  durationHours: number;
  isFeatured: boolean;
  isSampleData: boolean;
}

export interface CareRequestsDto {
  packageBookings: {
    id: string;
    bookingCode: string;
    branchName: string | null;
    patientName: string;
    phone: string;
    preferredDate: string;
    status: string;
    notes: string | null;
    package: { id: string; code: string; name: string; category?: string; price: string | number };
  }[];
  homeCareRequests: {
    id: string;
    requestCode: string;
    serviceType: string;
    patientName: string;
    phone: string;
    address: string;
    city: string;
    preferredDate: string;
    status: string;
    notes: string | null;
  }[];
  secondOpinions: {
    id: string;
    requestCode: string;
    patientName: string;
    phone: string;
    specialty: string;
    consultationMode: string;
    caseSummary: string;
    status: string;
    assignedNotes: string | null;
  }[];
}

export interface AdminCareRequestsDto extends CareRequestsDto {
  ambulanceDispatches: {
    id: string;
    dispatchCode: string;
    callerName: string;
    phone: string;
    pickupAddress: string;
    landmark: string | null;
    branchName: string | null;
    ambulanceType: string;
    emergencySummary: string;
    status: string;
    createdAt: string;
  }[];
  internationalEnquiries: {
    id: string;
    enquiryCode: string;
    patientName: string;
    country: string;
    phone: string;
    email: string;
    preferredSpecialty: string;
    requiresVisaLetter: boolean;
    requiresPickup: boolean;
    preferredLanguage: string;
    medicalSummary: string;
    status: string;
    createdAt: string;
  }[];
}
