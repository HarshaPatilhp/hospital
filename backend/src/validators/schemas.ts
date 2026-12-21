import { z } from 'zod';

export const registerPatientSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().optional().or(z.literal('')),
    phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/).optional().or(z.literal('')),
    password: z.string().min(8).max(100),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).default('PREFER_NOT_TO_SAY'),
    dateOfBirth: z.string().optional(),
    acceptTerms: z.boolean().refine((v) => v === true, 'Must accept portal terms'),
  })
  .refine((d) => Boolean(d.email) || Boolean(d.phone), {
    message: 'Either email or mobile number is required',
    path: ['phone'],
  });

export const patientLoginSchema = z.object({
  identifier: z.string().trim().min(3, 'Patient UHID, mobile number, or email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const staffLoginSchema = z.object({
  identifier: z.string().trim().min(3, 'Staff ID, doctor registration, or email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const requestOtpSchema = z.object({
  target: z.string().trim().min(3),
  purpose: z.enum(['REGISTER_VERIFY', 'LOGIN_OTP', 'PASSWORD_RESET']),
});

export const verifyOtpSchema = z.object({
  target: z.string().trim().min(3),
  purpose: z.enum(['REGISTER_VERIFY', 'LOGIN_OTP', 'PASSWORD_RESET']),
  otp: z.string().trim().length(6),
});

export const patientOtpLoginSchema = z.object({
  target: z.string().trim().min(3),
  otp: z.string().trim().length(6),
});

export const resetPasswordSchema = z.object({
  target: z.string().trim().min(3),
  otp: z.string().trim().length(6),
  newPassword: z.string().min(8).max(100),
});

export const updatePatientRecordSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/).optional().nullable(),
  email: z.string().trim().email().optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  postalCode: z.string().trim().max(20).optional().nullable(),
  bloodGroup: z.string().trim().max(10).optional().nullable(),
  allergies: z.array(z.string().trim().min(1)).optional(),
  chronicConditions: z.array(z.string().trim().min(1)).optional(),
});

export const updatePatientProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/).optional().nullable(),
  dateOfBirth: z.string().optional().nullable(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).optional(),
  bloodGroup: z.string().trim().max(10).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  postalCode: z.string().trim().max(20).optional().nullable(),
  allergies: z.array(z.string().trim().min(1)).optional(),
  chronicConditions: z.array(z.string().trim().min(1)).optional(),
  emergencyContact: z
    .object({
      name: z.string().trim().min(2),
      relationship: z.string().trim().min(2),
      phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/),
    })
    .optional(),
});

export const createDependentSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  relationship: z.string().trim().min(2).max(50),
  dateOfBirth: z.string().optional().nullable(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).default('PREFER_NOT_TO_SAY'),
  bloodGroup: z.string().trim().max(10).optional().nullable(),
  allergies: z.array(z.string()).default([]),
});

export const updateConsentSchema = z.object({
  consentType: z.enum([
    'PORTAL_TERMS',
    'CLINICAL_CARE',
    'SMS_REMINDERS',
    'EMAIL_UPDATES',
    'WHATSAPP_UPDATES',
    'FUTURE_AI_ASSIST',
  ]),
  granted: z.boolean(),
});

export const correctionRequestSchema = z.object({
  recordType: z.string().trim().min(2).max(80),
  recordId: z.string().trim().optional(),
  requestedFix: z.string().trim().min(5).max(1000),
  reason: z.string().trim().min(5).max(1000),
});

export const bookAppointmentSchema = z.object({
  patientId: z.string().optional(),
  dependentId: z.string().optional().nullable(),
  doctorId: z.string().min(1),
  branchId: z.string().optional().nullable(),
  slotId: z.string().min(1),
  appointmentType: z
    .enum(['OPD', 'FOLLOW_UP', 'TELECONSULT', 'WALK_IN', 'HEALTH_CHECKUP'])
    .default('OPD'),
  chiefComplaint: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const rescheduleAppointmentSchema = z.object({
  newSlotId: z.string().min(1),
  reason: z.string().trim().max(500).optional(),
});

export const cancelAppointmentSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

export const walkInRegistrationSchema = z.object({
  patientId: z.string().optional(),
  patientInput: z
    .object({
      fullName: z.string().trim().min(2),
      phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/),
      gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).default('PREFER_NOT_TO_SAY'),
      dateOfBirth: z.string().optional(),
      address: z.string().optional(),
    })
    .optional(),
  doctorId: z.string().min(1),
  chiefComplaint: z.string().trim().max(500).optional(),
  consultationFeePaid: z.boolean().default(false),
  paymentMethod: z.enum(['CASH', 'CARD', 'UPI', 'BANK_TRANSFER']).default('CASH'),
});

