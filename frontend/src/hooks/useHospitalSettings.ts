import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import type { DepartmentDto, HealthPackageDto, HospitalBranchDto, HospitalSettingsDto } from '../types';

const BRANCH_STORAGE_KEY = 'suvidha.selectedBranchId';
const BRANCH_EVENT_NAME = 'suvidha-branch-change';

export function useHospitalSettings() {
  return useQuery({
    queryKey: ['public-hospital'],
    queryFn: () => api.get<HospitalSettingsDto>('/public/hospital'),
    staleTime: 5 * 60 * 1000,
  });
}

export function useBranches() {
  return useQuery({
    queryKey: ['public-branches'],
    queryFn: () => api.get<HospitalBranchDto[]>('/public/branches'),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCentresOfExcellence() {
  return useQuery({
    queryKey: ['public-coe'],
    queryFn: () => api.get<DepartmentDto[]>('/public/centres-of-excellence'),
    staleTime: 5 * 60 * 1000,
  });
}

export function useHealthPackages(featuredOnly = false) {
  return useQuery({
    queryKey: ['public-packages', featuredOnly],
    queryFn: () =>
      api.get<HealthPackageDto[]>(`/public/packages${featuredOnly ? '?featured=true' : ''}`),
    staleTime: 2 * 60 * 1000,
  });
}

export function useSelectedBranch() {
  const [branchId, setBranchIdState] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(BRANCH_STORAGE_KEY) || '';
  });

  useEffect(() => {
    const sync = () => {
      setBranchIdState(window.localStorage.getItem(BRANCH_STORAGE_KEY) || '');
    };
    window.addEventListener(BRANCH_EVENT_NAME, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(BRANCH_EVENT_NAME, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const setBranchId = (nextBranchId: string) => {
    window.localStorage.setItem(BRANCH_STORAGE_KEY, nextBranchId);
    setBranchIdState(nextBranchId);
    window.dispatchEvent(new Event(BRANCH_EVENT_NAME));
  };

  return [branchId, setBranchId] as const;
}
