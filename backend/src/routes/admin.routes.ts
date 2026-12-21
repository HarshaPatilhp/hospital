import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { PERMISSIONS } from '../types/rbac.js';
import { AppError, routeParam, sendSuccess } from '../utils/apiResponse.js';
import { recordAudit } from '../utils/audit.js';
import { hashPassword } from '../utils/crypto.js';
import { updateHospitalSettingsSchema } from '../validators/schemas.js';

export const adminRouter = Router();

adminRouter.use(authenticate);

adminRouter.get('/settings', requirePermission(PERMISSIONS.HOSPITAL_CONFIG_EDIT), async (_req, res, next) => {
  try {
    const settings = await prisma.hospitalSettings.findUnique({ where: { id: 'default' } });
    sendSuccess(res, settings);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/settings', requirePermission(PERMISSIONS.HOSPITAL_CONFIG_EDIT), validateBody(updateHospitalSettingsSchema), async (req, res, next) => {
  try {
    const updated = await prisma.hospitalSettings.update({ where: { id: 'default' }, data: req.body });
    await recordAudit({
      actorId: req.user!.id,
      actorRole: req.user!.roles[0],
      action: 'HOSPITAL_SETTINGS_UPDATED',
      resourceType: 'HospitalSettings',
      resourceId: 'default',
      newData: req.body,
      ipAddress: req.ip,
    });
    sendSuccess(res, updated);
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/departments',
  requirePermission(PERMISSIONS.DEPARTMENT_MANAGE),
  validateBody(
    z.object({
      code: z.string().trim().min(2),
      name: z.string().trim().min(2),
      slug: z.string().trim().min(2),
      summary: z.string().trim().min(4),
      description: z.string().trim().min(4),
      floorOrWing: z.string().optional(),
      isSampleData: z.boolean().default(false),
    })
  ),
  async (req, res, next) => {
    try {
      const dept = await prisma.department.create({ data: req.body });
      sendSuccess(res, dept, 201);
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get('/doctors', requirePermission(PERMISSIONS.DOCTOR_MANAGE), async (_req, res, next) => {
  try {
    const doctors = await prisma.doctor.findMany({
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true, status: true } },
        department: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, doctors);
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/doctors/:id',
  requirePermission(PERMISSIONS.DOCTOR_MANAGE),
  validateBody(
    z.object({
      specialization: z.string().optional(),
      qualifications: z.string().optional(),
      consultationFee: z.number().nonnegative().optional(),
      isAvailableForOpd: z.boolean().optional(),
      isActive: z.boolean().optional(),
      isSampleData: z.boolean().optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const updated = await prisma.doctor.update({
        where: { id: routeParam(req.params.id) },
        data: req.body,
      });
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get('/staff', requirePermission(PERMISSIONS.STAFF_VIEW), async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        status: true,
        lastLoginAt: true,
        roleAssignments: { include: { role: { select: { id: true, code: true, name: true } } } },
        staffProfile: { include: { department: { select: { name: true } } } },
        doctorProfile: { select: { registrationNumber: true, specialization: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });
    sendSuccess(res, users);
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/staff',
  requirePermission(PERMISSIONS.STAFF_CREATE),
  validateBody(
    z.object({
      fullName: z.string().trim().min(2),
      email: z.string().email(),
      phone: z.string().trim().min(8),
      password: z.string().min(8),
      roleCode: z.string().min(2),
      employeeCode: z.string().trim().min(2),
      designation: z.string().trim().min(2),
      departmentId: z.string().optional().nullable(),
    })
  ),
  async (req, res, next) => {
    try {
      const role = await prisma.role.findUnique({ where: { code: req.body.roleCode } });
      if (!role) throw new AppError(404, 'ROLE_NOT_FOUND', 'Role not found.');

      const created = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: req.body.email.toLowerCase(),
            phone: req.body.phone,
            fullName: req.body.fullName,
            passwordHash: hashPassword(req.body.password),
            status: 'ACTIVE',
            emailVerified: true,
            phoneVerified: true,
          },
        });
        await tx.userRoleAssignment.create({
          data: { userId: user.id, roleId: role.id, departmentId: req.body.departmentId ?? null, assignedBy: req.user!.id },
        });
        const staff = await tx.staff.create({
          data: {
            userId: user.id,
            employeeCode: req.body.employeeCode,
            designation: req.body.designation,
            departmentId: req.body.departmentId ?? null,
          },
        });
        return { userId: user.id, staff };
      });
      await recordAudit({
        actorId: req.user!.id,
        actorRole: req.user!.roles[0],
        action: 'STAFF_CREATED',
        resourceType: 'Staff',
        resourceId: created.staff.id,
        ipAddress: req.ip,
      });
      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.patch(
  '/staff/:userId',
  requirePermission(PERMISSIONS.STAFF_EDIT),
  validateBody(z.object({ status: z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED']).optional() })),
  async (req, res, next) => {
    try {
      const userId = routeParam(req.params.userId);
      if (req.body.status) {
        await prisma.user.update({ where: { id: userId }, data: { status: req.body.status } });
      }
      sendSuccess(res, { updated: true });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get('/roles', requirePermission(PERMISSIONS.STAFF_MANAGE_PERMISSIONS), async (_req, res, next) => {
  try {
    const [roles, allPermissions] = await Promise.all([
      prisma.role.findMany({
        include: { permissions: { include: { permission: true } } },
        orderBy: { code: 'asc' },
      }),
      prisma.permission.findMany({ orderBy: { code: 'asc' } }),
    ]);
    sendSuccess(res, { roles, allPermissions });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/roles/:id/permissions',
  requirePermission(PERMISSIONS.STAFF_MANAGE_PERMISSIONS),
  validateBody(z.object({ permissionIds: z.array(z.string()) })),
  async (req, res, next) => {
    try {
      const roleId = routeParam(req.params.id);
      await prisma.$transaction(async (tx) => {
        await tx.rolePermission.deleteMany({ where: { roleId } });
        if (req.body.permissionIds.length > 0) {
          await tx.rolePermission.createMany({
            data: req.body.permissionIds.map((permissionId: string) => ({ roleId, permissionId })),
          });
        }
      });

      await recordAudit({
        actorId: req.user!.id,
        actorRole: req.user!.roles[0],
        action: 'RBAC_PERMISSIONS_UPDATED',
        resourceType: 'Role',
        resourceId: roleId,
        newData: req.body,
        ipAddress: req.ip,
      });
      sendSuccess(res, { updated: true });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get('/audit-logs', requirePermission(PERMISSIONS.AUDIT_VIEW), async (_req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      include: { actor: { select: { fullName: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });
    sendSuccess(res, logs);
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/duplicates', requirePermission(PERMISSIONS.PATIENT_EDIT), async (_req, res, next) => {
  try {
    const patients = await prisma.patient.findMany({
      where: { deletedAt: null, phone: { not: null } },
      select: { id: true, uhid: true, fullName: true, phone: true, createdAt: true },
      orderBy: { phone: 'asc' },
    });
    const byPhone = new Map<string, typeof patients>();
    for (const p of patients) {
      if (!p.phone) continue;
      const list = byPhone.get(p.phone) ?? [];
      list.push(p);
      byPhone.set(p.phone, list);
    }
    const potentialDuplicates = Array.from(byPhone.entries())
      .filter(([, group]) => group.length > 1)
      .map(([phone, records]) => ({ phone, records }));
    sendSuccess(res, potentialDuplicates);
  } catch (err) {
    next(err);
  }
});
