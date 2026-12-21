import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { ROLE_CODES, type PermissionCode, type RoleCode } from '../types/rbac.js';
import { AppError } from '../utils/apiResponse.js';
import { recordAudit } from '../utils/audit.js';
import { generateReferenceCode } from '../utils/codes.js';
import { generateOtpCode, hashPassword, sha256, verifyPassword } from '../utils/crypto.js';
import { dispatchNotification } from './integrations.service.js';

function issueTokens(userId: string, sessionId: string) {
  const accessToken = jwt.sign({ sub: userId, sid: sessionId }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
  const refreshRaw = crypto.randomBytes(48).toString('hex');
  return { accessToken, refreshRaw };
}

async function createSessionResponse(
  user: {
    id: string;
    email: string | null;
    phone: string | null;
    fullName: string;
    status: string;
    roleAssignments: { role: { code: string; permissions: { permission: { code: string } }[] } }[];
    patientProfile: { id: string; uhid: string } | null;
    doctorProfile: { id: string; registrationNumber: string } | null;
    staffProfile: { id: string; employeeCode: string } | null;
  },
  identifier: string,
  meta: { ip?: string; userAgent?: string }
) {
  const refreshExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const session = await prisma.userSession.create({
    data: {
      userId: user.id,
      refreshTokenHash: crypto.randomBytes(32).toString('hex'),
      ipAddress: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
      expiresAt: refreshExpires,
    },
  });

  const { accessToken, refreshRaw } = issueTokens(user.id, session.id);

  await prisma.$transaction([
    prisma.userSession.update({
      where: { id: session.id },
      data: { refreshTokenHash: sha256(refreshRaw) },
    }),
    prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
    }),
    prisma.loginActivity.create({
      data: {
        userId: user.id,
        identifier,
        success: true,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
      },
    }),
  ]);

  const roles = Array.from(new Set(user.roleAssignments.map((r) => r.role.code as RoleCode)));
  const permissions = Array.from(
    new Set(
      user.roleAssignments.flatMap((r) =>
        r.role.permissions.map((p) => p.permission.code as PermissionCode)
      )
    )
  );

  await recordAudit({
    actorId: user.id,
    actorRole: roles[0] ?? 'USER',
    action: 'USER_LOGIN',
    resourceType: 'UserSession',
    resourceId: session.id,
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
  });

  return {
    accessToken,
    refreshToken: refreshRaw,
    user: {
      id: user.id,
      email: user.email,
      phone: user.phone,
      fullName: user.fullName,
      status: user.status,
      roles,
      permissions,
      patientId: user.patientProfile?.id ?? null,
      doctorId: user.doctorProfile?.id ?? null,
      staffId: user.staffProfile?.id ?? null,
      uhid: user.patientProfile?.uhid ?? null,
      employeeCode: user.staffProfile?.employeeCode ?? user.doctorProfile?.registrationNumber ?? null,
    },
  };
}

export async function registerPatient(
  input: {
    fullName: string;
    email?: string;
    phone?: string;
    password: string;
    gender: 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';
    dateOfBirth?: string;
    acceptTerms: boolean;
  },
  meta: { ip?: string; userAgent?: string }
) {
  const cleanEmail = input.email?.trim() ? input.email.trim().toLowerCase() : null;
  const cleanPhone = input.phone?.trim() ? input.phone.trim() : null;

  const existing = await prisma.user.findFirst({
    where: {
      OR: [...(cleanEmail ? [{ email: cleanEmail }] : []), ...(cleanPhone ? [{ phone: cleanPhone }] : [])],
    },
  });
  if (existing) {
    throw new AppError(409, 'ACCOUNT_EXISTS', 'An account already exists with this email or mobile.');
  }

  const patientRole = await prisma.role.findUnique({ where: { code: ROLE_CODES.PATIENT } });
  if (!patientRole) {
    throw new AppError(500, 'SYSTEM_CONFIG_ERROR', 'Patient role is not initialized.');
  }

  const otp = generateOtpCode();
  const target = cleanPhone ?? cleanEmail!;

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: cleanEmail,
        phone: cleanPhone,
        fullName: input.fullName,
        passwordHash: hashPassword(input.password),
        status: 'PENDING_VERIFICATION',
      },
    });
    await tx.userRoleAssignment.create({ data: { userId: user.id, roleId: patientRole.id } });
    const patient = await tx.patient.create({
      data: {
        uhid: generateReferenceCode('KSH'),
        userId: user.id,
        fullName: input.fullName,
        gender: input.gender,
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
        phone: cleanPhone,
        email: cleanEmail,
      },
    });
    await tx.consentRecord.create({
      data: {
        patientId: patient.id,
        consentType: 'PORTAL_TERMS',
        granted: input.acceptTerms,
        recordedIp: meta.ip ?? null,
      },
    });
    await tx.otpVerification.create({
      data: {
        userId: user.id,
        target,
        purpose: 'REGISTER_VERIFY',
        codeHash: sha256(otp),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });
    return { user, patient };
  });

  await dispatchNotification({
    userId: created.user.id,
    patientId: created.patient.id,
    title: 'Verification Code — K. SUVIDHA HOSPITAL',
    message: `Your verification OTP is ${otp}. Valid for 10 minutes.`,
    channels: [cleanPhone ? 'SMS' : 'EMAIL'],
  });

  return {
    userId: created.user.id,
    uhid: created.patient.uhid,
    verificationTarget: target,
    message: 'Registration created. Please verify OTP to activate your Patient Portal account.',
    ...(env.NODE_ENV !== 'production' ? { devOtpPreview: otp } : {}),
  };
}

