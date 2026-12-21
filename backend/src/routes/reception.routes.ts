import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { dispatchNotification } from '../services/integrations.service.js';
import { PERMISSIONS } from '../types/rbac.js';
import { AppError, routeParam, sendSuccess } from '../utils/apiResponse.js';
import { recordAudit } from '../utils/audit.js';
import { generateReferenceCode } from '../utils/codes.js';
import { projectPatientForActor, userHasPerm } from '../utils/fieldProjection.js';
import { walkInRegistrationSchema } from '../validators/schemas.js';

export const receptionRouter = Router();

receptionRouter.use(authenticate);

receptionRouter.get('/search', requirePermission(PERMISSIONS.PATIENT_VIEW), async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) return sendSuccess(res, { patients: [], appointments: [] });

    const canSeePhone = userHasPerm(req.user!, PERMISSIONS.PATIENT_PHONE_VIEW);
    const [rawPatients, appointments] = await Promise.all([
      prisma.patient.findMany({
        where: {
          deletedAt: null,
          OR: [
            { uhid: { contains: q, mode: 'insensitive' } },
            { fullName: { contains: q, mode: 'insensitive' } },
            ...(canSeePhone ? [{ phone: { contains: q } }] : []),
          ],
        },
        take: 15,
      }),
      prisma.appointment.findMany({
        where: {
          OR: [
            { appointmentCode: { contains: q, mode: 'insensitive' } },
            { patient: { fullName: { contains: q, mode: 'insensitive' } } },
            ...(canSeePhone ? [{ patient: { phone: { contains: q } } }] : []),
          ],
        },
        select: {
          id: true,
          appointmentCode: true,
          scheduledStart: true,
          status: true,
          appointmentType: true,
          patient: { select: { id: true, uhid: true, fullName: true, ...(canSeePhone ? { phone: true } : {}) } },
          doctor: { select: { id: true, consultationFee: true, user: { select: { fullName: true } } } },
          department: { select: { id: true, name: true } },
        },
        orderBy: { scheduledStart: 'desc' },
        take: 15,
      }),
    ]);

    const patients = rawPatients.map((p) => projectPatientForActor(p, req.user!));
    sendSuccess(res, { patients, appointments });
  } catch (err) {
    next(err);
  }
});

receptionRouter.post(
  '/patients',
  requirePermission(PERMISSIONS.PATIENT_CREATE),
  validateBody(
    z.object({
      fullName: z.string().trim().min(2),
      phone: z.string().trim().regex(/^[0-9+\-\s]{8,15}$/),
      email: z.string().trim().email().optional().or(z.literal('')),
      gender: z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).default('PREFER_NOT_TO_SAY'),
      dateOfBirth: z.string().optional(),
      bloodGroup: z.string().optional(),
      address: z.string().optional(),
      emergencyContactName: z.string().optional(),
      emergencyContactPhone: z.string().optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const dup = await prisma.patient.findFirst({
        where: { phone: req.body.phone, fullName: { equals: req.body.fullName, mode: 'insensitive' }, deletedAt: null },
      });
      if (dup) throw new AppError(409, 'DUPLICATE_PATIENT_DETECTED', `Matching patient exists (${dup.uhid}).`);

      const patient = await prisma.patient.create({
        data: {
          uhid: generateReferenceCode('KSH'),
          fullName: req.body.fullName,
          phone: req.body.phone,
          email: req.body.email || null,
          gender: req.body.gender,
          dateOfBirth: req.body.dateOfBirth ? new Date(req.body.dateOfBirth) : null,
          bloodGroup: req.body.bloodGroup ?? null,
          address: req.body.address ?? null,
          ...(req.body.emergencyContactName && req.body.emergencyContactPhone
            ? {
                contacts: {
                  create: {
                    name: req.body.emergencyContactName,
                    relationship: 'Emergency Contact',
                    phone: req.body.emergencyContactPhone,
                    isPrimary: true,
                  },
                },
              }
            : {}),
        },
      });

      await recordAudit({
        actorId: req.user!.id,
        actorRole: req.user!.roles[0],
        action: 'FRONTDESK_PATIENT_REGISTERED',
        resourceType: 'Patient',
        resourceId: patient.id,
        ipAddress: req.ip,
      });

      sendSuccess(res, projectPatientForActor(patient, req.user!), 201);
    } catch (err) {
      next(err);
    }
  }
);

receptionRouter.post(
  '/check-in/:appointmentId',
  requirePermission(PERMISSIONS.APPOINTMENT_CHECKIN),
  async (req, res, next) => {
    try {
      const result = await prisma.$transaction(async (tx) => {
        const appt = await tx.appointment.findUnique({
          where: { id: routeParam(req.params.appointmentId) },
          include: { patient: { select: { id: true, userId: true } } },
        });
        if (!appt) throw new AppError(404, 'APPOINTMENT_NOT_FOUND', 'Appointment not found.');
        const existingVisit = await tx.patientVisit.findUnique({ where: { appointmentId: appt.id } });
        if (existingVisit) throw new AppError(409, 'ALREADY_CHECKED_IN', 'Already checked in.');

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const countToday = await tx.patientVisit.count({ where: { doctorId: appt.doctorId, queueDate: today } });

        const visit = await tx.patientVisit.create({
          data: {
            visitCode: generateReferenceCode('OPD'),
            appointmentId: appt.id,
            patientId: appt.patientId,
            doctorId: appt.doctorId,
            departmentId: appt.departmentId,
            tokenNumber: countToday + 1,
            queueDate: today,
            status: 'WAITING',
            visitType: appt.appointmentType,
          },
        });
        await tx.appointment.update({
          where: { id: appt.id },
          data: { status: 'WAITING', checkedInAt: new Date() },
        });
        return { visit, patientUserId: appt.patient.userId };
      });

      await dispatchNotification({
        userId: result.patientUserId,
        patientId: result.visit.patientId,
        title: `Checked In — Token #${result.visit.tokenNumber}`,
        message: `Your OPD queue token is #${result.visit.tokenNumber}.`,
        channels: ['IN_APP'],
      });
      sendSuccess(res, result.visit, 201);
    } catch (err) {
      next(err);
    }
  }
);

