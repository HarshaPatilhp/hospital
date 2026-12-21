import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { PERMISSIONS } from '../types/rbac.js';
import { routeParam, sendSuccess } from '../utils/apiResponse.js';
import { recordAudit } from '../utils/audit.js';
import { generateReferenceCode } from '../utils/codes.js';
import { emergencyIntakeSchema } from '../validators/schemas.js';

export const emergencyRouter = Router();

emergencyRouter.use(authenticate);

emergencyRouter.get('/cases', requirePermission(PERMISSIONS.EMERGENCY_VIEW), async (_req, res, next) => {
  try {
    const cases = await prisma.emergencyCase.findMany({
      include: {
        patient: { select: { id: true, uhid: true, fullName: true, gender: true, isUnknownEmergency: true } },
        assignedDoctor: { include: { user: { select: { fullName: true } }, department: { select: { name: true } } } },
      },
      orderBy: { arrivalTime: 'desc' },
      take: 100,
    });
    sendSuccess(res, cases);
  } catch (err) {
    next(err);
  }
});

emergencyRouter.post('/cases', requirePermission(PERMISSIONS.EMERGENCY_CREATE), validateBody(emergencyIntakeSchema), async (req, res, next) => {
  try {
    const created = await prisma.$transaction(async (tx) => {
      let patientId = req.body.patientId;
      if (!patientId) {
        const patient = await tx.patient.create({
          data: {
            uhid: generateReferenceCode('EMG-PT'),
            fullName: req.body.isUnknownPatient
              ? `Unknown Emergency Arrival (${new Date().toISOString().slice(11, 16)})`
              : req.body.patientName || 'Emergency Walk-In',
            phone: req.body.phone || null,
            gender: req.body.gender,
            isUnknownEmergency: Boolean(req.body.isUnknownPatient),
          },
        });
        patientId = patient.id;
      }

      return tx.emergencyCase.create({
        data: {
          emergencyCode: generateReferenceCode('EMG'),
          patientId,
          assignedDoctorId: req.body.assignedDoctorId ?? null,
          broughtBy: req.body.broughtBy ?? null,
          chiefComplaint: req.body.chiefComplaint,
          triageLevel: req.body.triageLevel,
          triagedByName: req.body.triagedByName,
          status: 'TRIAGED',
          clinicalNotes: req.body.clinicalNotes ?? null,
        },
        include: { patient: { select: { id: true, uhid: true, fullName: true, isUnknownEmergency: true } } },
      });
    });

    await recordAudit({
      actorId: req.user!.id,
      actorRole: req.user!.roles[0],
      action: 'EMERGENCY_CASE_CREATED',
      resourceType: 'EmergencyCase',
      resourceId: created.id,
      ipAddress: req.ip,
    });
    sendSuccess(res, created, 201);
  } catch (err) {
    next(err);
  }
});

emergencyRouter.patch(
  '/cases/:id',
  requirePermission(PERMISSIONS.EMERGENCY_TRIAGE_EDIT),
  validateBody(
    z.object({
      triageLevel: z.enum(['RESUSCITATION', 'EMERGENT', 'URGENT', 'LESS_URGENT', 'NON_URGENT']).optional(),
      status: z.enum(['ARRIVED', 'TRIAGED', 'IN_TREATMENT', 'OBSERVATION', 'ADMITTED', 'DISCHARGED', 'TRANSFERRED', 'REFERRED']).optional(),
      assignedDoctorId: z.string().optional().nullable(),
      clinicalNotes: z.string().optional(),
      referralOrTransferTo: z.string().optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const updated = await prisma.emergencyCase.update({
        where: { id: routeParam(req.params.id) },
        data: req.body,
      });
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);
