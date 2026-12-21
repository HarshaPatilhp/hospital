import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

declare global {
  // eslint-disable-next-line no-var
  var __suvidhaBackendPrisma: PrismaClient | undefined;
}

export const prisma: PrismaClient =
  globalThis.__suvidhaBackendPrisma ??
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.NODE_ENV !== 'production') {
  globalThis.__suvidhaBackendPrisma = prisma;
}
