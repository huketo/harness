import assert from "node:assert/strict";
import {
	chmodSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { checkCase } from "./g1-check.mjs";
import { main, runIsolated } from "./isolated-eval.mjs";

const FAKE_CLAUDE_SCRIPT = `#!/usr/bin/env node
import { appendFileSync, mkdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const pIdx = args.indexOf("-p");
const prompt = pIdx >= 0 ? args[pIdx + 1] : "";
const xdg = process.env.XDG_RUNTIME_DIR || "";
const xdgMode = xdg ? statSync(xdg).mode & 0o777 : null;
const logFile = process.env.FAKE_CLAUDE_LOG;
const stateFile = process.env.FAKE_CLAUDE_STATE;

let counts = {};
if (stateFile) {
	try {
		counts = JSON.parse(readFileSync(stateFile, "utf8"));
	} catch {}
}
const callKey = prompt;
counts[callKey] = (counts[callKey] || 0) + 1;
const callNum = counts[callKey];
if (stateFile) writeFileSync(stateFile, JSON.stringify(counts));

if (logFile) {
	appendFileSync(
		logFile,
		JSON.stringify({
			prompt,
			callNum,
			xdg,
			xdgMode,
			claudeConfigDir: process.env.CLAUDE_CONFIG_DIR || null,
			hasAppend: args.includes("--append-system-prompt-file"),
		}) + "\\n",
	);
}

if (prompt.startsWith("FAIL_ALWAYS:")) {
	process.stderr.write("simulated permanent error\\n");
	process.exit(1);
}

if (prompt.startsWith("FAIL_ONCE:") && callNum === 1) {
	process.stderr.write("simulated transient error\\n");
	process.exit(1);
}

let finalText = "Done without runtime files.";

if (prompt.startsWith("WRITE_ARTIFACT:") || prompt.startsWith("FAIL_ONCE:")) {
	const topicDir = join(xdg, "hstack", "pm", "sample-topic");
	mkdirSync(topicDir, { recursive: true });
	const body = [
		"# 가정 지도: 샘플",
		"",
		"| # | 가정 | 조치 |",
		"| --- | --- | --- |",
		"| 1 | 핵심 가정 | 실험 |",
	].join("\\n");
	const outPath = join(topicDir, "assumption-map.md");
	writeFileSync(outPath, body + "\\n");
	writeFileSync(join(topicDir, "research-notes.md"), "# 조사 메모\\n본문 생략\\n");
	writeFileSync(join(topicDir, "helper.py"), "print(42)\\n");
	try {
		symlinkSync(outPath, join(topicDir, "linked.md"));
	} catch {}
	const outsideDir = join(xdg, "other-tool");
	mkdirSync(outsideDir, { recursive: true });
	writeFileSync(join(outsideDir, "ignored.md"), "outside hstack/pm\\n");
	finalText = "저장 경로: " + outPath + "\\n\\n" + body + "\\n";
}

const event = {
	type: "result",
	result: finalText,
	num_turns: 1,
	total_cost_usd: 0,
	usage: {
		input_tokens: 10,
		output_tokens: 20,
		cache_read_input_tokens: 0,
		cache_creation_input_tokens: 0,
	},
};
process.stdout.write(JSON.stringify(event) + "\\n");
`;

function createTestHarness(suiteSuffix) {
	const root = mkdtempSync(join(tmpdir(), "pm-isolated-eval-test-"));
	const binDir = join(root, "bin");
	const outRoot = join(root, "out");
	const logFile = join(root, "fake-claude.jsonl");
	const stateFile = join(root, "fake-claude-state.json");
	const suiteName = `pm-isolated-test-${suiteSuffix}-${process.pid}-${Date.now()}`;
	mkdirSync(binDir, { recursive: true });
	mkdirSync(outRoot, { recursive: true });

	const fakeClaudePath = join(binDir, "claude");
	writeFileSync(fakeClaudePath, FAKE_CLAUDE_SCRIPT);
	chmodSync(fakeClaudePath, 0o755);

	const env = {
		...process.env,
		PATH: `${binDir}:${process.env.PATH ?? ""}`,
		CLAUDE_CONFIG_DIR: join(root, "custom-claude-config"),
		FAKE_CLAUDE_LOG: logFile,
		FAKE_CLAUDE_STATE: stateFile,
		TMPDIR: tmpdir(),
	};

	const writeSuiteFile = (cases) => {
		const suitePath = join(root, "suite.json");
		const suite = {
			suite: suiteName,
			version: 1,
			sources: {},
			arms: {
				previous: { skills: [{ source: "local", path: "skills/pm", ref: "HEAD" }], note: "previous arm" },
				skill: { skills: [{ source: "local", path: "skills/pm" }], note: "skill arm" },
			},
			cases: cases.map((c) => ({
				id: c.id,
				title: c.id,
				covers: ["pm"],
				prompt: c.prompt,
				fixture: null,
				arms: ["previous", "skill"],
				expectations: ["Passes offline test."],
				rubric: ["Offline verification."],
				checks: [],
				timeoutSec: 30,
			})),
		};
		writeFileSync(suitePath, `${JSON.stringify(suite, null, 2)}\n`);
		return suitePath;
	};

	const readCalls = () => {
		if (!existsSync(logFile)) return [];
		return readFileSync(logFile, "utf8")
			.split("\n")
			.filter(Boolean)
			.map((line) => JSON.parse(line));
	};

	const cleanup = () => {
		rmSync(root, { recursive: true, force: true });
		rmSync(join("/tmp/skill-eval", suiteName), { recursive: true, force: true });
	};

	return { root, outRoot, suiteName, env, writeSuiteFile, readCalls, cleanup };
}

describe("isolated-eval wrapper (offline with fake claude)", () => {
	it("isolates XDG_RUNTIME_DIR per run, preserves runtime/ (including empty), orders previous before skill, and passes g1-check", async () => {
		const h = createTestHarness("iso");
		try {
			const suitePath = h.writeSuiteFile([
				{ id: "new-product", prompt: "WRITE_ARTIFACT:new-product" },
				{ id: "routine-typo", prompt: "NO_WRITE:routine-typo" },
			]);
			const logs = [];
			const rc = await main(
				[
					"--suite",
					suitePath,
					"--iteration",
					"1",
					"--out-root",
					h.outRoot,
					"--arm",
					"skill,previous",
					"--ref",
					"previous=HEAD",
					"--model",
					"fake-model",
					"--effort",
					"low",
				],
				{
					env: h.env,
					log: (l) => logs.push(l),
					warn: (l) => logs.push(l),
				},
			);
			assert.equal(rc, 0, logs.join("\n"));

			const okLines = logs.filter((l) => l.startsWith("[isolated] ") && l.includes(" ok "));
			assert.deepEqual(
				okLines.map((l) => l.replace(/ \(runtime files=\d+\)$/, "")),
				[
					"[isolated] new-product previous run-1 ok",
					"[isolated] new-product skill run-1 ok",
					"[isolated] routine-typo previous run-1 ok",
					"[isolated] routine-typo skill run-1 ok",
				],
			);

			const calls = h.readCalls();
			assert.equal(calls.length, 4);

			// Strict case order, previous before skill for each case.
			assert.deepEqual(
				calls.map((c) => c.prompt),
				[
					"WRITE_ARTIFACT:new-product",
					"WRITE_ARTIFACT:new-product",
					"NO_WRITE:routine-typo",
					"NO_WRITE:routine-typo",
				],
			);

			// Every invocation got a distinct, opaque, 0700 XDG_RUNTIME_DIR that is now cleaned up.
			const xdgSet = new Set(calls.map((c) => c.xdg));
			assert.equal(xdgSet.size, 4);
			for (const call of calls) {
				assert.equal(call.xdgMode, 0o700);
				assert.equal(call.claudeConfigDir, h.env.CLAUDE_CONFIG_DIR);
				assert.doesNotMatch(call.xdg, /new-product|routine-typo|previous|skill/);
				assert.equal(existsSync(call.xdg), false, `temp XDG dir leaked: ${call.xdg}`);
			}

			const iterDir = join(h.outRoot, h.suiteName, "iteration-1");

			// Write-case captured only regular files under hstack/pm/ (no symlinks, no outside files).
			for (const arm of ["previous", "skill"]) {
				const rtPm = join(iterDir, "new-product", arm, "run-1", "runtime", "hstack", "pm", "sample-topic");
				assert.equal(existsSync(join(rtPm, "assumption-map.md")), true);
				assert.equal(existsSync(join(rtPm, "research-notes.md")), true);
				assert.equal(existsSync(join(rtPm, "helper.py")), true);
				assert.equal(existsSync(join(rtPm, "linked.md")), false, "symlinks must not be copied");
				assert.equal(existsSync(join(iterDir, "new-product", arm, "run-1", "runtime", "other-tool")), false);

				const check = checkCase(
					iterDir,
					{ id: 1, name: "new-product", primaryPattern: "^assumption-map\\.md$" },
					arm,
				);
				assert.equal(check.pass, true, check.reasons.join("; "));
			}

			// No-write case still gets an empty runtime/ directory.
			for (const arm of ["previous", "skill"]) {
				const rt = join(iterDir, "routine-typo", arm, "run-1", "runtime");
				assert.equal(statSync(rt).isDirectory(), true);
				assert.deepEqual(readdirSync(rt), []);
			}

			// Resume skips all 4 reusable runs without invoking fake claude again.
			const resumeRes = await runIsolated(
				{
					suite: suitePath,
					iteration: 1,
					refs: [],
					model: "fake-model",
					effort: "low",
					outRoot: h.outRoot,
				},
				{ env: h.env, log: () => {}, warn: () => {} },
			);
			assert.equal(resumeRes.ok, true);
			assert.equal(resumeRes.skipped, 4);
			assert.equal(resumeRes.completed, 0);
			assert.equal(h.readCalls().length, 4);

			// Simulate interrupted run (missing runtime/) and failed run (rc=1): only those two re-run.
			rmSync(join(iterDir, "new-product", "skill", "run-1", "runtime"), { recursive: true, force: true });
			const metaPath = join(iterDir, "routine-typo", "previous", "run-1", "meta.json");
			const badMeta = JSON.parse(readFileSync(metaPath, "utf8"));
			badMeta.rc = 1;
			writeFileSync(metaPath, JSON.stringify(badMeta, null, 2));

			const repairRes = await runIsolated(
				{
					suite: suitePath,
					iteration: 1,
					refs: [],
					model: "fake-model",
					effort: "low",
					outRoot: h.outRoot,
				},
				{ env: h.env, log: () => {}, warn: () => {} },
			);
			assert.equal(repairRes.ok, true);
			assert.equal(repairRes.skipped, 2);
			assert.equal(repairRes.completed, 2);
			assert.equal(h.readCalls().length, 6);
			assert.equal(existsSync(join(iterDir, "new-product", "skill", "run-1", "runtime", "hstack", "pm", "sample-topic", "assumption-map.md")), true);

			// Mutate suite.json and clear one runtime/: wrapper must NOT pass --force, so run.ts refuses mismatch.
			rmSync(join(iterDir, "routine-typo", "skill", "run-1", "runtime"), { recursive: true, force: true });
			const alteredSuite = JSON.parse(readFileSync(suitePath, "utf8"));
			alteredSuite.cases[1].title = "mutated-title";
			writeFileSync(suitePath, `${JSON.stringify(alteredSuite, null, 2)}\n`);
			const mismatchLogs = [];
			const mismatchRes = await runIsolated(
				{
					suite: suitePath,
					iteration: 1,
					refs: [],
					model: "fake-model",
					effort: "low",
					outRoot: h.outRoot,
				},
				{ env: h.env, log: (l) => mismatchLogs.push(l), warn: (l) => mismatchLogs.push(l) },
			);
			assert.equal(mismatchRes.ok, false);
			assert.equal(mismatchRes.validationFailed, true);
			assert.match(mismatchLogs.join("\n"), /differs from/);
			// Validation runs before any skip or deletion: the incomplete run keeps its evidence and nothing new ran.
			const keptRun = join(iterDir, "routine-typo", "skill", "run-1");
			assert.equal(existsSync(join(keptRun, "meta.json")), true);
			assert.equal(existsSync(join(keptRun, "final.md")), true);
			assert.equal(h.readCalls().length, 6);
		} finally {
			h.cleanup();
		}
	});

	it("retries a failed run once and succeeds when the retry passes", async () => {
		const h = createTestHarness("retry-ok");
		try {
			const suitePath = h.writeSuiteFile([{ id: "flaky-case", prompt: "FAIL_ONCE:flaky-case" }]);
			const logs = [];
			const res = await runIsolated(
				{
					suite: suitePath,
					iteration: 1,
					refs: [],
					arms: ["skill"],
					outRoot: h.outRoot,
				},
				{
					env: h.env,
					log: (l) => logs.push(l),
					warn: (l) => logs.push(l),
				},
			);
			assert.equal(res.ok, true, logs.join("\n"));
			assert.equal(res.completed, 1);
			assert.equal(res.retried, 1);
			assert.equal(h.readCalls().length, 2);
			const check = checkCase(
				res.iterDir,
				{ id: 1, name: "flaky-case", primaryPattern: "^assumption-map\\.md$" },
				"skill",
			);
			assert.equal(check.pass, true, check.reasons.join("; "));
		} finally {
			h.cleanup();
		}
	});

	it("stops with non-zero exit after a second failure and reports which (case, arm) failed", async () => {
		const h = createTestHarness("retry-stop");
		try {
			const suitePath = h.writeSuiteFile([
				{ id: "broken-case", prompt: "FAIL_ALWAYS:broken-case" },
				{ id: "never-reached", prompt: "NO_WRITE:never-reached" },
			]);
			const warns = [];
			const rc = await main(["--suite", suitePath, "--iteration", "1", "--out-root", h.outRoot], {
				env: h.env,
				log: () => {},
				warn: (l) => warns.push(l),
			});
			assert.equal(rc, 1);
			// Only broken-case previous attempted twice; broken-case skill and never-reached were not started.
			assert.equal(h.readCalls().length, 2);
			assert.ok(warns.some((l) => l.includes("broken-case") && l.includes("previous")));
		} finally {
			h.cleanup();
		}
	});

	it("does not trust run.ts exit code 0 when meta.json reports failure or timeout", async () => {
		const h = createTestHarness("bad-meta-rc0");
		try {
			const suitePath = h.writeSuiteFile([{ id: "lying-runner", prompt: "NO_WRITE:lying-runner" }]);
			const fakeRunTs = join(h.root, "fake-run.mjs");
			writeFileSync(
				fakeRunTs,
				`import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const args = process.argv.slice(2);
if (args.includes("--dry-run")) process.exit(0);
const get = (flag) => args[args.indexOf(flag) + 1];
const runDir = join(get("--out-root"), ${JSON.stringify(h.suiteName)}, "iteration-" + get("--iteration"), get("--case"), get("--arm"), "run-1");
mkdirSync(runDir, { recursive: true });
writeFileSync(join(runDir, "meta.json"), JSON.stringify({ rc: 0, timedOut: true }));
process.exit(0);
`,
			);
			const warns = [];
			const res = await runIsolated(
				{
					suite: suitePath,
					iteration: 1,
					refs: [],
					arms: ["skill"],
					outRoot: h.outRoot,
				},
				{
					env: h.env,
					runTsPath: fakeRunTs,
					log: () => {},
					warn: (l) => warns.push(l),
				},
			);
			assert.equal(res.ok, false);
			assert.equal(res.retried, 1);
			assert.ok(warns.some((l) => l.includes("lying-runner") && l.includes("timedOut=true")));
		} finally {
			h.cleanup();
		}
	});
	it("stops on SIGINT without a retry or another run and exits 130", async () => {
		const h = createTestHarness("sigint");
		try {
			const suitePath = h.writeSuiteFile([
				{ id: "slow-case", prompt: "NO_WRITE:slow-case" },
				{ id: "never-reached", prompt: "NO_WRITE:never-reached" },
			]);
			const startLog = join(h.root, "starts.log");
			const fakeRunTs = join(h.root, "slow-run.mjs");
			writeFileSync(
				fakeRunTs,
				`import { appendFileSync } from "node:fs";
const args = process.argv.slice(2);
if (args.includes("--dry-run")) process.exit(0);
appendFileSync(${JSON.stringify(startLog)}, args[args.indexOf("--case") + 1] + " " + args[args.indexOf("--arm") + 1] + " runs=" + args[args.indexOf("--runs") + 1] + "\\n");
setTimeout(() => process.exit(0), 10000);
`,
			);
			const driver = join(h.root, "driver.mjs");
			writeFileSync(
				driver,
				`import { main } from ${JSON.stringify(new URL("./isolated-eval.mjs", import.meta.url).href)};
process.exit(await main(${JSON.stringify(["--suite", suitePath, "--iteration", "1", "--out-root", h.outRoot])}, { runTsPath: ${JSON.stringify(fakeRunTs)}, log: () => {}, warn: () => {} }));
`,
			);
			const child = spawn(process.execPath, [driver], { env: h.env, stdio: "ignore" });
			const exited = new Promise((res) => child.on("close", (code) => res(code)));
			const deadline = Date.now() + 5000;
			while (!existsSync(startLog) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 50));
			assert.equal(existsSync(startLog), true, "fake run.ts never started");
			child.kill("SIGINT");
			const code = await exited;
			assert.equal(code, 130);
			assert.deepEqual(readFileSync(startLog, "utf8").split("\n").filter(Boolean), ["slow-case previous runs=1"]);
		} finally {
			h.cleanup();
		}
	});
});
