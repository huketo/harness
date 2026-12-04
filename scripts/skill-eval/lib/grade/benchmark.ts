/**
 * Iteration-wide aggregation: `benchmark.json` (numbers) and `benchmark.md`
 * (the Korean report a person reads to decide what to take from upstream).
 * Nothing here invents a score: a case without a judgement contributes no
 * judged numbers.
 *
 * Repetition: run k of every arm is judged as one packet, so every judged
 * number also exists per run index. A range is the minimum and maximum of a
 * value over run indexes; with fewer than two run indexes it is not measured.
 * A comparison between two arms is inconclusive when the difference of their
 * rubric means is no larger than the larger of the two arms' ranges. Across
 * cases, both come from the cases judged at every compared run index, so a
 * case missing from one run index does not pass for run-to-run variation.
 */

import type {
	Case,
	CaseJudgement,
	IterationMeta,
	ReadSignal,
	ReadSignalKind,
	RunGrading,
	RunJudgement,
	RunMeta,
	Suite,
} from "../schema.ts";

export interface RunData {
	k: number;
	meta: RunMeta | null;
	grading: RunGrading;
}

export interface CaseData {
	def: Case;
	arms: { key: string; runs: RunData[] }[];
	judgement: CaseJudgement | null;
	judgeError: boolean;
}

export interface Ratio {
	passed: number;
	total: number;
	rate: number | null;
}

export interface Range {
	min: number;
	max: number;
}

/** An arm's judged and checked values at one run index. */
export interface RunPoint {
	run: number;
	expectations: Ratio;
	rubricMean: number | null;
	checks: Ratio;
	meanRank: number | null;
}

/** Ranges over run indexes (rates for the ratios); `null` when fewer than two run indexes have a value. */
export interface Spread {
	expectations: Range | null;
	rubricMean: Range | null;
	checks: Range | null;
	meanRank: Range | null;
}

export interface ArmStats {
	arm: string;
	cases: number;
	judgedCases: number;
	/** Over every judged run and judge pass. */
	expectations: Ratio;
	rubricMean: number | null;
	checks: Ratio & { nulls: number };
	/** Judged (case, run) pairs in which every pass ranked the arm first. */
	firstPlaces: number;
	meanRank: number | null;
	meanSecs: number | null;
	meanOutputTokens: number | null;
	costUsd: number | null;
	runs: number;
	failed: number;
	timedOut: number;
	byRun: RunPoint[];
	spread: Spread;
}

export interface CaseArmRow {
	arm: string;
	judged: boolean;
	expectations: { passed: number; total: number } | null;
	rubricMean: number | null;
	checks: { passed: number; evaluated: number };
	/** Mean over judged runs and passes. */
	rank: number | null;
	byRun: RunPoint[];
	spread: Spread;
}

export interface CaseRow {
	case: string;
	title: string;
	judged: boolean;
	judgeError: boolean;
	judgeModel: string | null;
	/** Judge calls per packet. */
	passes: number | null;
	agreement: { run: number; rankingsAgree: boolean | null }[];
	arms: CaseArmRow[];
}

/** One run index of a comparison. */
export interface ComparisonRun {
	run: number;
	/** Focus rubric mean − other rubric mean over the run's judge passes. */
	rubricDiff: number;
	/** Per judge pass: whether the focus arm ranked above the other. */
	passes: ("win" | "loss")[];
	/** `tie` when the passes disagree. */
	result: "win" | "loss" | "tie";
}

/**
 * - `higher` / `lower`: the focus arm's rubric mean is above / below the other's by more than the run-to-run range.
 * - `inconclusive`: the difference is within that range.
 * - `unmeasured`: fewer than two judged runs, so the range is unknown.
 */
export type Conclusion = "higher" | "lower" | "inconclusive" | "unmeasured";

export interface Comparison {
	case: string;
	focus: string;
	other: string;
	runs: ComparisonRun[];
	/** Mean of the runs' differences. */
	rubricDiff: number | null;
	/** The larger of the two arms' ranges of their rubric means over runs; `null` below two judged runs. */
	spread: number | null;
	wins: number;
	losses: number;
	ties: number;
	/** `null` when no run was judged. */
	conclusion: Conclusion | null;
}

/**
 * The cases judged at every run index compared for an arm pair. Only this
 * fixed set yields per-run means whose differences are run-to-run variation
 * rather than a change in which cases a run index happens to hold.
 */
