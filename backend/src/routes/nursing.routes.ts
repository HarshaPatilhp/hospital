import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { PERMISSIONS } from '../types/rbac.js';
import { routeParam, sendSuccess } from '../utils/apiResponse.js';
import { userHasPerm } from '../utils/fieldProjection.js';
import { escalationSchema, marRecordSchema, nursingNoteSchema, vitalSignSchema } from '../validators/schemas.js';

export const nursingRouter = Router();

nursingRouter.use(authenticate);

nursingRouter.get('/patients', requirePermission(PERMISSIONS.NURSING_VIEW), async (req, res, next) => {
  try {
    const canSeeDiag = userHasPerm(req.user!, PERMISSIONS.PATIENT_DIAGNOSIS_VIEW);
    const canSeeAllergies = userHasPerm(req.user!, PERMISSIONS.PATIENT_ALLERGIES_VIEW);

    const admissions = await prisma.admission.findMany({
      where: { status: { in: ['ADMITTED', 'TRANSFERRED', 'DISCHARGE_PLANNED'] } },
      include: {
        patient: {
          select: {
            id: true,
            uhid: true,
            fullName: true,
            gender: true,
            bloodGroup: true,
            ...(canSeeAllergies ? { allergies: true } : {}),
          },
        },
        attendingDoctor: { include: { user: { select: { fullName: true } } } },
        bedAssignments: { where: { releasedAt: null }, include: { bed: { include: { ward: true } } } },
        vitals: { orderBy: { recordedAt: 'desc' }, take: 5 },
        nursingNotes: { orderBy: { createdAt: 'desc' }, take: 5 },
        marRecords: { orderBy: { administeredAt: 'desc' }, take: 5 },
        handovers: { orderBy: { createdAt: 'desc' }, take: 3 },
        escalations: { orderBy: { createdAt: 'desc' }, take: 3 },
        prescriptions: { include: { items: true }, orderBy: { issuedAt: 'desc' }, take: 3 },
        ...(canSeeDiag ? { diagnoses: { orderBy: { createdAt: 'desc' }, take: 5 } } : {}),
      },
      orderBy: { admittedAt: 'desc' },
    });

    sendSuccess(res, admissions);
  } catch (err) {
    next(err);
  }
});

nursingRouter.post('/vitals', requirePermission(PERMISSIONS.NURSING_VITALS_CREATE), validateBody(vitalSignSchema), async (req, res, next) => {
  try {
    const { temperatureC, pulseBpm, systolicBp, spo2Percent, respiratoryRate } = req.body;
    const outOfRangeFlag = Boolean(
      (temperatureC != null && (temperatureC >= 38.0 || temperatureC <= 35.0)) ||
        (pulseBpm != null && (pulseBpm > 110 || pulseBpm < 50)) ||
        (systolicBp != null && (systolicBp >= 160 || systolicBp < 90)) ||
        (spo2Percent != null && spo2Percent < 93) ||
        (respiratoryRate != null && (respiratoryRate > 24 || respiratoryRate < 10))
    );

    const vital = await prisma.vitalSign.create({
      data: {
        patientId: req.body.patientId,
        admissionId: req.body.admissionId ?? null,
        recordedById: req.user!.id,
        temperatureC: req.body.temperatureC ?? null,
        pulseBpm: req.body.pulseBpm ?? null,
        systolicBp: req.body.systolicBp ?? null,
        diastolicBp: req.body.diastolicBp ?? null,
        respiratoryRate: req.body.respiratoryRate ?? null,
        spo2Percent: req.body.spo2Percent ?? null,
        bloodGlucoseMgDl: req.body.bloodGlucoseMgDl ?? null,
        painScore: req.body.painScore ?? null,
        outOfRangeFlag,
        notes: req.body.notes ?? null,
      },
    });
    sendSuccess(res, vital, 201);
  } catch (err) {
    next(err);
  }
});

nursingRouter.get('/admissions/:admissionId/vitals', requirePermission(PERMISSIONS.NURSING_VIEW), async (req, res, next) => {
  try {
    const vitals = await prisma.vitalSign.findMany({
      where: { admissionId: routeParam(req.params.admissionId) },
      orderBy: { recordedAt: 'desc' },
    });
    sendSuccess(res, vitals);
  } catch (err) {
    next(err);
  }
});

nursingRouter.post('/notes', requirePermission(PERMISSIONS.NURSING_NOTES_CREATE), validateBody(nursingNoteSchema), async (req, res, next) => {
  try {
    const note = await prisma.nursingNote.create({
      data: {
        patientId: req.body.patientId,
        admissionId: req.body.admissionId ?? null,
        authorId: req.user!.id,
        noteType: req.body.noteType,
        content: req.body.content,
        carePlan: req.body.carePlan ?? null,
      },
    });
    sendSuccess(res, note, 201);
  } catch (err) {
    next(err);
  }
});

nursingRouter.post('/mar', requirePermission(PERMISSIONS.NURSING_MAR_CREATE), validateBody(marRecordSchema), async (req, res, next) => {
  try {
    const mar = await prisma.medicationAdministration.create({
      data: {
        admissionId: req.body.admissionId,
        prescriptionItemId: req.body.prescriptionItemId ?? null,
        medicationName: req.body.medicationName,
        doseGiven: req.body.doseGiven,
        route: req.body.route,
        status: req.body.status,
        notes: req.body.notes ?? null,
        administeredById: req.user!.id,
      },
    });
    sendSuccess(res, mar, 201);
  } catch (err) {
    next(err);
  }
});

nursingRouter.post(
  '/handovers',
  requirePermission(PERMISSIONS.NURSING_NOTES_CREATE),
  validateBody(z.object({ admissionId: z.string().min(1), shiftLabel: z.string().trim().min(2), summary: z.string().trim().min(5), pendingTasks: z.string().optional() })),
  async (req, res, next) => {
    try {
      const handover = await prisma.nursingHandover.create({
        data: {
          admissionId: req.body.admissionId,
          shiftLabel: req.body.shiftLabel,
          fromUserId: req.user!.id,
          summary: req.body.summary,
          pendingTasks: req.body.pendingTasks ?? null,
        },
      });
      sendSuccess(res, handover, 201);
    } catch (err) {
      next(err);
    }
  }
);

nursingRouter.post('/escalations', requirePermission(PERMISSIONS.NURSING_NOTES_CREATE), validateBody(escalationSchema), async (req, res, next) => {
  try {
    const esc = await prisma.incidentEscalation.create({
      data: {
        admissionId: req.body.admissionId ?? null,
        patientId: req.body.patientId ?? null,
        reportedById: req.user!.id,
        severity: req.body.severity,
        category: req.body.category,
        description: req.body.description,
        actionTaken: req.body.actionTaken ?? null,
      },
    });
    sendSuccess(res, esc, 201);
  } catch (err) {
    next(err);
  }
});
