#!/usr/bin/env node
/**
 * G1 disk oracle checker for pm skill evaluations.
 *
 * For each case in `g1-manifest.json`, verifies that:
 * 1. `meta.json` exists with `rc === 0` and `timedOut !== true`.
 * 2. `runtime/hstack/pm/` holds at least one regular `.md` file whose basename
 *    matches the case's `primaryPattern` (excluding `research-notes*.md`).
 * 3. Every non-research-notes `.md` file under `runtime/hstack/pm/` (primary
 *    and follow-on artifacts) has a non-empty body that appears verbatim in
 *    `final.md` after normalizing CRLF->LF, trailing whitespace per line, and
 *    leading/trailing blank lines.
 *
 * Usage:
 *   node skills/pm/evals/g1-check.mjs --iteration-dir <dir> [--arm <arm>] [--manifest <file>] [--case <name,...>]
 */

import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

/** Single source of truth for runtime research-notes naming (also checked against SKILL.md). */
export const RESEARCH_NOTES_GLOB = "research-notes*.md";
export const RESEARCH_NOTES_PATTERN = /^research-notes[^/]*\.md$/;

export const DEFAULT_MANIFEST_PATH = join(import.meta.dirname, "g1-manifest.json");
export const USAGE =
	"usage: node skills/pm/evals/g1-check.mjs --iteration-dir <dir> [--arm <arm>] [--manifest <file>] [--case <name,...>]";

/**
 * Normalizes line endings (CRLF -> LF), strips trailing spaces/tabs per line,
 * and drops leading/trailing blank lines. Internal line breaks, indentation,
 * and spaces within lines are preserved verbatim.
 */
export function normalizeBody(text) {
	const lines = text
		.replace(/\r\n/g, "\n")
		.split("\n")
		.map((line) => line.replace(/[ \t]+$/g, ""));
	let start = 0;
	while (start < lines.length && lines[start] === "") start++;
	let end = lines.length;
	while (end > start && lines[end - 1] === "") end--;
	return lines.slice(start, end).join("\n");
}

function containsOnLineBoundaries(haystack, needle) {
	if (needle === "") return false;
	let from = 0;
	while (true) {
		const idx = haystack.indexOf(needle, from);
		if (idx === -1) return false;
		const beforeOk = idx === 0 || haystack[idx - 1] === "\n";
		const afterIdx = idx + needle.length;
		const afterOk = afterIdx === haystack.length || haystack[afterIdx] === "\n";
		if (beforeOk && afterOk) return true;
		from = idx + 1;
	}
}

function listRegularFiles(dir, prefix = "", out = []) {
	const stat = lstatSync(dir, { throwIfNoEntry: false });
	if (!stat || stat.isSymbolicLink() || !stat.isDirectory()) return out;
	const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
	for (const entry of entries) {
		const full = join(dir, entry.name);
		const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
		const entryStat = lstatSync(full, { throwIfNoEntry: false });
		if (!entryStat || entryStat.isSymbolicLink()) continue;
		if (entryStat.isDirectory()) {
			listRegularFiles(full, rel, out);
		} else if (entryStat.isFile()) {
			out.push(rel);
		}
	}
	return out;
}

export function loadManifest(manifestPath = DEFAULT_MANIFEST_PATH) {
	const raw = JSON.parse(readFileSync(manifestPath, "utf8"));
	if (!raw || typeof raw !== "object" || !Array.isArray(raw.cases) || raw.cases.length === 0) {
		throw new Error(`${manifestPath}: manifest must contain a non-empty cases array`);
	}
	for (const entry of raw.cases) {
		if (!entry || typeof entry.name !== "string" || typeof entry.primaryPattern !== "string") {
			throw new Error(`${manifestPath}: every case entry must have string name and primaryPattern`);
		}
		// Compile once to fail fast on broken regex.
		new RegExp(entry.primaryPattern);
	}
	return raw;
}

