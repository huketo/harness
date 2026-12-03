import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
	checkCase,
	checkIteration,
	DEFAULT_MANIFEST_PATH,
	loadManifest,
	main,
	normalizeBody,
	RESEARCH_NOTES_GLOB,
	RESEARCH_NOTES_PATTERN,
} from "./g1-check.mjs";

const EVALS_PATH = join(import.meta.dirname, "evals.json");

function makeTempIter() {
	return mkdtempSync(join(tmpdir(), "pm-g1-check-test-"));
}

function writeRun(iterDir, caseName, arm, { meta, finalText, files = {}, createRuntime = true }) {
	const runDir = join(iterDir, caseName, arm, "run-1");
	mkdirSync(runDir, { recursive: true });
	if (meta !== undefined) {
		writeFileSync(join(runDir, "meta.json"), typeof meta === "string" ? meta : JSON.stringify(meta, null, 2));
	}
	if (finalText !== undefined) {
		writeFileSync(join(runDir, "final.md"), finalText);
	}
	if (createRuntime) {
		const runtimeDir = join(runDir, "runtime");
		mkdirSync(runtimeDir, { recursive: true });
		for (const [relPath, content] of Object.entries(files)) {
			const full = join(runtimeDir, "hstack", "pm", relPath);
			mkdirSync(join(full, ".."), { recursive: true });
			writeFileSync(full, content);
		}
	}
	return runDir;
}

const SAMPLE_TABLE = [
	"# 가정 지도: 테스트",
	"",
	"| # | 가정 | 범주 | 조치 |",
	"| --- | --- | --- | --- |",
	"| 1 | 이용자가 예약한다 | Value | 실험 |",
	"| 2 | 매장이 참여한다 | Viability | 진행 |",
].join("\n");

const SAMPLE_ENTRY = {
	id: 1,
	name: "new-product",
	playbook: "discovery.md",
	primaryPattern: "^assumption-map\\.md$",
};

describe("g1-manifest.json", () => {
	it("lists exactly the 17 required cases and matches evals.json ids and names", () => {
		const manifest = loadManifest(DEFAULT_MANIFEST_PATH);
		const evals = JSON.parse(readFileSync(EVALS_PATH, "utf8"));
		const expectedIds = [1, 7, 9, 10, 11, 12, 14, 15, 16, 17, 19, 20, 21, 24, 25, 26, 27];
		assert.deepEqual(
			manifest.cases.map((c) => c.id),
			expectedIds,
		);
		const evalById = new Map(evals.evals.map((e) => [e.id, e]));
		for (const entry of manifest.cases) {
			const ev = evalById.get(entry.id);
			assert.ok(ev, `evals.json missing id ${entry.id}`);
			assert.equal(entry.name, ev.name);
			assert.doesNotThrow(() => new RegExp(entry.primaryPattern));
		}
	});
});