export const consultationNoteSchema = z.object({
  chiefComplaint: z.string().trim().min(2).max(1000),
  clinicalObservations: z.string().trim().min(2).max(4000),
  historySummary: z.string().trim().max(3000).optional(),
  examinationFindings: z.string().trim().max(3000).optional(),
  treatmentPlan: z.string().trim().max(4000).optional(),
  followUpDate: z.string().optional().nullable(),
  followUpInstructions: z.string().trim().max(1000).optional(),
});

export const diagnosisSchema = z.object({
  icdCode: z.string().trim().max(30).optional(),
  title: z.string().trim().min(2).max(300),
  certainty: z.enum(['PROVISIONAL', 'CONFIRMED', 'RULED_OUT']).default('PROVISIONAL'),
  notes: z.string().trim().max(1000).optional(),
  isPrimary: z.boolean().default(true),
});

export const createPrescriptionSchema = z.object({
  generalNotes: z.string().trim().max(1000).optional(),
  items: z
    .array(
      z.object({
        medicineId: z.string().optional().nullable(),
        medicineName: z.string().trim().min(2).max(200),
        dosage: z.string().trim().min(1).max(100),
        frequency: z.string().trim().min(1).max(100),
        durationDays: z.number().int().min(1).max(365),
        route: z.string().trim().default('ORAL'),
        quantityPrescribed: z.number().int().min(1).max(1000),
        instructions: z.string().trim().max(500).optional(),
      })
    )
    .min(1),
});

export const doctorScheduleSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  slotDurationMins: z.number().int().min(5).max(120).default(15),
  maxPatientsPerSlot: z.number().int().min(1).max(10).default(1),
  generateDaysAhead: z.number().int().min(1).max(30).default(7),
});

export const createAdmissionSchema = z.object({
  patientId: z.string().min(1),
  attendingDoctorId: z.string().min(1),
  departmentId: z.string().min(1),
  bedId: z.string().min(1),
  admissionReason: z.string().trim().min(3).max(1000),
});

export const transferBedSchema = z.object({
  targetBedId: z.string().min(1),
  transferNote: z.string().trim().min(2).max(500),
});

export const dischargeSchema = z.object({
  clinicalSummary: z.string().trim().min(5).max(4000),
  proceduresPerformed: z.string().trim().max(2000).optional(),
  conditionAtDischarge: z.string().trim().min(2).max(500),
  medicationsAdvice: z.string().trim().min(2).max(2000),
  followUpInstructions: z.string().trim().min(2).max(2000),
});

export const vitalSignSchema = z.object({
  patientId: z.string().min(1),
  admissionId: z.string().optional().nullable(),
  temperatureC: z.number().min(30).max(45).optional().nullable(),
  pulseBpm: z.number().int().min(20).max(260).optional().nullable(),
  systolicBp: z.number().int().min(40).max(300).optional().nullable(),
  diastolicBp: z.number().int().min(20).max(200).optional().nullable(),
  respiratoryRate: z.number().int().min(4).max(80).optional().nullable(),
  spo2Percent: z.number().int().min(40).max(100).optional().nullable(),
  bloodGlucoseMgDl: z.number().int().min(15).max(1200).optional().nullable(),
  painScore: z.number().int().min(0).max(10).optional().nullable(),
  notes: z.string().trim().max(1000).optional(),
});

export const nursingNoteSchema = z.object({
  patientId: z.string().min(1),
  admissionId: z.string().optional().nullable(),
  noteType: z.enum(['OBSERVATION', 'CARE_PLAN', 'DOCTOR_INSTRUCTION']).default('OBSERVATION'),
  content: z.string().trim().min(3).max(3000),
  carePlan: z.string().trim().max(2000).optional(),
});

