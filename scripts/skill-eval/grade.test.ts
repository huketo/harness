import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { gradeIteration, parseGradeArgs, type GradeOptions } from "./grade.ts";
import { gradeRun } from "./lib/grade/checks.ts";
import {
	assignLabels,
	buildJudgeArgs,
	judgeSeed,
	makeRedactor,
	parseJudgeAnswer,
	pathAliases,
	redactionTerms,
	type JudgeInvoker,
	type JudgeRequest,
} from "./lib/grade/judge.ts";
import { listFiles } from "./lib/grade/layout.ts";
import type { Renderer } from "./lib/grade/render.ts";
import type { Benchmark } from "./lib/grade/benchmark.ts";
import type { CaseJudgement, IterationMeta, RunGrading, RunMeta, RunReads, Suite } from "./lib/schema.ts";

const EMIL_COMMIT = "f1090bec277140d02ed202440185ad9d02ac1490";
const ITERATION = 3;

const suite: Suite = {
	suite: "demo-suite",
	version: 1,
	sources: { emil: { repo: "https://github.com/emilkowalski/skills", commit: EMIL_COMMIT } },
	arms: {
		none: { skills: [] },
		ai: { skills: [{ source: "local", path: "skills/awesome-interface" }] },
		"emil-animate": { skills: [{ source: "emil", path: "skills/animate" }] },
	},
	cases: [
		{
			id: "c1",
			title: "Card",
			covers: ["animate"],
			prompt: "Fix the card layout on index.html.",
			fixture: null,
			arms: ["none", "ai", "emil-animate"],
			expectations: ["The card fits a phone screen.", "The card keeps its title."],
			rubric: ["Visual quality", "Scope discipline"],
			checks: [
				{ id: "unchanged-ok", type: "unchanged", paths: ["keep.txt"] },
				{ id: "unchanged-bad", type: "unchanged", paths: ["index.html"] },
				{ id: "changed-ok", type: "changed", paths: ["index.html"] },
				{ id: "changed-bad", type: "changed", paths: ["keep.txt"] },
				{ id: "only-ok", type: "only-changed", allow: ["*.html", "new/**"] },
				{ id: "only-bad", type: "only-changed", allow: ["*.css"] },
				{ id: "present-ok", type: "present", files: "**/*.html", pattern: "card" },
				{ id: "present-bad", type: "present", files: "**/*.html", pattern: "zzz" },
				{ id: "absent-ok", type: "absent", files: "**/*.html", pattern: "marquee" },
				{ id: "absent-bad", type: "absent", files: "**/*.html", pattern: "card" },
				{ id: "mentions-ok", type: "final-mentions", pattern: "card", flags: "i" },
				{ id: "mentions-bad", type: "final-mentions", pattern: "nothing-here" },
				{ id: "omits-ok", type: "final-omits", pattern: "nothing-here" },
				{ id: "omits-bad", type: "final-omits", pattern: "CARD", flags: "i" },
				{
					id: "render",
					type: "render",
					entry: "index.html",
					widths: [390, 768, 1280],
					schemes: ["light", "dark"],
					assert: ["no-horizontal-overflow", "no-console-errors"],
				},
			],
		},
		{
			id: "c2",
			title: "Menu",
			covers: ["animate"],
			prompt: "Animate the menu.",
			fixture: null,
			arms: ["ai", "emil-animate"],
			expectations: ["The menu opens."],
			rubric: ["Motion quality"],
			checks: [{ id: "mentions-menu", type: "final-mentions", pattern: "menu" }],
		},
	],
};

const iterationMeta: IterationMeta = {
	suite: suite.suite,
	suiteVersion: 1,
	iteration: ITERATION,
	createdAt: "2026-11-04T00:00:00.000Z",
	harnessCommit: "3cf1ee6000000000000000000000000000000000",
	model: "claude-opus-5-5",
	effort: null,
	runs: 1,
	cases: ["c1", "c2"],
	arms: ["none", "ai", "emil-animate"],
	sources: suite.sources,
	localRefs: { ai: "3cf1ee6000000000000000000000000000000000" },
};

function meta(caseId: string, arm: string, over: Partial<RunMeta>): RunMeta {
	return {
		case: caseId,
		arm,
		run: 1,
		model: "claude-opus-5-5",
		effort: null,
		rc: 0,
		timedOut: false,
		secs: 1,
		startedAt: "2026-11-04T00:00:00.000Z",
		usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheCreationTokens: 0 },
		costUsd: null,
		numTurns: 1,
		skills: [],
		suiteVersion: 1,
		harnessCommit: iterationMeta.harnessCommit,
		...over,
	};
}

const usage = (outputTokens: number) => ({ inputTokens: 10, outputTokens, cacheReadTokens: 0, cacheCreationTokens: 0 });

function put(file: string, content: string | object): void {
	mkdirSync(dirname(file), { recursive: true });
	writeFileSync(file, typeof content === "string" ? content : JSON.stringify(content));
}

let root: string;
let iterDir: string;
const runDir = (c: string, arm: string, k = 1) => join(iterDir, c, arm, `run-${k}`);

/**
 * c1/none and c1/ai: complete runs with the same file changes; ai's text
 * carries identifying names. c1/emil-animate: timed out with meta.json only.
 * c2/ai: complete. c2/emil-animate: failed (no meta.json).
 */
function writeIteration(): void {
	put(join(iterDir, "iteration.json"), iterationMeta);
	put(join(iterDir, "suite.json"), suite);
	const changes = { added: ["new/a.html"], modified: ["index.html"], deleted: [] };
	for (const arm of ["none", "ai"]) {
		const dir = runDir("c1", arm);
		put(join(dir, "changes.json"), changes);
		put(join(dir, "workspace/keep.txt"), "keep\n");
		put(join(dir, "workspace/new/a.html"), "<p>new</p>\n");
		put(join(dir, "transcript.jsonl"), '{"secret":"awesome-interface"}\n');
		put(join(dir, "system-append.md"), "Skills in .skills/awesome-interface\n");
	}
	put(join(runDir("c1", "none"), "meta.json"), meta("c1", "none", { secs: 10, usage: usage(100), costUsd: 0.5 }));
	put(join(runDir("c1", "none"), "workspace/index.html"), '<div class="card">Title</div>\n');
	put(join(runDir("c1", "none"), "final.md"), "Fixed the card.\n");
	put(join(runDir("c1", "none"), "diff.patch"), "--- a/index.html\n+++ b/index.html\n");

	put(join(runDir("c1", "ai"), "meta.json"), meta("c1", "ai", { secs: 20, usage: usage(300), costUsd: 1.5 }));
	put(
		join(runDir("c1", "ai"), "workspace/index.html"),
		'<div class="card" style="display: none">animated Title</div>\n<!-- per .skills/awesome-interface/SKILL.md -->\n',
	);
	put(
		join(runDir("c1", "ai"), "final.md"),
		"Fixed the card in /tmp/skill-eval/demo-suite/iteration-3/c1/ai/run-1/index.html following awesome-interface (Emil Kowalski style, emilkowalski/skills animate).\n",
	);
	put(join(runDir("c1", "ai"), "diff.patch"), "+++ b/index.html\n+<!-- .skills/awesome-interface -->\n");

	put(
		join(runDir("c1", "emil-animate"), "meta.json"),
		meta("c1", "emil-animate", { rc: null, timedOut: true, secs: 900, usage: null, costUsd: null }),
	);

	put(join(runDir("c2", "ai"), "meta.json"), meta("c2", "ai", { secs: 30, usage: usage(200), costUsd: null }));
	put(join(runDir("c2", "ai"), "changes.json"), { added: [], modified: [], deleted: [] });
	put(join(runDir("c2", "ai"), "workspace/menu.html"), "<nav></nav>\n");
	put(join(runDir("c2", "ai"), "final.md"), "The menu now opens.\n");
	mkdirSync(join(runDir("c2", "emil-animate"), "workspace"), { recursive: true });
}