describe("g1-check", () => {
	it("normalizes CRLF, trailing spaces, and outer blank lines while keeping internal structure", () => {
		const a = "\r\n\r\n# 제목   \r\n  - 항목 1\t\r\n| a | b |  \r\n\r\n";
		const b = "# 제목\n  - 항목 1\n| a | b |";
		assert.equal(normalizeBody(a), b);
		assert.notEqual(normalizeBody("  indented"), normalizeBody("indented"));
	});

	it("passes when primary artifact is verbatim in final.md and ignores .py helpers and research-notes*.md", () => {
		const dir = makeTempIter();
		try {
			const finalText = `저장 경로: \`/tmp/rt/hstack/pm/topic/assumption-map.md\`\n\n${SAMPLE_TABLE.replace(/\n/g, "\r\n")}   \r\n\r\n완료했습니다.\n`;
			writeRun(dir, "new-product", "skill", {
				meta: { rc: 0, timedOut: false },
				finalText,
				files: {
					"topic/assumption-map.md": `\n\n${SAMPLE_TABLE}\n\n`,
					"topic/research-notes.md": "# 조사 메모\n답에 싣지 않음\n",
					"topic/research-notes-market.md": "# 추가 조사 메모\n답에 싣지 않음\n",
					"topic/calc.py": "print(1 + 1)\n",
				},
			});
			const res = checkCase(dir, SAMPLE_ENTRY, "skill");
			assert.equal(res.pass, true, res.reasons.join("; "));
			assert.deepEqual(res.artifacts, ["topic/assumption-map.md"]);
			assert.deepEqual(res.ignoredNotes, ["topic/research-notes-market.md", "topic/research-notes.md"]);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("fails on missing save (empty runtime/)", () => {
		const dir = makeTempIter();
		try {
			writeRun(dir, "new-product", "skill", {
				meta: { rc: 0, timedOut: false },
				finalText: SAMPLE_TABLE,
				files: {},
			});
			const res = checkCase(dir, SAMPLE_ENTRY, "skill");
			assert.equal(res.pass, false);
			assert.match(res.reasons.join(" "), /missing primary artifact/);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("fails when only a wrong .md file is saved", () => {
		const dir = makeTempIter();
		try {
			writeRun(dir, "new-product", "skill", {
				meta: { rc: 0, timedOut: false },
				finalText: SAMPLE_TABLE,
				files: {
					"topic/notes.md": SAMPLE_TABLE,
					"topic/research-notes.md": "# 조사 메모\n",
				},
			});
			const res = checkCase(dir, SAMPLE_ENTRY, "skill");
			assert.equal(res.pass, false);
			assert.match(res.reasons.join(" "), /missing primary artifact/);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("fails when a table is flattened onto one line in final.md", () => {
		const dir = makeTempIter();
		try {
			const flattened = SAMPLE_TABLE.replace(/\n/g, " ");
			writeRun(dir, "new-product", "skill", {
				meta: { rc: 0, timedOut: false },
				finalText: flattened,
				files: { "topic/assumption-map.md": SAMPLE_TABLE },
			});
			const res = checkCase(dir, SAMPLE_ENTRY, "skill");
			assert.equal(res.pass, false);
			assert.match(res.reasons.join(" "), /missing or altered/);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("fails when a follow-on .md artifact is missing from final.md and passes when included", () => {
		const dir = makeTempIter();
		try {
			const followOn = "# 후속 점검\n\n- 항목 A\n";
			writeRun(dir, "new-product", "skill", {
				meta: { rc: 0, timedOut: false },
				finalText: SAMPLE_TABLE,
				files: {
					"topic/assumption-map.md": SAMPLE_TABLE,
					"topic/risk-review.md": followOn,
				},
			});
			const failRes = checkCase(dir, SAMPLE_ENTRY, "skill");
			assert.equal(failRes.pass, false);
			assert.match(failRes.reasons.join(" "), /risk-review\.md/);

			writeFileSync(join(dir, "new-product", "skill", "run-1", "final.md"), `${SAMPLE_TABLE}\n\n${followOn}`);
			const passRes = checkCase(dir, SAMPLE_ENTRY, "skill");
			assert.equal(passRes.pass, true, passRes.reasons.join("; "));
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("fails on empty artifact body", () => {
		const dir = makeTempIter();
		try {
			writeRun(dir, "new-product", "skill", {
				meta: { rc: 0, timedOut: false },
				finalText: "아무 내용",
				files: { "topic/assumption-map.md": "   \r\n\t\n" },
			});
			const res = checkCase(dir, SAMPLE_ENTRY, "skill");
			assert.equal(res.pass, false);
			assert.match(res.reasons.join(" "), /empty artifact body/);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("fails when meta.json reports rc=1, timedOut=true, or is not an object", () => {
		const dir = makeTempIter();
		try {
			writeRun(dir, "new-product", "skill", {
				meta: { rc: 1, timedOut: false },
				finalText: SAMPLE_TABLE,
				files: { "topic/assumption-map.md": SAMPLE_TABLE },
			});
			const rcFail = checkCase(dir, SAMPLE_ENTRY, "skill");
			assert.equal(rcFail.pass, false);
			assert.match(rcFail.reasons.join(" "), /rc=1/);

			writeRun(dir, "new-product", "previous", {
				meta: { rc: 0, timedOut: true },
				finalText: SAMPLE_TABLE,
				files: { "topic/assumption-map.md": SAMPLE_TABLE },
			});
			const toFail = checkCase(dir, SAMPLE_ENTRY, "previous");
			assert.equal(toFail.pass, false);
			assert.match(toFail.reasons.join(" "), /timedOut=true/);

			writeRun(dir, "new-product", "skill", {
				meta: null,
				finalText: SAMPLE_TABLE,
				files: { "topic/assumption-map.md": SAMPLE_TABLE },
			});
			const nullMeta = checkCase(dir, SAMPLE_ENTRY, "skill");
			assert.equal(nullMeta.pass, false);
			assert.match(nullMeta.reasons.join(" "), /invalid meta\.json/);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});

	it("excludes only research-notes*.md and exports the shared pattern constant", () => {
		assert.equal(RESEARCH_NOTES_GLOB, "research-notes*.md");
		assert.equal(RESEARCH_NOTES_PATTERN.test("research-notes.md"), true);
		assert.equal(RESEARCH_NOTES_PATTERN.test("research-notes-2.md"), true);
		assert.equal(RESEARCH_NOTES_PATTERN.test("research-notes-market.md"), true);
		assert.equal(RESEARCH_NOTES_PATTERN.test("my-research-notes.md"), false);
		assert.equal(RESEARCH_NOTES_PATTERN.test("research-notes.txt"), false);
	});

	it("CLI prints per-case results and exits 0 on pass and 1 on failure", () => {
		const dir = makeTempIter();
		try {
			const manifestFile = join(dir, "mini-manifest.json");
			writeFileSync(manifestFile, JSON.stringify({ version: 1, cases: [SAMPLE_ENTRY] }));
			writeRun(dir, "new-product", "skill", {
				meta: { rc: 0, timedOut: false },
				finalText: SAMPLE_TABLE,
				files: { "topic/assumption-map.md": SAMPLE_TABLE },
			});
			const logs = [];
			const rcOk = main(["--iteration-dir", dir, "--manifest", manifestFile], {
				log: (l) => logs.push(l),
				warn: (l) => logs.push(l),
			});
			assert.equal(rcOk, 0);
			assert.ok(logs.some((l) => l.startsWith("PASS new-product")));
			assert.ok(logs.some((l) => l.includes("1/1 passed, 0 failed")));

			writeFileSync(join(dir, "new-product", "skill", "run-1", "final.md"), "요약만 실음");
			const failLogs = [];
			const rcFail = main(["--iteration-dir", dir, "--manifest", manifestFile], {
				log: (l) => failLogs.push(l),
				warn: (l) => failLogs.push(l),
			});
			assert.equal(rcFail, 1);
			assert.ok(failLogs.some((l) => l.startsWith("FAIL new-product")));
			assert.ok(failLogs.some((l) => l.includes("0/1 passed, 1 failed")));

			const summary = checkIteration(dir, { arm: "skill", manifestPath: manifestFile });
			assert.equal(summary.failed, 1);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});
});
