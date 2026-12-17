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

describe('Auth, Session & CSRF Security API', () => {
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

  it('returns health status and active registration departments', async () => {
    const healthRes = await request(app).get('/api/v1/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data.status).toBe('ok');
    expect(healthRes.body.data.database).toBe('connected');

    const deptRes = await request(app).get('/api/v1/auth/departments');
    expect(deptRes.status).toBe(200);
    expect(deptRes.body.data.departments).toHaveLength(2);
  });

  it('registers a new employee, enforces EMPLOYEE role even if ADMIN is requested, and sets auth + csrf cookies', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'New Joiner',
        email: 'new.joiner@test.local',
        password: 'StrongPassword1',
        role: 'ADMIN',
        departmentId: String(fixtures.departments.engDept._id)
      });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('EMPLOYEE');
    expect(res.body.data.user.passwordHash).toBeUndefined();

    const cookies = extractCookies(res.headers['set-cookie']);
    expect(cookies.procurex_token).toBeTruthy();
    expect(cookies.procurex_csrf).toBeTruthy();

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', buildCookieHeader(cookies));
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('new.joiner@test.local');
  });

  it('rejects duplicate email registration', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Dup User',
        email: fixtures.users.engEmployee.email,
        password: 'StrongPassword1'
      });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('EMAIL_EXISTS');
  });

  it('enforces CSRF double-submit token on state-changing requests and supports logout + password rotation', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: fixtures.users.engEmployee.email,
        password: fixtures.defaultPassword
      });

    expect(loginRes.status).toBe(200);
    const cookies = extractCookies(loginRes.headers['set-cookie']);

    // Missing CSRF header must be blocked
    const noCsrfRes = await request(app)
      .patch('/api/v1/users/me')
      .set('Cookie', buildCookieHeader(cookies))
      .send({ name: 'Should Fail' });
    expect(noCsrfRes.status).toBe(403);
    expect(noCsrfRes.body.code).toBe('CSRF_TOKEN_INVALID');

    // Valid CSRF header succeeds
    const validUpdateRes = await request(app)
      .patch('/api/v1/users/me')
      .set('Cookie', buildCookieHeader(cookies))
      .set('x-csrf-token', cookies.procurex_csrf)
      .send({ name: 'Updated Eng Employee' });
    expect(validUpdateRes.status).toBe(200);
    expect(validUpdateRes.body.data.user.name).toBe('Updated Eng Employee');

    // Change password invalidates previous session token and issues a new one
    const changePwRes = await request(app)
      .patch('/api/v1/auth/change-password')
      .set('Cookie', buildCookieHeader(cookies))
      .set('x-csrf-token', cookies.procurex_csrf)
      .send({
        currentPassword: fixtures.defaultPassword,
        newPassword: 'RotatedPassword99'
      });
    expect(changePwRes.status).toBe(200);

    // Old token must now fail
    const oldTokenCheck = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', buildCookieHeader(cookies));
    expect(oldTokenCheck.status).toBe(401);

    // New token works and can log out
    const newCookies = extractCookies(changePwRes.headers['set-cookie']);
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', buildCookieHeader(newCookies))
      .set('x-csrf-token', newCookies.procurex_csrf);
    expect(logoutRes.status).toBe(200);

    const postLogoutMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', buildCookieHeader(newCookies));
    expect(postLogoutMe.status).toBe(401);
  });
});
