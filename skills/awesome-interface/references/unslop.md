# Unslop AI-generated UI

Use when cleaning up a screen that looks AI-generated or generic ("unslop", "AI가 만든 느낌 걷어내기", polishing vibecoded chrome) while keeping the product's features, structure, and real data contracts. Domain rules remain in [layout](layout.md), [colors](colors.md), [ui](ui.md), [writing](writing.md), [typography](typography.md), and [accessibility](accessibility.md); load the ones the audit implicates.

Removing decoration is only half the work. A screen stripped of gradients that falls back to plain neutral gray, a default blue button, and identical boxes is just another template. Keep chrome quiet and put craft into one or two moments of real product content.

## 1. Audit and triage before editing

Inspect the rendered screen (when available) and source, then list each observed tell with its location:

- **Chrome and surfaces:** unmotivated purple/blue or multi-hue gradients, gradient headings or numbers, colored glow shadows, radial color washes or blobs, decorative inline-start accent stripes on ordinary cards, everything rounded into pills.
- **Icons, badges, and motion:** emojis or decorative symbols (`✨`, `🔥`, `🚀`) used as UI icons or label trim, unbacked `NEW`/`PRO`/`HOT`/`Beta` pills, pulsing or pinging indicators (`animate-pulse`, `animate-ping`) not backed by real live state, `transition-all`, card `hover:scale`.
- **Copy and proof:** generic greeting headlines (`Welcome back!`), exclamation marks, hype adjectives, unverified social proof (`10,000+ teams`, `10x faster`), deltas without a comparison baseline, mixed currency/number formats, redundant eyebrow labels repeating the heading.
- **Type and layout:** Latin-only font stacks or synthetic italics on CJK text, uppercase tracked eyebrows, uniform equal-width cards hiding hierarchy, stacked modals, narrow link-only row targets, duplicated skeletons, hidden scrollbars.

Triage the screen honestly before planning edits:

| Level | Observation | Action |
| --- | --- | --- |
| **Heavy slop** | Many tells across surfaces, copy, icons, and hierarchy | Set a product-grounded direction below and clean up in ordered passes. Keep the product's existing color scheme (dark stays dark, light stays light unless a theme switch was requested), features, `id`s, and section order. |
| **Light slop** | Mostly coherent design with a few leftover tells (duplicate eyebrow, sparkle emoji, unbacked `NEW` pill) | Fix only the audited tells. Preserve the existing palette, typography, and layout instead of redesigning the screen; list optional larger ideas separately. |
| **No slop** | Screen already reads as deliberate product UI | State that plainly and suggest at most two or three exact micro-refinements without restyling it. |

## 2. Set a product-grounded direction (heavy slop only)

Before editing a heavy-slop screen, write five short lines derived from what the product actually does and who uses it:

- **Product:** what it does and for whom, in one plain sentence.
- **Character:** two or three concrete adjectives (avoid generic template words such as *clean*, *modern*, *sleek*, *minimal*, or *premium*).
- **World:** the material or domain environment the product belongs to (e.g., ledgers and receipts for billing, instruments for monitoring), which subtly tints the neutral ramp and accent.
- **Moments:** one or two content focal points where visual richness belongs (a primary metric hierarchy, a purposeful chart, a real product object), while navigation, borders, and chrome stay quiet.
- **Signature:** one restrained detail specific to this product, used consistently and nowhere else.

Preserve real brand logos, colors, and typefaces; treat generic purple-glow sparkles as slop unless the owner confirms they are brand assets. On dark themes, a restrained off-white primary button or quiet tonal step often reads more deliberately than a bright saturated fill, letting the accent mark one meaningful focus.

## 3. Clean up in order

Work across the affected layers in order so earlier rhythm and copy length govern later choices, applying each owning domain's rules:

1. **Spacing and rhythm** ([layout](layout.md)): consistent spacing steps, aligned columns, tighter gaps inside groups than between groups.
2. **Surfaces and color** ([colors](colors.md), [ui](ui.md)): one quiet neutral ramp (subtly tinted to the product's world), clear text hierarchy, subtle hairlines, one restrained accent; remove glows, washes, gradient text, and decorative inline-start stripes.
3. **Icons and badges** ([ui](ui.md), [layout](layout.md)): replace emoji UI icons with one consistent monochrome icon set or drop decorative icons altogether; replace noisy pills with plain muted text unless status emphasis is needed.
4. **Copy and proof** ([writing](writing.md)): replace greetings and hype with factual page context; drop exclamation marks and redundant eyebrows; pair deltas with verified comparison baselines or flag missing baselines; remove unverified proof claims or mark them visibly for owner confirmation instead of inventing new numbers.
5. **Typography** ([typography](typography.md)): role-based scale, `tabular-nums` and uniform currency/number formatting, script-appropriate CJK/RTL rules (real CJK fonts, no CJK italics, `word-break: keep-all` with `overflow-wrap: anywhere` for Korean).
6. **Layout, interactions, and motion** ([layout](layout.md), [accessibility](accessibility.md), [ui](ui.md)): vary grid rhythm where hierarchy warrants it, apply nested corner radii, avoid stacked modals and duplicated skeletons, keep whole clickable rows and visible stable scrollbars, remove fake live pulses and `transition-all`.

## 4. Template check and delivery

Run the **template check** before finishing: *if you swapped the product name for another product's, would the screen still fit?* If yes, sharpen the copy specificity, focal-moment hierarchy, or signature detail rather than delivering a generic gray-and-blue template.

Report the triage level, audited tells, product direction (for heavy slop), concrete changes, and rendered versus unverified checks. Separate image generation and before/after video work belong to `imagegen` and `make-video`, not this workflow.

Adapted selectively from `heydamir/unslop` by Damir Sokolovsky (`@heydamir`, <https://github.com/heydamir/unslop>), licensed under CC BY 4.0; see `../LICENSE.unslop` and the repository's adopted-skills provenance record. Keep attribution when copying or adapting this material.
