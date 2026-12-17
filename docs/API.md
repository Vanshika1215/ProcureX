# ProcureX REST API Reference (`/api/v1`)

All endpoints return standardized JSON envelopes:
- **Success:** `{ success: true, message, data?, meta? }`
- **Error:** `{ success: false, message, code, details? }`

State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) using cookie authentication require the `x-csrf-token` header matching the `procurex_csrf` cookie.

## Health
- `GET /api/v1/health` — Public API & MongoDB connection health check.

## Authentication (`/api/v1/auth`)
- `GET /api/v1/auth/departments` — Public list of active departments (`_id, name, code`) for registration.
- `POST /api/v1/auth/register` — Register a new `EMPLOYEE` account (rate-limited).
- `POST /api/v1/auth/login` — Sign in and issue `procurex_token` + `procurex_csrf` cookies (rate-limited).
- `POST /api/v1/auth/logout` — Revoke current session and clear cookies (`Authenticated`).
- `GET /api/v1/auth/me` — Retrieve authenticated user profile (`Authenticated`).
- `PATCH /api/v1/auth/change-password` — Rotate password and revoke prior sessions (`Authenticated`).

## Users (`/api/v1/users`)
- `PATCH /api/v1/users/me` — Update own display name (`Authenticated`).
- `GET /api/v1/users` — Paginated user list with search/role/status/department filters (`ADMIN`).
- `GET /api/v1/users/:id` — Get user details (`ADMIN`).
- `PATCH /api/v1/users/:id/role` — Change role (`EMPLOYEE | MANAGER | ADMIN`), revokes user sessions (`ADMIN`).
- `PATCH /api/v1/users/:id/status` — Activate/deactivate account, prevents disabling last active admin (`ADMIN`).
- `PATCH /api/v1/users/:id/department` — Assign or unassign department (`ADMIN`).

## Departments & Categories
- `GET /api/v1/departments` — List departments (`?activeOnly=true` supported) (`Authenticated`).
- `POST /api/v1/departments` — Create department (`ADMIN`).
- `PUT /api/v1/departments/:id` — Update department (`ADMIN`).
- `GET /api/v1/categories` — List categories (`?activeOnly=true` supported) (`Authenticated`).
- `POST /api/v1/categories` — Create category (`ADMIN`).
- `PUT /api/v1/categories/:id` — Update category (`ADMIN`).

## Suppliers (`/api/v1/suppliers`)
- `GET /api/v1/suppliers` — Paginated supplier directory with search/status/category filters (`ADMIN | MANAGER`).
- `GET /api/v1/suppliers/:id` — Supplier details and up to 20 recent purchase orders (`ADMIN | MANAGER`).
- `POST /api/v1/suppliers` — Create supplier (`ADMIN`).
- `PUT /api/v1/suppliers/:id` — Update supplier (`ADMIN`).
- `PATCH /api/v1/suppliers/:id/status` — Activate/deactivate supplier (`ADMIN`).

## Purchase Requests (`/api/v1/requests`)
- `GET /api/v1/requests` — Role-scoped list (Employee: own, Manager: department, Admin: all) with search/filter/sort/pagination.
- `POST /api/v1/requests` — Create draft or directly submit purchase request (`Authenticated`, requires assigned department).
- `GET /api/v1/requests/:id` — Role-scoped request detail (`Authenticated`).
- `PUT /api/v1/requests/:id` — Edit `DRAFT` request (`Owner only`).
- `PATCH /api/v1/requests/:id/submit` — Transition `DRAFT -> SUBMITTED` (`Owner only`).
- `PATCH /api/v1/requests/:id/approve` — Approve `SUBMITTED` request (`MANAGER`, same department, non-self).
- `PATCH /api/v1/requests/:id/reject` — Reject `SUBMITTED` request with required `reason` (`MANAGER`, same department, non-self).
- `PATCH /api/v1/requests/:id/cancel` — Cancel eligible request (`Owner` for `DRAFT/SUBMITTED`, `ADMIN` for `DRAFT/SUBMITTED/APPROVED`).

## Purchase Orders (`/api/v1/orders`)
- `GET /api/v1/orders` — Role-scoped list of purchase orders (`Authenticated`).
- `POST /api/v1/orders` — Convert an `APPROVED` request into a PO for an active supplier (`ADMIN`).
- `GET /api/v1/orders/:id` — Role-scoped purchase order details (`Authenticated`).
- `PATCH /api/v1/orders/:id/status` — Advance PO status (`SENT`, `CONFIRMED`, `SHIPPED`, `DELIVERED`, `CANCELLED`); syncs linked PR on `DELIVERED`/`CANCELLED` (`ADMIN`).

## Dashboard & Audit Logs
- `GET /api/v1/dashboard/summary` — Role-scoped KPI counts, spending breakdown, priority queue (Manager), recent requests/orders.
- `GET /api/v1/dashboard/analytics` — 6-month estimated vs committed vs delivered spend + Admin department breakdown.
- `GET /api/v1/dashboard/status-distribution` — Count & value per `REQUEST_STATUS`.
- `GET /api/v1/dashboard/recent-activity` — Role-scoped recent activity feed.
- `GET /api/v1/activity-logs` — Paginated full audit logs with resourceType/userId/search filters (`ADMIN`).
