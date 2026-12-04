#!/usr/bin/env node
// Mechanical checks for a README that must render on GitHub and GitLab.
// Usage: node readme-check.mjs [README.md]   (exit 1 when an error is found)
// Errors: a relative link or image whose target is missing, or, in a Git repository, not tracked (the hosted
// README cannot reach an ignored or uncommitted file), unless a tracked VHS .tape names it in an Output line
// (a demo not rendered yet is a warning).
// Warnings: syntax that renders on only one host, and shapes that make a README long or stale.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

/** Syntax that one host renders and the other shows as raw text or drops. */
export const HOST_ONLY = [
	{ pattern: /#gh-(dark|light)-mode-only/, message: "#gh-*-mode-only is GitHub-only (GitLab shows both images); use one image that reads on both themes" },
	{ pattern: /^\s*\[\[_TOC_\]\]\s*$|^\s*\[TOC\]\s*$/, message: "[[_TOC_]] is GitLab-only and shows as text on GitHub; both hosts outline headings already" },
	{ pattern: /<picture\b/i, message: "GitLab drops <picture>/<source> and shows only the inner <img>; make that image read on both themes" },
	{ pattern: /<video\b/i, message: "GitLab strips <video>; embed a GIF, or link the video" },
	{ pattern: /\)\{[^}]*\b(width|height)=/, message: "{width=...} attribute lists are GitLab-only and show as text on GitHub" },
];

