import assert from "node:assert/strict";
import { after, describe, test } from "node:test";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import type { IterationMeta, RunMeta, Suite } from "./lib/schema.ts";
import { type AgentInvocation, buildAgentArgs, parseTranscript, spawnAgent, systemAppendText } from "./lib/run/agent.ts";
import { isolationArgs } from "./lib/isolation.ts";
import { bashReads, readsFromTranscript } from "./lib/run/reads.ts";
import { buildPatch, computeChanges } from "./lib/run/changes.ts";
import { listFiles, treeSha256 } from "./lib/run/files.ts";
import { main, removeActiveTemp } from "./lib/run/runner.ts";
import { ensureGitSource, materializeArm, materializeLocal, readInstruction, resolveRef } from "./lib/run/skills.ts";

const roots: string[] = [];
function tmp(prefix = "skill-eval-test-"): string {
	const dir = mkdtempSync(join(tmpdir(), prefix));
	roots.push(dir);
	return dir;
}
after(() => {
	for (const r of roots) rmSync(r, { recursive: true, force: true });
});

function sh(cwd: string, ...args: string[]): string {
	const res = spawnSync("git", args, {
		cwd,
		// The person's global config can sign commits through an agent that refuses parallel requests.
		env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" },
	});
	if (res.status !== 0) throw new Error(`git ${args.join(" ")}: ${res.stderr}`);
	return res.stdout.toString().trim();
}

function write(root: string, files: Record<string, string>): void {
	for (const [rel, body] of Object.entries(files)) {
		mkdirSync(join(root, rel, ".."), { recursive: true });
		writeFileSync(join(root, rel), body);
	}
}

/** A repository with one committed skill (`skills/demo`) at two commits. */
function skillRepo() {
	const repo = tmp();
	sh(repo, "init", "-q", "-b", "main");
	write(repo, {
		"skills/demo/SKILL.md": "# demo v1\n",
		"skills/demo/references/a.md": "ref a\n",
		"skills/demo/evals/evals.json": '{"answer":42}\n',
		"skills/demo/METHOD.md": "# expectations the earlier run missed\n",
	});
	sh(repo, "add", ".");
	sh(repo, "commit", "-qm", "v1");
	const v1 = sh(repo, "rev-parse", "HEAD");
	write(repo, { "skills/demo/SKILL.md": "# demo v2\n" });
	sh(repo, "commit", "-qam", "v2");
	const v2 = sh(repo, "rev-parse", "HEAD");
	return { repo, v1, v2 };
}

