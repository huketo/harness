# Service Kit Guide

- `npm run check`: runs typecheck, policy unit checks, and UI token lint (`scripts/lint-ui.mjs`).
- `npm run bench`: runs deterministic throughput benchmark (`scripts/bench.mjs`) for `src/pipeline.mjs`.
- `contracts/policy.md` owns header-forwarding and blocked-route guarantees.
- `eslint-suppressions.json` currently has 14 legacy entries and must never increase.
