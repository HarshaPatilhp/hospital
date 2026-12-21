import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { assertPatientClinicalAccess, authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { invokeSafeAiAssistant, isAllowedUploadMime, readPrivateFile, savePrivateFile } from '../services/integrations.service.js';
import { PERMISSIONS } from '../types/rbac.js';
import { AppError, routeParam, sendSuccess } from '../utils/apiResponse.js';

export const notificationsRouter = Router();
notificationsRouter.use(authenticate);

notificationsRouter.get('/', async (req, res, next) => {
  try {
    const list = await prisma.notification.findMany({
      where: { userId: req.user!.id, channel: 'IN_APP' },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    sendSuccess(res, list);
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/:id/read', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { id: routeParam(req.params.id), userId: req.user!.id },
      data: { readAt: new Date(), status: 'READ' },
    });
    sendSuccess(res, { read: true });
  } catch (err) {
    next(err);
  }
});

export const filesRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024 } });
filesRouter.use(authenticate);

filesRouter.post('/upload', requirePermission(PERMISSIONS.CLINICAL_DOCUMENT_UPLOAD), upload.single('file'), async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) throw new AppError(400, 'FILE_REQUIRED', 'Please attach a valid PDF or image.');
    if (!isAllowedUploadMime(file.mimetype)) throw new AppError(400, 'UNSUPPORTED_FILE_TYPE', 'Only PDF, PNG, JPEG permitted.');

    const patientId = typeof req.body.patientId === 'string' && req.body.patientId ? req.body.patientId : req.user!.patientId;
    if (!patientId) throw new AppError(400, 'PATIENT_REQUIRED', 'Patient ID required.');

    await assertPatientClinicalAccess(req.user!, patientId);
    const storageKey = await savePrivateFile(file.buffer, file.originalname);
    const doc = await prisma.clinicalDocument.create({
      data: {
        patientId,
        uploadedById: req.user!.id,
        documentType: String(req.body.documentType || 'EXTERNAL_RECORD'),
        title: String(req.body.title || file.originalname),
        originalName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        storageKey,
      },
    });
    sendSuccess(res, doc, 201);
  } catch (err) {
    next(err);
  }
});

filesRouter.get('/:id/download', async (req, res, next) => {
  try {
    const doc = await prisma.clinicalDocument.findUnique({ where: { id: routeParam(req.params.id) } });
    if (!doc || doc.deletedAt) throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
    await assertPatientClinicalAccess(req.user!, doc.patientId);
    const content = await readPrivateFile(doc.storageKey);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${doc.originalName.replace(/"/g, '')}"`);
    res.send(content);
  } catch (err) {
    next(err);
  }
});

export const aiRouter = Router();
aiRouter.use(authenticate);

aiRouter.post(
  '/assist',
  validateBody(
    z.object({
      featureType: z.enum(['FAQ_ASSIST', 'DOCUMENT_SUMMARY', 'ADMIN_REPORT_SUMMARY']),
      promptText: z.string().trim().min(3).max(2000),
      patientId: z.string().optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const result = await invokeSafeAiAssistant({
        userId: req.user!.id,
        featureType: req.body.featureType,
        promptText: req.body.promptText,
        patientId: req.body.patientId,
      });
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
);
