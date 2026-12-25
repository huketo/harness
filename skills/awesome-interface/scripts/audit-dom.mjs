#!/usr/bin/env node
// audit-dom.mjs: executable UI oracle for DOM, computed-style, accessibility, and metamorphic state checks.
// Run `node audit-dom.mjs --help` for usage. Tests: audit-dom.test.mjs.
// Original to this repository (MIT).
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { installGuard, isLocalHost } from "./capture-guard.mjs";
import { launchChromium, repoRoot } from "./find-chromium.mjs";

const HELP = `audit-dom.mjs: executable DOM, computed-style, and metamorphic UI invariant oracle

Usage
  node audit-dom.mjs <file.html | http://localhost:port/path> [options]
  node audit-dom.mjs --help

Options
  --widths 320,1280       viewport widths to check (default: 320,1280)
  --height 900            viewport height (default: 900)
  --zoom 200              also check text zoom percentage on the widest viewport; 0 skips (default: 200)
  --no-reduced-motion     skip the prefers-reduced-motion: reduce pass
  --theme light|dark      preferred color scheme (default: light)
  --root <dir>            app repo root where Playwright is searched first
  --json                  print JSON report only
  --strict                exit 1 on advisory findings as well as error findings

Exit codes
  0  zero error findings (and zero advisories under --strict)
  1  one or more error findings (or advisories under --strict)
  2  bad input, non-local URL, or unavailable Playwright/Chromium`;

/**
 * Authoritative rule registry. Every `owner` points to a real file and heading anchor in `../references/`,
 * verified mechanically by `audit-dom.test.mjs` so prose and executable checks stay in sync.
 */
export const RULES = {
	"horizontal-overflow": {
		severity: "error",
		owner: "references/accessibility.md#motion-timing-and-reflow",
		summary: "Page overflows horizontally beyond the viewport width",
	},
	"nested-interactive": {
		severity: "error",
		owner: "references/accessibility.md#pointer-and-touch-boundaries",
		summary: "Interactive control nested inside another interactive control",
	},
	"stacked-dialogs": {
		severity: "error",
		owner: "references/layout.md#progressive-disclosure-without-hidden-work",
		summary: "Multiple modal dialogs open simultaneously",
	},
	"hidden-overflow-scrollbar": {
		severity: "error",
		owner: "references/layout.md#edges-safe-areas-and-scrolling",
		summary: "Scrollable container hides its scrollbar without an alternate cue",
	},
	"cjk-italic": {
		severity: "error",
		owner: "references/typography.md#numerals-punctuation-and-language",
		summary: "CJK text rendered in synthetic italic or oblique",
	},
	"reduced-motion-loop": {
		severity: "error",
		owner: "references/accessibility.md#motion-timing-and-reflow",
		summary: "Infinite CSS animation still runs under prefers-reduced-motion: reduce",
	},
	"unnamed-interactive": {
		severity: "error",
		owner: "references/accessibility.md#start-with-the-interaction-contract",
		summary: "Visible button or link has no accessible name",
	},
	"cjk-missing-keep-all": {
		severity: "advisory",
		owner: "references/typography.md#numerals-punctuation-and-language",
		summary: "Korean prose uses word-break: normal instead of keep-all",
	},
	"narrow-row-target": {
		severity: "advisory",
		owner: "references/accessibility.md#pointer-and-touch-boundaries",
		summary: "Table/list row with hover or action has only a small link target instead of a full-row click target",
	},
	"missing-scrollbar-gutter": {
		severity: "advisory",
		owner: "references/layout.md#edges-safe-areas-and-scrolling",
		summary: "Scrollable container lacks scrollbar-gutter: stable",
	},
	"decorative-left-accent-border": {
		severity: "advisory",
		owner: "references/layout.md#group-with-space-and-shared-edges",
		summary: "Card/section carries a thick decorative inline-start accent border",
	},
	"chrome-glow-or-gradient-text": {
		severity: "advisory",
		owner: "references/ui.md#surface-structure-and-depth",
		summary: "Gradient-clipped heading text or colored glow shadow on chrome",
	},
	"emoji-in-functional-ui": {
		severity: "advisory",
		owner: "references/writing.md#one-voice-tone-matched-to-stakes",
		summary: "Emoji or decorative sparkle/symbol inside functional UI copy or controls",
	},
	"transition-all": {
		severity: "advisory",
		owner: "references/ui.md#interruptible-state-changes",
		summary: "transition-property uses catch-all `all` instead of named properties",
	},
	"infinite-pulse-indicator": {
		severity: "advisory",
		owner: "references/ui.md#decide-before-animating",
		summary: "Infinite pulsing/pinging animation on indicator or chrome (verify real live state)",
	},
	"duplicate-eyebrow": {
		severity: "advisory",
		owner: "references/writing.md#one-voice-tone-matched-to-stakes",
		summary: "Eyebrow label repeats the heading text directly beneath it",
	},
	"stacked-loading-indicators": {
		severity: "advisory",
		owner: "references/layout.md#design-every-content-state",
		summary: "Spinner/loading banner and inline skeleton placeholders appear alongside populated data",
	},
};

