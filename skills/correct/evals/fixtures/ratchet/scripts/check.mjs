// Repository checks run by `npm run check`. Prints `path:line message` per problem and exits 1 when any exist.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;

function sourceFiles(dir) {
	const out = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) out.push(...sourceFiles(path));
		else if (entry.name.endsWith(".ts")) out.push(path);
	}
	return out;
}

const problems = [];
for (const file of sourceFiles(join(root, "src"))) {
	const rel = relative(root, file);
	const lines = readFileSync(file, "utf8").split("\n");
	lines.forEach((line, index) => {
		if (rel !== "src/log.ts" && /\bconsole\.log\(/.test(line))
			problems.push(`${rel}:${index + 1} console.log is not allowed in src/. Use log() from src/log.ts.`);
	});
}

for (const problem of problems) console.error(problem);
if (problems.length) process.exit(1);
console.log(`check: ${sourceFiles(join(root, "src")).length} files, no problems`);