export interface RepeatedCases {
	cases: number;
	/** Every run index judged in any of the pair's cases, ascending. */
	runs: number[];
	/** Mean over these cases and runs of the focus rubric mean − the other's. */
	rubricDiff: number;
}

export interface ComparisonSummary {
	focus: string;
	other: string;
	/** Cases with at least one judged run. */
	cases: number;
	/** Judged (case, run) comparisons. */
	comparisons: number;
	wins: number;
	losses: number;
	ties: number;
	/** Over every judged comparison. */
	meanRubricDiff: number | null;
	/** `null` when fewer than two run indexes were judged or no case was judged at all of them. */
	repeated: RepeatedCases | null;
	/** The larger of the two arms' ranges of their per-run rubric means over the repeated cases. */
	spread: number | null;
	/** From the repeated cases' difference and range. */
	conclusion: Conclusion | null;
}

export interface ReadRow {
	case: string;
	arm: string;
	run: number;
	/** False when `meta.json` is missing or predates read recording. */
	recorded: boolean;
	files: number;
	hasSkills: boolean;
	skillFiles: string[];
	signals: ReadSignal[];
}

export interface Benchmark {
	suite: string;
	iteration: number;
	generatedAt: string;
	meta: Pick<
		IterationMeta,
		"harnessCommit" | "model" | "effort" | "runs" | "sources" | "localRefs" | "createdAt" | "suiteVersion" | "isolated"
	>;
	judgeModels: string[];
	/** Distinct judge calls per packet among the judgements. */
	judgePasses: number[];
	focusArms: string[];
	perArm: ArmStats[];
	perCase: CaseRow[];
	comparisons: Comparison[];
	comparisonSummary: ComparisonSummary[];
	reads: ReadRow[];
	limitations: string[];
}

const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const ratio = (passed: number, total: number): Ratio => ({ passed, total, rate: total ? passed / total : null });

function range(values: (number | null)[]): Range | null {
	const xs = values.filter((x): x is number => x !== null);
	return xs.length < 2 ? null : { min: Math.min(...xs), max: Math.max(...xs) };
}

const width = (r: Range | null) => (r ? r.max - r.min : null);

/** The larger of two ranges' widths; `null` when either is unmeasured. */
function spreadOf(a: Range | null, b: Range | null): number | null {
	const wa = width(a);
	const wb = width(b);
	return wa === null || wb === null ? null : Math.max(wa, wb);
}

function conclude(diff: number | null, spread: number | null, judged: number): Conclusion | null {
	if (!judged || diff === null) return null;
	if (spread === null) return "unmeasured";
	// Rubric means are averages of small integers; the tolerance only absorbs float error.
	if (Math.abs(diff) <= spread + 1e-9) return "inconclusive";
	return diff > 0 ? "higher" : "lower";
}

/**
 * Arms whose skills include a local (this repository's) skill or that carry
 * instruction files: the arms under study.
 */
export function focusArms(suite: Suite): string[] {
	return Object.entries(suite.arms)
		.filter(([, arm]) => arm.skills.some((s) => s.source === "local") || (arm.instructions?.length ?? 0) > 0)
		.map(([key]) => key);
}

interface ArmAtRun {
	expPassed: number;
	expTotal: number;
	scores: number[];
	rank: number;
	first: boolean;
}

/** An arm's numbers in one run judgement, over its passes; `null` when a pass lacks the arm. */
function armAt(rj: RunJudgement, arm: string): ArmAtRun | null {
	if (!rj.passes.length || !rj.passes.every((p) => p.perArm[arm] && p.ranking.includes(arm))) return null;
	const exps = rj.passes.flatMap((p) => p.perArm[arm].expectations);
	const ranks = rj.passes.map((p) => p.ranking.indexOf(arm) + 1);
	return {
		expPassed: exps.filter((e) => e.pass).length,
		expTotal: exps.length,
		scores: rj.passes.flatMap((p) => p.perArm[arm].rubric.map((r) => r.score)),
		rank: mean(ranks)!,
		first: ranks.every((r) => r === 1),
	};
}

function checkCounts(runs: RunData[]) {
	const all = runs.flatMap((r) => r.grading.checks);
	const evaluated = all.filter((c) => c.pass !== null);
	return { passed: evaluated.filter((c) => c.pass).length, evaluated: evaluated.length, nulls: all.length - evaluated.length };
}

