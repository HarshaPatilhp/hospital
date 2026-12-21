import { prisma } from '../config/prisma.js';
import type { AuthUser } from '../types/rbac.js';
import { projectPatientForActor } from '../utils/fieldProjection.js';

export async function findProjectedPatientById(patientId: string, actor: AuthUser) {
  const patient = await prisma.patient.findFirst({
    where: { id: patientId, deletedAt: null },
    include: { contacts: true },
  });
  if (!patient) return null;
  return projectPatientForActor(patient, actor);
}