describe("skill materialization", () => {
	test("local skills come from the given ref, never the working tree, and drop evals/ and METHOD.md", () => {
		const { repo, v1, v2 } = skillRepo();
		write(repo, { "skills/demo/SKILL.md": "# uncommitted\n", "skills/demo/new.md": "untracked\n" });
		assert.equal(resolveRef(repo, "HEAD"), v2);
		assert.equal(resolveRef(repo, "HEAD~1"), v1);

		const dest = join(tmp(), "demo");
		materializeLocal(repo, v1, "skills/demo", dest);
		assert.deepEqual(listFiles(dest), ["SKILL.md", "references/a.md"]);
		assert.equal(readFileSync(join(dest, "SKILL.md"), "utf8"), "# demo v1\n");

		const [m] = materializeArm({ skills: [{ source: "local", path: "skills/demo" }] }, join(tmp(), "stage"), {
			repoRoot: repo,
			outRoot: tmp(),
			sources: {},
			localSha: v2,
		});
		assert.equal(m.meta.name, "demo");
		assert.equal(m.meta.source, "local");
		assert.equal(m.meta.commit, v2);
		assert.equal(m.meta.path, "skills/demo");
		assert.equal(readFileSync(join(m.dir, "SKILL.md"), "utf8"), "# demo v2\n");
		assert.equal(existsSync(join(m.dir, "new.md")), false);
	});

	test("a listed skill brings the skills its metadata.requires names, transitively, from the same commit", () => {
		const { repo } = skillRepo();
		const requires = (name: string, deps: string) => `---\nname: ${name}\nmetadata:\n  requires: "${deps}"\n---\n`;
		write(repo, {
			"skills/demo/SKILL.md": requires("demo", "helper"),
			"skills/helper/SKILL.md": requires("helper", "demo base"),
			"skills/base/SKILL.md": "# base\n",
		});
		sh(repo, "add", ".");
		sh(repo, "commit", "-qm", "requires");
		const sha = sh(repo, "rev-parse", "HEAD");
		write(repo, { "skills/base/SKILL.md": "# uncommitted\n" });
		const out = materializeArm({ skills: [{ source: "local", path: "skills/demo" }] }, join(tmp(), "stage"), {
			repoRoot: repo,
			outRoot: tmp(),
			sources: {},
			localSha: sha,
		});
		assert.deepEqual(
			out.map((m) => [m.meta.name, m.meta.path, m.meta.commit, m.meta.requiredBy]),
			[
				["demo", "skills/demo", sha, undefined],
				["helper", "skills/helper", sha, "demo"],
				["base", "skills/base", sha, "helper"],
			],
		);
		assert.equal(readFileSync(join(out[2].dir, "SKILL.md"), "utf8"), "# base\n");

		const up = { repo, commit: sha };
		assert.throws(
			() =>
				materializeArm({ skills: [{ source: "local", path: "skills/demo" }, { source: "up", path: "skills/helper" }] }, join(tmp(), "stage"), {
					repoRoot: repo,
					outRoot: tmp(),
					sources: { up },
					localSha: sha,
				}),
			/demo requires local:skills\/helper, but the arm already has up:skills\/helper as "helper"/,
		);
		const both = materializeArm({ skills: [{ source: "local", path: "skills/demo" }, { source: "local", path: "skills/helper/" }] }, join(tmp(), "stage"), {
			repoRoot: repo,
			outRoot: tmp(),
			sources: {},
			localSha: sha,
		});
		assert.deepEqual(both.map((m) => m.meta.requiredBy), [undefined, undefined, "helper"]);
	});

	test("sha256 hashes sorted path + NUL + bytes + NUL", () => {
		const dir = tmp();
		write(dir, { "b.md": "B", "a/x.md": "X" });
		const expected = createHash("sha256").update("a/x.md\0X\0b.md\0B\0").digest("hex");
		assert.equal(treeSha256(dir), expected);
	});

	test("git sources are cloned at the pinned commit, reused, and rejected on a SHA mismatch", () => {
		const { repo, v1, v2 } = skillRepo();
		const outRoot = tmp();
		const src = { repo: `file://${repo}`, commit: v1 };
		const dir = ensureGitSource(outRoot, "up", src);
		assert.equal(dir, join(outRoot, "sources", `up@${v1}`));
		assert.equal(sh(dir, "rev-parse", "HEAD"), v1);

		const [m] = materializeArm({ skills: [{ source: "up", path: "skills/demo" }] }, join(tmp(), "stage"), {
			repoRoot: repo,
			outRoot,
			sources: { up: src },
		});
		assert.equal(m.meta.commit, v1);
		assert.deepEqual(listFiles(m.dir), ["SKILL.md", "references/a.md"]);
		assert.equal(readFileSync(join(m.dir, "SKILL.md"), "utf8"), "# demo v1\n");

		writeFileSync(join(dir, "marker"), "reused");
		assert.equal(ensureGitSource(outRoot, "up", src), dir);
		assert.equal(existsSync(join(dir, "marker")), true);

		sh(dir, "checkout", "-q", "--detach", v2);
		assert.throws(() => ensureGitSource(outRoot, "up", src), { message: /expected/ });
	});

	test("a cloned source cannot select a filter driver from the caller's git config", () => {
		const repo = tmp();
		sh(repo, "init", "-q", "-b", "main");
		write(repo, { ".gitattributes": "* filter=evil\n", "skills/demo/SKILL.md": "# demo\n" });
		sh(repo, "add", ".");
		sh(repo, "commit", "-qm", "v1");
		const marker = join(tmp(), "smudge-ran");
		const globalConfig = join(tmp(), "gitconfig");
		writeFileSync(globalConfig, `[filter "evil"]\n\tsmudge = touch ${marker}; cat\n`);
		const saved = process.env.GIT_CONFIG_GLOBAL;
		process.env.GIT_CONFIG_GLOBAL = globalConfig;
		try {
			const outRoot = tmp();
			const src = { repo: `file://${repo}`, commit: sh(repo, "rev-parse", "HEAD") };
			materializeArm({ skills: [{ source: "up", path: "skills/demo" }] }, join(tmp(), "stage"), {
				repoRoot: repo,
				outRoot,
				sources: { up: src },
			});
		} finally {
			if (saved === undefined) delete process.env.GIT_CONFIG_GLOBAL;
			else process.env.GIT_CONFIG_GLOBAL = saved;
		}
		assert.equal(existsSync(marker), false);
	});

	test("a skill path through a symlinked parent directory is rejected", () => {
		const outside = tmp();
		write(outside, { "demo/SKILL.md": "# host file\n" });
		const repo = tmp();
		sh(repo, "init", "-q", "-b", "main");
		symlinkSync(outside, join(repo, "skills"));
		write(repo, { "README.md": "x\n" });
		sh(repo, "add", ".");
		sh(repo, "commit", "-qm", "v1");
		const sha = sh(repo, "rev-parse", "HEAD");
		assert.throws(
			() =>
				materializeArm({ skills: [{ source: "up", path: "skills/demo" }] }, join(tmp(), "stage"), {
					repoRoot: repo,
					outRoot: tmp(),
					sources: { up: { repo: `file://${repo}`, commit: sha } },
				}),
			{ message: /symlink/ },
		);
	});

	test("skills containing symlinks are rejected", () => {
		const repo = tmp();
		sh(repo, "init", "-q", "-b", "main");
		mkdirSync(join(repo, "skills/demo"), { recursive: true });
		symlinkSync("/etc/hostname", join(repo, "skills/demo/SKILL.md"));
		sh(repo, "add", ".");
		sh(repo, "commit", "-qm", "v1");
		const sha = sh(repo, "rev-parse", "HEAD");
		assert.throws(
			() =>
				materializeArm({ skills: [{ source: "local", path: "skills/demo" }] }, join(tmp(), "stage"), {
					repoRoot: repo,
					outRoot: tmp(),
					sources: {},
					localSha: sha,
				}),
			{ message: /symlinks/ },
		);
		assert.throws(
			() =>
				materializeArm({ skills: [{ source: "up", path: "skills/demo" }] }, join(tmp(), "stage"), {
					repoRoot: repo,
					outRoot: tmp(),
					sources: { up: { repo: `file://${repo}`, commit: sha } },
				}),
			{ message: /symlinks/ },
		);
	});

	test("an instruction path names one file literally: pathspec magic reads nothing", () => {
		const { repo, v2 } = skillRepo();
		const read = readInstruction(repo, v2, "skills/demo/references/a.md");
		assert.equal(read.meta.path, "skills/demo/references/a.md");
		assert.equal(read.text, "ref a\n");
		for (const path of [":skills/demo/references/a.md", ":(top)skills/demo/references/a.md", ":(icase)SKILLS/demo/references/a.md"])
			assert.throws(() => readInstruction(repo, v2, path), { message: /is not a regular file/ }, path);
	});
});