/**
 * Per run index: the arm's judged numbers. `judged` holds every case's; `byRun` holds only the cases present at
 * every run index (judged, for the judged numbers; run, for the checks), so its range is not a change of cases.
 */
function points(cases: CaseData[], arm: string): { byRun: RunPoint[]; judged: ArmAtRun[] } {
	const runsOf = (c: CaseData) => c.arms.find((a) => a.key === arm)?.runs ?? [];
	const judgedAt = (c: CaseData, k: number) => {
		const rj = c.judgement?.runs.find((r) => r.run === k);
		return rj ? armAt(rj, arm) : null;
	};
	const ks = [...new Set(cases.flatMap((c) => runsOf(c).map((r) => r.k)))].sort((a, b) => a - b);
	const judged = cases.flatMap((c) => ks.map((k) => judgedAt(c, k))).filter((a): a is ArmAtRun => a !== null);
	const judgedKs = ks.filter((k) => cases.some((c) => judgedAt(c, k)));
	const judgedEveryRun = cases.filter((c) => judgedKs.every((k) => judgedAt(c, k)));
	const ranEveryRun = cases.filter((c) => ks.every((k) => runsOf(c).some((r) => r.k === k)));
	const byRun = ks.map((k) => {
		const at = judgedEveryRun.map((c) => judgedAt(c, k)).filter((a): a is ArmAtRun => a !== null);
		const checks = checkCounts(ranEveryRun.flatMap((c) => runsOf(c).filter((r) => r.k === k)));
		return {
			run: k,
			expectations: ratio(
				at.reduce((n, a) => n + a.expPassed, 0),
				at.reduce((n, a) => n + a.expTotal, 0),
			),
			rubricMean: mean(at.flatMap((a) => a.scores)),
			checks: ratio(checks.passed, checks.evaluated),
			meanRank: mean(at.map((a) => a.rank)),
		};
	});
	return { byRun, judged };
}

function spreadOfPoints(byRun: RunPoint[]): Spread {
	return {
		expectations: range(byRun.map((p) => p.expectations.rate)),
		rubricMean: range(byRun.map((p) => p.rubricMean)),
		checks: range(byRun.map((p) => p.checks.rate)),
		meanRank: range(byRun.map((p) => p.meanRank)),
	};
}

