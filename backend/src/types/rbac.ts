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

/**
 * Granular action-level & field-level permission registry.
 * Enforced independently by backend middleware + field projection AND mirrored by frontend PermissionGate.
 */
export const PERMISSIONS = {
  // Patient registry & field-level PII/clinical access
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

  // Appointments
  APPOINTMENT_VIEW: 'appointment.view',
  APPOINTMENT_VIEW_ALL: 'appointment.view.all',
  APPOINTMENT_CREATE: 'appointment.create',
  APPOINTMENT_EDIT: 'appointment.edit',
  APPOINTMENT_CANCEL: 'appointment.cancel',
  APPOINTMENT_CHECKIN: 'appointment.checkin',

  // Medical Records & Prescriptions
  MEDICAL_RECORD_VIEW: 'medical_record.view',
  MEDICAL_RECORD_CREATE: 'medical_record.create',
  MEDICAL_RECORD_EDIT: 'medical_record.edit',
  PRESCRIPTION_VIEW: 'prescription.view',
  PRESCRIPTION_CREATE: 'prescription.create',
  PRESCRIPTION_EDIT: 'prescription.edit',

  // Laboratory
  LAB_REPORT_VIEW: 'lab_report.view',
  LAB_REPORT_CREATE: 'lab_report.create',
  LAB_REPORT_ENTER_RESULT: 'lab_report.enter_result',
  LAB_REPORT_VERIFY: 'lab_report.verify',

  // Nursing & Wards / IPD
  NURSING_VIEW: 'nursing.view',
  NURSING_VITALS_CREATE: 'nursing.vitals.create',
  NURSING_NOTES_CREATE: 'nursing.notes.create',
  NURSING_MAR_CREATE: 'nursing.mar.create',
  WARD_VIEW: 'ward.view',
  WARD_MANAGE: 'ward.manage',
  ADMISSION_CREATE: 'admission.create',
  ADMISSION_DISCHARGE: 'admission.discharge',

  // Emergency
  EMERGENCY_VIEW: 'emergency.view',
  EMERGENCY_CREATE: 'emergency.create',
  EMERGENCY_TRIAGE_EDIT: 'emergency.triage.edit',

  // Pharmacy
  PHARMACY_VIEW: 'pharmacy.view',
  PHARMACY_MANAGE: 'pharmacy.manage',
  PHARMACY_DISPENSE: 'pharmacy.dispense',

  // Billing
  BILLING_VIEW: 'billing.view',
  BILLING_VIEW_ALL: 'billing.view.all',
  BILLING_CREATE: 'billing.create',
  BILLING_EDIT: 'billing.edit',
  BILLING_PAYMENT_RECORD: 'billing.payment.record',
  BILLING_DISCOUNT_APPLY: 'billing.discount.apply',
  BILLING_REFUND: 'billing.refund',

  // Staff, Admin, Governance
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
  employeeCode?: string | null;
  uhid?: string | null;
}
