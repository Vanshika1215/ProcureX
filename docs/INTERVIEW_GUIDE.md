# ProcureX Engineering & Interview Guide

## Architectural Highlights to Discuss

1. **Why HttpOnly Cookies + Double-Submit CSRF instead of `localStorage` JWTs?**
   - Storing JWTs in `localStorage` exposes credentials to any XSS payload. Storing `procurex_token` in an `HttpOnly` cookie prevents JavaScript access, while the `procurex_csrf` cookie + `x-csrf-token` header (compared via `crypto.timingSafeEqual`) mitigates CSRF on mutating endpoints.

2. **How does ProcureX achieve immediate token revocation for stateless JWTs?**
   - Each JWT embeds `jti` (unique session ID) and `ver` (`user.tokenVersion`). `authenticate` verifies both against MongoDB (`User` and `Session` via `Promise.all`), enabling instant invalidation on logout, password rotation, role change, or account deactivation.

3. **How are race conditions prevented during Purchase Order generation?**
   - `orderService.createPurchaseOrder` uses a replica-set-aware `runInTransaction` wrapper and atomically claims the `PurchaseRequest` using `findOneAndUpdate({ _id, status: 'APPROVED', purchaseOrder: null }, { $set: { status: 'ORDERED' } })`. Combined with a `unique: true` index on `PurchaseOrder.purchaseRequest`, duplicate POs are impossible even under concurrent requests.

4. **Why store currency in integer `paise`?**
   - Binary floating-point math (`0.1 + 0.2 !== 0.3`) introduces rounding errors in financial totals. `backend/src/utils/money.js` normalizes all prices into safe integer paise (`unitPricePaise`, `lineTotalPaise`, `totalAmountPaise`) and recalculates totals strictly on the server—ignoring any tampered client-supplied totals.

5. **How is RBAC data scoping enforced?**
   - Authorization is enforced at two layers: route-level role middleware (`authorize(...)`) and service-level query filters (`buildRequestScopeMatch` / `buildOrderScopeMatch`). Employees see only their own requests/orders, Managers are restricted to their assigned department and blocked from self-approval (`employee: { $ne: actor._id }`), and Admins have full visibility with last-active-admin protection.
