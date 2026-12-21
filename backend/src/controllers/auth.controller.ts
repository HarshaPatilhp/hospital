import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/prisma.js';
import * as authService from '../services/auth.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function registerPatientController(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await authService.registerPatient(req.body, {
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });
    sendSuccess(res, data, 201);
  } catch (err) {
    next(err);
  }
}

export async function patientLoginController(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await authService.loginPatientPortal(req.body.identifier, req.body.password, {
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function staffLoginController(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await authService.loginStaffPortal(req.body.identifier, req.body.password, {
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function requestOtpController(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await authService.requestOtp(req.body.target, req.body.purpose);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function patientOtpLoginController(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await authService.loginPatientWithOtp(req.body.target, req.body.otp, {
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function verifyOtpController(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await authService.verifyOtpCode(req.body.target, req.body.purpose, req.body.otp);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function refreshController(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await authService.rotateRefreshToken(req.body.refreshToken, {
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function logoutController(req: Request, res: Response, next: NextFunction) {
  try {
    if (req.sessionId) {
      await prisma.userSession.update({ where: { id: req.sessionId }, data: { revokedAt: new Date() } });
    }
    sendSuccess(res, { loggedOut: true });
  } catch (err) {
    next(err);
  }
}

export async function forgotPasswordController(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await authService.requestOtp(req.body.target, 'PASSWORD_RESET');
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export async function resetPasswordController(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await authService.resetPasswordWithOtp(req.body.target, req.body.otp, req.body.newPassword);
    sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
}

export function meController(req: Request, res: Response) {
  sendSuccess(res, req.user);
}
