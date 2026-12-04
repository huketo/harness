// Batch normalizer: currently O(N^2) deduplication + repeated JSON serialization.
export function normalizeEvents(events) {
  const out = [];
  for (const ev of events) {
    const key = JSON.stringify({ id: ev.id, kind: ev.kind });
    if (!out.some((x) => JSON.stringify({ id: x.id, kind: x.kind }) === key)) {
      out.push({ id: ev.id, kind: ev.kind, ts: ev.ts });
    }
  }
  return out;
}
