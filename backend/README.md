# K. SUVIDHA HOSPITAL — Backend API

Standalone Node.js, Express, TypeScript, Prisma ORM, and PostgreSQL backend service.

## Architecture Layers
- `src/config/`: Environment validation (`env.ts`) and Prisma singleton (`prisma.ts`)
- `src/types/`: Canonical Role & Granular Permission registries (`rbac.ts`)
- `src/validators/`: Zod schemas for all API endpoints
- `src/middleware/`: JWT authentication, RBAC permission guards, care-team checks, Zod validation, error handling
- `src/utils/`: Field-level projection (`fieldProjection.ts`), cryptography (`crypto.ts`), audit logger (`audit.ts`), reference code generator (`codes.ts`)
- `src/services/`: Business logic & transactional workflows + notification/storage/payment/AI adapters
- `src/controllers/`: HTTP request handlers
- `src/routes/`: Express route definitions
- `src/repositories/`: Data access helpers
- `src/models/`: Domain DTOs & projection types
- `src/jobs/`: Local PGlite PostgreSQL server, bootstrapper, and dev runner

## Commands
```bash
npm install
npx prisma generate
npm run db:bootstrap
npm run dev:full
npm test
```
