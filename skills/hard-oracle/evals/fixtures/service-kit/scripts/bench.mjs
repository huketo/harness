import { performance } from "node:perf_hooks";
import { normalizeEvents } from "../src/pipeline.mjs";

const events = Array.from({ length: 2000 }, (_, i) => ({
  id: i % 1200,
  kind: i % 3 === 0 ? "click" : "view",
  ts: i,
}));
const t0 = performance.now();
const out = normalizeEvents(events);
console.log(`unique=${out.length} elapsed_ms=${(performance.now() - t0).toFixed(2)}`);
