// Repository rules that used to live only in prose, enforced by `mise run check`. Each check exists because the
// mistake it rejects was made here more than once; AGENTS.md pairs every rule with the check that enforces it.
//   node scripts/check-repo.ts [repo]     exit 1 and one `path:line: problem. Fix` line per violation
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validateEvals } from "./skill-eval/lib/evals.ts";
import { requiresLine } from "./skill-requires.ts";

export interface Problem {
	path: string;
	line: number;
	message: string;
}

// YAML reads an unquoted `key: a: b` as a nested mapping and ` #` as a comment, so the skill loads without its text.
// This is not a YAML parser: it rejects the plain-scalar traps and unbalanced quotes, and accepts block scalars.
const PLAIN_SCALAR_TRAP = /: | #|^[\[{&*!|>%@`"']/;
const QUOTED = /^"(?:[^"\\]|\\.)*"$|^'(?:[^']|'')*'$/;
const BLOCK_SCALAR = /^[|>][+-]?\d*$/;

/** One top-level frontmatter key line: the key, the text after the colon, the block scalar's joined lines, and its 1-based line. */
export interface FrontmatterField {
	key: string;
	raw: string;
	block: string | null;
	line: number;
}

/**
 * The top-level key lines of a SKILL.md frontmatter block in file order, a repeated key once per line, or a problem
 * when the block is missing or not closed. YAML loaders keep a repeated key's last value.
 */
export function frontmatterFields(text: string): FrontmatterField[] | Omit<Problem, "path"> {
	const lines = text.split("\n");
	if (lines[0] !== "---") return { line: 1, message: "SKILL.md must start with a `---` frontmatter block." };
	const end = lines.indexOf("---", 1);
	if (end < 0) return { line: 1, message: "The frontmatter block is not closed. Add a `---` line after the last key." };
	const fields: FrontmatterField[] = [];
	for (let i = 1; i < end; i++) {
		const match = /^([A-Za-z][\w-]*):(?: (.*))?$/.exec(lines[i] ?? "");
		if (!match) continue; // nested or continuation lines belong to the key above
		const raw = (match[2] ?? "").trim();
		let block: string | null = null;
		if (BLOCK_SCALAR.test(raw)) {
			// The text is the indented lines that follow; an empty block is an empty value.
			const body = lines.slice(i + 1, end).findIndex((line) => !/^(\s+\S|\s*$)/.test(line));
			block = lines.slice(i + 1, body < 0 ? end : i + 1 + body).join(" ").trim();
		}
		fields.push({ key: match[1] ?? "", raw, block, line: i + 1 });
	}
	return fields;
}

