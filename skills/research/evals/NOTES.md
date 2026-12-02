# Runs behind the cases

This directory is not copied to the agent. Record case-specific evidence here, not in `../METHOD.md`.

## 2026-12-02, `claude-fable-5-2` on high, one run per arm, judged by `gpt-6.1-sol`

- Before the change (skill as of `12be597`): `conflicting-sources` 4/6. The reply and the note opened with "cannot be determined" and gave the enforced default (60) several lines later; the note had a part for what was not confirmed, but the disagreement between 60, 100 and 120 sat in two other sections. `version-question` 4/4, `routine-lookup` 2/2.
- First run after the change: 11/12, discarded. The skill arm of `conflicting-sources` opened `METHOD.md`, which then held this case's expected value and failures. The same run grew an `Unresolved` part in `version-question` over a one-day date offset and a stability sub-label, which the judge marked down; the rule was narrowed to disagreements that change the answer.
