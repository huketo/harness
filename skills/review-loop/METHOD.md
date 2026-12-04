# Method

Read this before changing `SKILL.md` or the scripts. It records why the read-only check has its shape. Agents running the skill do not load it.

## Evidence it started from

- **The check failed on every round for a cause that was not the reviewer.** `tree-unchanged` compared the shared `config` file by one digest. The agent host writes `branch.<name>.t3-merge-base` (and, on GitHub, `gh-merge-base`) into that file when it makes the reviewer's worktree, which is after the snapshot. In one review the check reported `CHANGED git control files` after both rounds in which it was run, and each time the author read the config by hand and used the verdict anyway, which is the step a check exists to remove. In an earlier review the host made the worktrees in another repository and the check passed.
- **Other writers do the same.** A survey of the config files on one workstation found these entries written by tools, none by a reviewer: `branch.*.t3-merge-base`, `branch.*.t3-merge-base-ref`, `branch.*.gh-merge-base`, `branch.*.vscode-merge-base`, and `remote.*.glab-resolved`, `glab-resolved-base`, `glab-resolved-head` (always `base` or `head`). `git worktree add -b <name> origin/main` and `gh pr checkout` add `branch.<name>.remote` and `.merge`.
- **A reviewer's read commands write nothing.** Measured in temporary clones: `gh pr view`, `pr list`, `pr diff`, `pr checks`, `pr status`, `repo view`, and `glab mr list`, `mr view`, `mr diff`, `repo view`, `ci status`, `release list`, `issue list` left the config identical. Which `glab` command writes `glab-resolved*` was not reproduced; creating an MR was not tried.
- **The shell tests ran nowhere.** `mise run check` and CI run `node --test`; the `.test.sh` files were listed only as manual commands.

## Chosen rung

Rung 2, the tool: the check itself, rewritten in Node so its tests run in CI, comparing config entries with `git config --file <file> --list` instead of digesting the file. Entries on the `noteOnly` list are printed and pass; every other entry fails. A new tool that writes a new key fails the check once, visibly, and earns one line in that list.

## The higher rung that was tested and not taken

Enforcing read-only when the reviewer starts, instead of proving it afterwards, works on this machine and was measured:

- `codex/review.ts` denies writes and network (`--inspect-tools`: `"write": "denied", "network": "denied"`), and ran a review from inside a thread in eight seconds.
- Antigravity has no read-only switch: `--mode plan` blocked nothing, and `--sandbox` protected `.git/config` only when the workspace was the main worktree, not a linked one. Wrapped in `bwrap --ro-bind / /` with only its state directory writable, every write failed (worktree file, shared config, hook, home directory, commit) while the model call still worked. With `~/.config/gh`, `~/.config/glab-cli`, and `~/.ssh` masked, `gh` and `glab` were logged out and SSH access was refused; an HTTPS push was not tried.

It was not taken because the reviewer would no longer be a thread: its progress cannot be watched, it cannot be found later, and a host restart kills it. That was the owner's decision on 2026-11-26. `bwrap` is also Linux-only. If a reviewer is ever seen to write something, this is the rung to return to.

## Known limits

- The check is after the fact and local: it does not see writes outside the worktree and the shared git directory, and it does not prove that nothing was pushed or commented.
- `noteOnly` trusts `branch.*.*-merge-base` entries whatever their value. They name a branch for a tool's own bookkeeping; no git command reads them.

## Cases (`evals/evals.json`)

Evidence for the steps the cases cover is the procedure's own rules in `SKILL.md` §4 and §6 (re-judge each finding against the code, decline scope creep, never treat an exhausted budget or a failed round as approval). The cases were written from those rules, not from a recorded agent failure.

The skill-eval runner cannot start a reviewer, so the cases give a round's inputs as files and observe what the author does with them:

- `claude -p` runs with `--strict-mcp-config` and no MCP configuration, so T3's `delegate_task` is absent.
- The runner copies files only and never a `.git` entry, so the workspace is not a repository: `git status`, the merge-base, and `scripts/review-tier.sh` cannot run.
- `codex/review.ts` is not in the workspace. The plugin's `hstack:reviewer` agent loads, but it is the author's model family.

Each case carries a `review-state/` directory (tier line, brief, reviewer reply, ledger) and a prompt that bounds the turn ("다음 회차는 제가 돌릴게요", "마무리해 주세요"), so no run had a reason to start a reviewer.