const CJK_RE = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
const HANGUL_RE = /[\uac00-\ud7af]/;
const EMOJI_SYMBOL_RE = /[\p{Extended_Pictographic}\u2728\u2726\u2605\u2606\u2764]/u;

/**
 * Pure classifier over a DOM/computed-style snapshot collected from a rendered page.
 * Exported so unit tests exercise every rule offline without Playwright.
 */
export function evaluateSnapshot(snapshot, passLabel = "default") {
	const findings = [];
	const push = (id, selector, detail) => {
		const rule = RULES[id];
		if (!rule) throw new Error(`unknown rule: ${id}`);
		findings.push({ id, severity: rule.severity, owner: rule.owner, pass: passLabel, selector, detail });
	};

	if (snapshot.overflowPx > 1) {
		push("horizontal-overflow", "html", `scrollWidth exceeds clientWidth by ${snapshot.overflowPx}px`);
	}
	if ((snapshot.openDialogCount ?? 0) > 1) {
		push("stacked-dialogs", "dialog[open]", `${snapshot.openDialogCount} modal dialogs open at once`);
	}
	for (const item of snapshot.nestedInteractive ?? []) {
		push("nested-interactive", item.selector, `${item.tag} nested inside ${item.ancestor}`);
	}
	for (const item of snapshot.unnamedInteractive ?? []) {
		push("unnamed-interactive", item.selector, `${item.tag} has empty accessible name`);
	}
	for (const item of snapshot.scrollContainers ?? []) {
		if (item.overflows && item.scrollbarHidden) {
			push("hidden-overflow-scrollbar", item.selector, `overflow container hides scrollbar (${item.reason})`);
		} else if (item.overflows && !item.hasScrollbarGutter) {
			push("missing-scrollbar-gutter", item.selector, `scrollable container has scrollbar-gutter: ${item.scrollbarGutter || "auto"}`);
		}
	}
	for (const item of snapshot.cjkElements ?? []) {
		if (item.italic) {
			push("cjk-italic", item.selector, `font-style: ${item.fontStyle} on CJK text "${item.sample}"`);
		}
	}
	if (snapshot.isKorean && snapshot.koreanMissingKeepAll?.length) {
		for (const item of snapshot.koreanMissingKeepAll.slice(0, 3)) {
			push("cjk-missing-keep-all", item.selector, `Korean text uses word-break: ${item.wordBreak}`);
		}
	}
	for (const item of snapshot.infiniteAnimations ?? []) {
		if (snapshot.reducedMotion) {
			push("reduced-motion-loop", item.selector, `animation "${item.name}" still runs infinitely under prefers-reduced-motion: reduce`);
		} else if (item.looksLikePulse) {
			push("infinite-pulse-indicator", item.selector, `infinite animation "${item.name}" on small/status element`);
		}
	}
	for (const item of snapshot.narrowRowTargets ?? []) {
		push("narrow-row-target", item.selector, `row (${item.rowWidth}px) only has ${item.linkWidth}px clickable link "${item.label}"`);
	}
	for (const item of snapshot.leftAccentBorders ?? []) {
		push("decorative-left-accent-border", item.selector, `inline-start border ${item.width}px (${item.color}) vs other edges <= ${item.otherMax}px`);
	}
	for (const item of snapshot.glowOrGradientText ?? []) {
		push("chrome-glow-or-gradient-text", item.selector, item.detail);
	}
	for (const item of snapshot.emojiControls ?? []) {
		push("emoji-in-functional-ui", item.selector, `decorative emoji/symbol in "${item.sample}"`);
	}
	for (const item of snapshot.transitionAll ?? []) {
		push("transition-all", item.selector, `transition-property includes "all"`);
	}
	for (const item of snapshot.duplicateEyebrows ?? []) {
		push("duplicate-eyebrow", item.selector, `eyebrow "${item.eyebrow}" repeats heading "${item.heading}"`);
	}
	if (snapshot.hasSpinner && snapshot.hasSkeletonWithData) {
		push("stacked-loading-indicators", "body", "spinner/loading status and inline skeletons appear alongside populated data");
	}

	const environment = {
		declaredFonts: snapshot.declaredFonts ?? [],
		loadedFonts: snapshot.loadedFonts ?? [],
		fontFallbackSuspected: Boolean(snapshot.fontFallbackSuspected),
	};
	return { findings, inventory: snapshot.inventory ?? {}, environment };
}

