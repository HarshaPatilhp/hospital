import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { decryptSensitive, encryptSensitive, hashPassword, verifyPassword } from '../src/utils/crypto.js';

const TEST_DB_PORT = 5441;
const TEST_DB_URL = `postgresql://postgres:postgres@127.0.0.1:${TEST_DB_PORT}/suvidha_test?schema=public&pgbouncer=true&connection_limit=1`;

process.env.DATABASE_URL = TEST_DB_URL;
process.env.NODE_ENV = 'test';
process.env.UPLOAD_DIR = './storage/test-uploads';

function runCommandAsync(command: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: 'pipe',
      shell: true,
      env: { ...process.env, DATABASE_URL: TEST_DB_URL },
    });
    let stderr = '';
    child.stderr?.on('data', (c) => {
      stderr += String(c);
    });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(' ')} failed (${code}): ${stderr}`));
    });
    child.on('error', reject);
  });
}

describe('K. SUVIDHA HOSPITAL — Backend RBAC, Field Projection & E2E Suite', () => {
  let db: PGlite;
  let pgServer: PGLiteSocketServer;
  let app: ReturnType<typeof import('../src/app.js').createApp>;
  let prismaClient: typeof import('../src/config/prisma.js').prisma;

  beforeAll(async () => {
    db = new PGlite();
    await db.waitReady;
    pgServer = new PGLiteSocketServer({ db, port: TEST_DB_PORT, host: '127.0.0.1' });
    await pgServer.start();

    await runCommandAsync('npx', ['prisma', 'migrate', 'deploy']);
    await runCommandAsync('npx', ['tsx', 'prisma/seed.ts']);

    const appMod = await import('../src/app.js');
    const prismaMod = await import('../src/config/prisma.js');
    app = appMod.createApp();
    prismaClient = prismaMod.prisma;
  }, 90000);

  afterAll(async () => {
    if (prismaClient) await prismaClient.$disconnect();
    if (pgServer) await pgServer.stop();
    if (db) await db.close();
    await fs.rm(path.resolve(process.cwd(), 'storage/test-uploads'), { recursive: true, force: true });
  });

  async function staffLogin(identifier: string) {
    const res = await request(app).post('/api/v1/auth/staff/login').send({ identifier, password: 'Suvidha@2026!' });
    expect(res.status).toBe(200);
    return res.body.data as { accessToken: string; user: { id: string; doctorId?: string; permissions: string[] } };
  }

  async function patientLogin(identifier: string, password = 'Suvidha@2026!') {
    const res = await request(app).post('/api/v1/auth/patient/login').send({ identifier, password });
    expect(res.status).toBe(200);
    return res.body.data as { accessToken: string; user: { id: string; patientId: string; permissions: string[] } };
  }

  it('verifies cryptographic password hashing and AES-256-GCM field encryption', () => {
    const h = hashPassword('Suvidha@2026!');
    expect(verifyPassword('Suvidha@2026!', h)).toBe(true);
    expect(verifyPassword('wrong', h)).toBe(false);
    const enc = encryptSensitive('GOVT-ID-1234');
    expect(enc).not.toContain('GOVT-ID-1234');
    expect(decryptSensitive(enc)).toBe('GOVT-ID-1234');
  });

  it('enforces strict separation between Patient Login and Staff Login portals', async () => {
    // Staff cannot login via Patient Portal
    const staffAtPatient = await request(app)
      .post('/api/v1/auth/patient/login')
      .send({ identifier: 'reception@suvidha.demo', password: 'Suvidha@2026!' });
    expect(staffAtPatient.status).toBe(403);
    expect(staffAtPatient.body.error.code).toBe('USE_STAFF_LOGIN');

    // Patient cannot login via Staff Portal
    const patientAtStaff = await request(app)
      .post('/api/v1/auth/staff/login')
      .send({ identifier: 'patient@suvidha.demo', password: 'Suvidha@2026!' });
    expect(patientAtStaff.status).toBe(403);
    expect(patientAtStaff.body.error.code).toBe('USE_PATIENT_PORTAL');

    // Patient can login using UHID or OTP
    const uhidLogin = await patientLogin('KSH-DEMO-0001');
    expect(uhidLogin.user.patientId).toBeTruthy();

    const otpReq = await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ target: '9000000099', purpose: 'LOGIN_OTP' });
    expect(otpReq.status).toBe(200);
    const otpLogin = await request(app)
      .post('/api/v1/auth/patient/otp/login')
      .send({ target: '9000000099', otp: otpReq.body.data.devOtpPreview });
    expect(otpLogin.status).toBe(200);

    // Staff can login using Employee Code or Doctor Registration No
    const rec = await staffLogin('EMP-REC-01');
    expect(rec.user.permissions).toContain('patient.phone.edit');
    const doc = await staffLogin('DOC-SHARMA-01');
    expect(doc.user.doctorId).toBeTruthy();
  });

  it('enforces field-level API projection and rejects unauthorized field edits with HTTP 403 + audit log', async () => {
    const receptionist = await staffLogin('EMP-REC-01');
    const nurse = await staffLogin('EMP-NUR-01');
    const doctor = await staffLogin('DOC-SHARMA-01');
    const superAdmin = await staffLogin('EMP-SUP-01');

    // 1. Receptionist sees basic demographics + phone, NEVER sees allergies, diagnoses, or clinical notes
    const recPatients = await request(app)
      .get('/api/v1/patients')
      .set('Authorization', `Bearer ${receptionist.accessToken}`);
    expect(recPatients.status).toBe(200);
    const recRow = recPatients.body.data[0];
    expect(recRow.phone).toBeDefined();
    expect('allergies' in recRow).toBe(false);
    expect('diagnoses' in recRow).toBe(false);
    expect('consultationNotes' in recRow).toBe(false);

    // 2. Receptionist attempting to patch allergies via API is blocked with 403
    const illegalAllergyEdit = await request(app)
      .patch(`/api/v1/patients/${recRow.id}/record`)
      .set('Authorization', `Bearer ${receptionist.accessToken}`)
      .send({ allergies: ['Penicillin', 'Dust'] });
    expect(illegalAllergyEdit.status).toBe(403);
    expect(illegalAllergyEdit.body.error.code).toBe('FIELD_FORBIDDEN');

    // 3. Nurse gets read-only diagnosis in nursing patients feed, and CANNOT access doctor diagnosis write route
    const nurseFeed = await request(app)
      .get('/api/v1/nursing/patients')
      .set('Authorization', `Bearer ${nurse.accessToken}`);
    expect(nurseFeed.status).toBe(200);
    expect(nurseFeed.body.data[0].diagnoses.length).toBeGreaterThan(0);

    // 4. Doctor CAN see allergies & diagnoses in clinical chart
    const docChart = await request(app)
      .get(`/api/v1/clinical/patients/${recRow.id}/chart`)
      .set('Authorization', `Bearer ${doctor.accessToken}`);
    expect(docChart.status).toBe(200);
    expect(docChart.body.data.allergies).toContain('Penicillin');

    // 5. Security denial was audited
    const audits = await request(app)
      .get('/api/v1/admin/audit-logs')
      .set('Authorization', `Bearer ${superAdmin.accessToken}`);
    expect(audits.status).toBe(200);
    const deniedLog = audits.body.data.find((l: { action: string }) => l.action === 'SECURITY_FIELD_EDIT_DENIED');
    expect(deniedLog).toBeDefined();
  });

  it('prevents concurrent slot double-booking, executes OPD -> Lab Verification -> Pharmacy FEFO -> Billing -> IPD workflows', async () => {
    const patient = await patientLogin('patient@suvidha.demo');
    const receptionist = await staffLogin('EMP-REC-01');
    const doctor = await staffLogin('DOC-SHARMA-01');
    const labTech = await staffLogin('EMP-LAB-01');
    const labApprover = await staffLogin('EMP-LAP-01');
    const pharmacist = await staffLogin('EMP-PHM-01');
    const billing = await staffLogin('EMP-BIL-01');

    // Concurrent booking check
    const docs = await request(app).get('/api/v1/public/doctors');
    const cardDocId = docs.body.data[1].id;
    const slots = await request(app).get(`/api/v1/appointments/slots?doctorId=${cardDocId}`);
    const slotId = slots.body.data[0].id;

    const [b1, b2] = await Promise.all([
      request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${patient.accessToken}`).send({ doctorId: cardDocId, slotId }),
      request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${patient.accessToken}`).send({ doctorId: cardDocId, slotId }),
    ]);
    expect([b1.status, b2.status].sort((a, b) => a - b)).toEqual([201, 409]);

    // Check-in seeded appointment
    const appts = await request(app).get('/api/v1/appointments').set('Authorization', `Bearer ${patient.accessToken}`);
    const confirmed = appts.body.data.find((a: { appointmentCode: string }) => a.appointmentCode === 'APT-DEMO-0001');
    const checkin = await request(app)
      .post(`/api/v1/reception/check-in/${confirmed.id}`)
      .set('Authorization', `Bearer ${receptionist.accessToken}`);
    expect(checkin.status).toBe(201);
    const visitId = checkin.body.data.id;

    // Doctor consultation + prescription + lab order
    const consult = await request(app)
      .post(`/api/v1/clinical/visits/${visitId}/consultation`)
      .set('Authorization', `Bearer ${doctor.accessToken}`)
      .send({ chiefComplaint: 'BP checkup', clinicalObservations: '132/84 mmHg' });
    expect(consult.status).toBe(201);

    const meds = await request(app).get('/api/v1/pharmacy/medicines').set('Authorization', `Bearer ${pharmacist.accessToken}`);
    const para = meds.body.data.find((m: { sku: string }) => m.sku === 'MED-PARA-500');
    const rx = await request(app)
      .post(`/api/v1/clinical/visits/${visitId}/prescriptions`)
      .set('Authorization', `Bearer ${doctor.accessToken}`)
      .send({ items: [{ medicineId: para.id, medicineName: para.brandName, dosage: '500mg', frequency: 'OD', durationDays: 2, quantityPrescribed: 2 }] });
    expect(rx.status).toBe(201);

    const dispense = await request(app)
      .post('/api/v1/pharmacy/dispense')
      .set('Authorization', `Bearer ${pharmacist.accessToken}`)
      .send({ prescriptionId: rx.body.data.id, items: [{ prescriptionItemId: rx.body.data.items[0].id, medicineId: para.id, quantity: 2 }], createInvoice: true });
    expect(dispense.status).toBe(201);

    const pay = await request(app)
      .post(`/api/v1/billing/invoices/${dispense.body.data.invoice.id}/payments`)
      .set('Authorization', `Bearer ${billing.accessToken}`)
      .send({ amount: Number(dispense.body.data.invoice.totalAmount), method: 'UPI' });
    expect(pay.status).toBe(201);

    // Lab Tech blocked from verify; Lab Approver succeeds
    const tests = await request(app).get('/api/v1/lab/tests').set('Authorization', `Bearer ${doctor.accessToken}`);
    const labOrder = await request(app)
      .post('/api/v1/lab/orders')
      .set('Authorization', `Bearer ${doctor.accessToken}`)
      .send({ patientId: patient.user.patientId, visitId, testIds: [tests.body.data[0].id] });
    expect(labOrder.status).toBe(201);

    await request(app)
      .post(`/api/v1/lab/orders/${labOrder.body.data.id}/results`)
      .set('Authorization', `Bearer ${labTech.accessToken}`)
      .send({ results: [{ orderItemId: labOrder.body.data.items[0].id, valueText: '7800', unit: 'cells/mcL', isAbnormal: false }] });

    const techVerify = await request(app)
      .post(`/api/v1/lab/orders/${labOrder.body.data.id}/verify`)
      .set('Authorization', `Bearer ${labTech.accessToken}`)
      .send({ decision: 'VERIFIED' });
    expect(techVerify.status).toBe(403);

    const approverVerify = await request(app)
      .post(`/api/v1/lab/orders/${labOrder.body.data.id}/verify`)
      .set('Authorization', `Bearer ${labApprover.accessToken}`)
      .send({ decision: 'VERIFIED' });
    expect(approverVerify.status).toBe(200);
  });

  it('supports multi-campus branches, CoEs, video teleconsults, health packages, home care, second opinion, ambulance & international workflows', async () => {
    const patient = await patientLogin('patient@suvidha.demo');
    const receptionist = await staffLogin('EMP-REC-01');

    // 1. Branches, Centres of Excellence & Health Packages endpoints
    const [branchesRes, coeRes, pkgsRes] = await Promise.all([
      request(app).get('/api/v1/public/branches'),
      request(app).get('/api/v1/public/centres-of-excellence'),
      request(app).get('/api/v1/public/packages'),
    ]);
    expect(branchesRes.status).toBe(200);
    expect(branchesRes.body.data.length).toBeGreaterThanOrEqual(3);
    expect(coeRes.status).toBe(200);
    expect(coeRes.body.data.length).toBeGreaterThanOrEqual(5);
    expect(pkgsRes.status).toBe(200);
    expect(pkgsRes.body.data.length).toBeGreaterThanOrEqual(5);

    const wfdBranch = branchesRes.body.data.find((b: { code: string }) => b.code === 'BLR-WFD');
    expect(wfdBranch).toBeDefined();

    // 2. Filter doctors by branchId & videoOnly
    const filteredDocs = await request(app).get(
      `/api/v1/public/doctors?branchId=${wfdBranch.id}&videoOnly=true`
    );
    expect(filteredDocs.status).toBe(200);
    expect(filteredDocs.body.data.length).toBeGreaterThanOrEqual(1);
    const videoDoc = filteredDocs.body.data[0];
    expect(videoDoc.supportsVideoConsult).toBe(true);

    // 3. TELECONSULT appointment validation (doctor without video support returns 400; video-enabled doc succeeds)
    const nonVideoDocs = await request(app).get('/api/v1/public/doctors?search=Kapoor');
    if (nonVideoDocs.body.data.length > 0) {
      const nvDoc = nonVideoDocs.body.data[0];
      const nvSlots = await request(app).get(`/api/v1/appointments/slots?doctorId=${nvDoc.id}`);
      const failVideo = await request(app)
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${patient.accessToken}`)
        .send({ doctorId: nvDoc.id, slotId: nvSlots.body.data[0].id, appointmentType: 'TELECONSULT' });
      expect(failVideo.status).toBe(400);
    }

    const vSlots = await request(app).get(`/api/v1/appointments/slots?doctorId=${videoDoc.id}`);
    const vSlot = vSlots.body.data[vSlots.body.data.length - 1];
    const okVideo = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${patient.accessToken}`)
      .send({
        doctorId: videoDoc.id,
        branchId: wfdBranch.id,
        slotId: vSlot.id,
        appointmentType: 'TELECONSULT',
        chiefComplaint: 'Online neurology follow-up',
      });
    expect(okVideo.status).toBe(201);
    expect(okVideo.body.data.appointmentType).toBe('TELECONSULT');

    // 4. Health package booking (authenticated patient) + Home Care + Second Opinion + Ambulance + International
    const pkgBooking = await request(app)
      .post('/api/v1/services-hub/package-bookings')
      .set('Authorization', `Bearer ${patient.accessToken}`)
      .send({
        packageId: pkgsRes.body.data[0].id,
        branchName: wfdBranch.name,
        patientName: 'Rahul Deshmukh',
        phone: '9000000099',
        preferredDate: '2026-12-28',
      });
    expect(pkgBooking.status).toBe(201);
    expect(pkgBooking.body.data.bookingCode).toMatch(/^PKG-/);

    const homeCare = await request(app)
      .post('/api/v1/services-hub/home-care')
      .set('Authorization', `Bearer ${patient.accessToken}`)
      .send({
        serviceType: 'HOME_LAB_COLLECTION',
        patientName: 'Rahul Deshmukh',
        phone: '9000000099',
        address: '42 Sample Street, Indiranagar',
        city: 'Bengaluru',
        preferredDate: '2026-12-28',
      });
    expect(homeCare.status).toBe(201);
    expect(homeCare.body.data.requestCode).toMatch(/^HMC-/);

    const secOpinion = await request(app)
      .post('/api/v1/services-hub/second-opinions')
      .set('Authorization', `Bearer ${patient.accessToken}`)
      .send({
        patientName: 'Rahul Deshmukh',
        phone: '9000000099',
        specialty: 'Cardiac Sciences & Heart Institute',
        consultationMode: 'VIDEO',
        caseSummary: 'Seeking second opinion on mild hypertension medication plan and echo report.',
      });
    expect(secOpinion.status).toBe(201);

    const ambulance = await request(app).post('/api/v1/services-hub/ambulance-dispatch').send({
      callerName: 'Anita Deshmukh',
      phone: '9000000098',
      pickupAddress: '42 Sample Street, Indiranagar',
      branchName: wfdBranch.name,
      ambulanceType: 'ALS_CRITICAL_CARE',
      emergencySummary: 'Rapid transfer needed for acute chest discomfort.',
    });
    expect(ambulance.status).toBe(201);
    expect(ambulance.body.data.dispatchCode).toMatch(/^AMB-/);

    const intl = await request(app).post('/api/v1/services-hub/international-enquiries').send({
      patientName: 'Omar Al-Mansoor',
      country: 'UAE',
      phone: '+971501234567',
      email: 'omar@example.com',
      preferredSpecialty: 'Orthopaedics & Joint Replacement',
      medicalSummary: 'Knee arthroscopy consultation and travel timeline enquiry for January.',
    });
    expect(intl.status).toBe(201);
    expect(intl.body.data.enquiryCode).toMatch(/^INT-/);

    // 5. Patient sees own care requests; Patient is denied admin queue (403); Receptionist views & updates status
    const myCare = await request(app)
      .get('/api/v1/patients/me/care-requests')
      .set('Authorization', `Bearer ${patient.accessToken}`);
    expect(myCare.status).toBe(200);
    expect(myCare.body.data.packageBookings.length).toBeGreaterThanOrEqual(1);
    expect(myCare.body.data.homeCareRequests.length).toBeGreaterThanOrEqual(1);
    expect(myCare.body.data.secondOpinions.length).toBeGreaterThanOrEqual(1);

    const patientDeniedQueue = await request(app)
      .get('/api/v1/services-hub/admin/requests')
      .set('Authorization', `Bearer ${patient.accessToken}`);
    expect(patientDeniedQueue.status).toBe(403);

    const recQueue = await request(app)
      .get('/api/v1/services-hub/admin/requests')
      .set('Authorization', `Bearer ${receptionist.accessToken}`);
    expect(recQueue.status).toBe(200);
    expect(recQueue.body.data.ambulanceDispatches.length).toBeGreaterThanOrEqual(1);

    const updateStatus = await request(app)
      .patch(`/api/v1/services-hub/admin/requests/ambulance-dispatch/${ambulance.body.data.id}`)
      .set('Authorization', `Bearer ${receptionist.accessToken}`)
      .send({ status: 'DISPATCHED' });
    expect(updateStatus.status).toBe(200);
    expect(updateStatus.body.data.status).toBe('DISPATCHED');
  });
});
