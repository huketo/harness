import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? files(path) : path.endsWith(".js") ? [path] : [];
  });
}

const problems = [];
for (const path of files("src")) {
  if (path.endsWith(".spec.js")) continue;
  readFileSync(path, "utf8").split("\n").forEach((line, index) => {
    if (/\bconsole\.\w+\(/.test(line)) problems.push(`${path}:${index + 1}: use log() from src/core/log.js instead of console`);
  });
}

for (const problem of problems) process.stderr.write(`${problem}\n`);
if (problems.length > 0) process.exit(1);
process.stdout.write("lint: ok\n");
