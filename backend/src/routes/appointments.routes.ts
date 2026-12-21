import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate, requireAnyPermission, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { dispatchNotification } from '../services/integrations.service.js';
import { PERMISSIONS, ROLE_CODES } from '../types/rbac.js';
import { AppError, routeParam, sendSuccess } from '../utils/apiResponse.js';
import { recordAudit } from '../utils/audit.js';
import { generateReferenceCode } from '../utils/codes.js';
import { userHasPerm } from '../utils/fieldProjection.js';
import {
  bookAppointmentSchema,
  cancelAppointmentSchema,
  rescheduleAppointmentSchema,
} from '../validators/schemas.js';

export const appointmentsRouter = Router();

appointmentsRouter.get('/slots', async (req, res, next) => {
  try {
    const doctorId = typeof req.query.doctorId === 'string' ? req.query.doctorId : undefined;
    const dateStr = typeof req.query.date === 'string' ? req.query.date : undefined;

    let dateFilter: { gte?: Date; lte?: Date } = { gte: new Date() };
    if (dateStr) {
      dateFilter = {
        gte: new Date(`${dateStr}T00:00:00.000Z`),
        lte: new Date(`${dateStr}T23:59:59.999Z`),
      };
    }

    const slots = await prisma.appointmentSlot.findMany({
      where: {
        ...(doctorId ? { doctorId } : {}),
        isBlocked: false,
        slotStart: dateFilter,
      },
      include: {
        doctor: {
          include: {
            user: { select: { fullName: true } },
            department: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { slotStart: 'asc' },
      take: 100,
    });
    sendSuccess(res, slots.filter((s) => s.bookedCount < s.maxCapacity));
  } catch (err) {
    next(err);
  }
});

appointmentsRouter.use(authenticate);

appointmentsRouter.get(
  '/',
  requireAnyPermission(PERMISSIONS.APPOINTMENT_VIEW, PERMISSIONS.APPOINTMENT_VIEW_ALL),
  async (req, res, next) => {
    try {
      const actor = req.user!;
      const where: Record<string, unknown> = {};

      if (actor.roles.includes(ROLE_CODES.PATIENT) && !userHasPerm(actor, PERMISSIONS.APPOINTMENT_VIEW_ALL)) {
        where.patientId = actor.patientId;
      } else if (actor.roles.includes(ROLE_CODES.DOCTOR) && !userHasPerm(actor, PERMISSIONS.APPOINTMENT_VIEW_ALL)) {
        where.doctorId = actor.doctorId;
      }

      if (typeof req.query.status === 'string' && req.query.status) {
        where.status = req.query.status;
      }

      const showPhone = userHasPerm(actor, PERMISSIONS.PATIENT_PHONE_VIEW) || actor.roles.includes(ROLE_CODES.PATIENT);

      const appointments = await prisma.appointment.findMany({
        where,
        include: {
          patient: {
            select: {
              id: true,
              uhid: true,
              fullName: true,
              ...(showPhone ? { phone: true } : {}),
            },
          },
          dependent: { select: { id: true, fullName: true, relationship: true } },
          doctor: {
            include: {
              user: { select: { fullName: true } },
              department: { select: { id: true, name: true } },
              branch: { select: { id: true, code: true, name: true, city: true } },
            },
          },
          department: { select: { id: true, name: true } },
          branch: { select: { id: true, code: true, name: true, city: true } },
          visit: { select: { id: true, visitCode: true, tokenNumber: true, status: true } },
        },
        orderBy: { scheduledStart: 'desc' },
        take: 100,
      });

      sendSuccess(res, appointments);
    } catch (err) {
      next(err);
    }
  }
);

appointmentsRouter.post(
  '/',
  requirePermission(PERMISSIONS.APPOINTMENT_CREATE),
  validateBody(bookAppointmentSchema),
  async (req, res, next) => {
    try {
      const actor = req.user!;
      const targetPatientId =
        userHasPerm(actor, PERMISSIONS.APPOINTMENT_VIEW_ALL) && req.body.patientId
          ? req.body.patientId
          : actor.patientId;

      if (!targetPatientId) {
        throw new AppError(400, 'PATIENT_REQUIRED', 'Patient identifier is required.');
      }

      if (req.body.dependentId) {
        const dep = await prisma.patientDependent.findFirst({
          where: { id: req.body.dependentId, patientId: targetPatientId },
        });
        if (!dep) throw new AppError(403, 'INVALID_DEPENDENT', 'Dependent does not belong to patient.');
      }

      const created = await prisma.$transaction(async (tx) => {
        const slot = await tx.appointmentSlot.findUnique({
          where: { id: req.body.slotId },
          include: { doctor: true },
        });
        if (!slot || slot.doctorId !== req.body.doctorId) {
          throw new AppError(404, 'SLOT_NOT_FOUND', 'Selected appointment slot not found.');
        }

        if (req.body.appointmentType === 'TELECONSULT' && !slot.doctor.supportsVideoConsult) {
          throw new AppError(400, 'VIDEO_CONSULT_UNAVAILABLE', 'Selected doctor does not accept video consultations.');
        }

        const reserved = await tx.appointmentSlot.updateMany({
          where: { id: slot.id, isBlocked: false, bookedCount: { lt: slot.maxCapacity } },
          data: { bookedCount: { increment: 1 } },
        });
        if (reserved.count === 0) {
          throw new AppError(409, 'SLOT_UNAVAILABLE', 'Selected time slot is already booked.');
        }

        const conflict = await tx.appointment.findFirst({
          where: {
            patientId: targetPatientId,
            scheduledStart: slot.slotStart,
            status: { notIn: ['CANCELLED', 'NO_SHOW'] },
          },
        });
        if (conflict) {
          throw new AppError(409, 'PATIENT_TIME_CONFLICT', 'Patient already has an appointment at this time.');
        }

        return tx.appointment.create({
          data: {
            appointmentCode: generateReferenceCode('APT'),
            patientId: targetPatientId,
            dependentId: req.body.dependentId ?? null,
            doctorId: slot.doctorId,
            departmentId: slot.doctor.departmentId,
            branchId: req.body.branchId ?? slot.doctor.branchId ?? null,
            slotId: slot.id,
            scheduledStart: slot.slotStart,
            scheduledEnd: slot.slotEnd,
            appointmentType: req.body.appointmentType,
            status: 'CONFIRMED',
            chiefComplaint: req.body.chiefComplaint ?? null,
            notes: req.body.notes ?? null,
            bookedByUserId: actor.id,
          },
          include: {
            patient: { select: { id: true, uhid: true, fullName: true, userId: true } },
            doctor: { include: { user: { select: { fullName: true } } } },
            department: { select: { name: true } },
            branch: { select: { id: true, code: true, name: true, city: true } },
          },
        });
      });

      await dispatchNotification({
        userId: created.patient.userId,
        patientId: created.patientId,
        title: `Appointment Confirmed (${created.appointmentCode})`,
        message: `Your appointment with ${created.doctor.user.fullName} is confirmed for ${created.scheduledStart.toISOString()}.`,
        channels: ['IN_APP', 'SMS', 'EMAIL'],
      });

      await recordAudit({
        actorId: actor.id,
        actorRole: actor.roles[0],
        action: 'APPOINTMENT_BOOKED',
        resourceType: 'Appointment',
        resourceId: created.id,
        ipAddress: req.ip,
      });

      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

appointmentsRouter.patch(
  '/:id/reschedule',
  requireAnyPermission(PERMISSIONS.APPOINTMENT_CREATE, PERMISSIONS.APPOINTMENT_EDIT),
  validateBody(rescheduleAppointmentSchema),
  async (req, res, next) => {
    try {
      const actor = req.user!;
      const id = routeParam(req.params.id);
      const updated = await prisma.$transaction(async (tx) => {
        const current = await tx.appointment.findUnique({ where: { id } });
        if (!current) throw new AppError(404, 'APPOINTMENT_NOT_FOUND', 'Appointment not found.');

        if (
          actor.roles.includes(ROLE_CODES.PATIENT) &&
          !userHasPerm(actor, PERMISSIONS.APPOINTMENT_EDIT) &&
          current.patientId !== actor.patientId
        ) {
          throw new AppError(403, 'FORBIDDEN', 'Cannot reschedule another patient appointment.');
        }

        const newSlot = await tx.appointmentSlot.findUnique({
          where: { id: req.body.newSlotId },
          include: { doctor: true },
        });
        if (!newSlot) throw new AppError(404, 'SLOT_NOT_FOUND', 'New slot not found.');

        const reserved = await tx.appointmentSlot.updateMany({
          where: { id: newSlot.id, isBlocked: false, bookedCount: { lt: newSlot.maxCapacity } },
          data: { bookedCount: { increment: 1 } },
        });
        if (reserved.count === 0) throw new AppError(409, 'SLOT_UNAVAILABLE', 'New slot unavailable.');

        if (current.slotId) {
          await tx.appointmentSlot.updateMany({
            where: { id: current.slotId, bookedCount: { gt: 0 } },
            data: { bookedCount: { decrement: 1 } },
          });
        }

        return tx.appointment.update({
          where: { id: current.id },
          data: {
            slotId: newSlot.id,
            doctorId: newSlot.doctorId,
            departmentId: newSlot.doctor.departmentId,
            scheduledStart: newSlot.slotStart,
            scheduledEnd: newSlot.slotEnd,
            status: 'CONFIRMED',
          },
        });
      });

      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);

appointmentsRouter.patch(
  '/:id/cancel',
  requirePermission(PERMISSIONS.APPOINTMENT_CANCEL),
  validateBody(cancelAppointmentSchema),
  async (req, res, next) => {
    try {
      const actor = req.user!;
      const id = routeParam(req.params.id);
      const cancelled = await prisma.$transaction(async (tx) => {
        const current = await tx.appointment.findUnique({ where: { id } });
        if (!current) throw new AppError(404, 'APPOINTMENT_NOT_FOUND', 'Appointment not found.');

        if (
          actor.roles.includes(ROLE_CODES.PATIENT) &&
          !userHasPerm(actor, PERMISSIONS.APPOINTMENT_VIEW_ALL) &&
          current.patientId !== actor.patientId
        ) {
          throw new AppError(403, 'FORBIDDEN', 'Cannot cancel another patient appointment.');
        }

        if (current.slotId) {
          await tx.appointmentSlot.updateMany({
            where: { id: current.slotId, bookedCount: { gt: 0 } },
            data: { bookedCount: { decrement: 1 } },
          });
        }

        return tx.appointment.update({
          where: { id: current.id },
          data: { status: 'CANCELLED', cancellationReason: req.body.reason },
        });
      });
      sendSuccess(res, cancelled);
    } catch (err) {
      next(err);
    }
  }
);

appointmentsRouter.patch(
  '/:id/status',
  requirePermission(PERMISSIONS.APPOINTMENT_EDIT),
  validateBody(
    z.object({
      status: z.enum([
        'PENDING',
        'CONFIRMED',
        'CHECKED_IN',
        'WAITING',
        'IN_CONSULTATION',
        'COMPLETED',
        'CANCELLED',
        'NO_SHOW',
      ]),
    })
  ),
  async (req, res, next) => {
    try {
      const updated = await prisma.appointment.update({
        where: { id: routeParam(req.params.id) },
        data: {
          status: req.body.status,
          ...(req.body.status === 'COMPLETED' ? { completedAt: new Date() } : {}),
        },
      });
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);
