import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { assertPatientClinicalAccess, authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { dispatchNotification } from '../services/integrations.service.js';
import { PERMISSIONS } from '../types/rbac.js';
import { AppError, routeParam, sendSuccess } from '../utils/apiResponse.js';
import { recordAudit } from '../utils/audit.js';
import { generateReferenceCode } from '../utils/codes.js';
import { projectPatientForActor } from '../utils/fieldProjection.js';
import {
  consultationNoteSchema,
  createPrescriptionSchema,
  diagnosisSchema,
  doctorScheduleSchema,
} from '../validators/schemas.js';

export const clinicalRouter = Router();

clinicalRouter.use(authenticate);

clinicalRouter.get('/schedule', requirePermission(PERMISSIONS.APPOINTMENT_VIEW), async (req, res, next) => {
  try {
    const doctorId = req.user!.doctorId;
    if (!doctorId) throw new AppError(403, 'DOCTOR_REQUIRED', 'Doctor profile required.');

    const [appointments, queueVisits, schedules] = await Promise.all([
      prisma.appointment.findMany({
        where: { doctorId },
        include: {
          patient: { select: { id: true, uhid: true, fullName: true, gender: true, bloodGroup: true, allergies: true } },
          visit: true,
        },
        orderBy: { scheduledStart: 'asc' },
        take: 50,
      }),
      prisma.patientVisit.findMany({
        where: { doctorId, status: { in: ['REGISTERED', 'WAITING', 'IN_CONSULTATION'] } },
        include: {
          patient: { select: { id: true, uhid: true, fullName: true, gender: true, bloodGroup: true, allergies: true } },
        },
        orderBy: [{ queueDate: 'desc' }, { tokenNumber: 'asc' }],
      }),
      prisma.doctorSchedule.findMany({ where: { doctorId }, orderBy: { dayOfWeek: 'asc' } }),
    ]);
    sendSuccess(res, { appointments, queueVisits, schedules });
  } catch (err) {
    next(err);
  }
});

clinicalRouter.get(
  '/patients/:patientId/chart',
  requirePermission(PERMISSIONS.MEDICAL_RECORD_VIEW),
  async (req, res, next) => {
    try {
      const patientId = routeParam(req.params.patientId);
      await assertPatientClinicalAccess(req.user!, patientId);

      const patient = await prisma.patient.findUnique({
        where: { id: patientId },
        include: {
          contacts: true,
          dependents: true,
          consultationNotes: {
            include: { doctor: { include: { user: { select: { fullName: true } } } } },
            orderBy: { createdAt: 'desc' },
          },
          diagnoses: { orderBy: { createdAt: 'desc' } },
          prescriptions: { include: { items: true }, orderBy: { issuedAt: 'desc' } },
          labOrders: {
            include: { items: { include: { test: true, result: true } }, verifications: true },
            orderBy: { orderedAt: 'desc' },
          },
          vitalSigns: { orderBy: { recordedAt: 'desc' }, take: 20 },
          admissions: {
            include: {
              bedAssignments: { include: { bed: { include: { ward: true } } } },
              dischargeSummary: true,
            },
            orderBy: { admittedAt: 'desc' },
          },
          clinicalDocuments: { where: { deletedAt: null }, orderBy: { createdAt: 'desc' } },
        },
      });
      if (!patient) throw new AppError(404, 'PATIENT_NOT_FOUND', 'Patient not found.');

      await recordAudit({
        actorId: req.user!.id,
        actorRole: req.user!.roles[0],
        action: 'CLINICAL_CHART_ACCESSED',
        resourceType: 'Patient',
        resourceId: patient.id,
        ipAddress: req.ip,
      });

      sendSuccess(res, projectPatientForActor(patient, req.user!));
    } catch (err) {
      next(err);
    }
  }
);

clinicalRouter.post(
  '/visits/:visitId/consultation',
  requirePermission(PERMISSIONS.MEDICAL_RECORD_CREATE),
  validateBody(consultationNoteSchema),
  async (req, res, next) => {
    try {
      const doctorId = req.user!.doctorId;
      if (!doctorId) throw new AppError(403, 'DOCTOR_REQUIRED', 'Only clinicians can sign consultations.');

      const visit = await prisma.patientVisit.findUnique({ where: { id: routeParam(req.params.visitId) } });
      if (!visit) throw new AppError(404, 'VISIT_NOT_FOUND', 'Visit not found.');

      const note = await prisma.$transaction(async (tx) => {
        const created = await tx.consultationNote.create({
          data: {
            visitId: visit.id,
            patientId: visit.patientId,
            doctorId,
            signedByUserId: req.user!.id,
            chiefComplaint: req.body.chiefComplaint,
            clinicalObservations: req.body.clinicalObservations,
            historySummary: req.body.historySummary ?? null,
            examinationFindings: req.body.examinationFindings ?? null,
            treatmentPlan: req.body.treatmentPlan ?? null,
            followUpDate: req.body.followUpDate ? new Date(req.body.followUpDate) : null,
            followUpInstructions: req.body.followUpInstructions ?? null,
          },
        });
        await tx.patientVisit.update({
          where: { id: visit.id },
          data: { status: 'COMPLETED', consultStartAt: visit.consultStartAt ?? new Date(), consultEndAt: new Date() },
        });
        if (visit.appointmentId) {
          await tx.appointment.update({
            where: { id: visit.appointmentId },
            data: { status: 'COMPLETED', completedAt: new Date() },
          });
        }
        await tx.medicalRecord.create({
          data: {
            patientId: visit.patientId,
            recordType: 'CONSULTATION',
            referenceId: created.id,
            title: `OPD Consultation (${visit.visitCode})`,
            summary: req.body.chiefComplaint,
            recordedById: req.user!.id,
          },
        });
        return created;
      });
      sendSuccess(res, note, 201);
    } catch (err) {
      next(err);
    }
  }
);

clinicalRouter.post(
  '/visits/:visitId/diagnoses',
  requirePermission(PERMISSIONS.PATIENT_DIAGNOSIS_EDIT),
  validateBody(diagnosisSchema),
  async (req, res, next) => {
    try {
      const doctorId = req.user!.doctorId;
      if (!doctorId) throw new AppError(403, 'DOCTOR_REQUIRED', 'Only doctors can edit diagnoses.');

      const visit = await prisma.patientVisit.findUnique({ where: { id: routeParam(req.params.visitId) } });
      if (!visit) throw new AppError(404, 'VISIT_NOT_FOUND', 'Visit not found.');

      const diag = await prisma.diagnosis.create({
        data: {
          visitId: visit.id,
          patientId: visit.patientId,
          doctorId,
          icdCode: req.body.icdCode ?? null,
          title: req.body.title,
          certainty: req.body.certainty,
          notes: req.body.notes ?? null,
          isPrimary: req.body.isPrimary,
        },
      });
      sendSuccess(res, diag, 201);
    } catch (err) {
      next(err);
    }
  }
);

clinicalRouter.post(
  '/visits/:visitId/prescriptions',
  requirePermission(PERMISSIONS.PRESCRIPTION_CREATE),
  validateBody(createPrescriptionSchema),
  async (req, res, next) => {
    try {
      const doctorId = req.user!.doctorId;
      if (!doctorId) throw new AppError(403, 'DOCTOR_REQUIRED', 'Only clinicians can issue prescriptions.');

      const visit = await prisma.patientVisit.findUnique({
        where: { id: routeParam(req.params.visitId) },
        include: { patient: { select: { userId: true } } },
      });
      if (!visit) throw new AppError(404, 'VISIT_NOT_FOUND', 'Visit not found.');

      const prescription = await prisma.prescription.create({
        data: {
          prescriptionCode: generateReferenceCode('RX'),
          visitId: visit.id,
          patientId: visit.patientId,
          doctorId,
          issuedByUserId: req.user!.id,
          generalNotes: req.body.generalNotes ?? null,
          items: {
            create: req.body.items.map((item: {
              medicineId?: string | null;
              medicineName: string;
              dosage: string;
              frequency: string;
              durationDays: number;
              route: string;
              quantityPrescribed: number;
              instructions?: string;
            }) => ({
              medicineId: item.medicineId || null,
              medicineName: item.medicineName,
              dosage: item.dosage,
              frequency: item.frequency,
              durationDays: item.durationDays,
              route: item.route,
              quantityPrescribed: item.quantityPrescribed,
              instructions: item.instructions ?? null,
            })),
          },
        },
        include: { items: true },
      });

      await dispatchNotification({
        userId: visit.patient.userId,
        patientId: visit.patientId,
        title: `Prescription Issued (${prescription.prescriptionCode})`,
        message: 'Your doctor issued a new digital prescription.',
        channels: ['IN_APP'],
      });
      sendSuccess(res, prescription, 201);
    } catch (err) {
      next(err);
    }
  }
);

clinicalRouter.post(
  '/doctor/schedules',
  requirePermission(PERMISSIONS.APPOINTMENT_EDIT),
  validateBody(doctorScheduleSchema),
  async (req, res, next) => {
    try {
      const doctorId = req.user!.doctorId;
      if (!doctorId) throw new AppError(403, 'DOCTOR_REQUIRED', 'Doctor profile required.');

      const schedule = await prisma.doctorSchedule.upsert({
        where: {
          doctorId_dayOfWeek_startTime: {
            doctorId,
            dayOfWeek: req.body.dayOfWeek,
            startTime: req.body.startTime,
          },
        },
        update: {
          endTime: req.body.endTime,
          slotDurationMins: req.body.slotDurationMins,
          maxPatientsPerSlot: req.body.maxPatientsPerSlot,
          isActive: true,
        },
        create: {
          doctorId,
          dayOfWeek: req.body.dayOfWeek,
          startTime: req.body.startTime,
          endTime: req.body.endTime,
          slotDurationMins: req.body.slotDurationMins,
          maxPatientsPerSlot: req.body.maxPatientsPerSlot,
        },
      });

      const [startH, startM] = req.body.startTime.split(':').map(Number);
      const [endH, endM] = req.body.endTime.split(':').map(Number);
      let slotsCreated = 0;
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      for (let d = 0; d < req.body.generateDaysAhead; d++) {
        const slotDate = new Date(today);
        slotDate.setDate(today.getDate() + d);
        if (slotDate.getDay() !== req.body.dayOfWeek) continue;
        let cursorMins = startH * 60 + startM;
        const endMins = endH * 60 + endM;

        while (cursorMins + req.body.slotDurationMins <= endMins) {
          const slotStart = new Date(slotDate);
          slotStart.setHours(Math.floor(cursorMins / 60), cursorMins % 60, 0, 0);
          const slotEnd = new Date(slotStart);
          slotEnd.setMinutes(slotEnd.getMinutes() + req.body.slotDurationMins);
          await prisma.appointmentSlot.upsert({
            where: { doctorId_slotStart: { doctorId, slotStart } },
            update: {},
            create: { doctorId, slotDate, slotStart, slotEnd, maxCapacity: req.body.maxPatientsPerSlot },
          });
          slotsCreated++;
          cursorMins += req.body.slotDurationMins;
        }
      }
      sendSuccess(res, { schedule, slotsCreated }, 201);
    } catch (err) {
      next(err);
    }
  }
);
