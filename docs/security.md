# K. SUVIDHA HOSPITAL — Security & Permission Architecture

## 1. Zero-Trust Frontend & Backend Enforcement
- **Backend Validation**: Every sensitive endpoint enforces `authenticate` + `requirePermission(...)` + contextual ownership/care-team checks. Unauthorized API calls return HTTP `403`, write zero database mutations, and record an immutable `AuditLog` entry (`SECURITY_ACCESS_DENIED`).
- **Response Field Projection**: Sensitive PII (`govtIdEncrypted`, `phone`, `email`, `address`) and clinical fields (`allergies`, `chronicConditions`, `diagnoses`, `consultationNotes`) are omitted at the backend service/projection layer unless the authenticated user holds the exact field-level `*.view` permission.
- **No Role Self-Assignment**: Neither patient registration nor staff login permits supplying or elevating roles from the client.

## 2. Cryptographic & Transport Safeguards
- Salted `scrypt` password hashing (`crypto.scryptSync` + `crypto.timingSafeEqual`).
- Short-lived JWT access tokens + SHA-256 hashed rotating refresh sessions (`UserSession`).
- `AES-256-GCM` authenticated field encryption for government IDs.
- Helmet security headers, strict CORS allowlist, Zod payload validation, and auth rate limiting.

