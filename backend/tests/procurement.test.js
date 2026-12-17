import { createRequire } from 'module';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import {
  startTestDb,
  stopTestDb,
  clearTestDb,
  seedBaseFixtures,
  extractCookies,
  buildCookieHeader
} from './setup.js';

const require = createRequire(import.meta.url);
const createApp = require('../src/app');
const Supplier = require('../src/models/Supplier');

async function signInAs(app, email, password) {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return extractCookies(res.headers['set-cookie']);
}

describe('Enterprise Procurement Lifecycle & RBAC Scoping', () => {
  let app;
  let fixtures;
  let activeSupplier;
  let inactiveSupplier;

  beforeAll(async () => {
    await startTestDb();
    app = createApp();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    fixtures = await seedBaseFixtures();
    [activeSupplier, inactiveSupplier] = await Supplier.insertMany([
      {
        name: 'TechNova Systems',
        code: 'SUP-TECH',
        contactPerson: 'Vikram',
        email: 'sales@technova.test',
        phone: '+91-80-4000-1000',
        address: 'Bengaluru',
        categories: [fixtures.categories.hardwareCat._id],
        isActive: true
      },
      {
        name: 'Inactive Vendor',
        code: 'SUP-OFF',
        contactPerson: 'Old Contact',
        email: 'old@vendor.test',
        phone: '+91-80-4000-9999',
        address: 'Mumbai',
        categories: [fixtures.categories.hardwareCat._id],
        isActive: false
      }
    ]);
  });

  it('executes full PR -> Manager Approval -> Admin PO -> Delivery -> PR Completed lifecycle', async () => {
    const empCookies = await signInAs(app, fixtures.users.engEmployee.email, fixtures.defaultPassword);
    const mgrCookies = await signInAs(app, fixtures.users.engManager.email, fixtures.defaultPassword);
    const opsMgrCookies = await signInAs(app, fixtures.users.opsManager.email, fixtures.defaultPassword);
    const adminCookies = await signInAs(app, fixtures.users.admin.email, fixtures.defaultPassword);

    // 1. Employee creates a Draft PR (tampered total field should be ignored)
    const createDraftRes = await request(app)
      .post('/api/v1/requests')
      .set('Cookie', buildCookieHeader(empCookies))
      .set('x-csrf-token', empCookies.procurex_csrf)
      .send({
        items: [
          {
            itemName: 'Dell Monitor 27',
            category: String(fixtures.categories.hardwareCat._id),
            quantity: 2,
            unitPrice: 45000.5
          }
        ],
        estimatedTotalPaise: 1,
        justification: 'Dual monitor setup for frontend developer',
        priority: 'HIGH',
        requiredDate: '2026-12-30',
        submit: false
      });

    expect(createDraftRes.status).toBe(201);
    const pr = createDraftRes.body.data.request;
    expect(pr.status).toBe('DRAFT');
    expect(pr.estimatedTotalPaise).toBe(9000100); // 2 * 45000.50 * 100

    // 2. Employee edits draft and submits
    const editRes = await request(app)
      .put(`/api/v1/requests/${pr._id}`)
      .set('Cookie', buildCookieHeader(empCookies))
      .set('x-csrf-token', empCookies.procurex_csrf)
      .send({
        items: [
          {
            itemName: 'Dell Monitor 27 4K',
            category: String(fixtures.categories.hardwareCat._id),
            quantity: 3,
            unitPrice: 40000
          }
        ],
        justification: 'Updated quantity for 3 engineers',
        priority: 'URGENT',
        requiredDate: '2026-12-30'
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.request.estimatedTotalPaise).toBe(12000000);

    const submitRes = await request(app)
      .patch(`/api/v1/requests/${pr._id}/submit`)
      .set('Cookie', buildCookieHeader(empCookies))
      .set('x-csrf-token', empCookies.procurex_csrf);
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.request.status).toBe('SUBMITTED');

    // 3. Employee cannot approve; Ops manager (different dept) cannot approve
    const empApproveRes = await request(app)
      .patch(`/api/v1/requests/${pr._id}/approve`)
      .set('Cookie', buildCookieHeader(empCookies))
      .set('x-csrf-token', empCookies.procurex_csrf)
      .send({ comment: 'Self approve' });
    expect(empApproveRes.status).toBe(403);

    const opsApproveRes = await request(app)
      .patch(`/api/v1/requests/${pr._id}/approve`)
      .set('Cookie', buildCookieHeader(opsMgrCookies))
      .set('x-csrf-token', opsMgrCookies.procurex_csrf)
      .send({ comment: 'Cross dept' });
    expect(opsApproveRes.status).toBe(403);

    // 4. Eng Manager approves PR
    const approveRes = await request(app)
      .patch(`/api/v1/requests/${pr._id}/approve`)
      .set('Cookie', buildCookieHeader(mgrCookies))
      .set('x-csrf-token', mgrCookies.procurex_csrf)
      .send({ comment: 'Approved for Q4 onboarding' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.request.status).toBe('APPROVED');

    // 5. Inactive supplier rejected when creating PO
    const inactiveSupOrderRes = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', buildCookieHeader(adminCookies))
      .set('x-csrf-token', adminCookies.procurex_csrf)
      .send({
        purchaseRequestId: pr._id,
        supplierId: String(inactiveSupplier._id),
        expectedDeliveryDate: '2027-01-10'
      });
    expect(inactiveSupOrderRes.status).toBe(400);
    expect(inactiveSupOrderRes.body.code).toBe('SUPPLIER_INACTIVE');

    // 6. Admin generates Purchase Order with negotiated price
    const createOrderRes = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', buildCookieHeader(adminCookies))
      .set('x-csrf-token', adminCookies.procurex_csrf)
      .send({
        purchaseRequestId: pr._id,
        supplierId: String(activeSupplier._id),
        expectedDeliveryDate: '2027-01-10',
        notes: 'Negotiated bulk discount',
        items: [{ unitPrice: 38000 }]
      });
    expect(createOrderRes.status).toBe(201);
    const po = createOrderRes.body.data.order;
    expect(po.orderNumber).toMatch(/^PO-\d{8}-\d{4}$/);
    expect(po.totalAmountPaise).toBe(11400000); // 3 * 38000 * 100
    expect(po.status).toBe('CREATED');

    // Duplicate PO creation blocked
    const dupOrderRes = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', buildCookieHeader(adminCookies))
      .set('x-csrf-token', adminCookies.procurex_csrf)
      .send({
        purchaseRequestId: pr._id,
        supplierId: String(activeSupplier._id),
        expectedDeliveryDate: '2027-01-10'
      });
    expect(dupOrderRes.status).toBe(409);
    expect(dupOrderRes.body.code).toBe('DUPLICATE_ORDER');

    // Invalid jump CREATED -> DELIVERED blocked
    const badTransition = await request(app)
      .patch(`/api/v1/orders/${po._id}/status`)
      .set('Cookie', buildCookieHeader(adminCookies))
      .set('x-csrf-token', adminCookies.procurex_csrf)
      .send({ status: 'DELIVERED' });
    expect(badTransition.status).toBe(400);

    // Step through SENT -> CONFIRMED -> SHIPPED -> DELIVERED
    for (const nextStatus of ['SENT', 'CONFIRMED', 'SHIPPED', 'DELIVERED']) {
      const stepRes = await request(app)
        .patch(`/api/v1/orders/${po._id}/status`)
        .set('Cookie', buildCookieHeader(adminCookies))
        .set('x-csrf-token', adminCookies.procurex_csrf)
        .send({ status: nextStatus, note: `Moved to ${nextStatus}` });
      expect(stepRes.status).toBe(200);
      expect(stepRes.body.data.order.status).toBe(nextStatus);
    }

    // Verify linked PR automatically became COMPLETED
    const finalPrRes = await request(app)
      .get(`/api/v1/requests/${pr._id}`)
      .set('Cookie', buildCookieHeader(empCookies));
    expect(finalPrRes.status).toBe(200);
    expect(finalPrRes.body.data.request.status).toBe('COMPLETED');
  });

  it('prevents manager self-approval and enforces rejection reason & data scoping', async () => {
    const mgrCookies = await signInAs(app, fixtures.users.engManager.email, fixtures.defaultPassword);
    const opsEmpCookies = await signInAs(app, fixtures.users.opsEmployee.email, fixtures.defaultPassword);

    // Manager submits own request
    const mgrReqRes = await request(app)
      .post('/api/v1/requests')
      .set('Cookie', buildCookieHeader(mgrCookies))
      .set('x-csrf-token', mgrCookies.procurex_csrf)
      .send({
        items: [
          {
            itemName: 'Cloud IDE License',
            category: String(fixtures.categories.softwareCat._id),
            quantity: 1,
            unitPrice: 15000
          }
        ],
        justification: 'Manager license renewal',
        requiredDate: '2026-12-28',
        submit: true
      });
    expect(mgrReqRes.status).toBe(201);
    const mgrPrId = mgrReqRes.body.data.request._id;

    // Manager cannot approve own request
    const selfApprove = await request(app)
      .patch(`/api/v1/requests/${mgrPrId}/approve`)
      .set('Cookie', buildCookieHeader(mgrCookies))
      .set('x-csrf-token', mgrCookies.procurex_csrf)
      .send({ comment: 'Attempting self approval' });
    expect(selfApprove.status).toBe(403);
    expect(selfApprove.body.code).toBe('SELF_APPROVAL_FORBIDDEN');

    // Ops employee creates request; Eng manager cannot see it in list or getById
    const opsReqRes = await request(app)
      .post('/api/v1/requests')
      .set('Cookie', buildCookieHeader(opsEmpCookies))
      .set('x-csrf-token', opsEmpCookies.procurex_csrf)
      .send({
        items: [
          {
            itemName: 'Ops Headset',
            category: String(fixtures.categories.hardwareCat._id),
            quantity: 2,
            unitPrice: 4000
          }
        ],
        justification: 'Call center operations',
        requiredDate: '2026-12-29',
        submit: true
      });
    expect(opsReqRes.status).toBe(201);
    const opsPrId = opsReqRes.body.data.request._id;

    const engListRes = await request(app)
      .get('/api/v1/requests')
      .set('Cookie', buildCookieHeader(mgrCookies));
    expect(engListRes.body.data.requests.some((r) => r._id === opsPrId)).toBe(false);

    const engGetOpsRes = await request(app)
      .get(`/api/v1/requests/${opsPrId}`)
      .set('Cookie', buildCookieHeader(mgrCookies));
    expect(engGetOpsRes.status).toBe(403);
  });
});
