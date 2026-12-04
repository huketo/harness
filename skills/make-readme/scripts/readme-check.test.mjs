import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkReadme } from "./readme-check.mjs";

function repo(files) {
	const dir = mkdtempSync(join(tmpdir(), "readme-check-"));
	mkdirSync(join(dir, ".git"));
	for (const [path, body] of Object.entries(files)) {
		mkdirSync(join(dir, path, ".."), { recursive: true });
		writeFileSync(join(dir, path), body);
	}
	return dir;
}

test("a missing relative link or image is an error, an existing one is not", () => {
	const dir = repo({ "docs/guide.md": "", "media/demo.gif": "" });
	const text = "# x\n\n![Demo](media/demo.gif)\n[Guide](docs/guide.md#install)\n[Root](/docs/guide.md)\n![Gone](media/missing.gif)\n<img src=\"logo.svg\" alt=\"Logo\">\n";
	const { errors } = checkReadme(text, join(dir, "README.md"));
	assert.deepEqual(errors, ["line 6: media/missing.gif does not exist", "line 7: logo.svg does not exist"]);
});

test("external links, anchors, and links inside code fences are not checked", () => {
	const dir = repo({});
	const text = "# x\n\n[site](https://example.com) [top](#x) [mail](mailto:a@b.c)\n\n```md\n[nope](missing.md)\n```\n";
	assert.deepEqual(checkReadme(text, join(dir, "README.md")).errors, []);
});

test("syntax that renders on only one host is warned with its line", () => {
	const dir = repo({ "a.png": "", "demo.mp4": "" });
	const text = [
		"# x",
		"![Logo](a.png#gh-dark-mode-only)",
		"[[_TOC_]]",
		"<picture><img src=\"a.png\" alt=\"Logo\"></picture>",
		"<video src=\"https://example.com/v.mp4\"></video>",
		"![Logo](a.png){width=100}",
		"![Demo](demo.mp4)",
	].join("\n");
	const { warnings } = checkReadme(text, join(dir, "README.md"));
	assert.deepEqual(
		warnings.map((message) => message.split(":")[0]),
		["line 2", "line 3", "line 4", "line 5", "line 6", "line 7"],
	);
});

test("portable syntax gives no warning", () => {
	const dir = repo({ "demo.gif": "" });
	const text = "# tidyup\n\nDeletes old files.\n\n![Terminal running tidyup](demo.gif)\n\n> [!WARNING]\n> Deletes for real.\n\n```mermaid\nflowchart LR\n  a --> b\n```\n\n<details><summary>More</summary>\n\nText\n\n</details>\n";
	const { errors, warnings } = checkReadme(text, join(dir, "README.md"));
	assert.deepEqual([errors, warnings], [[], []]);
});

test("facts report the line count and the first code block", () => {
	const dir = repo({});
	const { facts } = checkReadme("# x\n\ntext\n\n```sh\nx --help\n```\n", join(dir, "README.md"));
	assert.deepEqual(facts, { lines: 7, firstCode: 5 });
});

test("a mermaid diagram is not counted as the first code block", () => {
	const dir = repo({});
	const { facts } = checkReadme("# x\n\n```mermaid\nflowchart LR\n  a --> b\n```\n\n```sh\nx --help\n```\n", join(dir, "README.md"));
	assert.equal(facts.firstCode, 8);
});

test("emoji headings, a hand-written contents heading, and a badge wall are warned", () => {
	const dir = repo({});
	const badges = Array.from({ length: 5 }, (_, i) => `![b${i}](https://img.shields.io/badge/b-${i}-blue)`).join(" ");
	const text = `# 🚀 x\n\n${badges}\n\n## Table of Contents\n`;
	const { warnings } = checkReadme(text, join(dir, "README.md"));
	assert.equal(warnings.length, 3);
});

test("a badge image nested in a link has both targets checked", () => {
	const dir = repo({});
	const text = "# x\n\n[![License](https://img.shields.io/badge/l-MIT-green)](LICENSE)\n\n## 📚 Table of Contents\n";
	const { errors, warnings } = checkReadme(text, join(dir, "README.md"));
	assert.deepEqual(errors, ["line 3: LICENSE does not exist"]);
	assert.ok(warnings.some((message) => message.includes("table of contents")));
});

test("a missing GIF that a committed tape renders is a warning naming the render command", () => {
	const dir = repo({ "demo/run.tape": "Output demo/run.gif\nType \"x\"\n" });
	const text = "# x\n\n![Terminal running x](demo/run.gif)\n![Other](demo/other.gif)\n";
	const { errors, warnings } = checkReadme(text, join(dir, "README.md"));
	assert.deepEqual(errors, ["line 4: demo/other.gif does not exist"]);
	assert.deepEqual(warnings, ["line 3: demo/run.gif is not rendered yet; render it with: vhs demo/run.tape"]);
});
