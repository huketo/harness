#!/usr/bin/env node
// audit-dom.mjs: executable UI oracle for DOM, computed-style, accessibility, and metamorphic state checks.
// Run `node audit-dom.mjs --help` for usage. Tests: audit-dom.test.mjs.
// Original to this repository (MIT).
import { createServer } from "node:http";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, extname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { decide, isLocalHost } from "./capture-guard.mjs";
import { launchChromium, repoRoot } from "./find-chromium.mjs";

const HELP = `audit-dom.mjs: executable DOM, computed-style, and metamorphic UI invariant oracle

Usage
  node audit-dom.mjs <file.html | http://localhost:port/path> [options]
  node audit-dom.mjs --help

Options
  --widths 320,1280       viewport widths to check (positive integers, default: 320,1280)
  --height 900            viewport height (positive integer, default: 900)
  --zoom 200              text-scale percentage on the widest viewport; 0 skips (default: 200)
  --no-reduced-motion     skip the prefers-reduced-motion: reduce pass
  --theme light|dark      preferred color scheme (default: light)
  --root <dir>            app repo root where Playwright is searched first
  --json                  print JSON report only
  --strict                exit 1 on advisory findings as well as error findings

Limits
  Checks the initial loaded DOM state only (modals or panels opened by clicks are not exercised, and
  scroll-reveal settling scrolls the document only, not inner scroll containers).
  The --zoom pass scales root font-size first and falls back to computed text scaling for px-sized
  text; it approximates text resize and is not identical to native browser page zoom.

Exit codes
  0  zero error findings (and zero advisories under --strict)
  1  one or more error findings (or advisories under --strict)
  2  bad input, non-local URL/redirect, failed page/subresource load, empty render, or no browser`;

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
	"hidden-overflow-scrollbar": {
		severity: "advisory",
		owner: "references/layout.md#edges-safe-areas-and-scrolling",
		summary: "Scrollable container hides its scrollbar (waive only when an explicit scroll cue exists)",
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
		summary: "Vertically scrollable container lacks scrollbar-gutter: stable",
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
		push("stacked-dialogs", "dialog:modal", `${snapshot.openDialogCount} modal dialogs open at once`);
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
		} else if (item.overflowsY && !item.hasScrollbarGutter) {
			push("missing-scrollbar-gutter", item.selector, `vertically scrollable container has scrollbar-gutter: ${item.scrollbarGutter || "auto"}`);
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
		noWebFontLoaded: Boolean(snapshot.noWebFontLoaded),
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
  const clsStr = (el) => typeof el.className === "string" ? el.className : (el.getAttribute && el.getAttribute("class")) || "";
  const sel = (el) => {
    if (!el || el.nodeType !== 1) return "unknown";
    if (el.id) return el.tagName.toLowerCase() + "#" + el.id;
    const cls = clsStr(el).trim().split(/\\s+/).filter(Boolean).slice(0, 2).join(".");
    return el.tagName.toLowerCase() + (cls ? "." + cls : "");
  };
  const layoutVisible = (el) => {
    if (typeof el.checkVisibility === "function") {
      if (!el.checkVisibility({ visibilityProperty: true })) return false;
    } else {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const visible = (el) => {
    if (!layoutVisible(el)) return false;
    if (typeof el.checkVisibility === "function") {
      return el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    }
    return parseFloat(getComputedStyle(el).opacity) !== 0;
  };
  const directText = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent || "").join(" ").trim();
  const norm = (s) => (s || "").replace(/\\s+/g, " ").trim();
  const pseudoText = (el, pseudo) => {
    const c = getComputedStyle(el, pseudo).content || "";
    if (!c || c === "none" || c === "normal") return "";
    const parts = [...c.matchAll(/"((?:\\\\.|[^"\\\\])*)"|'((?:\\\\.|[^'\\\\])*)'/g)].map((m) => m[1] ?? m[2] ?? "");
    return norm(parts.join(" "));
  };

  // Fallback accessible-name computation for offline/standalone COLLECT_SCRIPT use; auditTarget overrides with Chromium's AXTree.
  const walkText = (node, fromLabelledBy = false) => {
    if (!node) return "";
    if (node.nodeType === 3) return node.textContent || "";
    if (node.nodeType !== 1) return "";
    if (!fromLabelledBy && node.getAttribute("aria-hidden") === "true") return "";
    const cs = getComputedStyle(node);
    if (!fromLabelledBy && (cs.display === "none" || cs.visibility === "hidden")) return "";
    const ownLabel = norm(node.getAttribute("aria-label"));
    if (ownLabel) return ownLabel;
    if (node.tagName === "IMG") return norm(node.getAttribute("alt"));
    if (node.tagName.toLowerCase() === "svg") {
      const titleEl = node.querySelector(":scope > title");
      if (titleEl) return norm(titleEl.textContent);
    }
    const before = pseudoText(node, "::before");
    const after = pseudoText(node, "::after");
    return [before, ...[...node.childNodes].map((c) => walkText(c, false)), after].filter(Boolean).join(" ");
  };
  const accessibleName = (el) => {
    const labelledBy = (el.getAttribute("aria-labelledby") || "").trim();
    if (labelledBy) {
      const parts = labelledBy.split(/\\s+/).map((id) => norm(walkText(document.getElementById(id), true))).filter(Boolean);
      if (parts.length) return parts.join(" ");
    }
    const ariaLabel = norm(el.getAttribute("aria-label"));
    if (ariaLabel) return ariaLabel;
    const inner = norm(walkText(el, false));
    if (inner) return inner;
    return norm(el.getAttribute("title"));
  };

  // Inspect authored CSS rules for transition: all (computed transition-property splits shorthands).
  const transitionAllSelectors = new Set();
  for (const sheet of [...document.styleSheets]) {
    if (sheet.ownerNode && sheet.ownerNode.hasAttribute && sheet.ownerNode.hasAttribute("data-audit-zoom-freeze")) continue;
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    const walk = (list) => {
      for (const r of [...list]) {
        if (r.cssRules) walk(r.cssRules);
        if (!r.selectorText || !r.style) continue;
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
      if (!accessibleName(el)) unnamedInteractive.push({ selector: sel(el), tag: el.tagName.toLowerCase() });
    }
  }

  // Count modal dialogs only: native dialog:modal (showModal) plus visible non-native [role=dialog][aria-modal=true].
  const nativeModals = [...document.querySelectorAll("dialog:modal")].filter(visible);
  const customModals = [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].filter((el) => el.tagName !== "DIALOG" && visible(el));
  const openDialogCount = nativeModals.length + customModals.length;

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
    if (!layoutVisible(el)) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const cls = clsStr(el);

    // Infinite animations: evaluate each comma-separated animation independently (even if frame 0 is opacity: 0).
    if (cs.animationName && cs.animationName !== "none") {
      const names = cs.animationName.split(",").map((s) => s.trim());
      const counts = (cs.animationIterationCount || "1").split(",").map((s) => s.trim());
      const states = (cs.animationPlayState || "running").split(",").map((s) => s.trim());
      for (let i = 0; i < names.length; i++) {
        const name = names[i];
        const count = counts[i % counts.length];
        const state = states[i % states.length];
        if (!name || name === "none" || count !== "infinite" || state === "paused") continue;
        const smallDot = r.width <= 24 && r.height <= 24;
        const looksLikePulse = /pulse|ping|blink|glow|breathe/i.test(name) || (smallDot && !/spin|rotate/i.test(name));
        if (/spin|rotate/i.test(name) || /spinner/i.test(cls)) hasSpinner = true;
        infiniteAnimations.push({ selector: sel(el), name, looksLikePulse });
      }
    }

    if (!visible(el)) continue;
    const txt = directText(el);

    // Scrollbars: standard scrollbar-width or scrollbar-color overrides ::-webkit-scrollbar in Chromium; check active scroll axis.
    const ox = cs.overflowX, oy = cs.overflowY;
    const isScrollableX = (ox === "auto" || ox === "scroll") && el.scrollWidth > el.clientWidth + 1;
    const isScrollableY = (oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1;
    if (isScrollableX || isScrollableY) {
      const usesWebkit = (!cs.scrollbarWidth || cs.scrollbarWidth === "auto") && (!cs.scrollbarColor || cs.scrollbarColor === "auto");
      const sb = usesWebkit ? getComputedStyle(el, "::-webkit-scrollbar") : null;
      const webkitHidden = Boolean(
        usesWebkit && sb && (
          sb.display === "none"
          || (isScrollableY && sb.width === "0px")
          || (isScrollableX && sb.height === "0px")
        ),
      );
      const hidden = cs.scrollbarWidth === "none" || webkitHidden;
      scrollContainers.push({
        selector: sel(el),
        overflows: true,
        overflowsY: isScrollableY,
        scrollbarHidden: hidden,
        reason: cs.scrollbarWidth === "none" ? "scrollbar-width: none" : webkitHidden ? "::-webkit-scrollbar hidden" : "",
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

    // Skeleton alongside data
    if (/skeleton|shimmer/i.test(cls) && el.parentElement && norm(el.parentElement.textContent).length > 0) {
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

    // Gradient text or multi-layer colored glow shadow
    const bgClip = cs.webkitBackgroundClip || cs.backgroundClip || "";
    if (bgClip === "text" && (cs.color === "rgba(0, 0, 0, 0)" || cs.webkitTextFillColor === "rgba(0, 0, 0, 0)")) {
      glowOrGradientText.push({ selector: sel(el), detail: "gradient-clipped transparent text" });
    }
    if (cs.boxShadow && cs.boxShadow !== "none") {
      for (const sm of cs.boxShadow.matchAll(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)[^)]*\\)\\s+-?\\d+px\\s+-?\\d+px\\s+(\\d+)px/g)) {
        const [R, G, B, blur] = [Number(sm[1]), Number(sm[2]), Number(sm[3]), Number(sm[4])];
        if (blur >= 12 && Math.max(R, G, B) - Math.min(R, G, B) >= 35) {
          glowOrGradientText.push({ selector: sel(el), detail: "colored glow box-shadow (" + sm[0].slice(0, 48) + ")" });
          break;
        }
      }
    }

    // Emoji in functional UI
    if (["H1", "H2", "H3", "H4", "BUTTON", "A", "LABEL", "TH"].includes(el.tagName) || /badge|eyebrow/i.test(cls)) {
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
  const noWebFontLoaded = Boolean(primaryCustom && !loadedFonts.some((f) => f.toLowerCase() === primaryCustom.toLowerCase()));

  const bodyHidden = typeof document.body.checkVisibility === "function"
    ? !document.body.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    : (() => { const cs = getComputedStyle(document.body); return cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0; })();
  let visibleTextChars = 0;
  if (!bodyHidden) {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let node;
    while ((node = walker.nextNode())) {
      const t = norm(node.nodeValue);
      if (!t) continue;
      const parent = node.parentElement;
      if (!parent || getComputedStyle(parent).visibility === "hidden") continue;
      let boxAnc = parent;
      while (boxAnc && getComputedStyle(boxAnc).display === "contents") boxAnc = boxAnc.parentElement;
      if (!boxAnc) continue;
      if (typeof boxAnc.checkVisibility === "function") {
        if (!boxAnc.checkVisibility({ opacityProperty: true })) continue;
      } else {
        const bcs = getComputedStyle(boxAnc);
        if (bcs.display === "none" || parseFloat(bcs.opacity) === 0) continue;
      }
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) visibleTextChars += t.length;
    }
  }
  const buttons = [...document.querySelectorAll("button")].filter(visible);
  const inventory = {
    headings: [...document.querySelectorAll("h1, h2, h3")].filter(visible).length,
    buttons: buttons.length,
    buttonIds: buttons.map((b) => b.id).filter(Boolean),
    links: [...document.querySelectorAll("a[href]")].filter(visible).length,
    tableRows: [...document.querySelectorAll("tbody tr")].filter(visible).length,
    textChars: visibleTextChars,
  };

  return {
    overflowPx: Math.max(0, Math.round(document.documentElement.scrollWidth - document.documentElement.clientWidth)),
    openDialogCount,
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
    noWebFontLoaded,
    inventory,
  };
})()`;

const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "application/javascript", ".mjs": "application/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".json": "application/json" };

/** Resolve a URL path strictly inside realDir, rejecting malformed URIs, sibling prefixes, and symlink escapes. */
export function resolveContainedFile(realDir, rawUrlPath) {
	let rel;
	try {
		rel = decodeURIComponent((rawUrlPath || "/").split(/[?#]/)[0]).replace(/^\/+/, "");
	} catch {
		return { status: 400 };
	}
	if (!rel || rel.includes("\0")) return { status: 400 };
	const candidate = resolve(realDir, rel);
	if (!existsSync(candidate)) return { status: 404 };
	let realFull;
	try {
		realFull = realpathSync(candidate);
	} catch {
		return { status: 404 };
	}
	const inside = relative(realDir, realFull);
	if (!inside || inside.startsWith("..") || isAbsolute(inside)) return { status: 403 };
	if (!statSync(realFull).isFile()) return { status: 404 };
	return { status: 200, path: realFull };
}

function serveFileDir(filePath) {
	const realFile = realpathSync(filePath);
	const realDir = realpathSync(dirname(realFile));
	const server = createServer((req, res) => {
		if (!["GET", "HEAD"].includes(req.method || "")) { res.writeHead(405); res.end(); return; }
		const resolved = resolveContainedFile(realDir, req.url || "/");
		if (resolved.status !== 200) { res.writeHead(resolved.status); res.end(); return; }
		res.writeHead(200, { "content-type": MIME[extname(resolved.path).toLowerCase()] || "application/octet-stream" });
		if (req.method === "HEAD") res.end();
		else res.end(readFileSync(resolved.path));
	});
	return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok({ server, url: `http://127.0.0.1:${server.address().port}/${encodeURIComponent(basename(realFile))}` })));
}

/** Manual-redirect preflight so non-2xx responses and redirects to non-local hosts fail before opening a browser. */
async function preflightLocalUrl(url) {
	let current = url;
	for (let hops = 0; hops < 5; hops++) {
		const res = await fetch(current, { redirect: "manual" });
		if (res.status >= 300 && res.status < 400) {
			const loc = res.headers.get("location");
			if (!loc) throw new Error(`redirect ${res.status} with no Location header from ${current}`);
			const next = new URL(loc, current);
			if (!/^https?:$/.test(next.protocol) || !isLocalHost(next.hostname)) {
				throw new Error(`refused redirect to non-local host: ${next.href}`);
			}
			current = next.href;
			continue;
		}
		if (res.status < 200 || res.status >= 300) {
			throw new Error(`target returned HTTP ${res.status}: ${current}`);
		}
		return new URL(current).href;
	}
	throw new Error(`too many redirects from ${url}`);
}

function isExternalFontStylesheet(url, allowedOrigin) {
	try {
		const u = new URL(url);
		if (u.origin === allowedOrigin) return false;
		return /(?:^|\.)(?:fonts\.googleapis\.com|fonts\.gstatic\.com|use\.typekit\.net|fonts\.cdnfonts\.com|rsms\.me)$/.test(u.hostname)
			|| /\/(?:fonts?|pretendard|noto-?sans|spoqa|wanted-sans)\b/i.test(u.pathname);
	} catch {
		return false;
	}
}

function isEmptyInventory(inv) {
	return (inv.textChars ?? 0) === 0 && (inv.headings ?? 0) === 0 && (inv.buttons ?? 0) === 0 && (inv.links ?? 0) === 0;
}

const WIDGET_ROLES = new Set([
	"button", "link", "tab", "menuitem", "menuitemcheckbox", "menuitemradio",
	"switch", "checkbox", "radio", "combobox", "option", "treeitem",
]);

/** Query Chromium's real accessibility tree for visible buttons/links whose computed accessible name is empty. */
async function collectBrowserUnnamedInteractive(cdp) {
	const { nodes } = await cdp.send("Accessibility.getFullAXTree");
	const unnamed = [];
	for (const n of nodes) {
		if (n.ignored) continue;
		const role = n.role?.value;
		if (!WIDGET_ROLES.has(role)) continue;
		if ((n.name?.value || "").trim()) continue;
		if (!n.backendDOMNodeId) continue;
		let resolved;
		try {
			resolved = await cdp.send("DOM.resolveNode", { backendNodeId: n.backendDOMNodeId });
		} catch {
			continue;
		}
		const objectId = resolved?.object?.objectId;
		if (!objectId) continue;
		const { result } = await cdp.send("Runtime.callFunctionOn", {
			objectId,
			returnByValue: true,
			functionDeclaration: `function() {
				if (!this || this.nodeType !== 1) return null;
				const tag = this.tagName.toLowerCase();
				if (tag !== "button" && tag !== "a") return null;
				if (typeof this.checkVisibility === "function" && !this.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
				const r = this.getBoundingClientRect();
				if (r.width <= 0 || r.height <= 0) return null;
				const clsStr = typeof this.className === "string" ? this.className : (this.getAttribute("class") || "");
				const cls = clsStr.trim().split(/\\s+/).filter(Boolean).slice(0, 2).join(".");
				const selector = this.id ? tag + "#" + this.id : tag + (cls ? "." + cls : "");
				return { selector, tag };
			}`,
		});
		if (result?.value) unnamed.push(result.value);
	}
	return unnamed;
}

/** Trigger below-the-fold scroll reveals and fast-forward running finite entrance animations (never paused, infinite, or exit animations). */
async function settleEntranceAnimations(page) {
	await page.evaluate(async () => {
		const twoFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
		await twoFrames();
		const vh = window.innerHeight || 900;
		const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
		if (maxScroll > 0) {
			const steps = Math.min(20, Math.ceil(maxScroll / vh));
			for (let i = 1; i <= steps; i++) {
				window.scrollTo({ top: Math.min(maxScroll, i * vh), behavior: "instant" });
				await twoFrames();
			}
			window.scrollTo({ top: 0, behavior: "instant" });
			await twoFrames();
		}
		for (const anim of document.getAnimations()) {
			if (anim.playState !== "running") continue;
			const timing = anim.effect?.getComputedTiming?.();
			if (!timing || !Number.isFinite(timing.iterations)) continue;
			const frames = anim.effect?.getKeyframes?.() ?? [];
			if (frames.length) {
				const dir = timing.direction || "normal";
				const endsAtStart = dir === "reverse"
					|| (dir === "alternate" && timing.iterations % 2 === 0)
					|| (dir === "alternate-reverse" && timing.iterations % 2 !== 0);
				const endFrame = endsAtStart ? frames[0] : frames[frames.length - 1];
				if (endFrame && (
					(endFrame.opacity !== undefined && parseFloat(String(endFrame.opacity)) === 0)
					|| endFrame.visibility === "hidden"
					|| endFrame.display === "none"
				)) continue;
			}
			try { anim.finish(); } catch {}
		}
		await new Promise((r) => requestAnimationFrame(r));
	});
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
	let allowedOrigin = null;
	if (!/^https?:\/\//.test(target)) {
		const abs = resolve(target);
		if (!existsSync(abs) || !statSync(abs).isFile()) throw new Error(`file not found: ${target}`);
		const served = await serveFileDir(abs);
		server = served.server;
		url = served.url;
		allowedOrigin = new URL(url).origin;
	} else {
		const parsed = new URL(target);
		if (!isLocalHost(parsed.hostname)) throw new Error(`non-local URL refused: ${parsed.hostname}`);
		url = await preflightLocalUrl(target);
		allowedOrigin = new URL(url).origin;
	}
	const allowedParsed = new URL(allowedOrigin);
	const expectedWsProto = allowedParsed.protocol === "https:" ? "wss:" : "ws:";

	const launched = await launchChromium({}, { root: repoRoot(options.root, server ? target : undefined) });
	if (launched.error) { server?.close(); throw new Error(launched.error); }

	const browser = launched.browser;
	// Enforce HTTP origin and read-only policy at the browser CDP level across every target (main page, popups,
	// iframes, dedicated/shared workers) and every redirect hop before Chromium connects.
	const browserCdp = await browser.newBrowserCDPSession();
	await browserCdp.send("Fetch.enable", { patterns: [{ urlPattern: "*", requestStage: "Request" }] });
	const allFindings = [];
	const seen = new Set();
	let inventory = {};
	let environment = {};
	let zoomMethod = null;
	let zoomIncomplete = 0;
	const failedAssets = new Set();
	const blockedRequests = new Set();
	let activePassAssetErrors = [];
	browserCdp.on("Fetch.requestPaused", async (ev) => {
		const d = decide({ method: ev.request.method, url: ev.request.url, postData: ev.request.postData }, { appOrigins: [allowedOrigin] });
		if (d.action === "continue") {
			await browserCdp.send("Fetch.continueRequest", { requestId: ev.requestId }).catch(() => {});
			return;
		}
		const note = `${ev.request.method} ${ev.request.url} (${d.reason})`;
		blockedRequests.add(note);
		const rt = (ev.resourceType || "").toLowerCase();
		if ((rt === "stylesheet" && !isExternalFontStylesheet(ev.request.url, allowedOrigin)) || rt === "script") {
			activePassAssetErrors.push(`${rt} blocked: ${ev.request.url} (${d.reason})`);
		}
		await browserCdp.send("Fetch.failRequest", { requestId: ev.requestId, errorReason: "BlockedByClient" }).catch(() => {});
	});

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
			const page = await ctx.newPage();
			ctx.on("page", (popup) => { popup.close().catch(() => {}); });
			const passAssetErrors = [];
			activePassAssetErrors = passAssetErrors;
			const cdp = await ctx.newCDPSession(page);
			if (typeof ctx.routeWebSocket === "function") {
				await ctx.routeWebSocket("**", (ws) => {
					try {
						const wsUrl = new URL(ws.url());
						if (wsUrl.protocol === expectedWsProto && wsUrl.host === allowedParsed.host) {
							ws.connectToServer();
						} else {
							blockedRequests.add(`WS ${ws.url()} (non-allowed origin)`);
							ws.close({ code: 1008, reason: "blocked by audit-dom local-only guard" });
						}
					} catch {
						blockedRequests.add(`WS ${ws.url()} (invalid URL)`);
						ws.close({ code: 1008, reason: "blocked by audit-dom" });
					}
				});
			}
			page.on("requestfailed", (req) => {
				if (!["stylesheet", "script"].includes(req.resourceType())) return;
				const errText = req.failure()?.errorText || "failed";
				// Requests aborted by Fetch.requestPaused are already classified once using the destination URL.
				if (errText.includes("ERR_BLOCKED_BY_CLIENT")) return;
				if (req.resourceType() === "stylesheet" && isExternalFontStylesheet(req.url(), allowedOrigin)) return;
				passAssetErrors.push(`${req.resourceType()} failed: ${req.url()} (${errText})`);
			});
			page.on("response", (res) => {
				if (res.status() >= 400 && ["stylesheet", "script"].includes(res.request().resourceType())) {
					passAssetErrors.push(`${res.request().resourceType()} HTTP ${res.status()}: ${res.url()}`);
				}
			});
			try {
				const navRes = await page.goto(url, { waitUntil: "load" });
				if (!navRes || navRes.status() >= 400) {
					throw new Error(`navigation failed with HTTP ${navRes ? navRes.status() : "no response"} for ${url}`);
				}
				const finalUrl = new URL(page.url());
				if (!isLocalHost(finalUrl.hostname) || finalUrl.origin !== allowedOrigin) {
					throw new Error(`refused navigation outside allowed local origin: ${finalUrl.href}`);
				}
				await settleEntranceAnimations(page);
				if (p.zoom !== 100) {
					const zoomInfo = await page.evaluate((z) => {
						const factor = z / 100;
						const minTarget = (before) => before * factor - 0.5;
						// Freeze CSS transitions during zoom simulation so `transition: all` cannot delay font-size growth.
						const freeze = document.createElement("style");
						freeze.setAttribute("data-audit-zoom-freeze", "1");
						freeze.textContent = "*, *::before, *::after { transition: none !important; }";
						(document.head || document.documentElement).appendChild(freeze);
						const tracked = [];
						const range = document.createRange();
						for (const el of document.querySelectorAll("body, body *")) {
							const textNodes = [...el.childNodes].filter((n) => n.nodeType === 3 && (n.textContent || "").trim());
							if (!textNodes.length) continue;
							if (getComputedStyle(el).visibility === "hidden") continue;
							let boxAnc = el;
							while (boxAnc && getComputedStyle(boxAnc).display === "contents") boxAnc = boxAnc.parentElement;
							if (!boxAnc) continue;
							if (typeof boxAnc.checkVisibility === "function" && !boxAnc.checkVisibility({ opacityProperty: true })) continue;
							const hasRenderedText = textNodes.some((n) => {
								range.selectNodeContents(n);
								const r = range.getBoundingClientRect();
								return r.width > 0 && r.height > 0;
							});
							if (!hasRenderedText) continue;
							const before = parseFloat(getComputedStyle(el).fontSize);
							if (before > 0) tracked.push([el, before]);
						}
						const rootBefore = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
						document.documentElement.style.setProperty("font-size", `${(rootBefore * factor).toFixed(2)}px`, "important");
						let fixedCount = 0;
						for (const [el, before] of tracked) {
							const after = parseFloat(getComputedStyle(el).fontSize);
							if (after < minTarget(before)) {
								el.style.setProperty("font-size", `${(before * factor).toFixed(2)}px`, "important");
								fixedCount++;
							}
						}
						let unscaled = 0;
						for (const [el, before] of tracked) {
							const finalSize = parseFloat(getComputedStyle(el).fontSize);
							if (finalSize < minTarget(before)) unscaled++;
						}
						const base = fixedCount === 0
							? `root-font-${z}`
							: `root-font-${z} + computed-text-scale-${z} (${fixedCount} fixed-px element(s))`;
						return {
							method: unscaled > 0 ? `${base} [incomplete/unverified: ${unscaled}/${tracked.length} element(s) did not scale]` : base,
							unscaled,
						};
					}, p.zoom);
					zoomMethod = zoomInfo.method;
					zoomIncomplete = zoomInfo.unscaled;
				}
				await page.evaluate(() => document.fonts.ready);
				for (const err of passAssetErrors) failedAssets.add(err);
				const snapshot = await page.evaluate(COLLECT_SCRIPT);
				snapshot.unnamedInteractive = await collectBrowserUnnamedInteractive(cdp);
				if (isEmptyInventory(snapshot.inventory ?? {})) {
					throw new Error(`empty rendered inventory in pass ${p.label} for ${target} (0 chars, 0 headings, 0 buttons, 0 links)`);
				}
				const res = evaluateSnapshot(snapshot, p.label);
				if (p.label === `width-${Math.max(...widths)}`) { inventory = res.inventory; environment = res.environment; }
				for (const f of res.findings) {
					const key = `${f.id}|${f.selector}|${f.id === "reduced-motion-loop" || f.id === "horizontal-overflow" ? f.pass : "any"}`;
					if (!seen.has(key)) { seen.add(key); allFindings.push(f); }
				}
			} finally {
				await cdp.detach().catch(() => {});
				await ctx.close();
			}
		}
	} finally {
		await browserCdp.detach().catch(() => {});
		await browser.close();
		server?.close();
	}

	environment.zoomMethod = zoomMethod;
	environment.zoomIncomplete = zoomIncomplete;
	environment.failedAssets = [...failedAssets];
	environment.blockedRequests = [...blockedRequests];
	const errors = allFindings.filter((f) => f.severity === "error");
	const advisories = allFindings.filter((f) => f.severity === "advisory");
	const owners = [...new Set(allFindings.map((f) => f.owner))].sort();
	return { target, passes: passes.map((p) => p.label), errors, advisories, owners, inventory, environment };
}

