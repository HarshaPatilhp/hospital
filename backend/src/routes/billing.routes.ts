import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createGatewayPaymentIntent, dispatchNotification } from '../services/integrations.service.js';
import { PERMISSIONS } from '../types/rbac.js';
import { AppError, routeParam, sendSuccess } from '../utils/apiResponse.js';
import { recordAudit } from '../utils/audit.js';
import { generateReferenceCode } from '../utils/codes.js';
import { applyDiscountSchema, createInvoiceSchema, issueRefundSchema, recordPaymentSchema } from '../validators/schemas.js';

export const billingRouter = Router();

billingRouter.use(authenticate);

billingRouter.get('/invoices', requirePermission(PERMISSIONS.BILLING_VIEW_ALL), async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined;
    const invoices = await prisma.invoice.findMany({
      where: { ...(status ? { status: status as never } : {}) },
      include: {
        patient: { select: { id: true, uhid: true, fullName: true } },
        items: true,
        payments: true,
        refunds: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    sendSuccess(res, invoices);
  } catch (err) {
    next(err);
  }
});

billingRouter.post('/invoices', requirePermission(PERMISSIONS.BILLING_CREATE), validateBody(createInvoiceSchema), async (req, res, next) => {
  try {
    const settings = await prisma.hospitalSettings.findUnique({ where: { id: 'default' } });
    const taxRate = Number(settings?.taxPercentage ?? 0);

    const lineItems = req.body.items.map((item: { category: string; description: string; quantity: number; unitPrice: number; referenceId?: string }) => ({
      category: item.category as never,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: Number((item.quantity * item.unitPrice).toFixed(2)),
      referenceId: item.referenceId ?? null,
    }));

    const subtotal = lineItems.reduce((acc: number, item: { lineTotal: number }) => acc + item.lineTotal, 0);
    const taxAmount = Number(((subtotal * taxRate) / 100).toFixed(2));
    const totalAmount = Number((subtotal + taxAmount).toFixed(2));
    const now = new Date();

    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: generateReferenceCode('INV'),
        patientId: req.body.patientId,
        visitId: req.body.visitId ?? null,
        admissionId: req.body.admissionId ?? null,
        status: req.body.issueImmediately ? 'ISSUED' : 'DRAFT',
        subtotal,
        taxAmount,
        totalAmount,
        balanceDue: totalAmount,
        issuedAt: req.body.issueImmediately ? now : null,
        finalizedAt: req.body.issueImmediately ? now : null,
        notes: req.body.notes ?? null,
        items: { create: lineItems },
      },
      include: { items: true },
    });

    await recordAudit({
      actorId: req.user!.id,
      actorRole: req.user!.roles[0],
      action: 'INVOICE_CREATED',
      resourceType: 'Invoice',
      resourceId: invoice.id,
      ipAddress: req.ip,
    });
    sendSuccess(res, invoice, 201);
  } catch (err) {
    next(err);
  }
});