export function checkCase(iterationDir, entry, arm = "skill") {
	const runDir = join(iterationDir, entry.name, arm, "run-1");
	const reasons = [];
	const artifacts = [];
	const ignoredNotes = [];

	const metaPath = join(runDir, "meta.json");
	if (!existsSync(metaPath)) {
		return {
			id: entry.id,
			name: entry.name,
			arm,
			pass: false,
			artifacts,
			ignoredNotes,
			reasons: ["missing meta.json"],
		};
	}

	let meta;
	try {
		meta = JSON.parse(readFileSync(metaPath, "utf8"));
	} catch (err) {
		return {
			id: entry.id,
			name: entry.name,
			arm,
			pass: false,
			artifacts,
			ignoredNotes,
			reasons: [`invalid meta.json (${err.message})`],
		};
	}

	if (!meta || typeof meta !== "object" || Array.isArray(meta)) {
		return { id: entry.id, name: entry.name, arm, pass: false, artifacts, ignoredNotes, reasons: ["invalid meta.json (not an object)"] };
	}
	if (meta.rc !== 0) {
		reasons.push(`meta.json rc=${meta.rc} (expected 0)`);
	}
	if (meta.timedOut === true) {
		reasons.push("meta.json timedOut=true");
	}
	if (reasons.length > 0) {
		return { id: entry.id, name: entry.name, arm, pass: false, artifacts, ignoredNotes, reasons };
	}

	const finalPath = join(runDir, "final.md");
	if (!existsSync(finalPath)) {
		return {
			id: entry.id,
			name: entry.name,
			arm,
			pass: false,
			artifacts,
			ignoredNotes,
			reasons: ["missing final.md"],
		};
	}

	const runtimeDir = join(runDir, "runtime");
	const runtimeStat = lstatSync(runtimeDir, { throwIfNoEntry: false });
	if (!runtimeStat || runtimeStat.isSymbolicLink() || !runtimeStat.isDirectory()) {
		return {
			id: entry.id,
			name: entry.name,
			arm,
			pass: false,
			artifacts,
			ignoredNotes,
			reasons: ["missing runtime/ snapshot"],
		};
	}

	const pmRoot = join(runtimeDir, "hstack", "pm");
	const allFiles = listRegularFiles(pmRoot);
	const mdFiles = allFiles.filter((rel) => rel.endsWith(".md"));

	for (const rel of mdFiles) {
		const base = basename(rel);
		if (RESEARCH_NOTES_PATTERN.test(base)) {
			ignoredNotes.push(rel);
		} else {
			artifacts.push(rel);
		}
	}

	const primaryRegex = new RegExp(entry.primaryPattern);
	const primaryMatches = artifacts.filter((rel) => primaryRegex.test(basename(rel)));
	if (primaryMatches.length === 0) {
		const foundLabel = artifacts.length ? `found: ${artifacts.join(", ")}` : "found none";
		reasons.push(`missing primary artifact matching ${entry.primaryPattern} (${foundLabel})`);
	}

	const normalizedFinal = normalizeBody(readFileSync(finalPath, "utf8"));
	for (const rel of artifacts) {
		const body = readFileSync(join(pmRoot, rel), "utf8");
		const normalizedBody = normalizeBody(body);
		if (normalizedBody === "") {
			reasons.push(`empty artifact body: ${rel}`);
			continue;
		}
		if (!containsOnLineBoundaries(normalizedFinal, normalizedBody)) {
			reasons.push(`artifact body missing or altered in final.md: ${rel}`);
		}
	}

	return {
		id: entry.id,
		name: entry.name,
		arm,
		pass: reasons.length === 0,
		artifacts,
		ignoredNotes,
		reasons,
	};
}

export function checkIteration(iterationDir, { arm = "skill", manifestPath = DEFAULT_MANIFEST_PATH, cases = null } = {}) {
	const manifest = loadManifest(manifestPath);
	let entries = manifest.cases;
	if (cases && cases.length > 0) {
		entries = cases.map((name) => {
			const found = manifest.cases.find((c) => c.name === name);
			if (!found) throw new Error(`--case: unknown manifest case "${name}"`);
			return found;
		});
	}
	const results = entries.map((entry) => checkCase(iterationDir, entry, arm));
	const passed = results.filter((r) => r.pass).length;
	const failed = results.length - passed;
	return { arm, total: results.length, passed, failed, results };
}

function parseList(values) {
	if (!values) return null;
	return values.flatMap((v) => v.split(",")).map((v) => v.trim()).filter(Boolean);
}

export function main(argv, { cwd = process.cwd(), log = console.log, warn = console.error } = {}) {
	let values;
	let positionals;
	try {
		({ values, positionals } = parseArgs({
			args: argv,
			strict: true,
			allowPositionals: true,
			options: {
				"iteration-dir": { type: "string" },
				arm: { type: "string" },
				manifest: { type: "string" },
				case: { type: "string", multiple: true },
			},
		}));
		if (positionals.length > 0) throw new Error(`unexpected argument "${positionals[0]}"`);
		if (!values["iteration-dir"]) throw new Error("--iteration-dir is required");
	} catch (err) {
		warn(`${err.message}\n${USAGE}`);
		return 2;
	}

	try {
		const iterDir = resolve(cwd, values["iteration-dir"]);
		const arm = values.arm ?? "skill";
		const manifestPath = values.manifest ? resolve(cwd, values.manifest) : DEFAULT_MANIFEST_PATH;
		const cases = parseList(values.case);
		const summary = checkIteration(iterDir, { arm, manifestPath, cases });
		for (const r of summary.results) {
			if (r.pass) {
				const noteSuffix = r.ignoredNotes.length ? ` (ignored notes: ${r.ignoredNotes.join(", ")})` : "";
				log(`PASS ${r.name} (${r.artifacts.length} artifact${r.artifacts.length === 1 ? "" : "s"}: ${r.artifacts.join(", ")})${noteSuffix}`);
			} else {
				log(`FAIL ${r.name}: ${r.reasons.join("; ")}`);
			}
		}
		log(`G1 (${summary.arm}): ${summary.passed}/${summary.total} passed, ${summary.failed} failed`);
		return summary.failed === 0 ? 0 : 1;
	} catch (err) {
		warn(`error: ${err.message}`);
		return 1;
	}
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	process.exit(main(process.argv.slice(2)));
}