/** Problems in one SKILL.md frontmatter block. `dir` is the skill's directory name. */
export function checkFrontmatter(text: string, dir: string): Omit<Problem, "path">[] {
	const fields = frontmatterFields(text);
	if (!Array.isArray(fields)) return [fields];
	const problems: Omit<Problem, "path">[] = [];
	const seen = new Map<string, string>();
	for (const { key, raw, block, line } of fields) {
		seen.set(key, block ?? raw);
		if (block === null && raw !== "" && !QUOTED.test(raw) && PLAIN_SCALAR_TRAP.test(raw)) {
			problems.push({ line, message: `\`${key}\` holds a colon-space, a space-hash, a leading YAML indicator, or unbalanced quotes. Wrap the whole value in double quotes and escape inner double quotes.` });
		}
	}
	const unquote = (value: string | undefined) => (value ?? "").replace(/^["']|["']$/g, "");
	if (unquote(seen.get("name")) !== dir) {
		problems.push({ line: 1, message: `\`name\` must equal the directory name. Set \`name: ${dir}\`.` });
	}
	if (unquote(seen.get("description")) === "") {
		problems.push({ line: 1, message: "`description` is missing or empty. Add a one-line `description:`." });
	}
	return problems;
}

/** Relative link targets in markdown, outside fenced and inline code, with their 1-based line numbers. */
export function relativeLinks(text: string): { target: string; line: number }[] {
	const found: { target: string; line: number }[] = [];
	let fence: string | null = null;
	text.split("\n").forEach((raw, index) => {
		// A fence closes only on a bare marker of the same character at least as long as the one that opened it, so a
		// three-backtick example inside a four-backtick fence stays inside.
		const marker = /^\s*(```+|~~~+)/.exec(raw)?.[1];
		if (fence === null) {
			if (marker) {
				fence = marker;
				return;
			}
		} else {
			if (marker && marker[0] === fence[0] && marker.length >= fence.length && /^\s*(```+|~~~+)\s*$/.test(raw)) fence = null;
			return;
		}
		const line = raw.replace(/(`+).*?\1/g, "");
		const inline = [...line.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)].map((match) => match[1]);
		const definition = /^ {0,3}\[[^\]]+\]:\s*<?([^\s>]+)>?/.exec(line)?.[1];
		for (const href of definition === undefined ? inline : [...inline, definition]) {
			const target = (href ?? "").split("#")[0] ?? "";
			if (target === "" || /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("/") || target.includes("{{")) continue;
			found.push({ target, line: index + 1 });
		}
	});
	return found;
}

function markdownFiles(repo: string, dir: string, out: string[] = []): string[] {
	for (const entry of readdirSync(join(repo, dir), { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) {
			if (SKIPPED_DIRS.has(entry.name)) continue;
			markdownFiles(repo, path, out);
		} else if (entry.name.endsWith(".md")) out.push(path);
	}
	return out;
}

// Templates and eval fixtures hold links that resolve only after they are copied into another repository.
const SKIPPED_DIRS = new Set(["node_modules", ".git", "archived", "var", "templates", "fixtures", "evals", "third-party"]);

/** Skills that predate the cases rule, one name per line. The list only shrinks: a skill leaves it when it gains cases. */
export const EVALS_OWED = "scripts/evals-owed.txt";

/**
 * Every shared skill carries cases in `evals/evals.json` that the skill-eval runner can execute, or is still
 * listed in `EVALS_OWED`. A skill written without cases was never shown to change what an agent does.
 */
export function checkEvals(repo: string): Problem[] {
	const problems: Problem[] = [];
	if (!existsSync(join(repo, "skills"))) return problems;
	const owedLines = existsSync(join(repo, EVALS_OWED)) ? readFileSync(join(repo, EVALS_OWED), "utf8").split("\n") : [];
	const owed = new Map(owedLines.map((name, index) => [name.trim(), index + 1] as const).filter(([name]) => name !== "" && !name.startsWith("#")));
	for (const entry of readdirSync(join(repo, "skills"), { withFileTypes: true })) {
		if (!entry.isDirectory() || !existsSync(join(repo, "skills", entry.name, "SKILL.md"))) continue;
		const path = join("skills", entry.name, "evals", "evals.json");
		const line = owed.get(entry.name);
		owed.delete(entry.name);
		if (!existsSync(join(repo, path))) {
			if (line === undefined)
				problems.push({ path: join("skills", entry.name, "SKILL.md"), line: 1, message: `The skill has no ${path}. Follow the \`make-skill\` skill: write the cases, run them without the skill, and commit them with it.` });
			continue;
		}
		if (line !== undefined) problems.push({ path: EVALS_OWED, line, message: `\`${entry.name}\` now has cases. Delete this line.` });
		let data: unknown;
		try {
			data = JSON.parse(readFileSync(join(repo, path), "utf8"));
		} catch (error) {
			problems.push({ path, line: 1, message: `Not valid JSON (${(error as Error).message}). Fix the syntax.` });
			continue;
		}
		for (const message of validateEvals(data, join(repo, "skills", entry.name))) problems.push({ path, line: 1, message: `${message}.` });
	}
	for (const [name, line] of owed) problems.push({ path: EVALS_OWED, line, message: `\`${name}\` is not a skill in skills/. Delete this line.` });
	return problems;
}

/**
 * The shared skills install as a set that a downstream installer may cut to a subset, without this repository. So a
 * skill's files link only inside `skills/`, and every other skill they link to is listed in `metadata.requires`, which
 * the installer and the skill-eval runner read to bring that skill along. The list matches the links exactly.
 */
export function checkSkillLinks(repo: string): Problem[] {
	const problems: Problem[] = [];
	const root = join(repo, "skills");
	if (!existsSync(root)) return problems;
	for (const entry of readdirSync(root, { withFileTypes: true })) {
		const skillMd = join("skills", entry.name, "SKILL.md");
		if (!entry.isDirectory() || !existsSync(join(repo, skillMd))) continue;
		const declared = requiresLine(readFileSync(join(repo, skillMd), "utf8"));
		const linked = new Set<string>();
		for (const path of markdownFiles(repo, join("skills", entry.name))) {
			for (const { target, line } of relativeLinks(readFileSync(join(repo, path), "utf8"))) {
				const decoded = decodeTarget(target);
				const inSkills = relative(root, resolve(repo, dirname(path), decoded)).split("\\").join("/");
				if (inSkills === ".." || inSkills.startsWith("../") || leavesSkills(path, decoded)) {
					problems.push({ path, line, message: `The link ${target} leaves skills/, so it breaks wherever the skills are installed without this repository. Write the repository path as code (\`docs/agents/hitl.md\`) instead of a link, or move what the skill needs into its own directory.` });
					continue;
				}
				const skill = inSkills.split("/")[0] ?? "";
				if (skill === entry.name || !existsSync(join(root, skill, "SKILL.md"))) continue;
				if (!linked.has(skill) && !declared?.names.includes(skill)) {
					problems.push({ path, line, message: `The link opens the \`${skill}\` skill, which \`metadata.requires\` in ${skillMd} does not list. Add \`${skill}\` there so an installer that picks this skill installs it too.` });
				}
				linked.add(skill);
			}
		}
		for (const name of declared?.names ?? []) {
			if (!linked.has(name)) problems.push({ path: skillMd, line: declared?.line ?? 1, message: `\`metadata.requires\` lists \`${name}\`, but no file of this skill links to it. Remove \`${name}\`.` });
		}
	}
	return problems;
}

