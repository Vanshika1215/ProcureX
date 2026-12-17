# ProcureX Architecture

## 1. High-Level System Architecture

ProcureX uses a clean layered MERN architecture separating HTTP transport, validation, business logic, and persistence:

```text
React 19 SPA (Vite, Axios + CSRF Interceptor, Recharts)
        │
        ▼  HTTPS / JSON + HttpOnly Cookie (procurex_token) + x-csrf-token
Express 4 API (/api/v1)
  ├── Security Middleware: Helmet -> CORS -> JSON Limit -> CookieParser -> MongoSanitize -> RateLimit -> CSRF
  ├── Route Layer: express-validator + authenticate + authorize(...roles)
  ├── Controller Layer: asyncHandler -> Service calls -> sendSuccess
  ├── Service Layer: Business rules, RBAC data scoping, integer paise math, atomic state transitions
  └── Model Layer: Mongoose 8 schemas, compound indexes, TTL sessions
        │
        ▼
MongoDB (Replica-set-aware transactions via runInTransaction)
```

## 2. Authentication & Session Lifecycle

1. **Sign In / Register (`POST /api/v1/auth/login`, `POST /api/v1/auth/register`)**
   - Public registration strictly creates accounts with `role: 'EMPLOYEE'`.
   - Password hashing uses `bcryptjs` (`12` rounds in production/dev, `10` in test).
   - Creates a `Session` document with a unique `jti`, `user`, `tokenVersion`, and `expiresAt`.
   - Signs a `HS256` JWT containing `{ sub, role, ver, jti }` and stores it in an `HttpOnly` cookie (`procurex_token`).
   - Generates a random 32-byte hex CSRF token stored in `procurex_csrf` (`httpOnly: false`).
2. **Request Authentication (`authenticate` middleware)**
   - Verifies the JWT signature and checks both `User` and `Session` in parallel.
   - Rejects deactivated users (`403 ACCOUNT_DISABLED`), mismatched `tokenVersion` (`401 SESSION_INVALIDATED`), and revoked/expired sessions (`401 SESSION_REVOKED`).
3. **CSRF Double-Submit Verification (`csrfProtection` middleware)**
   - Enforced on `POST`, `PUT`, `PATCH`, and `DELETE` whenever `procurex_token` cookie is present.
   - Compares `req.cookies['procurex_csrf']` against `req.headers['x-csrf-token']` using `crypto.timingSafeEqual`.
4. **Immediate Session Revocation**
   - Password changes, role updates, and account deactivations increment `user.tokenVersion` and mark active `Session` documents `isRevoked: true`.

## 3. Enterprise Procurement State Machines

### Purchase Request (`PurchaseRequest`)
- `DRAFT -> SUBMITTED | CANCELLED`
- `SUBMITTED -> APPROVED | REJECTED | CANCELLED`
- `APPROVED -> ORDERED | CANCELLED` (Admin only for `CANCELLED`)
- `ORDERED -> COMPLETED | CANCELLED` (Driven automatically by linked `PurchaseOrder` delivery/cancellation)

### Purchase Order (`PurchaseOrder`)
- `CREATED -> SENT | CANCELLED`
- `SENT -> CONFIRMED | CANCELLED`
- `CONFIRMED -> SHIPPED | CANCELLED`
- `SHIPPED -> DELIVERED`

## 4. Concurrency & Monetary Precision

- **Atomic PR Claiming:** `orderService.createPurchaseOrder` executes `PurchaseRequest.findOneAndUpdate({ _id, status: 'APPROVED', purchaseOrder: null }, { $set: { status: 'ORDERED' } })` inside `runInTransaction` so concurrent PO requests cannot create duplicate orders.
- **Exact Minor Currency Units:** `backend/src/utils/money.js` converts user-entered INR amounts into integer `paise` (`Math.round(amount * 100)`) and calculates all line totals and grand totals server-side.
