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

async function signInAs(app, email, password) {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  expect(res.status).toBe(200);
  return extractCookies(res.headers['set-cookie']);
}

describe('Admin Governance, Catalog, Suppliers, Dashboard & Audit Logs', () => {
  let app;
  let fixtures;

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
  });

  it('blocks non-admin access to admin governance endpoints', async () => {
    const empCookies = await signInAs(app, fixtures.users.engEmployee.email, fixtures.defaultPassword);
    const mgrCookies = await signInAs(app, fixtures.users.engManager.email, fixtures.defaultPassword);

    const empUsersRes = await request(app)
      .get('/api/v1/users')
      .set('Cookie', buildCookieHeader(empCookies));
    expect(empUsersRes.status).toBe(403);

    const mgrAuditRes = await request(app)
      .get('/api/v1/activity-logs')
      .set('Cookie', buildCookieHeader(mgrCookies));
    expect(mgrAuditRes.status).toBe(403);

    const mgrCreateSupplier = await request(app)
      .post('/api/v1/suppliers')
      .set('Cookie', buildCookieHeader(mgrCookies))
      .set('x-csrf-token', mgrCookies.procurex_csrf)
      .send({
        name: 'Blocked Sup',
        code: 'BLK',
        contactPerson: 'Test',
        email: 'blk@test.com',
        phone: '123456',
        address: 'Some Address'
      });
    expect(mgrCreateSupplier.status).toBe(403);
  });

  it('enforces last-active-admin protection and immediately revokes deactivated user sessions', async () => {
    const adminCookies = await signInAs(app, fixtures.users.admin.email, fixtures.defaultPassword);
    const empCookies = await signInAs(app, fixtures.users.engEmployee.email, fixtures.defaultPassword);

    // Cannot demote the sole active admin
    const demoteRes = await request(app)
      .patch(`/api/v1/users/${fixtures.users.admin._id}/role`)
      .set('Cookie', buildCookieHeader(adminCookies))
      .set('x-csrf-token', adminCookies.procurex_csrf)
      .send({ role: 'MANAGER' });
    expect(demoteRes.status).toBe(400);
    expect(demoteRes.body.code).toBe('LAST_ADMIN_PROTECTION');

    // Cannot deactivate the sole active admin
    const selfDeactivateRes = await request(app)
      .patch(`/api/v1/users/${fixtures.users.admin._id}/status`)
      .set('Cookie', buildCookieHeader(adminCookies))
      .set('x-csrf-token', adminCookies.procurex_csrf)
      .send({ isActive: false });
    expect(selfDeactivateRes.status).toBe(400);

    // Deactivate employee and verify their existing cookie session fails immediately
    const deactivateEmpRes = await request(app)
      .patch(`/api/v1/users/${fixtures.users.engEmployee._id}/status`)
      .set('Cookie', buildCookieHeader(adminCookies))
      .set('x-csrf-token', adminCookies.procurex_csrf)
      .send({ isActive: false });
    expect(deactivateEmpRes.status).toBe(200);
    expect(deactivateEmpRes.body.data.user.isActive).toBe(false);

    const empMeAfterDisable = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', buildCookieHeader(empCookies));
    expect(empMeAfterDisable.status).toBe(403);
    expect(empMeAfterDisable.body.code).toBe('ACCOUNT_DISABLED');
  });

  it('manages departments, categories, suppliers, dashboard analytics and audit logs', async () => {
    const adminCookies = await signInAs(app, fixtures.users.admin.email, fixtures.defaultPassword);

    const createDept = await request(app)
      .post('/api/v1/departments')
      .set('Cookie', buildCookieHeader(adminCookies))
      .set('x-csrf-token', adminCookies.procurex_csrf)
      .send({ name: 'Security', code: 'SEC', description: 'InfoSec team' });
    expect(createDept.status).toBe(201);

    const createCat = await request(app)
      .post('/api/v1/categories')
      .set('Cookie', buildCookieHeader(adminCookies))
      .set('x-csrf-token', adminCookies.procurex_csrf)
      .send({ name: 'Security Audits', description: 'Penetration testing' });
    expect(createCat.status).toBe(201);

    const createSup = await request(app)
      .post('/api/v1/suppliers')
      .set('Cookie', buildCookieHeader(adminCookies))
      .set('x-csrf-token', adminCookies.procurex_csrf)
      .send({
        name: 'CyberGuard Pvt Ltd',
        code: 'SUP-SEC-01',
        contactPerson: 'Anil Kapoor',
        email: 'audit@cyberguard.in',
        phone: '+91-22-5555-0000',
        address: 'BKC Mumbai 400051',
        categories: [createCat.body.data.category._id]
      });
    expect(createSup.status).toBe(201);

    const [summaryRes, analyticsRes, distRes, logsRes] = await Promise.all([
      request(app).get('/api/v1/dashboard/summary').set('Cookie', buildCookieHeader(adminCookies)),
      request(app).get('/api/v1/dashboard/analytics').set('Cookie', buildCookieHeader(adminCookies)),
      request(app).get('/api/v1/dashboard/status-distribution').set('Cookie', buildCookieHeader(adminCookies)),
      request(app).get('/api/v1/activity-logs').set('Cookie', buildCookieHeader(adminCookies))
    ]);

    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.summary.totalUsers).toBe(5);
    expect(summaryRes.body.data.summary.activeSuppliers).toBe(1);

    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.analytics.monthly).toHaveLength(6);

    expect(distRes.status).toBe(200);
    expect(distRes.body.data.distribution.length).toBeGreaterThanOrEqual(7);

    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.logs.length).toBeGreaterThanOrEqual(3);
  });
});
