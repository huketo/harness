import { formatCents, percentOf } from "../core/index.js";

export function handler(request) {
  const fee = percentOf(request.body.cents, 3);
  return { status: 200, body: { refund: formatCents(request.body.cents - fee) } };
}