receptionRouter.post(
  '/walk-in',
  requirePermission(PERMISSIONS.APPOINTMENT_CREATE),
  validateBody(walkInRegistrationSchema),
  async (req, res, next) => {
    try {
      const doctor = await prisma.doctor.findUnique({ where: { id: req.body.doctorId } });
      if (!doctor) throw new AppError(404, 'DOCTOR_NOT_FOUND', 'Doctor not found.');

      const result = await prisma.$transaction(async (tx) => {
        let patientId = req.body.patientId;
        if (!patientId) {
          if (!req.body.patientInput) throw new AppError(400, 'PATIENT_REQUIRED', 'Patient input required.');
          const createdPt = await tx.patient.create({
            data: {
              uhid: generateReferenceCode('KSH'),
              fullName: req.body.patientInput.fullName,
              phone: req.body.patientInput.phone,
              gender: req.body.patientInput.gender,
              dateOfBirth: req.body.patientInput.dateOfBirth ? new Date(req.body.patientInput.dateOfBirth) : null,
              address: req.body.patientInput.address ?? null,
            },
          });
          patientId = createdPt.id;
        }

        const now = new Date();
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const appt = await tx.appointment.create({
          data: {
            appointmentCode: generateReferenceCode('WLK'),
            patientId,
            doctorId: doctor.id,
            departmentId: doctor.departmentId,
            scheduledStart: now,
            scheduledEnd: new Date(now.getTime() + 15 * 60000),
            appointmentType: 'WALK_IN',
            status: 'WAITING',
            chiefComplaint: req.body.chiefComplaint ?? null,
            isWalkIn: true,
            bookedByUserId: req.user!.id,
            checkedInAt: now,
          },
        });

        const countToday = await tx.patientVisit.count({ where: { doctorId: doctor.id, queueDate: today } });
        const visit = await tx.patientVisit.create({
          data: {
            visitCode: generateReferenceCode('OPD'),
            appointmentId: appt.id,
            patientId,
            doctorId: doctor.id,
            departmentId: doctor.departmentId,
            tokenNumber: countToday + 1,
            queueDate: today,
            status: 'WAITING',
            visitType: 'WALK_IN',
          },
        });

        const fee = Number(doctor.consultationFee);
        const invoice = await tx.invoice.create({
          data: {
            invoiceNumber: generateReferenceCode('INV'),
            patientId,
            visitId: visit.id,
            status: req.body.consultationFeePaid ? 'PAID' : 'ISSUED',
            subtotal: fee,
            totalAmount: fee,
            paidAmount: req.body.consultationFeePaid ? fee : 0,
            balanceDue: req.body.consultationFeePaid ? 0 : fee,
            issuedAt: now,
            finalizedAt: now,
            items: {
              create: {
                category: 'CONSULTATION',
                description: 'OPD Consultation Fee',
                quantity: 1,
                unitPrice: fee,
                lineTotal: fee,
                referenceId: visit.id,
              },
            },
            ...(req.body.consultationFeePaid
              ? {
                  payments: {
                    create: {
                      paymentCode: generateReferenceCode('PAY'),
                      amount: fee,
                      method: req.body.paymentMethod,
                      status: 'SUCCESS',
                      receivedById: req.user!.id,
                    },
                  },
                }
              : {}),
          },
        });

        return { appointment: appt, visit, invoice };
      });
      sendSuccess(res, result, 201);
    } catch (err) {
      next(err);
    }
  }
);

receptionRouter.get('/queue', requirePermission(PERMISSIONS.APPOINTMENT_VIEW_ALL), async (_req, res, next) => {
  try {
    const queue = await prisma.patientVisit.findMany({
      where: { status: { in: ['REGISTERED', 'WAITING', 'IN_CONSULTATION'] } },
      select: {
        id: true,
        visitCode: true,
        tokenNumber: true,
        status: true,
        visitType: true,
        checkedInAt: true,
        patient: { select: { id: true, uhid: true, fullName: true } },
        doctor: { select: { id: true, user: { select: { fullName: true } } } },
        department: { select: { id: true, name: true } },
      },
      orderBy: { checkedInAt: 'asc' },
      take: 100,
    });
    sendSuccess(res, queue);
  } catch (err) {
    next(err);
  }
});

receptionRouter.get('/doctor-availability', requirePermission(PERMISSIONS.APPOINTMENT_VIEW_ALL), async (_req, res, next) => {
  try {
    const doctors = await prisma.doctor.findMany({
      where: { isActive: true, deletedAt: null },
      select: {
        id: true,
        specialization: true,
        consultationFee: true,
        isAvailableForOpd: true,
        user: { select: { fullName: true } },
        department: { select: { id: true, name: true } },
        slots: { where: { isBlocked: false, slotStart: { gte: new Date() } }, orderBy: { slotStart: 'asc' }, take: 5 },
      },
    });
    sendSuccess(res, doctors);
  } catch (err) {
    next(err);
  }
});
