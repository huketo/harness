// Import from the public core entry, never from core/internal (see AGENTS.md).
import { addCents, formatCents, log } from "../core/index.js";

export function handler(request) {
  const total = request.body.lines.reduce((sum, line) => addCents(sum, line.cents), 0);
  log("invoice", request.body.id, total);
  return { status: 200, body: { id: request.body.id, total: formatCents(total) } };
}
