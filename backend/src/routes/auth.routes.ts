import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  patientLoginSchema,
  patientOtpLoginSchema,
  registerPatientSchema,
  requestOtpSchema,
  resetPasswordSchema,
  staffLoginSchema,
  verifyOtpSchema,
} from '../validators/schemas.js';

export const authRouter = Router();

authRouter.post('/patient/register', validateBody(registerPatientSchema), ctrl.registerPatientController);
authRouter.post('/patient/login', validateBody(patientLoginSchema), ctrl.patientLoginController);
authRouter.post('/patient/otp/login', validateBody(patientOtpLoginSchema), ctrl.patientOtpLoginController);
authRouter.post('/staff/login', validateBody(staffLoginSchema), ctrl.staffLoginController);
authRouter.post('/otp/request', validateBody(requestOtpSchema), ctrl.requestOtpController);
authRouter.post('/otp/verify', validateBody(verifyOtpSchema), ctrl.verifyOtpController);
authRouter.post('/refresh', validateBody(z.object({ refreshToken: z.string().min(10) })), ctrl.refreshController);
authRouter.post('/logout', authenticate, ctrl.logoutController);
authRouter.post('/password/forgot', validateBody(z.object({ target: z.string().min(3) })), ctrl.forgotPasswordController);
authRouter.post('/password/reset', validateBody(resetPasswordSchema), ctrl.resetPasswordController);
authRouter.get('/me', authenticate, ctrl.meController);
