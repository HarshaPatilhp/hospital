import crypto from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { PERMISSIONS, ROLE_CODES } from '../src/types/rbac.js';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

const ALL_PERMISSIONS = Object.values(PERMISSIONS);

const ROLE_PERMISSION_MAP: Record<string, string[]> = {
  [ROLE_CODES.SUPER_ADMIN]: ALL_PERMISSIONS,

  [ROLE_CODES.HOSPITAL_ADMIN]: [
    PERMISSIONS.PATIENT_VIEW,
    PERMISSIONS.PATIENT_CREATE,
    PERMISSIONS.PATIENT_EDIT,
    PERMISSIONS.PATIENT_PHONE_VIEW,
    PERMISSIONS.PATIENT_PHONE_EDIT,
    PERMISSIONS.PATIENT_EMAIL_VIEW,
    PERMISSIONS.PATIENT_ADDRESS_VIEW,
    PERMISSIONS.APPOINTMENT_VIEW,
    PERMISSIONS.APPOINTMENT_VIEW_ALL,
    PERMISSIONS.APPOINTMENT_EDIT,
    PERMISSIONS.APPOINTMENT_CANCEL,
    PERMISSIONS.WARD_VIEW,
    PERMISSIONS.WARD_MANAGE,
    PERMISSIONS.ADMISSION_CREATE,
    PERMISSIONS.LAB_REPORT_VIEW,
    PERMISSIONS.PHARMACY_VIEW,
    PERMISSIONS.BILLING_VIEW,
    PERMISSIONS.BILLING_VIEW_ALL,
    PERMISSIONS.STAFF_VIEW,
    PERMISSIONS.STAFF_CREATE,
    PERMISSIONS.STAFF_EDIT,
    PERMISSIONS.DOCTOR_MANAGE,
    PERMISSIONS.DEPARTMENT_MANAGE,
    PERMISSIONS.HOSPITAL_CONFIG_EDIT,
    PERMISSIONS.ANALYTICS_VIEW,
    PERMISSIONS.AUDIT_VIEW,
  ],

  [ROLE_CODES.HOSPITAL_MANAGER]: [
    PERMISSIONS.PATIENT_VIEW,
    PERMISSIONS.APPOINTMENT_VIEW,
    PERMISSIONS.APPOINTMENT_VIEW_ALL,
    PERMISSIONS.WARD_VIEW,
    PERMISSIONS.LAB_REPORT_VIEW,
    PERMISSIONS.PHARMACY_VIEW,
    PERMISSIONS.BILLING_VIEW,
    PERMISSIONS.BILLING_VIEW_ALL,
    PERMISSIONS.STAFF_VIEW,
    PERMISSIONS.ANALYTICS_VIEW,
  ],

  [ROLE_CODES.DOCTOR]: [
    PERMISSIONS.PATIENT_VIEW,
    PERMISSIONS.PATIENT_PHONE_VIEW,
    PERMISSIONS.PATIENT_EMAIL_VIEW,
    PERMISSIONS.PATIENT_ALLERGIES_VIEW,
    PERMISSIONS.PATIENT_ALLERGIES_EDIT,
    PERMISSIONS.PATIENT_DIAGNOSIS_VIEW,
    PERMISSIONS.PATIENT_DIAGNOSIS_EDIT,
    PERMISSIONS.APPOINTMENT_VIEW,
    PERMISSIONS.APPOINTMENT_EDIT,
    PERMISSIONS.MEDICAL_RECORD_VIEW,
    PERMISSIONS.MEDICAL_RECORD_CREATE,
    PERMISSIONS.MEDICAL_RECORD_EDIT,
    PERMISSIONS.PRESCRIPTION_VIEW,
    PERMISSIONS.PRESCRIPTION_CREATE,
    PERMISSIONS.PRESCRIPTION_EDIT,
    PERMISSIONS.LAB_REPORT_VIEW,
    PERMISSIONS.LAB_REPORT_CREATE,
    PERMISSIONS.WARD_VIEW,
    PERMISSIONS.ADMISSION_CREATE,
    PERMISSIONS.ADMISSION_DISCHARGE,
    PERMISSIONS.NURSING_VIEW,
    PERMISSIONS.EMERGENCY_VIEW,
    PERMISSIONS.EMERGENCY_TRIAGE_EDIT,
    PERMISSIONS.PHARMACY_VIEW,
    PERMISSIONS.CLINICAL_DOCUMENT_UPLOAD,
  ],

  [ROLE_CODES.NURSE]: [
    PERMISSIONS.PATIENT_VIEW,
    PERMISSIONS.PATIENT_PHONE_VIEW,
    PERMISSIONS.PATIENT_ALLERGIES_VIEW,
    // Nurses have strictly read-only diagnosis visibility (cannot edit)
    PERMISSIONS.PATIENT_DIAGNOSIS_VIEW,
    PERMISSIONS.MEDICAL_RECORD_VIEW,
    PERMISSIONS.PRESCRIPTION_VIEW,
    PERMISSIONS.LAB_REPORT_VIEW,
    PERMISSIONS.WARD_VIEW,
    PERMISSIONS.NURSING_VIEW,
    PERMISSIONS.NURSING_VITALS_CREATE,
    PERMISSIONS.NURSING_NOTES_CREATE,
    PERMISSIONS.NURSING_MAR_CREATE,
    PERMISSIONS.EMERGENCY_VIEW,
    PERMISSIONS.EMERGENCY_CREATE,
    PERMISSIONS.EMERGENCY_TRIAGE_EDIT,
  ],

  [ROLE_CODES.RECEPTIONIST]: [
    // Receptionists see and edit basic demographics ONLY; ZERO clinical diagnosis/allergy/medical_record visibility
    PERMISSIONS.PATIENT_VIEW,
    PERMISSIONS.PATIENT_CREATE,
    PERMISSIONS.PATIENT_EDIT,
    PERMISSIONS.PATIENT_PHONE_VIEW,
    PERMISSIONS.PATIENT_PHONE_EDIT,
    PERMISSIONS.PATIENT_EMAIL_VIEW,
    PERMISSIONS.PATIENT_EMAIL_EDIT,
    PERMISSIONS.PATIENT_ADDRESS_VIEW,
    PERMISSIONS.PATIENT_ADDRESS_EDIT,
    PERMISSIONS.APPOINTMENT_VIEW,
    PERMISSIONS.APPOINTMENT_VIEW_ALL,
    PERMISSIONS.APPOINTMENT_CREATE,
    PERMISSIONS.APPOINTMENT_EDIT,
    PERMISSIONS.APPOINTMENT_CANCEL,
    PERMISSIONS.APPOINTMENT_CHECKIN,
    PERMISSIONS.WARD_VIEW,
    PERMISSIONS.EMERGENCY_VIEW,
    PERMISSIONS.EMERGENCY_CREATE,
    PERMISSIONS.BILLING_VIEW,
    PERMISSIONS.BILLING_CREATE,
    PERMISSIONS.BILLING_PAYMENT_RECORD,
  ],

  [ROLE_CODES.LAB_TECHNICIAN]: [
    PERMISSIONS.PATIENT_VIEW,
    PERMISSIONS.LAB_REPORT_VIEW,
    PERMISSIONS.LAB_REPORT_ENTER_RESULT,
  ],

  [ROLE_CODES.LAB_APPROVER]: [
    PERMISSIONS.PATIENT_VIEW,
    PERMISSIONS.LAB_REPORT_VIEW,
    PERMISSIONS.LAB_REPORT_ENTER_RESULT,
    PERMISSIONS.LAB_REPORT_VERIFY,
  ],

  [ROLE_CODES.PHARMACIST]: [
    PERMISSIONS.PATIENT_VIEW,
    PERMISSIONS.PRESCRIPTION_VIEW,
    PERMISSIONS.PHARMACY_VIEW,
    PERMISSIONS.PHARMACY_MANAGE,
    PERMISSIONS.PHARMACY_DISPENSE,
  ],

  [ROLE_CODES.BILLING_EXECUTIVE]: [
    PERMISSIONS.PATIENT_VIEW,
    PERMISSIONS.PATIENT_PHONE_VIEW,
    PERMISSIONS.PATIENT_ADDRESS_VIEW,
    PERMISSIONS.BILLING_VIEW,
    PERMISSIONS.BILLING_VIEW_ALL,
    PERMISSIONS.BILLING_CREATE,
    PERMISSIONS.BILLING_EDIT,
    PERMISSIONS.BILLING_PAYMENT_RECORD,
    PERMISSIONS.BILLING_DISCOUNT_APPLY,
    PERMISSIONS.BILLING_REFUND,
  ],

  [ROLE_CODES.PATIENT]: [
    PERMISSIONS.PATIENT_OWN,
    PERMISSIONS.PATIENT_VIEW,
    PERMISSIONS.PATIENT_PHONE_VIEW,
    PERMISSIONS.PATIENT_PHONE_EDIT,
    PERMISSIONS.PATIENT_EMAIL_VIEW,
    PERMISSIONS.PATIENT_ADDRESS_VIEW,
    PERMISSIONS.PATIENT_ADDRESS_EDIT,
    PERMISSIONS.PATIENT_ALLERGIES_VIEW,
    PERMISSIONS.PATIENT_DIAGNOSIS_VIEW,
    PERMISSIONS.APPOINTMENT_VIEW,
    PERMISSIONS.APPOINTMENT_CREATE,
    PERMISSIONS.APPOINTMENT_CANCEL,
    PERMISSIONS.MEDICAL_RECORD_VIEW,
    PERMISSIONS.PRESCRIPTION_VIEW,
    PERMISSIONS.LAB_REPORT_VIEW,
    PERMISSIONS.BILLING_VIEW,
    PERMISSIONS.CLINICAL_DOCUMENT_UPLOAD,
  ],
};

