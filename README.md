# K. SUVIDHA HOSPITAL — Enterprise Digital Hospital Platform

A dark-first, role-based, API-driven hospital digital portal and management ecosystem built with completely separated **frontend/** (`React + TypeScript + Vite + Tailwind + Framer Motion + TanStack Query + React Hook Form + Zod`) and **backend/** (`Node.js + Express + TypeScript + PostgreSQL + Prisma ORM`).

## Project Structure

```text
K-SUVIDHA-HOSPITAL/
├── frontend/          # Standalone React SPA (dark theme default + light theme)
├── backend/           # Standalone Express REST API, Prisma ORM, RBAC & field projection
├── docs/              # Architecture, API, database schema & security guides
└── README.md
```

## Quick Start (Standalone Applications)

### 1. Backend (`backend/`)
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
# Bootstrap & run local PostgreSQL dev server (or point DATABASE_URL to your Postgres instance)
npx tsx src/jobs/bootstrapLocalDb.ts
npm run dev:full
```

### 2. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```

- **Public Website**: `http://localhost:5173`
- **Patient Portal Login**: `http://localhost:5173/patient/login`
- **Staff Portal Login**: `http://localhost:5173/staff/login`
- **Backend REST API**: `http://localhost:4000/api/v1`

## Seeded Development Demo Credentials
Password for all demo accounts: `Suvidha@2026!`
- **Patient**: `patient@suvidha.demo` (or UHID `KSH-DEMO-0001`, phone `9000000099`)
- **Doctor**: `dr.sharma@suvidha.demo` (`DOC-SHARMA-01`)
- **Nurse**: `nurse@suvidha.demo` (`EMP-NUR-01`)
- **Receptionist**: `reception@suvidha.demo` (`EMP-REC-01`)
- **Lab Technician**: `labtech@suvidha.demo` (`EMP-LAB-01`)
- **Lab Approver**: `labapprover@suvidha.demo` (`EMP-LAP-01`)
- **Pharmacist**: `pharmacist@suvidha.demo` (`EMP-PHM-01`)
- **Billing Staff**: `billing@suvidha.demo` (`EMP-BIL-01`)
- **Hospital Manager**: `manager@suvidha.demo` (`EMP-MGR-01`)
- **Hospital Admin**: `admin@suvidha.demo` (`EMP-ADM-01`)
- **Super Admin**: `superadmin@suvidha.demo` (`EMP-SUP-01`)
