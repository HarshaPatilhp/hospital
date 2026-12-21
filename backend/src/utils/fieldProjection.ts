import { PERMISSIONS, ROLE_CODES, type AuthUser, type PermissionCode } from '../types/rbac.js';
import { decryptSensitive } from './crypto.js';

export function userHasPerm(user: AuthUser, perm: PermissionCode): boolean {
  if (user.roles.includes(ROLE_CODES.SUPER_ADMIN)) return true;
  return user.permissions.includes(perm);
}

/**
 * Field-level security projection for patient entities.
 * Guarantees unauthorized PII or clinical fields NEVER appear in API JSON responses.
 */
export function projectPatientForActor(
  patient: {
    id: string;
    uhid: string;
    fullName: string;
    dateOfBirth: Date | null;
    gender: string;
    bloodGroup: string | null;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    govtIdEncrypted?: string | null;
    allergies?: string[];
    chronicConditions?: string[];
    isUnknownEmergency?: boolean;
    contacts?: unknown[];
    dependents?: unknown[];
    consents?: unknown[];
    diagnoses?: unknown[];
    consultationNotes?: unknown[];
    prescriptions?: unknown[];
    labOrders?: unknown[];
    vitalSigns?: unknown[];
    admissions?: unknown[];
    clinicalDocuments?: unknown[];
  },
  actor: AuthUser
): Record<string, unknown> {
  const isOwn = actor.patientId === patient.id;
  const projected: Record<string, unknown> = {
    id: patient.id,
    uhid: patient.uhid,
    fullName: patient.fullName,
    dateOfBirth: patient.dateOfBirth,
    gender: patient.gender,
    bloodGroup: patient.bloodGroup,
    isUnknownEmergency: Boolean(patient.isUnknownEmergency),
  };

  if (isOwn || userHasPerm(actor, PERMISSIONS.PATIENT_PHONE_VIEW)) {
    projected.phone = patient.phone ?? null;
  }
  if (isOwn || userHasPerm(actor, PERMISSIONS.PATIENT_EMAIL_VIEW)) {
    projected.email = patient.email ?? null;
  }
  if (isOwn || userHasPerm(actor, PERMISSIONS.PATIENT_ADDRESS_VIEW)) {
    projected.address = patient.address ?? null;
    projected.city = patient.city ?? null;
    projected.state = patient.state ?? null;
    projected.postalCode = patient.postalCode ?? null;
  }
  if (userHasPerm(actor, PERMISSIONS.PATIENT_GOVT_ID_VIEW)) {
    let decodedId: string | null = null;
    if (patient.govtIdEncrypted) {
      try {
        decodedId = decryptSensitive(patient.govtIdEncrypted);
      } catch {
        decodedId = null;
      }
    }
    projected.govtId = decodedId;
  }
  if (isOwn || userHasPerm(actor, PERMISSIONS.PATIENT_ALLERGIES_VIEW)) {
    projected.allergies = patient.allergies ?? [];
    projected.chronicConditions = patient.chronicConditions ?? [];
  }
  if (patient.contacts && (isOwn || userHasPerm(actor, PERMISSIONS.PATIENT_VIEW))) {
    projected.contacts = patient.contacts;
  }
  if (patient.dependents && isOwn) {
    projected.dependents = patient.dependents;
  }
  if (patient.consents && isOwn) {
    projected.consents = patient.consents;
  }
  if (
    patient.diagnoses &&
    (isOwn ||
      userHasPerm(actor, PERMISSIONS.PATIENT_DIAGNOSIS_VIEW) ||
      userHasPerm(actor, PERMISSIONS.MEDICAL_RECORD_VIEW))
  ) {
    projected.diagnoses = patient.diagnoses;
  }
  if (
    patient.consultationNotes &&
    (isOwn || userHasPerm(actor, PERMISSIONS.MEDICAL_RECORD_VIEW))
  ) {
    projected.consultationNotes = patient.consultationNotes;
  }
  if (
    patient.prescriptions &&
    (isOwn || userHasPerm(actor, PERMISSIONS.PRESCRIPTION_VIEW))
  ) {
    projected.prescriptions = patient.prescriptions;
  }
  if (
    patient.labOrders &&
    (isOwn || userHasPerm(actor, PERMISSIONS.LAB_REPORT_VIEW))
  ) {
    projected.labOrders = patient.labOrders;
  }
  if (
    patient.vitalSigns &&
    (isOwn ||
      userHasPerm(actor, PERMISSIONS.NURSING_VIEW) ||
      userHasPerm(actor, PERMISSIONS.MEDICAL_RECORD_VIEW))
  ) {
    projected.vitalSigns = patient.vitalSigns;
  }
  if (
    patient.admissions &&
    (isOwn ||
      userHasPerm(actor, PERMISSIONS.WARD_VIEW) ||
      userHasPerm(actor, PERMISSIONS.MEDICAL_RECORD_VIEW))
  ) {
    projected.admissions = patient.admissions;
  }
  if (
    patient.clinicalDocuments &&
    (isOwn || userHasPerm(actor, PERMISSIONS.MEDICAL_RECORD_VIEW))
  ) {
    projected.clinicalDocuments = patient.clinicalDocuments;
  }

  return projected;
}
