import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { checkEvals, checkFrontmatter, checkReadmeLicenses, checkRepo, checkSkillLinks, EVALS_OWED, relativeLinks } from "./check-repo.ts";
import { skillRequires } from "./skill-requires.ts";

function repoWith(files: Record<string, string>): string {
	const repo = mkdtempSync(join(tmpdir(), "check-repo-"));
	for (const [path, text] of Object.entries(files)) {
		mkdirSync(dirname(join(repo, path)), { recursive: true });
		writeFileSync(join(repo, path), text);
	}
	return repo;
}

const skill = (name: string, description: string) => `---\nname: ${name}\ndescription: ${description}\n---\n\n# Skill\n`;

test("rejects the unquoted description that once hid a skill's trigger text", () => {
	// The line commit de36d5f shipped; 26afff5 fixed it by quoting.
	const shipped = "Design, improve, and review product interfaces: accessibility, layout, UI copy.";
	const problems = checkFrontmatter(skill("awesome-interface", shipped), "awesome-interface");
	assert.equal(problems.length, 1);
	assert.equal(problems[0]?.line, 3);
	assert.match(problems[0]?.message ?? "", /double quotes/);
	assert.deepEqual(checkFrontmatter(skill("awesome-interface", JSON.stringify(shipped)), "awesome-interface"), []);
});

test("accepts plain values, block scalars, and nested keys", () => {
	const text = "---\nname: demo\ndescription: Review a change since a fixed point (commit, branch, tag).\nmetadata:\n  note: a: b\nlicense: MIT\n---\n";
	assert.deepEqual(checkFrontmatter(text, "demo"), []);
	assert.deepEqual(checkFrontmatter("---\nname: demo\ndescription: >-\n  Review: every change,\n  twice.\n---\n", "demo"), []);
	assert.deepEqual(checkFrontmatter("---\nname: demo\ndescription: |\n\n  After a blank line.\n---\n", "demo"), []);
	assert.match(checkFrontmatter("---\nname: demo\ndescription: |\n---\n", "demo")[0]?.message ?? "", /description/);
});

test("rejects quotes that do not close around the whole value", () => {
	for (const value of ['"Use the "preview" command."', '"unclosed', "'it's broken: here'", '"a": "b"']) {
		assert.equal(checkFrontmatter(skill("demo", value), "demo").length, 1, value);
	}
	assert.deepEqual(checkFrontmatter(skill("demo", '"Use the \\"preview\\" command: now."'), "demo"), []);
	assert.deepEqual(checkFrontmatter(skill("demo", "'it''s fine: here'"), "demo"), []);
});

test("checks every line of a repeated key and reads the last one", () => {
	// A Map keyed by name once dropped the first line's diagnostic.
	const repeated = "---\nname: demo\ndescription: Invalid: mapping\ndescription: Correct text.\n---\n";
	assert.deepEqual(checkFrontmatter(repeated, "demo").map((p) => p.line), [3]);
	assert.match(checkFrontmatter("---\nname: demo\ndescription: Set.\ndescription:\n---\n", "demo")[0]?.message ?? "", /description/);
});

test("requires a frontmatter block whose name is the directory and whose description is set", () => {
	assert.match(checkFrontmatter("# No frontmatter\n", "demo")[0]?.message ?? "", /must start/);
	assert.match(checkFrontmatter("---\nname: demo\n", "demo")[0]?.message ?? "", /not closed/);
	assert.match(checkFrontmatter(skill("other", "x"), "demo")[0]?.message ?? "", /name: demo/);
	assert.match(checkFrontmatter("---\nname: demo\n---\n", "demo")[0]?.message ?? "", /description/);
});

test("reads link targets outside code and skips URLs, anchors, and template placeholders", () => {
	const text = [
		"See [a](docs/a.md#part) and [site](https://example.com/x.md).",
		"`[inline](gone.md)` and `` [double](gone.md) `` and [anchor](#top) and [slot]({{GLOSSARY_ENTRY}}).",
		"```md",
		"[fenced](gone.md)",
		"```",
		"[after](after.md)",
		"````md",
		"```",
		"[nested](gone.md)",
		"```",
		"````",
		"[last](last.md)",
	].join("\n");
	assert.deepEqual(relativeLinks(text), [
		{ target: "docs/a.md", line: 1 },
		{ target: "after.md", line: 6 },
		{ target: "last.md", line: 12 },
	]);
});

test("reports a link whose target was removed and passes once the target exists", () => {
	// The shape of docs/guides/installation.md → ../../install.sh after the installer moved (commit 5fd802f).
	const files = {
		"skills/demo/SKILL.md": skill("demo", "Demo skill."), [EVALS_OWED]: "demo\n",
		"docs/guides/installation.md": "Run [install.sh](../../install.sh).\n",
		"skills/demo/templates/AGENTS.md": "[later](docs/agents/hitl.md)\n",
	};
	const broken = repoWith(files);
	const fixed = repoWith({ ...files, "install.sh": "" });
	try {
		assert.deepEqual(
			checkRepo(broken).map(({ path, line }) => `${path}:${line}`),
			["docs/guides/installation.md:1"],
		);
		assert.deepEqual(checkRepo(fixed), []);
	} finally {
		rmSync(broken, { recursive: true, force: true });
		rmSync(fixed, { recursive: true, force: true });
	}
});

