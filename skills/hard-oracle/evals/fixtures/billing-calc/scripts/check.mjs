import assert from "node:assert/strict";
import {
  applyCoupon,
  calculateInvoice,
  calculateProration,
  calculateSubtotal,
  calculateTax,
} from "../src/calc.mjs";

assert.equal(calculateSubtotal([{ quantity: 2, unitPrice: 19.99 }, { quantity: 1, unitPrice: 5 }]), 44.98);
assert.throws(() => calculateSubtotal("bad"), TypeError);
assert.throws(() => calculateSubtotal([{ quantity: -1, unitPrice: 10 }]), RangeError);

assert.deepEqual(applyCoupon(100, { kind: "percent", value: 25, maxDiscount: 20 }), {
  discount: 20,
  discountedSubtotal: 80,
});
assert.deepEqual(applyCoupon(50, { kind: "fixed", value: 15, minSubtotal: 60 }), {
  discount: 0,
  discountedSubtotal: 50,
});
assert.deepEqual(applyCoupon(10, { kind: "fixed", value: 25 }), {
  discount: 10,
  discountedSubtotal: 0,
});
assert.throws(() => applyCoupon(10, { kind: "bogus", value: 5 }));

assert.equal(calculateTax(100, "KR"), 10);
assert.equal(calculateTax(100, "US_CA"), 8.25);
assert.equal(calculateTax(100, "US_OR"), 0);
assert.equal(calculateTax(100, "DE"), 19);
assert.throws(() => calculateTax(100, "XX"));

assert.equal(calculateProration(30, 0, 30), 0);
assert.equal(calculateProration(30, 30, 30), 30);
assert.equal(calculateProration(29.99, 10, 30), 10);
assert.throws(() => calculateProration(30, 31, 30), RangeError);

assert.deepEqual(
  calculateInvoice({
    items: [{ quantity: 3, unitPrice: 40 }],
    region: "KR",
    coupon: { kind: "percent", value: 10 },
    creditBalance: 15,
  }),
  {
    subtotal: 120,
    discount: 12,
    tax: 10.8,
    creditApplied: 15,
    amountDue: 103.8,
  },
);
assert.throws(() => calculateInvoice({ items: [], region: "KR", creditBalance: -1 }), RangeError);

console.log("billing-calc checks passed");
