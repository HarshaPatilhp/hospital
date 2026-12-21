import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { PERMISSIONS, ROLE_CODES } from '../types/rbac.js';
import { AppError, routeParam, sendSuccess } from '../utils/apiResponse.js';
import { recordAudit } from '../utils/audit.js';
import { projectPatientForActor, userHasPerm } from '../utils/fieldProjection.js';
import {
  correctionRequestSchema,
  createDependentSchema,
  updateConsentSchema,
  updatePatientProfileSchema,
  updatePatientRecordSchema,
} from '../validators/schemas.js';

export const patientsRouter = Router();

patientsRouter.use(authenticate);

function requireOwnPatientId(patientId?: string | null): string {
  if (!patientId) {
    throw new AppError(403, 'PATIENT_PROFILE_REQUIRED', 'No patient profile is linked to this account.');
  }
  return patientId;
}

// ============================================================================
// STAFF / PERMISSION-PROJECTED PATIENT REGISTRY ENDPOINTS
// ============================================================================

patientsRouter.get('/', requirePermission(PERMISSIONS.PATIENT_VIEW), async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));

    const where = {
      deletedAt: null,
      ...(req.user!.roles.includes(ROLE_CODES.PATIENT) && !req.user!.roles.some((r) => r !== ROLE_CODES.PATIENT)
        ? { id: req.user!.patientId ?? '__none__' }
        : {}),
      ...(q
        ? {
            OR: [
              { uhid: { contains: q, mode: 'insensitive' as const } },
              { fullName: { contains: q, mode: 'insensitive' as const } },
              ...(userHasPerm(req.user!, PERMISSIONS.PATIENT_PHONE_VIEW)
                ? [{ phone: { contains: q } }]
                : []),
            ],
          }
        : {}),
    };

    const [total, patients] = await Promise.all([
      prisma.patient.count({ where }),
      prisma.patient.findMany({
        where,
        include: {
          diagnoses: userHasPerm(req.user!, PERMISSIONS.PATIENT_DIAGNOSIS_VIEW)
            ? { orderBy: { createdAt: 'desc' }, take: 5 }
            : false,
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const projected = patients.map((p) => projectPatientForActor(p, req.user!));
    sendSuccess(res, projected, 200, { page, limit, total });
  } catch (err) {
    next(err);
  }
});

patientsRouter.get('/:id/record', requirePermission(PERMISSIONS.PATIENT_VIEW), async (req, res, next) => {
  try {
    const id = routeParam(req.params.id);
    if (
      req.user!.roles.includes(ROLE_CODES.PATIENT) &&
      req.user!.roles.length === 1 &&
      req.user!.patientId !== id
    ) {
      throw new AppError(403, 'FORBIDDEN', 'Cannot access another patient record.');
    }

    const patient = await prisma.patient.findFirst({
      where: { id, deletedAt: null },
      include: {
        contacts: true,
        diagnoses: userHasPerm(req.user!, PERMISSIONS.PATIENT_DIAGNOSIS_VIEW)
          ? { orderBy: { createdAt: 'desc' } }
          : false,
        consultationNotes: userHasPerm(req.user!, PERMISSIONS.MEDICAL_RECORD_VIEW)
          ? { orderBy: { createdAt: 'desc' }, take: 10 }
          : false,
      },
    });
    if (!patient) throw new AppError(404, 'PATIENT_NOT_FOUND', 'Patient not found.');

    sendSuccess(res, projectPatientForActor(patient, req.user!));
  } catch (err) {
    next(err);
  }
});

patientsRouter.patch(
  '/:id/record',
  requirePermission(PERMISSIONS.PATIENT_EDIT),
  validateBody(updatePatientRecordSchema),
  async (req, res, next) => {
    try {
      const id = routeParam(req.params.id);
      const actor = req.user!;

      // Independent field-level backend authorization
      const fieldRules: { present: boolean; perm: (typeof PERMISSIONS)[keyof typeof PERMISSIONS]; field: string }[] = [
        { present: req.body.phone !== undefined, perm: PERMISSIONS.PATIENT_PHONE_EDIT, field: 'phone' },
        { present: req.body.email !== undefined, perm: PERMISSIONS.PATIENT_EMAIL_EDIT, field: 'email' },
        {
          present:
            req.body.address !== undefined ||
            req.body.city !== undefined ||
            req.body.state !== undefined ||
            req.body.postalCode !== undefined,
          perm: PERMISSIONS.PATIENT_ADDRESS_EDIT,
          field: 'address',
        },
        {
          present: req.body.allergies !== undefined || req.body.chronicConditions !== undefined,
          perm: PERMISSIONS.PATIENT_ALLERGIES_EDIT,
          field: 'allergies',
        },
      ];

      for (const rule of fieldRules) {
        if (rule.present && !userHasPerm(actor, rule.perm)) {
          await recordAudit({
            actorId: actor.id,
            actorRole: actor.roles[0],
            action: 'SECURITY_FIELD_EDIT_DENIED',
            resourceType: 'Patient',
            resourceId: id,
            metadata: { field: rule.field },
            ipAddress: req.ip,
          });
          throw new AppError(403, 'FIELD_FORBIDDEN', `You do not have permission to edit patient ${rule.field}.`);
        }
      }

      const updated = await prisma.patient.update({
        where: { id },
        data: req.body,
      });

      await recordAudit({
        actorId: actor.id,
        actorRole: actor.roles[0],
        action: 'PATIENT_RECORD_UPDATED',
        resourceType: 'Patient',
        resourceId: id,
        newData: req.body,
        ipAddress: req.ip,
      });

      sendSuccess(res, projectPatientForActor(updated, actor));
    } catch (err) {
      next(err);
    }
  }
);

patientsRouter.delete('/:id/record', requirePermission(PERMISSIONS.PATIENT_DELETE), async (req, res, next) => {
  try {
    const id = routeParam(req.params.id);
    await prisma.patient.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await recordAudit({
      actorId: req.user!.id,
      actorRole: req.user!.roles[0],
      action: 'PATIENT_SOFT_DELETED',
      resourceType: 'Patient',
      resourceId: id,
      ipAddress: req.ip,
    });
    sendSuccess(res, { archived: true });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// PATIENT SELF-SERVICE PORTAL ENDPOINTS (/me)
// ============================================================================

patientsRouter.get('/me', requirePermission(PERMISSIONS.PATIENT_OWN), async (req, res, next) => {
  try {
    const patientId = requireOwnPatientId(req.user!.patientId);
    const patient = await prisma.patient.findUnique({
      where: { id: patientId },
      include: { contacts: true, dependents: true, consents: true },
    });
    if (!patient) throw new AppError(404, 'NOT_FOUND', 'Patient profile missing.');
    sendSuccess(res, projectPatientForActor(patient, req.user!));
  } catch (err) {
    next(err);
  }
});

patientsRouter.patch(
  '/me',
  requirePermission(PERMISSIONS.PATIENT_OWN),
  validateBody(updatePatientProfileSchema),
  async (req, res, next) => {
    try {
      const patientId = requireOwnPatientId(req.user!.patientId);
      const { emergencyContact, dateOfBirth, ...profileData } = req.body;

      const updated = await prisma.$transaction(async (tx) => {
        const patient = await tx.patient.update({
          where: { id: patientId },
          data: {
            ...profileData,
            ...(dateOfBirth !== undefined
              ? { dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null }
              : {}),
          },
        });

        if (emergencyContact) {
          await tx.patientContact.deleteMany({ where: { patientId, isPrimary: true } });
          await tx.patientContact.create({
            data: {
              patientId,
              name: emergencyContact.name,
              relationship: emergencyContact.relationship,
              phone: emergencyContact.phone,
              isPrimary: true,
            },
          });
        }
        return patient;
      });

      sendSuccess(res, projectPatientForActor(updated, req.user!));
    } catch (err) {
      next(err);
    }
  }
);

patientsRouter.post(
  '/me/dependents',
  requirePermission(PERMISSIONS.PATIENT_OWN),
  validateBody(createDependentSchema),
  async (req, res, next) => {
    try {
      const patientId = requireOwnPatientId(req.user!.patientId);
      const dep = await prisma.patientDependent.create({
        data: {
          patientId,
          fullName: req.body.fullName,
          relationship: req.body.relationship,
          dateOfBirth: req.body.dateOfBirth ? new Date(req.body.dateOfBirth) : null,
          gender: req.body.gender,
          bloodGroup: req.body.bloodGroup ?? null,
          allergies: req.body.allergies ?? [],
        },
      });
      sendSuccess(res, dep, 201);
    } catch (err) {
      next(err);
    }
  }
);

patientsRouter.delete(
  '/me/dependents/:dependentId',
  requirePermission(PERMISSIONS.PATIENT_OWN),
  async (req, res, next) => {
    try {
      const patientId = requireOwnPatientId(req.user!.patientId);
      const deleted = await prisma.patientDependent.deleteMany({
        where: { id: routeParam(req.params.dependentId), patientId },
      });
      if (deleted.count === 0) throw new AppError(404, 'DEPENDENT_NOT_FOUND', 'Dependent not found.');
      sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  }
);

patientsRouter.post(
  '/me/consents',
  requirePermission(PERMISSIONS.PATIENT_OWN),
  validateBody(updateConsentSchema),
  async (req, res, next) => {
    try {
      const patientId = requireOwnPatientId(req.user!.patientId);
      const consent = await prisma.consentRecord.upsert({
        where: { patientId_consentType: { patientId, consentType: req.body.consentType } },
        update: { granted: req.body.granted, recordedIp: req.ip ?? null },
        create: {
          patientId,
          consentType: req.body.consentType,
          granted: req.body.granted,
          recordedIp: req.ip ?? null,
        },
      });
      sendSuccess(res, consent);
    } catch (err) {
      next(err);
    }
  }
);

patientsRouter.get('/me/records', requirePermission(PERMISSIONS.PATIENT_OWN), async (req, res, next) => {
  try {
    const patientId = requireOwnPatientId(req.user!.patientId);
    const [consultations, diagnoses, documents, records] = await Promise.all([
      prisma.consultationNote.findMany({
        where: { patientId },
        include: { doctor: { include: { user: { select: { fullName: true } }, department: { select: { name: true } } } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.diagnosis.findMany({ where: { patientId }, orderBy: { createdAt: 'desc' } }),
      prisma.clinicalDocument.findMany({ where: { patientId, deletedAt: null }, orderBy: { createdAt: 'desc' } }),
      prisma.medicalRecord.findMany({ where: { patientId }, orderBy: { recordedAt: 'desc' } }),
    ]);
    sendSuccess(res, { consultations, diagnoses, documents, timeline: records });
  } catch (err) {
    next(err);
  }
});

patientsRouter.get('/me/prescriptions', requirePermission(PERMISSIONS.PATIENT_OWN), async (req, res, next) => {
  try {
    const patientId = requireOwnPatientId(req.user!.patientId);
    const prescriptions = await prisma.prescription.findMany({
      where: { patientId },
      include: {
        items: true,
        doctor: { include: { user: { select: { fullName: true } }, department: { select: { name: true } } } },
      },
      orderBy: { issuedAt: 'desc' },
    });
    sendSuccess(res, prescriptions);
  } catch (err) {
    next(err);
  }
});

patientsRouter.get('/me/lab-reports', requirePermission(PERMISSIONS.PATIENT_OWN), async (req, res, next) => {
  try {
    const patientId = requireOwnPatientId(req.user!.patientId);
    const orders = await prisma.laboratoryOrder.findMany({
      where: { patientId },
      include: {
        items: { include: { test: true, result: true } },
        verifications: { orderBy: { verifiedAt: 'desc' }, take: 1 },
      },
      orderBy: { orderedAt: 'desc' },
    });

    const sanitized = orders.map((order) => {
      const isVerified = order.status === 'VERIFIED' || order.status === 'PUBLISHED';
      return {
        id: order.id,
        orderCode: order.orderCode,
        priority: order.priority,
        status: order.status,
        orderedAt: order.orderedAt,
        publishedAt: order.publishedAt,
        verificationStatus: isVerified ? 'VERIFIED' : 'PENDING_VERIFICATION',
        items: order.items.map((item) => ({
          id: item.id,
          testName: item.test.name,
          category: item.test.category,
          referenceText: item.test.referenceText,
          unit: item.test.unit,
          result: isVerified ? item.result : null,
        })),
      };
    });
    sendSuccess(res, sanitized);
  } catch (err) {
    next(err);
  }
});

patientsRouter.get('/me/admissions', requirePermission(PERMISSIONS.PATIENT_OWN), async (req, res, next) => {
  try {
    const patientId = requireOwnPatientId(req.user!.patientId);
    const admissions = await prisma.admission.findMany({
      where: { patientId },
      include: {
        department: { select: { name: true } },
        attendingDoctor: { include: { user: { select: { fullName: true } } } },
        bedAssignments: { include: { bed: { include: { ward: true } } }, orderBy: { assignedAt: 'desc' } },
        dischargeSummary: true,
      },
      orderBy: { admittedAt: 'desc' },
    });
    sendSuccess(res, admissions);
  } catch (err) {
    next(err);
  }
});

patientsRouter.get('/me/invoices', requirePermission(PERMISSIONS.PATIENT_OWN), async (req, res, next) => {
  try {
    const patientId = requireOwnPatientId(req.user!.patientId);
    const invoices = await prisma.invoice.findMany({
      where: { patientId },
      include: { items: true, payments: true, refunds: true },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, invoices);
  } catch (err) {
    next(err);
  }
});

patientsRouter.get('/me/correction-requests', requirePermission(PERMISSIONS.PATIENT_OWN), async (req, res, next) => {
  try {
    const patientId = requireOwnPatientId(req.user!.patientId);
    const list = await prisma.recordCorrectionRequest.findMany({
      where: { patientId },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, list);
  } catch (err) {
    next(err);
  }
});

patientsRouter.post(
  '/me/correction-requests',
  requirePermission(PERMISSIONS.PATIENT_OWN),
  validateBody(correctionRequestSchema),
  async (req, res, next) => {
    try {
      const patientId = requireOwnPatientId(req.user!.patientId);
      const created = await prisma.recordCorrectionRequest.create({
        data: { patientId, ...req.body },
      });
      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

patientsRouter.get('/me/care-requests', requirePermission(PERMISSIONS.PATIENT_OWN), async (req, res, next) => {
  try {
    const patientId = requireOwnPatientId(req.user!.patientId);
    const [packageBookings, homeCareRequests, secondOpinions] = await Promise.all([
      prisma.healthPackageBooking.findMany({
        where: { patientId },
        include: { package: { select: { id: true, code: true, name: true, category: true, price: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.homeCareRequest.findMany({
        where: { patientId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.secondOpinionRequest.findMany({
        where: { patientId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    sendSuccess(res, { packageBookings, homeCareRequests, secondOpinions });
  } catch (err) {
    next(err);
  }
});
