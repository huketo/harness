export function log(...parts) {
  process.stderr.write(`${parts.join(" ")}\n`);
}
