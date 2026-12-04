// A skill's `metadata.requires` frontmatter value: the other skills its files link to, which an installer that picks
// this skill installs beside it. `metadata` is the Agent Skills field for string values outside the spec, so loaders
// that reject unknown top-level keys still accept it; the value is space-separated, like `allowed-tools`.
//   metadata:
//     requires: "diagram-design writing-for-humans"

/** The skill names in a SKILL.md's `metadata.requires`, in file order; empty when the key is absent. */
export function skillRequires(skillMd: string): string[] {
	return requiresLine(skillMd)?.names ?? [];
}

/** The `requires:` line under `metadata:` and its names, or null when the frontmatter has none. */
export function requiresLine(skillMd: string): { line: number; names: string[] } | null {
	const lines = skillMd.split("\n");
	if (lines[0] !== "---") return null;
	const end = lines.indexOf("---", 1);
	if (end < 0) return null;
	const start = lines.findIndex((line, i) => i > 0 && i < end && /^metadata:\s*$/.test(line));
	if (start < 0) return null;
	for (let i = start + 1; i < end && /^\s/.test(lines[i] ?? ""); i++) {
		const match = /^\s+requires:\s*(.*)$/.exec(lines[i] ?? "");
		if (!match) continue;
		const value = (match[1] ?? "").trim().replace(/^(["'])(.*)\1$/, "$2");
		return { line: i + 1, names: value.split(/\s+/).filter(Boolean) };
	}
	return null;
}
