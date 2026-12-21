import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { NotificationChannel, NotificationStatus } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/apiResponse.js';

export async function dispatchNotification(input: {
  userId?: string | null;
  patientId?: string | null;
  title: string;
  message: string;
  channels?: NotificationChannel[];
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const channels: NotificationChannel[] = input.channels ?? ['IN_APP'];
  for (const channel of channels) {
    let status: NotificationStatus = 'SENT';
    let sentAt: Date | null = new Date();
    if (
      (channel === 'EMAIL' && env.EMAIL_PROVIDER === 'disabled') ||
      (channel === 'SMS' && env.SMS_PROVIDER === 'disabled') ||
      (channel === 'WHATSAPP' && env.WHATSAPP_PROVIDER === 'disabled')
    ) {
      status = 'SKIPPED_UNCONFIGURED';
      sentAt = null;
    } else if (channel !== 'IN_APP') {
      console.log(`[${channel}Adapter:console] -> ${input.title}: ${input.message}`);
    }
    await prisma.notification.create({
      data: {
        userId: input.userId ?? null,
        patientId: input.patientId ?? null,
        channel,
        title: input.title,
        message: input.message,
        status,
        sentAt,
        metadata: (input.metadata ?? undefined) as object | undefined,
      },
    });
  }
}

export function createGatewayPaymentIntent(invoiceNumber: string, amount: number, currency = 'INR') {
  if (env.PAYMENT_PROVIDER === 'sandbox') {
    return {
      provider: 'sandbox',
      configured: true,
      intentId: `SBX-${invoiceNumber}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      status: 'SANDBOX_READY',
      instructions: `Sandbox payment intent for ${currency} ${amount.toFixed(2)}.`,
    };
  }
  return {
    provider: env.PAYMENT_PROVIDER,
    configured: false,
    intentId: `CFG-${invoiceNumber}`,
    status: 'REQUIRES_CONFIGURATION',
    instructions: `Configure ${env.PAYMENT_PROVIDER} credentials in backend/.env for live processing.`,
  };
}

const ALLOWED_MIME = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/jpg']);

export function isAllowedUploadMime(mimeType: string): boolean {
  return ALLOWED_MIME.has(mimeType.toLowerCase());
}

export async function savePrivateFile(buffer: Buffer, originalName: string): Promise<string> {
  const ext = path.extname(originalName).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.bin';
  const storageKey = `${new Date().toISOString().slice(0, 10)}-${crypto.randomUUID()}${ext}`;
  const baseDir = path.resolve(process.cwd(), env.UPLOAD_DIR);
  await fs.mkdir(baseDir, { recursive: true });
  await fs.writeFile(path.join(baseDir, storageKey), buffer);
  return storageKey;
}

export async function readPrivateFile(storageKey: string): Promise<Buffer> {
  const safeName = path.basename(storageKey);
  const baseDir = path.resolve(process.cwd(), env.UPLOAD_DIR);
  return fs.readFile(path.join(baseDir, safeName));
}

export async function invokeSafeAiAssistant(params: {
  userId: string;
  featureType: 'FAQ_ASSIST' | 'DOCUMENT_SUMMARY' | 'ADMIN_REPORT_SUMMARY';
  promptText: string;
  patientId?: string;
}) {
  if (/\b(diagnose|prescribe|dosage for|emergency triage decision)\b/i.test(params.promptText)) {
    throw new AppError(
      403,
      'CLINICAL_SAFETY_BLOCK',
      'Autonomous AI diagnosis, medication prescribing, and emergency clinical decisions are strictly prohibited.'
    );
  }
  if (params.patientId) {
    const consent = await prisma.consentRecord.findUnique({
      where: {
        patientId_consentType: { patientId: params.patientId, consentType: 'FUTURE_AI_ASSIST' },
      },
    });
    if (!consent?.granted) {
      throw new AppError(403, 'AI_CONSENT_REQUIRED', 'Explicit patient AI consent is required.');
    }
  }
  await prisma.aiInteractionLog.create({
    data: {
      userId: params.userId,
      featureType: params.featureType,
      consentChecked: true,
      promptSummary: params.promptText.slice(0, 120),
      outcomeStatus: env.AI_PROVIDER === 'disabled' ? 'PROVIDER_UNCONFIGURED' : 'PROCESSED',
    },
  });
  return {
    providerStatus: env.AI_PROVIDER,
    configured: env.AI_PROVIDER !== 'disabled',
    safetyBoundary: 'Clinical oversight enforced; no autonomous diagnosis or prescribing.',
  };
}
