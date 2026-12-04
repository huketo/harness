#!/usr/bin/env node
// Mechanical checks for a README that must render on GitHub and GitLab.
// Usage: node readme-check.mjs [README.md]   (exit 1 when an error is found)
// Errors: a relative link or image whose target file is missing, unless a committed VHS .tape
// names it in an Output line (a demo not rendered yet is a warning).
// Warnings: syntax that renders on only one host, and shapes that make a README long or stale.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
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

/** Links and images: [text](target), ![alt](target) (nested too), src=, srcset=, href=. */
function targets(line) {
	const found = [];
	for (const match of line.matchAll(/\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) found.push(match[1]);
	for (const match of line.matchAll(/\b(?:src|srcset|href)\s*=\s*["']([^"']+)["']/g)) found.push(match[1].split(/\s+/)[0]);
	return found;
}

const external = (target) => /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(target);

/** Returns { errors, warnings, facts } for the README text located at `file`. */
export function checkReadme(text, file) {
	const errors = [];
	const warnings = [];
	const lines = text.split("\n");
	let inFence = false;
	let firstCode = null;
	let badges = 0;
	for (const [index, line] of lines.entries()) {
		const at = index + 1;
		if (/^\s*(```|~~~)/.test(line)) {
			// A diagram is not something to run, so the first-run fact skips it.
			if (!inFence && firstCode === null && !/^\s*(```|~~~)\s*mermaid\b/.test(line)) firstCode = at;
			inFence = !inFence;
			continue;
		}
		if (inFence) continue;
		for (const rule of HOST_ONLY) if (rule.pattern.test(line)) warnings.push(`line ${at}: ${rule.message}`);
		if (EMOJI_HEADING.test(line)) warnings.push(`line ${at}: emoji in a heading`);
		if (/^#{1,6}\s+[^\p{L}]*(table of contents|contents|목차)\s*$/iu.test(line)) warnings.push(`line ${at}: hand-written table of contents; GitHub and GitLab outline headings already`);
		for (const target of targets(line)) {
			if (BADGE.test(target)) badges++;
			if (VIDEO.test(target) && !external(target)) warnings.push(`line ${at}: committed video ${target}; GitLab plays it but GitHub documents players only for uploaded attachments, so embed a GIF and link the video`);
			if (external(target)) continue;
			const path = decodeURIComponent(target.replace(/[?#].*$/, ""));
			if (path === "") continue;
			const absolute = path.startsWith("/") ? resolve(repoRoot(file), `.${path}`) : resolve(dirname(file), path);
			if (existsSync(absolute)) continue;
			const tape = tapes(repoRoot(file)).get(absolute);
			if (tape) warnings.push(`line ${at}: ${target} is not rendered yet; render it with: vhs ${relative(repoRoot(file), tape)}`);
			else errors.push(`line ${at}: ${target} does not exist`);
		}
	}
	if (badges > 4) warnings.push(`${badges} badges; keep the ones a reader acts on (version, build status, license)`);
	return { errors, warnings, facts: { lines: lines.length - (text.endsWith("\n") ? 1 : 0), firstCode } };
}

/** Absolute output path -> .tape file, for every VHS tape under `root` (Output paths resolve from `root`). */
function tapes(root) {
	const found = new Map();
	const walk = (dir) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			if (entry.name === ".git" || entry.name === "node_modules") continue;
			const path = join(dir, entry.name);
			if (entry.isDirectory()) walk(path);
			else if (entry.name.endsWith(".tape"))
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
