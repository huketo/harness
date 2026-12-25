# Unslop AI-generated UI

Use when cleaning up a screen that looks AI-generated or generic ("unslop", "AI가 만든 느낌 걷어내기", polishing vibecoded chrome) while keeping the product's features, structure, and real data contracts. Domain rules remain in [layout](layout.md), [colors](colors.md), [ui](ui.md), [writing](writing.md), [typography](typography.md), and [accessibility](accessibility.md); load only the ones the audit implicates.

Removing decoration is only half the work. A screen stripped of gradients that falls back to plain neutral gray, a default blue button, and identical boxes is just another template. Keep chrome quiet and put craft into one or two moments of real product content.

## 1. Run the oracle, audit, and triage before editing

When Playwright and Chromium are available on the machine, run [`scripts/audit-dom.mjs`](../scripts/audit-dom.mjs) on the target HTML file or local dev URL before loading every domain reference:

```bash
node <skill-dir>/scripts/audit-dom.mjs <file.html | http://localhost:port/path>
```

It checks the initial loaded DOM state for structural `error` invariants (horizontal overflow at 320px/1280px and simulated 200% text scaling, nested interactive controls, stacked open modals, CJK italics, infinite animations under reduced motion, unnamed controls) and contextual `advisory` smells (hidden overflow scrollbars, missing `keep-all`, narrow row link targets, missing vertical `scrollbar-gutter`, decorative inline-start accent borders, gradient text or colored glow shadows, emojis in functional UI, `transition-all`, pulsing dots, duplicate eyebrows, stacked loading indicators), prints the exact `owners to read` anchors, notes when no web font was loaded for the primary family, and records a non-vacuity `inventory` (headings, buttons, `id`s, rows, text length). Modals or panels opened only after clicks and native browser 200% zoom still require interactive/browser inspection.

Combine the oracle output (or source inspection when no browser is available) with a semantic scan of copy, proof claims, and hierarchy:

- **Copy and proof:** generic greeting headlines (`Welcome back!`), exclamation marks, hype adjectives, unverified social proof (`10,000+ teams`, `10x faster`), deltas without a comparison baseline, mixed currency/number formats, redundant eyebrow labels, unbacked `NEW`/`PRO`/`HOT`/`Beta` pills.
- **Structure and rhythm:** uniform equal-width cards hiding hierarchy, everything pill-shaped, silent theme flips, or missing component/token reuse in a multi-file repository.

Triage the screen honestly before planning edits:

| Level | Observation | Action |
| --- | --- | --- |
| **Heavy slop** | Many tells across surfaces, copy, icons, and hierarchy | Set a product-grounded direction below and clean up in ordered passes. Keep the product's existing color scheme (dark stays dark, light stays light unless a theme switch was requested), features, `id`s, and section order. |
| **Light slop** | Mostly coherent design with a few leftover tells (duplicate eyebrow, sparkle emoji, unbacked `NEW` pill) | Fix only the audited tells. Preserve the existing palette, typography, and layout instead of redesigning the screen; list optional larger ideas separately. |
| **No slop** | Screen already reads as deliberate product UI | State that plainly and suggest at most two or three exact micro-refinements without restyling it. |

## 2. Set a product-grounded direction (heavy slop only)

Before editing a heavy-slop screen, write five short lines derived strictly from the screen's own nouns, audience, and data—never from generic template words or stock metaphors:

- **Product:** what it does and for whom, in one plain sentence.
- **Character:** two or three concrete adjectives (avoid generic template words such as *clean*, *modern*, *sleek*, *minimal*, or *premium*).
- **World:** what real physical medium, tool, or work environment does this product's user operate in? Derive a subtle neutral tint and restrained accent from that domain rather than falling back to default gray and saturated blue.
- **Moments:** which one or two pieces of real content deserve visual richness or distinct hierarchy, while navigation, borders, and chrome stay quiet?
- **Signature:** what single restrained structural or typographic detail belongs specifically to this product's subject, used consistently and nowhere else?

Preserve real brand logos, colors, existing design tokens, and shared project components; treat generic purple-glow sparkles as slop unless the owner confirms they are brand assets. On dark themes, a restrained off-white primary button or quiet tonal step often reads more deliberately than a bright saturated fill, letting the accent mark one meaningful focus.

## 3. Clean up in order and run the verify-repair loop

Read only the domain sections implicated by `owners to read` plus semantic owners needed for the task (do not read untouched domain files out of habit), then apply changes in order:

1. **Spacing and rhythm** ([layout](layout.md)): consistent spacing steps, aligned columns, tighter gaps inside groups than between groups.
2. **Surfaces and color** ([colors](colors.md), [ui](ui.md)): one quiet neutral ramp (subtly tinted to the product's world), clear text hierarchy, subtle hairlines, one restrained accent; remove glows, washes, gradient text, and decorative inline-start stripes.
3. **Icons and badges** ([ui](ui.md), [layout](layout.md)): replace emoji UI icons with one consistent monochrome icon set or drop decorative icons altogether; replace noisy pills with plain muted text unless status emphasis is needed.
4. **Copy and proof** ([writing](writing.md)): replace greetings and hype with factual page context; drop exclamation marks and redundant eyebrows; pair deltas with verified comparison baselines or flag missing baselines; remove unverified proof claims or mark them visibly for owner confirmation instead of inventing new numbers.
5. **Typography** ([typography](typography.md)): role-based scale, `tabular-nums` and uniform currency/number formatting, script-appropriate CJK/RTL rules (real CJK fonts, no CJK italics, `word-break: keep-all` with `overflow-wrap: anywhere` for Korean).
6. **Layout, interactions, and motion** ([layout](layout.md), [accessibility](accessibility.md), [ui](ui.md)): vary grid rhythm where hierarchy warrants it, apply nested corner radii, avoid stacked modals and duplicated skeletons, keep whole clickable rows and visible stable scrollbars, remove fake live pulses and `transition-all`.

After editing, re-run `scripts/audit-dom.mjs` until:

- zero `error` findings remain;
- every remaining `advisory` finding is either resolved or recorded as an explicit waiver with its product reason;
- the non-vacuity `inventory` confirms that required headings, buttons, `id`s, rows, and meaningful content were preserved (never game the oracle by deleting real UI).

## 4. Template check and delivery contract

Run the **template check** before finishing: *if you swapped the product name for another product's, would the screen still fit?* If yes, sharpen the copy specificity, focal-moment hierarchy, or signature detail rather than delivering a generic gray-and-blue template.

Open or structure the final reply with this compact four-field summary so no required evidence is omitted:

- **Triage:** `Heavy slop`, `Light slop`, or `No slop`, with a one-sentence justification.
- **Direction:** the five-line product direction (for heavy slop) or `Preserved existing design` (for light/no slop).
- **Oracle:** before → after `audit-dom` error/advisory counts, any waived advisories with reasons, and preserved inventory (or `Not run` with the exact reason).
- **Unverified:** untested browsers, real devices, fallback-rendered fonts (`env note`), or interactive states.

Separate image generation and before/after video work belong to `imagegen` and `make-video`, not this workflow.

Adapted selectively from `heydamir/unslop` by Damir Sokolovsky (`@heydamir`, <https://github.com/heydamir/unslop>), licensed under CC BY 4.0; see `../LICENSE.unslop` and the repository's adopted-skills provenance record. Keep attribution when copying or adapting this material.