export const marRecordSchema = z.object({
  admissionId: z.string().min(1),
  prescriptionItemId: z.string().optional().nullable(),
  medicationName: z.string().trim().min(2).max(200),
  doseGiven: z.string().trim().min(1).max(100),
  route: z.string().trim().min(1).max(50),
  status: z.enum(['ADMINISTERED', 'HELD', 'REFUSED']).default('ADMINISTERED'),
  notes: z.string().trim().max(500).optional(),
});

export const escalationSchema = z.object({
  admissionId: z.string().optional().nullable(),
  patientId: z.string().optional().nullable(),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  category: z.string().trim().min(2).max(100),
  description: z.string().trim().min(5).max(2000),
  actionTaken: z.string().trim().max(1000).optional(),
});

export const emergencyIntakeSchema = z.object({
  patientId: z.string().optional().nullable(),
  isUnknownPatient: z.boolean().default(false),
  patientName: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(20).optional(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).default('PREFER_NOT_TO_SAY'),
  broughtBy: z.string().trim().max(200).optional(),
  chiefComplaint: z.string().trim().min(3).max(1000),
  triageLevel: z.enum(['RESUSCITATION', 'EMERGENT', 'URGENT', 'LESS_URGENT', 'NON_URGENT']),
  triagedByName: z.string().trim().min(2).max(120),
  assignedDoctorId: z.string().optional().nullable(),
  clinicalNotes: z.string().trim().max(2000).optional(),
});

export const createLabOrderSchema = z.object({
  patientId: z.string().min(1),
  visitId: z.string().optional().nullable(),
  admissionId: z.string().optional().nullable(),
  priority: z.enum(['ROUTINE', 'URGENT', 'STAT']).default('ROUTINE'),
  clinicalNotes: z.string().trim().max(1000).optional(),
  testIds: z.array(z.string().min(1)).min(1),
});

export const enterLabResultSchema = z.object({
  results: z
    .array(
      z.object({
        orderItemId: z.string().min(1),
        valueText: z.string().trim().min(1).max(1000),
        numericValue: z.number().optional().nullable(),
        unit: z.string().trim().max(50).optional().nullable(),
        isAbnormal: z.boolean().default(false),
        isCritical: z.boolean().default(false),
        remarks: z.string().trim().max(1000).optional(),
      })
    )
    .min(1),
});

export const verifyLabOrderSchema = z.object({
  decision: z.enum(['VERIFIED', 'REJECTED_FOR_RETEST']),
  remarks: z.string().trim().max(1000).optional(),
});

export const pharmacyDispenseSchema = z.object({
  prescriptionId: z.string().min(1),
  items: z
    .array(
      z.object({
        prescriptionItemId: z.string().min(1),
        medicineId: z.string().min(1),
        quantity: z.number().int().min(1).max(1000),
      })
    )
    .min(1),
  createInvoice: z.boolean().default(true),
});

export const medicineBatchIntakeSchema = z.object({
  medicineId: z.string().min(1),
  supplierId: z.string().optional().nullable(),
  batchNumber: z.string().trim().min(2).max(60),
  expiryDate: z.string().min(4),
  quantityReceived: z.number().int().min(1).max(1000000),
  purchasePrice: z.number().positive(),
  sellingPrice: z.number().positive(),
});

export const createInvoiceSchema = z.object({
  patientId: z.string().min(1),
  visitId: z.string().optional().nullable(),
  admissionId: z.string().optional().nullable(),
  notes: z.string().trim().max(1000).optional(),
  issueImmediately: z.boolean().default(false),
  items: z
    .array(
      z.object({
        category: z.enum([
          'CONSULTATION',
          'DIAGNOSTIC',
          'PROCEDURE',
          'PHARMACY',
          'ROOM_BED',
          'SERVICE',
          'OTHER',
        ]),
        description: z.string().trim().min(2).max(300),
        quantity: z.number().int().min(1).max(1000),
        unitPrice: z.number().min(0),
        referenceId: z.string().optional(),
      })
    )
    .min(1),
});

export const applyDiscountSchema = z.object({
  discountAmount: z.number().min(0),
  reason: z.string().trim().min(3).max(500),
});

