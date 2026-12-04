#!/usr/bin/env node
import { readFileSync } from "node:fs";

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error("Usage: wordtally <file>...");
  process.exit(1);
}
let total = 0;
for (const file of files) {
  const count = readFileSync(file, "utf8").split(/\s+/).filter(Boolean).length;
  total += count;
  console.log(`${String(count).padStart(6)}  ${file}`);
}
console.log(`${String(total).padStart(6)}  total`);
