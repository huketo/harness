#!/usr/bin/env node
/**
 * Isolated per-run wrapper around the unchanged `scripts/skill-eval/run.ts`.
 *
 * Runs each (case, arm) pair sequentially with `--runs 1` (in case order, `previous` before
 * `skill` per case), giving every invocation a fresh private opaque
 * `XDG_RUNTIME_DIR` (mode 0700, no case or arm label). After a successful run,
 * regular files under `hstack/pm/` are staged into a temp dir and atomically
 * renamed to `<iterDir>/<case>/<arm>/run-1/runtime/` (empty if nothing was
 * saved), and the temporary runtime directory is always removed in `finally`.
 *
 * Before any run is skipped, deleted or started, the whole selection is
 * validated with `run.ts --dry-run` (suite snapshot, model, effort and local
 * refs of an existing iteration). A mismatch stops the wrapper and leaves
 * every existing run directory untouched.
 *
 * Resume semantics (`--iteration <n>` is required, so a resume never starts a
 * new iteration by accident):
 * - Reuses an existing run only when `meta.json` has `rc === 0` and
 *   `timedOut !== true` AND `runtime/` exists.
 * - Otherwise removes only `<case>/<arm>/run-1` and re-runs without `--force`
 *   so `run.ts`'s `suite.json` mismatch check stays active.
 * - Retries a failed (case, arm) at most once; a second failure stops
 *   immediately and exits non-zero, reporting which pair failed.
 * - SIGINT/SIGTERM is forwarded to the running `run.ts`; the wrapper then
 *   stops without a retry or another pair and exits 130 (SIGINT) or 143 (SIGTERM).
 *
 * Usage:
 *   node skills/pm/evals/isolated-eval.mjs --suite <suite.json> --iteration <n> [--ref <arm>=<gitref>] [--model <m>] [--effort <e>] [--case <id,...>] [--arm <key,...>] [--out-root <dir>]
 */

