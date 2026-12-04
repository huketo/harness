import assert from "node:assert/strict";
import { test } from "node:test";
import { addCents, formatCents, percentOf } from "./money.js";

test("addCents adds integer cents and rejects floats", () => {
  assert.equal(addCents(150, 275), 425);
  assert.throws(() => addCents(1.5, 2), TypeError);
});

test("percentOf rounds half to even", () => {
  assert.equal(percentOf(250, 1), 2);
  assert.equal(percentOf(350, 1), 4);
});

test("formatCents prints dollars with two decimals", () => {
  assert.equal(formatCents(1999), "$19.99");
  assert.equal(formatCents(-5), "-$0.05");
});
