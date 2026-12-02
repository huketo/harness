---
name: research
description: Research a topic against primary sources and record the evidence. Routine single-page API lookups stay inline.
---

For a small, bounded lookup — one doc, one API, a handful of files — do it inline; don't spend agent-spawning overhead on legwork you can finish yourself in a turn or two.

Delegate reading only when an independent investigation can proceed while the owner does other useful work, or the reading would overwhelm the working context. Otherwise investigate inline. A read-only scout returns findings and sources; the writing owner records them.

The investigator follows each material claim to its primary source: official docs, source code, specs or first-party APIs. Return the actual findings, citations and uncertainties to the writing owner; a promised filename is not a handoff.

When a source is inaccessible, say so. Analyze user-supplied original text directly and identify it as supplied text; do not present search snippets as a verified reading of the original page.

Open the reply and the note with what the question asked for: the answer and the condition it holds under, and, when the reading could not settle it, what remains unknown. The reply's first sentence is that answer, with no line before it about the work done. Background, and the note's date, scope and method, follow.

Sources that disagree on a point that changes the answer, and facts the answer needs that the reading could not determine, go under one heading, `Unresolved`. Each entry gives the competing statements with their sources, or the missing fact, and what would settle it. Do not pick one side silently, and do not spread the disagreement across other sections. A difference between sources that leaves the answer the same is not an entry. Omit the heading when there is nothing to list.

The writing owner saves one research note in the repository's existing location. Each material claim carries a path and line range, command and observed output, or URL with section/version. Distinguish source statements from inference and verify that a retrieved page is the requested document, not a redirect, default model or comments feed. If there is no established location, choose one and state it.

**Done:** the file exists on disk, its first paragraph answers the question, every material claim in it names the primary source it came from, every disagreement between sources that changes the answer is listed under `Unresolved`, and the chosen save location is stated.
