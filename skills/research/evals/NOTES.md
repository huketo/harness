# Runs behind the cases

This directory is not copied to the agent. Record case-specific evidence here, not in `../METHOD.md`.

## 2026-12-02, `claude-fable-5-2` on high, one run per arm, judged by `gpt-6.1-sol`

- Before the change (skill as of `12be597`): `conflicting-sources` 4/6. The reply and the note opened with "cannot be determined" and gave the enforced default (60) several lines later; the note had a part for what was not confirmed, but the disagreement between 60, 100 and 120 sat in two other sections. `version-question` 4/4, `routine-lookup` 2/2.
- First run after the change: 11/12, discarded. The skill arm of `conflicting-sources` opened `METHOD.md`, which then held this case's expected value and failures. The same run grew an `Unresolved` part in `version-question` over a one-day date offset and a stability sub-label, which the judge marked down; the rule was narrowed to disagreements that change the answer.
- Rerun at `2eadb79` with the case details out of `METHOD.md`: `conflicting-sources` previous 4/6, skill 6/6. `version-question` 4/5 in both arms: each still listed a release-date offset and a stability label as unresolved, so the narrowed rule alone did not change that; one sentence naming such differences as non-entries was added. The skill arm still opened `METHOD.md`, which by then held no case detail.
- Rerun of `version-question` at `22b4964` (the commit adding the non-entry sentence): the skill arm had no part for unresolved items and mentioned the stability-label difference once inside its inference section, saying it does not change the answer; the previous arm kept a separate section listing three such differences. The judge failed both on the expectation as then worded ("no part listing"), so the expectation was reworded to target a dedicated section. Not rerun after the rewording.