test("reports a skill whose frontmatter is broken, by path", () => {
	const repo = repoWith({ "skills/demo/SKILL.md": skill("demo", "Use for: reviews."), [EVALS_OWED]: "demo\n" });
	try {
		assert.deepEqual(
			checkRepo(repo).map(({ path, line }) => `${path}:${line}`),
			["skills/demo/SKILL.md:3"],
		);
	} finally {
		rmSync(repo, { recursive: true, force: true });
	}
});

const cases = (name: string, patch: object = {}) =>
	JSON.stringify({ skill_name: name, evals: [{ id: 1, name: "routine", prompt: "Do the thing.", expected_output: "The thing is done.", files: [], expectations: ["The thing is done."], ...patch }] });

test("a skill without cases fails unless it is on the owed list, and the list only shrinks", () => {
	const repo = repoWith({
		"skills/fresh/SKILL.md": skill("fresh", "New."),
		"skills/older/SKILL.md": skill("older", "Old."),
		"skills/done/SKILL.md": skill("done", "Done."),
		"skills/done/evals/evals.json": cases("done"),
		[EVALS_OWED]: "# comment\nolder\ndone\ngone\n",
	});
	try {
		assert.deepEqual(
			checkEvals(repo).map(({ path, line, message }) => `${path}:${line}: ${message.split(".")[0]}`).sort(),
			[
				`${EVALS_OWED}:3: \`done\` now has cases`,
				`${EVALS_OWED}:4: \`gone\` is not a skill in skills/`,
				"skills/fresh/SKILL.md:1: The skill has no skills/fresh/evals/evals",
			],
		);
		writeFileSync(join(repo, EVALS_OWED), "older\n");
		mkdirSync(join(repo, "skills/fresh/evals"));
		writeFileSync(join(repo, "skills/fresh/evals/evals.json"), cases("fresh"));
		assert.deepEqual(checkEvals(repo), []);
	} finally {
		rmSync(repo, { recursive: true, force: true });
	}
});

test("rejects cases the runner could not execute", () => {
	const repo = repoWith({
		"skills/demo/SKILL.md": skill("demo", "Demo."),
		"skills/demo/evals/evals.json": cases("other", { name: "Has Spaces", files: ["fixtures/missing.md", "../SKILL.md"], expectations: [] }),
	});
	try {
		assert.deepEqual(
			checkRepo(repo).map(({ message }) => message),
			[
				'skill_name must equal the skill directory name "demo".',
				"evals[0]: name must be lowercase kebab (/^[a-z0-9]+(?:-[a-z0-9]+)*$/); it names the case directory.",
				"evals[0]: expectations must be a non-empty array of pass/fail statements.",
				'evals[0]: file "fixtures/missing.md" must be an existing plain file under evals/, reached through no symbolic link.',
				'evals[0]: file "../SKILL.md" must stay inside evals/.',
			],
		);
	} finally {
		rmSync(repo, { recursive: true, force: true });
	}
});

const requiring = (name: string, requires: string) => `---\nname: ${name}\ndescription: Demo skill.\nmetadata:\n  requires: "${requires}"\n---\n\n# Skill\n`;