/**
 * Separate Patient Portal authentication.
 * Accepts Patient UHID, registered mobile number, or email.
 * Never grants staff privileges and rejects staff-only logins.
 */
export async function loginPatientPortal(
  identifier: string,
  password: string,
  meta: { ip?: string; userAgent?: string }
) {
  const clean = identifier.trim();
  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      OR: [
        { email: clean.toLowerCase() },
        { phone: clean },
        { patientProfile: { uhid: { equals: clean, mode: 'insensitive' } } },
      ],
    },
    include: {
      roleAssignments: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
      patientProfile: { select: { id: true, uhid: true } },
      doctorProfile: { select: { id: true, registrationNumber: true } },
      staffProfile: { select: { id: true, employeeCode: true } },
    },
  });

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid Patient ID, mobile, email, or password.');
  }

  const isPatient = user.roleAssignments.some((ra) => ra.role.code === ROLE_CODES.PATIENT);
  if (!isPatient || !user.patientProfile) {
    await recordAudit({
      actorId: user.id,
      action: 'SECURITY_PORTAL_CROSS_LOGIN_BLOCKED',
      resourceType: 'PatientPortalLogin',
      ipAddress: meta.ip,
    });
    throw new AppError(
      403,
      'USE_STAFF_LOGIN',
      'Staff and clinical accounts must sign in through the dedicated Staff Login portal.'
    );
  }

  await verifyUserActiveAndPassword(user, clean, password, meta);
  return createSessionResponse(user, clean, meta);
}

/**
 * Separate Staff Portal authentication.
 * Accepts Employee Code, Doctor Registration No, or registered staff email.
 * Rejects patient-only accounts and ignores any client role hints.
 */
export async function loginStaffPortal(
  identifier: string,
  password: string,
  meta: { ip?: string; userAgent?: string }
) {
  const clean = identifier.trim();
  const user = await prisma.user.findFirst({
    where: {
      deletedAt: null,
      OR: [
        { email: clean.toLowerCase() },
        { staffProfile: { employeeCode: { equals: clean, mode: 'insensitive' } } },
        { doctorProfile: { registrationNumber: { equals: clean, mode: 'insensitive' } } },
      ],
    },
    include: {
      roleAssignments: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
      patientProfile: { select: { id: true, uhid: true } },
      doctorProfile: { select: { id: true, registrationNumber: true } },
      staffProfile: { select: { id: true, employeeCode: true } },
    },
  });

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid Staff ID, email, or password.');
  }

  const hasStaffRole = user.roleAssignments.some((ra) => ra.role.code !== ROLE_CODES.PATIENT);
  if (!hasStaffRole) {
    await recordAudit({
      actorId: user.id,
      action: 'SECURITY_PATIENT_AT_STAFF_LOGIN_BLOCKED',
      resourceType: 'StaffPortalLogin',
      ipAddress: meta.ip,
    });
    throw new AppError(
      403,
      'USE_PATIENT_PORTAL',
      'Patient accounts must sign in through the Patient Portal.'
    );
  }

  await verifyUserActiveAndPassword(user, clean, password, meta);
  return createSessionResponse(user, clean, meta);
}

async function verifyUserActiveAndPassword(
  user: {
    id: string;
    passwordHash: string;
    status: string;
    failedLoginAttempts: number;
    lockedUntil: Date | null;
  },
  identifier: string,
  password: string,
  meta: { ip?: string; userAgent?: string }
) {
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new AppError(423, 'ACCOUNT_LOCKED', 'Account temporarily locked due to failed login attempts.');
  }
  if (user.status === 'PENDING_VERIFICATION') {
    throw new AppError(403, 'VERIFICATION_REQUIRED', 'Complete OTP verification before signing in.');
  }
  if (user.status !== 'ACTIVE') {
    throw new AppError(403, 'ACCOUNT_INACTIVE', 'Account is inactive. Contact hospital administration.');
  }
  if (!verifyPassword(password, user.passwordHash)) {
    const attempts = user.failedLoginAttempts + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: attempts,
        lockedUntil: attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null,
      },
    });
    await prisma.loginActivity.create({
      data: { userId: user.id, identifier, success: false, reason: 'WRONG_PASSWORD', ipAddress: meta.ip },
    });
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid credentials.');
  }
}

