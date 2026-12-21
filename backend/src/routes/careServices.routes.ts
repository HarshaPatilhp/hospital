import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { authenticate, optionalAuthenticate, requireAnyPermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { dispatchNotification } from '../services/integrations.service.js';
import { PERMISSIONS } from '../types/rbac.js';
import { AppError, routeParam, sendSuccess } from '../utils/apiResponse.js';
import { recordAudit } from '../utils/audit.js';
import { generateReferenceCode } from '../utils/codes.js';
import {
  createAmbulanceDispatchSchema,
  createHealthPackageBookingSchema,
  createHomeCareRequestSchema,
  createInternationalEnquirySchema,
  createSecondOpinionSchema,
  updateCareServiceStatusSchema,
} from '../validators/schemas.js';

export const careServicesRouter = Router();

function parseValidDate(raw: string): Date {
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError(400, 'INVALID_DATE', 'Preferred date must be a valid date.');
  }
  return parsed;
}

careServicesRouter.post(
  '/package-bookings',
  optionalAuthenticate,
  validateBody(createHealthPackageBookingSchema),
  async (req, res, next) => {
    try {
      const pkg = await prisma.healthPackage.findFirst({
        where: { id: req.body.packageId, isActive: true },
      });
      if (!pkg) {
        throw new AppError(404, 'PACKAGE_NOT_FOUND', 'Selected health checkup package not found.');
      }

      const preferredDate = parseValidDate(req.body.preferredDate);
      const patientId = req.user?.patientId ?? null;

      const created = await prisma.healthPackageBooking.create({
        data: {
          bookingCode: generateReferenceCode('PKG'),
          packageId: pkg.id,
          patientId,
          branchName: req.body.branchName || null,
          patientName: req.body.patientName,
          phone: req.body.phone,
          email: req.body.email || null,
          preferredDate,
          status: 'SCHEDULED',
          notes: req.body.notes || null,
        },
        include: {
          package: { select: { id: true, code: true, name: true, category: true, price: true } },
        },
      });

      if (patientId && req.user) {
        await dispatchNotification({
          userId: req.user.id,
          patientId,
          title: `Health Package Scheduled (${created.bookingCode})`,
          message: `Your preventive checkup (${pkg.name}) is scheduled for ${preferredDate.toDateString()}.`,
          channels: ['IN_APP', 'SMS'],
        });
      }

      await recordAudit({
        actorId: req.user?.id ?? null,
        actorRole: req.user?.roles[0] ?? 'PUBLIC_VISITOR',
        action: 'HEALTH_PACKAGE_BOOKED',
        resourceType: 'HealthPackageBooking',
        resourceId: created.id,
        ipAddress: req.ip,
      });

      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

careServicesRouter.post(
  '/home-care',
  optionalAuthenticate,
  validateBody(createHomeCareRequestSchema),
  async (req, res, next) => {
    try {
      const preferredDate = parseValidDate(req.body.preferredDate);
      const patientId = req.user?.patientId ?? null;

      const created = await prisma.homeCareRequest.create({
        data: {
          requestCode: generateReferenceCode('HMC'),
          patientId,
          serviceType: req.body.serviceType,
          patientName: req.body.patientName,
          phone: req.body.phone,
          address: req.body.address,
          city: req.body.city,
          preferredDate,
          notes: req.body.notes || null,
          status: 'REQUESTED',
        },
      });

      if (patientId && req.user) {
        await dispatchNotification({
          userId: req.user.id,
          patientId,
          title: `Home Care Request Received (${created.requestCode})`,
          message: `Home care (${created.serviceType}) requested for ${preferredDate.toDateString()}. Our care desk will confirm arrival window.`,
          channels: ['IN_APP', 'SMS'],
        });
      }

      await recordAudit({
        actorId: req.user?.id ?? null,
        actorRole: req.user?.roles[0] ?? 'PUBLIC_VISITOR',
        action: 'HOME_CARE_REQUESTED',
        resourceType: 'HomeCareRequest',
        resourceId: created.id,
        ipAddress: req.ip,
      });

      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

careServicesRouter.post(
  '/second-opinions',
  optionalAuthenticate,
  validateBody(createSecondOpinionSchema),
  async (req, res, next) => {
    try {
      const patientId = req.user?.patientId ?? null;

      const created = await prisma.secondOpinionRequest.create({
        data: {
          requestCode: generateReferenceCode('SEC'),
          patientId,
          patientName: req.body.patientName,
          phone: req.body.phone,
          email: req.body.email || null,
          specialty: req.body.specialty,
          consultationMode: req.body.consultationMode,
          caseSummary: req.body.caseSummary,
          status: 'SUBMITTED',
        },
      });

      if (patientId && req.user) {
        await dispatchNotification({
          userId: req.user.id,
          patientId,
          title: `Second Opinion Case Submitted (${created.requestCode})`,
          message: `Your ${created.specialty} second opinion (${created.consultationMode}) request has been queued for specialist board coordination.`,
          channels: ['IN_APP'],
        });
      }

      await recordAudit({
        actorId: req.user?.id ?? null,
        actorRole: req.user?.roles[0] ?? 'PUBLIC_VISITOR',
        action: 'SECOND_OPINION_SUBMITTED',
        resourceType: 'SecondOpinionRequest',
        resourceId: created.id,
        ipAddress: req.ip,
      });

      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

careServicesRouter.post(
  '/ambulance-dispatch',
  optionalAuthenticate,
  validateBody(createAmbulanceDispatchSchema),
  async (req, res, next) => {
    try {
      const created = await prisma.ambulanceDispatchRequest.create({
        data: {
          dispatchCode: generateReferenceCode('AMB'),
          callerName: req.body.callerName,
          phone: req.body.phone,
          pickupAddress: req.body.pickupAddress,
          landmark: req.body.landmark || null,
          branchName: req.body.branchName || null,
          ambulanceType: req.body.ambulanceType,
          emergencySummary: req.body.emergencySummary,
          status: 'DISPATCH_REQUESTED',
        },
      });

      await recordAudit({
        actorId: req.user?.id ?? null,
        actorRole: req.user?.roles[0] ?? 'PUBLIC_VISITOR',
        action: 'AMBULANCE_DISPATCH_REQUESTED',
        resourceType: 'AmbulanceDispatchRequest',
        resourceId: created.id,
        metadata: { ambulanceType: created.ambulanceType, branchName: created.branchName },
        ipAddress: req.ip,
      });

      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

careServicesRouter.post(
  '/international-enquiries',
  optionalAuthenticate,
  validateBody(createInternationalEnquirySchema),
  async (req, res, next) => {
    try {
      const created = await prisma.internationalEnquiry.create({
        data: {
          enquiryCode: generateReferenceCode('INT'),
          patientName: req.body.patientName,
          country: req.body.country,
          phone: req.body.phone,
          email: req.body.email,
          preferredSpecialty: req.body.preferredSpecialty,
          requiresVisaLetter: req.body.requiresVisaLetter,
          requiresPickup: req.body.requiresPickup,
          preferredLanguage: req.body.preferredLanguage,
          medicalSummary: req.body.medicalSummary,
          status: 'NEW',
        },
      });

      await recordAudit({
        actorId: req.user?.id ?? null,
        actorRole: req.user?.roles[0] ?? 'PUBLIC_VISITOR',
        action: 'INTERNATIONAL_ENQUIRY_CREATED',
        resourceType: 'InternationalEnquiry',
        resourceId: created.id,
        metadata: { country: created.country, specialty: created.preferredSpecialty },
        ipAddress: req.ip,
      });

      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

careServicesRouter.get(
  '/admin/requests',
  authenticate,
  requireAnyPermission(
    PERMISSIONS.APPOINTMENT_VIEW_ALL,
    PERMISSIONS.HOSPITAL_CONFIG_EDIT,
    PERMISSIONS.EMERGENCY_VIEW
  ),
  async (_req, res, next) => {
    try {
      const [packageBookings, homeCareRequests, secondOpinions, ambulanceDispatches, internationalEnquiries] =
        await Promise.all([
          prisma.healthPackageBooking.findMany({
            include: { package: { select: { id: true, code: true, name: true, price: true } } },
            orderBy: { createdAt: 'desc' },
            take: 50,
          }),
          prisma.homeCareRequest.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
          prisma.secondOpinionRequest.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
          prisma.ambulanceDispatchRequest.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
          prisma.internationalEnquiry.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
        ]);

      sendSuccess(res, {
        packageBookings,
        homeCareRequests,
        secondOpinions,
        ambulanceDispatches,
        internationalEnquiries,
      });
    } catch (err) {
      next(err);
    }
  }
);

careServicesRouter.patch(
  '/admin/requests/:type/:id',
  authenticate,
  requireAnyPermission(
    PERMISSIONS.APPOINTMENT_EDIT,
    PERMISSIONS.HOSPITAL_CONFIG_EDIT,
    PERMISSIONS.EMERGENCY_TRIAGE_EDIT
  ),
  validateBody(updateCareServiceStatusSchema),
  async (req, res, next) => {
    try {
      const type = routeParam(req.params.type);
      const id = routeParam(req.params.id);
      const { status, assignedNotes } = req.body as { status: string; assignedNotes?: string };

      let updated: unknown;
      if (type === 'package-booking') {
        updated = await prisma.healthPackageBooking.update({
          where: { id },
          data: { status, ...(assignedNotes ? { notes: assignedNotes } : {}) },
        });
      } else if (type === 'home-care') {
        updated = await prisma.homeCareRequest.update({
          where: { id },
          data: { status, ...(assignedNotes ? { notes: assignedNotes } : {}) },
        });
      } else if (type === 'second-opinion') {
        updated = await prisma.secondOpinionRequest.update({
          where: { id },
          data: { status, ...(assignedNotes ? { assignedNotes } : {}) },
        });
      } else if (type === 'ambulance-dispatch') {
        updated = await prisma.ambulanceDispatchRequest.update({
          where: { id },
          data: { status },
        });
      } else if (type === 'international-enquiry') {
        updated = await prisma.internationalEnquiry.update({
          where: { id },
          data: { status },
        });
      } else {
        throw new AppError(400, 'INVALID_REQUEST_TYPE', 'Unsupported care request type.');
      }

      await recordAudit({
        actorId: req.user!.id,
        actorRole: req.user!.roles[0],
        action: 'CARE_REQUEST_UPDATED',
        resourceType: type,
        resourceId: id,
        metadata: { status },
        ipAddress: req.ip,
      });

      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);
