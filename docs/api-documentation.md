# K. SUVIDHA HOSPITAL — REST API Documentation

Base URL: `/api/v1`

## Authentication Endpoints
- `POST /auth/patient/register` — Patient registration with OTP generation
- `POST /auth/patient/login` — Patient login (UHID / mobile / email + password)
- `POST /auth/patient/otp/request` & `POST /auth/patient/otp/login` — Patient OTP login flow
- `POST /auth/staff/login` — Staff login (Employee Code / Email + password)
- `POST /auth/otp/verify` — Account activation OTP verification
- `POST /auth/refresh` — Refresh token rotation
- `POST /auth/logout` — Revoke current session
- `POST /auth/password/forgot` & `POST /auth/password/reset`
- `GET /auth/me` — Authenticated identity, server-verified roles, and granular permission array

## Public Endpoints
- `GET /health`
- `GET /public/hospital`, `GET /public/departments`, `GET /public/doctors`, `GET /public/doctors/:id`, `GET /public/services`, `GET /public/facilities`, `GET /public/articles`, `GET /public/announcements`, `GET /public/faqs`, `GET /public/testimonials`, `GET /public/careers`
- `POST /public/contact`, `POST /public/feedback`

## Role-Protected & Field-Projected Endpoints
- `/patients/*` — Patient self-portal + permission-projected patient registry (`GET /patients`, `POST /patients`, `PATCH /patients/:id`, `DELETE /patients/:id`)
- `/appointments/*` — Slot search, atomic booking, reschedule, cancel, check-in
- `/clinical/*` — Doctor schedule, care-team guarded charts, consultations, diagnoses, prescriptions
- `/reception/*` — Basic-field search, walk-in registration, queue board, doctor availability
- `/operations/*` — Wards, beds, atomic admissions, transfers, discharges
- `/nursing/*` — Ward patient list, vitals, MAR, nursing notes, handovers, escalations
- `/emergency/*` — Rapid/unknown intake, qualified triage
- `/lab/*` — Test catalog, orders, sample collection, result entry, `lab_report.verify` publish gate
- `/pharmacy/*` — Catalog, batch intake, FEFO dispensing, movements
- `/billing/*` — Invoices, payments, `billing.discount.apply`, `billing.refund`
- `/admin/*` & `/analytics/*` — Settings, doctors, staff, RBAC permission matrix editor (`staff.manage_permissions`), audit logs, real DB KPIs & CSV export
