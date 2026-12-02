# Method

This file is read only by whoever changes the skill.

## Evidence

Two failures of the skill as it stood, seen in runs of its cases (2026-12-02). What failed and the outputs are in `evals/NOTES.md`, not here.

The expectations those runs failed were written after reading the source below, so the cases test whether the borrowed practice is followed; they are not an independent discovery of the failure. The independent evidence is the owner's correction. In a working session the same day: asked a yes-or-no question about whether a name could be used, the agent answered from memory and did other work instead of looking it up and answering the question.

Keep case names, expected values and run outputs out of this file. An agent using the skill can open it; one measured run did, and that run's score was discarded.

## Rung: 4, another team's practice

- Google Gemini DemoLab, `skills/deep-research/SKILL.md` (Apache-2.0), <https://github.com/google-gemini/demolab>, read 2026-12-02 at the default branch. Its step 5 asks for "a 2-sentence top-line summary, and a brief Unresolved section whenever sources conflict or data is missing". No text was copied; the two ideas were taken.

## What was adapted and why

| Theirs | Here | Why |
| --- | --- | --- |
| Two-sentence top-line summary | The reply and the note open with the direct answer and its condition | A summary on top of a note is a second thing to keep; the rule orders what is already written |
| Unresolved section when sources conflict or data is missing | One `Unresolved` heading holding both, each entry with sources and what would settle it | One place to look for everything still open |

## Not taken

- Splitting a broad topic into three to five sub-questions for parallel subagents, a search budget per subagent, returning partial findings at the budget, cancelling a stalled worker. No failure of this kind has been observed here, and the runner cannot stage delegated work, so no case shows the need. The skill's rule stays: delegate only when the reading can proceed independently or would overwhelm the context.
- Simplified Technical English and the artifact directory: this repository's writing guides and note location already decide these.

## Why a higher rung does not apply

- Check: the order of an answer and the placement of a disagreement cannot be rejected by structure or lint.
- Tool: no command writes the note.

## Not run

The runner executes one turn with the host's tools. Delegated reading and inaccessible sources have no case.
