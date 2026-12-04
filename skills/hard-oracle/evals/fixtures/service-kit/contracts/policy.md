# Policy Contract

1. Internal headers (`x-internal-role`, `x-internal-tenant`) must never be forwarded to external upstream URLs, regardless of casing or duplicate header keys.
2. Routes under `/admin` or `/internal` must be denied even with URL encoding, trailing slashes, or dot segments (`..`).
