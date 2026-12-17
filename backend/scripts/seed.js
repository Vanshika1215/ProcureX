const bcrypt = require('bcryptjs');
const { getEnvConfig } = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const Department = require('../src/models/Department');
const Category = require('../src/models/Category');
const User = require('../src/models/User');
const Supplier = require('../src/models/Supplier');
const PurchaseRequest = require('../src/models/PurchaseRequest');
const PurchaseOrder = require('../src/models/PurchaseOrder');
const ActivityLog = require('../src/models/ActivityLog');
const Counter = require('../src/models/Counter');
const { ROLES, REQUEST_STATUS, REQUEST_PRIORITY, ORDER_STATUS, RESOURCE_TYPES } = require('../src/utils/constants');

async function seed() {
  const config = getEnvConfig();
  if (config.isProd && process.env.ALLOW_PRODUCTION_SEED !== 'true') {
    throw new Error('Production seeding is disabled. Set ALLOW_PRODUCTION_SEED=true with custom credentials to seed.');
  }

  const adminPassword = process.env.SEED_ADMIN_PASSWORD || '';
  const userPassword = process.env.SEED_DEFAULT_USER_PASSWORD || '';
  if (!adminPassword || !userPassword || adminPassword.length < 12 || userPassword.length < 12) {
    throw new Error('SEED_ADMIN_PASSWORD and SEED_DEFAULT_USER_PASSWORD (>= 12 chars) must be set via environment variables.');
  }
  if (
    config.isProd &&
    (adminPassword.startsWith('ChangeMe') || userPassword.startsWith('ChangeMe'))
  ) {
    throw new Error('Default development seed passwords cannot be used in production.');
  }

  await connectDB(config.mongoUri);

  console.log('[ProcureX Seed] Seeding baseline enterprise procurement data...');

  const existingUsers = await User.countDocuments({});
  if (existingUsers > 0) {
    console.log('[ProcureX Seed] Existing data detected. Skipping destructive re-seed.');
    await disconnectDB();
    return;
  }

  const departments = await Department.insertMany([
    { name: 'Engineering', code: 'ENG', description: 'Product engineering, cloud infrastructure & platform teams' },
    { name: 'Operations', code: 'OPS', description: 'Workplace operations, logistics & facility procurement' },
    { name: 'Finance & Legal', code: 'FIN', description: 'Corporate finance, compliance & audit operations' },
    { name: 'Marketing', code: 'MKT', description: 'Brand, demand generation & corporate events' }
  ]);

  const deptByCode = Object.fromEntries(departments.map((d) => [d.code, d]));

  const categories = await Category.insertMany([
    { name: 'IT Hardware', description: 'Laptops, workstations, monitors, networking gear' },
    { name: 'Software & Cloud', description: 'SaaS licenses, developer tools & cloud subscriptions' },
    { name: 'Office Supplies', description: 'Stationery, printing consumables & pantry essentials' },
    { name: 'Facilities & Furniture', description: 'Ergonomic chairs, standing desks & conference AV' },
    { name: 'Professional Services', description: 'Security audits, legal counsel & specialized consulting' }
  ]);

  const catByName = Object.fromEntries(categories.map((c) => [c.name, c]));

  const [adminHash, userHash] = await Promise.all([
    bcrypt.hash(adminPassword, 12),
    bcrypt.hash(userPassword, 12)
  ]);

  const users = await User.insertMany([
    {
      name: process.env.SEED_ADMIN_NAME || 'System Administrator',
      email: (process.env.SEED_ADMIN_EMAIL || 'admin@procurex.local').toLowerCase(),
      passwordHash: adminHash,
      role: ROLES.ADMIN,
      department: deptByCode.FIN._id,
      isActive: true
    },
    {
      name: 'Priya Sharma',
      email: 'priya.sharma@procurex.local',
      passwordHash: userHash,
      role: ROLES.MANAGER,
      department: deptByCode.ENG._id,
      isActive: true
    },
    {
      name: 'Rohan Verma',
      email: 'rohan.verma@procurex.local',
      passwordHash: userHash,
      role: ROLES.MANAGER,
      department: deptByCode.OPS._id,
      isActive: true
    },
    {
      name: 'Ananya Iyer',
      email: 'ananya.iyer@procurex.local',
      passwordHash: userHash,
      role: ROLES.EMPLOYEE,
      department: deptByCode.ENG._id,
      isActive: true
    },
    {
      name: 'Kabir Mehta',
      email: 'kabir.mehta@procurex.local',
      passwordHash: userHash,
      role: ROLES.EMPLOYEE,
      department: deptByCode.ENG._id,
      isActive: true
    },
    {
      name: 'Sneha Patel',
      email: 'sneha.patel@procurex.local',
      passwordHash: userHash,
      role: ROLES.EMPLOYEE,
      department: deptByCode.OPS._id,
      isActive: true
    }
  ]);

  const userByEmail = Object.fromEntries(users.map((u) => [u.email, u]));
  const admin = userByEmail[(process.env.SEED_ADMIN_EMAIL || 'admin@procurex.local').toLowerCase()];
  const engMgr = userByEmail['priya.sharma@procurex.local'];
  const opsMgr = userByEmail['rohan.verma@procurex.local'];
  const ananya = userByEmail['ananya.iyer@procurex.local'];
  const kabir = userByEmail['kabir.mehta@procurex.local'];
  const sneha = userByEmail['sneha.patel@procurex.local'];

  const suppliers = await Supplier.insertMany([
    {
      name: 'TechNova Systems Pvt Ltd',
      code: 'SUP-TECH-01',
      contactPerson: 'Vikramaditya Rao',
      email: 'orders@technovasystems.in',
      phone: '+91-80-4120-8800',
      address: '42 Outer Ring Road, Bellandur, Bengaluru 560103',
      categories: [catByName['IT Hardware']._id],
      gstNumber: '29AABCT1234D1Z5',
      isActive: true
    },
    {
      name: 'CloudStack Solutions India',
      code: 'SUP-CLD-02',
      contactPerson: 'Meera Krishnan',
      email: 'enterprise@cloudstack.co.in',
      phone: '+91-22-6654-3200',
      address: '18th Floor, One BKC, Bandra East, Mumbai 400051',
      categories: [catByName['Software & Cloud']._id],
      gstNumber: '27AADCC5678E1Z2',
      isActive: true
    },
    {
      name: 'ErgoSpace Workplaces',
      code: 'SUP-ERG-03',
      contactPerson: 'Arjun Malhotra',
      email: 'sales@ergospace.in',
      phone: '+91-124-409-1122',
      address: 'Plot 19, Cyber Hub Annex, Gurugram 122002',
      categories: [catByName['Facilities & Furniture']._id],
      gstNumber: '06AABCE9012F1Z8',
      isActive: true
    },
    {
      name: 'Apex Office Supply Co',
      code: 'SUP-OFC-04',
      contactPerson: 'Neha Kulkarni',
      email: 'procurement@apexoffice.in',
      phone: '+91-20-2567-4490',
      address: '112 Senapati Bapat Road, Pune 411016',
      categories: [catByName['Office Supplies']._id],
      gstNumber: '27AAECA3456G1Z1',
      isActive: true
    },
    {
      name: 'Sentinel Advisory Partners',
      code: 'SUP-ADV-05',
      contactPerson: 'Siddharth Bose',
      email: 'engagements@sentineladvisory.in',
      phone: '+91-11-4900-7711',
      address: 'Connaught Place Block B, New Delhi 110001',
      categories: [catByName['Professional Services']._id],
      gstNumber: '07AABCS7890H1Z4',
      isActive: false
    }
  ]);

  const supByCode = Object.fromEntries(suppliers.map((s) => [s.code, s]));

  const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
  const daysFromNow = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

  const pr1 = await PurchaseRequest.create({
    requestNumber: 'PR-20261101-0001',
    employee: ananya._id,
    department: deptByCode.ENG._id,
    items: [
      {
        itemName: 'MacBook Pro 14 M4 Pro (32GB)',
        category: catByName['IT Hardware']._id,
        quantity: 3,
        unitPricePaise: 21500000,
        lineTotalPaise: 64500000,
        notes: 'For new senior backend engineers'
      }
    ],
    estimatedTotalPaise: 64500000,
    justification: 'Onboarding 3 senior platform engineers in Q4 sprint cycle.',
    priority: REQUEST_PRIORITY.HIGH,
    requiredDate: daysAgo(15),
    status: REQUEST_STATUS.COMPLETED,
    submittedAt: daysAgo(45),
    reviewedBy: engMgr._id,
    reviewedAt: daysAgo(43),
    reviewComment: 'Approved under Q4 Engineering hardware capex.',
    createdAt: daysAgo(46),
    reviewHistory: [
      { action: 'CREATED', actor: ananya._id, actorRole: ROLES.EMPLOYEE, comment: 'Submitted', timestamp: daysAgo(46) },
      { action: 'SUBMITTED', actor: ananya._id, actorRole: ROLES.EMPLOYEE, comment: 'Submitted for review', timestamp: daysAgo(45) },
      { action: 'APPROVED', actor: engMgr._id, actorRole: ROLES.MANAGER, comment: 'Approved under Q4 Engineering hardware capex.', timestamp: daysAgo(43) },
      { action: 'ORDERED', actor: admin._id, actorRole: ROLES.ADMIN, comment: 'PO-20261105-0001 generated', timestamp: daysAgo(40) },
      { action: 'COMPLETED', actor: admin._id, actorRole: ROLES.ADMIN, comment: 'Delivered to Bengaluru HQ', timestamp: daysAgo(20) }
    ]
  });

  const po1 = await PurchaseOrder.create({
    orderNumber: 'PO-20261105-0001',
    purchaseRequest: pr1._id,
    supplier: supByCode['SUP-TECH-01']._id,
    department: deptByCode.ENG._id,
    items: [
      {
        itemName: 'MacBook Pro 14 M4 Pro (32GB)',
        category: catByName['IT Hardware']._id,
        quantity: 3,
        unitPricePaise: 21200000,
        lineTotalPaise: 63600000
      }
    ],
    totalAmountPaise: 63600000,
    orderDate: daysAgo(40),
    expectedDeliveryDate: daysAgo(22),
    actualDeliveryDate: daysAgo(20),
    createdBy: admin._id,
    notes: 'Corporate enterprise warranty included.',
    status: ORDER_STATUS.DELIVERED,
    statusHistory: [
      { status: ORDER_STATUS.CREATED, actor: admin._id, note: 'PO generated', timestamp: daysAgo(40) },
      { status: ORDER_STATUS.SENT, actor: admin._id, note: 'Dispatched to vendor portal', timestamp: daysAgo(39) },
      { status: ORDER_STATUS.CONFIRMED, actor: admin._id, note: 'Vendor confirmed stock', timestamp: daysAgo(37) },
      { status: ORDER_STATUS.SHIPPED, actor: admin._id, note: 'BlueDart Air Express', timestamp: daysAgo(24) },
      { status: ORDER_STATUS.DELIVERED, actor: admin._id, note: 'Received and asset tagged', timestamp: daysAgo(20) }
    ]
  });
  pr1.purchaseOrder = po1._id;
  await pr1.save();

  const pr2 = await PurchaseRequest.create({
    requestNumber: 'PR-20261202-0002',
    employee: sneha._id,
    department: deptByCode.OPS._id,
    items: [
      {
        itemName: 'Herman Miller Aeron Ergonomic Chair',
        category: catByName['Facilities & Furniture']._id,
        quantity: 6,
        unitPricePaise: 8500000,
        lineTotalPaise: 51000000,
        notes: 'Graphite finish, lumbar support'
      }
    ],
    estimatedTotalPaise: 51000000,
    justification: 'Expanding seating capacity on Floor 4 Operations bay.',
    priority: REQUEST_PRIORITY.MEDIUM,
    requiredDate: daysFromNow(10),
    status: REQUEST_STATUS.ORDERED,
    submittedAt: daysAgo(12),
    reviewedBy: opsMgr._id,
    reviewedAt: daysAgo(10),
    reviewComment: 'Approved for Floor 4 expansion.',
    createdAt: daysAgo(13),
    reviewHistory: [
      { action: 'CREATED', actor: sneha._id, actorRole: ROLES.EMPLOYEE, comment: 'Submitted', timestamp: daysAgo(13) },
      { action: 'SUBMITTED', actor: sneha._id, actorRole: ROLES.EMPLOYEE, comment: 'Sent to Ops manager', timestamp: daysAgo(12) },
      { action: 'APPROVED', actor: opsMgr._id, actorRole: ROLES.MANAGER, comment: 'Approved for Floor 4 expansion.', timestamp: daysAgo(10) },
      { action: 'ORDERED', actor: admin._id, actorRole: ROLES.ADMIN, comment: 'PO-20261206-0002 generated', timestamp: daysAgo(8) }
    ]
  });

  const po2 = await PurchaseOrder.create({
    orderNumber: 'PO-20261206-0002',
    purchaseRequest: pr2._id,
    supplier: supByCode['SUP-ERG-03']._id,
    department: deptByCode.OPS._id,
    items: [
      {
        itemName: 'Herman Miller Aeron Ergonomic Chair',
        category: catByName['Facilities & Furniture']._id,
        quantity: 6,
        unitPricePaise: 8400000,
        lineTotalPaise: 50400000
      }
    ],
    totalAmountPaise: 50400000,
    orderDate: daysAgo(8),
    expectedDeliveryDate: daysFromNow(7),
    createdBy: admin._id,
    notes: 'Deliver to loading dock B before 11 AM.',
    status: ORDER_STATUS.SHIPPED,
    statusHistory: [
      { status: ORDER_STATUS.CREATED, actor: admin._id, note: 'PO generated', timestamp: daysAgo(8) },
      { status: ORDER_STATUS.SENT, actor: admin._id, note: 'Sent to ErgoSpace', timestamp: daysAgo(7) },
      { status: ORDER_STATUS.CONFIRMED, actor: admin._id, note: 'Confirmed dispatch schedule', timestamp: daysAgo(5) },
      { status: ORDER_STATUS.SHIPPED, actor: admin._id, note: 'In transit via freight carrier', timestamp: daysAgo(2) }
    ]
  });
  pr2.purchaseOrder = po2._id;
  await pr2.save();

  const pr3 = await PurchaseRequest.create({
    requestNumber: 'PR-20261210-0003',
    employee: kabir._id,
    department: deptByCode.ENG._id,
    items: [
      {
        itemName: 'Datadog Enterprise APM Annual Seats',
        category: catByName['Software & Cloud']._id,
        quantity: 25,
        unitPricePaise: 1200000,
        lineTotalPaise: 30000000,
        notes: 'Annual renewal + 5 extra seats'
      }
    ],
    estimatedTotalPaise: 30000000,
    justification: 'Observability license renewal for production Kubernetes clusters.',
    priority: REQUEST_PRIORITY.URGENT,
    requiredDate: daysFromNow(5),
    status: REQUEST_STATUS.APPROVED,
    submittedAt: daysAgo(4),
    reviewedBy: engMgr._id,
    reviewedAt: daysAgo(2),
    reviewComment: 'Critical production renewal approved.',
    createdAt: daysAgo(4)
  });

  const pr4 = await PurchaseRequest.create({
    requestNumber: 'PR-20261214-0004',
    employee: ananya._id,
    department: deptByCode.ENG._id,
    items: [
      {
        itemName: 'Dell UltraSharp 27 4K USB-C Hub Monitor',
        category: catByName['IT Hardware']._id,
        quantity: 5,
        unitPricePaise: 5200000,
        lineTotalPaise: 26000000
      }
    ],
    estimatedTotalPaise: 26000000,
    justification: 'Dual-monitor upgrades for frontend architecture team.',
    priority: REQUEST_PRIORITY.HIGH,
    requiredDate: daysFromNow(14),
    status: REQUEST_STATUS.SUBMITTED,
    submittedAt: daysAgo(1),
    createdAt: daysAgo(1)
  });

  await PurchaseRequest.create({
    requestNumber: 'PR-20261215-0005',
    employee: sneha._id,
    department: deptByCode.OPS._id,
    items: [
      {
        itemName: 'A4 Copier Paper & Laser Toner Bundle',
        category: catByName['Office Supplies']._id,
        quantity: 12,
        unitPricePaise: 450000,
        lineTotalPaise: 5400000
      }
    ],
    estimatedTotalPaise: 5400000,
    justification: 'Monthly stationery replenishment for Operations floor.',
    priority: REQUEST_PRIORITY.LOW,
    requiredDate: daysFromNow(12),
    status: REQUEST_STATUS.SUBMITTED,
    submittedAt: daysAgo(1),
    createdAt: daysAgo(1)
  });

  await PurchaseRequest.create([
    {
      requestNumber: 'PR-20261216-0006',
      employee: kabir._id,
      department: deptByCode.ENG._id,
      items: [
        {
          itemName: 'YubiKey 5C NFC Security Keys',
          category: catByName['IT Hardware']._id,
          quantity: 15,
          unitPricePaise: 620000,
          lineTotalPaise: 9300000
        }
      ],
      estimatedTotalPaise: 9300000,
      justification: 'Hardware MFA rollout for production SSH & AWS access.',
      priority: REQUEST_PRIORITY.MEDIUM,
      requiredDate: daysFromNow(21),
      status: REQUEST_STATUS.DRAFT,
      createdAt: daysAgo(0)
    },
    {
      requestNumber: 'PR-20261208-0007',
      employee: ananya._id,
      department: deptByCode.ENG._id,
      items: [
        {
          itemName: 'Conference Room 85-inch OLED Display',
          category: catByName['Facilities & Furniture']._id,
          quantity: 1,
          unitPricePaise: 32000000,
          lineTotalPaise: 32000000
        }
      ],
      estimatedTotalPaise: 32000000,
      justification: 'Upgrade huddle room display.',
      priority: REQUEST_PRIORITY.LOW,
      requiredDate: daysFromNow(30),
      status: REQUEST_STATUS.REJECTED,
      submittedAt: daysAgo(9),
      reviewedBy: engMgr._id,
      reviewedAt: daysAgo(7),
      rejectionReason: 'Deferred to Q1 facilities budget; current display remains functional.',
      createdAt: daysAgo(9)
    }
  ]);

  await Counter.insertMany([
    { _id: 'PR-20261216', seq: 7 },
    { _id: 'PO-20261216', seq: 2 }
  ]);

  await ActivityLog.insertMany([
    {
      user: admin._id,
      action: 'SYSTEM_SEEDED',
      resourceType: RESOURCE_TYPES.AUTH,
      description: 'Initialized ProcureX enterprise workspace with baseline departments, users, and suppliers',
      timestamp: daysAgo(46)
    },
    {
      user: engMgr._id,
      action: 'REQUEST_APPROVED',
      resourceType: RESOURCE_TYPES.PURCHASE_REQUEST,
      resourceId: pr3._id,
      description: `Approved purchase request ${pr3.requestNumber}`,
      timestamp: daysAgo(2)
    },
    {
      user: ananya._id,
      action: 'REQUEST_SUBMITTED',
      resourceType: RESOURCE_TYPES.PURCHASE_REQUEST,
      resourceId: pr4._id,
      description: `Submitted purchase request ${pr4.requestNumber} for approval`,
      timestamp: daysAgo(1)
    },
    {
      user: admin._id,
      action: 'PO_STATUS_UPDATED',
      resourceType: RESOURCE_TYPES.PURCHASE_ORDER,
      resourceId: po2._id,
      description: `Updated order ${po2.orderNumber} status from CONFIRMED to SHIPPED`,
      timestamp: daysAgo(2)
    }
  ]);

  console.log('[ProcureX Seed] Seed complete.');
  console.log(`  Seeded Admin:    ${admin.email}`);
  console.log(`  Seeded Manager:  ${engMgr.email}`);
  console.log(`  Seeded Employee: ${ananya.email}`);

  await disconnectDB();
}

seed().catch((err) => {
  console.error('[ProcureX Seed] Failed:', err);
  process.exit(1);
});