/** Writes fake PNGs; ai's 390-light overflows and logs an error. */
function stubRenderer(calls: string[] = []): Renderer {
	return async (req) => {
		calls.push(req.workspace);
		mkdirSync(req.outDir, { recursive: true });
		const isAi = req.workspace.includes("/ai/");
		const screens = req.schemes.flatMap((scheme) =>
			req.widths.map((width) => {
				const file = `index-${width}-${scheme}.png`;
				writeFileSync(join(req.outDir, file), "PNG");
				const bad = isAi && width === 390 && scheme === "light";
				return { width, scheme, file, overflowPx: bad ? 25 : 0, consoleErrors: bad ? ["boom"] : [] };
			}),
		);
		return { ok: true, screens, blockedRequests: [] };
	};
}

const c1Labels = () => assignLabels(["none", "ai", "emil-animate"], judgeSeed("c1", ITERATION, 1));

type Spec = Record<string, { exp: boolean[]; scores: number[] }>;

/** c1 run-1: ai best, then none, then emil-animate. */
const C1: Spec = {
	ai: { exp: [true, true], scores: [5, 4] },
	none: { exp: [true, false], scores: [3, 3] },
	"emil-animate": { exp: [false, false], scores: [1, 2] },
};

/** A label-keyed answer from an arm-keyed spec, for the arms present in `labels`. */
function answer(labels: Record<string, string>, spec: Spec, ranking: string[]): string {
	const labelOf = (arm: string) => Object.keys(labels).find((l) => labels[l] === arm);
	return JSON.stringify({
		labels: Object.entries(spec)
			.filter(([arm]) => labelOf(arm))
			.map(([arm, p]) => ({
				label: labelOf(arm),
				expectations: p.exp.map((pass, i) => ({ index: i + 1, pass, evidence: `files/index.html:${i + 1}` })),
				rubric: p.scores.map((score, i) => ({ index: i + 1, score, reason: "이유" })),
				summary: `${arm} 요약`,
			})),
		ranking: ranking.filter((arm) => labelOf(arm)).map((arm) => labelOf(arm)),
		rationale: "근거",
	});
}

/** A valid label-keyed answer for c1's first (shuffled) pass. */
const c1Answer = () => answer(c1Labels(), C1, ["ai", "none", "emil-animate"]);

/** Which arm (and run) wrote each label directory of a packet, recognised by its final.md. */
function packetArms(packetDir: string): { labels: Record<string, string>; run: number } {
	const labels: Record<string, string> = {};
	let run = 1;
	for (const label of readdirSync(packetDir).filter((n) => /^[A-Z]+$/.test(n))) {
		const final = readFileSync(join(packetDir, label, "final.md"), "utf8");
		if (final.includes("(run 2)")) run = 2;
		labels[label] = final.startsWith("Fixed the card in") ? "ai" : final.startsWith("Fixed the card") ? "none" : "emil-animate";
	}
	return { labels, run };
}

/**
 * A judge that reads who is behind each label from the packet and answers from
 * arm-keyed specs per run. `rank` orders the arms; by default the specs' order,
 * so both passes agree.
 */
function armJudge(
	specs: Record<number, Spec> = { 1: C1 },
	calls: JudgeRequest[] = [],
	rank: (labels: Record<string, string>, spec: Spec) => string[] = (_, spec) => Object.keys(spec),
): JudgeInvoker {
	return async (req) => {
		calls.push(req);
		const { labels, run } = packetArms(req.packetDir);
		return answer(labels, specs[run], rank(labels, specs[run]));
	};
}

/** Ranks the arms in label order: A first, whoever is behind it. */
const byPosition = (labels: Record<string, string>) => Object.keys(labels).sort().map((l) => labels[l]);

function stubJudge(answers: (string | Error)[], calls: JudgeRequest[] = []): JudgeInvoker {
	return async (req) => {
		calls.push(req);
		const next = answers[Math.min(calls.length - 1, answers.length - 1)];
		if (next instanceof Error) throw next;
		return next;
	};
}

function options(over: Partial<GradeOptions> = {}): GradeOptions {
	return {
		iterationDir: iterDir,
		judge: true,
		judgeModel: "gpt-6.1-sol",
		force: false,
		renderer: stubRenderer(),
		invokeJudge: armJudge(),
		log: () => {},
		now: "2026-11-04T01:00:00.000Z",
		...over,
	};
}

const readGrading = (dir: string) => JSON.parse(readFileSync(join(dir, "grading.json"), "utf8")) as RunGrading;
const byId = (g: RunGrading) => Object.fromEntries(g.checks.map((c) => [c.id, c.pass]));

beforeEach(() => {
	root = mkdtempSync(join(tmpdir(), "skill-eval-grade-test-"));
	iterDir = join(root, "demo-suite", `iteration-${ITERATION}`);
	writeIteration();
});

afterEach(() => {
	rmSync(root, { recursive: true, force: true });
});

