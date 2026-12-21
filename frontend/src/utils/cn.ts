import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { ROLE_CODES, type AuthUser } from '../types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getDashboardHomeForUser(user: AuthUser): string {
  const roles = user.roles;
  if (roles.includes(ROLE_CODES.SUPER_ADMIN)) return '/dashboard/super-admin';
  if (roles.includes(ROLE_CODES.HOSPITAL_ADMIN)) return '/dashboard/admin';
  if (roles.includes(ROLE_CODES.HOSPITAL_MANAGER)) return '/dashboard/manager';
  if (roles.includes(ROLE_CODES.DOCTOR)) return '/dashboard/doctor';
  if (roles.includes(ROLE_CODES.NURSE)) return '/dashboard/nurse';
  if (roles.includes(ROLE_CODES.RECEPTIONIST)) return '/dashboard/reception';
  if (roles.includes(ROLE_CODES.LAB_TECHNICIAN) || roles.includes(ROLE_CODES.LAB_APPROVER)) {
    return '/dashboard/lab';
  }
  if (roles.includes(ROLE_CODES.PHARMACIST)) return '/dashboard/pharmacy';
  if (roles.includes(ROLE_CODES.BILLING_EXECUTIVE)) return '/dashboard/billing';
  return '/dashboard/patient';
}