export function aggregate(
	suite: Suite,
	meta: IterationMeta,
	cases: CaseData[],
	options: { generatedAt?: string } = {},
): Benchmark {
	const order = Object.keys(suite.arms).filter((key) => cases.some((c) => c.arms.some((a) => a.key === key)));
	const perArm: ArmStats[] = order.map((arm) => {
		const mine = cases.filter((c) => c.arms.some((a) => a.key === arm));
		const runs = mine.flatMap((c) => c.arms.find((a) => a.key === arm)!.runs);
		const { byRun, judged } = points(mine, arm);
		const metas = runs.map((r) => r.meta).filter((m): m is RunMeta => m !== null);
		const costs = metas.map((m) => m.costUsd).filter((c): c is number => c !== null);
		const checks = checkCounts(runs);
		return {
			arm,
			cases: mine.length,
			judgedCases: mine.filter((c) => c.judgement?.runs.some((rj) => armAt(rj, arm))).length,
			expectations: ratio(
				judged.reduce((n, a) => n + a.expPassed, 0),
				judged.reduce((n, a) => n + a.expTotal, 0),
			),
			rubricMean: mean(judged.flatMap((a) => a.scores)),
			checks: { ...ratio(checks.passed, checks.evaluated), nulls: checks.nulls },
			firstPlaces: judged.filter((a) => a.first).length,
			meanRank: mean(judged.map((a) => a.rank)),
			meanSecs: mean(metas.map((m) => m.secs)),
			meanOutputTokens: mean(metas.filter((m) => m.usage).map((m) => m.usage!.outputTokens)),
			costUsd: costs.length ? costs.reduce((a, b) => a + b, 0) : null,
			runs: runs.length,
			failed: runs.filter((r) => !r.meta || (r.meta.rc !== 0 && !r.meta.timedOut)).length,
			timedOut: metas.filter((m) => m.timedOut).length,
			byRun,
			spread: spreadOfPoints(byRun),
		};
	});

	const perCase: CaseRow[] = cases.map((c) => {
		const j = c.judgement;
		return {
			case: c.def.id,
			title: c.def.title,
			judged: !!j,
			judgeError: c.judgeError,
			judgeModel: j?.judgeModel ?? null,
			passes: j?.passes ?? null,
			agreement: j?.runs.map((rj) => ({ run: rj.run, rankingsAgree: rj.rankingsAgree })) ?? [],
			arms: c.arms.map((a) => {
				const { byRun, judged } = points([c], a.key);
				const { passed, evaluated } = checkCounts(a.runs);
				return {
					arm: a.key,
					judged: judged.length > 0,
					expectations: judged.length
						? { passed: judged.reduce((n, x) => n + x.expPassed, 0), total: judged.reduce((n, x) => n + x.expTotal, 0) }
						: null,
					rubricMean: mean(judged.flatMap((x) => x.scores)),
					checks: { passed, evaluated },
					rank: mean(judged.map((x) => x.rank)),
					byRun,
					spread: spreadOfPoints(byRun),
				};
			}),
		};
	});

	const focus = focusArms(suite);
	const comparisons: Comparison[] = [];
	/** Per comparison: each judged run's two rubric means, for the summary's ranges. */
	const means = new Map<Comparison, { run: number; focus: number; other: number }[]>();
	for (const c of cases) {
		for (const f of focus) {
			if (!c.arms.some((a) => a.key === f)) continue;
			for (const other of c.arms.map((a) => a.key).filter((k) => k !== f)) {
				const runs: ComparisonRun[] = [];
				const pairs: { run: number; focus: number; other: number }[] = [];
				for (const rj of c.judgement?.runs ?? []) {
					const fa = armAt(rj, f);
					const oa = armAt(rj, other);
					if (!fa || !oa) continue;
					const passes = rj.passes.map((p) => (p.ranking.indexOf(f) < p.ranking.indexOf(other) ? "win" : "loss") as "win" | "loss");
					const result = passes.every((x) => x === "win") ? "win" : passes.every((x) => x === "loss") ? "loss" : "tie";
					const fm = mean(fa.scores)!;
					const om = mean(oa.scores)!;
					runs.push({ run: rj.run, rubricDiff: fm - om, passes, result });
					pairs.push({ run: rj.run, focus: fm, other: om });
				}
				const rubricDiff = mean(runs.map((r) => r.rubricDiff));
				const spread = spreadOf(range(pairs.map((p) => p.focus)), range(pairs.map((p) => p.other)));
				const row: Comparison = {
					case: c.def.id,
					focus: f,
					other,
					runs,
					rubricDiff,
					spread,
					wins: runs.filter((r) => r.result === "win").length,
					losses: runs.filter((r) => r.result === "loss").length,
					ties: runs.filter((r) => r.result === "tie").length,
					conclusion: conclude(rubricDiff, spread, runs.length),
				};
				comparisons.push(row);
				means.set(row, pairs);
			}
		}
	}
	const comparisonSummary: ComparisonSummary[] = [];
	for (const f of focus) {
		for (const other of order.filter((k) => k !== f)) {
			const rows = comparisons.filter((r) => r.focus === f && r.other === other);
			if (!rows.length) continue;
			const judgedRows = rows.filter((r) => r.runs.length);
			const all = judgedRows.flatMap((r) => r.runs);
			const ks = [...new Set(all.map((r) => r.run))].sort((a, b) => a - b);
			const repeatedRows = ks.length < 2 ? [] : judgedRows.filter((r) => ks.every((k) => r.runs.some((x) => x.run === k)));
			const pairs = repeatedRows.flatMap((r) => means.get(r)!);
			const perRun = (side: "focus" | "other") => ks.map((k) => mean(pairs.filter((p) => p.run === k).map((p) => p[side])));
			const repeated = repeatedRows.length
				? { cases: repeatedRows.length, runs: ks, rubricDiff: mean(repeatedRows.flatMap((r) => r.runs.map((x) => x.rubricDiff)))! }
				: null;
			const spread = repeated ? spreadOf(range(perRun("focus")), range(perRun("other"))) : null;
			comparisonSummary.push({
				focus: f,
				other,
				cases: judgedRows.length,
				comparisons: all.length,
				wins: all.filter((r) => r.result === "win").length,
				losses: all.filter((r) => r.result === "loss").length,
				ties: all.filter((r) => r.result === "tie").length,
				meanRubricDiff: mean(all.map((r) => r.rubricDiff)),
				repeated,
				spread,
				conclusion: repeated ? conclude(repeated.rubricDiff, spread, all.length) : all.length ? "unmeasured" : null,
			});
		}
	}

	const reads: ReadRow[] = cases.flatMap((c) =>
		c.arms.flatMap((a) =>
			a.runs.map((r) => ({
				case: c.def.id,
				arm: a.key,
				run: r.k,
				recorded: !!r.meta?.reads,
				files: r.meta?.reads?.files.length ?? 0,
				hasSkills: (r.meta?.skills.length ?? 0) > 0,
				skillFiles: r.meta?.reads?.skillFiles ?? [],
				signals: r.meta?.reads?.signals ?? [],
			})),
		),
	);

	const judgeModels = [...new Set(cases.map((c) => c.judgement?.judgeModel).filter((m): m is string => !!m))];
	const judgePasses = [...new Set(cases.map((c) => c.judgement?.passes).filter((p): p is number => p !== undefined))].sort(
		(a, b) => a - b,
	);
	const judgedPackets = cases.reduce((n, c) => n + (c.judgement?.runs.length ?? 0), 0);
	const unjudged = perCase.filter((c) => !c.judged).length;
	const flagged = reads.filter((r) => r.signals.length).length;
	const judges = judgeModels.join(", ");
	const limitations = [
		`표본: case ${cases.length}개, arm당 case마다 run ${meta.runs}회이며, ${judgedPackets ? `판정한 packet ${judgedPackets}개는 각각 한 case에서 arm마다 같은 번호의 run 하나를 묶은 것입니다` : "판정은 하지 않았습니다"}. 통계 검정은 하지 않았으므로, 결론 보류로 표시되지 않은 차이도 우연일 수 있습니다.`,
		!judgePasses.length
			? "판정자: 판정한 packet이 없습니다. 판정 기반 수치와 비교 결론은 비어 있습니다."
			: judgePasses.includes(1)
				? `판정자: 단일 모델(${judges})이 ${judgePasses.length > 1 ? "일부 " : ""}packet을 한 번만 판정했으므로, 그 판정은 라벨 위치에 따른 편향을 상쇄하지 않았습니다. 여러 판정 모델의 합의는 하지 않았습니다.`
				: `판정자: 단일 모델(${judges})이 packet마다 두 번 판정했습니다. 두 번째 판정은 라벨 순서를 뒤집은 같은 packet을 보므로 위치 편향이 상쇄되며, 두 판정의 우열이 엇갈린 비교는 무승부로 셉니다. 여러 판정 모델의 합의는 하지 않았습니다.`,
		meta.isolated
			? "격리 실행: safe mode와 빈 설정 소스로 실행한 사람의 CLAUDE.md, hook, 플러그인, 설정 파일을 끄고, AGENTS.md를 읽는 내장 플러그인도 껐습니다. 관리자 정책(managed settings)에 hook이 없음은 실행 전에 확인했지만, 서버가 관리하는 정책은 보거나 끌 수 없습니다."
			: "사용자 설정: 평가받는 세션은 실행한 사람의 Claude Code 설정(전역 CLAUDE.md, hook, 플러그인)을 그대로 썼습니다. 모든 arm에 같게 적용되지만, 항상 로드되는 지침의 효과는 이 결과로 분리할 수 없습니다.",
		"자동 트리거 미측정: 스킬은 작업공간에 미리 놓였을 뿐이므로, 에이전트가 요청만 보고 스킬을 스스로 찾아 쓰는지는 측정하지 않았습니다.",
		"블라인드 경계: 판정자는 Codex 읽기 전용 sandbox에서 판정 패킷을 cwd로 실행되지만, 이 sandbox는 패킷 밖 파일 읽기를 막지 않습니다. 원본 run 디렉터리를 찾아보지 말라는 제한은 지시로만 걸려 있습니다.",
		...(flagged
			? [`오염 신호: run ${flagged}개에서 다른 실행의 작업공간, git 이력, 결과 디렉터리, 채점 자료, 작업공간 밖의 스킬 가운데 하나 이상을 읽었거나 다른 에이전트 CLI를 실행한 신호가 나왔습니다. "실행이 읽은 파일" 표와 해당 run의 transcript.jsonl에서 확인해야 합니다.`]
			: []),
		...(unjudged ? [`판정 없음: case ${unjudged}개는 판정 결과가 없어서 판정 기반 수치에서 빠졌습니다.`] : []),
	];

	return {
		suite: suite.suite,
		iteration: meta.iteration,
		generatedAt: options.generatedAt ?? new Date().toISOString(),
		meta: {
			harnessCommit: meta.harnessCommit,
			model: meta.model,
			effort: meta.effort,
			runs: meta.runs,
			sources: meta.sources,
			localRefs: meta.localRefs,
			createdAt: meta.createdAt,
			suiteVersion: meta.suiteVersion,
			isolated: meta.isolated ?? false,
		},
		judgeModels,
		judgePasses,
		focusArms: focus,
		perArm,
		perCase,
		comparisons,
		comparisonSummary,
		reads,
		limitations,
	};
}

