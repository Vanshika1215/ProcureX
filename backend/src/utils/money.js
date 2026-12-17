const AppError = require('./AppError');

/**
 * Converts major currency unit (e.g. INR rupees) to integer minor units (paise).
 * Rejects NaN, Infinity, negative values, or more than 2 decimal places.
 */
function toPaise(amount) {
  const numeric = typeof amount === 'string' ? Number(amount.trim()) : Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    throw new AppError('Unit price must be a positive number.', 400, 'VALIDATION_ERROR');
  }
  const paise = Math.round(numeric * 100);
  if (!Number.isSafeInteger(paise) || paise <= 0) {
    throw new AppError('Unit price value is out of valid range.', 400, 'VALIDATION_ERROR');
  }
  return paise;
}

function validateIntegerPaise(paise) {
  if (!Number.isSafeInteger(paise) || paise <= 0) {
    throw new AppError('Monetary amount in paise must be a positive integer.', 400, 'VALIDATION_ERROR');
  }
  return paise;
}

function fromPaise(paise) {
  return Number((Number(paise || 0) / 100).toFixed(2));
}

function parseItemPricePaise(item) {
  if (item.unitPricePaise !== undefined && item.unitPricePaise !== null) {
    return validateIntegerPaise(Number(item.unitPricePaise));
  }
  if (item.unitPrice !== undefined && item.unitPrice !== null) {
    return toPaise(item.unitPrice);
  }
  throw new AppError('Each item must include a valid unit price.', 400, 'VALIDATION_ERROR');
}

function computeLineAndTotalPaise(items) {
  let totalPaise = 0;
  const normalizedItems = items.map((item) => {
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new AppError('Item quantity must be a positive integer.', 400, 'VALIDATION_ERROR');
    }
    const unitPricePaise = parseItemPricePaise(item);
    const lineTotalPaise = unitPricePaise * quantity;
    if (!Number.isSafeInteger(lineTotalPaise)) {
      throw new AppError('Line total exceeds maximum supported amount.', 400, 'VALIDATION_ERROR');
    }
    totalPaise += lineTotalPaise;
    return {
      itemName: String(item.itemName).trim(),
      category: item.category,
      quantity,
      unitPricePaise,
      lineTotalPaise,
      ...(item.notes !== undefined ? { notes: String(item.notes).trim() } : {})
    };
  });

  return { normalizedItems, totalPaise };
}

module.exports = {
  toPaise,
  fromPaise,
  validateIntegerPaise,
  parseItemPricePaise,
  computeLineAndTotalPaise
};
