# K. SUVIDHA HOSPITAL — Frontend SPA

Standalone React + TypeScript + Vite + Tailwind CSS + Framer Motion + TanStack Query frontend application.

## Features
- **Dark-First Healthcare Theme** (`#080D18` midnight base, `#101827` surface, `#3B82F6` medical blue, `#22D3EE` cyan accents) + persisted **Light Mode** switcher.
- **Separate Patient & Staff Login** (`/patient/login` and `/staff/login`) with server-verified role routing.
- **Permission-Based UI & Field Visibility**: `<PermissionGate>` and `<PermissionField>` omit unauthorized actions, inputs, and restricted fields completely.
- **Dedicated Role Dashboards**: Super Admin, Hospital Admin, Hospital Manager, Doctor, Nurse, Receptionist, Laboratory Staff, Pharmacist, Billing Staff, and Patient.

## Commands
```bash
npm install
npm run dev
npm run build
```
