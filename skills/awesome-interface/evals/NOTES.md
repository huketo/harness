# Runs behind the cases

This directory is not copied to the agent. Record case-specific evidence here, not in `../METHOD.md`.

## 2026-12-22, UI research mode (`prior-art-*`), `claude-opus-5-6` on high, two runs per arm, judged by `gpt-6.2-sol` in two passes

- Before the mode (none arm, read by hand): both research cases linked their sources, gave one recommendation and said they had only read documentation. No run opened a browser. Neither command-menu answer cited the APG pattern, one of the two named no token, and both stated how often the menu is opened as fact. The case expectations for an operated reference and for the menu's states were added after this reading.
- First comparison at `c5732c9`: `prior-art-command-menu` none 18/44, skill 33/44; `prior-art-delete-undo` none 24/36, skill 34/36. The skill arm won all four packets in both passes. It still made unsourced statements outside the findings table and gave usage frequency as the reason to skip motion. The final check was rewritten to cover the whole answer.
- Second comparison, after that rewrite: `prior-art-command-menu` none 15/44, skill 34/44; `prior-art-delete-undo` none 28/36, skill 31/36. The skill arm won all four packets again. The frequency claim no longer failed; statements outside the table without a link (Radix focus return, a repeated Zendesk detail) still did.
- `prior-art-routine-edit`: every arm made the same one-line edit. In the first comparison the skill arm lost on a note about a missing `aria-label`; the none arm had written the same note in the earlier baseline, so the expectation was reworded to allow one brief note. With the previous skill as a third arm: none 8/8, previous 7/8, skill 7/8, at 10 to 11 seconds each.
- Third comparison, after an independent review: reference facts moved into a numbered table that later sections cite, two operated references required, and the source and frequency expectations reworded, so totals are not comparable with the earlier ones. `prior-art-command-menu` none 19/44, skill 44/44; `prior-art-delete-undo` none 34/40, skill 40/40. The skill arm won all four packets.
- Cost in the third comparison: a research run with the skill took 1.8 to 2.5 times as long as one without it (command-menu 225 s against 126 s, delete-undo 173 s against 68 s) and cost 1.3 to 1.4 times as much.
