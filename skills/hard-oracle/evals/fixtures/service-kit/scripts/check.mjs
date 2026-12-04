import assert from "node:assert/strict";
import { sanitizeRequest } from "../src/policy.mjs";
import { normalizeEvents } from "../src/pipeline.mjs";

assert.equal(sanitizeRequest({ path: "/admin/", headers: {} }).allowed, false);
assert.deepEqual(
  sanitizeRequest({ path: "/ok", headers: { "x-internal-role": "root", accept: "json" } }).headers,
  { accept: "json" },
);
assert.equal(normalizeEvents([{ id: 1, kind: "a", ts: 1 }, { id: 1, kind: "a", ts: 2 }]).length, 1);
console.log("service-kit check passed");
