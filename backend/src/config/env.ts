import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('suvidha-dev-access-secret-key-2026-replace-in-prod'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('suvidha-dev-refresh-secret-key-2026-replace-in-prod'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/)
    .default('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'),
  STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
  UPLOAD_DIR: z.string().default('./storage/uploads'),
  MAX_FILE_SIZE_MB: z.coerce.number().int().positive().default(10),
  EMAIL_PROVIDER: z.enum(['console', 'smtp', 'disabled']).default('console'),
  SMS_PROVIDER: z.enum(['console', 'twilio', 'disabled']).default('console'),
  WHATSAPP_PROVIDER: z.enum(['console', 'meta', 'disabled']).default('disabled'),
  PAYMENT_PROVIDER: z.enum(['sandbox', 'razorpay', 'stripe']).default('sandbox'),
  AI_PROVIDER: z.enum(['disabled', 'configured']).default('disabled'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('[env] Invalid configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid backend environment variables');
}

export const env = parsed.data;
