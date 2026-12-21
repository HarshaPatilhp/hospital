import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { PERMISSIONS, ROLE_CODES, type AuthUser, type PermissionCode, type RoleCode } from '../types/rbac.js';
import { AppError } from '../utils/apiResponse.js';
import { recordAudit } from '../utils/audit.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionId?: string;
    }
  }
}

interface AccessJwtPayload {
  sub: string;
  sid?: string;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required');
    }

    const token = authHeader.slice(7).trim();
    let payload: AccessJwtPayload;
    try {
      payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessJwtPayload;
    } catch {
      throw new AppError(401, 'TOKEN_INVALID', 'Invalid or expired access token');
    }

    if (payload.sid) {
      const session = await prisma.userSession.findUnique({ where: { id: payload.sid } });
      if (!session || session.revokedAt || session.expiresAt < new Date()) {
        throw new AppError(401, 'SESSION_REVOKED', 'Session has expired or been revoked');
      }
      req.sessionId = session.id;
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        roleAssignments: {
          where: { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
          include: {
            role: {
              include: { permissions: { include: { permission: true } } },
            },
          },
        },
        patientProfile: { select: { id: true, uhid: true } },
        doctorProfile: { select: { id: true, registrationNumber: true } },
        staffProfile: { select: { id: true, employeeCode: true } },
      },
    });

    if (!user || user.deletedAt || user.status !== 'ACTIVE') {
      throw new AppError(401, 'ACCOUNT_INACTIVE', 'User account is inactive or suspended');
    }

    const roleSet = new Set<RoleCode>();
    const permSet = new Set<PermissionCode>();

    for (const assignment of user.roleAssignments) {
      roleSet.add(assignment.role.code as RoleCode);
      for (const rp of assignment.role.permissions) {
        permSet.add(rp.permission.code as PermissionCode);
      }
    }

    req.user = {
      id: user.id,
      email: user.email,
      phone: user.phone,
      fullName: user.fullName,
      status: user.status,
      roles: Array.from(roleSet),
      permissions: Array.from(permSet),
      patientId: user.patientProfile?.id ?? null,
      doctorId: user.doctorProfile?.id ?? null,
      staffId: user.staffProfile?.id ?? null,
      employeeCode: user.staffProfile?.employeeCode ?? user.doctorProfile?.registrationNumber ?? null,
      uhid: user.patientProfile?.uhid ?? null,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuthenticate(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  try {
    const token = authHeader.slice(7).trim();
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessJwtPayload;
    if (payload.sid) {
      const session = await prisma.userSession.findUnique({ where: { id: payload.sid } });
      if (!session || session.revokedAt || session.expiresAt < new Date()) {
        return next();
      }
      req.sessionId = session.id;
    }
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        roleAssignments: {
          where: { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
          include: { role: { include: { permissions: { include: { permission: true } } } } },
        },
        patientProfile: { select: { id: true, uhid: true } },
        doctorProfile: { select: { id: true, registrationNumber: true } },
        staffProfile: { select: { id: true, employeeCode: true } },
      },
    });
    if (user && !user.deletedAt && user.status === 'ACTIVE') {
      const roleSet = new Set<RoleCode>();
      const permSet = new Set<PermissionCode>();
      for (const assignment of user.roleAssignments) {
        roleSet.add(assignment.role.code as RoleCode);
        for (const rp of assignment.role.permissions) {
          permSet.add(rp.permission.code as PermissionCode);
        }
      }
      req.user = {
        id: user.id,
        email: user.email,
        phone: user.phone,
        fullName: user.fullName,
        status: user.status,
        roles: Array.from(roleSet),
        permissions: Array.from(permSet),
        patientId: user.patientProfile?.id ?? null,
        doctorId: user.doctorProfile?.id ?? null,
        staffId: user.staffProfile?.id ?? null,
        employeeCode: user.staffProfile?.employeeCode ?? user.doctorProfile?.registrationNumber ?? null,
        uhid: user.patientProfile?.uhid ?? null,
      };
    }
  } catch {
    // Public route continues gracefully without authenticated user when optional token is invalid
  }
  return next();
}

export function requirePermission(...required: PermissionCode[]) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (req.user.roles.includes(ROLE_CODES.SUPER_ADMIN)) {
      return next();
    }
    const ok = required.every((p) => req.user!.permissions.includes(p));
    if (!ok) {
      await recordAudit({
        actorId: req.user.id,
        actorRole: req.user.roles[0],
        action: 'SECURITY_ACCESS_DENIED',
        resourceType: 'Endpoint',
        resourceId: `${req.method} ${req.originalUrl}`,
        metadata: { requiredPermissions: required },
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      return next(new AppError(403, 'FORBIDDEN', 'Insufficient permissions for this operation.'));
    }
    return next();
  };
}

export function requireAnyPermission(...allowed: PermissionCode[]) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (req.user.roles.includes(ROLE_CODES.SUPER_ADMIN)) {
      return next();
    }
    const ok = allowed.some((p) => req.user!.permissions.includes(p));
    if (!ok) {
      await recordAudit({
        actorId: req.user.id,
        actorRole: req.user.roles[0],
        action: 'SECURITY_ACCESS_DENIED',
        resourceType: 'Endpoint',
        resourceId: `${req.method} ${req.originalUrl}`,
        metadata: { allowedPermissions: allowed },
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      return next(new AppError(403, 'FORBIDDEN', 'Insufficient permissions for this resource.'));
    }
    return next();
  };
}

export async function assertPatientClinicalAccess(actor: AuthUser, patientId: string): Promise<void> {
  if (actor.roles.includes(ROLE_CODES.SUPER_ADMIN)) return;
  if (actor.roles.includes(ROLE_CODES.PATIENT) && actor.patientId === patientId) return;

  if (actor.roles.includes(ROLE_CODES.DOCTOR) && actor.doctorId) {
    const [appt, visit, admission, emergency] = await Promise.all([
      prisma.appointment.findFirst({ where: { patientId, doctorId: actor.doctorId }, select: { id: true } }),
      prisma.patientVisit.findFirst({ where: { patientId, doctorId: actor.doctorId }, select: { id: true } }),
      prisma.admission.findFirst({ where: { patientId, attendingDoctorId: actor.doctorId }, select: { id: true } }),
      prisma.emergencyCase.findFirst({ where: { patientId, assignedDoctorId: actor.doctorId }, select: { id: true } }),
    ]);
    if (appt || visit || admission || emergency) return;
    throw new AppError(403, 'CLINICAL_CARE_TEAM_REQUIRED', 'Doctors may only access clinical charts for patients under their care.');
  }

  if (actor.roles.includes(ROLE_CODES.NURSE)) {
    const [admission, emergency] = await Promise.all([
      prisma.admission.findFirst({ where: { patientId }, select: { id: true } }),
      prisma.emergencyCase.findFirst({ where: { patientId }, select: { id: true } }),
    ]);
    if (admission || emergency) return;
  }

  if (actor.roles.includes(ROLE_CODES.LAB_APPROVER) && actor.permissions.includes(PERMISSIONS.LAB_REPORT_VERIFY)) {
    return;
  }

  await recordAudit({
    actorId: actor.id,
    actorRole: actor.roles[0],
    action: 'SECURITY_CLINICAL_ACCESS_DENIED',
    resourceType: 'Patient',
    resourceId: patientId,
  });
  throw new AppError(403, 'CLINICAL_ACCESS_DENIED', 'Access to clinical records is restricted.');
}