import { spawn } from "node:child_process";
import {
	chmodSync,
	copyFileSync,
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

export const REPO_ROOT = resolve(import.meta.dirname, "../../..");
export const RUN_TS_PATH = join(REPO_ROOT, "scripts", "skill-eval", "run.ts");
export const USAGE =
	"usage: node skills/pm/evals/isolated-eval.mjs --suite <suite.json> --iteration <n> [--ref <arm>=<gitref>] [--model <m>] [--effort <e>] [--case <id,...>] [--arm <key,...>] [--out-root <dir>]";

const ARM_PRIORITY = {
	none: 0,
	previous: 1,
	skill: 2,
};

const KEY_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

function positiveInt(flag, value) {
	if (value === undefined) return undefined;
	if (!/^[1-9][0-9]*$/.test(value)) throw new Error(`${flag}: positive integer required, got "${value}"`);
	return Number(value);
}

function parseList(values) {
	if (!values) return undefined;
	return values.flatMap((v) => v.split(",")).map((v) => v.trim()).filter(Boolean);
}

export function parseCli(argv) {
	const { values, positionals } = parseArgs({
		args: argv,
		strict: true,
		allowPositionals: true,
		options: {
			suite: { type: "string" },
			iteration: { type: "string" },
			ref: { type: "string", multiple: true },
			model: { type: "string" },
			effort: { type: "string" },
			case: { type: "string", multiple: true },
			arm: { type: "string", multiple: true },
			"out-root": { type: "string" },
		},
	});
	if (positionals.length) throw new Error(`unexpected argument "${positionals[0]}"`);
	if (!values.suite) throw new Error("--suite is required");
	if (!values.iteration) throw new Error("--iteration is required (resume reuses that iteration's runs)");
	const refs = [];
	const seenRefArms = new Set();
	for (const r of values.ref ?? []) {
		const at = r.indexOf("=");
		const arm = r.slice(0, at);
		const ref = r.slice(at + 1);
		if (at < 1 || !ref || !KEY_PATTERN.test(arm)) throw new Error(`--ref: expected <arm>=<gitref>, got "${r}"`);
		if (seenRefArms.has(arm)) throw new Error(`--ref: arm "${arm}" given twice`);
		seenRefArms.add(arm);
		refs.push({ arm, ref, raw: r });
	}
	return {
		suite: values.suite,
		iteration: positiveInt("--iteration", values.iteration),
		refs,
		model: values.model,
		effort: values.effort,
		cases: parseList(values.case),
		arms: parseList(values.arm),
		outRoot: values["out-root"],
	};
}

export function iterationNumbers(suiteDir) {
	if (!existsSync(suiteDir)) return [];
	return readdirSync(suiteDir)
		.map((n) => /^iteration-([1-9][0-9]*)$/.exec(n)?.[1])
		.filter(Boolean)
		.map(Number)
		.sort((a, b) => a - b);
}

export function sortArms(arms) {
	return [...arms].sort((a, b) => {
		const pa = Object.hasOwn(ARM_PRIORITY, a) ? ARM_PRIORITY[a] : 3;
		const pb = Object.hasOwn(ARM_PRIORITY, b) ? ARM_PRIORITY[b] : 3;
		return pa - pb;
	});
}

export function readRunMeta(runDir) {
	const metaPath = join(runDir, "meta.json");
	if (!existsSync(metaPath)) return null;
	try {
		const data = JSON.parse(readFileSync(metaPath, "utf8"));
		return data && typeof data === "object" ? data : null;
	} catch {
		return null;
	}
}

export function isRunMetaOk(runDir) {
	const meta = readRunMeta(runDir);
	return meta !== null && meta.rc === 0 && meta.timedOut !== true;
}

export function isReusable(runDir) {
	if (!isRunMetaOk(runDir)) return false;
	const runtimeDir = join(runDir, "runtime");
	const stat = lstatSync(runtimeDir, { throwIfNoEntry: false });
	return Boolean(stat && !stat.isSymbolicLink() && stat.isDirectory());
}

function copyRegularFiles(srcDir, destDir) {
	const stat = lstatSync(srcDir, { throwIfNoEntry: false });
	if (!stat || stat.isSymbolicLink() || !stat.isDirectory()) return 0;
	let count = 0;
	for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
		const srcPath = join(srcDir, entry.name);
		const destPath = join(destDir, entry.name);
		const entryStat = lstatSync(srcPath, { throwIfNoEntry: false });
		if (!entryStat || entryStat.isSymbolicLink()) continue;
		if (entryStat.isDirectory()) {
			count += copyRegularFiles(srcPath, destPath);
		} else if (entryStat.isFile()) {
			mkdirSync(dirname(destPath), { recursive: true });
			copyFileSync(srcPath, destPath);
			count++;
		}
	}
	return count;
}

/**
 * Copies regular files under `<xdgDir>/hstack/pm/` into a temporary staging
 * directory inside `runDir` and atomically renames it to `<runDir>/runtime/`.
 * Always creates `runtime/` (empty if no regular files were saved).
 */
export function captureRuntimeSnapshot(xdgDir, runDir) {
	const runtimeDir = join(runDir, "runtime");
	const stageDir = mkdtempSync(join(runDir, ".runtime-tmp-"));
	let renamed = false;
	try {
		const hstackDir = join(xdgDir, "hstack");
		const hstackStat = lstatSync(hstackDir, { throwIfNoEntry: false });
		let copied = 0;
		if (hstackStat && !hstackStat.isSymbolicLink() && hstackStat.isDirectory()) {
			const pmDir = join(hstackDir, "pm");
			copied = copyRegularFiles(pmDir, join(stageDir, "hstack", "pm"));
		}
		rmSync(runtimeDir, { recursive: true, force: true });
		renameSync(stageDir, runtimeDir);
		renamed = true;
		return copied;
	} finally {
		if (!renamed) rmSync(stageDir, { recursive: true, force: true });
	}
}

