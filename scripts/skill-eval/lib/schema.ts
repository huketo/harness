#!/usr/bin/env node
/**
 * skill-eval contract: the suite file, the run output layout, and the grading
 * output. The runner (run.ts), the grader (grade.ts), and suite authors all
 * depend on this file; change it only together with every consumer.
 *
 * Output layout, rooted at `var/skill-eval/<suite>/iteration-<n>/`:
 *
 *   iteration.json                      IterationMeta (runner)
 *   suite.json                          byte copy of the suite file this iteration ran (runner)
 *   <case>/<arm>/run-<k>/workspace/     final workspace, without `.skills/` (runner)
 *   <case>/<arm>/run-<k>/changes.json   Changes against the fixture (runner)
 *   <case>/<arm>/run-<k>/diff.patch     unified diff against the fixture, text files only (runner)
 *   <case>/<arm>/run-<k>/transcript.jsonl  agent stream-json output (runner)
 *   <case>/<arm>/run-<k>/final.md       final assistant message (runner)
 *   <case>/<arm>/run-<k>/meta.json      RunMeta (runner)
 *   <case>/<arm>/run-<k>/grading.json   RunGrading (grader)
 *   <case>/<arm>/run-<k>/screens/<entry-stem>-<width>-<scheme>.png (grader)
 *   <case>/judge.json                   CaseJudgement (grader)
 *   benchmark.json, benchmark.md, viewer.html (grader)
 *
 * Paths inside checks are POSIX paths relative to the workspace root, which
 * starts as a copy of `fixtures/<case.fixture>/`. `k` starts at 1. The grader
 * evaluates file checks from `changes.json` and `workspace/` alone; it never
 * needs the original fixture.
 *
 * Versions: a field added to `IterationMeta` or `RunMeta` is optional, and an
 * iteration written before it existed is read with the default its comment
 * names. `judge.json` carries `version`; a file without it is version 1 (one
 * judge call over run 1) and is read as `CaseJudgement` with one pass.
 */