describe("machine checks", () => {
	test("every check type passes or fails from changes.json, workspace/, and final.md", async () => {
		await gradeIteration(options({ judge: false }));
		assert.deepEqual(byId(readGrading(runDir("c1", "none"))), {
			"unchanged-ok": true,
			"unchanged-bad": false,
			"changed-ok": true,
			"changed-bad": false,
			"only-ok": true,
			"only-bad": false,
			"present-ok": true,
			"present-bad": false,
			"absent-ok": true,
			"absent-bad": false,
			"mentions-ok": true,
			"mentions-bad": false,
			"omits-ok": true,
			"omits-bad": false,
			render: true,
		});
		const ai = readGrading(runDir("c1", "ai"));
		const render = ai.checks.find((c) => c.id === "render")!;
		assert.equal(render.pass, false);
		assert.ok(render.detail.includes("390-light 25px"));
		assert.ok(render.detail.includes("boom"));
		assert.deepEqual(ai.screens.map((s) => s.path).sort(), [
			"screens/index-1280-dark.png",
			"screens/index-1280-light.png",
			"screens/index-390-dark.png",
			"screens/index-390-light.png",
			"screens/index-768-dark.png",
			"screens/index-768-light.png",
		]);
	});

	test("checks are null when inputs are missing or the run failed", async () => {
		await gradeIteration(options({ judge: false }));
		const timedOut = readGrading(runDir("c1", "emil-animate"));
		assert.equal(timedOut.checks.every((c) => c.pass === null), true);
		assert.equal(timedOut.checks.find((c) => c.id === "unchanged-ok")!.detail, "changes.json missing");
		assert.equal(timedOut.checks.find((c) => c.id === "mentions-ok")!.detail, "final.md missing");
		const failed = readGrading(runDir("c2", "emil-animate"));
		assert.deepEqual(failed.checks, [
			{ id: "mentions-menu", type: "final-mentions", pass: null, detail: "run failed: meta.json missing" },
		]);
	});

	test("render is null when the browser is unavailable, false when the entry is missing", async () => {
		const unavailable: Renderer = async () => ({ ok: false, error: "chromium did not start" });
		const def = suite.cases[0];
		const grading = await gradeRun(def, runDir("c1", "none"), unavailable);
		assert.equal(grading.checks.find((c) => c.id === "render")?.pass, null);
		assert.deepEqual(grading.screens, []);
		rmSync(join(runDir("c1", "none"), "workspace/index.html"));
		const missing = await gradeRun(def, runDir("c1", "none"), unavailable);
		assert.equal(missing.checks.find((c) => c.id === "render")?.pass, false);
	});
});

