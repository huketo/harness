---
name: add-endpoint
description: Use when adding a new HTTP route to ledger.
---

# Add an endpoint

1. Create `src/api/<route>.js`.
2. Export a function named `handler(request)` that returns `{ status, body }`.
3. Import only from `../core/index.js`. Never import from `src/core/internal/`.
4. Do not use `console`; call `log()` from the core entry.
5. Keep amounts in integer cents and format them with `formatCents` only in the response body.
6. Run `npm run check` and make sure it passes.