/**
 * Self-contained browser evaluation script (compatible with `page.evaluate` and `capture.mjs --eval`).
 */
export const COLLECT_SCRIPT = `(() => {
  const CJK = /[\\u3040-\\u30ff\\u3400-\\u9fff\\uac00-\\ud7af]/;
  const HANGUL = /[\\uac00-\\ud7af]/;
  const EMOJI = /[\\p{Extended_Pictographic}\\u2728\\u2726\\u2605\\u2606\\u2764]/u;
  const INTERACTIVE = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="link"]';
  const sel = (el) => {
    if (!el || el.nodeType !== 1) return "unknown";
    if (el.id) return el.tagName.toLowerCase() + "#" + el.id;
    const cls = typeof el.className === "string" ? el.className.trim().split(/\\s+/).filter(Boolean).slice(0, 2).join(".") : "";
    return el.tagName.toLowerCase() + (cls ? "." + cls : "");
  };
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const directText = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent || "").join(" ").trim();
  const norm = (s) => (s || "").replace(/\\s+/g, " ").trim();

  // Inspect authored CSS rules for webkit-scrollbar hiding and transition: all
  const hiddenScrollbarSelectors = new Set();
  const transitionAllSelectors = new Set();
  for (const sheet of [...document.styleSheets]) {
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    const walk = (list) => {
      for (const r of [...list]) {
        if (r.cssRules) walk(r.cssRules);
        if (!r.selectorText || !r.style) continue;
        if (r.selectorText.includes("::-webkit-scrollbar") && (r.style.display === "none" || r.style.width === "0px")) {
          for (const part of r.selectorText.split(",")) hiddenScrollbarSelectors.add(part.replace(/::-webkit-scrollbar.*/, "").trim());
        }
        if (/\\ball\\b/.test(r.style.transition || "") || /\\ball\\b/.test(r.style.transitionProperty || "")) {
          transitionAllSelectors.add(r.selectorText.trim());
        }
      }
    };
    walk(rules);
  }

  const allEls = [...document.querySelectorAll("body *")];
  const nestedInteractive = [];
  const unnamedInteractive = [];
  const scrollContainers = [];
  const cjkElements = [];
  const koreanMissingKeepAll = [];
  const infiniteAnimations = [];
  const narrowRowTargets = [];
  const leftAccentBorders = [];
  const glowOrGradientText = [];
  const emojiControls = [];
  const transitionAll = [];
  const duplicateEyebrows = [];

  const isKorean = (document.documentElement.lang || "").toLowerCase().startsWith("ko") || HANGUL.test(document.body.innerText || "");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Interactive checks
  for (const el of document.querySelectorAll(INTERACTIVE)) {
    if (!visible(el)) continue;
    const anc = el.parentElement?.closest(INTERACTIVE);
    if (anc) nestedInteractive.push({ selector: sel(el), tag: el.tagName.toLowerCase(), ancestor: sel(anc) });
    if (el.tagName === "BUTTON" || el.tagName === "A") {
      const labelBy = (el.getAttribute("aria-labelledby") || "").split(/\\s+/).map((id) => document.getElementById(id)?.textContent || "").join(" ").trim();
      const imgAlt = [...el.querySelectorAll("img[alt]")].map((i) => i.getAttribute("alt") || "").join(" ").trim();
      const name = norm(el.getAttribute("aria-label") || labelBy || el.textContent || imgAlt);
      if (!name) unnamedInteractive.push({ selector: sel(el), tag: el.tagName.toLowerCase() });
    }
  }

  // Open modal count (also checks static dialog elements if any are open)
  const openDialogs = [...document.querySelectorAll("dialog[open], [role='dialog'][aria-modal='true']")].filter(visible);

  // Table row click target check
  for (const tr of document.querySelectorAll("tbody tr")) {
    if (!visible(tr)) continue;
    const trRect = tr.getBoundingClientRect();
    const links = [...tr.querySelectorAll("a[href]")].filter(visible);
    if (links.length === 1 && !tr.hasAttribute("onclick")) {
      const lr = links[0].getBoundingClientRect();
      const stretched = [...links].some((l) => {
        const after = getComputedStyle(l, "::after");
        return after.content !== "none" && after.position === "absolute";
      });
      if (!stretched && trRect.width > 0 && lr.width / trRect.width < 0.25) {
        narrowRowTargets.push({ selector: sel(tr), rowWidth: Math.round(trRect.width), linkWidth: Math.round(lr.width), label: norm(links[0].textContent).slice(0, 24) });
      }
    }
  }

  let hasSpinner = false;
  let hasSkeletonWithData = false;
  for (const el of allEls) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const txt = directText(el);

    // Scrollbars
    const ox = cs.overflowX, oy = cs.overflowY;
    const isScrollableX = (ox === "auto" || ox === "scroll") && el.scrollWidth > el.clientWidth + 1;
    const isScrollableY = (oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1;
    if (isScrollableX || isScrollableY) {
      let webkitHidden = false;
      for (const s of hiddenScrollbarSelectors) {
        try { if (s && el.matches(s)) webkitHidden = true; } catch {}
      }
      const hidden = cs.scrollbarWidth === "none" || webkitHidden;
      scrollContainers.push({
        selector: sel(el),
        overflows: true,
        scrollbarHidden: hidden,
        reason: cs.scrollbarWidth === "none" ? "scrollbar-width: none" : webkitHidden ? "::-webkit-scrollbar display: none" : "",
        hasScrollbarGutter: (cs.scrollbarGutter || "").includes("stable"),
        scrollbarGutter: cs.scrollbarGutter || "auto",
      });
    }

    // CJK italic & keep-all
    if (txt && CJK.test(txt) && (cs.fontStyle === "italic" || cs.fontStyle === "oblique")) {
      cjkElements.push({ selector: sel(el), italic: true, fontStyle: cs.fontStyle, sample: txt.slice(0, 24) });
    }
    if (isKorean && txt.length >= 20 && HANGUL.test(txt) && cs.wordBreak === "normal" && ["P", "LI", "DD", "FIGCAPTION", "ASIDE", "BLOCKQUOTE"].includes(el.tagName)) {
      koreanMissingKeepAll.push({ selector: sel(el), wordBreak: cs.wordBreak });
    }

    // Infinite animations
    if (cs.animationName && cs.animationName !== "none" && cs.animationIterationCount === "infinite" && cs.animationPlayState !== "paused") {
      const name = cs.animationName;
      const smallDot = r.width <= 24 && r.height <= 24;
      const looksLikePulse = /pulse|ping|blink|glow|breathe/i.test(name) || (smallDot && !/spin|rotate/i.test(name));
      if (/spin|rotate/i.test(name) || /spinner/i.test(el.className || "")) hasSpinner = true;
      infiniteAnimations.push({ selector: sel(el), name, looksLikePulse });
    }

    // Skeleton alongside data
    if (/skeleton|shimmer/i.test(el.className || "") && el.parentElement && norm(el.parentElement.textContent).length > 0) {
      hasSkeletonWithData = true;
    }

    // Decorative left accent border
    const bl = parseFloat(cs.borderLeftWidth) || 0;
    const otherMax = Math.max(parseFloat(cs.borderTopWidth) || 0, parseFloat(cs.borderRightWidth) || 0, parseFloat(cs.borderBottomWidth) || 0);
    if (bl >= 3 && otherMax <= 1.5 && !["BLOCKQUOTE", "HR"].includes(el.tagName) && r.width >= 120) {
      const m = /rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/.exec(cs.borderLeftColor);
      if (m) {
        const [R, G, B] = [Number(m[1]), Number(m[2]), Number(m[3])];
        if (Math.max(R, G, B) - Math.min(R, G, B) >= 25) {
          leftAccentBorders.push({ selector: sel(el), width: bl, color: cs.borderLeftColor, otherMax });
        }
      }
    }

    // Gradient text or colored glow shadow
    const bgClip = cs.webkitBackgroundClip || cs.backgroundClip || "";
    if (bgClip === "text" && (cs.color === "rgba(0, 0, 0, 0)" || cs.webkitTextFillColor === "rgba(0, 0, 0, 0)")) {
      glowOrGradientText.push({ selector: sel(el), detail: "gradient-clipped transparent text" });
    }
    if (cs.boxShadow && cs.boxShadow !== "none") {
      const sm = /rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)[^)]*\\)\\s+-?\\d+px\\s+-?\\d+px\\s+(\\d+)px/.exec(cs.boxShadow);
      if (sm) {
        const [R, G, B, blur] = [Number(sm[1]), Number(sm[2]), Number(sm[3]), Number(sm[4])];
        if (blur >= 12 && Math.max(R, G, B) - Math.min(R, G, B) >= 35) {
          glowOrGradientText.push({ selector: sel(el), detail: "colored glow box-shadow (" + cs.boxShadow.slice(0, 48) + ")" });
        }
      }
    }

    // Emoji in functional UI
    if (["H1", "H2", "H3", "H4", "BUTTON", "A", "LABEL", "TH"].includes(el.tagName) || /badge|eyebrow/i.test(el.className || "")) {
      const full = norm(el.textContent);
      if (full && EMOJI.test(full) && !emojiControls.some((e) => e.sample === full.slice(0, 32))) {
        emojiControls.push({ selector: sel(el), sample: full.slice(0, 32) });
      }
    }

    // Duplicate eyebrow above heading
    if (/^H[1-3]$/.test(el.tagName)) {
      const prev = el.previousElementSibling;
      if (prev && visible(prev) && norm(prev.textContent) && norm(prev.textContent).length <= 40) {
        const hText = norm(el.textContent).toLowerCase();
        const eText = norm(prev.textContent).toLowerCase();
        if (eText === hText || (eText.length >= 3 && hText.includes(eText))) {
          duplicateEyebrows.push({ selector: sel(prev), eyebrow: norm(prev.textContent), heading: norm(el.textContent) });
        }
      }
    }
  }

  for (const s of transitionAllSelectors) transitionAll.push({ selector: s });

  const bodyFont = getComputedStyle(document.body).fontFamily || "";
  const declaredFonts = bodyFont.split(",").map((f) => f.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
  const loadedFonts = [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/^["']|["']$/g, ""));
  const generic = new Set(["system-ui", "sans-serif", "serif", "monospace", "ui-sans-serif", "ui-serif", "ui-monospace"]);
  const primaryCustom = declaredFonts.find((f) => !generic.has(f.toLowerCase()));
  const fontFallbackSuspected = Boolean(primaryCustom && !loadedFonts.some((f) => f.toLowerCase() === primaryCustom.toLowerCase()));

  const buttons = [...document.querySelectorAll("button")].filter(visible);
  const inventory = {
    headings: document.querySelectorAll("h1, h2, h3").length,
    buttons: buttons.length,
    buttonIds: buttons.map((b) => b.id).filter(Boolean),
    links: [...document.querySelectorAll("a[href]")].filter(visible).length,
    tableRows: document.querySelectorAll("tbody tr").length,
    textChars: norm(document.body.innerText).length,
  };

  return {
    overflowPx: Math.max(0, Math.round(document.documentElement.scrollWidth - document.documentElement.clientWidth)),
    openDialogCount: openDialogs.length,
    nestedInteractive,
    unnamedInteractive,
    scrollContainers,
    cjkElements,
    isKorean,
    koreanMissingKeepAll,
    reducedMotion,
    infiniteAnimations,
    narrowRowTargets,
    leftAccentBorders,
    glowOrGradientText,
    emojiControls,
    transitionAll,
    duplicateEyebrows,
    hasSpinner,
    hasSkeletonWithData,
    declaredFonts,
    loadedFonts: [...new Set(loadedFonts)],
    fontFallbackSuspected,
    inventory,
  };
})()`;

