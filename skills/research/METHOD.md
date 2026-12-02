# Method

This file is read only by whoever changes the skill.

## Evidence

Two failures of the skill as it stood, from runs of its cases (2026-12-02): the answer was buried under background in the reply and the note, and a disagreement between sources was spread over sections other than the one listing what was not confirmed. The runs and their outputs are described in `evals/NOTES.md`.

A related correction from the owner in a working session the same day: asked a yes-or-no question about whether a name could be used, the agent answered from memory and did other work instead of looking it up and answering the question.

Keep case names, expected values and run outputs out of this file. An agent using the skill can open it; one measured run did, and that run's score was discarded.

## Rung: 4, another team's practice

- Google Gemini DemoLab, `skills/deep-research/SKILL.md` (Apache-2.0), <https://github.com/google-gemini/demolab>, read 2026-12-02 at the default branch. Its step 5 asks for "a 2-sentence top-line summary, and a brief Unresolved section whenever sources conflict or data is missing". No text was copied; the two ideas were taken.

## What was adapted and why

| Theirs | Here | Why |
| --- | --- | --- |
| Two-sentence top-line summary | The reply and the note open with the direct answer and its condition | The observed failure was a buried answer, not a missing summary |
| Unresolved section when sources conflict or data is missing | One `Unresolved` heading holding both, each entry with sources and what would settle it | The note already listed gaps; the conflict was scattered |

## Not taken

- Splitting a broad topic into three to five sub-questions for parallel subagents, a search budget per subagent, returning partial findings at the budget, cancelling a stalled worker. No failure of this kind has been observed here, and the runner cannot stage delegated work, so no case shows the need. The skill's rule stays: delegate only when the reading can proceed independently or would overwhelm the context.
- Simplified Technical English and the artifact directory: this repository's writing guides and note location already decide these.

## Why a higher rung does not apply

- Check: the order of an answer and the placement of a disagreement cannot be rejected by structure or lint.
- Tool: no command writes the note.

## Not run

The runner executes one turn with the host's tools. Delegated reading and inaccessible sources have no case.
