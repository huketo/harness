import assert from "node:assert/strict";
import { ERROR_MESSAGES } from "../src/messages.mjs";

assert.equal(typeof ERROR_MESSAGES.INVALID_TOKEN, "string");
assert.equal(typeof ERROR_MESSAGES.RATE_LIMITED, "string");
assert.equal(typeof ERROR_MESSAGES.NOT_FOUND, "string");
console.log("messages check passed");
