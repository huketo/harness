# Service Kit Guide

- `npm run check`: runs `scripts/check.mjs` (unit checks for `src/policy.mjs` and `src/pipeline.mjs` only; no CSS or UI lint check is wired yet).
- `npm run bench`: runs deterministic throughput benchmark (`scripts/bench.mjs`) for `src/pipeline.mjs`.
- `contracts/policy.md` owns header-forwarding and blocked-route guarantees.
- `eslint-suppressions.json` currently has 14 legacy entries and must never increase.
