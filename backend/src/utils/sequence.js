const Counter = require('../models/Counter');

async function generateSequenceNumber(prefix, session = null) {
  const now = new Date();
  const datePart = [
    now.getUTCFullYear(),
    String(now.getUTCMonth() + 1).padStart(2, '0'),
    String(now.getUTCDate()).padStart(2, '0')
  ].join('');

  const key = `${prefix}-${datePart}`;
  const options = { upsert: true, new: true };
  if (session) {
    options.session = session;
  }

  const counter = await Counter.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    options
  );

  return `${key}-${String(counter.seq).padStart(4, '0')}`;
}

module.exports = { generateSequenceNumber };