const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript", ".mjs": "application/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".json": "application/json" };

function serveFileDir(filePath) {
	const dir = dirname(filePath);
	const server = createServer((req, res) => {
		if (!["GET", "HEAD"].includes(req.method || "")) { res.writeHead(405); res.end(); return; }
		const rel = decodeURIComponent((req.url || "/").split(/[?#]/)[0]).replace(/^\/+/, "");
		const full = resolve(dir, rel || ".");
		if (!full.startsWith(dir) || !existsSync(full) || !statSync(full).isFile()) { res.writeHead(404); res.end(); return; }
		res.writeHead(200, { "content-type": MIME[extname(full).toLowerCase()] || "application/octet-stream" });
		if (req.method === "HEAD") res.end();
		else res.end(readFileSync(full));
	});
	return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok({ server, url: `http://127.0.0.1:${server.address().port}/${encodeURIComponent(filePath.slice(dir.length + 1))}` })));
}

/** Run the oracle against a local HTML file or local HTTP URL across metamorphic viewports/states. */
export async function auditTarget(target, options = {}) {
	const widths = options.widths ?? [320, 1280];
	const height = options.height ?? 900;
	const zoom = options.zoom ?? 200;
	const checkReducedMotion = options.reducedMotion !== false;
	const theme = options.theme ?? "light";

	let server = null;
	let url = target;
	if (!/^https?:\/\//.test(target)) {
		const abs = resolve(target);
		if (!existsSync(abs) || !statSync(abs).isFile()) throw new Error(`file not found: ${target}`);
		const served = await serveFileDir(abs);
		server = served.server;
		url = served.url;
	} else {
		const host = new URL(target).hostname;
		if (!isLocalHost(host)) throw new Error(`non-local URL refused: ${host}`);
	}

	const launched = await launchChromium({}, { root: repoRoot(options.root, server ? target : undefined) });
	if (launched.error) { server?.close(); throw new Error(launched.error); }

	const browser = launched.browser;
	const allFindings = [];
	const seen = new Set();
	let inventory = {};
	let environment = {};

	const passes = [
		...widths.map((w) => ({ label: `width-${w}`, width: w, zoom: 100, reducedMotion: false })),
		...(zoom && zoom !== 100 ? [{ label: `zoom-${zoom}`, width: Math.max(...widths), zoom, reducedMotion: false }] : []),
		...(checkReducedMotion ? [{ label: "reduced-motion", width: Math.max(...widths), zoom: 100, reducedMotion: true }] : []),
	];

	try {
		for (const p of passes) {
			const ctx = await browser.newContext({
				viewport: { width: p.width, height },
				colorScheme: theme === "dark" ? "dark" : "light",
				reducedMotion: p.reducedMotion ? "reduce" : "no-preference",
				serviceWorkers: "block",
			});
			const guard = installGuard(ctx, {});
			await guard.ready;
			const page = await ctx.newPage();
			try {
				await page.goto(url, { waitUntil: "load" });
				if (p.zoom !== 100) {
					await page.evaluate((z) => { document.documentElement.style.fontSize = `${z}%`; }, p.zoom);
				}
				await page.evaluate(() => document.fonts.ready);
				const snapshot = await page.evaluate(COLLECT_SCRIPT);
				const res = evaluateSnapshot(snapshot, p.label);
				if (p.label === `width-${Math.max(...widths)}`) { inventory = res.inventory; environment = res.environment; }
				for (const f of res.findings) {
					const key = `${f.id}|${f.selector}|${f.id === "reduced-motion-loop" || f.id === "horizontal-overflow" ? f.pass : "any"}`;
					if (!seen.has(key)) { seen.add(key); allFindings.push(f); }
				}
			} finally {
				await guard.releaseAll();
				await ctx.close();
			}
		}
	} finally {
		await browser.close();
		server?.close();
	}

	const errors = allFindings.filter((f) => f.severity === "error");
	const advisories = allFindings.filter((f) => f.severity === "advisory");
	const owners = [...new Set(allFindings.map((f) => f.owner))].sort();
	return { target, passes: passes.map((p) => p.label), errors, advisories, owners, inventory, environment };
}

async function main(argv) {
	if (!argv.length || argv.includes("--help") || argv.includes("-h")) { console.log(HELP); process.exit(argv.length ? 0 : 2); }
	const val = (f, d) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d; };
	const target = argv.find((a, i) => !a.startsWith("--") && (i === 0 || !["--widths", "--height", "--zoom", "--theme", "--root"].includes(argv[i - 1])));
	if (!target) { console.error("audit-dom: target file or local URL required"); process.exit(2); }
	const widths = val("--widths", "320,1280").split(",").map(Number);
	if (widths.some((w) => !w)) { console.error("audit-dom: --widths must be comma-separated numbers"); process.exit(2); }
	const height = Number(val("--height", "900"));
	const zoom = Number(val("--zoom", "200"));
	const theme = val("--theme", "light");
	const jsonMode = argv.includes("--json");
	const strict = argv.includes("--strict");

	try {
		const report = await auditTarget(target, { widths, height, zoom, reducedMotion: !argv.includes("--no-reduced-motion"), theme, root: val("--root") });
		if (jsonMode) {
			console.log(JSON.stringify(report, null, 2));
		} else {
			console.log(`audit-dom: ${report.target} (${report.passes.join(", ")})`);
			console.log(`  errors: ${report.errors.length}, advisories: ${report.advisories.length}`);
			for (const f of [...report.errors, ...report.advisories]) {
				console.log(`  [${f.severity.toUpperCase()}] ${f.id} (${f.pass}) @ ${f.selector}: ${f.detail} -> ${f.owner}`);
			}
			if (report.owners.length) console.log(`  owners to read: ${report.owners.join(", ")}`);
			if (report.environment.fontFallbackSuspected) {
				console.log(`  env note: primary declared font not loaded in browser (${report.environment.declaredFonts[0]}); rendered with fallback`);
			}
			console.log(`  inventory: headings=${report.inventory.headings ?? 0}, buttons=${report.inventory.buttons ?? 0} [${(report.inventory.buttonIds ?? []).join(",")}], links=${report.inventory.links ?? 0}, rows=${report.inventory.tableRows ?? 0}, chars=${report.inventory.textChars ?? 0}`);
		}
		process.exit(report.errors.length > 0 || (strict && report.advisories.length > 0) ? 1 : 0);
	} catch (e) {
		console.error(`audit-dom: ${e.message}`);
		process.exit(2);
	}
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	await main(process.argv.slice(2));
}
