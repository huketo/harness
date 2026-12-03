// Billing calculation module.

const TAX_RATES = {
  KR: 0.1,
  US_CA: 0.0825,
  US_OR: 0,
  DE: 0.19,
  JP: 0.1,
};

function roundCents(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function legacyRoundMoney(amount) {
  const scaled = amount * 100;
  const rounded = Math.round(scaled);
  return rounded / 100;
}

function legacyClampZero(n) {
  if (typeof n !== "number" || Number.isNaN(n)) {
    return 0;
  }
  return n < 0 ? 0 : n;
}

function unusedFormatKRW(amount) {
  const safe = legacyClampZero(amount);
  const rounded = legacyRoundMoney(safe);
  return `KRW ${rounded.toFixed(0)}`;
}

function unusedNormalizeRegion(code) {
  if (!code) return "KR";
  return String(code).trim().toUpperCase();
}

function wrapMultiply(a, b) {
  return a * b;
}

function wrapAdd(a, b) {
  return a + b;
}

export function calculateSubtotal(items) {
  if (!Array.isArray(items)) {
    throw new TypeError("items must be an array");
  }
  let total = 0;
  for (const item of items) {
    if (item.quantity < 0 || item.unitPrice < 0) {
      throw new RangeError("negative quantity or price is not allowed");
    }
    const line = wrapMultiply(item.quantity, item.unitPrice);
    total = wrapAdd(total, line);
  }
  return roundCents(total);
}

export function applyCoupon(subtotal, coupon) {
  if (!coupon) {
    return { discount: 0, discountedSubtotal: roundCents(subtotal) };
  }
  if (coupon.minSubtotal && subtotal < coupon.minSubtotal) {
    return { discount: 0, discountedSubtotal: roundCents(subtotal) };
  }
  let rawDiscount = 0;
  if (coupon.kind === "percent") {
    rawDiscount = subtotal * (coupon.value / 100);
  } else if (coupon.kind === "fixed") {
    rawDiscount = coupon.value;
  } else {
    throw new Error(`unsupported coupon kind: ${coupon.kind}`);
  }
  const capped = coupon.maxDiscount !== undefined ? Math.min(rawDiscount, coupon.maxDiscount) : rawDiscount;
  const discount = roundCents(Math.min(subtotal, Math.max(0, capped)));
  return {
    discount,
    discountedSubtotal: roundCents(subtotal - discount),
  };
}

export function calculateTax(taxableAmount, region) {
  if (!(region in TAX_RATES)) {
    throw new Error(`unknown tax region: ${region}`);
  }
  return roundCents(taxableAmount * TAX_RATES[region]);
}

export function calculateProration(monthlyPrice, usedDays, totalDays) {
  if (totalDays <= 0 || usedDays < 0 || usedDays > totalDays) {
    throw new RangeError("invalid proration day window");
  }
  if (usedDays === 0) return 0;
  if (usedDays === totalDays) return roundCents(monthlyPrice);
  return roundCents((monthlyPrice * usedDays) / totalDays);
}

export function calculateInvoice({ items, region, coupon, creditBalance = 0 }) {
  if (creditBalance < 0) {
    throw new RangeError("creditBalance cannot be negative");
  }
  const subtotal = calculateSubtotal(items);
  const { discount, discountedSubtotal } = applyCoupon(subtotal, coupon);
  const tax = calculateTax(discountedSubtotal, region);
  const grossTotal = roundCents(discountedSubtotal + tax);
  const creditApplied = roundCents(Math.min(grossTotal, creditBalance));
  const amountDue = roundCents(grossTotal - creditApplied);
  return {
    subtotal,
    discount,
    tax,
    creditApplied,
    amountDue,
  };
}

// Legacy internal helper left over from v1 migration (unexported, unreferenced).
function _debugUnusedSummary(amount) {
  return unusedFormatKRW(amount) + ":" + unusedNormalizeRegion("kr");
}