export async function requestOtp(target: string, purpose: 'REGISTER_VERIFY' | 'LOGIN_OTP' | 'PASSWORD_RESET') {
  const clean = target.trim();
  const user = await prisma.user.findFirst({
    where: { OR: [{ email: clean.toLowerCase() }, { phone: clean }], deletedAt: null },
  });
  if (!user) {
    return { message: 'If a matching account exists, an OTP has been issued.' };
  }
  const otp = generateOtpCode();
  await prisma.otpVerification.create({
    data: {
      userId: user.id,
      target: clean,
      purpose,
      codeHash: sha256(otp),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    },
  });
  await dispatchNotification({
    userId: user.id,
    title: 'One-Time Verification Code',
    message: `Your K. SUVIDHA HOSPITAL verification code is ${otp}.`,
    channels: [clean.includes('@') ? 'EMAIL' : 'SMS'],
  });
  return {
    message: 'Verification code sent.',
    ...(env.NODE_ENV !== 'production' ? { devOtpPreview: otp } : {}),
  };
}

export async function loginPatientWithOtp(
  target: string,
  otp: string,
  meta: { ip?: string; userAgent?: string }
) {
  const clean = target.trim();
  const record = await prisma.otpVerification.findFirst({
    where: { target: { in: [clean, clean.toLowerCase()] }, purpose: 'LOGIN_OTP', verifiedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  if (!record || record.expiresAt < new Date() || !record.userId) {
    throw new AppError(400, 'OTP_EXPIRED', 'OTP is invalid or expired.');
  }
  if (record.codeHash !== sha256(otp)) {
    throw new AppError(400, 'OTP_INVALID', 'Incorrect verification code.');
  }

  const user = await prisma.user.findUnique({
    where: { id: record.userId },
    include: {
      roleAssignments: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
      patientProfile: { select: { id: true, uhid: true } },
      doctorProfile: { select: { id: true, registrationNumber: true } },
      staffProfile: { select: { id: true, employeeCode: true } },
    },
  });

  if (!user || user.status !== 'ACTIVE' || !user.patientProfile) {
    throw new AppError(403, 'PATIENT_OTP_ONLY', 'OTP sign-in is available for active patient accounts only.');
  }

  await prisma.otpVerification.update({ where: { id: record.id }, data: { verifiedAt: new Date() } });
  return createSessionResponse(user, clean, meta);
}

export async function verifyOtpCode(
  target: string,
  purpose: 'REGISTER_VERIFY' | 'LOGIN_OTP' | 'PASSWORD_RESET',
  otp: string
) {
  const clean = target.trim();
  const record = await prisma.otpVerification.findFirst({
    where: { target: { in: [clean, clean.toLowerCase()] }, purpose, verifiedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  if (!record || record.expiresAt < new Date()) {
    throw new AppError(400, 'OTP_EXPIRED', 'Verification code is invalid or expired.');
  }
  if (record.codeHash !== sha256(otp)) {
    throw new AppError(400, 'OTP_INVALID', 'Incorrect verification code.');
  }
  await prisma.$transaction(async (tx) => {
    await tx.otpVerification.update({ where: { id: record.id }, data: { verifiedAt: new Date() } });
    if (record.userId && purpose === 'REGISTER_VERIFY') {
      await tx.user.update({
        where: { id: record.userId },
        data: {
          status: 'ACTIVE',
          emailVerified: clean.includes('@') ? true : undefined,
          phoneVerified: !clean.includes('@') ? true : undefined,
        },
      });
    }
  });
  return { verified: true, message: 'Verification successful.' };
}

export async function rotateRefreshToken(refreshToken: string, meta: { ip?: string; userAgent?: string }) {
  const session = await prisma.userSession.findUnique({ where: { refreshTokenHash: sha256(refreshToken) } });
  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    throw new AppError(401, 'REFRESH_INVALID', 'Invalid or expired refresh token.');
  }
  const { accessToken, refreshRaw } = issueTokens(session.userId, session.id);
  await prisma.userSession.update({
    where: { id: session.id },
    data: { refreshTokenHash: sha256(refreshRaw), lastActiveAt: new Date(), ipAddress: meta.ip ?? session.ipAddress },
  });
  return { accessToken, refreshToken: refreshRaw };
}

export async function resetPasswordWithOtp(target: string, otp: string, newPassword: string) {
  const clean = target.trim();
  const record = await prisma.otpVerification.findFirst({
    where: { target: { in: [clean, clean.toLowerCase()] }, purpose: 'PASSWORD_RESET', verifiedAt: null },
    orderBy: { createdAt: 'desc' },
  });
  if (!record || record.expiresAt < new Date() || record.codeHash !== sha256(otp) || !record.userId) {
    throw new AppError(400, 'OTP_INVALID', 'Reset code invalid or expired.');
  }
  await prisma.$transaction([
    prisma.otpVerification.update({ where: { id: record.id }, data: { verifiedAt: new Date() } }),
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash: hashPassword(newPassword), failedLoginAttempts: 0, lockedUntil: null } }),
    prisma.userSession.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  return { message: 'Password updated successfully.' };
}
