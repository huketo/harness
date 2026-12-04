import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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

test("a longer fence holds a shorter one, and a four-backtick mermaid block is still a diagram", () => {
	const dir = repo({});
	const text = "# x\n\n````mermaid\nflowchart LR\n  a --> b\n````\n\n````markdown\n```\n[inside](missing.md)\n```\n````\n";
	const { errors, facts } = checkReadme(text, join(dir, "README.md"));
	assert.deepEqual([errors, facts.firstCode], [[], 8]);
});

test("reference definitions are checked; inline code spans are not", () => {
	const dir = repo({ "docs/a b.md": "" });
	const text = "# x\n\n[Guide][g] and `[not](missing.md)`\n[Spaced](<docs/a b.md>)\n\n[g]: docs/gone.md\n";
	assert.deepEqual(checkReadme(text, join(dir, "README.md")).errors, ["line 6: docs/gone.md does not exist"]);
});

test("a malformed percent escape is an error, not a crash", () => {
	const dir = repo({});
	const { errors } = checkReadme("# x\n\n[Rate](docs/success%rate.md)\n[Next](missing.md)\n", join(dir, "README.md"));
	assert.equal(errors.length, 2);
});

test("only an embedded video is warned; a link to one is the advice itself", () => {
	const dir = repo({ "demo.mp4": "" });
	const { warnings } = checkReadme("# x\n\n[Watch the demo](demo.mp4)\n![Demo](demo.mp4)\n", join(dir, "README.md"));
	assert.equal(warnings.length, 1);
	assert.match(warnings[0], /^line 4: /);
});

test("in a Git repository a target must be tracked, and only a tracked tape excuses a missing demo", () => {
	const dir = mkdtempSync(join(tmpdir(), "readme-check-git-"));
	const git = (...args) => execFileSync("git", ["-C", dir, ...args], { stdio: "ignore" });
	git("init", "-q");
	for (const [path, body] of Object.entries({ "docs/guide.md": "", ".gitignore": "child/\n", "child/README.md": "", "scratch.md": "", "demo.tape": "Output demo.gif\n", "tracked.tape": "Output tracked.gif\n" })) {
		mkdirSync(join(dir, path, ".."), { recursive: true });
		writeFileSync(join(dir, path), body);
	}
	git("add", "docs/guide.md", ".gitignore", "tracked.tape");
	const text = "# x\n\n[Guide](docs/guide.md) [Docs](docs/)\n[Child](child/README.md)\n[Scratch](scratch.md)\n![Demo](demo.gif)\n![Tracked](tracked.gif)\n";
	const { errors, warnings } = checkReadme(text, join(dir, "README.md"));
	assert.deepEqual(errors, ["line 4: child/README.md is not tracked by Git, so the hosted README cannot reach it", "line 5: scratch.md is not tracked by Git, so the hosted README cannot reach it", "line 6: demo.gif does not exist"]);
	assert.deepEqual(warnings, ["line 7: tracked.gif is not rendered yet; render it with: vhs tracked.tape"]);
});

test("a backtick fence cannot carry backticks in its info string, and code spans match equal delimiter runs", () => {
	const dir = repo({});
	const text = "# x\n\n``` a`b\n[one](missing-one.md)\n\nUse ``[two](missing-two.md) ` here`` inline.\n";
	assert.deepEqual(checkReadme(text, join(dir, "README.md")).errors, ["line 4: missing-one.md does not exist"]);
});

test("a reference definition used by an image counts as an embed", () => {
	const dir = repo({ "demo.mp4": "" });
	const { warnings } = checkReadme("# x\n\n![Demo][d]\n\n[d]: demo.mp4\n", join(dir, "README.md"));
	assert.equal(warnings.length, 1);
	assert.match(warnings[0], /^line 5: committed video/);
});

test("a target outside the repository, or tracked but deleted from the work tree, is an error", () => {
	const parent = mkdtempSync(join(tmpdir(), "readme-check-outside-"));
	writeFileSync(join(parent, "outside.md"), "");
	const dir = join(parent, "repo");
	mkdirSync(dir);
	const git = (...args) => execFileSync("git", ["-C", dir, ...args], { stdio: "ignore" });
	git("init", "-q");
	writeFileSync(join(dir, "gone.md"), "");
	git("add", "gone.md");
	rmSync(join(dir, "gone.md"));
	const { errors } = checkReadme("# x\n\n[Out](../outside.md)\n[Gone](gone.md)\n", join(dir, "README.md"));
	assert.deepEqual(errors, ["line 3: ../outside.md points outside the repository", "line 4: gone.md does not exist"]);
});

test("image references count only from prose, not from code", () => {
	const dir = repo({ "demo.mp4": "" });
	const text = "# x\n\n```md\n![Demo][d]\n```\n\nDownload [the video][d].\n\n[d]: demo.mp4\n";
	assert.deepEqual(checkReadme(text, join(dir, "README.md")).warnings, []);
});

test("indented code after a blank line is skipped, a list continuation is not", () => {
	const dir = repo({});
	const text = "# x\n\nExample:\n\n    [sample](missing-sample.md)\n\n- Item\n\n    [continued](missing-continued.md)\n";
	assert.deepEqual(checkReadme(text, join(dir, "README.md")).errors, ["line 9: missing-continued.md does not exist"]);
});

test("CRLF line endings are read like LF", () => {
	const dir = repo({});
	const { errors, facts } = checkReadme("# x\r\n\r\n```sh\r\n[inside](missing.md)\r\n```\r\n", join(dir, "README.md"));
	assert.deepEqual([errors, facts.firstCode], [[], 3]);
});

test("a name starting with two dots stays inside, and a tracked demo deleted from the work tree is an error", () => {
	const dir = mkdtempSync(join(tmpdir(), "readme-check-dots-"));
	const git = (...args) => execFileSync("git", ["-C", dir, ...args], { stdio: "ignore" });
	git("init", "-q");
	writeFileSync(join(dir, "..notes.md"), "");
	writeFileSync(join(dir, "plan.tape"), "Output plan.gif\n");
	writeFileSync(join(dir, "plan.gif"), "");
	git("add", "..notes.md", "plan.tape", "plan.gif");
	rmSync(join(dir, "plan.gif"));
	const { errors, warnings } = checkReadme("# x\n\n[Notes](..notes.md)\n![Plan](plan.gif)\n", join(dir, "README.md"));
	assert.deepEqual([errors, warnings], [["line 4: plan.gif does not exist"], []]);
});

test("a top-level fence ends a list, so indented code after it is code", () => {
	const dir = repo({});
	const text = "# x\n\n- Item\n\n```sh\nrun\n```\n\n    [sample](missing.md)\n";
	assert.deepEqual(checkReadme(text, join(dir, "README.md")).errors, []);
});

test("a fence indented inside a list item keeps the item open", () => {
	const dir = repo({});
	const text = "# x\n\n1. Install:\n\n   ```sh\n   make\n   ```\n\n    [guide](missing.md)\n";
	assert.deepEqual(checkReadme(text, join(dir, "README.md")).errors, ["line 9: missing.md does not exist"]);
});