/** Whether the link passes above `skills/` on its way, as `../../../skills/x` does: an install names that directory differently. */
function leavesSkills(path: string, target: string): boolean {
	let depth = path.split("/").length - 2;
	for (const segment of target.split("/")) {
		if (segment === "..") depth--;
		else if (segment !== "." && segment !== "") depth++;
		if (depth < 0) return true;
	}
	return false;
}

function decodeTarget(target: string): string {
	try {
		return decodeURIComponent(target);
	} catch {
		return target;
	}
}

const ADOPTED_SKILLS = "third-party/adopted-skills.json";
const SPDX_TOKEN = /\b(?:MIT|BSD-[23]-Clause|Apache-2\.0|CC-BY-4\.0|CC-BY-SA-4\.0|CC0-1\.0|OFL-1\.1|ISC|MPL-2\.0|Unlicense|[AL]?GPL-[23]\.0(?:-only|-or-later)?)\b/g;

interface AdoptedUpstream {
	source?: string;
	license?: string;
	license_path?: string;
	retained_license_path?: string;
}

interface AdoptedSkillRecord {
	license?: string;
	license_path?: string;
	license_paths?: string[];
	additional_license_paths?: string[];
	upstreams?: AdoptedUpstream[];
}

interface AdoptedSkillsFile {
	license?: string;
	skills?: Record<string, AdoptedSkillRecord>;
}