const KNOWN_FLAGS = new Set(["--widths", "--height", "--zoom", "--no-reduced-motion", "--theme", "--root", "--json", "--strict", "--help", "-h"]);
const VALUE_FLAGS = new Set(["--widths", "--height", "--zoom", "--theme", "--root"]);

async function main(argv) {
	if (!argv.length || argv.includes("--help") || argv.includes("-h")) { console.log(HELP); process.exit(argv.length ? 0 : 2); }
	const unknown = argv.filter((a) => a.startsWith("-") && !KNOWN_FLAGS.has(a));
	if (unknown.length) { console.error(`audit-dom: unknown flag(s): ${unknown.join(", ")}. See --help`); process.exit(2); }
	for (const flag of VALUE_FLAGS) {
		const i = argv.indexOf(flag);
		if (i >= 0 && (!argv[i + 1] || argv[i + 1].startsWith("-"))) {
			console.error(`audit-dom: ${flag} requires a value`);
			process.exit(2);
		}
	}
	const val = (f, d) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : d; };
	const target = argv.find((a, i) => !a.startsWith("-") && (i === 0 || !VALUE_FLAGS.has(argv[i - 1])));
	if (!target) { console.error("audit-dom: target file or local URL required"); process.exit(2); }
	const widths = val("--widths", "320,1280").split(",").map(Number);
	if (widths.some((w) => !Number.isInteger(w) || w <= 0)) { console.error("audit-dom: --widths must be comma-separated positive integers"); process.exit(2); }
	const height = Number(val("--height", "900"));
	if (!Number.isInteger(height) || height <= 0) { console.error("audit-dom: --height must be a positive integer"); process.exit(2); }
	const zoom = Number(val("--zoom", "200"));
	if (!Number.isInteger(zoom) || zoom < 0) { console.error("audit-dom: --zoom must be 0 or a positive integer"); process.exit(2); }
	const theme = val("--theme", "light");
	if (theme !== "light" && theme !== "dark") { console.error("audit-dom: --theme must be light or dark"); process.exit(2); }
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
			if (report.environment.noWebFontLoaded) {
				console.log(`  env note: no web font loaded for ${report.environment.declaredFonts[0]}; browser may be using a local system font or fallback`);
			}
			if (report.environment.zoomMethod) {
				console.log(`  zoom method: ${report.environment.zoomMethod}`);
			}
			if (report.environment.blockedRequests?.length) {
				console.log(`  blocked requests (notes): ${report.environment.blockedRequests.join("; ")}`);
			}
			if (report.environment.failedAssets?.length) {
				console.log(`  failed assets (exit 2): ${report.environment.failedAssets.join("; ")}`);
			}
			console.log(`  inventory: headings=${report.inventory.headings ?? 0}, buttons=${report.inventory.buttons ?? 0} [${(report.inventory.buttonIds ?? []).join(",")}], links=${report.inventory.links ?? 0}, rows=${report.inventory.tableRows ?? 0}, chars=${report.inventory.textChars ?? 0}`);
		}
		if (report.environment.failedAssets?.length) process.exit(2);
		process.exit(report.errors.length > 0 || (strict && report.advisories.length > 0) ? 1 : 0);
	} catch (e) {
		console.error(`audit-dom: ${e.message}`);
		process.exit(2);
	}
}

function isMain() {
	if (!process.argv[1]) return false;
	try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); }
	catch { return resolve(process.argv[1]) === fileURLToPath(import.meta.url); }
}

if (isMain()) {
	await main(process.argv.slice(2));
}
