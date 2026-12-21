import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { PERMISSIONS } from '../types/rbac.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { recordAudit } from '../utils/audit.js';
import { generateReferenceCode } from '../utils/codes.js';
import { medicineBatchIntakeSchema, pharmacyDispenseSchema } from '../validators/schemas.js';

export const pharmacyRouter = Router();

pharmacyRouter.use(authenticate);

pharmacyRouter.get('/medicines', requirePermission(PERMISSIONS.PHARMACY_VIEW), async (_req, res, next) => {
  try {
    const threshold = new Date();
    threshold.setDate(threshold.getDate() + 90);

    const medicines = await prisma.medicineCatalog.findMany({
      where: { isActive: true },
      include: {
        inventory: true,
        batches: {
          where: { quantityAvailable: { gt: 0 } },
          orderBy: { expiryDate: 'asc' },
          include: { supplier: { select: { name: true } } },
        },
      },
      orderBy: { brandName: 'asc' },
    });

    const enriched = medicines.map((m) => {
      const totalAvailable = m.inventory?.totalAvailable ?? 0;
      return {
        ...m,
        totalAvailable,
        isLowStock: totalAvailable <= m.reorderLevel,
        expiringSoonCount: m.batches.filter((b) => b.expiryDate <= threshold).length,
      };
    });
    sendSuccess(res, enriched);
  } catch (err) {
    next(err);
  }
});

pharmacyRouter.post(
  '/medicines',
  requirePermission(PERMISSIONS.PHARMACY_MANAGE),
  validateBody(
    z.object({
      sku: z.string().trim().min(2),
      genericName: z.string().trim().min(2),
      brandName: z.string().trim().min(2),
      formulation: z.string().trim().min(2),
      strength: z.string().trim().min(1),
      requiresPrescription: z.boolean().default(true),
      reorderLevel: z.number().int().min(0).default(20),
      defaultSellingPrice: z.number().positive(),
    })
  ),
  async (req, res, next) => {
    try {
      const med = await prisma.medicineCatalog.create({
        data: { ...req.body, isSampleData: false, inventory: { create: { totalAvailable: 0 } } },
      });
      sendSuccess(res, med, 201);
    } catch (err) {
      next(err);
    }
  }
);

pharmacyRouter.get('/suppliers', requirePermission(PERMISSIONS.PHARMACY_VIEW), async (_req, res, next) => {
  try {
    const suppliers = await prisma.supplier.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
    sendSuccess(res, suppliers);
  } catch (err) {
    next(err);
  }
});

pharmacyRouter.post('/batches', requirePermission(PERMISSIONS.PHARMACY_MANAGE), validateBody(medicineBatchIntakeSchema), async (req, res, next) => {
  try {
    const batch = await prisma.$transaction(async (tx) => {
      const created = await tx.medicineBatch.create({
        data: {
          medicineId: req.body.medicineId,
          supplierId: req.body.supplierId ?? null,
          batchNumber: req.body.batchNumber,
          expiryDate: new Date(req.body.expiryDate),
          quantityReceived: req.body.quantityReceived,
          quantityAvailable: req.body.quantityReceived,
          purchasePrice: req.body.purchasePrice,
          sellingPrice: req.body.sellingPrice,
        },
      });
      await tx.pharmacyInventory.upsert({
        where: { medicineId: req.body.medicineId },
        update: { totalAvailable: { increment: req.body.quantityReceived }, lastRestockedAt: new Date() },
        create: { medicineId: req.body.medicineId, totalAvailable: req.body.quantityReceived, lastRestockedAt: new Date() },
      });
      await tx.stockMovement.create({
        data: {
          medicineId: req.body.medicineId,
          batchId: created.id,
          movementType: 'PURCHASE',
          quantityDelta: req.body.quantityReceived,
          reason: `Batch intake ${req.body.batchNumber}`,
          actorId: req.user!.id,
        },
      });
      return created;
    });
    sendSuccess(res, batch, 201);
  } catch (err) {
    next(err);
  }
});

pharmacyRouter.get('/prescriptions', requirePermission(PERMISSIONS.PHARMACY_VIEW), async (_req, res, next) => {
  try {
    const prescriptions = await prisma.prescription.findMany({
      include: {
        patient: { select: { id: true, uhid: true, fullName: true } },
        doctor: { include: { user: { select: { fullName: true } } } },
        items: { include: { medicine: true } },
        dispenses: true,
      },
      orderBy: { issuedAt: 'desc' },
      take: 100,
    });
    sendSuccess(res, prescriptions);
  } catch (err) {
    next(err);
  }
});