function escapeRegExp(s: string): string {
	return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasLicenseToken(text: string, id: string): boolean {
	return new RegExp(`(?<![A-Za-z0-9-])${escapeRegExp(id)}(?![A-Za-z0-9-])`).test(text);
}

function hasUpstreamSlug(text: string, slug: string): boolean {
	return new RegExp(`(?<![A-Za-z0-9._-])${escapeRegExp(slug)}(?![A-Za-z0-9_-]|\\/[A-Za-z0-9._-]|\\.[A-Za-z0-9_-])`).test(text);
}

function extractLicenseTokens(raw: string | undefined): string[] {
	if (!raw) return [];
	const trimmed = raw.trim();
	if (!trimmed) return [];
	if (!/[;,:]/.test(trimmed)) {
		const parts = trimmed
			.replace(/[()]/g, " ")
			.split(/\s+(?:AND|OR|WITH)\s+/)
			.map((s) => s.trim())
			.filter(Boolean);
		if (parts.length > 0 && parts.every((p) => /^[A-Za-z0-9][A-Za-z0-9.+-]*$/.test(p))) {
			return parts;
		}
	}
	return [...trimmed.matchAll(SPDX_TOKEN)].map((m) => m[0]);
}

function licenseSection(text: string): { text: string; lines: string[]; line: number } | null {
	const lines = text.split("\n");
	const start = lines.findIndex((line) => /^##\s+(?:License|라이선스)\s*$/.test(line.trim()));
	if (start < 0) return null;
	const endRel = lines.slice(start + 1).findIndex((line) => /^##\s+/.test(line));
	const end = endRel < 0 ? lines.length : start + 1 + endRel;
	const slice = lines.slice(start, end);
	return { text: slice.join("\n"), lines: slice, line: start + 1 };
}

function repoSlug(url: string): string {
	const match = /github\.com\/([^/\s]+\/[^/\s#?]+)/i.exec(url);
	return match?.[1]?.replace(/\.git$/i, "") ?? url;
}

/**
 * Every license type and non-MIT upstream recorded in `third-party/adopted-skills.json` must be reflected in the
 * License section of both `README.md` and `README.ko.md` (with each non-MIT upstream paired with its license in the
 * same entry), and every referenced repository-local notice file must exist on disk.
 */
export function checkReadmeLicenses(repo: string): Problem[] {
	const manifestPath = join(repo, ADOPTED_SKILLS);
	if (!existsSync(manifestPath)) return [];
	const problems: Problem[] = [];
	let manifest: AdoptedSkillsFile;
	try {
		manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as AdoptedSkillsFile;
	} catch (error) {
		return [{ path: ADOPTED_SKILLS, line: 1, message: `Not valid JSON (${(error as Error).message}). Fix the syntax.` }];
	}
	const licenses = new Set<string>();
	const nonMitUpstreams = new Map<string, string>();
	const addTokens = (raw: string | undefined) => {
		for (const id of extractLicenseTokens(raw)) licenses.add(id);
	};
	addTokens(manifest.license);
	for (const [skillName, record] of Object.entries(manifest.skills ?? {})) {
		addTokens(record.license);
		const localUpstreamNotices = (record.upstreams ?? []).flatMap((u) => {
			const paths: string[] = [];
			if (u.retained_license_path) paths.push(u.retained_license_path);
			if (u.license_path && (u.license_path.startsWith(`skills/${skillName}/`) || u.license_path.startsWith("third-party/"))) paths.push(u.license_path);
			return paths;
		});
		const noticePaths = [
			...(record.license_path ? [record.license_path] : []),
			...(record.license_paths ?? []),
			...(record.additional_license_paths ?? []),
			...localUpstreamNotices,
		];
		for (const notice of noticePaths) {
			if (!existsSync(join(repo, notice))) {
				problems.push({ path: ADOPTED_SKILLS, line: 1, message: `\`${skillName}\` references missing notice file \`${notice}\`. Restore the file or update ${ADOPTED_SKILLS}.` });
			}
		}
		for (const upstream of record.upstreams ?? []) {
			if (upstream.license) {
				addTokens(upstream.license);
				if (upstream.license !== "MIT" && upstream.source) {
					nonMitUpstreams.set(repoSlug(upstream.source), upstream.license);
				}
			}
		}
	}
	for (const readme of ["README.md", "README.ko.md"]) {
		const full = join(repo, readme);
		if (!existsSync(full)) {
			problems.push({ path: readme, line: 1, message: `Missing ${readme}, required to publish the license summary from ${ADOPTED_SKILLS}.` });
			continue;
		}
		const section = licenseSection(readFileSync(full, "utf8"));
		if (!section) {
			problems.push({ path: readme, line: 1, message: `Missing a \`## License\` / \`## 라이선스\` section summarizing ${ADOPTED_SKILLS}.` });
			continue;
		}
		for (const id of [...licenses].sort()) {
			if (!hasLicenseToken(section.text, id)) {
				problems.push({ path: readme, line: section.line, message: `License section omits \`${id}\`, which ${ADOPTED_SKILLS} records. Add \`${id}\` to ${readme}.` });
			}
		}
		for (const [slug, license] of [...nonMitUpstreams.entries()].sort()) {
			const paired = section.lines.some((line) => hasUpstreamSlug(line, slug) && hasLicenseToken(line, license));
			if (!paired) {
				problems.push({ path: readme, line: section.line, message: `License section must pair non-MIT upstream \`${slug}\` with \`${license}\` in the same entry in ${readme}.` });
			}
		}
	}
	return problems;
}

export function checkRepo(repo: string): Problem[] {
	const problems: Problem[] = [];
	// Shared skills this checkout installs, and the project-local skills agents read while working here.
	for (const root of ["skills", ".agents/skills"]) {
		if (!existsSync(join(repo, root))) continue;
		for (const entry of readdirSync(join(repo, root), { withFileTypes: true })) {
			const path = join(root, entry.name, "SKILL.md");
			if (!entry.isDirectory() || !existsSync(join(repo, path))) continue;
			for (const problem of checkFrontmatter(readFileSync(join(repo, path), "utf8"), entry.name)) problems.push({ path, ...problem });
		}
	}

	problems.push(...checkEvals(repo));
	problems.push(...checkSkillLinks(repo));
	problems.push(...checkReadmeLicenses(repo));

	const roots = readdirSync(repo, { withFileTypes: true });
	const files = roots.filter((entry) => entry.isFile() && entry.name.endsWith(".md")).map((entry) => entry.name);
	for (const dir of ["docs", "skills", "plugin", "scripts", "codex", "t3", ".agents"]) if (existsSync(join(repo, dir))) markdownFiles(repo, dir, files);
	for (const path of files) {
		for (const { target, line } of relativeLinks(readFileSync(join(repo, path), "utf8"))) {
			if (!existsSync(resolve(repo, dirname(path), decodeTarget(target)))) {
				problems.push({ path, line, message: `The link target ${target} does not exist. Point the link at the file's current path or remove it.` });
			}
		}
	}
	return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const repo = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), ".."));
	const problems = checkRepo(repo);
	for (const { path, line, message } of problems) console.error(`${relative(process.cwd(), join(repo, path)) || path}:${line}: ${message}`);
	if (problems.length > 0) {
		console.error(`check-repo: ${problems.length} problem${problems.length === 1 ? "" : "s"}`);
		process.exit(1);
	}
	console.log("check-repo: skill frontmatter, skill cases, skill dependencies, README licenses, and relative links are consistent");
}