async function main() {
  console.log('[seed] Seeding K. SUVIDHA HOSPITAL database with granular permissions...');

  const permRecords = new Map<string, string>();
  for (const code of ALL_PERMISSIONS) {
    const [resource, action] = code.split('.');
    const perm = await prisma.permission.upsert({
      where: { code },
      update: {},
      create: {
        code,
        resource: resource ?? 'system',
        action: action ?? 'access',
        description: `Permission ${code}`,
      },
    });
    permRecords.set(code, perm.id);
  }

  const roleRecords = new Map<string, string>();
  const roleDescriptions: Record<string, string> = {
    SUPER_ADMIN: 'System governance, RBAC permissions, and audit supervision',
    HOSPITAL_ADMIN: 'Hospital configuration, doctors, staff, and ward administration',
    HOSPITAL_MANAGER: 'Executive operational oversight and analytics reporting',
    DOCTOR: 'Clinical consultations, diagnoses, prescriptions, and IPD/OPD care',
    NURSE: 'Ward care, vitals, MAR, nursing notes (read-only diagnosis)',
    RECEPTIONIST: 'Front desk registration, appointments, and queue (no clinical access)',
    LAB_TECHNICIAN: 'Sample collection & result entry (cannot verify/publish)',
    LAB_APPROVER: 'Pathologist verification and publication of laboratory reports',
    PHARMACIST: 'Medicine inventory, batch/expiry control, and prescription dispensing',
    BILLING_EXECUTIVE: 'Itemized invoicing, payments, discounts, and refunds',
    PATIENT: 'Patient portal self-service, bookings, records, lab reports, and invoices',
  };

  for (const roleCode of Object.values(ROLE_CODES)) {
    const role = await prisma.role.upsert({
      where: { code: roleCode },
      update: { description: roleDescriptions[roleCode] ?? roleCode },
      create: {
        code: roleCode,
        name: roleCode.replace(/_/g, ' '),
        description: roleDescriptions[roleCode] ?? roleCode,
        isSystem: true,
      },
    });
    roleRecords.set(roleCode, role.id);

    const allowedCodes = ROLE_PERMISSION_MAP[roleCode] ?? [];
    // Sync role permissions cleanly on seed so updated granular permission sets apply immediately
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    for (const permCode of allowedCodes) {
      const permissionId = permRecords.get(permCode);
      if (permissionId) {
        await prisma.rolePermission.create({ data: { roleId: role.id, permissionId } });
      }
    }
  }

  await prisma.hospitalSettings.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      hospitalName: 'K. SUVIDHA HOSPITAL',
      tagline: 'Next-Generation Multi-Specialty Healthcare & Digital Care Ecosystem',
      registrationNumber: '[Configure Official Hospital Registration No.]',
      addressLine: '[Sample Address — Update in Hospital Configuration]',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      country: 'India',
      primaryPhone: '+91-80-0000-0100 (Sample)',
      emergencyPhone: '+91-80-0000-0911 (Sample Emergency Helpline)',
      ambulancePhone: '+91-80-0000-0108 (Sample)',
      email: 'care@k-suvidha-hospital.example',
      opdHours: 'Mon–Sat: 08:30 AM – 08:00 PM | Sun: Emergency & Scheduled Clinics',
      emergencyHours: '24x7 Emergency & Trauma Reception',
      visitingHours: 'Daily: 11:00 AM – 01:00 PM & 05:00 PM – 07:00 PM',
      defaultSlotMinutes: 15,
      cancellationWindowHours: 4,
      taxPercentage: 0,
      currencyCode: 'INR',
      isDemoConfigured: true,
      demoNoticeText:
        'Demo configuration active: Sample doctor profiles, contact numbers, and testimonials are labeled for review before clinical go-live.',
    },
  });

  const branchSeeds = [
    {
      code: 'BLR-MAIN',
      name: 'K. Suvidha Hospital — Main Campus (Sample)',
      city: 'Bengaluru',
      state: 'Karnataka',
      addressLine: '142 Health City Avenue, Central District (Sample Campus)',
      phone: '+91-80-0000-0100 (Sample)',
      emergencyPhone: '+91-80-0000-0911 (Sample 24x7)',
      opdHours: 'Mon–Sat: 08:00 AM – 08:30 PM | 24x7 Emergency',
      isMainCampus: true,
    },
    {
      code: 'BLR-WFD',
      name: 'K. Suvidha Whitefield Specialty Hub (Sample)',
      city: 'Bengaluru (Whitefield)',
      state: 'Karnataka',
      addressLine: '88 ITPL Corridor, Whitefield (Sample Campus)',
      phone: '+91-80-0000-0200 (Sample)',
      emergencyPhone: '+91-80-0000-0912 (Sample 24x7)',
      opdHours: 'Mon–Sat: 08:30 AM – 08:00 PM | 24x7 Triage',
      isMainCampus: false,
    },
    {
      code: 'BLR-NTH',
      name: 'K. Suvidha North City Clinic & Diagnostics (Sample)',
      city: 'Bengaluru (Hebbal)',
      state: 'Karnataka',
      addressLine: '24 Outer Ring Road North, Hebbal (Sample Clinic)',
      phone: '+91-80-0000-0300 (Sample)',
      emergencyPhone: '+91-80-0000-0913 (Sample 24x7)',
      opdHours: 'Mon–Sat: 09:00 AM – 07:30 PM',
      isMainCampus: false,
    },
  ];

  const branchMap = new Map<string, string>();
  for (const branch of branchSeeds) {
    const record = await prisma.hospitalBranch.upsert({
      where: { code: branch.code },
      update: { ...branch },
      create: { ...branch, isSampleData: true, isActive: true },
    });
    branchMap.set(branch.code, record.id);
  }

  const departmentSeeds = [
    { code: 'GENMED', name: 'General Medicine', slug: 'general-medicine', summary: 'Adult primary care, chronic illness management, and preventive health.', description: 'Sample Department Profile: Outpatient internal medicine, fever clinics, and chronic care.', floorOrWing: 'Block A — Ground Floor', iconName: 'Stethoscope', isCentreOfExcellence: false, technologyHighlight: 'Unified digital vitals & chronic disease registry' },
    { code: 'CARDIO', name: 'Cardiac Sciences & Heart Institute', slug: 'cardiology', summary: 'Comprehensive heart care, interventional cardiology, electrophysiology, and non-invasive diagnostics.', description: 'Sample Centre of Excellence: ECG, 3D echocardiography, cardiac catheterization, and 24x7 telemetry.', floorOrWing: 'Block B — 2nd Floor', iconName: 'HeartPulse', isCentreOfExcellence: true, technologyHighlight: 'Flat-panel Cath Lab & 3D Echocardiography (Sample)' },
    { code: 'ONCO', name: 'Cancer Care & Medical Oncology', slug: 'oncology', summary: 'Multidisciplinary tumor boards, precision oncology, day-care infusion suites, and surgical oncology.', description: 'Sample Centre of Excellence: Evidence-based chemotherapy, molecular profiling, and supportive palliative care.', floorOrWing: 'Block C — 3rd Floor', iconName: 'Ribbon', isCentreOfExcellence: true, technologyHighlight: 'Molecular Diagnostics & Linear Accelerator Ready Wing (Sample)' },
    { code: 'NEURO', name: 'Neurosciences & Spine', slug: 'neurosciences', summary: 'Stroke response unit, epilepsy clinic, neurosurgery, and neuro-rehabilitation.', description: 'Sample Centre of Excellence: 24x7 rapid stroke triage, EEG/EMG neuro-diagnostics, and minimally invasive spine procedures.', floorOrWing: 'Block B — 3rd Floor', iconName: 'Brain', isCentreOfExcellence: true, technologyHighlight: '24x7 Stroke Protocol & Neuro-Navigation Suite (Sample)' },
    { code: 'ORTHO', name: 'Orthopaedics & Joint Replacement', slug: 'orthopedics', summary: 'Robotic joint care, arthroscopy, fracture trauma, and sports medicine.', description: 'Sample Centre of Excellence: Integrated fracture triage, joint reconstruction, and guided physiotherapy.', floorOrWing: 'Block B — 1st Floor', iconName: 'Bone', isCentreOfExcellence: true, technologyHighlight: 'Computer-Assisted Arthroplasty & Gait Rehab Lab (Sample)' },
    { code: 'GASTRO', name: 'Gastrointestinal Sciences', slug: 'gastroenterology', summary: 'Medical & surgical gastroenterology, hepatology, endoscopy, and pancreatic care.', description: 'Sample Centre of Excellence: High-definition therapeutic endoscopy, liver clinic, and GI surgery.', floorOrWing: 'Block C — 1st Floor', iconName: 'Activity', isCentreOfExcellence: true, technologyHighlight: 'HD Video Endoscopy & Capsule Diagnostics (Sample)' },
    { code: 'RENAL', name: 'Renal Sciences & Urology', slug: 'renal-sciences', summary: 'Nephrology, maintenance hemodialysis, laser urology, and kidney transplant workup.', description: 'Sample Centre of Excellence: Dedicated sterile dialysis bays, stone clinic, and uro-oncology.', floorOrWing: 'Block C — 2nd Floor', iconName: 'Droplets', isCentreOfExcellence: true, technologyHighlight: 'High-Flux Hemodialysis & Holmium Laser Suite (Sample)' },
    { code: 'WOMCHLD', name: 'Woman & Child Care', slug: 'woman-and-child', summary: 'High-risk obstetrics, minimally invasive gynecology, fertility guidance, and NICU.', description: 'Sample Centre of Excellence: Family-centered birthing suites supported by level-III neonatal care.', floorOrWing: 'Block A — 2nd Floor', iconName: 'HeartHandshake', isCentreOfExcellence: true, technologyHighlight: 'Level-III NICU & Fetal Medicine Monitoring (Sample)' },
    { code: 'PEDS', name: 'Pediatrics & Neonatology', slug: 'pediatrics', summary: 'Child wellness, immunization, growth tracking, and acute pediatric care.', description: 'Sample Department Profile: Dedicated child-friendly outpatient and inpatient pediatric bays.', floorOrWing: 'Block A — 1st Floor', iconName: 'Baby', isCentreOfExcellence: false, technologyHighlight: 'Digital Pediatric Immunization & Growth Tracker' },
  ];

  const deptMap = new Map<string, string>();
  for (const dept of departmentSeeds) {
    const record = await prisma.department.upsert({
      where: { code: dept.code },
      update: {
        name: dept.name,
        summary: dept.summary,
        description: dept.description,
        floorOrWing: dept.floorOrWing,
        iconName: dept.iconName,
        isCentreOfExcellence: dept.isCentreOfExcellence,
        technologyHighlight: dept.technologyHighlight,
      },
      create: { ...dept, isSampleData: true, isActive: true },
    });
    deptMap.set(dept.code, record.id);
  }

  const healthPackageSeeds = [
    {
      code: 'PKG-MASTER',
      name: 'Suvidha Master Health Check (Sample Package)',
      category: 'Comprehensive Wellness',
      targetGroup: 'Adults 25–55 yrs',
      summary: 'Complete preventive baseline covering hematology, liver, kidney, thyroid, lipid profile, ECG, and physician review.',
      includedTests: ['Complete Blood Count (CBC)', 'Fasting Blood Glucose & HbA1c', 'Lipid Profile', 'Liver Function Test (LFT)', 'Kidney Function Test (KFT)', 'TSH', '12-Lead ECG & Physician Consult'],
      fastingRequired: true,
      price: 2999,
      durationHours: 3,
      isFeatured: true,
    },
    {
      code: 'PKG-CARDIAC',
      name: 'Comprehensive Heart & Cardiac Check (Sample Package)',
      category: 'Cardiac Screening',
      targetGroup: 'At-Risk & 35+ Adults',
      summary: 'Targeted cardiovascular risk evaluation with 2D Echo, TMT assessment, lipid sub-fractions, and cardiologist consultation.',
      includedTests: ['Lipid Profile & hs-CRP', 'Fasting Glucose & HbA1c', '12-Lead ECG', '2D Echocardiography', 'Treadmill Test (TMT)', 'Serum Electrolytes & Creatinine', 'Cardiologist Review'],
      fastingRequired: true,
      price: 4999,
      durationHours: 4,
      isFeatured: true,
    },
    {
      code: 'PKG-DIABETES',
      name: 'Diabetes & Metabolic Screen (Sample Package)',
      category: 'Metabolic Health',
      targetGroup: 'Diabetic & Pre-Diabetic Care',
      summary: 'Glycemic control, microalbuminuria, insulin resistance markers, and dietitian/physician guidance.',
      includedTests: ['Fasting & Post-Prandial Glucose', 'HbA1c', 'Urine Microalbumin', 'Lipid Profile', 'Renal Screen (BUN, Creatinine)', 'Endocrinology / Physician Review'],
      fastingRequired: true,
      price: 1899,
      durationHours: 2,
      isFeatured: true,
    },
    {
      code: 'PKG-WOMAN',
      name: "Comprehensive Women's Wellness Package (Sample Package)",
      category: "Women's Health",
      targetGroup: 'Women 21–60 yrs',
      summary: 'Holistic preventive checkup covering anemia, thyroid, bone calcium, cervical health screening, and gynecologist review.',
      includedTests: ['CBC & Serum Ferritin', 'Thyroid Profile (T3, T4, TSH)', 'Vitamin D & Calcium', 'Fasting Glucose', 'Pap Smear Screen', 'Gynecologist Consultation'],
      fastingRequired: true,
      price: 3499,
      durationHours: 3,
      isFeatured: true,
    },
    {
      code: 'PKG-SENIOR',
      name: 'Senior Citizen Holistic Check (Sample Package)',
      category: 'Geriatric Care',
      targetGroup: 'Seniors 60+ yrs',
      summary: 'Gentle comprehensive screening for mobility, cardiac health, renal reserve, vitamin deficiencies, and medication review.',
      includedTests: ['CBC & ESR', 'Lipid, Liver & Renal Profiles', 'Vitamin B12 & Vitamin D3', 'HbA1c & TSH', 'ECG & Chest X-Ray', 'Senior Physician Consultation'],
      fastingRequired: true,
      price: 4299,
      durationHours: 4,
      isFeatured: false,
    },
  ];

  for (const pkg of healthPackageSeeds) {
    await prisma.healthPackage.upsert({
      where: { code: pkg.code },
      update: { ...pkg },
      create: { ...pkg, isSampleData: true, isActive: true },
    });
  }

  if ((await prisma.hospitalService.count()) === 0) {
    await prisma.hospitalService.createMany({
      data: [
        { departmentId: deptMap.get('GENMED'), name: 'OPD Specialist Consultations (Sample)', slug: 'opd-specialist-consultations', category: 'Outpatient Care', description: 'Scheduled and walk-in specialist visits with unified digital medical records.', baseFee: 500, isFeatured: true, isSampleData: true },
        { departmentId: deptMap.get('CARDIO'), name: 'Preventive Cardiac Health Screening (Sample)', slug: 'preventive-cardiac-screening', category: 'Diagnostics', description: 'Physician-guided screening covering ECG, lipid profile, and glucose assessment.', baseFee: 1800, isFeatured: true, isSampleData: true },
        { departmentId: deptMap.get('PEDS'), name: 'Pediatric Immunization & Growth Clinic (Sample)', slug: 'pediatric-immunization', category: 'Child Health', description: 'Age-scheduled childhood vaccinations and developmental checkups.', baseFee: 600, isFeatured: true, isSampleData: true },
      ],
    });
  }

  if ((await prisma.facility.count()) === 0) {
    await prisma.facility.createMany({
      data: [
        { name: '24x7 Emergency & Triage Bay (Sample)', category: 'Emergency Care', description: 'Equipped trauma & emergency bay with rapid bedside diagnostics.', location: 'Ground Floor — East Wing', availability: '24 Hours / All Days', isSampleData: true },
        { name: 'Central Clinical Laboratory (Sample)', category: 'Diagnostics', description: 'Automated hematology & biochemistry with dual-stage pathologist verification.', location: 'Block A — Lower Ground', availability: '24 Hours Collection', isSampleData: true },
        { name: 'In-House Hospital Pharmacy (Sample)', category: 'Pharmacy', description: 'Batch-tracked dispensing strictly against verified prescriptions.', location: 'Main Lobby — Counter 2', availability: '07:00 AM – 11:00 PM', isSampleData: true },
      ],
    });
  }

  if ((await prisma.announcement.count()) === 0) {
    await prisma.announcement.createMany({
      data: [
        { title: 'Digital Patient Portal & Online OPD Scheduling Active (Sample Notice)', summary: 'Patients can book OPD slots, access verified laboratory reports, and manage consents online.', category: 'Digital Services', isSampleData: true },
        { title: 'Morning Fasting Lab Collection Counter (Sample Notice)', summary: 'Fasting diagnostic sample collection opens daily at 7:00 AM at Block A Reception.', category: 'Diagnostics', isSampleData: true },
      ],
    });
  }

  if ((await prisma.healthArticle.count()) === 0) {
    await prisma.healthArticle.createMany({
      data: [
        { title: 'Understanding Blood Pressure & Home Monitoring (Sample Article)', slug: 'understanding-blood-pressure-monitoring', category: 'Heart Health', summary: 'Practical guidance on logging resting blood pressure before your consultation.', content: 'Sample educational content — replace with verified physician-authored articles.', authorLabel: 'Editorial Care Team (Sample)', readMinutes: 4, isSampleData: true },
        { title: 'Preparing Safely for Fasting Laboratory Tests (Sample Article)', slug: 'preparing-for-fasting-lab-tests', category: 'Diagnostics', summary: 'What to expect during an 8–10 hour overnight fast prior to blood draws.', content: 'Sample educational content — replace with official laboratory guidelines.', authorLabel: 'Diagnostics Desk (Sample)', readMinutes: 3, isSampleData: true },
      ],
    });
  }

  if ((await prisma.testimonial.count()) === 0) {
    await prisma.testimonial.createMany({
      data: [
        { patientAlias: 'Sample Patient A. (Placeholder)', department: 'General Medicine', quote: 'Sample testimonial placeholder: Seamless OPD check-in and clear digital prescription access.', rating: 5, isVerified: false, isSampleData: true },
        { patientAlias: 'Sample Patient R. (Placeholder)', department: 'Pediatrics & Child Health', quote: 'Sample testimonial placeholder: Attentive nursing care and transparent digital billing.', rating: 5, isVerified: false, isSampleData: true },
      ],
    });
  }

  if ((await prisma.faqItem.count()) === 0) {
    await prisma.faqItem.createMany({
      data: [
        { category: 'Appointments', question: 'How do I book or reschedule an OPD appointment?', answer: 'Sign in via the Patient Portal or use Book Appointment to reserve an open specialist slot. Double-booking is prevented automatically.', sortOrder: 1, isSampleData: true },
        { category: 'Diagnostics', question: 'When do laboratory results appear in my Patient Portal?', answer: 'Only after a qualified Laboratory Approver verifies and publishes the report. Pending tests show Pending Verification.', sortOrder: 2, isSampleData: true },
        { category: 'Privacy', question: 'Who can view my clinical diagnosis and medical notes?', answer: 'Field-level permissions strictly restrict medical records to you and clinicians directly involved in your care.', sortOrder: 3, isSampleData: true },
      ],
    });
  }

  if ((await prisma.careerOpening.count()) === 0) {
    await prisma.careerOpening.createMany({
      data: [
        { title: 'Staff Nurse — Inpatient & ICU Care (Sample Opening)', departmentName: 'Nursing Services', employmentType: 'Full-Time', location: 'Main Campus', qualifications: 'B.Sc. Nursing / GNM with valid registration', description: 'Sample recruitment listing — update with HR details.', isSampleData: true },
        { title: 'Medical Laboratory Technologist (Sample Opening)', departmentName: 'Central Diagnostics', employmentType: 'Full-Time', location: 'Main Campus', qualifications: 'B.Sc. MLT / DMLT', description: 'Sample recruitment listing — update with HR details.', isSampleData: true },
      ],
    });
  }

  const demoPasswordHash = hashPassword('Suvidha@2026!');

  async function ensureUser(params: { email: string; phone: string; fullName: string; roleCode: string; departmentId?: string }) {
    const user = await prisma.user.upsert({
      where: { email: params.email },
      update: { status: 'ACTIVE', emailVerified: true, phoneVerified: true },
      create: {
        email: params.email,
        phone: params.phone,
        fullName: params.fullName,
        passwordHash: demoPasswordHash,
        status: 'ACTIVE',
        emailVerified: true,
        phoneVerified: true,
      },
    });
    const roleId = roleRecords.get(params.roleCode)!;
    const existingAssignment = await prisma.userRoleAssignment.findFirst({ where: { userId: user.id, roleId } });
    if (!existingAssignment) {
      await prisma.userRoleAssignment.create({ data: { userId: user.id, roleId, departmentId: params.departmentId ?? null } });
    }
    return user;
  }

  const adminStaffSeeds = [
    { email: 'superadmin@suvidha.demo', phone: '9000000001', fullName: 'System Super Admin (Demo)', role: ROLE_CODES.SUPER_ADMIN, code: 'EMP-SUP-01', designation: 'Super Administrator' },
    { email: 'admin@suvidha.demo', phone: '9000000002', fullName: 'Hospital Administrator (Demo)', role: ROLE_CODES.HOSPITAL_ADMIN, code: 'EMP-ADM-01', designation: 'Hospital Administrator' },
    { email: 'manager@suvidha.demo', phone: '9000000003', fullName: 'Hospital Manager (Demo)', role: ROLE_CODES.HOSPITAL_MANAGER, code: 'EMP-MGR-01', designation: 'Hospital Operations Manager' },
    { email: 'nurse@suvidha.demo', phone: '9000000004', fullName: 'Sister Kavita (Demo Nurse)', role: ROLE_CODES.NURSE, code: 'EMP-NUR-01', designation: 'Senior Ward Nurse' },
    { email: 'reception@suvidha.demo', phone: '9000000005', fullName: 'Priya Menon (Demo Reception)', role: ROLE_CODES.RECEPTIONIST, code: 'EMP-REC-01', designation: 'Front Desk Coordinator' },
    { email: 'labtech@suvidha.demo', phone: '9000000006', fullName: 'Vikram Rao (Demo Lab Tech)', role: ROLE_CODES.LAB_TECHNICIAN, code: 'EMP-LAB-01', designation: 'Laboratory Technologist' },
    { email: 'labapprover@suvidha.demo', phone: '9000000007', fullName: 'Dr. S. Kulkarni (Demo Approver)', role: ROLE_CODES.LAB_APPROVER, code: 'EMP-LAP-01', designation: 'Laboratory Approver' },
    { email: 'pharmacist@suvidha.demo', phone: '9000000008', fullName: 'Arjun Verma (Demo Pharmacist)', role: ROLE_CODES.PHARMACIST, code: 'EMP-PHM-01', designation: 'Chief Pharmacist' },
    { email: 'billing@suvidha.demo', phone: '9000000009', fullName: 'Meera Nair (Demo Billing)', role: ROLE_CODES.BILLING_EXECUTIVE, code: 'EMP-BIL-01', designation: 'Billing Executive' },
  ];

  for (const s of adminStaffSeeds) {
    const user = await ensureUser({ email: s.email, phone: s.phone, fullName: s.fullName, roleCode: s.role });
    await prisma.staff.upsert({
      where: { userId: user.id },
      update: { employeeCode: s.code },
      create: { userId: user.id, employeeCode: s.code, designation: s.designation, departmentId: deptMap.get('GENMED') ?? null },
    });
  }

  const doctorConfigs = [
    { email: 'dr.sharma@suvidha.demo', phone: '9000000011', fullName: 'Dr. A. Sharma (Sample Profile)', deptCode: 'GENMED', branchCode: 'BLR-MAIN', regNo: 'DOC-SHARMA-01', specialization: 'Internal Medicine & Diabetology', qualifications: 'MBBS, MD (General Medicine)', experienceYears: 12, fee: 600, video: true },
    { email: 'dr.iyer@suvidha.demo', phone: '9000000012', fullName: 'Dr. R. Iyer (Sample Profile)', deptCode: 'CARDIO', branchCode: 'BLR-MAIN', regNo: 'DOC-IYER-02', specialization: 'Interventional & Clinical Cardiology', qualifications: 'MBBS, MD, DM (Cardiology)', experienceYears: 15, fee: 900, video: true },
    { email: 'dr.patel@suvidha.demo', phone: '9000000013', fullName: 'Dr. N. Patel (Sample Profile)', deptCode: 'PEDS', branchCode: 'BLR-NTH', regNo: 'DOC-PATEL-03', specialization: 'Pediatrics & Neonatology', qualifications: 'MBBS, MD (Pediatrics)', experienceYears: 9, fee: 650, video: true },
    { email: 'dr.desai@suvidha.demo', phone: '9000000014', fullName: 'Dr. V. Desai (Sample Profile)', deptCode: 'NEURO', branchCode: 'BLR-WFD', regNo: 'DOC-DESAI-04', specialization: 'Stroke & Spine Neurosciences', qualifications: 'MBBS, MD, DM (Neurology)', experienceYears: 14, fee: 1000, video: true },
    { email: 'dr.menon@suvidha.demo', phone: '9000000015', fullName: 'Dr. M. Menon (Sample Profile)', deptCode: 'ONCO', branchCode: 'BLR-MAIN', regNo: 'DOC-MENON-05', specialization: 'Medical Oncology & Second Opinions', qualifications: 'MBBS, MD, DM (Medical Oncology)', experienceYears: 16, fee: 1100, video: true },
    { email: 'dr.reddy@suvidha.demo', phone: '9000000016', fullName: 'Dr. S. Reddy (Sample Profile)', deptCode: 'WOMCHLD', branchCode: 'BLR-WFD', regNo: 'DOC-REDDY-06', specialization: 'Obstetrics, Gynecology & High-Risk Pregnancy', qualifications: 'MBBS, MS (OBG)', experienceYears: 11, fee: 750, video: true },
    { email: 'dr.kapoor@suvidha.demo', phone: '9000000017', fullName: 'Dr. K. Kapoor (Sample Profile)', deptCode: 'ORTHO', branchCode: 'BLR-WFD', regNo: 'DOC-KAPOOR-07', specialization: 'Joint Replacement & Sports Orthopaedics', qualifications: 'MBBS, MS (Orthopaedics)', experienceYears: 13, fee: 850, video: false },
  ];

  const seededDoctors: { id: string; departmentId: string; branchId: string | null }[] = [];
  for (const d of doctorConfigs) {
    const departmentId = deptMap.get(d.deptCode)!;
    const branchId = branchMap.get(d.branchCode) ?? null;
    const user = await ensureUser({ email: d.email, phone: d.phone, fullName: d.fullName, roleCode: ROLE_CODES.DOCTOR, departmentId });
    const doc = await prisma.doctor.upsert({
      where: { userId: user.id },
      update: { registrationNumber: d.regNo, branchId, supportsVideoConsult: d.video },
      create: {
        userId: user.id,
        departmentId,
        branchId,
        registrationNumber: d.regNo,
        specialization: d.specialization,
        qualifications: d.qualifications,
        experienceYears: d.experienceYears,
        consultationFee: d.fee,
        bio: `Sample Doctor Profile — Replace with verified credentials before clinical launch. Specializes in ${d.specialization}.`,
        languages: ['English', 'Hindi', 'Kannada'],
        isAvailableForOpd: true,
        supportsVideoConsult: d.video,
        isActive: true,
        isSampleData: true,
      },
    });
    seededDoctors.push({ id: doc.id, departmentId, branchId });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const slotDate = new Date(today);
      slotDate.setDate(today.getDate() + dayOffset);
      for (const hour of [9, 10, 11, 12, 16, 17]) {
        const slotStart = new Date(slotDate);
        slotStart.setHours(hour, 0, 0, 0);
        const slotEnd = new Date(slotStart);
        slotEnd.setMinutes(30);
        await prisma.appointmentSlot.upsert({
          where: { doctorId_slotStart: { doctorId: doc.id, slotStart } },
          update: {},
          create: { doctorId: doc.id, slotDate, slotStart, slotEnd, maxCapacity: 1, bookedCount: 0 },
        });
      }
    }
  }

  const patientUser = await ensureUser({ email: 'patient@suvidha.demo', phone: '9000000099', fullName: 'Rahul Deshmukh (Demo Patient)', roleCode: ROLE_CODES.PATIENT });
  const demoPatient = await prisma.patient.upsert({
    where: { uhid: 'KSH-DEMO-0001' },
    update: {},
    create: {
      uhid: 'KSH-DEMO-0001',
      userId: patientUser.id,
      fullName: 'Rahul Deshmukh (Demo Patient)',
      gender: 'MALE',
      phone: '9000000099',
      email: 'patient@suvidha.demo',
      bloodGroup: 'O+',
      address: 'Sample Residential Layout',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      allergies: ['Penicillin'],
      chronicConditions: ['Mild Hypertension'],
    },
  });

  if ((await prisma.patientContact.count({ where: { patientId: demoPatient.id } })) === 0) {
    await prisma.patientContact.create({
      data: { patientId: demoPatient.id, name: 'Anita Deshmukh', relationship: 'Spouse', phone: '9000000098', isPrimary: true },
    });
  }

  const wardSeeds = [
    { code: 'WARD-GEN-A', name: 'General Ward A', wardType: 'GENERAL' as const, floor: '1st Floor', rate: 1500, beds: ['GEN-A-01', 'GEN-A-02', 'GEN-A-03', 'GEN-A-04'] },
    { code: 'WARD-PRV-B', name: 'Private Suite B', wardType: 'PRIVATE' as const, floor: '2nd Floor', rate: 4500, beds: ['PRV-B-01', 'PRV-B-02'] },
    { code: 'WARD-ICU-1', name: 'Intensive Care Unit (ICU)', wardType: 'ICU' as const, floor: '2nd Floor', rate: 8500, beds: ['ICU-01', 'ICU-02', 'ICU-03'] },
  ];
  for (const w of wardSeeds) {
    const ward = await prisma.ward.upsert({
      where: { code: w.code },
      update: {},
      create: { code: w.code, name: w.name, wardType: w.wardType, floor: w.floor, dailyBedRate: w.rate, departmentId: deptMap.get('GENMED') ?? null },
    });
    for (const bedCode of w.beds) {
      await prisma.bed.upsert({ where: { bedCode }, update: {}, create: { wardId: ward.id, bedCode, status: 'AVAILABLE' } });
    }
  }

  const labTests = [
    { code: 'CBC', name: 'Complete Blood Count (CBC)', category: 'Hematology', specimenType: 'EDTA Whole Blood', unit: 'cells/mcL', min: 4000, max: 11000, refText: '4,000 - 11,000 /mcL', price: 450, tat: 4 },
    { code: 'FBS', name: 'Fasting Blood Glucose', category: 'Biochemistry', specimenType: 'Fluoride Plasma', unit: 'mg/dL', min: 70, max: 100, refText: '70 - 100 mg/dL', price: 180, tat: 3 },
    { code: 'LIPID', name: 'Lipid Profile', category: 'Biochemistry', specimenType: 'Serum', unit: 'mg/dL', min: 0, max: 200, refText: '< 200 mg/dL', price: 850, tat: 8 },
  ];
  for (const t of labTests) {
    await prisma.laboratoryTest.upsert({
      where: { code: t.code },
      update: {},
      create: { code: t.code, name: t.name, category: t.category, specimenType: t.specimenType, unit: t.unit, referenceMin: t.min, referenceMax: t.max, referenceText: t.refText, price: t.price, turnaroundHours: t.tat, isSampleData: true },
    });
  }

  const supplier =
    (await prisma.supplier.findFirst({ where: { name: 'Suvidha Medical Distributors (Sample)' } })) ??
    (await prisma.supplier.create({ data: { name: 'Suvidha Medical Distributors (Sample)', contactName: 'Ramesh Agarwal', phone: '9800000010', email: 'supply@example.com' } }));

  const futureExpiry = new Date();
  futureExpiry.setMonth(futureExpiry.getMonth() + 14);
  const phmActor = await prisma.user.findFirst({ where: { email: 'pharmacist@suvidha.demo' } });

  for (const m of [
    { sku: 'MED-PARA-500', genericName: 'Paracetamol', brandName: 'SuviMol 500 (Sample)', formulation: 'Tablet', strength: '500 mg', rx: false, price: 2.5, qty: 240, batch: 'B2601' },
    { sku: 'MED-AMLO-5', genericName: 'Amlodipine', brandName: 'CardioCalm 5 (Sample)', formulation: 'Tablet', strength: '5 mg', rx: true, price: 8.0, qty: 120, batch: 'B2602' },
    { sku: 'MED-AMOX-500', genericName: 'Amoxicillin + Clavulanate', brandName: 'SuviClav 625 (Sample)', formulation: 'Tablet', strength: '625 mg', rx: true, price: 24.0, qty: 15, batch: 'B2603' },
  ]) {
    const med = await prisma.medicineCatalog.upsert({
      where: { sku: m.sku },
      update: {},
      create: { sku: m.sku, genericName: m.genericName, brandName: m.brandName, formulation: m.formulation, strength: m.strength, requiresPrescription: m.rx, reorderLevel: 25, defaultSellingPrice: m.price, isSampleData: true },
    });
    const ex = await prisma.medicineBatch.findUnique({ where: { medicineId_batchNumber: { medicineId: med.id, batchNumber: m.batch } } });
    if (!ex) {
      const batch = await prisma.medicineBatch.create({
        data: { medicineId: med.id, supplierId: supplier.id, batchNumber: m.batch, expiryDate: futureExpiry, quantityReceived: m.qty, quantityAvailable: m.qty, purchasePrice: Number((m.price * 0.65).toFixed(2)), sellingPrice: m.price },
      });
      await prisma.pharmacyInventory.upsert({ where: { medicineId: med.id }, update: { totalAvailable: m.qty, lastRestockedAt: new Date() }, create: { medicineId: med.id, totalAvailable: m.qty, lastRestockedAt: new Date() } });
      if (phmActor) {
        await prisma.stockMovement.create({ data: { medicineId: med.id, batchId: batch.id, movementType: 'PURCHASE', quantityDelta: m.qty, reason: 'Initial seed stock', actorId: phmActor.id } });
      }
    }
  }

  if ((await prisma.appointment.count({ where: { patientId: demoPatient.id } })) === 0 && seededDoctors[0]) {
    const slot = await prisma.appointmentSlot.findFirst({ where: { doctorId: seededDoctors[0].id, bookedCount: 0 }, orderBy: { slotStart: 'asc' } });
    if (slot) {
      await prisma.$transaction([
        prisma.appointmentSlot.update({ where: { id: slot.id }, data: { bookedCount: { increment: 1 } } }),
        prisma.appointment.create({
          data: {
            appointmentCode: 'APT-DEMO-0001',
            patientId: demoPatient.id,
            doctorId: seededDoctors[0].id,
            departmentId: seededDoctors[0].departmentId,
            branchId: seededDoctors[0].branchId,
            slotId: slot.id,
            scheduledStart: slot.slotStart,
            scheduledEnd: slot.slotEnd,
            appointmentType: 'OPD',
            status: 'CONFIRMED',
            chiefComplaint: 'Routine blood pressure follow-up',
          },
        }),
      ]);
    }
  }

  // Seed one active IPD admission + provisional diagnosis so Nurse read-only diagnosis & Doctor editable diagnosis are immediately observable
  if ((await prisma.admission.count()) === 0 && seededDoctors[0]) {
    const bed = await prisma.bed.findFirst({ where: { status: 'AVAILABLE' } });
    if (bed) {
      await prisma.$transaction(async (tx) => {
        await tx.bed.update({ where: { id: bed.id }, data: { status: 'OCCUPIED' } });
        const adm = await tx.admission.create({
          data: {
            admissionCode: 'IPD-DEMO-0001',
            patientId: demoPatient.id,
            attendingDoctorId: seededDoctors[0].id,
            departmentId: seededDoctors[0].departmentId,
            status: 'ADMITTED',
            admissionReason: 'Overnight blood pressure & observation',
          },
        });
        await tx.bedAssignment.create({ data: { admissionId: adm.id, bedId: bed.id } });
        await tx.diagnosis.create({
          data: {
            admissionId: adm.id,
            patientId: demoPatient.id,
            doctorId: seededDoctors[0].id,
            icdCode: 'I10',
            title: 'Essential (Primary) Hypertension — Observation',
            certainty: 'CONFIRMED',
            notes: 'Clinician-documented inpatient monitoring diagnosis',
          },
        });
      });
    }
  }

  console.log('[seed] Completed successfully!');
}

main()
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