export const recordPaymentSchema = z.object({
  amount: z.number().positive(),
  method: z.enum(['CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'GATEWAY']),
  isAdvance: z.boolean().default(false),
  referenceNumber: z.string().trim().max(120).optional(),
});

export const issueRefundSchema = z.object({
  paymentId: z.string().optional().nullable(),
  amount: z.number().positive(),
  reason: z.string().trim().min(3).max(500),
});

export const publicContactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/),
  subject: z.string().trim().min(3).max(150),
  message: z.string().trim().min(5).max(2000),
});

export const publicFeedbackSchema = z.object({
  departmentId: z.string().optional().nullable(),
  patientName: z.string().trim().max(120).optional(),
  rating: z.number().int().min(1).max(5),
  comments: z.string().trim().min(5).max(2000),
  isPublic: z.boolean().default(false),
});

export const updateHospitalSettingsSchema = z.object({
  hospitalName: z.string().trim().min(2).max(150).optional(),
  tagline: z.string().trim().min(2).max(250).optional(),
  registrationNumber: z.string().trim().max(100).optional().nullable(),
  addressLine: z.string().trim().min(3).max(300).optional(),
  city: z.string().trim().min(2).max(100).optional(),
  state: z.string().trim().min(2).max(100).optional(),
  postalCode: z.string().trim().min(3).max(20).optional(),
  primaryPhone: z.string().trim().min(5).max(30).optional(),
  emergencyPhone: z.string().trim().min(5).max(30).optional(),
  ambulancePhone: z.string().trim().max(30).optional().nullable(),
  email: z.string().trim().email().optional(),
  opdHours: z.string().trim().min(2).max(200).optional(),
  emergencyHours: z.string().trim().min(2).max(200).optional(),
  visitingHours: z.string().trim().min(2).max(200).optional(),
  defaultSlotMinutes: z.number().int().min(5).max(120).optional(),
  cancellationWindowHours: z.number().int().min(0).max(72).optional(),
  taxPercentage: z.number().min(0).max(50).optional(),
  isDemoConfigured: z.boolean().optional(),
  demoNoticeText: z.string().trim().max(500).optional(),
});

export const createHealthPackageBookingSchema = z.object({
  packageId: z.string().min(1),
  branchName: z.string().trim().max(150).optional().nullable(),
  patientName: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/),
  email: z.string().trim().email().optional().or(z.literal('')),
  preferredDate: z.string().min(4),
  notes: z.string().trim().max(1000).optional(),
});

export const createHomeCareRequestSchema = z.object({
  serviceType: z.enum([
    'DOCTOR_AT_HOME',
    'HOME_NURSING',
    'HOME_LAB_COLLECTION',
    'PHYSIOTHERAPY',
    'EQUIPMENT_RENTAL',
    'PHARMACY_DELIVERY',
  ]),
  patientName: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/),
  address: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(100),
  preferredDate: z.string().min(4),
  notes: z.string().trim().max(1000).optional(),
});

export const createSecondOpinionSchema = z.object({
  patientName: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/),
  email: z.string().trim().email().optional().or(z.literal('')),
  specialty: z.string().trim().min(2).max(150),
  consultationMode: z.enum(['VIDEO', 'IN_PERSON']).default('VIDEO'),
  caseSummary: z.string().trim().min(10).max(3000),
});

export const createAmbulanceDispatchSchema = z.object({
  callerName: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/),
  pickupAddress: z.string().trim().min(5).max(300),
  landmark: z.string().trim().max(150).optional(),
  branchName: z.string().trim().max(150).optional(),
  ambulanceType: z
    .enum(['ALS_CRITICAL_CARE', 'BLS_SUPPORT', 'CARDIAC_TRANSFER', 'NEONATAL_TRANSFER'])
    .default('ALS_CRITICAL_CARE'),
  emergencySummary: z.string().trim().min(5).max(1000),
});

export const createInternationalEnquirySchema = z.object({
  patientName: z.string().trim().min(2).max(120),
  country: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(6).max(25),
  email: z.string().trim().email(),
  preferredSpecialty: z.string().trim().min(2).max(150),
  requiresVisaLetter: z.boolean().default(true),
  requiresPickup: z.boolean().default(true),
  preferredLanguage: z.string().trim().min(2).max(80).default('English'),
  medicalSummary: z.string().trim().min(10).max(3000),
});

export const updateCareServiceStatusSchema = z.object({
  status: z.string().trim().min(2).max(50),
  assignedNotes: z.string().trim().max(1000).optional(),
});