pharmacyRouter.post('/dispense', requirePermission(PERMISSIONS.PHARMACY_DISPENSE), validateBody(pharmacyDispenseSchema), async (req, res, next) => {
  try {
    const result = await prisma.$transaction(async (tx) => {
      const prescription = await tx.prescription.findUnique({
        where: { id: req.body.prescriptionId },
        include: { items: true },
      });
      if (!prescription || prescription.status === 'CANCELLED') {
        throw new AppError(403, 'UNAUTHORIZED_PRESCRIPTION', 'Dispensing requires an active prescription.');
      }

      const now = new Date();
      let totalAmount = 0;
      const dispenseItemsData: {
        prescriptionItemId: string;
        medicineId: string;
        batchId: string;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
      }[] = [];

      for (const reqItem of req.body.items) {
        const rxItem = prescription.items.find((i) => i.id === reqItem.prescriptionItemId);
        if (!rxItem) throw new AppError(400, 'INVALID_RX_ITEM', 'Item does not match prescription.');
        if (rxItem.quantityDispensed + reqItem.quantity > rxItem.quantityPrescribed) {
          throw new AppError(400, 'EXCEEDS_PRESCRIBED_QTY', `Exceeds prescribed limit for ${rxItem.medicineName}.`);
        }

        const batches = await tx.medicineBatch.findMany({
          where: { medicineId: reqItem.medicineId, quantityAvailable: { gt: 0 }, expiryDate: { gt: now } },
          orderBy: { expiryDate: 'asc' },
        });

        let remaining = reqItem.quantity;
        for (const batch of batches) {
          if (remaining <= 0) break;
          const take = Math.min(remaining, batch.quantityAvailable);
          const dec = await tx.medicineBatch.updateMany({
            where: { id: batch.id, quantityAvailable: { gte: take } },
            data: { quantityAvailable: { decrement: take } },
          });
          if (dec.count === 0) continue;

          const unitPrice = Number(batch.sellingPrice);
          const lineTotal = Number((unitPrice * take).toFixed(2));
          totalAmount += lineTotal;
          dispenseItemsData.push({
            prescriptionItemId: rxItem.id,
            medicineId: reqItem.medicineId,
            batchId: batch.id,
            quantity: take,
            unitPrice,
            lineTotal,
          });
          await tx.stockMovement.create({
            data: {
              medicineId: reqItem.medicineId,
              batchId: batch.id,
              movementType: 'DISPENSE',
              quantityDelta: -take,
              reason: `Dispensed against ${prescription.prescriptionCode}`,
              referenceCode: prescription.prescriptionCode,
              actorId: req.user!.id,
            },
          });
          remaining -= take;
        }
        if (remaining > 0) {
          throw new AppError(409, 'INSUFFICIENT_STOCK', `Insufficient non-expired stock for ${rxItem.medicineName}.`);
        }
        await tx.pharmacyInventory.update({ where: { medicineId: reqItem.medicineId }, data: { totalAvailable: { decrement: reqItem.quantity } } });
        await tx.prescriptionItem.update({ where: { id: rxItem.id }, data: { quantityDispensed: { increment: reqItem.quantity } } });
      }

      const dispense = await tx.pharmacyDispense.create({
        data: {
          dispenseCode: generateReferenceCode('PHM'),
          prescriptionId: prescription.id,
          patientId: prescription.patientId,
          pharmacistId: req.user!.id,
          totalAmount: Number(totalAmount.toFixed(2)),
          items: { create: dispenseItemsData },
        },
        include: { items: true },
      });

      const updatedItems = await tx.prescriptionItem.findMany({ where: { prescriptionId: prescription.id } });
      const allDispensed = updatedItems.every((i) => i.quantityDispensed >= i.quantityPrescribed);
      await tx.prescription.update({ where: { id: prescription.id }, data: { status: allDispensed ? 'DISPENSED' : 'PARTIALLY_DISPENSED' } });

      let invoice = null;
      if (req.body.createInvoice) {
        invoice = await tx.invoice.create({
          data: {
            invoiceNumber: generateReferenceCode('INV'),
            patientId: prescription.patientId,
            visitId: prescription.visitId,
            admissionId: prescription.admissionId,
            status: 'ISSUED',
            subtotal: totalAmount,
            totalAmount,
            balanceDue: totalAmount,
            issuedAt: now,
            finalizedAt: now,
            notes: `Pharmacy Dispense ${dispense.dispenseCode}`,
            items: {
              create: dispenseItemsData.map((d) => ({
                category: 'PHARMACY',
                description: `Medicine Dispense (${d.quantity} units)`,
                quantity: d.quantity,
                unitPrice: d.unitPrice,
                lineTotal: d.lineTotal,
                referenceId: dispense.id,
              })),
            },
          },
        });
      }
      return { dispense, invoice };
    });

    await recordAudit({
      actorId: req.user!.id,
      actorRole: req.user!.roles[0],
      action: 'PHARMACY_DISPENSED',
      resourceType: 'PharmacyDispense',
      resourceId: result.dispense.id,
      ipAddress: req.ip,
    });
    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
});

pharmacyRouter.get('/movements', requirePermission(PERMISSIONS.PHARMACY_VIEW), async (_req, res, next) => {
  try {
    const movements = await prisma.stockMovement.findMany({
      include: {
        medicine: { select: { sku: true, brandName: true, genericName: true } },
        batch: { select: { batchNumber: true } },
        actor: { select: { fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    sendSuccess(res, movements);
  } catch (err) {
    next(err);
  }
});
