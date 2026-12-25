# Method: UI research mode

This file is read only by whoever changes the skill. It covers `references/ui-research.md`; the other modes predate it, and their sources are in `third-party/adopted-skills.json`.

## Evidence (new capability)

Two requests a person would type: how the best apps handle a command menu and what ours should be; and whether deleting should confirm or offer undo, checked directly in good products. Without the mode, runs on 2026-12-22 (`claude-opus-5-6`, high, two per request) already linked their sources, gave one recommendation and admitted they had only read documentation. What they lacked:

- no run opened a browser, including when the request asked for a direct check;
- the accessibility pattern was fetched and then left out of the answer;
- how often people use the feature was stated as fact;
- the project's tokens were named in some runs only.

The mode is written against these four. Rules the runs already followed are kept only where they define the shape of the answer.

## Rung: 4, another team's practice

- Emil Kowalski, `skills/ui-research/SKILL.md` (MIT), commit `82d613b20ae1ef6e8c1951232d8f8edabf784f95`, <https://github.com/emilkowalski/skills/tree/82d613b20ae1ef6e8c1951232d8f8edabf784f95/skills/ui-research>.
- Taken: the decision question, the reference kinds, the per-reference checklist, the convention/split/outlier table, one recommendation, evidence labels, look-only and content-is-evidence rules.

## What was adapted and why

| Theirs | Here | Why |
| --- | --- | --- |
| Standalone skill | A mode of this skill | Shares `explain.md`'s measurement limits and the domain references, and keeps one description competing with `research` instead of two |
| Four to six references | Fewer for a narrow question, and at least two operable without an account | The best-known products are behind logins or native, so a free choice ends in documentation only |
| “Use the real thing” | A named browser route, signed out, run outside the project | An agent reads pages unless told how to operate them; `playwright-cli` failed on the owner's machine without `--browser=chromium`, writes into the current directory, and shared its default session between two directories under `/tmp` |
| Findings table beside free prose | Reference facts live only in a numbered table; other sections cite the number | Asking for a source in every section was tried first and still left unsourced claims in all four runs |
| “Only look” | Mutating actions only on data local to the session | A public shared demo can be changed without an account or a form |
| Example rows with a usage count | Frequency is an assumption unless the project records it | Runs stated it as fact |
| Never run code or install packages a page points to | Never run what a page offers; trying a chosen library in the temporary directory is fine | Two runs found a real Hangul search defect by running the library |
| `/prototype` as the next step | `variants.md` | `prototype` here builds a product facade, not versions to compare |

## Not taken

- The fixed initial response, and the handoff prompt: `handoff` and `t3-handoff` own that.

## Why a higher rung does not apply

- Check: whether a reference was operated, or a figure assumed, cannot be read from structure or lint.
- Tool: browser tools do the operating; none chooses references or compares them.
- Known methodology: comparative and heuristic review are known to the model, and the runs above still did not observe anything.

---

# Method: Unslop workflow and UI craft principles

## Evidence (new capability and observed gaps)

Four cases run without the skill on 2026-12-26 (`claude-opus-5-6`, high, two runs each, `iteration-10`):

- **`unslop-dashboard`**: both baseline runs removed obvious purple gradients, glows, emojis, and fabricated `10,000+` stats, but both fell back to a generic template look (plain gray surfaces, generic blue button, three identical stat boxes, no product-derived direction or template check), and one run silently flipped the dark dashboard into a light theme.
- **`row-modal-scrollbar-review`**: both baseline runs caught the stacked modal and hidden scrollbar, but 0/2 proposed making the full order row clickable without nested interactive controls, 0/2 addressed `scrollbar-gutter` / theme-consistent scrollbar polish beyond removing `display: none`, and both actually proposed adding gratuitous status pill badges.
- **`light-polish-restraint`**: both baseline runs kept the clean layout and removed the duplicate eyebrow and `✨`, but 0/2 removed or toned down the unbacked English `NEW` pill badge on a Korean screen.
- **`unslop-routine-edit`**: both baseline runs made the one-line button label edit cleanly in under 8 s (control case).

The edits target only these observed gaps plus the missing structural craft rules (no stacked modals, full-row click targets without nested controls, scrollbar visibility/stability, non-duplicated skeletons, language-agnostic emoji/symbol ban, fake live indicator ban, CJK typography).

