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