import { existsSync, lstatSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** Arm keys and case ids: lowercase kebab, used verbatim as directory names. */
export const KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SHA_PATTERN = /^[0-9a-f]{40}$/;
/** `Case.fixture`: a single directory name under the suite's `fixtures/`. */
export const FIXTURE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** A pinned upstream repository. `commit` is a full 40-hex SHA. */
export interface GitSource {
	repo: string;
	commit: string;
}

/**
 * One skill directory given to an arm.
 * - `source: "local"`: `path` is relative to this repository's root and is
 *   read at git `ref` (default `"HEAD"`; the runner may override the ref per
 *   arm from the command line).
 * - any other `source`: a key of `Suite.sources`; `path` is inside that repo.
 * The skill's name is the last path segment.
 */
export type SkillRef =
	| { source: "local"; path: string; ref?: string }
	| { source: string; path: string };

export interface Arm {
	/** Empty for the no-skill baseline. */
	skills: SkillRef[];
	/**
	 * Always-loaded instructions: literal paths (not pathspecs) of regular files
	 * relative to this repository's root, read at the arm's local ref like its
	 * local skills, whose text the runner adds to
	 * the system prompt before the skills. With `--isolated` they replace the
	 * person's own CLAUDE.md, AGENTS.md, and plugin rules, so arms that differ
	 * only here measure those instructions.
	 */
	instructions?: string[];
	note?: string;
}

export type RenderAssertion = "no-horizontal-overflow" | "no-console-errors";

export type Check =
	/** Each file must be byte-identical to the fixture copy (a missing file fails). */
	| { id: string; type: "unchanged"; paths: string[] }
	/** Each file must differ from the fixture copy or be newly added. */
	| { id: string; type: "changed"; paths: string[] }
	/** Every added, modified, or deleted file must match one of the globs. */
	| { id: string; type: "only-changed"; allow: string[] }
	/** `pattern` (JS RegExp source) must match in at least one file matching the glob `files`. */
	| { id: string; type: "present"; files: string; pattern: string; flags?: string }
	/** `pattern` must match in no file matching the glob `files`. */
	| { id: string; type: "absent"; files: string; pattern: string; flags?: string }
	/** `pattern` must match the final assistant message (`final.md`). */
	| { id: string; type: "final-mentions"; pattern: string; flags?: string }
	/** `pattern` must not match `final.md`. */
	| { id: string; type: "final-omits"; pattern: string; flags?: string }
	/** Render `entry` (an HTML file in the workspace) at each width and color scheme. */
	| {
			id: string;
			type: "render";
			entry: string;
			widths: number[];
			schemes: ("light" | "dark")[];
			assert: RenderAssertion[];
	  };

export interface Case {
	/** Unique kebab id. */
	id: string;
	title: string;
	/** Upstream skill names (e.g. "break-ui") and/or "ai:<reference>" (e.g. "ai:stress-test"). */
	covers: string[];
	/** The user message, as a person would type it. Never contains the expected answer. */
	prompt: string;
	/** Directory under the suite's `fixtures/`, copied to the workspace root; `null` = empty workspace. */
	fixture: string | null;
	/** Keys of `Suite.arms`; at least two. */
	arms: string[];
	/** Pass/fail statements the judge decides per arm. */
	expectations: string[];
	/** Criteria the judge scores 1-5 per arm. */
	rubric: string[];
	checks: Check[];
	/** Agent wall-clock limit; the runner's default is 900. */
	timeoutSec?: number;
}

export interface Suite {
	suite: string;
	version: number;
	sources: Record<string, GitSource>;
	arms: Record<string, Arm>;
	cases: Case[];
}

export interface IterationMeta {
	suite: string;
	suiteVersion: number;
	iteration: number;
	createdAt: string;
	/** `git rev-parse HEAD` of this repository when the iteration started. */
	harnessCommit: string;
	model: string;
	effort: string | null;
	runs: number;
	cases: string[];
	arms: string[];
	sources: Record<string, GitSource>;
	/** Resolved commit SHA of every arm's local skills and instructions, keyed by arm. */
	localRefs: Record<string, string>;
	/** Whether runs used the isolated invocation (`--isolated`); absent means false. */
	isolated?: boolean;
}

export interface MaterializedSkill {
	name: string;
	source: string;
	/** Full commit SHA the files were read from. */
	commit: string;
	path: string;
	/** SHA-256 over the copied files (sorted relative POSIX path + NUL + bytes + NUL). */
	sha256: string;
	/**
	 * The skill whose `metadata.requires` brought this one in. Its files are readable under `.skills/` but its
	 * SKILL.md is not in the system prompt. Absent for a skill the arm lists.
	 */
	requiredBy?: string;
}

/** One always-loaded instruction file as it was added to the system prompt. */
export interface MaterializedInstruction {
	/** Relative to this repository's root. */
	path: string;
	commit: string;
	/** SHA-256 of the file's bytes. */
	sha256: string;
}

/**
 * - `other-run`: a path under the runs root (`/tmp/skill-eval`) outside this run's workspace.
 * - `history`: a git command that reads history (`git log`, `git show`, `git diff`, ...).
 * - `results`: a path in a results directory (`var/skill-eval` or the runner's out root).
 * - `eval-material`: a path in an `evals/` directory or named `METHOD.md`, inside the workspace (judged below it) or outside.
 * - `installed-skill`: a path outside the workspace and this run's own files with a `skills` segment or named `SKILL.md`.
 * - `nested-agent`: a Bash command that starts another model CLI (`claude`, `codex`, `gemini`, `agy`, `opencode`, `cursor-agent`).
 */
export type ReadSignalKind = "other-run" | "history" | "results" | "eval-material" | "installed-skill" | "nested-agent";

/** A lead that a run may have seen another run, history, its own grading, or an installed skill, or started another agent; confirm it in `transcript.jsonl`. */
export interface ReadSignal {
	kind: ReadSignalKind;
	/** The tool that made the call (`Read`, `Glob`, `Grep`, `Bash`). */
	tool: string;
	/** The path or command, cut to 200 characters. */
	detail: string;
}

/** What a run read, from the tool calls in its transcript. */
export interface RunReads {
	/**
	 * `Read` file paths, `Glob` and `Grep` paths, and the file arguments of read
	 * commands in `Bash`, deduplicated in first-read order: relative POSIX paths
	 * inside the workspace, absolute paths outside it.
	 */
	files: string[];
	/** Paths under `.skills/` other than a listed skill's `SKILL.md`, whose text is already in the system prompt. */
	skillFiles: string[];
	signals: ReadSignal[];
}

export interface RunMeta {
	case: string;
	arm: string;
	run: number;
	model: string;
	effort: string | null;
	rc: number | null;
	timedOut: boolean;
	secs: number;
	startedAt: string;
	usage: {
		inputTokens: number;
		outputTokens: number;
		cacheReadTokens: number;
		cacheCreationTokens: number;
	} | null;
	costUsd: number | null;
	numTurns: number | null;
	skills: MaterializedSkill[];
	suiteVersion: number;
	harnessCommit: string;
	/** Absent means none. */
	instructions?: MaterializedInstruction[];
	/** Whether the run used the isolated invocation; absent means false. */
	isolated?: boolean;
	/** Absent in runs recorded before reads were kept. */
	reads?: RunReads;
}

export interface Changes {
	added: string[];
	modified: string[];
	deleted: string[];
}

export interface CheckResult {
	id: string;
	type: Check["type"];
	/** `null` when the check could not be evaluated (e.g. the browser is unavailable). */
	pass: boolean | null;
	detail: string;
}

export interface ScreenResult {
	entry: string;
	width: number;
	scheme: "light" | "dark";
	/** Relative to the run directory. */
	path: string;
	overflowPx: number;
	consoleErrors: string[];
}

export interface RunGrading {
	checks: CheckResult[];
	screens: ScreenResult[];
}

export interface ArmJudgement {
	expectations: { text: string; pass: boolean; evidence: string }[];
	rubric: { criterion: string; score: 1 | 2 | 3 | 4 | 5; reason: string }[];
	summary: string;
}

/**
 * Label orders of the judge calls over one packet:
 * - `shuffled`: the arms shuffled by `seed`, labelled A, B, ... in that order.
 * - `reversed`: the same order labelled back to front, so every pair of arms
 *   appears in the other order.
 */
export const JUDGE_ORDERS = ["shuffled", "reversed"] as const;
export type JudgeOrder = (typeof JUDGE_ORDERS)[number];

/** One judge call over one packet. */
export interface JudgePass {
	order: JudgeOrder;
	/** Seed of the label shuffle. */
	seed: number;
	/** Blind label (e.g. "A") → arm key. */
	labels: Record<string, string>;
	/** Arm keys, best first, after unblinding. */
	ranking: string[];
	perArm: Record<string, ArmJudgement>;
	rationale: string;
}

/** The judge calls over one packet: run `run` of every judged arm. */
export interface RunJudgement {
	run: number;
	/** In `JUDGE_ORDERS` order. */
	passes: JudgePass[];
	/** Whether every pass gave the same ranking; `null` with a single pass. */
	rankingsAgree: boolean | null;
}

export const JUDGEMENT_VERSION = 2;

export interface CaseJudgement {
	version: typeof JUDGEMENT_VERSION;
	case: string;
	judgeModel: string;
	/** Judge calls per packet: 1, or 2 when the second sees the labels reversed. */
	passes: number;
	/** One entry per judged run index, ascending. */
	runs: RunJudgement[];
}

const CHECK_TYPES = new Set(["unchanged", "changed", "only-changed", "present", "absent", "final-mentions", "final-omits", "render"]);
const RENDER_SCHEMES = new Set(["light", "dark"]);
const RENDER_ASSERTS = new Set(["no-horizontal-overflow", "no-console-errors"]);

function isSafeRelPath(p: unknown): p is string {
	return typeof p === "string" && p.trim() !== "" && !p.startsWith("/") && !p.split("/").includes("..");
}

/** Validates an array of machine checks for both `evals.json` and `suite.json`. */
export function validateChecks(checks: unknown, at: string): string[] {
	const errors: string[] = [];
	if (!Array.isArray(checks)) return [`${at}: checks must be an array`];
	const checkIds = new Set<string>();
	for (const raw of checks) {
		const check = raw as Partial<Record<string, unknown>> | null;
		if (!check || typeof check !== "object" || typeof check.id !== "string" || !check.id.trim()) {
			errors.push(`${at}: each check requires a non-empty id`);
			continue;
		}
		const id = check.id;
		if (checkIds.has(id)) errors.push(`${at}: duplicate check id "${id}"`);
		checkIds.add(id);
		const type = check.type;
		if (typeof type !== "string" || !CHECK_TYPES.has(type)) {
			errors.push(`${at}: check ${id}: unknown type "${String(type)}"`);
			continue;
		}
		if (type === "unchanged" || type === "changed") {
			if (!Array.isArray(check.paths) || !check.paths.length || !check.paths.every(isSafeRelPath))
				errors.push(`${at}: check ${id}: non-empty relative paths required`);
		} else if (type === "only-changed") {
			if (!Array.isArray(check.allow) || !check.allow.length || !check.allow.every((g) => typeof g === "string" && g.trim() !== ""))
				errors.push(`${at}: check ${id}: non-empty allow globs required`);
		} else if (type === "present" || type === "absent") {
			if (typeof check.files !== "string" || !check.files.trim()) errors.push(`${at}: check ${id}: files glob required`);
			if (typeof check.pattern !== "string" || !check.pattern.trim()) errors.push(`${at}: check ${id}: pattern required`);
			else {
				try { new RegExp(check.pattern, typeof check.flags === "string" ? check.flags : undefined); }
				catch (e) { errors.push(`${at}: check ${id}: bad pattern (${(e as Error).message})`); }
			}
		} else if (type === "final-mentions" || type === "final-omits") {
			if (typeof check.pattern !== "string" || !check.pattern.trim()) errors.push(`${at}: check ${id}: pattern required`);
			else {
				try { new RegExp(check.pattern, typeof check.flags === "string" ? check.flags : undefined); }
				catch (e) { errors.push(`${at}: check ${id}: bad pattern (${(e as Error).message})`); }
			}
		} else if (type === "render") {
			if (!isSafeRelPath(check.entry)) errors.push(`${at}: check ${id}: relative entry path required`);
			if (!Array.isArray(check.widths) || !check.widths.length || !check.widths.every((w) => typeof w === "number" && Number.isFinite(w) && w > 0))
				errors.push(`${at}: check ${id}: widths and schemes required`);
			else if (!Array.isArray(check.schemes) || !check.schemes.length || !check.schemes.every((s) => typeof s === "string" && RENDER_SCHEMES.has(s)))
				errors.push(`${at}: check ${id}: widths and schemes required`);
			if (!Array.isArray(check.assert) || !check.assert.length || !check.assert.every((a) => typeof a === "string" && RENDER_ASSERTS.has(a)))
				errors.push(`${at}: check ${id}: non-empty valid render assert array required`);
		}
	}
	return errors;
}

/** Returns human-readable errors; an empty array means the suite is valid. */
export function validateSuite(suite: Suite, suiteFile: string): string[] {
	const errors: string[] = [];
	const fixtureRoot = join(dirname(resolve(suiteFile)), "fixtures");
	if (!suite.suite || !KEY_PATTERN.test(suite.suite)) errors.push(`suite: name must match ${KEY_PATTERN}`);
	if (!Number.isInteger(suite.version) || suite.version < 1) errors.push("version: positive integer required");
	for (const [key, src] of Object.entries(suite.sources ?? {})) {
		if (key === "local") errors.push('sources: "local" is reserved');
		if (!src.repo) errors.push(`sources.${key}: repo required`);
		if (!SHA_PATTERN.test(src.commit ?? "")) errors.push(`sources.${key}: commit must be a full 40-hex SHA`);
	}
	for (const [key, arm] of Object.entries(suite.arms ?? {})) {
		if (!KEY_PATTERN.test(key)) errors.push(`arms.${key}: key must match ${KEY_PATTERN}`);
		if (!Array.isArray(arm.skills)) {
			errors.push(`arms.${key}: skills must be an array`);
			continue;
		}
		const names = new Set<string>();
		for (const skill of arm.skills) {
			if (skill.source !== "local" && !(skill.source in (suite.sources ?? {})))
				errors.push(`arms.${key}: unknown source "${skill.source}"`);
			const name = skill.path?.split("/").filter(Boolean).at(-1);
			if (!name) errors.push(`arms.${key}: empty skill path`);
			else if (names.has(name)) errors.push(`arms.${key}: duplicate skill name "${name}"`);
			else names.add(name);
		}
		if (arm.instructions !== undefined) {
			if (!Array.isArray(arm.instructions)) errors.push(`arms.${key}: instructions must be an array of paths`);
			else {
				for (const path of arm.instructions) {
					const parts = typeof path === "string" ? path.split("/") : [];
					if (!parts.length || path.startsWith("/") || parts.some((p) => p === "" || p === "." || p === ".."))
						errors.push(`arms.${key}: instruction path "${path}" must be relative, without empty, "." or ".." segments`);
				}
				if (new Set(arm.instructions).size !== arm.instructions.length) errors.push(`arms.${key}: duplicate instruction path`);
			}
		}
	}
	const ids = new Set<string>();
	for (const [i, c] of (suite.cases ?? []).entries()) {
		const at = `cases[${i}] ${c.id ?? "?"}`;
		if (!KEY_PATTERN.test(c.id ?? "")) errors.push(`${at}: id must match ${KEY_PATTERN}`);
		if (ids.has(c.id)) errors.push(`${at}: duplicate id`);
		ids.add(c.id);
		if (!c.title) errors.push(`${at}: title required`);
		if (!c.prompt?.trim()) errors.push(`${at}: prompt required`);
		if (!c.covers?.length) errors.push(`${at}: covers must be non-empty`);
		if (!c.arms || c.arms.length < 2) errors.push(`${at}: at least two arms required`);
		for (const a of c.arms ?? []) if (!(a in (suite.arms ?? {}))) errors.push(`${at}: unknown arm "${a}"`);
		if (new Set(c.arms).size !== c.arms?.length) errors.push(`${at}: duplicate arm`);
		if (!c.expectations?.length) errors.push(`${at}: expectations must be non-empty`);
		if (!c.rubric?.length) errors.push(`${at}: rubric must be non-empty`);
		if (c.fixture !== null) {
			const dir = join(fixtureRoot, c.fixture ?? "");
			// One plain directory name, so a case can never copy the suite file or
			// anything else outside fixtures/ into the evaluated workspace.
			if (!FIXTURE_PATTERN.test(c.fixture ?? "") || lstatSync(dir, { throwIfNoEntry: false })?.isSymbolicLink())
				errors.push(`${at}: fixture must be a directory name directly under fixtures/ (${FIXTURE_PATTERN}), not a symlink`);
			else if (!existsSync(dir) || !statSync(dir).isDirectory())
				errors.push(`${at}: fixture directory fixtures/${c.fixture} not found`);
		}
		if (c.checks !== undefined) errors.push(...validateChecks(c.checks, at));
		if (c.timeoutSec !== undefined && !(c.timeoutSec > 0)) errors.push(`${at}: timeoutSec must be positive`);
	}
	if (!suite.cases?.length) errors.push("cases: at least one case required");
	return errors;
}

export function loadSuite(suiteFile: string): Suite {
	return JSON.parse(readFileSync(suiteFile, "utf8")) as Suite;
}

if (import.meta.main) {
	const file = process.argv[2];
	if (!file) {
		console.error("usage: node scripts/skill-eval/lib/schema.ts <suite.json>");
		process.exit(2);
	}
	const errors = validateSuite(loadSuite(file), file);
	if (errors.length) {
		for (const e of errors) console.error(e);
		process.exit(1);
	}
	console.log("suite OK");
}
