const mongoose = require('mongoose');

let cachedSupportsTransactions = null;

async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is missing. Configure backend/.env before starting the database.');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000
  });

  cachedSupportsTransactions = null;
  await checkTransactionSupport();
  return mongoose.connection;
}

async function checkTransactionSupport() {
  if (cachedSupportsTransactions !== null) {
    return cachedSupportsTransactions;
  }

  try {
    const admin = mongoose.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    cachedSupportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    cachedSupportsTransactions = false;
  }

  return cachedSupportsTransactions;
}

async function runInTransaction(workFn) {
  const supportsTx = await checkTransactionSupport();
  if (!supportsTx) {
    return workFn(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

async function disconnectDB() {
  cachedSupportsTransactions = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

function getDBStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  return states[mongoose.connection.readyState] || 'unknown';
}

module.exports = {
  connectDB,
  disconnectDB,
  checkTransactionSupport,
  runInTransaction,
  getDBStatus
};