function spawnRunTs(runTsPath, args, { cwd, env, activeChildRef }) {
	return new Promise((resolvePromise) => {
		const child = spawn(process.execPath, [runTsPath, ...args], {
			cwd,
			env,
			stdio: ["ignore", "pipe", "pipe"],
		});
		activeChildRef.current = child;
		let stdout = "";
		let stderr = "";
		child.stdout.on("data", (chunk) => {
			stdout += chunk.toString("utf8");
		});
		child.stderr.on("data", (chunk) => {
			stderr += chunk.toString("utf8");
		});
		child.on("error", (err) => {
			activeChildRef.current = null;
			resolvePromise({ status: null, error: err, stdout, stderr });
		});
		child.on("close", (code, signal) => {
			activeChildRef.current = null;
			resolvePromise({ status: code, signal, stdout, stderr });
		});
	});
}

function describeFailure(runDir, res) {
	const meta = readRunMeta(runDir);
	const parts = [];
	if (res.error) parts.push(`spawn error: ${res.error.message}`);
	if (res.status !== 0) parts.push(`run.ts exit=${res.status}${res.signal ? ` (${res.signal})` : ""}`);
	if (!meta) {
		parts.push("meta.json missing or invalid");
	} else {
		if (meta.rc !== 0) parts.push(`meta.rc=${meta.rc}`);
		if (meta.timedOut === true) parts.push("meta.timedOut=true");
	}
	return parts.join(", ") || "unknown failure";
}

