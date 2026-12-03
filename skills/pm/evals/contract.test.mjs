import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { RESEARCH_NOTES_GLOB, RESEARCH_NOTES_PATTERN } from "./g1-check.mjs";

const PM_DIR = join(import.meta.dirname, "..");
const SKILL_MD_PATH = join(PM_DIR, "SKILL.md");
const PLAYBOOKS_DIR = join(PM_DIR, "playbooks");
const EVALS_PATH = join(PM_DIR, "evals", "evals.json");

const REQUIRED_SKILL_SECTIONS = ["## 산출물 계약", "## 인계", "## 사람이 없는 실행"];

const POINTER_LINE = "저장 위치·답·인계·사람 없는 실행은 [`SKILL.md`](../SKILL.md)의 공통 계약을 따른다.";

const REQUIRED_REPLY_PREFIX = "결과 파일을 지정했거나 다시 쓸 파일을 가리킨 경우 답에 실을 항목:";

/**
 * Fixed list of shared-contract defining tokens banned from `playbooks/*.md`.
 * Any change to this list must be recorded with its reason in `skills/pm/METHOD.md`.
 */
const BANNED_PLAYBOOK_TOKENS = [
	"XDG_RUNTIME_DIR",
	"hstack/pm",
	"읽을 자료로만",
	"저장본 본문 전체",
	"다시 읽어",
	"핵심 요약",
	"사람 질문 규칙",
	"읽기 전용 조사",
	"보호할 산출물 경로",
];

function listPlaybooks() {
	return readdirSync(PLAYBOOKS_DIR)
		.filter((name) => name.endsWith(".md"))
		.sort()
		.map((name) => ({ name, text: readFileSync(join(PLAYBOOKS_DIR, name), "utf8") }));
}

function countHeading(text, heading) {
	return text.split("\n").filter((line) => line.trim() === heading).length;
}

describe("pm shared-contract structure (G2)", () => {
	const skillMd = readFileSync(SKILL_MD_PATH, "utf8");
	const playbooks = listPlaybooks();

	it("defines each shared-contract section exactly once in SKILL.md", () => {
		for (const heading of REQUIRED_SKILL_SECTIONS) {
			assert.equal(countHeading(skillMd, heading), 1, `SKILL.md must contain "${heading}" exactly once`);
		}
	});

	it("places the exact linked pointer line once before step 1 in every playbook", () => {
		assert.ok(playbooks.length > 0, "expected at least one playbook");
		for (const { name, text } of playbooks) {
			const lines = text.split("\n");
			const pointerIndices = lines
				.map((line, i) => (line.trim() === POINTER_LINE ? i : -1))
				.filter((i) => i >= 0);
			assert.equal(
				pointerIndices.length,
				1,
				`${name}: expected pointer line exactly once, found ${pointerIndices.length}`,
			);
			const step1Index = lines.findIndex((line) => /^## 1\./.test(line));
			assert.ok(step1Index >= 0, `${name}: missing "## 1." heading`);
			assert.ok(
				pointerIndices[0] < step1Index,
				`${name}: pointer line (line ${pointerIndices[0] + 1}) must appear before step 1 (line ${step1Index + 1})`,
			);
		}
	});

	it("forbids all nine contract-defining tokens and unattended-run headings in playbooks/*.md", () => {
		for (const { name, text } of playbooks) {
			for (const token of BANNED_PLAYBOOK_TOKENS) {
				assert.equal(
					text.includes(token),
					false,
					`${name}: contains banned shared-contract token "${token}"`,
				);
			}
			assert.equal(
				countHeading(text, "## 사람이 없는 실행"),
				0,
				`${name}: must not define its own "## 사람이 없는 실행" section`,
			);
		}
	});

	it("pins the same research-notes filename rule in SKILL.md and g1-check.mjs", () => {
		assert.ok(
			skillMd.includes(`\`${RESEARCH_NOTES_GLOB}\``),
			`SKILL.md must state the checker's research-notes rule \`${RESEARCH_NOTES_GLOB}\``,
		);
		const regexFromGlob = new RegExp(`^${RESEARCH_NOTES_GLOB.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*")}$`);
		assert.equal(regexFromGlob.source, RESEARCH_NOTES_PATTERN.source);
	});

	it("uses the fixed conditional reply-items prefix at most once per playbook", () => {
		for (const { name, text } of playbooks) {
			const lines = text.split("\n");
			const prefixed = lines.filter((line) => line.startsWith(REQUIRED_REPLY_PREFIX));
			assert.ok(
				prefixed.length <= 1,
				`${name}: expected at most 1 reply-items line, found ${prefixed.length}`,
			);
			const stray = lines.filter(
				(line) => line.includes("답에 실을 항목") && !line.startsWith(REQUIRED_REPLY_PREFIX),
			);
			assert.deepEqual(stray, [], `${name}: reply-items line must start with "${REQUIRED_REPLY_PREFIX}"`);
		}
	});

	it("does not mention eval case names or numbers inside SKILL.md shared-contract sections", () => {
		const evals = JSON.parse(readFileSync(EVALS_PATH, "utf8"));
		const contractStart = skillMd.indexOf("## 산출물 계약");
		assert.ok(contractStart >= 0);
		const contractSlice = skillMd.slice(contractStart);
		for (const entry of evals.evals) {
			assert.equal(
				contractSlice.includes(entry.name),
				false,
				`SKILL.md shared-contract sections must not name eval case "${entry.name}"`,
			);
		}
		assert.doesNotMatch(contractSlice, /사례\s*\d+/);
	});
});