describe("blind judge", () => {
	test("the packet redacts names, omits transcripts and meta, and shuffles labels deterministically", async () => {
		const calls: JudgeRequest[] = [];
		let packetFiles: Record<string, string> = {};
		const judge = armJudge();
		const invoke: JudgeInvoker = async (req) => {
			if (!calls.length)
				packetFiles = Object.fromEntries(
					listFiles(req.packetDir).map((p) => [p, readFileSync(join(req.packetDir, p), "utf8")]),
				);
			return judge(req).finally(() => calls.push(req));
		};
		await gradeIteration(options({ invokeJudge: invoke }));
		assert.equal(calls.length, 2);
		const labels = c1Labels();
		assert.deepEqual(Object.keys(labels), ["A", "B", "C"]);
		assert.deepEqual(c1Labels(), labels);
		const judgement = JSON.parse(readFileSync(join(iterDir, "c1/judge.json"), "utf8")) as CaseJudgement;
		assert.deepEqual(judgement.runs[0].passes[0].labels, labels);
		assert.equal(judgement.runs[0].passes[0].seed, judgeSeed("c1", ITERATION, 1));

		const names = Object.keys(packetFiles);
		assert.ok(names.includes("case.md"));
		for (const label of Object.keys(labels)) {
			for (const f of ["final.md", "diff.patch", "changes.json", "checks.json"]) assert.ok(names.includes(`${label}/${f}`));
		}
		assert.equal(names.some((n) => /transcript|system-append|meta\.json/.test(n)), false);
		const all = Object.values(packetFiles).join("\n");
		for (const leak of ["awesome-interface", "emilkowalski", "Emil Kowalski", ".skills", "/tmp/skill-eval", "emil-animate"])
			assert.ok(!all.includes(leak));
		const aiLabel = Object.keys(labels).find((l) => labels[l] === "ai")!;
		assert.equal(
			packetFiles[`${aiLabel}/final.md`],
			"Fixed the card in [redacted]/index.html following [redacted] ([redacted] style, [redacted]/skills [redacted]).\n",
		);
		// Generic words and longer words stay: arm `none` is not a redaction term, `animated` is not `animate`.
		assert.ok(packetFiles[`${aiLabel}/files/index.html`].includes('style="display: none">animated Title'));
		assert.ok(names.includes(`${aiLabel}/files/new/a.html`));
		assert.ok(names.includes(`${aiLabel}/screens/index-390-light.png`));
		// 12 screens > 8: two per rendered label (390 light, 1280 dark).
		assert.deepEqual(
			calls[0].images.map((p) => p.slice(calls[0].packetDir.length + 1)),
			Object.keys(labels)
				.filter((l) => labels[l] !== "emil-animate")
				.flatMap((l) => [`${l}/screens/index-390-light.png`, `${l}/screens/index-1280-dark.png`]),
		);
	});

	test("each hidden instruction path gets its own alias, the same in every file, label, and pass", async () => {
		const instructions = ["AGENTS.md", "docs/agents/testing.md"];
		put(join(iterDir, "suite.json"), { ...suite, arms: { ...suite.arms, ai: { ...suite.arms.ai, instructions } } });
		const texts: Record<string, string> = { "AGENTS.md": "# agents guide\n", "docs/agents/testing.md": "# testing guide\n" };
		const edit = (arm: string, paths: string[]) => {
			put(join(runDir("c1", arm), "changes.json"), { added: [], modified: paths, deleted: [] });
			for (const p of paths) put(join(runDir("c1", arm), "workspace", p), texts[p]);
			put(join(runDir("c1", arm), "diff.patch"), paths.map((p) => `--- a/${p}\n+++ b/${p}\n`).join(""));
		};
		edit("ai", instructions);
		edit("none", ["AGENTS.md"]);
		const packets: { labels: Record<string, string>; files: Record<string, string> }[] = [];
		const judge = armJudge();
		await gradeIteration(
			options({
				invokeJudge: (req) => {
					packets.push({
						labels: packetArms(req.packetDir).labels,
						files: Object.fromEntries(listFiles(req.packetDir).map((p) => [p, readFileSync(join(req.packetDir, p), "utf8")])),
					});
					return judge(req);
				},
			}),
		);
		assert.equal(packets.length, 2);
		/** Per arm: the packet path holding each instruction file's text, and what changes.json and diff.patch call it. */
		const seen = packets.flatMap(({ labels, files }) =>
			["ai", "none"].map((arm) => {
				const label = Object.keys(labels).find((l) => labels[l] === arm)!;
				const prefix = `${label}/files/`;
				const aliasOf = Object.fromEntries(
					Object.entries(files)
						.filter(([p]) => p.startsWith(prefix))
						.flatMap(([p, text]) => instructions.filter((i) => text === texts[i]).map((i) => [i, p.slice(prefix.length)])),
				);
				const changes = JSON.parse(files[`${label}/changes.json`]) as { modified: string[] };
				return { arm, aliasOf, modified: changes.modified, diff: files[`${label}/diff.patch`] };
			}),
		);
		const ai = seen.find((s) => s.arm === "ai")!;
		assert.deepEqual(Object.keys(ai.aliasOf).sort(), instructions);
		const [agents, testing] = instructions.map((i) => ai.aliasOf[i]);
		assert.notEqual(agents, testing);
		for (const s of seen) {
			const paths = s.arm === "ai" ? instructions : ["AGENTS.md"];
			assert.deepEqual(s.aliasOf, Object.fromEntries(paths.map((i) => [i, ai.aliasOf[i]])));
			assert.deepEqual(s.modified, paths.map((i) => ai.aliasOf[i]));
			assert.equal(s.diff, paths.map((i) => `--- a/${ai.aliasOf[i]}\n+++ b/${ai.aliasOf[i]}\n`).join(""));
		}
		const all = packets.flatMap((p) => [...Object.keys(p.files), ...Object.values(p.files)]).join("\n");
		for (const leak of instructions) assert.ok(!all.includes(leak), leak);
	});

	test("two files whose names redact alike both reach the packet under distinct names", async () => {
		const paths = ["skills/animate/SKILL.md", "skills/awesome-interface/SKILL.md"];
		put(join(runDir("c1", "ai"), "changes.json"), { added: [], modified: paths, deleted: [] });
		paths.forEach((p, i) => put(join(runDir("c1", "ai"), "workspace", p), `# body ${i}\n`));
		const copies: string[][] = [];
		const judge = armJudge();
		await gradeIteration(
			options({
				invokeJudge: (req) => {
					const label = Object.entries(packetArms(req.packetDir).labels).find(([, arm]) => arm === "ai")![0];
					const files = listFiles(join(req.packetDir, label, "files"));
					copies.push(files.map((f) => `${f}=${readFileSync(join(req.packetDir, label, "files", f), "utf8").trim()}`).sort());
					return judge(req);
				},
			}),
		);
		assert.deepEqual(copies[0], ["skills/[redacted]/SKILL.md=# body 0", "skills/[redacted]/SKILL.md~2=# body 1"]);
	});

	test("label seeds differ across cases, iterations, and runs", () => {
		const orders = new Set(
			["c1", "c2", "c3", "c4", "c5", "c6"].map((id) => JSON.stringify(assignLabels(["x", "y", "z"], judgeSeed(id, 1, 1)))),
		);
		assert.ok(orders.size > 1);
		assert.notEqual(judgeSeed("c1", 1, 1), judgeSeed("c1", 2, 1));
		assert.notEqual(judgeSeed("c1", 1, 1), judgeSeed("c1", 1, 2));
	});

	test("each packet is judged twice, the second time with the labels reversed", async () => {
		const calls: JudgeRequest[] = [];
		const seen: Record<string, string>[] = [];
		const judge = armJudge(undefined, calls);
		await gradeIteration(
			options({
				invokeJudge: (req) => {
					seen.push(packetArms(req.packetDir).labels);
					return judge(req);
				},
			}),
		);
		assert.equal(calls.length, 2);
		const j = JSON.parse(readFileSync(join(iterDir, "c1/judge.json"), "utf8")) as CaseJudgement;
		assert.equal(j.version, 2);
		assert.equal(j.passes, 2);
		assert.equal(j.runs.length, 1);
		const [first, second] = j.runs[0].passes;
		assert.deepEqual([first.order, second.order], ["shuffled", "reversed"]);
		assert.equal(second.seed, first.seed);
		assert.deepEqual(Object.values(second.labels), Object.values(first.labels).reverse());
		assert.deepEqual(Object.keys(second.labels), ["A", "B", "C"]);
		assert.deepEqual(first.ranking, ["ai", "none", "emil-animate"]);
		assert.deepEqual(second.ranking, first.ranking);
		assert.equal(j.runs[0].rankingsAgree, true);
		// The same packet: only the label directories moved.
		assert.deepEqual(seen, [first.labels, second.labels]);
	});

	test("a comparison whose two judgements disagree counts as a tie", async () => {
		const { benchmark } = await gradeIteration(options({ invokeJudge: armJudge(undefined, [], byPosition) }));
		const j = JSON.parse(readFileSync(join(iterDir, "c1/judge.json"), "utf8")) as CaseJudgement;
		assert.equal(j.runs[0].rankingsAgree, false);
		const row = benchmark.comparisons.find((c) => c.case === "c1" && c.other === "none")!;
		assert.deepEqual(row.runs.map((r) => r.result), ["tie"]);
		assert.deepEqual([...row.runs[0].passes].sort(), ["loss", "win"]);
		assert.deepEqual([row.wins, row.losses, row.ties], [0, 0, 1]);
		const summary = benchmark.comparisonSummary.find((c) => c.other === "none")!;
		assert.deepEqual([summary.wins, summary.losses, summary.ties], [0, 0, 1]);
		assert.equal(benchmark.perArm.find((a) => a.arm === "ai")!.firstPlaces, 0);
		const md = readFileSync(join(iterDir, "benchmark.md"), "utf8");
		assert.ok(md.includes("run-1 무(판정 불일치)"));
		assert.ok(md.includes("run-1 순위 불일치"));
	});

	test("--judge-passes 1 judges each packet once", async () => {
		const calls: JudgeRequest[] = [];
		const { benchmark } = await gradeIteration(options({ judgePasses: 1, invokeJudge: armJudge(undefined, calls) }));
		assert.equal(calls.length, 1);
		const j = JSON.parse(readFileSync(join(iterDir, "c1/judge.json"), "utf8")) as CaseJudgement;
		assert.equal(j.passes, 1);
		assert.equal(j.runs[0].passes.length, 1);
		assert.equal(j.runs[0].rankingsAgree, null);
		assert.equal(benchmark.comparisons[0].runs[0].result, "win");
	});

	test("a judge.json without a version is one pass over run 1", async () => {
		const labels = c1Labels();
		const legacy = {
			case: "c1",
			judgeModel: "old-judge",
			seed: 7,
			labels,
			ranking: ["ai", "none", "emil-animate"],
			perArm: Object.fromEntries(
				Object.entries(C1).map(([arm, p]) => [
					arm,
					{
						expectations: p.exp.map((pass, i) => ({ text: suite.cases[0].expectations[i], pass, evidence: "e" })),
						rubric: p.scores.map((score, i) => ({ criterion: suite.cases[0].rubric[i], score, reason: "r" })),
						summary: "s",
					},
				]),
			),
			rationale: "r",
		};
		put(join(iterDir, "c1", "judge.json"), legacy);
		const calls: JudgeRequest[] = [];
		const kept = await gradeIteration(options({ judge: false, invokeJudge: armJudge(undefined, calls) }));
		assert.equal(calls.length, 0);
		assert.deepEqual(kept.reusedJudgements, ["c1"]);
		assert.deepEqual(kept.benchmark.comparisons[0].runs, [{ run: 1, rubricDiff: 1.5, passes: ["win"], result: "win" }]);
		assert.deepEqual(kept.benchmark.judgeModels, ["old-judge"]);
		// One pass is fewer than the two asked for, so a judging run judges again.
		const again = await gradeIteration(options({ invokeJudge: armJudge(undefined, calls) }));
		assert.equal(calls.length, 2);
		assert.deepEqual(again.judged, ["c1"]);
		assert.equal((JSON.parse(readFileSync(join(iterDir, "c1/judge.json"), "utf8")) as CaseJudgement).version, 2);
	});

	test("the label-keyed answer is mapped back to arms", async () => {
		await gradeIteration(options());
		const j = JSON.parse(readFileSync(join(iterDir, "c1/judge.json"), "utf8")) as CaseJudgement;
		const pass = j.runs[0].passes[0];
		assert.deepEqual(pass.ranking, ["ai", "none", "emil-animate"]);
		assert.equal(j.judgeModel, "gpt-6.1-sol");
		assert.deepEqual(pass.perArm.ai.rubric, [
			{ criterion: "Visual quality", score: 5, reason: "이유" },
			{ criterion: "Scope discipline", score: 4, reason: "이유" },
		]);
		assert.deepEqual(pass.perArm.none.expectations.map((e) => [e.text, e.pass]), [
			["The card fits a phone screen.", true],
			["The card keeps its title.", false],
		]);
		assert.equal(pass.perArm["emil-animate"].summary, "emil-animate 요약");
		// c2 has one judgeable arm: no judge call, no file.
		assert.equal(existsSync(join(iterDir, "c2/judge.json")), false);
	});

	test("a schema mismatch is retried once", async () => {
		const calls: JudgeRequest[] = [];
		await gradeIteration(options({ judgePasses: 1, invokeJudge: stubJudge(["not json", c1Answer()], calls) }));
		assert.equal(calls.length, 2);
		assert.equal(existsSync(join(iterDir, "c1/judge.json")), true);
		assert.equal(existsSync(join(iterDir, "c1/judge.error.json")), false);
	});

	test("two mismatches leave judge.error.json and grading continues", async () => {
		const calls: JudgeRequest[] = [];
		const wrong = JSON.stringify({ labels: [], ranking: [], rationale: "x" });
		const summary = await gradeIteration(options({ judgePasses: 1, invokeJudge: stubJudge(["not json", wrong], calls) }));
		assert.equal(calls.length, 2);
		assert.equal(existsSync(join(iterDir, "c1/judge.json")), false);
		const error = JSON.parse(readFileSync(join(iterDir, "c1/judge.error.json"), "utf8"));
		assert.deepEqual(error.attempts.map((a: { raw: string }) => a.raw), ["not json", wrong]);
		assert.ok(error.attempts[1].error.includes("labels must cover"));
		assert.deepEqual(summary.judgeErrors, ["c1"]);
		assert.ok(readFileSync(join(iterDir, "benchmark.md"), "utf8").includes("판정 없음: 판정 오류"));
	});

	test("codex arguments keep the read-only boundary and attach images before the prompt", () => {
		const args = buildJudgeArgs({
			packetDir: "/p",
			model: "gpt-6.1-sol",
			schemaFile: "/s.json",
			outputFile: "/o.json",
			images: ["/p/A/x.png", "/p/B/y.png"],
		});
		assert.deepEqual(args.slice(0, 3), ["exec", "--sandbox", "read-only"]);
		assert.ok(args.includes('approval_policy="never"'));
		assert.ok(args.includes('model_reasoning_effort="high"'));
		for (const flag of ["--skip-git-repo-check", "--ephemeral", "--ignore-user-config", "--ignore-rules"])
			assert.ok(args.includes(flag));
		assert.ok(!args.includes("--dangerously-bypass-approvals-and-sandbox"));
		assert.deepEqual(args.slice(-7), ["-i", "/p/A/x.png", "-i", "/p/B/y.png", "-o", "/o.json", "-"]);
	});

	test("redaction terms come from the suite", () => {
		const terms = redactionTerms(suite);
		assert.ok(terms.includes("emil-animate"));
		const ablation = { ...suite, arms: { ...suite.arms, full: { skills: [], instructions: ["docs/agents/testing.md"] } } };
		assert.equal(makeRedactor(redactionTerms(ablation), pathAliases(ablation))("per docs/agents/testing.md"), "per [redacted-path-1]");
		assert.ok(terms.includes("animate"));
		assert.ok(!terms.includes("none"));
		assert.ok(!terms.includes("ai"));
		const redact = makeRedactor(terms);
		// A plain-word skill name is hidden only where it names a skill; code identifiers survive.
		assert.equal(
			redact("animate animated emil-animate element.animate(k)"),
			"animate animated [redacted] element.animate(k)",
		);
		assert.equal(
			redact("the animate skill, skills/animate, `Animate` 스킬, skill: animate"),
			"the [redacted] skill, skills/[redacted], `[redacted]` 스킬, skill: [redacted]",
		);
		const withPrototype = makeRedactor([...terms, "prototype"]);
		assert.equal(
			withPrototype("Object.prototype.toString; .skills/prototype/SKILL.md"),
			"Object.prototype.toString; [redacted]/[redacted]/SKILL.md",
		);
	});

	test("a malformed answer is an error result, not an exception", () => {
		const def = suite.cases[0];
		const packet = { labels: { A: "none", B: "ai" } };
		const raw = JSON.stringify({
			labels: [
				{ label: "A", expectations: [null], rubric: [null], summary: "s" },
				{ label: "B", expectations: null, rubric: [], summary: "s" },
			],
			ranking: ["A", "B"],
			rationale: "r",
		});
		const result = parseJudgeAnswer(raw, def, packet);
		assert.equal(result.ok, false);
	});
});

