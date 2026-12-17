# ProcureX — Enterprise Procurement & Spend Governance Platform

ProcureX is a full-stack MERN (MongoDB, Express.js, React 19, Node.js) enterprise procurement management platform featuring role-based access control (`EMPLOYEE`, `MANAGER`, `ADMIN`), requisition-to-purchase-order workflows, supplier governance, and real-time spend analytics.

---

## Key Capabilities

- **Role-Based Access Control (RBAC)**
  - **Employee**: Create/edit draft purchase requests, submit requests for departmental approval, cancel eligible requests, track linked purchase orders, and view personal procurement analytics.
  - **Department Manager**: Review and approve/reject submitted requests within their assigned department (with strict self-approval prevention), inspect supplier directory, and monitor departmental spend.
  - **Administrator**: Full enterprise visibility, convert approved purchase requests into Purchase Orders (with negotiated pricing & atomic claiming), advance PO fulfillment lifecycles (`CREATED -> SENT -> CONFIRMED -> SHIPPED -> DELIVERED`), manage Suppliers, Departments, Categories, Users/Roles, and view immutable System Audit Logs.
- **Enterprise Security**
  - JWT signed (`HS256`) stored in `HttpOnly` cookies (`procurex_token`) backed by persisted `Session` records (`jti`, `tokenVersion`, revocation, TTL expiry).
  - Double-submit CSRF protection (`procurex_csrf` cookie + `x-csrf-token` header verified with `crypto.timingSafeEqual`).
  - Helmet security headers, strict CORS with credentials, rate limiting on auth & API routes, custom NoSQL injection / prototype-pollution key sanitization (`mongoSanitizeMiddleware`), and `express-validator` request validation.
- **Data Integrity**
  - All monetary values computed server-side and persisted as integer minor units (`paise` — e.g. `unitPricePaise`, `lineTotalPaise`, `estimatedTotalPaise`, `totalAmountPaise`) to avoid floating-point drift.
  - Replica-set-aware `runInTransaction` helper (`backend/src/config/db.js`) with atomic `findOneAndUpdate` guards preventing duplicate purchase orders and race conditions.
- **Enterprise Light UI**
  - Navy sidebar (`#0F172A`), clean light canvas (`#F8FAFC`), crisp white cards (`#FFFFFF`), blue accents (`#2563EB`), tabular numerals (`INR`), Recharts spend & pipeline visualizations, search/filter/sort/pagination, and responsive mobile drawer navigation.

---

## Project Structure

```text
ProcureX/
├── backend/
│   ├── scripts/seed.js          # Idempotent baseline data seeder
│   ├── src/
│   │   ├── config/              # Environment validation & MongoDB connection/transactions
│   │   ├── controllers/         # Express route handlers
│   │   ├── middleware/          # Auth, CSRF, rate limiting, sanitization, validation, errors
│   │   ├── models/              # Mongoose schemas & indexes
│   │   ├── routes/              # Versioned REST API routes (/api/v1)
│   │   ├── services/            # Business logic & aggregations
│   │   ├── utils/               # AppError, asyncHandler, constants, money, response, sequence
│   │   ├── validators/          # express-validator chains
│   │   ├── app.js               # Express app assembly
│   │   └── server.js            # HTTP server & graceful shutdown
│   └── tests/                   # Vitest + Supertest + mongodb-memory-server integration tests
├── frontend/
│   ├── src/
│   │   ├── components/ui/       # StatCard, StatusBadge, Modal, Pagination, LoadingState
│   │   ├── context/             # AuthContext, ToastContext
│   │   ├── hooks/               # useAuth, useToast
│   │   ├── layouts/             # AppShell (navy sidebar + topbar)
│   │   ├── pages/               # Dashboard, Requests, Approvals, Orders, Suppliers, Admin, Profile
│   │   ├── routes/              # ProtectedRoute, RoleRoute
│   │   ├── services/            # Axios client (with CSRF) & API endpoints
│   │   ├── styles/              # Design tokens & enterprise CSS
│   │   ├── test/                # Vitest + React Testing Library UI tests
│   │   └── utils/               # INR formatters, status maps, transitions
└── scripts/dev.js               # Concurrent backend + frontend dev launcher
```

---

## Local Setup & Commands

### 1. Prerequisites
- Node.js `>= 20`
- MongoDB instance (local or Atlas URI)

### 2. Install Dependencies
```bash
npm run install:all
```

### 3. Configure Environment
Copy `.env.example` files to `.env` if needed:
- `backend/.env` (`PORT`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, etc.)
- `frontend/.env` (`VITE_API_URL=http://localhost:5000/api/v1`)

### 4. Seed Sample Data (Optional)
```bash
npm run seed
```
Seeded sample accounts (configured via `backend/.env` `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` / `SEED_DEFAULT_USER_PASSWORD`):
- **Admin:** `admin@procurex.local` (or `SEED_ADMIN_EMAIL`)
- **Eng Manager:** `priya.sharma@procurex.local`
- **Eng Employee:** `ananya.iyer@procurex.local`

### 5. Run Development Servers
```bash
npm run dev
```

### 6. Quality Checks & Tests
```bash
npm run lint
npm test
npm run build
```

---

## Deployment (Render + Vercel)

- **Backend (Render Web Service — `render.yaml`)**
  - Root directory: `backend` | Build: `npm ci --omit=dev` | Start: `npm start` | Health: `/api/v1/health`
  - Required env vars: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN=1h`, `CLIENT_URL=<your-vercel-url>`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=lax`
- **Frontend (Vercel — `frontend/vercel.json`)**
  - Root directory: `frontend` | Framework: Vite | Build: `npm run build` | Output: `dist`
  - Leave `VITE_API_URL` unset so production uses same-origin `/api/v1`, proxied by `frontend/vercel.json` to your Render backend URL.

---

## Further Documentation
- [Architecture Overview](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [Database Schema & Indexes](docs/DATABASE.md)
- [Engineering & Interview Guide](docs/INTERVIEW_GUIDE.md)
