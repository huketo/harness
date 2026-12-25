// Offline unit tests and optional browser integration tests for audit-dom.mjs.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { before, test } from "node:test";
import { auditTarget, evaluateSnapshot, RULES } from "./audit-dom.mjs";
import { launchChromium } from "./find-chromium.mjs";

const SKILL_DIR = resolve(import.meta.dirname, "..");
const FIXTURES = join(SKILL_DIR, "evals", "fixtures");
const BROWSER_CASE = { timeout: 60_000 };

let noBrowser;
before(async () => {
	const launched = await launchChromium();
	if (launched.browser) await launched.browser.close();
	else noBrowser = `no Playwright and Chromium: ${launched.error.split("\n")[0]}`;
});

/** GitHub-style heading slug for verifying rule owner anchors against references/*.md. */
const slugify = (heading) =>
	heading
		.toLowerCase()
		.replace(/[^\p{L}\p{N}\s-]/gu, "")
		.trim()
		.replace(/\s+/g, "-");

test("every rule owner points to an existing reference file and heading anchor", () => {
	for (const [id, rule] of Object.entries(RULES)) {
		const [relPath, anchor] = rule.owner.split("#");
		const full = join(SKILL_DIR, relPath);
		assert.ok(existsSync(full), `${id}: missing owner file ${relPath}`);
		assert.ok(anchor, `${id}: owner ${rule.owner} must name a heading anchor`);
		const headings = readFileSync(full, "utf8")
			.split("\n")
			.filter((l) => /^#{1,6}\s+/.test(l))
			.map((l) => slugify(l.replace(/^#{1,6}\s+/, "")));
		assert.ok(headings.includes(anchor), `${id}: anchor #${anchor} not found in ${relPath} (have: ${headings.join(", ")})`);
	}
});

test("evaluateSnapshot flags structural errors and advisories with exact owners", () => {
	const res = evaluateSnapshot(
		{
			overflowPx: 42,
			openDialogCount: 2,
			nestedInteractive: [{ selector: "button.del", tag: "button", ancestor: "a.row-link" }],
			unnamedInteractive: [{ selector: "button#close", tag: "button" }],
			scrollContainers: [
				{ selector: "div.table-wrap", overflows: true, scrollbarHidden: true, reason: "scrollbar-width: none", hasScrollbarGutter: false },
				{ selector: "div.panel", overflows: true, scrollbarHidden: false, reason: "", hasScrollbarGutter: false, scrollbarGutter: "auto" },
			],
			cjkElements: [{ selector: "p.lead", italic: true, fontStyle: "italic", sample: "정산 대시보드" }],
			isKorean: true,
			koreanMissingKeepAll: [{ selector: "p.note", wordBreak: "normal" }],
			reducedMotion: false,
			infiniteAnimations: [{ selector: "span.live-dot", name: "pulse", looksLikePulse: true }],
			narrowRowTargets: [{ selector: "tr", rowWidth: 800, linkWidth: 32, label: "상세" }],
			leftAccentBorders: [{ selector: "article.card", width: 4, color: "rgb(139, 92, 246)", otherMax: 1 }],
			glowOrGradientText: [{ selector: "h1", detail: "gradient-clipped transparent text" }],
			emojiControls: [{ selector: "button#create-btn", sample: "✨ 새 청구서" }],
			transitionAll: [{ selector: "button" }],
			duplicateEyebrows: [{ selector: "p.eyebrow", eyebrow: "메모 목록", heading: "메모 목록" }],
			hasSpinner: true,
			hasSkeletonWithData: true,
			declaredFonts: ["Pretendard", "sans-serif"],
			loadedFonts: [],
			fontFallbackSuspected: true,
			inventory: { headings: 3, buttons: 2, buttonIds: ["export-btn", "create-btn"], links: 0, tableRows: 2, textChars: 340 },
		},
		"width-320",
	);
	const ids = new Set(res.findings.map((f) => f.id));
	for (const expected of [
		"horizontal-overflow",
		"stacked-dialogs",
		"nested-interactive",
		"unnamed-interactive",
		"hidden-overflow-scrollbar",
		"missing-scrollbar-gutter",
		"cjk-italic",
		"cjk-missing-keep-all",
		"infinite-pulse-indicator",
		"narrow-row-target",
		"decorative-left-accent-border",
		"chrome-glow-or-gradient-text",
		"emoji-in-functional-ui",
		"transition-all",
		"duplicate-eyebrow",
		"stacked-loading-indicators",
	]) {
		assert.ok(ids.has(expected), `expected finding ${expected}`);
	}
	assert.equal(res.environment.fontFallbackSuspected, true);
	assert.deepEqual(res.inventory.buttonIds, ["export-btn", "create-btn"]);
});

test("evaluateSnapshot flags reduced-motion infinite animation as an error", () => {
	const res = evaluateSnapshot(
		{
			overflowPx: 0,
			reducedMotion: true,
			infiniteAnimations: [{ selector: "span.spinner", name: "spin", looksLikePulse: false }],
		},
		"reduced-motion",
	);
	assert.equal(res.findings.length, 1);
	assert.equal(res.findings[0]?.id, "reduced-motion-loop");
	assert.equal(res.findings[0]?.severity, "error");
});

test("evaluateSnapshot returns zero findings for a clean page snapshot", () => {
	const res = evaluateSnapshot({ overflowPx: 0, openDialogCount: 0, isKorean: true, koreanMissingKeepAll: [], scrollContainers: [] });
	assert.deepEqual(res.findings, []);
});

test("browser oracle detects real defects in billing-overview.html and orders-table.html", BROWSER_CASE, async (t) => {
	if (noBrowser) return t.skip(noBrowser);
	const billing = await auditTarget(join(FIXTURES, "billing-overview.html"), { widths: [320, 1280], zoom: 200 });
	const billingIds = new Set([...billing.errors, ...billing.advisories].map((f) => f.id));
	assert.ok(billingIds.has("cjk-italic"), [...billingIds].join(", "));
	assert.ok(billingIds.has("decorative-left-accent-border"), [...billingIds].join(", "));
	assert.ok(billingIds.has("chrome-glow-or-gradient-text"), [...billingIds].join(", "));
	assert.ok(billingIds.has("emoji-in-functional-ui"), [...billingIds].join(", "));
	assert.ok(billingIds.has("transition-all"), [...billingIds].join(", "));
	assert.ok(billingIds.has("infinite-pulse-indicator"), [...billingIds].join(", "));
	assert.ok(billingIds.has("reduced-motion-loop"), [...billingIds].join(", "));
	assert.deepEqual(billing.inventory.buttonIds.sort(), ["create-btn", "export-btn"]);

	const orders = await auditTarget(join(FIXTURES, "orders-table.html"), { widths: [320, 1280], zoom: 0 });
	const ordersIds = new Set([...orders.errors, ...orders.advisories].map((f) => f.id));
	assert.ok(ordersIds.has("hidden-overflow-scrollbar"), [...ordersIds].join(", "));
	assert.ok(ordersIds.has("narrow-row-target"), [...ordersIds].join(", "));
	assert.ok(ordersIds.has("stacked-loading-indicators"), [...ordersIds].join(", "));
	assert.ok(ordersIds.has("reduced-motion-loop"), [...ordersIds].join(", "));
});
