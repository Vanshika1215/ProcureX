# ProcureX Database Schema & Indexing

All collections are defined in `backend/src/models/` using Mongoose 8 with `strictQuery: true`.

## Collections Overview

1. **`users` (`User`)**
   - `name`, `email` (unique, lowercase), `passwordHash` (`select: false`), `role` (`EMPLOYEE | MANAGER | ADMIN`), `department` (ref `Department`), `isActive`, `tokenVersion`, `passwordChangedAt`, `lastLoginAt`.
   - Indexes: `{ role: 1, isActive: 1 }`, `{ department: 1, role: 1 }`.
   - `toJSON` transform automatically strips `passwordHash` and `__v`.

2. **`sessions` (`Session`)**
   - `user` (ref `User`), `jti` (unique), `tokenVersion`, `isRevoked`, `expiresAt`, `userAgent`, `ipAddress`.
   - Indexes: TTL index `{ expiresAt: 1 }` (`expireAfterSeconds: 0`), `{ user: 1, isRevoked: 1 }`.

3. **`departments` (`Department`)**
   - `name` (unique), `code` (unique, uppercase), `description`, `isActive`.
   - Index: `{ isActive: 1, name: 1 }`.

4. **`categories` (`Category`)**
   - `name` (unique), `description`, `isActive`.
   - Index: `{ isActive: 1, name: 1 }`.

5. **`suppliers` (`Supplier`)**
   - `name`, `code` (unique, uppercase), `contactPerson`, `email`, `phone`, `address`, `categories` ([ref `Category`]), `gstNumber`, `isActive`.
   - Indexes: `{ isActive: 1, name: 1 }`, `{ categories: 1 }`.

6. **`purchaserequests` (`PurchaseRequest`)**
   - `requestNumber` (unique `PR-YYYYMMDD-NNNN`), `employee` (ref `User`), `department` (ref `Department`), `items` (`itemName`, `category`, `quantity`, `unitPricePaise`, `lineTotalPaise`, `notes`), `estimatedTotalPaise`, `justification`, `priority` (`LOW | MEDIUM | HIGH | URGENT`), `requiredDate`, `status`, `submittedAt`, `reviewedBy`, `reviewedAt`, `reviewComment`, `rejectionReason`, `reviewHistory`, `purchaseOrder` (ref `PurchaseOrder`).
   - Indexes: `{ employee: 1, status: 1, createdAt: -1 }`, `{ department: 1, status: 1, createdAt: -1 }`, `{ status: 1, priority: 1, createdAt: -1 }`.

7. **`purchaseorders` (`PurchaseOrder`)**
   - `orderNumber` (unique `PO-YYYYMMDD-NNNN`), `purchaseRequest` (unique ref `PurchaseRequest`), `supplier` (ref `Supplier`), `department` (ref `Department`), `items`, `totalAmountPaise`, `orderDate`, `expectedDeliveryDate`, `actualDeliveryDate`, `createdBy`, `notes`, `status`, `statusHistory`.
   - Indexes: `{ supplier: 1, status: 1 }`, `{ status: 1, createdAt: -1 }`, `{ department: 1, status: 1, createdAt: -1 }`.

8. **`activitylogs` (`ActivityLog`)**
   - `user` (ref `User`), `action`, `resourceType`, `resourceId`, `description`, `metadata`, `timestamp`.
   - Indexes: `{ resourceType: 1, timestamp: -1 }`, `{ user: 1, timestamp: -1 }`.

9. **`counters` (`Counter`)**
   - `_id` (e.g. `PR-20261216`, `PO-20261216`), `seq` (atomic `$inc` sequence generator).
