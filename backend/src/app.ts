import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { errorHandler } from './middleware/errorHandler.js';
import { adminRouter } from './routes/admin.routes.js';
import { analyticsRouter } from './routes/analytics.routes.js';
import { appointmentsRouter } from './routes/appointments.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { billingRouter } from './routes/billing.routes.js';
import { careServicesRouter } from './routes/careServices.routes.js';
import { clinicalRouter } from './routes/clinical.routes.js';
import { emergencyRouter } from './routes/emergency.routes.js';
import { aiRouter, filesRouter, notificationsRouter } from './routes/governance.routes.js';
import { laboratoryRouter } from './routes/laboratory.routes.js';
import { nursingRouter } from './routes/nursing.routes.js';
import { operationsRouter } from './routes/operations.routes.js';
import { patientsRouter } from './routes/patients.routes.js';
import { pharmacyRouter } from './routes/pharmacy.routes.js';
import { publicRouter } from './routes/public.routes.js';
import { receptionRouter } from './routes/reception.routes.js';
import { sendError, sendSuccess } from './utils/apiResponse.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()), credentials: true }));
  app.use(express.json({ limit: '2mb' }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'test' ? 500 : 80,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts.' },
    },
  });

  app.get('/api/v1/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      sendSuccess(res, {
        status: 'ok',
        service: 'suvidha-hospital-backend',
        database: 'connected',
        timestamp: new Date().toISOString(),
      });
    } catch {
      sendError(res, 503, 'DB_UNAVAILABLE', 'Database connectivity check failed');
    }
  });

  app.use('/api/v1/public', publicRouter);
  app.use('/api/v1/services-hub', careServicesRouter);
  app.use('/api/v1/auth', authLimiter, authRouter);
  app.use('/api/v1/patients', patientsRouter);
  app.use('/api/v1/appointments', appointmentsRouter);
  app.use('/api/v1/clinical', clinicalRouter);
  app.use('/api/v1/reception', receptionRouter);
  app.use('/api/v1/operations', operationsRouter);
  app.use('/api/v1/nursing', nursingRouter);
  app.use('/api/v1/emergency', emergencyRouter);
  app.use('/api/v1/lab', laboratoryRouter);
  app.use('/api/v1/pharmacy', pharmacyRouter);
  app.use('/api/v1/billing', billingRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/analytics', analyticsRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/files', filesRouter);
  app.use('/api/v1/ai', aiRouter);

  app.use((_req, res) => {
    sendError(res, 404, 'NOT_FOUND', 'Requested API endpoint does not exist.');
  });

  app.use(errorHandler);
  return app;
}