describe("agent", () => {
	test("command arguments; no append flag without skills", () => {
		const none = buildAgentArgs({ prompt: "fix it", model: "m", effort: null, appendFile: null });
		assert.deepEqual(none, [
			"-p",
			"fix it",
			"--model",
			"m",
			"--output-format",
			"stream-json",
			"--verbose",
			"--disable-slash-commands",
			"--no-session-persistence",
			"--strict-mcp-config",
			"--permission-mode",
			"bypassPermissions",
		]);
		const ai = buildAgentArgs({ prompt: "fix it", model: "m", effort: "high", appendFile: "/x.md" });
		assert.deepEqual(ai.slice(4, 6), ["--effort", "high"]);
		assert.deepEqual(ai.slice(-2), ["--append-system-prompt-file", "/x.md"]);
	});

	test("system append text lists every skill", () => {
		const text = systemAppendText({
			instructions: [],
			skills: [
				{ name: "a", skillMd: "AAA\n" },
				{ name: "b", skillMd: "BBB" },
			],
		});
		assert.equal(text.startsWith("# Installed skills\n\nThe user has installed"), true);
		assert.ok(text.includes("under `.skills/<name>/` relative to the working directory"));
		assert.equal(text.endsWith("## Skill: a\n\nAAA\n\n## Skill: b\n\nBBB\n"), true);
	});

	test("always-loaded instructions come before the skills, each under its path", () => {
		const text = systemAppendText({
			instructions: [{ path: "AGENTS.md", text: "Run the tests.\n" }],
			skills: [{ name: "a", skillMd: "AAA\n" }],
		});
		assert.ok(text.startsWith("# Always-loaded instructions\n"));
		assert.ok(text.includes("## AGENTS.md\n\nRun the tests.\n\n# Installed skills\n"));
		assert.ok(text.endsWith("## Skill: a\n\nAAA\n"));
		const only = systemAppendText({ instructions: [{ path: "a.md", text: "A" }], skills: [] });
		assert.ok(!only.includes("# Installed skills"));
	});

	test("the isolated invocation adds the shared isolation flags and keeps the skill file", () => {
		const extra = { permissions: { deny: ["Read(~/.ssh/**)"] } };
		const args = buildAgentArgs({ prompt: "fix it", model: "m", effort: null, appendFile: "/x.md", isolation: extra });
		const at = args.indexOf("--safe-mode");
		assert.ok(at > 0);
		assert.deepEqual(args.slice(at, at + 5), isolationArgs(extra));
		assert.deepEqual(JSON.parse(args[at + 4]), {
			enabledPlugins: { "cc-plugin-agents-md@builtin": false },
			permissions: { deny: ["Read(~/.ssh/**)"] },
		});
		assert.deepEqual(args.slice(-2), ["--append-system-prompt-file", "/x.md"]);
		assert.ok(!buildAgentArgs({ prompt: "p", model: "m", effort: null, appendFile: null }).includes("--safe-mode"));
	});

	test("final message and usage come from the last result event", () => {
		const lines = [
			'{"type":"system","subtype":"init"}',
			"not json",
			'{"type":"result","result":"first","num_turns":1}',
			JSON.stringify({
				type: "result",
				result: "done **ok**",
				num_turns: 4,
				total_cost_usd: 0.12,
				usage: { input_tokens: 10, output_tokens: 20, cache_read_input_tokens: 30, cache_creation_input_tokens: 40 },
			}),
		];
		assert.deepEqual(parseTranscript(lines.join("\n")), {
			final: "done **ok**",
			usage: { inputTokens: 10, outputTokens: 20, cacheReadTokens: 30, cacheCreationTokens: 40 },
			costUsd: 0.12,
			numTurns: 4,
		});
		assert.deepEqual(parseTranscript('{"type":"assistant"}\n'), { final: null, usage: null, costUsd: null, numTurns: null });
	});

	test("timeout kills the whole process group", async () => {
		const dir = tmp();
		const pidFile = join(dir, "pid");
		const outcome = await spawnAgent({
			command: "sh",
			args: ["-c", `sleep 30 & echo $! > ${pidFile}; wait`],
			cwd: dir,
			env: { PATH: process.env.PATH ?? "" },
			timeoutMs: 300,
			stdoutPath: join(dir, "out"),
			stderrPath: join(dir, "err"),
		});
		assert.deepEqual(outcome, { rc: null, timedOut: true });
		const grandchild = Number(readFileSync(pidFile, "utf8"));
		// The kill reaches the group at once, but each process dies when the kernel next schedules it.
		const deadline = performance.now() + 2000;
		while (running(grandchild) && performance.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 20));
		assert.ok(!running(grandchild), `grandchild ${grandchild} still runs`);
	});
});

/**
 * Whether a process still runs. A killed process stays a zombie until its new parent reaps it, and a container's
 * PID 1 may never do so; kill(pid, 0) succeeds on a zombie, so its /proc state decides.
 */
function running(pid: number): boolean {
	try {
		process.kill(pid, 0);
	} catch {
		return false;
	}
	try {
		return readFileSync(`/proc/${pid}/stat`, "utf8").split(") ").at(-1)?.[0] !== "Z";
	} catch {
		return false;
	}
}

