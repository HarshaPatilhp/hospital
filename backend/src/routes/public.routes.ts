import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { validateBody } from '../middleware/validate.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';
import { publicContactSchema, publicFeedbackSchema } from '../validators/schemas.js';

export const publicRouter = Router();

publicRouter.get('/hospital', async (_req, res, next) => {
  try {
    const settings = await prisma.hospitalSettings.findUnique({ where: { id: 'default' } });
    sendSuccess(res, settings);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/branches', async (_req, res, next) => {
  try {
    const branches = await prisma.hospitalBranch.findMany({
      where: { isActive: true },
      include: { _count: { select: { doctors: true } } },
      orderBy: [{ isMainCampus: 'desc' }, { name: 'asc' }],
    });
    sendSuccess(res, branches);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/centres-of-excellence', async (_req, res, next) => {
  try {
    const centres = await prisma.department.findMany({
      where: { isActive: true, deletedAt: null, isCentreOfExcellence: true },
      include: { _count: { select: { doctors: true, services: true } } },
      orderBy: { name: 'asc' },
    });
    sendSuccess(res, centres);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/packages', async (req, res, next) => {
  try {
    const featured = req.query.featured === 'true';
    const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
    const packages = await prisma.healthPackage.findMany({
      where: {
        isActive: true,
        ...(featured ? { isFeatured: true } : {}),
        ...(category ? { category: { contains: category, mode: 'insensitive' } } : {}),
      },
      orderBy: [{ isFeatured: 'desc' }, { price: 'asc' }],
    });
    sendSuccess(res, packages);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/departments', async (_req, res, next) => {
  try {
    const departments = await prisma.department.findMany({
      where: { isActive: true, deletedAt: null },
      include: { _count: { select: { doctors: true, services: true } } },
      orderBy: { name: 'asc' },
    });
    sendSuccess(res, departments);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/doctors', async (req, res, next) => {
  try {
    const departmentId = typeof req.query.departmentId === 'string' && req.query.departmentId ? req.query.departmentId : undefined;
    const branchId = typeof req.query.branchId === 'string' && req.query.branchId ? req.query.branchId : undefined;
    const videoOnly = req.query.videoOnly === 'true';
    const coeOnly = req.query.coeOnly === 'true';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;

    const doctors = await prisma.doctor.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        ...(departmentId ? { departmentId } : {}),
        ...(branchId ? { branchId } : {}),
        ...(videoOnly ? { supportsVideoConsult: true } : {}),
        ...(coeOnly ? { department: { isCentreOfExcellence: true } } : {}),
        ...(search
          ? {
              OR: [
                { specialization: { contains: search, mode: 'insensitive' } },
                { qualifications: { contains: search, mode: 'insensitive' } },
                { user: { fullName: { contains: search, mode: 'insensitive' } } },
                { department: { name: { contains: search, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        user: { select: { fullName: true } },
        department: { select: { id: true, name: true, slug: true, isCentreOfExcellence: true } },
        branch: { select: { id: true, code: true, name: true, city: true } },
      },
      orderBy: { experienceYears: 'desc' },
    });
    sendSuccess(res, doctors);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/doctors/:id', async (req, res, next) => {
  try {
    const doctor = await prisma.doctor.findFirst({
      where: { id: String(req.params.id), isActive: true, deletedAt: null },
      include: {
        user: { select: { fullName: true } },
        department: { select: { id: true, name: true, slug: true, floorOrWing: true, isCentreOfExcellence: true } },
        branch: { select: { id: true, code: true, name: true, city: true, addressLine: true } },
        schedules: { where: { isActive: true }, orderBy: { dayOfWeek: 'asc' } },
        slots: {
          where: { isBlocked: false, slotStart: { gte: new Date() } },
          orderBy: { slotStart: 'asc' },
          take: 30,
        },
      },
    });
    if (!doctor) throw new AppError(404, 'DOCTOR_NOT_FOUND', 'Doctor profile not found.');
    sendSuccess(res, doctor);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/services', async (_req, res, next) => {
  try {
    const services = await prisma.hospitalService.findMany({
      where: { isActive: true },
      include: { department: { select: { id: true, name: true } } },
      orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
    });
    sendSuccess(res, services);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/facilities', async (_req, res, next) => {
  try {
    const facilities = await prisma.facility.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
    sendSuccess(res, facilities);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/articles', async (_req, res, next) => {
  try {
    const articles = await prisma.healthArticle.findMany({
      where: { isActive: true },
      orderBy: { publishedAt: 'desc' },
    });
    sendSuccess(res, articles);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/announcements', async (_req, res, next) => {
  try {
    const notices = await prisma.announcement.findMany({
      where: { isActive: true },
      orderBy: { publishedAt: 'desc' },
    });
    sendSuccess(res, notices);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/careers', async (_req, res, next) => {
  try {
    const careers = await prisma.careerOpening.findMany({ where: { isActive: true }, orderBy: { createdAt: 'desc' } });
    sendSuccess(res, careers);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/faqs', async (_req, res, next) => {
  try {
    const faqs = await prisma.faqItem.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' } });
    sendSuccess(res, faqs);
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/testimonials', async (_req, res, next) => {
  try {
    const testimonials = await prisma.testimonial.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, testimonials);
  } catch (err) {
    next(err);
  }
});

publicRouter.post('/contact', validateBody(publicContactSchema), async (req, res, next) => {
  try {
    const enquiry = await prisma.contactEnquiry.create({ data: req.body });
    sendSuccess(res, enquiry, 201);
  } catch (err) {
    next(err);
  }
});

publicRouter.post('/feedback', validateBody(publicFeedbackSchema), async (req, res, next) => {
  try {
    const feedback = await prisma.patientFeedback.create({
      data: {
        departmentId: req.body.departmentId || null,
        patientName: req.body.patientName || 'Anonymous Visitor',
        rating: req.body.rating,
        comments: req.body.comments,
        isPublic: Boolean(req.body.isPublic),
      },
    });
    sendSuccess(res, feedback, 201);
  } catch (err) {
    next(err);
  }
});