export async function runIsolated(opts, deps = {}) {
	const cwd = deps.cwd ?? process.cwd();
	const repoRoot = deps.repoRoot ?? REPO_ROOT;
	const runTsPath = deps.runTsPath ?? RUN_TS_PATH;
	const baseEnv = deps.env ?? process.env;
	const log = deps.log ?? ((l) => console.log(l));
	const warn = deps.warn ?? ((l) => console.error(l));
	const tmpBase = baseEnv.TMPDIR || tmpdir();

	const suiteFile = resolve(cwd, opts.suite);
	const suite = JSON.parse(readFileSync(suiteFile, "utf8"));
	if (!suite || typeof suite !== "object" || typeof suite.suite !== "string" || !Array.isArray(suite.cases) || !suite.arms) {
		throw new Error(`${suiteFile}: invalid suite.json`);
	}

	const cases = opts.cases
		? opts.cases.map((id) => {
				const c = suite.cases.find((x) => x.id === id);
				if (!c) throw new Error(`--case: unknown case "${id}"`);
				return c;
			})
		: suite.cases;

	for (const a of opts.arms ?? []) {
		if (!(a in suite.arms)) throw new Error(`--arm: unknown arm "${a}"`);
	}
	for (const r of opts.refs) {
		if (!(r.arm in suite.arms)) throw new Error(`--ref: unknown arm "${r.arm}"`);
	}

	const pairs = [];
	for (const c of cases) {
		const selectedArms = sortArms(c.arms.filter((a) => !opts.arms || opts.arms.includes(a)));
		for (const arm of selectedArms) {
			pairs.push({ caseId: c.id, arm });
		}
	}
	if (pairs.length === 0) throw new Error("no (case, arm) pair matches the selection");

	const outRoot = opts.outRoot ? resolve(cwd, opts.outRoot) : join(repoRoot, "var", "skill-eval");
	const suiteDir = join(outRoot, suite.suite);
	const iteration = opts.iteration ?? (iterationNumbers(suiteDir).at(-1) ?? 0) + 1;
	const iterDir = join(suiteDir, `iteration-${iteration}`);

	const baseArgs = (selection) => {
		const args = ["--suite", suiteFile, "--iteration", String(iteration), "--runs", "1", ...selection];
		if (opts.outRoot) args.push("--out-root", outRoot);
		if (opts.model) args.push("--model", opts.model);
		if (opts.effort) args.push("--effort", opts.effort);
		for (const r of opts.refs) args.push("--ref", r.raw);
		return args;
	};

	const activeChildRef = { current: null };
	let interrupted = null;
	const onSignal = (sig) => {
		interrupted = sig;
		if (activeChildRef.current) {
			try {
				activeChildRef.current.kill(sig);
			} catch {}
		}
	};
	process.on("SIGINT", onSignal);
	process.on("SIGTERM", onSignal);

	let completed = 0;
	let skipped = 0;
	let retried = 0;

	const stopped = () => {
		warn(`[isolated] interrupted by ${interrupted}; no retry and no further runs`);
		return { ok: false, interrupted, iteration, iterDir, completed, skipped, retried, failedPair: null };
	};

	try {
		const selection = ["--case", [...new Set(pairs.map((p) => p.caseId))].join(","), "--arm", [...new Set(pairs.map((p) => p.arm))].join(",")];
		const check = await spawnRunTs(runTsPath, [...baseArgs(selection), "--dry-run"], { cwd, env: baseEnv, activeChildRef });
		if (interrupted) return stopped();
		if (check.status !== 0) {
			for (const line of `${check.stdout}${check.stderr}`.split("\n").filter(Boolean)) warn(line);
			warn(`[isolated] validation failed (run.ts --dry-run exit=${check.status}); no run was skipped, deleted or started`);
			return { ok: false, iteration, iterDir, completed, skipped, retried, failedPair: null, validationFailed: true };
		}

		for (const { caseId, arm } of pairs) {
			if (interrupted) return stopped();
			const runDir = join(iterDir, caseId, arm, "run-1");
			if (isReusable(runDir)) {
				skipped++;
				log(`[isolated] ${caseId} ${arm} run-1 skipped (reusable)`);
				continue;
			}

			let pairOk = false;
			let lastReason = "";

			for (let attempt = 1; attempt <= 2; attempt++) {
				if (attempt === 2) {
					retried++;
					warn(`[isolated] ${caseId} ${arm} run-1 failed (${lastReason}); retrying once (attempt 2/2)`);
				}
				// Delete only this run's directory and never pass --force so suite.json mismatch checks stay active.
				rmSync(runDir, { recursive: true, force: true });

				const xdgDir = mkdtempSync(join(tmpBase, "pm-eval-rt-"));
				chmodSync(xdgDir, 0o700);
				try {
					const args = baseArgs(["--case", caseId, "--arm", arm, "--parallel", "1"]);
					const childEnv = { ...baseEnv, XDG_RUNTIME_DIR: xdgDir };
					const res = await spawnRunTs(runTsPath, args, { cwd, env: childEnv, activeChildRef });
					for (const line of res.stdout.split("\n").filter(Boolean)) log(line);
					for (const line of res.stderr.split("\n").filter(Boolean)) warn(line);
					if (interrupted) return stopped();

					if (res.status === 0 && isRunMetaOk(runDir)) {
						const copied = captureRuntimeSnapshot(xdgDir, runDir);
						if (!isReusable(runDir)) {
							lastReason = "runtime snapshot verification failed";
							continue;
						}
						log(`[isolated] ${caseId} ${arm} run-1 ok (runtime files=${copied})`);
						pairOk = true;
						completed++;
						break;
					}
					lastReason = describeFailure(runDir, res);
				} finally {
					rmSync(xdgDir, { recursive: true, force: true });
				}
			}

			if (!pairOk) {
				warn(`[isolated] FAILED ${caseId} ${arm} run-1 after retry: ${lastReason}`);
				return { ok: false, iteration, iterDir, completed, skipped, retried, failedPair: { caseId, arm, reason: lastReason } };
			}
		}
	} finally {
		process.off("SIGINT", onSignal);
		process.off("SIGTERM", onSignal);
	}

	log(`[isolated] done: ${completed} completed, ${skipped} skipped, ${retried} retried (${iterDir})`);
	return { ok: true, iteration, iterDir, completed, skipped, retried, failedPair: null };
}

export async function main(argv, deps = {}) {
	const warn = deps.warn ?? ((l) => console.error(l));
	let opts;
	try {
		opts = parseCli(argv);
	} catch (err) {
		warn(`${err.message}\n${USAGE}`);
		return 2;
	}
	try {
		const result = await runIsolated(opts, deps);
		if (result.interrupted) return result.interrupted === "SIGTERM" ? 143 : 130;
		return result.ok ? 0 : 1;
	} catch (err) {
		warn(`error: ${err.message}`);
		return 1;
	}
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	process.exit(await main(process.argv.slice(2)));
}