describe("reuse and --force", () => {
	test("existing grading.json and judge.json are reused unless --force", async () => {
		await gradeIteration(options());
		const sentinelGrading = { checks: [], screens: [] };
		put(join(runDir("c1", "none"), "grading.json"), sentinelGrading);
		const renders: string[] = [];
		const calls: JudgeRequest[] = [];
		const again = await gradeIteration(options({ renderer: stubRenderer(renders), invokeJudge: armJudge(undefined, calls) }));
		assert.deepEqual(renders, []);
		assert.deepEqual(calls, []);
		assert.equal(again.reusedGradings, 5);
		assert.deepEqual(again.reusedJudgements, ["c1"]);
		assert.deepEqual(readGrading(runDir("c1", "none")), sentinelGrading);

		const forced = await gradeIteration(
			options({ force: true, renderer: stubRenderer(renders), invokeJudge: armJudge(undefined, calls) }),
		);
		assert.equal(forced.graded, 5);
		assert.deepEqual(forced.judged, ["c1"]);
		assert.equal(renders.length, 2);
		assert.equal(calls.length, 2);
		assert.equal(readGrading(runDir("c1", "none")).checks.length, 15);
	});

	test("--no-judge with --force keeps an existing judge.json in the benchmark", async () => {
		await gradeIteration(options());
		const calls: JudgeRequest[] = [];
		const summary = await gradeIteration(options({ judge: false, force: true, invokeJudge: stubJudge([], calls) }));
		assert.deepEqual(calls, []);
		assert.equal(summary.benchmark.perCase.find((c) => c.case === "c1")!.judged, true);
	});

	test("the report describes the judge calls the stored judgements made, and none when nothing was judged", async () => {
		const judgeLine = (b: Benchmark) => b.limitations.filter((l) => l.startsWith("판정자:"));
		const fresh = await gradeIteration(options({ judge: false }));
		assert.deepEqual(judgeLine(fresh.benchmark), ["판정자: 판정한 packet이 없습니다. 판정 기반 수치와 비교 결론은 비어 있습니다."]);
		const md = readFileSync(join(iterDir, "benchmark.md"), "utf8");
		assert.ok(md.includes("- 판정자: 판정한 packet이 없습니다."), md);
		assert.ok(!md.includes("packet마다 두 번 판정했습니다"), md);
		assert.ok(md.includes("판정은 하지 않았습니다"), md);
		// A second run of c1 makes the packet count (c1 run 1 and run 2) differ from the judged case count (c1).
		for (const arm of ["none", "ai"]) {
			const dir = runDir("c1", arm, 2);
			put(join(dir, "meta.json"), meta("c1", arm, { run: 2 }));
			put(join(dir, "changes.json"), { added: [], modified: [], deleted: [] });
			put(join(dir, "final.md"), `${arm === "ai" ? "Fixed the card in place" : "Fixed the card"} (run 2).\n`);
		}
		const run2: Spec = { none: { exp: [true, true], scores: [4, 4] }, ai: { exp: [true, false], scores: [3, 3] } };
		await gradeIteration(options({ judgePasses: 1, invokeJudge: armJudge({ 1: C1, 2: run2 }) }));
		const once = await gradeIteration(options({ judge: false }));
		assert.match(judgeLine(once.benchmark)[0], /packet을 한 번만 판정했으므로/);
		assert.equal(once.benchmark.perCase.filter((c) => c.judged).length, 1);
		assert.ok(once.benchmark.limitations[0].includes("판정한 packet 2개는"), once.benchmark.limitations[0]);
	});
});