const EMOJI_HEADING = /^#{1,6}\s.*\p{Extended_Pictographic}/u;
const BADGE = /shields\.io|badge(\.svg|s?\/)|\/badges?\//i;
const VIDEO = /\.(mp4|mov|webm)(\?|#|$)/i;

/** Links and images in a prose line: [text](target), ![alt](target) (nested too), [id]: target, src=, srcset=, href=. */
function targets(text, imageRefs) {
	const found = [];
	const definition = text.match(/^ {0,3}\[([^\]]+)\]:\s*(?:<([^>]+)>|(\S+))/);
	if (definition) found.push({ target: definition[2] ?? definition[3], embed: imageRefs.has(definition[1].toLowerCase()) });
	for (const match of text.matchAll(/\]\(\s*(?:<([^>]+)>|([^)\s]+))(?:\s+"[^"]*")?\s*\)/g)) found.push({ target: match[1] ?? match[2], embed: opener(text, match.index) > 0 && text[opener(text, match.index) - 1] === "!" });
	for (const match of text.matchAll(/\b(src|srcset|href)\s*=\s*["']([^"']+)["']/g)) found.push({ target: match[2].split(/\s+/)[0], embed: match[1] !== "href" });
	return found;
}

/**
 * The lines a host renders as prose, with code spans blanked, and the line of the first code block that is not a
 * diagram. Fenced code and indented code (four spaces after a blank line, outside a list) are left out.
 */
function prose(lines) {
	const found = [];
	let fence = null;
	let firstCode = null;
	let list = false;
	let afterBlank = true;
	let indentedCode = false;
	for (const [index, line] of lines.entries()) {
		const at = index + 1;
		const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
		const info = marker ? marker[2].trim() : "";
		if (fence) {
			// Only a run of the same character at least as long as the opening one closes the block.
			if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && info === "") fence = null;
			continue;
		}
		// A backtick fence's info string cannot hold a backtick; such a line is inline code, not a fence.
		if (marker && !(marker[1][0] === "`" && info.includes("`"))) {
			fence = marker[1];
			// A fence at the margin ends a list; an indented one may belong to the current item.
			if (/^[`~]/.test(line)) list = false;
			// A diagram is not something to run, so the first-run fact skips it.
			if (firstCode === null && info.split(/\s/)[0] !== "mermaid") firstCode = at;
			continue;
		}
		if (line.trim() === "") {
			afterBlank = true;
			continue;
		}
		const indented = /^( {4}|\t)/.test(line);
		if (indented && !list && (afterBlank || indentedCode)) {
			indentedCode = true;
			afterBlank = false;
			continue;
		}
		indentedCode = false;
		if (/^ {0,3}([-*+]|\d{1,9}[.)])(\s|$)/.test(line)) list = true;
		else if (!indented && afterBlank) list = false;
		afterBlank = false;
		// A code span opens and closes with backtick runs of the same length.
		found.push({ at, text: line.replace(/(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g, (span) => " ".repeat(span.length)) });
	}
	return { lines: found, firstCode };
}

/** Index of the `[` that the `]` at `close` ends. */
function opener(text, close) {
	let depth = 0;
	for (let index = close - 1; index >= 0; index--) {
		if (text[index] === "]") depth++;
		else if (text[index] === "[" && depth-- === 0) return index;
	}
	return -1;
}

const external = (target) => /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(target);

/** Returns { errors, warnings, facts } for the README text located at `file`. */
export function checkReadme(source, file) {
	const errors = [];
	const warnings = [];
	const lines = source.replace(/\r\n?/g, "\n").split("\n");
	const root = repoRoot(file);
	const tracked = trackedPaths(root);
	const { lines: rendered, firstCode } = prose(lines);
	// Reference ids that an image uses: ![alt][id] and ![alt][].
	const imageRefs = new Set(rendered.flatMap(({ text }) => [...text.matchAll(/!\[([^\]]*)\]\[([^\]]*)\]/g)].map((match) => (match[2] || match[1]).toLowerCase())));
	let badges = 0;
	for (const { at, text: line } of rendered) {
		for (const rule of HOST_ONLY) if (rule.pattern.test(line)) warnings.push(`line ${at}: ${rule.message}`);
		if (EMOJI_HEADING.test(line)) warnings.push(`line ${at}: emoji in a heading`);
		if (/^#{1,6}\s+[^\p{L}]*(table of contents|contents|목차)\s*$/iu.test(line)) warnings.push(`line ${at}: hand-written table of contents; GitHub and GitLab outline headings already`);
		for (const { target, embed } of targets(line, imageRefs)) {
			if (BADGE.test(target)) badges++;
			if (embed && VIDEO.test(target) && !external(target)) warnings.push(`line ${at}: committed video ${target}; GitLab plays it but GitHub documents players only for uploaded attachments, so embed a GIF and link the video`);
			if (external(target)) continue;
			let path = target.replace(/[?#].*$/, "");
			try {
				path = decodeURIComponent(path);
			} catch {}
			if (path === "") continue;
			const absolute = path.startsWith("/") ? resolve(root, `.${path}`) : resolve(dirname(file), path);
			const inRepo = relative(root, absolute);
			if (inRepo === ".." || inRepo.startsWith(`..${sep}`) || isAbsolute(inRepo)) {
				errors.push(`line ${at}: ${target} points outside the repository`);
				continue;
			}
			const exists = existsSync(absolute);
			if (exists && (!tracked || tracked.has(inRepo))) continue;
			if (exists) {
				errors.push(`line ${at}: ${target} is not tracked by Git, so the hosted README cannot reach it`);
				continue;
			}
			const tape = tracked?.has(inRepo) ? undefined : tapes(root, tracked).get(absolute);
			if (tape) warnings.push(`line ${at}: ${target} is not rendered yet; render it with: vhs ${relative(root, tape)}`);
			else errors.push(`line ${at}: ${target} does not exist`);
		}
	}
	if (badges > 4) warnings.push(`${badges} badges; keep the ones a reader acts on (version, build status, license)`);
	return { errors, warnings, facts: { lines: lines.length - (lines.at(-1) === "" ? 1 : 0), firstCode } };
}

/** Tracked files and their parent directories relative to `root`, or null outside a Git work tree. */
function trackedPaths(root) {
	let listing;
	try {
		listing = execFileSync("git", ["-C", root, "ls-files", "-z"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
	} catch {
		return null;
	}
	const paths = new Set([""]);
	for (const path of listing.split("\0").filter(Boolean)) for (let part = path; part !== "."; part = dirname(part)) paths.add(part);
	return paths;
}

/** Absolute output path -> .tape file, for every tracked VHS tape under `root` (Output paths resolve from `root`). */
function tapes(root, tracked) {
	const found = new Map();
	const walk = (dir) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			if (entry.name === ".git" || entry.name === "node_modules") continue;
			const path = join(dir, entry.name);
			if (entry.isDirectory()) walk(path);
			else if (entry.name.endsWith(".tape") && (!tracked || tracked.has(relative(root, path))))
				for (const match of readFileSync(path, "utf8").matchAll(/^\s*Output\s+["']?([^"'\s]+)/gm)) found.set(resolve(root, match[1]), path);
		}
	};
	walk(root);
	return found;
}

/** The nearest ancestor holding .git, else the README's own directory. */
function repoRoot(file) {
	let dir = dirname(resolve(file));
	while (!existsSync(resolve(dir, ".git"))) {
		const parent = dirname(dir);
		if (parent === dir) return dirname(resolve(file));
		dir = parent;
	}
	return dir;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const file = resolve(process.argv[2] ?? "README.md");
	const { errors, warnings, facts } = checkReadme(readFileSync(file, "utf8"), file);
	console.log(`${facts.lines} lines; first code block at line ${facts.firstCode ?? "none"}`);
	for (const message of errors) console.log(`error: ${message}`);
	for (const message of warnings) console.log(`warning: ${message}`);
	process.exitCode = errors.length > 0 ? 1 : 0;
}