billingRouter.post('/invoices/:id/issue', requirePermission(PERMISSIONS.BILLING_EDIT), async (req, res, next) => {
  try {
    const id = routeParam(req.params.id);
    const current = await prisma.invoice.findUnique({ where: { id } });
    if (!current) throw new AppError(404, 'INVOICE_NOT_FOUND', 'Invoice not found.');
    if (current.status !== 'DRAFT') throw new AppError(400, 'INVOICE_FINALIZED', 'Finalized invoices are immutable.');

    const now = new Date();
    const updated = await prisma.invoice.update({
      where: { id: current.id },
      data: { status: 'ISSUED', issuedAt: now, finalizedAt: now },
    });
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
});

billingRouter.post('/invoices/:id/discount', requirePermission(PERMISSIONS.BILLING_DISCOUNT_APPLY), validateBody(applyDiscountSchema), async (req, res, next) => {
  try {
    const id = routeParam(req.params.id);
    const updated = await prisma.$transaction(async (tx) => {
      const current = await tx.invoice.findUnique({ where: { id } });
      if (!current) throw new AppError(404, 'INVOICE_NOT_FOUND', 'Invoice not found.');
      if (current.finalizedAt || current.status !== 'DRAFT') {
        throw new AppError(403, 'FINALIZED_INVOICE_IMMUTABLE', 'Finalized invoices cannot be modified.');
      }

      const subtotal = Number(current.subtotal);
      const tax = Number(current.taxAmount);
      if (req.body.discountAmount > subtotal + tax) throw new AppError(400, 'INVALID_DISCOUNT', 'Discount exceeds invoice total.');

      const totalAmount = Number((subtotal + tax - req.body.discountAmount).toFixed(2));
      return tx.invoice.update({
        where: { id: current.id },
        data: {
          discountAmount: req.body.discountAmount,
          discountReason: req.body.reason,
          discountAuthorizedById: req.user!.id,
          totalAmount,
          balanceDue: totalAmount,
        },
      });
    });
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
});

billingRouter.post('/invoices/:id/payments', requirePermission(PERMISSIONS.BILLING_PAYMENT_RECORD), validateBody(recordPaymentSchema), async (req, res, next) => {
  try {
    const id = routeParam(req.params.id);
    const result = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id },
        include: { patient: { select: { userId: true } } },
      });
      if (!invoice) throw new AppError(404, 'INVOICE_NOT_FOUND', 'Invoice not found.');
      if (['CANCELLED', 'REFUNDED', 'PAID'].includes(invoice.status)) {
        throw new AppError(400, 'INVOICE_CLOSED', `Cannot accept payment on ${invoice.status} invoice.`);
      }

      if (req.body.amount > Number(invoice.balanceDue) + 0.01) {
        throw new AppError(400, 'OVERPAYMENT', 'Payment exceeds balance due.');
      }

      const gatewayIntent = req.body.method === 'GATEWAY' ? createGatewayPaymentIntent(invoice.invoiceNumber, req.body.amount) : null;
      const payment = await tx.payment.create({
        data: {
          paymentCode: generateReferenceCode('PAY'),
          invoiceId: invoice.id,
          amount: req.body.amount,
          method: req.body.method,
          status: 'SUCCESS',
          isAdvance: req.body.isAdvance,
          referenceNumber: req.body.referenceNumber ?? gatewayIntent?.intentId ?? null,
          gatewayProvider: gatewayIntent?.provider ?? null,
          receivedById: req.user!.id,
        },
      });

      const newPaid = Number((Number(invoice.paidAmount) + req.body.amount).toFixed(2));
      const newBalance = Math.max(0, Number((Number(invoice.totalAmount) - newPaid).toFixed(2)));
      const now = new Date();
      const updatedInvoice = await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaid,
          balanceDue: newBalance,
          status: newBalance <= 0 ? 'PAID' : 'PARTIALLY_PAID',
          issuedAt: invoice.issuedAt ?? now,
          finalizedAt: invoice.finalizedAt ?? now,
        },
      });
      return { payment, updatedInvoice, gatewayIntent, patientUserId: invoice.patient.userId };
    });

    await dispatchNotification({
      userId: result.patientUserId,
      patientId: result.updatedInvoice.patientId,
      title: `Payment Receipt (${result.payment.paymentCode})`,
      message: `Payment of INR ${Number(result.payment.amount).toFixed(2)} received for invoice ${result.updatedInvoice.invoiceNumber}.`,
      channels: ['IN_APP', 'EMAIL'],
    });
    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
});

billingRouter.post('/invoices/:id/refunds', requirePermission(PERMISSIONS.BILLING_REFUND), validateBody(issueRefundSchema), async (req, res, next) => {
  try {
    const id = routeParam(req.params.id);
    const result = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({ where: { id } });
      if (!invoice) throw new AppError(404, 'INVOICE_NOT_FOUND', 'Invoice not found.');
      if (req.body.amount > Number(invoice.paidAmount)) throw new AppError(400, 'EXCEEDS_PAID', 'Refund exceeds paid amount.');

      const refund = await tx.refund.create({
        data: {
          refundCode: generateReferenceCode('RFD'),
          invoiceId: invoice.id,
          paymentId: req.body.paymentId ?? null,
          amount: req.body.amount,
          reason: req.body.reason,
          authorizedById: req.user!.id,
        },
      });
      const updatedInvoice = await tx.invoice.update({ where: { id: invoice.id }, data: { status: 'REFUNDED' } });
      return { refund, updatedInvoice };
    });
    sendSuccess(res, result, 201);
  } catch (err) {
    next(err);
  }
});
