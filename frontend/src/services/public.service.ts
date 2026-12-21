import { api } from '../api/client';

export const publicService = {
  getHospital: () => api.get('/public/hospital'),
  getDepartments: () => api.get('/public/departments'),
  getDoctors: () => api.get('/public/doctors'),
};