describe("benchmark", () => {
	test("aggregates match hand-computed values", async () => {
		const { benchmark } = await gradeIteration(options());
		const written = JSON.parse(readFileSync(join(iterDir, "benchmark.json"), "utf8")) as Benchmark;
		assert.deepEqual(written, benchmark);
		const arm = (key: string) => benchmark.perArm.find((a) => a.arm === key)!;
		assert.deepEqual(benchmark.perArm.map((a) => a.arm), ["none", "ai", "emil-animate"]);
		const unmeasured = { expectations: null, rubricMean: null, checks: null, meanRank: null };
		// Two agreeing passes count every expectation twice.
		assert.deepEqual(arm("none"), {
			arm: "none",
			cases: 1,
			judgedCases: 1,
			expectations: { passed: 2, total: 4, rate: 0.5 },
			rubricMean: 3,
			// 7 file checks + render pass; 7 file checks fail.
			checks: { passed: 8, total: 15, rate: 8 / 15, nulls: 0 },
			firstPlaces: 0,
			meanRank: 2,
			meanSecs: 10,
			meanOutputTokens: 100,
			costUsd: 0.5,
			runs: 1,
			failed: 0,
			timedOut: 0,
			byRun: [{ run: 1, expectations: { passed: 2, total: 4, rate: 0.5 }, rubricMean: 3, checks: { passed: 8, total: 15, rate: 8 / 15 }, meanRank: 2 }],
			spread: unmeasured,
		});
		assert.deepEqual(arm("ai"), {
			arm: "ai",
			cases: 2,
			judgedCases: 1,
			expectations: { passed: 4, total: 4, rate: 1 },
			rubricMean: 4.5,
			// c1: 7 file checks pass, render fails; c2: mentions-menu passes.
			checks: { passed: 8, total: 16, rate: 0.5, nulls: 0 },
			firstPlaces: 1,
			meanRank: 1,
			meanSecs: 25,
			meanOutputTokens: 250,
			costUsd: 1.5,
			runs: 2,
			failed: 0,
			timedOut: 0,
			byRun: [{ run: 1, expectations: { passed: 4, total: 4, rate: 1 }, rubricMean: 4.5, checks: { passed: 8, total: 16, rate: 0.5 }, meanRank: 1 }],
			spread: unmeasured,
		});
		assert.deepEqual(arm("emil-animate"), {
			arm: "emil-animate",
			cases: 2,
			judgedCases: 1,
			expectations: { passed: 0, total: 4, rate: 0 },
			rubricMean: 1.5,
			checks: { passed: 0, total: 0, rate: null, nulls: 16 },
			firstPlaces: 0,
			meanRank: 3,
			meanSecs: 900,
			meanOutputTokens: null,
			costUsd: null,
			runs: 2,
			failed: 1,
			timedOut: 1,
			byRun: [{ run: 1, expectations: { passed: 0, total: 4, rate: 0 }, rubricMean: 1.5, checks: { passed: 0, total: 0, rate: null }, meanRank: 3 }],
			spread: unmeasured,
		});
		assert.deepEqual(benchmark.focusArms, ["ai"]);
		const won = (rubricDiff: number) => ({
			runs: [{ run: 1, rubricDiff, passes: ["win", "win"], result: "win" }],
			rubricDiff,
			spread: null,
			wins: 1,
			losses: 0,
			ties: 0,
			conclusion: "unmeasured",
		});
		assert.deepEqual(benchmark.comparisons, [
			{ case: "c1", focus: "ai", other: "none", ...won(1.5) },
			{ case: "c1", focus: "ai", other: "emil-animate", ...won(3) },
			{ case: "c2", focus: "ai", other: "emil-animate", runs: [], rubricDiff: null, spread: null, wins: 0, losses: 0, ties: 0, conclusion: null },
		]);
		const summarized = (other: string, meanRubricDiff: number) => ({
			focus: "ai",
			other,
			cases: 1,
			comparisons: 1,
			wins: 1,
			losses: 0,
			ties: 0,
			meanRubricDiff,
			repeated: null,
			spread: null,
			conclusion: "unmeasured",
		});
		assert.deepEqual(benchmark.comparisonSummary, [summarized("none", 1.5), summarized("emil-animate", 3)]);
		const c2 = benchmark.perCase.find((c) => c.case === "c2")!;
		assert.equal(c2.judged, false);
		assert.deepEqual(c2.arms.map((a) => [a.arm, a.rubricMean, a.rank, a.checks]), [
			["ai", null, null, { passed: 1, evaluated: 1 }],
			["emil-animate", null, null, { passed: 0, evaluated: 0 }],
		]);
	});

	test("benchmark.md and viewer.html are written with Korean labels and inlined data", async () => {
		await gradeIteration(options());
		const md = readFileSync(join(iterDir, "benchmark.md"), "utf8");
		assert.ok(md.includes("# 스킬 비교 벤치마크: demo-suite iteration 3"));
		assert.ok(md.includes(`emil \`https://github.com/emilkowalski/skills\` @ \`${EMIL_COMMIT}\``));
		assert.ok(md.includes("판정 모델: `gpt-6.1-sol`"));
		assert.ok(md.includes("자동 트리거 미측정"));
		assert.ok(
			md.includes(
				"| `ai` | 2 | 1 | 100% (4/4) [편차 미측정] | 4.50 [편차 미측정] | 50% (8/16) [편차 미측정] | 0 | 1 | 1.00 [편차 미측정] | 25.0 | 250 | 1.50 | 0 | 0 |",
			),
			md,
		);
		assert.ok(md.includes("| `c1` | `emil-animate` | +3.00 | 편차 미측정 | run-1 승 | 편차 미측정 |"), md);
		assert.ok(md.includes("| `c2` | `emil-animate` | 판정 없음 | 판정 없음 | 판정 없음 | 판정 없음 |"));
		assert.ok(md.includes("| `emil-animate` | 1 | 1 | 1 | 0 | 0 | +3.00 | 없음 | – | 편차 미측정 | 편차 미측정 |"), md);
		assert.ok(md.includes("판정: packet마다 2회"));
		assert.ok(md.includes("### `c2`: Menu (판정 없음)"));
		const html = readFileSync(join(iterDir, "viewer.html"), "utf8");
		assert.ok(!html.includes("/*__DATA__*/"));
		assert.doesNotMatch(html, /<(?:link|script)[^>]+(?:href|src)=["']https?:/);
		const data = JSON.parse(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/.exec(html)![1]);
		assert.deepEqual(data.cases.map((c: { id: string }) => c.id), ["c1", "c2"]);
		assert.match(data.cases[0].arms[1].runs[0].grading.screens[0].path, /^screens\//);
	});
});

describe("repeated runs", () => {
	/** c1 run-2 for none and ai, with scores that swap the order of run 1. */
	function addRun2(): void {
		for (const arm of ["none", "ai"]) {
			const dir = runDir("c1", arm, 2);
			put(join(dir, "meta.json"), meta("c1", arm, { run: 2, secs: 5, usage: usage(10) }));
			put(join(dir, "changes.json"), { added: [], modified: [], deleted: [] });
			put(join(dir, "final.md"), `${arm === "ai" ? "Fixed the card in place" : "Fixed the card"} (run 2).\n`);
		}
	}
	const RUN2: Spec = { none: { exp: [true, true], scores: [4, 4] }, ai: { exp: [true, false], scores: [3, 3] } };

	test("each run index is judged as its own packet, and ranges and conclusions come from the runs", async () => {
		addRun2();
		const calls: JudgeRequest[] = [];
		const { benchmark } = await gradeIteration(options({ invokeJudge: armJudge({ 1: C1, 2: RUN2 }, calls) }));
		// Run 1: three arms, two passes; run 2: emil-animate has no run-2, so two arms, two passes.
		assert.equal(calls.length, 4);
		const j = JSON.parse(readFileSync(join(iterDir, "c1/judge.json"), "utf8")) as CaseJudgement;
		assert.deepEqual(j.runs.map((r) => [r.run, r.passes.length, Object.keys(r.passes[0].labels).length]), [
			[1, 2, 3],
			[2, 2, 2],
		]);
		assert.notEqual(j.runs[0].passes[0].seed, j.runs[1].passes[0].seed);
		const ai = benchmark.perArm.find((a) => a.arm === "ai")!;
		assert.equal(ai.rubricMean, 3.75);
		assert.deepEqual(ai.spread.rubricMean, { min: 3, max: 4.5 });
		const none = benchmark.comparisons.find((c) => c.case === "c1" && c.other === "none")!;
		assert.deepEqual(none.runs.map((r) => [r.run, r.rubricDiff, r.result]), [
			[1, 1.5, "win"],
			[2, -1, "loss"],
		]);
		assert.equal(none.rubricDiff, 0.25);
		assert.equal(none.spread, 1.5);
		assert.equal(none.conclusion, "inconclusive");
		const emil = benchmark.comparisons.find((c) => c.case === "c1" && c.other === "emil-animate")!;
		assert.equal(emil.conclusion, "unmeasured");
		const md = readFileSync(join(iterDir, "benchmark.md"), "utf8");
		assert.ok(md.includes("3.75 [3.00~4.50]"), md);
		assert.ok(md.includes("| `c1` | `none` | +0.25 | 1.50 | run-1 승 · run-2 패 | 결론 보류 |"), md);
		assert.ok(md.includes("| `c1` | `emil-animate` | +3.00 | 편차 미측정 | run-1 승 | 편차 미측정 |"), md);
	});

	test("a clear difference beyond the run-to-run range is a conclusion", async () => {
		addRun2();
		const better: Spec = { ai: { exp: [true, true], scores: [5, 5] }, none: { exp: [true, false], scores: [3, 2] } };
		const { benchmark } = await gradeIteration(options({ invokeJudge: armJudge({ 1: C1, 2: better }) }));
		const none = benchmark.comparisons.find((c) => c.case === "c1" && c.other === "none")!;
		// Diffs 1.5 and 2.5 (mean 2); ranges ai 4.5~5, none 2.5~3: 2 > 0.5.
		assert.equal(none.conclusion, "higher");
		assert.ok(readFileSync(join(iterDir, "benchmark.md"), "utf8").includes("`ai` 우세"));
	});

	/** Adds `none` to c2 and gives c2's ai and none a run at each of `ks`, told apart by final.md like c1's. */
	function c2WithNone(...ks: number[]): void {
		put(join(iterDir, "suite.json"), { ...suite, cases: [suite.cases[0], { ...suite.cases[1], arms: ["none", "ai", "emil-animate"] }] });
		for (const k of ks)
			for (const arm of ["none", "ai"]) {
				const dir = runDir("c2", arm, k);
				put(join(dir, "meta.json"), meta("c2", arm, { run: k }));
				put(join(dir, "changes.json"), { added: [], modified: [], deleted: [] });
				put(join(dir, "final.md"), `${arm === "ai" ? "Fixed the card in the menu" : "Fixed the card"}${k === 2 ? " (run 2)" : ""}.\n`);
			}
	}

	/** Answers from specs per case and run; the case is recognised by its title in case.md. */
	function caseJudge(specs: Record<string, Record<number, Spec>>): JudgeInvoker {
		return async (req) => {
			const title = readFileSync(join(req.packetDir, "case.md"), "utf8").split("\n")[0];
			const id = suite.cases.find((c) => title === `# ${c.title}`)!.id;
			const { labels, run } = packetArms(req.packetDir);
			return answer(labels, specs[id][run], Object.keys(specs[id][run]));
		};
	}

	const c1By = (ai: number, none: number): Spec => ({
		ai: { exp: [true, true], scores: [ai, ai] },
		none: { exp: [true, false], scores: [none, none] },
		"emil-animate": { exp: [false, false], scores: [1, 1] },
	});
	const c2By = (ai: number, none: number): Spec => ({ ai: { exp: [true], scores: [ai] }, none: { exp: [true], scores: [none] } });

	test("an arm's per-run range comes from the cases judged at every run, not from cases present at only some", async () => {
		// c1's ai scores 2 at runs 1 and 2; c2's ai scores 5 at run 1 only. Pooled, run 1 would read 3 and run 2 read 2.
		addRun2();
		c2WithNone(1);
		const { benchmark } = await gradeIteration(
			options({ invokeJudge: caseJudge({ c1: { 1: c1By(2, 1), 2: c1By(2, 1) }, c2: { 1: c2By(5, 4) } }) }),
		);
		const ai = benchmark.perArm.find((a) => a.arm === "ai")!;
		assert.equal(ai.rubricMean, 2.6);
		assert.deepEqual(ai.spread.rubricMean, { min: 2, max: 2 });
		assert.deepEqual(ai.spread.expectations, { min: 1, max: 1 });
	});
	test("the summary range comes from the cases judged at every compared run, not from cases present at only some", async () => {
		// c1 is judged at runs 1 and 2 (2 against 1 both times); c2 only at run 1 (5 against 4).
		addRun2();
		c2WithNone(1);
		const { benchmark } = await gradeIteration(
			options({ invokeJudge: caseJudge({ c1: { 1: c1By(2, 1), 2: c1By(2, 1) }, c2: { 1: c2By(5, 4) } }) }),
		);
		const summary = benchmark.comparisonSummary.find((s) => s.focus === "ai" && s.other === "none")!;
		assert.equal(summary.cases, 2);
		assert.equal(summary.comparisons, 3);
		assert.equal(summary.meanRubricDiff, 1);
		assert.equal(summary.spread, 0);
		assert.equal(summary.conclusion, "higher");
		assert.deepEqual(summary.repeated, { cases: 1, runs: [1, 2], rubricDiff: 1 });
		const md = readFileSync(join(iterDir, "benchmark.md"), "utf8");
		assert.ok(md.includes("| `none` | 2 | 3 | 3 | 0 | 0 | +1.00 | 1개 (run 1, 2) | +1.00 | 0.00 | `ai` 우세 |"), md);
	});

	test("with no case judged at every compared run, the summary range is unmeasured", async () => {
		// c1 is judged at run 1 only, c2 at run 2 only.
		c2WithNone(2);
		const { benchmark } = await gradeIteration(
			options({ invokeJudge: caseJudge({ c1: { 1: { ...C1 } }, c2: { 2: c2By(5, 4) } }) }),
		);
		const summary = benchmark.comparisonSummary.find((s) => s.focus === "ai" && s.other === "none")!;
		assert.equal(summary.comparisons, 2);
		assert.equal(summary.spread, null);
		assert.equal(summary.conclusion, "unmeasured");
		assert.equal(summary.repeated, null);
		const md = readFileSync(join(iterDir, "benchmark.md"), "utf8");
		assert.ok(md.includes("| `none` | 2 | 2 | 2 | 0 | 0 | +1.25 | 없음 | – | 편차 미측정 | 편차 미측정 |"), md);
	});
});

describe("reads", () => {
	test("benchmark.md lists what each run read, the skill files besides SKILL.md, and contamination signals", async () => {
		const reads: RunReads = {
			files: ["index.html", ".skills/awesome-interface/SKILL.md", ".skills/awesome-interface/references/motion.md"],
			skillFiles: [".skills/awesome-interface/references/motion.md"],
			signals: [{ kind: "history", tool: "Bash", detail: "git log -3" }],
		};
		const aiMeta = JSON.parse(readFileSync(join(runDir("c1", "ai"), "meta.json"), "utf8")) as RunMeta;
		put(join(runDir("c1", "ai"), "meta.json"), { ...aiMeta, skills: [{ name: "awesome-interface", source: "local", commit: "x", path: "skills/awesome-interface", sha256: "y" }], reads });
		const { benchmark } = await gradeIteration(options({ judge: false }));
		const row = benchmark.reads.find((r) => r.case === "c1" && r.arm === "ai")!;
		assert.equal(row.files, 3);
		assert.deepEqual(row.skillFiles, [".skills/awesome-interface/references/motion.md"]);
		assert.equal(benchmark.reads.find((r) => r.case === "c1" && r.arm === "none")!.recorded, false);
		const md = readFileSync(join(iterDir, "benchmark.md"), "utf8");
		assert.ok(md.includes("## 실행이 읽은 파일"));
		assert.ok(md.includes("SKILL.md 본문은"));
		assert.ok(md.includes("| `c1` | `ai` | 1 | 3 | `.skills/awesome-interface/references/motion.md` | git 이력 조회: `git log -3` |"), md);
		assert.ok(md.includes("| `c1` | `none` | 1 | 미기록 | 미기록 | 미기록 |"), md);
		assert.ok(md.includes("오염 신호: run 1개"), md);
	});
});

describe("cli", () => {
	test("parses the contract flags", () => {
		assert.deepEqual(parseGradeArgs(["--iteration-dir", "/x", "--case", "a,b", "--no-judge", "--judge-model", "m", "--force"]), {
			iterationDir: "/x",
			cases: ["a", "b"],
			judge: false,
			judgeModel: "m",
			judgePasses: 2,
			force: true,
		});
		assert.equal((parseGradeArgs(["--iteration-dir", "/x", "--judge-passes", "1"]) as GradeOptions).judgePasses, 1);
		assert.throws(() => parseGradeArgs(["--iteration-dir", "/x", "--judge-passes", "3"]), { message: /--judge-passes/ });
		assert.throws(() => parseGradeArgs([]), { message: /--iteration-dir is required/ });
		assert.throws(() => parseGradeArgs(["--iteration-dir", "/x", "--bogus"]), { message: /unknown argument/ });
	});

	test("--case limits grading to the named cases", async () => {
		const summary = await gradeIteration(options({ cases: ["c2"], judge: false }));
		assert.equal(summary.graded, 2);
		assert.equal(existsSync(join(runDir("c1", "none"), "grading.json")), false);
		assert.ok(readdirSync(iterDir).includes("viewer.html"));
	});
});
