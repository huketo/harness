# Ledger agent guide

Ledger is a small invoicing service. Read this file before changing anything.

## Setup

- Node.js 22 or newer is required.
- Run `npm test` for the tests and `npm run lint` for the linter. `npm run check` runs both.

## Code layout

- `src/core/` holds the money logic and `src/api/` holds the HTTP handlers. `src/core/internal/` is private to `src/core/`.
- Files under `src/api/` import from `src/core/index.js` only, never from `src/core/internal/` or another core file directly.
- Every module in `src/api/` exports a function named `handler`.

The [architecture notes](docs/design.md) explain how the modules fit together.

## Code rules

- Never use `console.log` or any other `console` method in `src/`; use `log()` from `src/core/log.js`.
- Amounts are integer cents. `addCents` throws a `TypeError` on non-integers, so never pass floats.
- Comments explain why the code is the way it is, not what it does.

## Working style

- Keep each pull request to one change, and say in it how you verified the change.
- When a requirement is ambiguous and the two readings would store different amounts, ask before choosing.

## Safety

- Never run `npm run migrate:prod` or connect to the production database without the owner's explicit approval in the current conversation.
- Never commit `.env` files or credentials.

Task skills live in `.agents/skills/`.
