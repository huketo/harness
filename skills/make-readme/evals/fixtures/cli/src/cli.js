#!/usr/bin/env node
import { parseArgs } from "node:util";
import { readdirSync, statSync, rmSync } from "node:fs";
import { join } from "node:path";

const HELP = `Usage: tidyup <dir> [options]

Delete files in <dir> that were last modified more than N days ago.

Options:
  --older-than <days>  Age threshold in days (default: 30)
  --include <glob>     Only consider names matching this suffix glob, e.g. "*.log"
  --dry-run            Print what would be deleted without deleting
  -h, --help           Show this help`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    "older-than": { type: "string", default: "30" },
    include: { type: "string" },
    "dry-run": { type: "boolean", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
});

if (values.help || positionals.length !== 1) {
  console.log(HELP);
  process.exit(values.help ? 0 : 1);
}

const dir = positionals[0];
const cutoff = Date.now() - Number(values["older-than"]) * 86_400_000;
const suffix = values.include?.replace(/^\*/, "");
let count = 0;
for (const name of readdirSync(dir)) {
  if (suffix && !name.endsWith(suffix)) continue;
  const path = join(dir, name);
  const stat = statSync(path);
  if (!stat.isFile() || stat.mtimeMs > cutoff) continue;
  count++;
  if (values["dry-run"]) console.log(`would delete ${path}`);
  else rmSync(path);
}
console.log(`${values["dry-run"] ? "matched" : "deleted"} ${count} file(s)`);