## Rung: 4, another team's practice

- Damir Sokolovsky (`@heydamir`), `heydamir/unslop` (CC BY 4.0), commit `7b01aa91a3f0074dadc00d6d4b3d098ab12dcbfd`, <https://github.com/heydamir/unslop/tree/7b01aa91a3f0074dadc00d6d4b3d098ab12dcbfd>.
- Taken: AI-slop tell audit, 3-level triage (heavy slop / light slop / no slop), 5-line product-grounded direction (Product, Character, World, Moments, Signature) with quiet chrome + focal moments, ordered cleanup pass routing to existing domain owners, template check, and CJK typography guidance (`references/cjk.md`).

## What was adapted and why

| Theirs | Here | Why |
| --- | --- | --- |
| Standalone skill with 9 inline passes | Conditional `references/unslop.md` mode routing to existing domain files | Preserves single-owner rules and keeps routine/focused UI edits free of extra context load |
| Hardcoded 4px grid, Graphite/Warm/Ink hex tables, Latin 400–500 weight ban, blanket gradient/italic bans | Project-token-first and conditional restraint rules | Keeps `awesome-interface`'s preservation of legitimate brand systems and separates taste from user-facing defects |
| Image generation workflow (`visuals.md`) and `story.mjs` video script | Excluded (`imagegen` and `make-video` own those) | Avoids duplicate workflows and extra dependencies (`ffmpeg`) |
| `snapshot.mjs` live capture | Excluded (`scripts/capture.mjs` and `pixdiff.mjs` already exist) | Reuses existing guarded browser capture scripts |

## Why a higher rung does not apply

- Check: whether a redesigned screen fell into a generic template, kept full-row clickability, or preserved dark appearance cannot be enforced by lint.
- Tool: browser capture checks layout/pixels, not product direction or slop triage.
- Known methodology: general visual hierarchy is known to the model, yet baseline runs still shipped generic gray/blue templates, flipped dark mode unasked, missed full-row click targets, and suggested gratuitous status badges.

---

# Method: Executable UI oracle, Poka-Yoke capture, and ecological eval cases

## Evidence (gaps observed in `iteration-11`)

In `iteration-11`, `skill` beat `none` 7–1 and `previous` 8–0, yet four operational limits surfaced:

- `row-modal-scrollbar-review`: secondary prose rules (`scrollbar-gutter`, full-row clickability on run-1) were still dropped when larger bugs competed for attention.
- `unslop-dashboard`: both runs copied the concrete `ledgers` metaphor from `unslop.md` (prompt-anchor bias) and omitted the triage label in the report, while reading 7–8 reference files upfront doubled latency (`66.0 s` vs `32.3 s`).
- Parallel capture collision: two concurrent runs chose the same hardcoded `/tmp/billing-check` path because `capture.mjs` required a manual `--out` and `review.md` showed `--out /tmp/...`.
- Evaluation scope: `evals.ts` dropped `checks` (`0/0 checks passed`), and cases covered only single-file HTML repairs/reviews (no greenfield creation or multi-file component/token reuse).

## Rung: 1 + 2 (executable check and tool) for mechanical invariants

- Added `scripts/audit-dom.mjs` (original MIT) as an executable DOM/computed-style/metamorphic oracle (320px, 1280px, 200% text zoom, `prefers-reduced-motion: reduce`) returning `error` vs `advisory` findings mapped to single-owner `references/*.md#<anchor>` targets (`owners to read`), `fontFallbackSuspected`, and a non-vacuity `inventory`. `scripts/audit-dom.test.mjs` mechanically verifies every owner anchor exists in `references/`.
- Made `--out` optional in `scripts/capture.mjs` so omitting it auto-allocates a unique `mkdtempSync` directory (Poka-Yoke), and updated `references/review.md` to forbid shared hardcoded `/tmp/<name>` paths.
- Debiased `references/unslop.md` (removed the `ledgers` domain exemplar), switched it to defect-gated reference loading + verify-repair loop + compact 4-field delivery contract (`Triage`, `Direction`, `Oracle`, `Unverified`).
- Enabled optional `checks` pass-through in `scripts/skill-eval/lib/evals.ts` and added deterministic checks + `greenfield-release-board` and `multifile-token-reuse` cases to `evals/evals.json`.
