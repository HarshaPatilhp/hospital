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
import { createLabOrderSchema, enterLabResultSchema, verifyLabOrderSchema } from '../validators/schemas.js';

export const laboratoryRouter = Router();

laboratoryRouter.use(authenticate);

laboratoryRouter.get('/tests', requirePermission(PERMISSIONS.LAB_REPORT_VIEW), async (_req, res, next) => {
  try {
    const tests = await prisma.laboratoryTest.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
    sendSuccess(res, tests);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.post(
  '/tests',
  requirePermission(PERMISSIONS.LAB_REPORT_VERIFY),
  validateBody(
    z.object({
      code: z.string().trim().min(2),
      name: z.string().trim().min(2),
      category: z.string().trim().min(2),
      specimenType: z.string().trim().min(2),
      unit: z.string().optional(),
      referenceText: z.string().optional(),
      price: z.number().nonnegative(),
      turnaroundHours: z.number().int().positive().default(12),
    })
  ),
  async (req, res, next) => {
    try {
      const test = await prisma.laboratoryTest.create({ data: { ...req.body, isSampleData: false } });
      sendSuccess(res, test, 201);
    } catch (err) {
      next(err);
    }
  }
);

laboratoryRouter.get('/orders', requirePermission(PERMISSIONS.LAB_REPORT_VIEW), async (_req, res, next) => {
  try {
    const orders = await prisma.laboratoryOrder.findMany({
      include: {
        patient: { select: { id: true, uhid: true, fullName: true, gender: true } },
        doctor: { include: { user: { select: { fullName: true } } } },
        items: { include: { test: true, result: true } },
        samples: true,
        verifications: { include: { verifiedBy: { select: { fullName: true } } } },
      },
      orderBy: { orderedAt: 'desc' },
      take: 100,
    });
    sendSuccess(res, orders);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.post('/orders', requirePermission(PERMISSIONS.LAB_REPORT_CREATE), validateBody(createLabOrderSchema), async (req, res, next) => {
  try {
    const order = await prisma.laboratoryOrder.create({
      data: {
        orderCode: generateReferenceCode('LAB'),
        patientId: req.body.patientId,
        doctorId: req.user!.doctorId ?? null,
        visitId: req.body.visitId ?? null,
        admissionId: req.body.admissionId ?? null,
        priority: req.body.priority,
        status: 'SAMPLE_PENDING',
        clinicalNotes: req.body.clinicalNotes ?? null,
        items: { create: req.body.testIds.map((testId: string) => ({ testId })) },
      },
      include: { items: { include: { test: true } } },
    });
    sendSuccess(res, order, 201);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.patch(
  '/orders/:id/collect',
  requirePermission(PERMISSIONS.LAB_REPORT_ENTER_RESULT),
  validateBody(z.object({ specimenType: z.string().trim().min(2), remarks: z.string().optional() })),
  async (req, res, next) => {
    try {
      const orderId = routeParam(req.params.id);
      const updated = await prisma.$transaction(async (tx) => {
        const order = await tx.laboratoryOrder.findUnique({ where: { id: orderId } });
        if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Laboratory order not found.');

        const sample = await tx.laboratorySample.create({
          data: {
            orderId: order.id,
            sampleBarcode: generateReferenceCode('SMP'),
            specimenType: req.body.specimenType,
            status: 'COLLECTED',
            collectedById: req.user!.id,
            collectedAt: new Date(),
            remarks: req.body.remarks ?? null,
          },
        });
        await tx.laboratoryOrder.update({ where: { id: order.id }, data: { status: 'PROCESSING' } });
        return sample;
      });
      sendSuccess(res, updated, 201);
    } catch (err) {
      next(err);
    }
  }
);

laboratoryRouter.post('/orders/:id/results', requirePermission(PERMISSIONS.LAB_REPORT_ENTER_RESULT), validateBody(enterLabResultSchema), async (req, res, next) => {
  try {
    const orderId = routeParam(req.params.id);
    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.laboratoryOrder.findUnique({
        where: { id: orderId },
        include: { doctor: { include: { user: { select: { id: true } } } } },
      });
      if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Lab order not found.');

      let hasCritical = false;
      for (const entry of req.body.results) {
        if (entry.isCritical) hasCritical = true;
        await tx.laboratoryResult.upsert({
          where: { orderItemId: entry.orderItemId },
          update: {
            valueText: entry.valueText,
            numericValue: entry.numericValue ?? null,
            unit: entry.unit ?? null,
            isAbnormal: entry.isAbnormal,
            isCritical: entry.isCritical,
            remarks: entry.remarks ?? null,
            enteredById: req.user!.id,
          },
          create: {
            orderItemId: entry.orderItemId,
            valueText: entry.valueText,
            numericValue: entry.numericValue ?? null,
            unit: entry.unit ?? null,
            isAbnormal: entry.isAbnormal,
            isCritical: entry.isCritical,
            remarks: entry.remarks ?? null,
            enteredById: req.user!.id,
          },
        });
      }

      const updatedOrder = await tx.laboratoryOrder.update({
        where: { id: order.id },
        data: { status: 'UNDER_VERIFICATION' },
        include: { items: { include: { test: true, result: true } } },
      });
      return { updatedOrder, hasCritical, doctorUserId: order.doctor?.user.id };
    });

    if (result.hasCritical && result.doctorUserId) {
      await dispatchNotification({
        userId: result.doctorUserId,
        patientId: result.updatedOrder.patientId,
        title: `Critical Lab Result Flagged (${result.updatedOrder.orderCode})`,
        message: `Critical value entered for order ${result.updatedOrder.orderCode}.`,
        channels: ['IN_APP'],
      });
    }
    sendSuccess(res, result.updatedOrder);
  } catch (err) {
    next(err);
  }
});

laboratoryRouter.post('/orders/:id/verify', requirePermission(PERMISSIONS.LAB_REPORT_VERIFY), validateBody(verifyLabOrderSchema), async (req, res, next) => {
  try {
    const orderId = routeParam(req.params.id);
    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.laboratoryOrder.findUnique({
        where: { id: orderId },
        include: { patient: { select: { userId: true } }, doctor: { include: { user: { select: { id: true } } } } },
      });
      if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Laboratory order not found.');

      await tx.laboratoryVerification.create({
        data: { orderId: order.id, verifiedById: req.user!.id, decision: req.body.decision, remarks: req.body.remarks ?? null },
      });

      const nextStatus = req.body.decision === 'VERIFIED' ? 'PUBLISHED' : 'SAMPLE_PENDING';
      const updated = await tx.laboratoryOrder.update({
        where: { id: order.id },
        data: { status: nextStatus, publishedAt: req.body.decision === 'VERIFIED' ? new Date() : null },
      });
      return { updated, patientUserId: order.patient.userId, doctorUserId: order.doctor?.user.id };
    });

    if (req.body.decision === 'VERIFIED') {
      await dispatchNotification({
        userId: result.patientUserId,
        patientId: result.updated.patientId,
        title: `Laboratory Report Available (${result.updated.orderCode})`,
        message: 'Your verified laboratory report is now available inside your Patient Portal.',
        channels: ['IN_APP', 'SMS'],
      });
      if (result.doctorUserId) {
        await dispatchNotification({
          userId: result.doctorUserId,
          patientId: result.updated.patientId,
          title: `Lab Report Verified (${result.updated.orderCode})`,
          message: `Order ${result.updated.orderCode} has been verified and published.`,
          channels: ['IN_APP'],
        });
      }
    }

    await recordAudit({
      actorId: req.user!.id,
      actorRole: req.user!.roles[0],
      action: `LAB_REPORT_${req.body.decision}`,
      resourceType: 'LaboratoryOrder',
      resourceId: orderId,
      ipAddress: req.ip,
    });
    sendSuccess(res, result.updated);
  } catch (err) {
    next(err);
  }
});