// ---------------------------------------------------------------- markdown

const NO_JUDGE = "판정 없음";
const UNMEASURED = "편차 미측정";
const NOT_RECORDED = "미기록";
const dash = "–";
const fixed = (n: number | null, digits = 2) => (n === null ? dash : n.toFixed(digits));
const percent = (x: number) => `${(x * 100).toFixed(0)}%`;
const pct = (r: Ratio) => (r.rate === null ? dash : `${percent(r.rate)} (${r.passed}/${r.total})`);
const signed = (n: number | null) => (n === null ? dash : `${n > 0 ? "+" : ""}${n.toFixed(2)}`);
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

/** `value [min~max]`, `value [편차 미측정]`, or the bare dash when there is no value. */
function spread(value: string, r: Range | null, show: (x: number) => string): string {
	if (value === dash) return value;
	return `${value} [${r ? `${show(r.min)}~${show(r.max)}` : UNMEASURED}]`;
}

/** A Markdown code span that survives backticks and newlines; `cell` escapes pipes. */
function code(text: string): string {
	const flat = text.replace(/\s*\n\s*/g, " ");
	const fence = "`".repeat(Math.max(0, ...[...flat.matchAll(/`+/g)].map((m) => m[0].length)) + 1);
	const pad = flat.startsWith("`") || flat.endsWith("`") ? " " : "";
	return `${fence}${pad}${flat}${pad}${fence}`;
}

const SIGNAL_LABELS: Record<ReadSignalKind, string> = {
	"other-run": "다른 실행의 작업공간",
	history: "git 이력 조회",
	results: "결과 디렉터리",
	"eval-material": "채점 자료(evals/·METHOD.md)",
	"installed-skill": "작업공간 밖의 스킬(skills/·SKILL.md)",
	"nested-agent": "다른 에이전트 CLI 실행",
};

function conclusionText(c: Conclusion | null, focus: string): string {
	if (c === null) return NO_JUDGE;
	if (c === "higher") return `\`${focus}\` 우세`;
	if (c === "lower") return `\`${focus}\` 열세`;
	return c === "inconclusive" ? "결론 보류" : UNMEASURED;
}

const resultText = (r: ComparisonRun) =>
	`run-${r.run} ${r.result === "win" ? "승" : r.result === "loss" ? "패" : "무(판정 불일치)"}`;

function table(head: string[], rows: string[][]): string[] {
	return [
		`| ${head.join(" | ")} |`,
		`| ${head.map(() => "---").join(" | ")} |`,
		...rows.map((r) => `| ${r.map(cell).join(" | ")} |`),
	];
}

export function renderMarkdown(b: Benchmark, judgeModel: string, judgePasses: number): string {
	const sources = Object.entries(b.meta.sources).map(([k, s]) => `${k} \`${s.repo}\` @ \`${s.commit}\``);
	const refs = Object.entries(b.meta.localRefs).map(([k, v]) => `${k}=\`${v}\``);
	const passText = (n: number) => (n > 1 ? `packet마다 ${n}회 (두 번째 판정은 라벨 순서를 뒤집음)` : "packet마다 1회");
	const lines: string[] = [
		`# 스킬 비교 벤치마크: ${b.suite} iteration ${b.iteration}`,
		"",
		"## 실행 정보",
		"",
		`- 스위트 버전: ${b.meta.suiteVersion}, iteration 생성 시각: ${b.meta.createdAt}`,
		`- harness 커밋: \`${b.meta.harnessCommit}\``,
		`- 평가 모델: \`${b.meta.model}\`, effort: ${b.meta.effort ?? "기본값"}, case·arm당 run: ${b.meta.runs}`,
		`- 격리 실행: ${b.meta.isolated ? "예" : "아니오"}`,
		`- upstream 소스: ${sources.join(", ") || "없음"}`,
		`- 로컬 스킬·지침 ref: ${refs.join(", ") || "없음"}`,
		`- 판정 모델: ${b.judgeModels.length ? b.judgeModels.map((m) => `\`${m}\``).join(", ") : `없음 (설정: \`${judgeModel}\`)`}`,
		`- 판정: ${b.judgePasses.length ? b.judgePasses.map(passText).join(", ") : `없음 (설정: ${passText(judgePasses)})`}`,
		`- 집계 시각: ${b.generatedAt}`,
		"",
		"## 한계",
		"",
		...b.limitations.map((l) => `- ${l}`),
		"",
		"## arm별 요약",
		"",
		"기대 통과율과 rubric 평균, 1위 횟수, 평균 순위는 판정이 있는 case만으로 계산했으며, 한 packet을 두 번 판정했으면 두 판정을 모두 셉니다. 1위는 판정한 (case, run) 가운데 모든 판정이 그 arm을 1위로 둔 횟수입니다. 검사 통과율은 판정할 수 없던 검사(null)를 뺀 비율입니다. 대괄호 안은 run 번호별로 따로 계산한 값의 최소~최대(반복 간 범위)이며, run 번호가 하나뿐이면 편차 미측정으로 표시합니다.",
		"",
		...table(
			["arm", "case", "판정 case", "기대 통과율", "rubric 평균", "검사 통과율", "검사 null", "1위", "평균 순위", "평균 시간(초)", "평균 출력 토큰", "총비용(USD)", "실패", "시간 초과"],
			b.perArm.map((a) => [
				`\`${a.arm}\``,
				String(a.cases),
				String(a.judgedCases),
				spread(pct(a.expectations), a.spread.expectations, percent),
				spread(fixed(a.rubricMean), a.spread.rubricMean, (x) => x.toFixed(2)),
				spread(pct(a.checks), a.spread.checks, percent),
				String(a.checks.nulls),
				String(a.firstPlaces),
				spread(fixed(a.meanRank), a.spread.meanRank, (x) => x.toFixed(2)),
				fixed(a.meanSecs, 1),
				fixed(a.meanOutputTokens, 0),
				a.costUsd === null ? "" : a.costUsd.toFixed(2),
				String(a.failed),
				String(a.timedOut),
			]),
		),
		"",
	];

	for (const focus of b.focusArms) {
		const summary = b.comparisonSummary.filter((s) => s.focus === focus);
		const rows = b.comparisons.filter((c) => c.focus === focus);
		if (!rows.length) continue;
		lines.push(
			`## 비교 요약: \`${focus}\` 기준`,
			"",
			`rubric 차이는 \`${focus}\`의 rubric 평균에서 상대 arm의 rubric 평균을 뺀 값이므로, 양수이면 \`${focus}\`가 높게 평가되었다는 뜻입니다. 승·패·무는 run 번호마다 판정 순위를 비교해 센 횟수이며, 두 판정의 우열이 엇갈린 비교는 무승부로 셉니다. rubric 차이 평균은 판정한 모든 비교의 평균입니다. 반복 case는 비교한 모든 run 번호에서 판정된 case이며, 요약의 반복 간 범위와 결론은 이 case만으로 계산합니다. 그래야 어떤 run 번호에만 있는 case가 반복 간 편차로 섞이지 않습니다. 반복 간 범위는 run 번호마다 반복 case의 rubric 평균을 arm별로 구하고, 두 arm 각각에서 최댓값과 최솟값의 차를 구한 뒤 큰 쪽을 고른 값입니다. 반복 case의 rubric 차이의 절댓값이 이 범위 이하이면 결론 보류로, 반복 case가 없으면 편차 미측정으로 표시합니다. case별 표의 범위와 결론은 그 case의 run만으로 계산합니다.`,
			"",
			...table(
				["상대 arm", "판정 case", "판정 비교", "승", "패", "무", "rubric 차이 평균", "반복 case", "반복 case rubric 차이", "반복 간 범위", "결론"],
				summary.map((s) => [
					`\`${s.other}\``,
					String(s.cases),
					String(s.comparisons),
					String(s.wins),
					String(s.losses),
					String(s.ties),
					signed(s.meanRubricDiff),
					s.comparisons ? (s.repeated ? `${s.repeated.cases}개 (run ${s.repeated.runs.join(", ")})` : "없음") : NO_JUDGE,
					s.comparisons ? signed(s.repeated?.rubricDiff ?? null) : NO_JUDGE,
					s.comparisons ? (s.spread === null ? UNMEASURED : s.spread.toFixed(2)) : NO_JUDGE,
					conclusionText(s.conclusion, focus),
				]),
			),
			"",
			...table(
				["case", "상대 arm", "rubric 차이", "반복 간 범위", "run별 순위 결과", "결론"],
				rows.map((r) =>
					r.runs.length
						? [
								`\`${r.case}\``,
								`\`${r.other}\``,
								signed(r.rubricDiff),
								r.spread === null ? UNMEASURED : r.spread.toFixed(2),
								r.runs.map(resultText).join(" · "),
								conclusionText(r.conclusion, focus),
							]
						: [`\`${r.case}\``, `\`${r.other}\``, NO_JUDGE, NO_JUDGE, NO_JUDGE, NO_JUDGE],
				),
			),
			"",
		);
	}

	lines.push("## case별 결과", "");
	for (const c of b.perCase) {
		const status = c.judged ? "" : c.judgeError ? ` (${NO_JUDGE}: 판정 오류, judge.error.json 참고)` : ` (${NO_JUDGE})`;
		lines.push(`### \`${c.case}\`: ${c.title}${status}`, "");
		if (c.passes !== null && c.passes > 1)
			lines.push(
				`판정 ${c.passes}회의 순위: ${c.agreement.map((a) => `run-${a.run} 순위 ${a.rankingsAgree ? "일치" : "불일치"}`).join(", ")}. 순위가 엇갈린 arm 쌍의 비교는 무승부로 셉니다.`,
				"",
			);
		lines.push(
			...table(
				["arm", "기대 통과", "rubric 평균", "검사 통과/평가 가능", "평균 순위"],
				c.arms.map((a) => [
					`\`${a.arm}\``,
					a.expectations ? spread(`${a.expectations.passed}/${a.expectations.total}`, a.spread.expectations, percent) : NO_JUDGE,
					a.judged ? spread(fixed(a.rubricMean), a.spread.rubricMean, (x) => x.toFixed(2)) : NO_JUDGE,
					spread(`${a.checks.passed}/${a.checks.evaluated}`, a.spread.checks, percent),
					a.rank === null ? NO_JUDGE : spread(fixed(a.rank), a.spread.meanRank, (x) => x.toFixed(2)),
				]),
			),
			"",
		);
	}

	lines.push(
		"## 실행이 읽은 파일",
		"",
		"transcript의 도구 호출에서 모았습니다: `Read`가 연 파일, `Glob`·`Grep`의 경로, `Bash`의 읽기 명령(cat, sed, head, tail, grep, rg 등)이 받은 파일과 `<` 입력입니다. arm이 나열한 스킬의 SKILL.md 본문은 실행이 읽지 않아도 system prompt에 이미 들어 있으므로, 스킬 참고 파일 열은 `.skills/<이름>/` 아래에서 그 SKILL.md가 아닌 경로만 보여 줍니다. 나열한 스킬이 `metadata.requires`로 함께 가져온 스킬은 SKILL.md도 셉니다. 오염 신호는 다른 실행의 작업공간, git 이력 조회, 결과 디렉터리, 채점 자료(evals/·METHOD.md), 작업공간 밖의 스킬(skills/·SKILL.md)을 읽은 흔적과 `Bash`에서 다른 에이전트 CLI(claude, codex 등)를 실행한 흔적이며, 확정된 사실이 아니라 해당 run의 transcript.jsonl에서 확인할 단서입니다. 미기록은 meta.json이 없거나 읽은 파일을 기록하기 전에 실행한 run입니다.",
		"",
		...table(
			["case", "arm", "run", "읽은 경로 수", "스킬 참고 파일(나열한 스킬의 SKILL.md 제외)", "오염 신호"],
			b.reads.map((r) =>
				r.recorded
					? [
							`\`${r.case}\``,
							`\`${r.arm}\``,
							String(r.run),
							String(r.files),
							!r.hasSkills ? "스킬 없음" : r.skillFiles.length ? r.skillFiles.map(code).join(", ") : "없음",
							r.signals.length ? r.signals.map((s) => `${SIGNAL_LABELS[s.kind]}: ${code(s.detail)}`).join("; ") : "없음",
						]
					: [`\`${r.case}\``, `\`${r.arm}\``, String(r.run), NOT_RECORDED, NOT_RECORDED, NOT_RECORDED],
			),
		),
		"",
	);
	return `${lines.join("\n").trimEnd()}\n`;
}