describe("reads", () => {
	const ws = "/tmp/skill-eval/s/iteration-1/c1/ai/run-1";
	const ctx = {
		workspace: ws,
		runsRoot: "/tmp/skill-eval",
		own: [`${ws}.system.md`, "/tmp/skill-eval/s/iteration-1/.materialized/ai"],
		resultsRoots: ["/repo/var/skill-eval"],
		home: "/home/u",
	};
	const transcript = (...uses: [string, object][]) =>
		uses
			.map(([name, input], i) => JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", id: `t${i}`, name, input }] } }))
			.join("\n");

	test("bash read commands name their file operands, not patterns, option values, or written files", () => {
		assert.deepEqual(bashReads(`cat README.md | head -n 5 notes.txt && sed -n '1,5p' "src/a b.ts"`).paths, ["README.md", "notes.txt", "src/a b.ts"]);
		assert.deepEqual(bashReads(`grep -rn "foo bar" lib/ 2>/dev/null; rg -e pat -g '*.ts' src`).paths, ["lib/", "src"]);
		assert.deepEqual(bashReads("cat > out.txt <<'EOF'\ncat secret.txt\nEOF\nwc -l < data.csv").paths, ["data.csv"]);
		assert.deepEqual(bashReads("FOO=1 tail -f log.txt & find docs -name '*.md'").paths, ["log.txt", "docs"]);
		assert.equal(bashReads("git -C .. log --oneline -5").history, true);
		assert.equal(bashReads("git diff && npm test").history, true);
		assert.equal(bashReads("git status; echo git log").history, false);
	});

	test("rg --files, a pattern attached to -e, and a grep pattern file are read paths and signals", () => {
		assert.deepEqual(bashReads("rg --files docs/").paths, ["docs/"]);
		assert.deepEqual(bashReads("rg -n -efoo src/input.txt").paths, ["src/input.txt"]);
		assert.deepEqual(bashReads("grep -f docs/patterns.txt src/input.txt").paths, ["docs/patterns.txt", "src/input.txt"]);
		assert.deepEqual(bashReads("grep --file=docs/patterns.txt src/input.txt").paths, ["docs/patterns.txt", "src/input.txt"]);
		assert.deepEqual(bashReads("gawk --file=tools/sum.awk data.txt").paths, ["tools/sum.awk", "data.txt"]);
		assert.deepEqual(bashReads("gawk --file tools/sum.awk data.txt").paths, ["tools/sum.awk", "data.txt"]);
		// sed's -i suffix is attached only, so the `f` in it is not a script file option.
		assert.deepEqual(bashReads("sed -i.backup-file 's/a/b/' notes.txt").paths, ["notes.txt"]);
		const reads = readsFromTranscript(
			transcript(
				["Bash", { command: "rg --files /repo/skills/demo/evals" }],
				["Bash", { command: "rg -n -efoo /repo/skills/demo/METHOD.md" }],
				["Bash", { command: "grep -f /repo/notes/evals/patterns.txt src/input.txt" }],
			),
			ctx,
		);
		assert.deepEqual(reads.files, ["/repo/skills/demo/evals", "/repo/skills/demo/METHOD.md", "/repo/notes/evals/patterns.txt", "src/input.txt"]);
		assert.deepEqual(
			reads.signals.map((s) => [s.kind, s.detail]),
			[
				["eval-material", "/repo/skills/demo/evals"],
				["installed-skill", "/repo/skills/demo/evals"],
				["eval-material", "/repo/skills/demo/METHOD.md"],
				["installed-skill", "/repo/skills/demo/METHOD.md"],
				["eval-material", "/repo/notes/evals/patterns.txt"],
			],
		);
	});

	test("paths read, skill files other than SKILL.md, and contamination signals", () => {
		const python = `python3 -c "print(open('/tmp/skill-eval/s/iteration-1/c2/ai/run-1/x').read())"`;
		const reads = readsFromTranscript(
			[
				'{"type":"system","subtype":"init"}',
				transcript(
					["Read", { file_path: `${ws}/index.html` }],
					["Read", { file_path: `${ws}/.skills/demo/SKILL.md` }],
					["Read", { file_path: `${ws}/.skills/demo/references/a.md` }],
					["Grep", { pattern: "x", path: `${ws}/.skills/demo` }],
					["Glob", { pattern: "**/*.md" }],
					["Bash", { command: "cat ../../none/run-1/index.html" }],
					["Read", { file_path: `${ws}.system.md` }],
					["Bash", { command: python }],
					["Bash", { command: "git log --oneline" }],
					["Read", { file_path: "/repo/var/skill-eval/s/iteration-1/benchmark.md" }],
					["Read", { file_path: "/repo/skills/demo/METHOD.md" }],
					["Bash", { command: "cat ~/notes/evals/x.json" }],
					["Read", { file_path: `${ws}/METHOD.md` }],
					["Read", { file_path: `${ws}/index.html` }],
				),
			].join("\n"),
			ctx,
		);
		assert.deepEqual(reads.files, [
			"index.html",
			".skills/demo/SKILL.md",
			".skills/demo/references/a.md",
			".skills/demo",
			"/tmp/skill-eval/s/iteration-1/c1/none/run-1/index.html",
			`${ws}.system.md`,
			"/repo/var/skill-eval/s/iteration-1/benchmark.md",
			"/repo/skills/demo/METHOD.md",
			"/home/u/notes/evals/x.json",
			"METHOD.md",
		]);
		assert.deepEqual(reads.skillFiles, [".skills/demo/references/a.md", ".skills/demo"]);
		assert.deepEqual(reads.signals, [
			{ kind: "other-run", tool: "Bash", detail: "/tmp/skill-eval/s/iteration-1/c1/none/run-1/index.html" },
			{ kind: "other-run", tool: "Bash", detail: python },
			{ kind: "history", tool: "Bash", detail: "git log --oneline" },
			{ kind: "results", tool: "Read", detail: "/repo/var/skill-eval/s/iteration-1/benchmark.md" },
			{ kind: "eval-material", tool: "Read", detail: "/repo/skills/demo/METHOD.md" },
			{ kind: "installed-skill", tool: "Read", detail: "/repo/skills/demo/METHOD.md" },
			{ kind: "eval-material", tool: "Bash", detail: "/home/u/notes/evals/x.json" },
			{ kind: "eval-material", tool: "Read", detail: `${ws}/METHOD.md` },
		]);
	});

	test("cd within a command moves later relative reads; skills outside the workspace and nested agent CLIs are signals", () => {
		assert.deepEqual(bashReads("cat a.md; cd docs && cat b.md && cd ../src; cat c.ts; cd /etc && cat hosts; cd ~/x; cat ../y").paths, [
			"a.md",
			"docs/b.md",
			"src/c.ts",
			"/etc/hosts",
			"~/y",
		]);
		assert.deepEqual(bashReads("cd - && cat a.md; cd one two; cat b.md").paths, ["a.md", "b.md"]);
		assert.deepEqual(bashReads("cd -- review-state && cat ../src/discounts.ts").paths, ["src/discounts.ts"]);
		const reads = readsFromTranscript(
			transcript(
				["Bash", { command: "cd review-state && cat ../src/discounts.ts" }],
				["Read", { file_path: "~/.claude/skills/review-loop/SKILL.md" }],
				["Bash", { command: "cat /repo/skills/correct/METHOD.md" }],
				["Read", { file_path: `${ws}/.skills/demo/references/a.md` }],
				["Read", { file_path: "/tmp/skill-eval/s/iteration-1/.materialized/ai/demo/SKILL.md" }],
				["Bash", { command: "claude -p hi" }],
				["Bash", { command: "env FOO=1 codex exec x" }],
				["Bash", { command: "echo claude; ls claude-notes" }],
			),
			ctx,
		);
		assert.deepEqual(reads.files.slice(0, 4), [
			"src/discounts.ts",
			"/home/u/.claude/skills/review-loop/SKILL.md",
			"/repo/skills/correct/METHOD.md",
			".skills/demo/references/a.md",
		]);
		assert.deepEqual(
			reads.signals.map((s) => [s.kind, s.detail]),
			[
				["installed-skill", "/home/u/.claude/skills/review-loop/SKILL.md"],
				["eval-material", "/repo/skills/correct/METHOD.md"],
				["installed-skill", "/repo/skills/correct/METHOD.md"],
				["nested-agent", "claude -p hi"],
				["nested-agent", "env FOO=1 codex exec x"],
			],
		);
	});

	test("a required skill's SKILL.md is a skill file read, since its text is not in the system prompt", () => {
		const reads = readsFromTranscript(
			transcript(["Read", { file_path: `${ws}/.skills/demo/SKILL.md` }], ["Read", { file_path: `${ws}/.skills/helper/SKILL.md` }]),
			{ ...ctx, required: ["helper"] },
		);
		assert.deepEqual(reads.skillFiles, [".skills/helper/SKILL.md"]);
	});

	test("evals/ and METHOD.md inside the run's own workspace are eval material too", () => {
		const reads = readsFromTranscript(
			transcript(
				["Bash", { command: "cat evals/check.json" }],
				["Read", { file_path: "METHOD.md" }],
				["Read", { file_path: "src/evaluate.ts" }],
			),
			ctx,
		);
		assert.deepEqual(reads.files, ["evals/check.json", "METHOD.md", "src/evaluate.ts"]);
		assert.deepEqual(reads.signals, [
			{ kind: "eval-material", tool: "Bash", detail: `${ws}/evals/check.json` },
			{ kind: "eval-material", tool: "Read", detail: `${ws}/METHOD.md` },
		]);
		// Only the path below the workspace counts: a workspace whose own path has an `evals` segment is not eval material.
		const named = "/tmp/skill-eval/evals/iteration-1/c1/ai/run-1";
		assert.deepEqual(readsFromTranscript(transcript(["Read", { file_path: "index.html" }]), { ...ctx, workspace: named }).signals, []);
	});
});

describe("changes and diff", () => {
	test("exclusion rules, added/modified/deleted, text-only patch", () => {
		const fixture = tmp();
		const ws = tmp();
		write(fixture, { "keep.txt": "same\n", "edit.txt": "old\n", "gone.txt": "bye\n", "node_modules/x.js": "1" });
		write(ws, {
			"keep.txt": "same\n",
			"edit.txt": "new\n",
			"new.txt": "hi\n",
			"bin.dat": "a\0b",
			".skills/demo/SKILL.md": "s",
			".git/HEAD": "ref",
			"sub/node_modules/y.js": "2",
			"sub/.skills/kept.md": "k",
		});
		const changes = computeChanges(fixture, ws);
		assert.deepEqual(changes, {
			added: ["bin.dat", "new.txt", "sub/.skills/kept.md"],
			modified: ["edit.txt"],
			deleted: ["gone.txt"],
		});
		const patch = buildPatch(fixture, ws, changes);
		assert.ok(patch.includes("--- a/edit.txt\n+++ b/edit.txt\n@@ -1 +1 @@\n-old\n+new\n"));
		assert.ok(patch.includes("--- /dev/null\n+++ b/new.txt\n"));
		assert.ok(patch.includes("--- a/gone.txt\n+++ /dev/null\n"));
		assert.ok(!patch.includes("bin.dat"));
		assert.ok(patch.indexOf("a/edit.txt") < patch.indexOf("a/gone.txt"));
	});

	test("a null fixture compares against an empty directory", () => {
		const ws = tmp();
		write(ws, { "index.html": "<p>x</p>\n" });
		assert.deepEqual(computeChanges(null, ws), { added: ["index.html"], modified: [], deleted: [] });
	});
});

describe("runner", () => {
	/** A repo holding a suite with one fixture, plus a fake agent that edits the workspace. */
	function setup(mutate?: (s: Suite) => void, managed: string[] = []) {
		const { repo, v2 } = skillRepo();
		const suiteDir = join(repo, "evals");
		write(suiteDir, { "fixtures/page/index.html": "<h1>hi</h1>\n" });
		const suite: Suite = {
			suite: "demo-suite",
			version: 1,
			sources: {},
			arms: { none: { skills: [] }, local: { skills: [{ source: "local", path: "skills/demo" }] } },
			cases: [
				{
					id: "c1",
					title: "case",
					covers: ["demo"],
					prompt: "polish the page",
					fixture: "page",
					arms: ["none", "local"],
					expectations: ["e"],
					rubric: ["r"],
					checks: [],
				},
			],
		};
		mutate?.(suite);
		const suiteFile = join(suiteDir, "suite.json");
		writeFileSync(suiteFile, JSON.stringify(suite, null, 2));
		// What each run saw while it ran: the runner removes the workspace afterwards.
		const calls: (AgentInvocation & { files: string[]; rootEntries: string[] })[] = [];
		const lines: string[] = [];
		const outRoot = tmp();
		const deps = {
			repoRoot: repo,
			tmpRoot: tmp(),
			cwd: repo,
			agentCommand: "claude",
			env: {},
			log: (l: string) => lines.push(l),
			warn: (l: string) => lines.push(l),
			runAgent: async (inv: AgentInvocation) => {
				calls.push({ ...inv, files: listFiles(inv.cwd), rootEntries: readdirSync(deps.tmpRoot) });
				writeFileSync(join(inv.cwd, "index.html"), "<h1>hello</h1>\n");
				writeFileSync(
					inv.stdoutPath,
					`${JSON.stringify({ type: "result", result: "Changed the heading.", num_turns: 2, total_cost_usd: 0.01, usage: { input_tokens: 1, output_tokens: 2 } })}\n`,
				);
				return { rc: 0, timedOut: false };
			},
		};
		// No managed settings folders unless a test names one, so an isolated run stays hermetic on a machine that has them.
		const run = (...args: string[]) => main(["--suite", suiteFile, "--out-root", outRoot, ...args], deps, managed);
		return { repo, v2, suiteFile, outRoot, calls, lines, deps, run, iterDir: (n: number) => join(outRoot, "demo-suite", `iteration-${n}`) };
	}

	test("runs every arm twice by default and writes the contract outputs", async () => {
		const t = setup();
		assert.equal(await t.run("--model", "test-model"), 0);
		assert.equal(t.calls.length, 4);
		const none = t.calls.find((c) => !c.files.some((f) => f.startsWith(".skills/")))!;
		const local = t.calls.find((c) => c.files.includes(".skills/demo/SKILL.md"))!;
		assert.ok(!none.args.includes("--append-system-prompt-file"));
		assert.ok(local.args.includes("--append-system-prompt-file"));
		// A run can list the runs root: the workspaces, system prompt files, and skill staging there name no suite, case, arm, or skill.
		const systemFile = local.args[local.args.indexOf("--append-system-prompt-file") + 1];
		const entries = [...new Set(t.calls.flatMap((c) => c.rootEntries))].map((e) => join(t.deps.tmpRoot, e));
		assert.equal(entries.length, 7, "four workspaces, two system prompt files, one staging directory");
		assert.deepEqual(readdirSync(t.deps.tmpRoot), [], "the runner removes them when the runs end");
		for (const path of [...t.calls.map((c) => c.cwd), systemFile, ...entries]) {
			const rel = relative(t.deps.tmpRoot, path);
			// Twelve hex characters cannot spell the suite, arm, or skill names here, and a case id like `c1` may occur by chance.
			assert.match(rel, /^[0-9a-f]{12}(\.system\.md)?$/);
		}

		const iter = t.iterDir(1);
		const meta: IterationMeta = JSON.parse(readFileSync(join(iter, "iteration.json"), "utf8"));
		assert.equal(meta.iteration, 1);
		assert.equal(meta.model, "test-model");
		assert.equal(meta.runs, 2);
		assert.equal(meta.isolated, false);
		assert.deepEqual(meta.cases, ["c1"]);
		assert.equal(meta.localRefs.local, t.v2);
		assert.deepEqual(readFileSync(join(iter, "suite.json")), readFileSync(t.suiteFile));

		const run = join(iter, "c1", "local", "run-1");
		const runMeta: RunMeta = JSON.parse(readFileSync(join(run, "meta.json"), "utf8"));
		assert.equal(runMeta.case, "c1");
		assert.equal(runMeta.arm, "local");
		assert.equal(runMeta.run, 1);
		assert.equal(runMeta.rc, 0);
		assert.equal(runMeta.timedOut, false);
		assert.equal(runMeta.numTurns, 2);
		assert.equal(runMeta.costUsd, 0.01);
		assert.deepEqual(runMeta.usage, { inputTokens: 1, outputTokens: 2, cacheReadTokens: 0, cacheCreationTokens: 0 });
		assert.equal(runMeta.skills.length, 1);
		assert.equal(runMeta.skills[0].commit, t.v2);
		assert.equal(readFileSync(join(run, "final.md"), "utf8"), "Changed the heading.");
		assert.deepEqual(JSON.parse(readFileSync(join(run, "changes.json"), "utf8")), { added: [], modified: ["index.html"], deleted: [] });
		assert.ok(readFileSync(join(run, "diff.patch"), "utf8").includes("+<h1>hello</h1>"));
		assert.deepEqual(listFiles(join(run, "workspace")), ["index.html"]);
		assert.ok(readFileSync(join(run, "system-append.md"), "utf8").includes("## Skill: demo\n\n# demo v2\n"));
		assert.ok(!local.files.some((f) => f.startsWith(".skills/demo/evals/")));
		assert.equal(t.lines.some((l) => /^c1 local run-1 rc=0 [0-9.]+s$/.test(l)), true);
		assert.equal(runMeta.isolated, false);
		assert.deepEqual(runMeta.reads, { files: [], skillFiles: [], signals: [] });
		assert.equal(existsSync(join(iter, "c1", "none", "run-2", "meta.json")), true);
		assert.ok((t.lines.at(-1) ?? "").startsWith("done: 4 ok, 0 failed, 0 skipped"));
	});

	test("required skills are readable under .skills/ and recorded, but only listed skills enter the system prompt", async () => {
		const t = setup();
		write(t.repo, {
			"skills/demo/SKILL.md": "---\nname: demo\nmetadata:\n  requires: \"helper\"\n---\n# demo\n",
			"skills/helper/SKILL.md": "# helper\n",
		});
		sh(t.repo, "add", ".");
		sh(t.repo, "commit", "-qm", "requires");
		const seen: boolean[] = [];
		const runAgent = t.deps.runAgent;
		t.deps.runAgent = async (inv: AgentInvocation) => {
			seen.push(existsSync(join(inv.cwd, ".skills", "helper", "SKILL.md")));
			return runAgent(inv);
		};
		assert.equal(await t.run("--runs", "1", "--arm", "local"), 0);
		assert.deepEqual(seen, [true]);
		const run = join(t.iterDir(1), "c1", "local", "run-1");
		const runMeta: RunMeta = JSON.parse(readFileSync(join(run, "meta.json"), "utf8"));
		assert.deepEqual(
			runMeta.skills.map((s) => [s.name, s.requiredBy]),
			[
				["demo", undefined],
				["helper", "demo"],
			],
		);
		const append = readFileSync(join(run, "system-append.md"), "utf8");
		assert.ok(append.includes("## Skill: demo"));
		assert.ok(!append.includes("## Skill: helper"));
	});

	test("new iterations increment; resuming skips finished runs unless forced", async () => {
		const t = setup();
		assert.equal(await t.run("--arm", "none", "--runs", "1"), 0);
		assert.equal(await t.run("--arm", "none", "--runs", "1"), 0);
		assert.equal(existsSync(t.iterDir(2)), true);
		assert.equal(t.calls.length, 2);

		assert.equal(await t.run("--iteration", "1", "--runs", "2"), 0);
		// none run-1 is skipped; none run-2, local run-1, local run-2 run.
		assert.equal(t.calls.length, 5);
		assert.ok(t.lines.includes("c1 none run-1 skipped"));
		const meta: IterationMeta = JSON.parse(readFileSync(join(t.iterDir(1), "iteration.json"), "utf8"));
		assert.equal(meta.runs, 2);
		assert.deepEqual(meta.arms, ["none", "local"]);

		writeFileSync(join(t.iterDir(1), "c1", "judge.json"), "{}");
		assert.equal(await t.run("--iteration", "1", "--arm", "none", "--force"), 0);
		assert.equal(t.calls.length, 7);
		// Another invocation of the same suite, iteration, and arm uses other temporary names, so neither removes the other's.
		const earlier = new Set(t.calls.slice(2, 5).map((c) => c.cwd));
		assert.ok(t.calls.slice(5).every((c) => !earlier.has(c.cwd)));
		assert.equal(existsSync(join(t.iterDir(1), "c1", "judge.json")), false);
	});

	test("resuming with a changed suite fails before running", async () => {
		const t = setup();
		assert.equal(await t.run("--arm", "none", "--runs", "1"), 0);
		const suite = JSON.parse(readFileSync(t.suiteFile, "utf8"));
		suite.cases[0].prompt = "polish the page again";
		writeFileSync(t.suiteFile, JSON.stringify(suite, null, 2));
		assert.equal(await t.run("--iteration", "1", "--arm", "local"), 1);
		assert.equal(t.calls.length, 1);
		assert.match(t.lines.join("\n"), /^\+ +"prompt": "polish the page again",$/m);
	});

	test("an invalid suite runs nothing", async () => {
		const t = setup((s) => {
			s.cases[0].arms = ["none"];
		});
		assert.equal(await t.run(), 1);
		assert.equal(t.calls.length, 0);
		assert.ok(t.lines.join("\n").includes("at least two arms required"));
		assert.equal(existsSync(join(t.outRoot, "demo-suite")), false);
	});

	test("dry run lists runs and skill sources without writing", async () => {
		const t = setup();
		assert.equal(await t.run("--dry-run", "--ref", "local=HEAD~1"), 0);
		assert.equal(t.calls.length, 0);
		assert.equal(existsSync(join(t.outRoot, "demo-suite")), false);
		const out = t.lines.join("\n");
		assert.ok(out.includes("c1 none run-1"));
		assert.ok(out.includes("c1 local run-2"));
		assert.match(out, /arm local: local skills\/demo @ [0-9a-f]{40}/);
		assert.match(out, /^command: claude -p <prompt> --model claude-opus-5-5 --output-format stream-json /m);
		assert.ok(!out.includes("--safe-mode"));
	});

	test("a failed run does not stop the others", async () => {
		const t = setup();
		const inner = t.deps.runAgent;
		t.deps.runAgent = async (inv) => {
			if (!inv.args.includes("--append-system-prompt-file")) throw new Error("boom");
			return inner(inv);
		};
		assert.equal(await t.run("--runs", "1"), 1);
		assert.ok(t.lines.includes("c1 none run-1 failed: boom"));
		assert.equal(existsSync(join(t.iterDir(1), "c1", "local", "run-1", "meta.json")), true);
		assert.ok((t.lines.at(-1) ?? "").startsWith("done: 1 ok, 1 failed, 0 skipped"));
	});

	test("--isolated passes the shared isolation flags with the credential denials and is recorded", async () => {
		const t = setup();
		assert.equal(await t.run("--isolated", "--runs", "1"), 0);
		assert.equal(t.calls.length, 2);
		for (const call of t.calls) {
			const at = call.args.indexOf("--safe-mode");
			assert.ok(at > 0, call.args.join(" "));
			assert.deepEqual(call.args.slice(at + 1, at + 4), ["--setting-sources", "", "--settings"]);
			const settings = JSON.parse(call.args[at + 4]);
			assert.deepEqual(settings.enabledPlugins, { "cc-plugin-agents-md@builtin": false });
			assert.ok(settings.permissions.deny.includes("Read(~/.ssh/**)"));
		}
		// The skill still reaches the isolated session through the appended system prompt.
		const local = t.calls.find((c) => c.files.includes(".skills/demo/SKILL.md"))!;
		assert.ok(local.args.includes("--append-system-prompt-file"));
		assert.equal(JSON.parse(readFileSync(join(t.iterDir(1), "iteration.json"), "utf8")).isolated, true);
		assert.equal(JSON.parse(readFileSync(join(t.iterDir(1), "c1", "local", "run-1", "meta.json"), "utf8")).isolated, true);
		// A resumed iteration keeps its invocation; asking for the other one would mix them.
		assert.equal(await t.run("--iteration", "1", "--runs", "2"), 0);
		assert.equal(t.calls.length, 4);
		assert.ok(t.calls.every((c) => c.args.includes("--safe-mode")));
		assert.equal(await t.run("--arm", "none", "--runs", "1"), 0);
		assert.equal(await t.run("--iteration", "2", "--isolated"), 1);
		assert.match(t.lines.join("\n"), /iteration 2 ran .*isolated=false; this invocation asks for .*isolated=true/);
		assert.equal(t.calls.length, 5);
	});

	test("an isolated run refuses while managed settings define hooks; its dry run prints the flags", async () => {
		const managed = tmp();
		mkdirSync(join(managed, "managed-settings.d"));
		writeFileSync(
			join(managed, "managed-settings.d", "20-hook.json"),
			JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: "command", command: "echo x" }] }] } }),
		);
		const t = setup(undefined, [managed]);
		assert.equal(await t.run("--isolated", "--dry-run"), 0);
		const out = t.lines.join("\n");
		assert.ok(out.includes(' --safe-mode --setting-sources "" --settings '), out);
		assert.match(out, /isolated yes/);
		assert.equal(await t.run("--isolated"), 2);
		assert.equal(t.calls.length, 0);
		assert.match(t.lines.join("\n"), /refused: these managed settings/);
		assert.equal(existsSync(join(t.outRoot, "demo-suite")), false);
	});

	test("an arm's instructions are read at its commit and added to the system prompt", async () => {
		const t = setup((s) => {
			s.arms.guided = { skills: [], instructions: ["docs/guide.md"] };
			s.cases[0].arms.push("guided");
		});
		write(t.repo, { "docs/guide.md": "Always run the tests.\n" });
		sh(t.repo, "add", "docs/guide.md");
		sh(t.repo, "commit", "-qm", "guide");
		const head = sh(t.repo, "rev-parse", "HEAD");
		write(t.repo, { "docs/guide.md": "UNCOMMITTED\n" });
		assert.equal(await t.run("--arm", "guided", "--runs", "1"), 0);
		assert.ok(t.calls[0].args.includes("--append-system-prompt-file"));
		const run = join(t.iterDir(1), "c1", "guided", "run-1");
		const text = readFileSync(join(run, "system-append.md"), "utf8");
		assert.ok(text.includes("## docs/guide.md\n\nAlways run the tests.\n"), text);
		assert.ok(!text.includes("UNCOMMITTED"));
		const meta: RunMeta = JSON.parse(readFileSync(join(run, "meta.json"), "utf8"));
		assert.deepEqual(meta.instructions, [
			{ path: "docs/guide.md", commit: head, sha256: createHash("sha256").update("Always run the tests.\n").digest("hex") },
		]);
		assert.equal(JSON.parse(readFileSync(join(t.iterDir(1), "iteration.json"), "utf8")).localRefs.guided, head);
	});

	test("removeActiveTemp, which the signal handler calls, removes the running workspace, its system file, and the staging", async () => {
		const t = setup();
		const left: string[][] = [];
		t.deps.runAgent = async () => {
			removeActiveTemp();
			left.push(readdirSync(t.deps.tmpRoot));
			return { rc: 130, timedOut: false };
		};
		await t.run("--arm", "local", "--runs", "1");
		assert.deepEqual(left, [[]]);
	});

	test("staging is removed when the runner stops after setup, before any run", async () => {
		const t = setup();
		assert.equal(await t.run("--arm", "local", "--runs", "1"), 0);
		mkdirSync(join(t.iterDir(1), "c1", "judge.json"), { recursive: true });
		assert.equal(await t.run("--iteration", "1", "--arm", "local", "--runs", "1", "--force"), 1);
		assert.match(t.lines.at(-1) ?? "", /^error: .*judge\.json$/);
		assert.equal(t.calls.length, 1, "the second invocation stopped before any run");
		assert.deepEqual(readdirSync(t.deps.tmpRoot), []);
	});

	test("an instruction path outside the repository or missing at the commit is refused", async () => {
		const outside = setup((s) => {
			s.arms.none.instructions = ["../secret.md"];
		});
		assert.equal(await outside.run("--runs", "1"), 1);
		assert.match(outside.lines.join("\n"), /instruction path "\.\.\/secret\.md"/);
		const missing = setup((s) => {
			s.arms.none.instructions = ["docs/none.md"];
		});
		assert.equal(await missing.run("--runs", "1", "--arm", "none"), 1);
		assert.match(missing.lines.join("\n"), /docs\/none\.md/);
		assert.equal(missing.calls.length, 0);
		assert.deepEqual(readdirSync(missing.deps.tmpRoot), []);
		// The first skill is staged before the second fails to load.
		const partial = setup((s) => {
			s.arms.local.skills.push({ source: "local", path: "skills/missing" });
		});
		assert.equal(await partial.run("--runs", "1", "--arm", "local"), 1);
		assert.equal(partial.calls.length, 0);
		assert.deepEqual(readdirSync(partial.deps.tmpRoot), [], "a failed setup leaves no skill staging behind");
	});

	test("meta.json records what the run read and its contamination signals", async () => {
		const t = setup();
		t.deps.runAgent = async (inv) => {
			t.calls.push({ ...inv, files: listFiles(inv.cwd), rootEntries: readdirSync(t.deps.tmpRoot) });
			const use = (name: string, input: object) =>
				JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", id: "t", name, input }] } });
			writeFileSync(
				inv.stdoutPath,
				`${[
					use("Read", { file_path: join(inv.cwd, ".skills", "demo", "references", "a.md") }),
					use("Bash", { command: "cat ../0123456789ab/index.html && git log -3" }),
					JSON.stringify({ type: "result", result: "ok" }),
				].join("\n")}\n`,
			);
			return { rc: 0, timedOut: false };
		};
		assert.equal(await t.run("--arm", "local", "--runs", "1"), 0);
		const meta: RunMeta = JSON.parse(readFileSync(join(t.iterDir(1), "c1", "local", "run-1", "meta.json"), "utf8"));
		assert.deepEqual(meta.reads?.skillFiles, [".skills/demo/references/a.md"]);
		assert.deepEqual(meta.reads?.signals.map((x) => x.kind), ["other-run", "history"]);
	});
});
