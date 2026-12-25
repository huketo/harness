// Offline unit tests and optional browser integration tests for audit-dom.mjs.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { before, test } from "node:test";
import { auditTarget, evaluateSnapshot, resolveContainedFile, RULES } from "./audit-dom.mjs";
import { launchChromium } from "./find-chromium.mjs";

const SKILL_DIR = resolve(import.meta.dirname, "..");
const SCRIPT = join(import.meta.dirname, "audit-dom.mjs");
const FIXTURES = join(SKILL_DIR, "evals", "fixtures");
const BROWSER_CASE = { timeout: 60_000 };

let noBrowser;
before(async () => {
	const launched = await launchChromium();
	if (launched.browser) await launched.browser.close();
	else noBrowser = `no Playwright and Chromium: ${launched.error.split("\n")[0]}`;
});

const runCli = (scriptPath, ...args) => new Promise((ok) => {
	const child = spawn(process.execPath, [scriptPath, ...args]);
	let out = "";
	child.stdout.on("data", (d) => (out += d));
	child.stderr.on("data", (d) => (out += d));
	child.on("close", (code) => ok({ code, out }));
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

test("CLI runs when invoked through a symlinked skill directory and rejects invalid flags", async () => {
	const dir = mkdtempSync(join(tmpdir(), "audit-dom-link-"));
	try {
		const linkedSkill = join(dir, "awesome-interface");
		symlinkSync(SKILL_DIR, linkedSkill);
		const help = await runCli(join(linkedSkill, "scripts", "audit-dom.mjs"), "--help");
		assert.equal(help.code, 0, help.out);
		assert.match(help.out, /audit-dom\.mjs:/);

		for (const badArgs of [["--width", "320", "index.html"], ["--widths", "-10", "index.html"], ["--theme", "drak", "index.html"], ["--zoom", "-1", "index.html"]]) {
			const r = await runCli(SCRIPT, ...badArgs);
			assert.equal(r.code, 2, `${badArgs.join(" ")}: ${r.out}`);
		}
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("resolveContainedFile blocks sibling prefixes, symlink escapes, and malformed URIs", () => {
	const root = mkdtempSync(join(tmpdir(), "audit-dom-serve-"));
	try {
		const appDir = join(root, "app");
		const siblingDir = join(root, "app-secret");
		mkdirSync(appDir);
		mkdirSync(siblingDir);
		writeFileSync(join(appDir, "index.html"), "<h1>ok</h1>");
		writeFileSync(join(siblingDir, "secret.txt"), "secret");
		symlinkSync(join(siblingDir, "secret.txt"), join(appDir, "leak.txt"));

		const realApp = realpathSync(appDir);
		assert.equal(resolveContainedFile(realApp, "/index.html").status, 200);
		assert.equal(resolveContainedFile(realApp, "/../app-secret/secret.txt").status, 403);
		assert.equal(resolveContainedFile(realApp, "/leak.txt").status, 403);
		assert.equal(resolveContainedFile(realApp, "/100%.png").status, 400);
	} finally {
		rmSync(root, { recursive: true, force: true });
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
				{ selector: "div.table-wrap", overflows: true, overflowsY: false, scrollbarHidden: true, reason: "scrollbar-width: none", hasScrollbarGutter: false },
				{ selector: "div.horiz-only", overflows: true, overflowsY: false, scrollbarHidden: false, reason: "", hasScrollbarGutter: false },
				{ selector: "div.panel", overflows: true, overflowsY: true, scrollbarHidden: false, reason: "", hasScrollbarGutter: false, scrollbarGutter: "auto" },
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
			noWebFontLoaded: true,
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
	// Horizontal-only container must not trigger missing-scrollbar-gutter.
	assert.equal(res.findings.filter((f) => f.id === "missing-scrollbar-gutter").map((f) => f.selector).join(","), "div.panel");
	assert.equal(res.environment.noWebFontLoaded, true);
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

test("browser oracle detects defects, edge cases, failed loads, and redirects accurately", BROWSER_CASE, async (t) => {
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
	assert.match(billing.environment.zoomMethod ?? "", /computed-text-scale-200/);
	assert.deepEqual(billing.inventory.buttonIds.sort(), ["create-btn", "export-btn"]);

	const orders = await auditTarget(join(FIXTURES, "orders-table.html"), { widths: [320, 1280], zoom: 0 });
	const ordersIds = new Set([...orders.errors, ...orders.advisories].map((f) => f.id));
	assert.ok(ordersIds.has("hidden-overflow-scrollbar"), [...ordersIds].join(", "));
	assert.ok(ordersIds.has("narrow-row-target"), [...ordersIds].join(", "));
	assert.ok(ordersIds.has("stacked-loading-indicators"), [...ordersIds].join(", "));
	assert.ok(ordersIds.has("reduced-motion-loop"), [...ordersIds].join(", "));

	// Edge cases: multi-animation reduced motion, accessible name via title/aria-label/aria-hidden, modeless dialog, dark-only scrollbar in light mode.
	const tmp = mkdtempSync(join(tmpdir(), "audit-dom-edge-"));
	const server = createServer((req, res) => {
		if (req.url === "/err500") { res.writeHead(500, { "content-type": "text/html" }); res.end("<h1>Server Error</h1>"); }
		else if (req.url === "/ext-redirect") { res.writeHead(302, { location: "http://example.com/" }); res.end(); }
		else if (req.url === "/blank") { res.writeHead(200, { "content-type": "text/html" }); res.end("<!doctype html><html><body></body></html>"); }
		else { res.writeHead(404); res.end(); }
	});
	try {
		await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
		const base = `http://127.0.0.1:${server.address().port}`;
		await assert.rejects(() => auditTarget(`${base}/err500`, { widths: [1280], zoom: 0 }), /HTTP 500/);
		await assert.rejects(() => auditTarget(`${base}/ext-redirect`, { widths: [1280], zoom: 0 }), /non-local host/);
		await assert.rejects(() => auditTarget(`${base}/blank`, { widths: [1280], zoom: 0 }), /empty rendered inventory/);

		const edgeHtml = join(tmp, "edge.html");
		writeFileSync(
			edgeHtml,
			`<!doctype html><html lang="en"><head><style>
@keyframes appear { from { opacity: 0 } to { opacity: 1 } }
@keyframes pulse { 50% { opacity: 0.4 } }
.multi { animation: appear 1s, pulse 2s infinite; }
.scroll { width: 120px; overflow-x: auto; white-space: nowrap; }
@media (prefers-color-scheme: dark) { .scroll::-webkit-scrollbar { display: none; } }
</style></head><body>
<h1>Edge cases</h1>
<div class="multi">pulse</div>
<button id="titled" title="Close"><svg width="10" height="10"></svg></button>
<button id="svgnamed"><svg role="img" aria-label="Save" width="10" height="10"></svg></button>
<button id="hiddenonly"><span aria-hidden="true">X</span></button>
<dialog open>Modeless 1</dialog><dialog open>Modeless 2</dialog>
<div class="scroll">aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa</div>
</body></html>`,
		);
		const edge = await auditTarget(edgeHtml, { widths: [1280], zoom: 0, theme: "light" });
		assert.ok(edge.errors.some((f) => f.id === "reduced-motion-loop" && f.selector === "div.multi"), JSON.stringify(edge.errors));
		assert.deepEqual(edge.errors.filter((f) => f.id === "unnamed-interactive").map((f) => f.selector), ["button#hiddenonly"]);
		assert.equal(edge.errors.filter((f) => f.id === "stacked-dialogs").length, 0);
		assert.equal(edge.advisories.filter((f) => f.id === "hidden-overflow-scrollbar").length, 0);
	} finally {
		server.close();
		rmSync(tmp, { recursive: true, force: true });
	}
});
