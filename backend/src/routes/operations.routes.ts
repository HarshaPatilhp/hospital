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
import { createAdmissionSchema, dischargeSchema, transferBedSchema } from '../validators/schemas.js';

export const operationsRouter = Router();

operationsRouter.use(authenticate);

operationsRouter.get('/wards', requirePermission(PERMISSIONS.WARD_VIEW), async (_req, res, next) => {
  try {
    const wards = await prisma.ward.findMany({
      where: { isActive: true },
      include: {
        department: { select: { id: true, name: true } },
        beds: {
          include: {
            assignments: {
              where: { releasedAt: null },
              include: {
                admission: {
                  select: {
                    id: true,
                    admissionCode: true,
                    patient: { select: { id: true, uhid: true, fullName: true } },
                  },
                },
              },
            },
          },
          orderBy: { bedCode: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });
    sendSuccess(res, wards);
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/wards',
  requirePermission(PERMISSIONS.WARD_MANAGE),
  validateBody(
    z.object({
      code: z.string().trim().min(2),
      name: z.string().trim().min(2),
      wardType: z.enum(['GENERAL', 'SEMI_PRIVATE', 'PRIVATE', 'ICU', 'NICU', 'PEDIATRICS', 'MATERNITY', 'SURGICAL', 'EMERGENCY']),
      floor: z.string().trim().min(1),
      dailyBedRate: z.number().nonnegative(),
      departmentId: z.string().optional().nullable(),
    })
  ),
  async (req, res, next) => {
    try {
      const ward = await prisma.ward.create({ data: req.body });
      sendSuccess(res, ward, 201);
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/beds',
  requirePermission(PERMISSIONS.WARD_MANAGE),
  validateBody(z.object({ wardId: z.string().min(1), bedCode: z.string().trim().min(2) })),
  async (req, res, next) => {
    try {
      const bed = await prisma.bed.create({ data: { wardId: req.body.wardId, bedCode: req.body.bedCode, status: 'AVAILABLE' } });
      sendSuccess(res, bed, 201);
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.get('/admissions', requirePermission(PERMISSIONS.WARD_VIEW), async (_req, res, next) => {
  try {
    const admissions = await prisma.admission.findMany({
      include: {
        patient: { select: { id: true, uhid: true, fullName: true, gender: true } },
        attendingDoctor: { include: { user: { select: { fullName: true } } } },
        department: { select: { id: true, name: true } },
        bedAssignments: { include: { bed: { include: { ward: true } } }, orderBy: { assignedAt: 'desc' } },
        dischargeSummary: true,
      },
      orderBy: { admittedAt: 'desc' },
      take: 100,
    });
    sendSuccess(res, admissions);
  } catch (err) {
    next(err);
  }
});

operationsRouter.post(
  '/admissions',
  requirePermission(PERMISSIONS.ADMISSION_CREATE),
  validateBody(createAdmissionSchema),
  async (req, res, next) => {
    try {
      const created = await prisma.$transaction(async (tx) => {
        const claimed = await tx.bed.updateMany({
          where: { id: req.body.bedId, status: 'AVAILABLE' },
          data: { status: 'OCCUPIED' },
        });
        if (claimed.count === 0) throw new AppError(409, 'BED_UNAVAILABLE', 'Selected bed is unavailable.');

        const admission = await tx.admission.create({
          data: {
            admissionCode: generateReferenceCode('IPD'),
            patientId: req.body.patientId,
            attendingDoctorId: req.body.attendingDoctorId,
            departmentId: req.body.departmentId,
            admissionReason: req.body.admissionReason,
            status: 'ADMITTED',
          },
          include: { patient: { select: { userId: true } } },
        });
        await tx.bedAssignment.create({
          data: { admissionId: admission.id, bedId: req.body.bedId, assignedById: req.user!.id },
        });
        return admission;
      });

      await dispatchNotification({
        userId: created.patient.userId,
        patientId: created.patientId,
        title: `IPD Admission Confirmed (${created.admissionCode})`,
        message: 'Inpatient admission and bed allocation confirmed.',
        channels: ['IN_APP'],
      });
      await recordAudit({
        actorId: req.user!.id,
        actorRole: req.user!.roles[0],
        action: 'PATIENT_ADMITTED',
        resourceType: 'Admission',
        resourceId: created.id,
        ipAddress: req.ip,
      });
      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.patch(
  '/admissions/:id/transfer',
  requirePermission(PERMISSIONS.ADMISSION_CREATE),
  validateBody(transferBedSchema),
  async (req, res, next) => {
    try {
      const id = routeParam(req.params.id);
      const assignment = await prisma.$transaction(async (tx) => {
        const admission = await tx.admission.findUnique({ where: { id } });
        if (!admission || admission.status === 'DISCHARGED') {
          throw new AppError(400, 'INVALID_ADMISSION', 'Active admission required.');
        }
        const claimed = await tx.bed.updateMany({
          where: { id: req.body.targetBedId, status: 'AVAILABLE' },
          data: { status: 'OCCUPIED' },
        });
        if (claimed.count === 0) throw new AppError(409, 'BED_UNAVAILABLE', 'Target bed is not available.');

        const currentAssignments = await tx.bedAssignment.findMany({ where: { admissionId: admission.id, releasedAt: null } });
        for (const cur of currentAssignments) {
          await tx.bedAssignment.update({ where: { id: cur.id }, data: { releasedAt: new Date(), transferNote: req.body.transferNote } });
          await tx.bed.update({ where: { id: cur.bedId }, data: { status: 'AVAILABLE' } });
        }
        await tx.admission.update({ where: { id: admission.id }, data: { status: 'TRANSFERRED' } });
        return tx.bedAssignment.create({
          data: { admissionId: admission.id, bedId: req.body.targetBedId, transferNote: req.body.transferNote, assignedById: req.user!.id },
        });
      });
      sendSuccess(res, assignment);
    } catch (err) {
      next(err);
    }
  }
);

operationsRouter.post(
  '/admissions/:id/discharge',
  requirePermission(PERMISSIONS.ADMISSION_DISCHARGE),
  validateBody(dischargeSchema),
  async (req, res, next) => {
    try {
      const id = routeParam(req.params.id);
      const result = await prisma.$transaction(async (tx) => {
        const admission = await tx.admission.findUnique({
          where: { id },
          include: {
            patient: { select: { userId: true } },
            bedAssignments: { where: { releasedAt: null }, include: { bed: { include: { ward: true } } } },
          },
        });
        if (!admission || admission.status === 'DISCHARGED') {
          throw new AppError(400, 'ALREADY_DISCHARGED', 'Admission not found or already discharged.');
        }

        const dischargedAt = new Date();
        const stayDays = Math.max(1, Math.ceil((dischargedAt.getTime() - admission.admittedAt.getTime()) / (1000 * 60 * 60 * 24)));

        const summary = await tx.dischargeSummary.create({
          data: {
            admissionId: admission.id,
            clinicalSummary: req.body.clinicalSummary,
            proceduresPerformed: req.body.proceduresPerformed ?? null,
            conditionAtDischarge: req.body.conditionAtDischarge,
            medicationsAdvice: req.body.medicationsAdvice,
            followUpInstructions: req.body.followUpInstructions,
            signedByDoctorId: req.user!.doctorId ?? admission.attendingDoctorId,
            dischargedAt,
          },
        });

        let bedChargeTotal = 0;
        let bedRate = 1500;
        for (const activeBed of admission.bedAssignments) {
          bedRate = Number(activeBed.bed.ward.dailyBedRate);
          bedChargeTotal = stayDays * bedRate;
          await tx.bedAssignment.update({ where: { id: activeBed.id }, data: { releasedAt: dischargedAt } });
          await tx.bed.update({ where: { id: activeBed.bedId }, data: { status: 'AVAILABLE' } });
        }

        await tx.admission.update({ where: { id: admission.id }, data: { status: 'DISCHARGED', dischargedAt } });

        const invoice = await tx.invoice.create({
          data: {
            invoiceNumber: generateReferenceCode('INV'),
            patientId: admission.patientId,
            admissionId: admission.id,
            status: 'ISSUED',
            subtotal: bedChargeTotal,
            totalAmount: bedChargeTotal,
            balanceDue: bedChargeTotal,
            issuedAt: dischargedAt,
            finalizedAt: dischargedAt,
            notes: `IPD Room & Bed Charges (${stayDays} day(s))`,
            items: {
              create: {
                category: 'ROOM_BED',
                description: `IPD Ward & Bed Charges (${stayDays} day(s))`,
                quantity: stayDays,
                unitPrice: bedRate,
                lineTotal: bedChargeTotal,
                referenceId: admission.id,
              },
            },
          },
        });

        return { summary, invoice, patientUserId: admission.patient.userId, patientId: admission.patientId, admissionCode: admission.admissionCode };
      });

      await dispatchNotification({
        userId: result.patientUserId,
        patientId: result.patientId,
        title: `Discharge Completed (${result.admissionCode})`,
        message: 'Your discharge summary and itemized invoice are available in the Patient Portal.',
        channels: ['IN_APP'],
      });
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
);