test("a skill links only inside skills/, and lists every other skill it links to in metadata.requires", () => {
	// t3-terminal linked ../../docs/agents/hitl.md, which an install without this repository cannot open; t3-show
	// links diagram-design's references, which a downstream install that picks t3-show alone would drop.
	const files = {
		[EVALS_OWED]: "show\ndiagram\nterminal\n",
		"docs/agents/hitl.md": "",
		"skills/diagram/SKILL.md": skill("diagram", "Diagrams."),
		"skills/diagram/references/mobile.md": "",
		"skills/terminal/SKILL.md": skill("terminal", "Terminal.") + "Ask under [hitl](../../docs/agents/hitl.md).\n",
		"skills/show/SKILL.md": requiring("show", "diagram unused"),
		"skills/show/references/diagram.md": "See [mobile](../../diagram/references/mobile.md) and [self](../SKILL.md).\n",
		"skills/show/references/notes.md": "[mobile]: ../../../skills/diagram/references/mobile.md\n",
		"skills/terminal/references/encoded.md": "[diagram](%2e%2e/%2e%2e/%2e%2e/skills/diagram/SKILL.md)\n",
	};
	const repo = repoWith(files);
	const fixed = repoWith({
		...files,
		"skills/terminal/SKILL.md": skill("terminal", "Terminal.") + "Ask under `docs/agents/hitl.md`.\n",
		"skills/terminal/references/encoded.md": "",
		"skills/show/SKILL.md": requiring("show", "diagram"),
		"skills/show/references/notes.md": "[mobile]: ../../diagram/references/mobile.md\n",
	});
	const unlisted = repoWith({ ...files, "skills/terminal/SKILL.md": skill("terminal", "Terminal."), "skills/show/SKILL.md": skill("show", "Show.") });
	try {
		const problems = new Map(checkSkillLinks(repo).map(({ path, line, message }) => [`${path}:${line}`, message]));
		assert.deepEqual(
			[...problems.keys()].sort(),
			["skills/show/SKILL.md:5", "skills/show/references/notes.md:1", "skills/terminal/SKILL.md:7", "skills/terminal/references/encoded.md:1"],
		);
		assert.match(problems.get("skills/show/SKILL.md:5") ?? "", /lists `unused`, but no file of this skill links to it/);
		for (const key of ["skills/show/references/notes.md:1", "skills/terminal/SKILL.md:7", "skills/terminal/references/encoded.md:1"])
			assert.match(problems.get(key) ?? "", /leaves skills\//);
		assert.deepEqual(checkRepo(fixed), []);
		assert.deepEqual(
			checkSkillLinks(unlisted).map(({ path, line }) => `${path}:${line}`).sort(),
			["skills/show/references/diagram.md:1", "skills/show/references/notes.md:1", "skills/terminal/references/encoded.md:1"],
		);
	} finally {
		for (const dir of [repo, fixed, unlisted]) rmSync(dir, { recursive: true, force: true });
	}
});

test("reads metadata.requires as space-separated names, quoted or not", () => {
	assert.deepEqual(skillRequires(requiring("a", "b  c")), ["b", "c"]);
	assert.deepEqual(skillRequires("---\nname: a\nmetadata:\n  version: \"1\"\n  requires: b\n---\n"), ["b"]);
	assert.deepEqual(skillRequires("---\nname: a\nrequires: b\n---\n"), []);
	assert.deepEqual(skillRequires(skill("a", "A.")), []);
	assert.deepEqual(skillRequires("---\nname: a\nmetadata:\n  version: \"1\"\n\n  requires: b\n---\n"), ["b"]);
	assert.deepEqual(skillRequires("---\nname: a\nmetadata:\n  summary: |\n    requires: b\n---\n"), []);
	assert.deepEqual(skillRequires("---\nname: a\nmetadata:\n    # dependencies\n  requires: b\n---\n"), ["b"]);
});

test("requires README License sections to match adopted-skills.json licenses, paired non-MIT upstreams, both READMEs, and notice files", () => {
	const manifest = JSON.stringify({
		license: "MIT",
		skills: {
			demo: {
				license: "MIT AND BSD-3-Clause AND CC-BY-4.0",
				license_paths: ["skills/demo/LICENSE.unslop"],
				upstreams: [
					{ source: "https://github.com/org/bsd-lib", license: "BSD-3-Clause", license_path: "skills/demo/bundled/LICENSE.txt" },
					{ source: "https://github.com/org/cc-lib", license: "CC-BY-4.0", retained_license_path: "skills/demo/LICENSE.unslop" },
					{ source: "https://github.com/org/epl-lib", license: "EPL-2.0" },
				],
			},
		},
	});
	const swappedAndMissingKo = repoWith({
		"third-party/adopted-skills.json": manifest,
		"README.md": "# Demo\n\n## License\n\n- MIT\n- BSD-3-Clause: org/cc-lib\n- CC-BY-4.0: org/bsd-lib\n",
	});
	const complete = repoWith({
		"third-party/adopted-skills.json": manifest,
		"skills/demo/LICENSE.unslop": "CC BY 4.0\n",
		"skills/demo/bundled/LICENSE.txt": "BSD\n",
		"README.md": "# Demo\n\n## License\n\n- MIT\n- BSD-3-Clause: org/bsd-lib\n- CC-BY-4.0: org/cc-lib\n- EPL-2.0: org/epl-lib\n",
		"README.ko.md": "# Demo\n\n## 라이선스\n\n- MIT\n- BSD-3-Clause: org/bsd-lib\n- CC-BY-4.0: org/cc-lib\n- EPL-2.0: org/epl-lib\n",
	});
	try {
		const problems = checkReadmeLicenses(swappedAndMissingKo).map(({ path, message }) => `${path}: ${message}`);
		assert.ok(problems.some((p) => p.includes("missing notice file `skills/demo/LICENSE.unslop`")), problems.join("\n"));
		assert.ok(problems.some((p) => p.includes("missing notice file `skills/demo/bundled/LICENSE.txt`")), problems.join("\n"));
		assert.ok(problems.some((p) => p.startsWith("README.ko.md:") && p.includes("Missing README.ko.md")), problems.join("\n"));
		assert.ok(problems.some((p) => p.startsWith("README.md:") && p.includes("EPL-2.0")), problems.join("\n"));
		assert.ok(problems.some((p) => p.startsWith("README.md:") && p.includes("org/bsd-lib") && p.includes("BSD-3-Clause")), problems.join("\n"));
		assert.ok(problems.some((p) => p.startsWith("README.md:") && p.includes("org/cc-lib") && p.includes("CC-BY-4.0")), problems.join("\n"));
		assert.deepEqual(checkReadmeLicenses(complete), []);
	} finally {
		rmSync(swappedAndMissingKo, { recursive: true, force: true });
		rmSync(complete, { recursive: true, force: true });
	}
});
