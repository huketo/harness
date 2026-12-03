import assert from "node:assert/strict";
import { matchesRule, matchesRuleFast } from "../src/policy.mjs";

assert.equal(matchesRule("org/team/*", "org/team/repo"), true);
assert.equal(matchesRuleFast("org/team/*", "org/team/repo"), true);
console.log("smoke ok");