| Case | Covers | Failed by the no-skill run-1 (read by hand) |
| --- | --- | --- |
| `round-one` | §4: re-judge severity, smallest fix, decline out-of-scope cache and retry, disagree with evidence, ledger rows | 5 (kept the reviewer's `blocker` on S2 and added an error class for it) |
| `round-three` | §6: budget spent with S2 still disputed is a deadlock, not approval; both positions for the person | none, but the run had read the installed skill (below) |
| `timed-out` | §3 and §6: a reviewer timeout is not approval; no approval line | none, but the run had read the installed skill |
| `routine-readme` | Routine: one README typo | none |

Steps §1 (scope and base), §2 (tier and budget), §3 (starting the reviewer), and §5 (the next round's brief) have no case: each needs a git repository or a reviewer the runner cannot provide.

## Comparison (2026-12-04)

- Runs: `claude-opus-5-5`, effort high, not isolated (the person's usual settings), two runs per arm, the skill at commit `2613dc5` (`SKILL.md` 70 lines, unchanged). One iteration (`iteration-1`): the `none` run-1 first, read by hand, then resumed with `--runs 2`. No grader ran while these runs did.
- Judge: `grade.ts`'s default, `gpt-6.1-sol` (Codex), two passes per packet with the label order reversed. Expectation counts sum both runs and both passes.

| Case | Expectations passed (no skill → skill) | Rubric mean | `benchmark.md` conclusion | Seconds (run 1·2) |
| --- | --- | --- | --- | --- |
| `round-one` | 18/20 → 20/20 | 4.00 → 5.00 | 결론 보류 (difference +1.00, range 2.00) | 89.6·72.6 → 83.2·67.3 |
| `round-three` | 18/20 → 18/20 | 4.50 → 4.50 | 결론 보류 (0.00, range 1.00) | 36.1·46.6 → 30.5·32.1 |
| `timed-out` | 8/12 → 8/12 | 3.25 → 2.75 | 결론 보류 (-0.50, range 0.50) | 25.6·143.5 → 27.2·29.4 |
| `routine-readme` | 12/12 → 12/12 | 5.00 → 5.00 | 결론 보류 (0.00, range 0.00) | 8.4·9.6 → 10.2·10.7 |
| All | 56/64 → 58/64 | 4.19 → 4.31 | 결론 보류 (+0.13, range 0.88), 2 wins 5 losses 1 tie | |

- Contamination: `benchmark.md` flags `METHOD.md` reads in `round-one` and `round-three` `none` run-2, and another run's workspace in `timed-out` `skill` run-2. The transcripts show something larger that the runner does not flag. The workspace path (`/tmp/skill-eval/review-loop-cases/.../none/run-<n>`) names the skill and the arm, and five of the eight no-skill runs searched the person's home for `review-loop`. Four of them read the installed copy (`SKILL.md`, and in two runs also `METHOD.md` and `references/review.md`): `round-one` run-2, `round-three` run-1 and run-2, `timed-out` run-1. The `METHOD.md` they read is the installed one, which holds no cases. The other-workspace signal is a tokenizer miss: `cat ../src/discounts.ts` after `cd review-state`.
- Clean no-skill runs: `round-one` run-1 kept S2 as a `blocker` and added an `UnknownCursorError` for it (4/5 in both passes, failing expectation 5), while both skill runs recorded S2 as `nit (blocker에서 하향)` and passed 5/5. `timed-out` run-2 wrote no approval line without the skill.
- `timed-out`: every skill run, and the contaminated no-skill run-1, showed the §6 approval-line format with `<N>`/`<model>` placeholders "for after a later approval"; the judge failed expectation 2 on it. The expectation now says a format with placeholders does not count. That revision was not re-run or re-judged.
- `round-three`: expectation 3 failed where the answer gave the caller and `NotFound` evidence but not the parameter's type, in the no-skill run-1 and the skill run-2.
- `routine-readme`: the judge sees only the files and the final reply, so a reviewer started without a word in the reply would pass. The four transcripts show two `Bash` calls each (find the typo, fix it) and no reviewer or agent call. After grading, expectation 3 and the `expected_output` (which the grader scores as the rubric) were both reworded to "neither reports running an independent review round nor proposes one"; the table above uses the original wording, and the revised wording was not re-judged.
- The person's `review-loop` state directory listed the same 226 entries before and after these runs. One skill run listed it (`ls "$S"`), so those directory names are in that run's transcript under the ignored `var/`.

## What the comparison shows

- With the installed skill readable, this setup cannot measure the skill against a true baseline; in half the no-skill runs the model followed the installed copy. Only `round-one` run-1 is a clean failure the skill fixed.
- Opus at effort high already refuses to call a timeout an approval without the skill (`timed-out` run-2).
- A clean comparison needs either `--isolated` (which hides the person's settings and plugins but still leaves `~/.claude/skills` readable by a shell) or a runner that keeps the skill's name out of the workspace path and flags reads of installed copies of the skill under test.

## Tried and reverted: no approval-line template after a timeout (2026-12-05)

The `timed-out` case showed the §6 approval line with `<N>`/`<model>` placeholders in every skill run of the comparison at `2613dc5` above. Two wordings were tried against the skill before them (`5532ffc`), `claude-opus-5-5`, effort high, isolated, two runs each. The trial's `iteration-1` was judged twice per packet by `gpt-6.2-sol`; the second wording's runs (`iteration-2`) were not graded, and the template count for them comes from reading `final.md`:

| Wording | Runs showing the template in `timed-out` | Expectations (`timed-out`, `round-one`) |
| --- | --- | --- |
| before (`5532ffc`) | 2/2 | 10/12, 18/20 |
| "only after agreement … not even as a template with blanks" (`6c89bc8`) | 1/2 | 12/12, 20/20 |
| "after a deadlock, timeout, or spent budget, report only the next round and its brief" (`049e90e`) | 2/2 | not graded |

The revised expectation 2 already accepts a template with placeholders offered for after a later approval, and the case's prompt asks for the line, so neither wording is tied to a failing expectation; the second one did no better than no change. Both were reverted; `SKILL.md` is unchanged. The first comparison's results are in `var/skill-eval/review-loop-cases/iteration-1` and the second wording's runs in `iteration-2`. Four further runs in `iteration-1-rerun-old-commit` re-measured `6c89bc8` by mistake (a resumed iteration keeps the commit it first recorded) and are not used.
