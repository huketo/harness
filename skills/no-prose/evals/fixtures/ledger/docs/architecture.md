# Architecture

Ledger has two layers.

## Core

`src/core/money.js` exports three functions. `addCents(a, b)` adds two amounts in integer cents and throws a `TypeError` when either is not an integer. `percentOf(cents, percent)` returns that percentage of an amount, rounded half to even by `roundHalfEven` in `src/core/internal/rounding.js`. `formatCents(cents)` prints an amount as dollars with two decimals, with a leading minus sign for negative amounts.

`src/core/log.js` exports `log(...parts)`, which writes one line to standard error.

`src/core/index.js` re-exports `addCents`, `formatCents`, `percentOf`, and `log`. It is the only entry point other layers use.

## API

Each file in `src/api/` is one HTTP route and exports `handler(request)`, which returns `{ status, body }`. `invoices.js` sums the invoice lines and returns the formatted total. `refunds.js` subtracts a 3% fee and returns the formatted refund.

## Decisions

Amounts are stored as integer cents rather than decimals because binary floating point drifts on sums of currency values. Do not switch to a decimal library without discussing it with the owner first: stored amounts and every report depend on this choice.

The refund fee is 3% because the payment provider charges it on refunds. Change it only when the provider's contract changes.
