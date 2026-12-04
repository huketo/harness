---
status: accepted
---

# Skills link only inside `skills/` and declare the skills they link to

The shared skills are installed as a set (the installer links each `skills/<name>` beside the others), and a downstream distribution may also install a chosen subset of them without this repository. A skill used in another repository must follow that repository's question and approval rules, not this one's. So a skill's Markdown links stay inside `skills/`: a link to another skill's file is allowed, and the skill lists every skill it links to in its frontmatter as `metadata.requires` (space-separated names), which an installer reads to bring those skills along without running anything from this repository. A file of the repository the agent works in, or a tool that exists only in this checkout (`scripts/skill-eval/`), is written as a code path instead of a link. `scripts/check-repo.ts` rejects a link that leaves `skills/` and a `requires` list that differs from the linked skills, and the skill-eval runner copies the required skills into a run's `.skills/` so the links open during evaluation too.

## Considered options

- Keep relative links to repository files and copy their targets into eval runs: the links still open this repository's rules from another repository, and break in any install without this checkout.
- Each skill links only inside its own directory: any subset installs cleanly, but shared references would be copied into several skills or reduced to names that an agent may not resolve.
- Rewrite links to files outside the installed set as web URLs, as pstack does for its Claude Code tree: private repositories cannot be read that way, and the repository rules a skill should follow are the current repository's, not a published copy.
