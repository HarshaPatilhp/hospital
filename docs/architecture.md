# K. SUVIDHA HOSPITAL — System Architecture

## 1. Strict Frontend & Backend Separation
- `frontend/`: Standalone Vite + React + TypeScript SPA communicating exclusively over REST JSON (`/api/v1`) via Axios/Fetch client wrappers. Contains zero database drivers, secrets, or privileged business rules.
- `backend/`: Standalone Node.js + Express + TypeScript layered server (`routes -> middleware -> controllers -> services -> repositories -> Prisma ORM / PostgreSQL`).

## 2. Authentication & Dual-Portal Separation
- **Patient Login (`/patient/login` -> `POST /api/v1/auth/patient/login`)**: Accepts Patient UHID, registered mobile number, or email, plus password or OTP login. Rejects staff-only identities and never grants staff privileges.
- **Staff Login (`/staff/login` -> `POST /api/v1/auth/staff/login`)**: Accepts Employee Code / Doctor Registration / Staff Email + password. Rejects patient-only identities, disallows self-selecting roles, and returns server-assigned roles + exact granular permissions.

## 3. Granular Permission & Field-Level Projection Architecture
- **Backend Projection (`src/utils/fieldProjection.ts`)**: Every patient, clinical, lab, billing, and staff API response strips unauthorized fields *before* serialization. Example: Receptionists never receive `allergies`, `diagnoses`, or `consultationNotes`; Nurses receive `diagnosis` as read-only if `patient.diagnosis.view` is granted without `patient.diagnosis.edit`.
- **Frontend Permission Gates (`PermissionGate`, `PermissionField`)**: UI omits edit icons, update buttons, and editable inputs when `edit` permission is absent, and hides entire fields when `view` permission is absent.

## 4. Theme Architecture
- Default Dark Theme (`#080D18` midnight background, `#101827` surface, `#172338` elevated cards, `#3B82F6` medical blue, `#22D3EE` soft cyan) with persisted Light Mode toggle (`localStorage`).

