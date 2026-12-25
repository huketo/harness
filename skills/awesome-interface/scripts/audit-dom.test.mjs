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

	// Edge cases: multi-animation reduced motion, Chromium AXTree accessible names, modeless & hidden custom dialogs,
	// axis-aware scrollbars + standard scrollbar-width precedence, zoom-200 with 62.5% root / !important / transition:all,
	// per-pass empty render, subresource redirect blocking, non-fatal blocked image/font/POST notes, and WebSocket origin guard.
	const tmp = mkdtempSync(join(tmpdir(), "audit-dom-edge-"));
	let externalHits = 0;
	let sameOriginWsUpgrades = 0;
	let otherOriginWsUpgrades = 0;
	let nestedCssHits = 0;
	let flipNavCount = 0;
	const otherServer = createServer((_req, res) => {
		externalHits++;
		res.writeHead(200, { "content-type": "text/css" });
		res.end("body { color: red; }");
	});
	otherServer.on("upgrade", (_req, socket) => {
		otherOriginWsUpgrades++;
		socket.destroy();
	});
	const server = createServer((req, res) => {
		if (req.url === "/err500") { res.writeHead(500, { "content-type": "text/html" }); res.end("<h1>Server Error</h1>"); }
		else if (req.url === "/ext-redirect") { res.writeHead(302, { location: "http://example.com/" }); res.end(); }
		else if (req.url === "/flip-redirect") {
			// Preflight sees 200; live browser navigation gets 302 to otherServer, which CDP Fetch must block before connecting.
			flipNavCount++;
			if (flipNavCount === 1) { res.writeHead(200, { "content-type": "text/html" }); res.end("<h1>ok</h1>"); }
			else { res.writeHead(302, { location: `http://127.0.0.1:${otherServer.address().port}/evil` }); res.end(); }
		} else if (req.url === "/blank") { res.writeHead(200, { "content-type": "text/html" }); res.end("<!doctype html><html><body></body></html>"); }
		else if (req.url === "/hide-mobile") {
			res.writeHead(200, { "content-type": "text/html" });
			res.end(`<!doctype html><html><head><style>@media (max-width: 600px) { .wrap { opacity: 0; } }</style></head><body><div class="wrap"><p>Desktop only paragraph text here</p></div></body></html>`);
		} else if (req.url === "/base.css") {
			res.writeHead(302, { location: "/styles/base.css" }); res.end();
		} else if (req.url === "/styles/base.css") {
			res.writeHead(200, { "content-type": "text/css" }); res.end(`@import "./nested.css"; body { margin: 0; }`);
		} else if (req.url === "/styles/nested.css") {
			nestedCssHits++;
			res.writeHead(200, { "content-type": "text/css" }); res.end(`h1 { color: #111; }`);
		} else if (req.url === "/redir-asset.css") {
			res.writeHead(302, { location: `http://127.0.0.1:${otherServer.address().port}/leak.css` });
			res.end();
		} else if (req.url === "/font-redir.css") {
			res.writeHead(302, { location: `http://127.0.0.1:${otherServer.address().port}/fonts/demo.css` });
			res.end();
		} else if (req.url === "/with-redir-css") {
			res.writeHead(200, { "content-type": "text/html" });
			res.end(`<!doctype html><html><head><link rel="stylesheet" href="/redir-asset.css"></head><body><h1>Wide</h1><div style="width:2000px">x</div></body></html>`);
		} else if (req.url === "/spa-dash") {
			res.writeHead(200, { "content-type": "text/html" });
			res.end(`<!doctype html><html><body><div id="app">Loading</div><script>history.replaceState(null, "", "/spa-login"); document.getElementById("app").innerHTML = "<h1>Sign in</h1>";</script></body></html>`);
		} else if (req.url === "/trunc-page") {
			res.writeHead(200, { "content-type": "text/html" });
			res.end(`<!doctype html><html><head><script src="/trunc.js"></script></head><body><h1>Trunc</h1></body></html>`);
		} else if (req.url === "/trunc.js") {
			res.writeHead(200, { "content-type": "application/javascript", "content-length": "500" });
			res.write("console.log(");
			req.socket.destroy();
		} else if (req.url === "/dash") {
			res.writeHead(302, { location: "/login" });
			res.end();
		} else if (req.url === "/login") {
			res.writeHead(200, { "content-type": "text/html" });
			res.end("<!doctype html><html><body><h1>Sign in</h1><img src='/missing-logo.png' alt='logo'><script>fetch('/api/orders').catch(() => {});</script></body></html>");
		} else if (req.url === "/api/orders") {
			res.writeHead(500);
			res.end("err");
		} else if (req.url === "/w.js") {
			res.writeHead(200, { "content-type": "application/javascript" });
			res.end(`new WebSocket("ws://127.0.0.1:${otherServer.address().port}/from-worker"); new WebSocket("ws://" + location.host + "/worker-same");`);
		} else if (req.url === "/popup-redir") {
			res.writeHead(302, { location: `http://127.0.0.1:${otherServer.address().port}/popup-leak` });
			res.end();
		} else if (req.url === "/sw.js") {
			res.writeHead(200, { "content-type": "application/javascript" });
			res.end(`fetch("/popup-redir");`);
		} else if (req.url === "/") {
			res.writeHead(200, { "content-type": "text/html" });
			res.end(`<!doctype html><html><head>
				<link rel="stylesheet" href="/base.css">
				<link rel="stylesheet" href="/font-redir.css">
				<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400&display=swap">
			</head><body>
				<h1>App</h1>
				<img src="https://example.com/avatar.png" alt="avatar">
				<div style="width:2000px">wide</div>
				<script>
					fetch("/api/log", { method: "POST", body: "{}" }).catch(() => {});
					window.open("/popup-redir");
					new SharedWorker("/sw.js");
					new Worker("/w.js");
					new WebSocket("ws://" + location.host + "/ws");
					new WebSocket("ws://127.0.0.1:${otherServer.address().port}/ws");
				</script>
			</body></html>`);
		} else { res.writeHead(404); res.end(); }
	});
	server.on("upgrade", (req, socket) => {
		sameOriginWsUpgrades++;
		const key = req.headers["sec-websocket-key"];
		if (key) {
			socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n");
		}
		socket.end();
	});
	try {
		await new Promise((ok) => otherServer.listen(0, "127.0.0.1", ok));
		await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
		const base = `http://127.0.0.1:${server.address().port}`;
		await assert.rejects(() => auditTarget(`${base}/err500`, { widths: [1280], zoom: 0 }), /HTTP 500/);
		await assert.rejects(() => auditTarget(`${base}/ext-redirect`, { widths: [1280], zoom: 0 }), /non-local host/);
		await assert.rejects(() => auditTarget(`${base}/flip-redirect`, { widths: [1280], zoom: 0, reducedMotion: false }));
		assert.equal(externalHits, 0, "live navigation redirect must not reach other origin");
		await assert.rejects(() => auditTarget(`${base}/blank`, { widths: [1280], zoom: 0 }), /empty rendered inventory in pass width-1280/);
		await assert.rejects(() => auditTarget(`${base}/hide-mobile`, { widths: [320, 1280], zoom: 0 }), /empty rendered inventory in pass width-320/);

		// Subresource redirect to another origin must never reach otherServer, must report failedAssets, and still return findings.
		const redir = await auditTarget(`${base}/with-redir-css`, { widths: [1280], zoom: 0, reducedMotion: false });
		assert.equal(externalHits, 0, "redirected stylesheet must not reach other origin");
		assert.ok(redir.environment.failedAssets.length > 0, JSON.stringify(redir.environment));
		assert.ok(redir.errors.some((f) => f.id === "horizontal-overflow"), "overflow finding must still be returned");

		// Root URL without trailing slash: same-origin CSS redirect preserves relative @import, redirected font stays a note,
		// blocked Google Fonts/img/POST/cross-origin WS stay notes, and same-origin WS connects.
		const notesRes = await auditTarget(base, { widths: [1280], zoom: 0, reducedMotion: false });
		assert.equal(externalHits, 0, "redirected font stylesheet must not reach other origin");
		assert.equal(nestedCssHits, 1, "same-origin redirected stylesheet must resolve relative @import");
		assert.deepEqual(notesRes.environment.failedAssets, []);
		assert.ok(notesRes.environment.blockedRequests.length >= 4, JSON.stringify(notesRes.environment.blockedRequests));
		assert.ok(notesRes.errors.some((f) => f.id === "horizontal-overflow"));
		assert.ok(sameOriginWsUpgrades >= 1, "same-origin WebSocket must connect even without trailing slash");
		assert.equal(otherOriginWsUpgrades, 0, "cross-origin WebSocket must be blocked");

		// Same-origin redirect (/dash -> /login) reports finalUrl + redirected flag, and 404 img / 500 API stay in failedSubresources.
		const dashRes = await auditTarget(`${base}/dash`, { widths: [1280], zoom: 0, reducedMotion: false });
		assert.equal(dashRes.environment.redirected, true);
		assert.equal(dashRes.finalUrl, `${base}/login`);
		assert.deepEqual(dashRes.environment.failedAssets, []);
		assert.ok(dashRes.environment.failedSubresources.some((s) => s.includes("/missing-logo.png")), JSON.stringify(dashRes.environment.failedSubresources));
		assert.ok(dashRes.environment.failedSubresources.some((s) => s.includes("/api/orders")), JSON.stringify(dashRes.environment.failedSubresources));

		// SPA client-side history.replaceState redirect is captured in finalUrl and redirected flag.
		const spaRes = await auditTarget(`${base}/spa-dash`, { widths: [1280], zoom: 0, reducedMotion: false });
		assert.equal(spaRes.environment.redirected, true);
		assert.equal(spaRes.finalUrl, `${base}/spa-login`);

		// Truncated upstream script through proxy fails fast (does not hang 30s) and reports failedAssets.
		const truncRes = await auditTarget(`${base}/trunc-page`, { widths: [1280], zoom: 0, reducedMotion: false });
		assert.ok(truncRes.environment.failedAssets.some((s) => s.includes("/trunc.js")), JSON.stringify(truncRes.environment.failedAssets));

		const edgeHtml = join(tmp, "edge.html");
		writeFileSync(
			edgeHtml,
			`<!doctype html><html lang="en"><head><style>
@keyframes appear { from { opacity: 0 } to { opacity: 1 } }
@keyframes wobble { 50% { transform: translateX(4px); } }
@keyframes fadePulse { 50% { opacity: 0.4; } }
@keyframes shimmer { to { transform: translateX(100%); } }
.multi { animation: appear 1s, wobble 2s infinite; }
.opacity-only { animation: fadePulse 2s infinite; }
.live::before { content: ""; display: inline-block; width: 8px; height: 8px; animation: wobble 1s infinite; }
.card-shimmer { position: relative; width: 300px; height: 120px; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.02); }
.card-shimmer::after { content: ""; position: absolute; inset: 0; animation: shimmer 1.5s infinite; }
.oklch-card { width: 240px; padding: 12px; border-left: 4px solid oklch(0.606 0.25 292.7); box-shadow: 0 0 24px color-mix(in srgb, #8b5cf6 80%, white); }
.scroll-dark { width: 120px; overflow-x: auto; white-space: nowrap; }
@media (prefers-color-scheme: dark) { .scroll-dark::-webkit-scrollbar { display: none; } }
.scroll-horiz { width: 120px; overflow-x: auto; white-space: nowrap; }
.scroll-horiz::-webkit-scrollbar { width: 0; height: 12px; }
.scroll-thin { width: 120px; overflow-x: auto; white-space: nowrap; scrollbar-width: thin; }
.scroll-thin::-webkit-scrollbar { display: none; }
.scroll-colored { width: 120px; overflow-x: auto; white-space: nowrap; scrollbar-color: #1d4ed8 #ffffff; }
.scroll-colored::-webkit-scrollbar { display: none; }
a.pseudo-named::before { content: "Close"; }
.closed-overlay { opacity: 0; pointer-events: none; position: fixed; inset: 0; }
</style></head><body>
<h1>Edge cases</h1>
<div class="multi">wobble</div>
<div class="opacity-only">calm fade</div>
<span class="live">Live</span>
<div class="card-shimmer">Shimmer card</div>
<div class="oklch-card">OKLCH accent and glow</div>
<img id="save-img" alt="Save settings" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">
<button id="titled" title="Close"><svg width="10" height="10"></svg></button>
<button id="svgnamed"><svg role="img" aria-label="Save" width="10" height="10"></svg></button>
<button id="imglabelled" aria-labelledby="save-img"><svg width="10" height="10"></svg></button>
<a id="pseudolink" href="#x" class="pseudo-named"></a>
<a id="legal" href="#l">© 2026 Acme™</a>
<button id="next">Next ▶</button>
<button id="gear">⚙️ Settings</button>
<button id="hiddenonly"><span aria-hidden="true">X</span></button>
<button id="icontag" role="tab"><svg width="10" height="10"></svg></button>
<div id="divbtn" role="button" style="width:20px;height:20px"></div>
<input id="unlabelled-txt" type="text">
<dialog open>Modeless 1</dialog><dialog open>Modeless 2</dialog>
<div class="closed-overlay"><div role="dialog" aria-modal="true">Hidden 1</div><div role="dialog" aria-modal="true">Hidden 2</div></div>
<div class="scroll-dark">aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa</div>
<div class="scroll-horiz">bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb</div>
<div class="scroll-thin">cccccccccccccccccccccccccccccccccccccccccccccccccccc</div>
<div class="scroll-colored">dddddddddddddddddddddddddddddddddddddddddddddddddddd</div>
</body></html>`,
		);
		const edge = await auditTarget(edgeHtml, { widths: [1280], zoom: 0, theme: "light" });
		assert.ok(edge.errors.some((f) => f.id === "reduced-motion-loop" && f.selector === "div.multi"), JSON.stringify(edge.errors));
		assert.ok(edge.errors.some((f) => f.id === "reduced-motion-loop" && f.selector === "span.live::before"), JSON.stringify(edge.errors));
		assert.ok(!edge.errors.some((f) => f.id === "reduced-motion-loop" && f.selector === "div.opacity-only"), JSON.stringify(edge.errors));
		assert.ok(edge.advisories.some((f) => f.id === "reduced-motion-opacity-loop" && f.selector === "div.opacity-only"), JSON.stringify(edge.advisories));
		assert.ok(!edge.advisories.some((f) => f.id === "infinite-pulse-indicator" && f.selector === "div.card-shimmer::after"), JSON.stringify(edge.advisories));
		assert.ok(!edge.advisories.some((f) => f.id === "chrome-glow-or-gradient-text" && f.selector === "div.card-shimmer"), JSON.stringify(edge.advisories));
		assert.ok(edge.advisories.some((f) => f.id === "decorative-left-accent-border" && f.selector === "div.oklch-card"), JSON.stringify(edge.advisories));
		assert.ok(edge.advisories.some((f) => f.id === "chrome-glow-or-gradient-text" && f.selector === "div.oklch-card"), JSON.stringify(edge.advisories));
		assert.deepEqual(edge.advisories.filter((f) => f.id === "emoji-in-functional-ui").map((f) => f.selector), ["button#gear"]);
		assert.deepEqual(edge.errors.filter((f) => f.id === "unnamed-interactive").map((f) => f.selector).sort(), ["button#hiddenonly", "button#icontag", "div#divbtn", "input#unlabelled-txt"]);
		assert.equal(edge.errors.filter((f) => f.id === "stacked-dialogs").length, 0);
		assert.equal(edge.advisories.filter((f) => f.id === "hidden-overflow-scrollbar").length, 0);

		// Clipped horizontal overflow under body { overflow-x: hidden } is reported as an advisory, not a scrollable-overflow error.
		const clippedHtml = join(tmp, "clipped.html");
		writeFileSync(clippedHtml, `<!doctype html><html lang="en"><body style="margin:0;overflow-x:hidden"><h1>Clipped</h1><div style="width:2000px">off-canvas</div></body></html>`);
		const clipped = await auditTarget(clippedHtml, { widths: [1280], zoom: 0, reducedMotion: false });
		assert.equal(clipped.errors.filter((f) => f.id === "horizontal-overflow").length, 0);
		assert.ok(clipped.advisories.some((f) => f.id === "clipped-horizontal-overflow"), JSON.stringify(clipped.advisories));

		// Fade-in entrance animation AND below-the-fold IntersectionObserver reveal must settle;
		// paused/exit animations and display:contents text wrappers must stay visible.
		const fadeHtml = join(tmp, "fade.html");
		writeFileSync(
			fadeHtml,
			`<!doctype html><html lang="en" style="scroll-behavior:smooth"><head><style>
@keyframes up { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes out { from { opacity: 1; } to { opacity: 0; } }
@keyframes hide { from { visibility: visible; } to { visibility: hidden; } }
main { animation: up 0.6s ease 0.15s both; }
.hero { min-height: 1100px; }
.reveal { opacity: 0; transition: opacity 0.4s ease; }
.reveal.in { opacity: 1; }
.card { border-left: 4px solid rgb(139, 92, 246); width: 240px; padding: 8px; }
.toast { animation: out 0.3s 5s forwards; }
.rev-fade { animation: up 0.3s 5s reverse forwards; }
.delayed-hide { animation: hide 0.3s 5s forwards; }
.paused-head { animation: out 1s paused; }
</style></head><body><main>
<section class="hero"><h1 class="paused-head">Hero</h1><div class="toast"><p>Notice</p></div><p class="rev-fade">Stay</p><p class="delayed-hide">Visible now</p></section>
<section class="reveal" id="below">
<h2>✨ Below fold</h2>
<div class="card"><button><a href="#x">Nested</a></button><button id="blank-icon"><svg width="10" height="10"></svg></button></div>
</section>
<script>
const obs = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) e.target.classList.add("in");
});
obs.observe(document.getElementById("below"));
</script>
</main></body></html>`,
		);
		const fade = await auditTarget(fadeHtml, { widths: [1280], zoom: 0, reducedMotion: false });
		const fadeIds = new Set([...fade.errors, ...fade.advisories].map((f) => f.id));
		for (const id of ["nested-interactive", "unnamed-interactive", "emoji-in-functional-ui", "decorative-left-accent-border"]) {
			assert.ok(fadeIds.has(id), `expected ${id} on fade-in/scroll-reveal page, got ${[...fadeIds].join(", ")}`);
		}

		// display:contents text (including visibility:visible inside visibility:hidden ancestor), reverse/discrete
		// delayed exit animations, and zoom-200 scaling of display:contents text must all work.
		const contentsHtml = join(tmp, "contents.html");
		writeFileSync(
			contentsHtml,
			`<!doctype html><html lang="en"><head><style>
@keyframes up { from { opacity: 0 } to { opacity: 1 } }
@keyframes hide { from { visibility: visible } to { visibility: hidden } }
h1 { animation: up 0.5s 5s reverse forwards; }
.outer { visibility: hidden; }
.inner { display: contents; visibility: visible; font-size: 32px; white-space: nowrap; }
.delayed { animation: hide 0.5s 5s forwards; }
</style></head><body style="margin:0"><h1>Reverse exit heading</h1><p class="delayed">Delayed hide</p><div class="outer"><div class="inner">${"W".repeat(28)}</div></div></body></html>`,
		);
		const contentsRes = await auditTarget(contentsHtml, { widths: [1280], zoom: 200, reducedMotion: false });
		assert.ok(contentsRes.inventory.textChars >= 40, JSON.stringify(contentsRes.inventory));
		assert.ok(contentsRes.errors.some((f) => f.id === "horizontal-overflow" && f.pass === "zoom-200"), JSON.stringify(contentsRes.errors));
		assert.equal(contentsRes.environment.zoomIncomplete, 0);

		// Zoom pass edge cases: 62.5% root must scale 2x (not 3.2x), calc(8px + 0.5rem) must reach full 200%,
		// and transition:all + !important px must still trigger overflow.
		const zoomRootHtml = join(tmp, "zoom-root.html");
		writeFileSync(
			zoomRootHtml,
			`<!doctype html><html lang="en" style="font-size:62.5%"><body style="margin:0"><p style="font-size:1.6rem;white-space:nowrap;width:30ch;margin:0">012345678901234567890123456789</p></body></html>`,
		);
		const zoomRoot = await auditTarget(zoomRootHtml, { widths: [1280], zoom: 200, reducedMotion: false });
		assert.equal(zoomRoot.errors.filter((f) => f.id === "horizontal-overflow").length, 0, JSON.stringify(zoomRoot.errors));
		assert.equal(zoomRoot.environment.zoomIncomplete, 0);

		const zoomCalcHtml = join(tmp, "zoom-calc.html");
		writeFileSync(
			zoomCalcHtml,
			`<!doctype html><html lang="en"><body style="margin:0"><p style="font-size:calc(8px + 0.5rem);white-space:nowrap;margin:0">${"W".repeat(48)}</p></body></html>`,
		);
		const zoomCalc = await auditTarget(zoomCalcHtml, { widths: [1280], zoom: 200, reducedMotion: false });
		assert.ok(zoomCalc.errors.some((f) => f.id === "horizontal-overflow" && f.pass === "zoom-200"), JSON.stringify(zoomCalc.errors));
		assert.equal(zoomCalc.environment.zoomIncomplete, 0);

		const zoomImpHtml = join(tmp, "zoom-important.html");
		writeFileSync(
			zoomImpHtml,
			`<!doctype html><html lang="en"><head><style>* { transition: all 0.3s; } p { font-size: 16px !important; white-space: nowrap; }</style></head><body><p>${"word ".repeat(30)}</p></body></html>`,
		);
		const zoomImp = await auditTarget(zoomImpHtml, { widths: [1280], zoom: 200, reducedMotion: false });
		assert.ok(zoomImp.errors.some((f) => f.id === "horizontal-overflow" && f.pass === "zoom-200"), JSON.stringify(zoomImp.errors));
		assert.equal(zoomImp.environment.zoomIncomplete, 0);
	} finally {
		server.close();
		otherServer.close();
		rmSync(tmp, { recursive: true, force: true });
	}
});
