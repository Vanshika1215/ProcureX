import { createRequire } from 'module';
import { MongoMemoryServer } from 'mongodb-memory-server';

const require = createRequire(import.meta.url);
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('../src/config/db');
const Department = require('../src/models/Department');
const Category = require('../src/models/Category');
const User = require('../src/models/User');
const { ROLES } = require('../src/utils/constants');

let mongoServer;

export async function startTestDb() {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-only-jwt-secret-key-at-least-32-chars-long';
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await connectDB(uri);
  return uri;
}

export async function stopTestDb() {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}

export async function clearTestDb() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export function extractCookies(setCookieHeaders = []) {
  const cookies = {};
  for (const header of setCookieHeaders) {
    const [pair] = header.split(';');
    const eqIndex = pair.indexOf('=');
    if (eqIndex > 0) {
      const name = pair.slice(0, eqIndex).trim();
      const val = pair.slice(eqIndex + 1).trim();
      cookies[name] = val;
    }
  }
  return cookies;
}

export function buildCookieHeader(cookies) {
  return Object.entries(cookies)
    .filter(([, value]) => Boolean(value))
    .map(([key, value]) => `${key}=${value}`)
    .join('; ');
}

export async function seedBaseFixtures() {
  const [engDept, opsDept] = await Department.insertMany([
    { name: 'Engineering', code: 'ENG', description: 'Engineering dept' },
    { name: 'Operations', code: 'OPS', description: 'Operations dept' }
  ]);

  const [hardwareCat, softwareCat] = await Category.insertMany([
    { name: 'IT Hardware', description: 'Laptops & peripherals' },
    { name: 'Software & Cloud', description: 'Licenses' }
  ]);

  const passwordHash = await bcrypt.hash('Password123!', 10);

  const [admin, engManager, opsManager, engEmployee, opsEmployee] = await User.insertMany([
    {
      name: 'Admin User',
      email: 'admin@test.local',
      passwordHash,
      role: ROLES.ADMIN,
      department: engDept._id,
      isActive: true
    },
    {
      name: 'Eng Manager',
      email: 'eng.manager@test.local',
      passwordHash,
      role: ROLES.MANAGER,
      department: engDept._id,
      isActive: true
    },
    {
      name: 'Ops Manager',
      email: 'ops.manager@test.local',
      passwordHash,
      role: ROLES.MANAGER,
      department: opsDept._id,
      isActive: true
    },
    {
      name: 'Eng Employee',
      email: 'eng.employee@test.local',
      passwordHash,
      role: ROLES.EMPLOYEE,
      department: engDept._id,
      isActive: true
    },
    {
      name: 'Ops Employee',
      email: 'ops.employee@test.local',
      passwordHash,
      role: ROLES.EMPLOYEE,
      department: opsDept._id,
      isActive: true
    }
  ]);

  return {
    departments: { engDept, opsDept },
    categories: { hardwareCat, softwareCat },
    users: { admin, engManager, opsManager, engEmployee, opsEmployee },
    defaultPassword: 'Password123!'
  };
}
