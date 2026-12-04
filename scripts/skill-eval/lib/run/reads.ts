/**
 * What a run read, from the tool calls in its stream-json transcript: the
 * `Read` file path, the `Glob` and `Grep` path, and the file arguments of read
 * commands (operands and file options such as `grep -f`) and `<` redirections
 * in `Bash`; and the reads and commands that suggest the run saw another run,
 * git history, its own grading, or an installed skill, or started another
 * agent (`ReadSignal` in `../schema.ts`).
 *
 * The Bash reading is a small shell tokenizer, not a shell: it follows quotes,
 * escapes, pipelines, lists, redirections, here-documents, and `cd <dir>`
 * within one command string, but not subshells, `pushd`, variables, or command
 * substitution inside quotes. Other relative paths resolve against the
 * workspace root. A signal is therefore a lead to confirm in the transcript,
 * and a run can read a file this misses (for example through a script it
 * wrote).
 */

import { realpathSync } from "node:fs";
import { basename, isAbsolute, join, posix, relative, resolve } from "node:path";
import type { ReadSignal, ReadSignalKind, RunReads } from "../schema.ts";

export interface ReadContext {
	/** The run's workspace, absolute. */
	workspace: string;
	/** Root of every run's workspace (`/tmp/skill-eval`). */
	runsRoot: string;
	/** Paths outside the workspace that belong to this run (its system prompt file, its skill staging). */
	own: string[];
	/** Result directories: the runner's out root. Paths with a `var/skill-eval` segment pair always count. */
	resultsRoots: string[];
	/** Expands a leading `~`. */
	home: string;
	/** Skills under `.skills/` that a listed skill requires; their `SKILL.md` is not in the system prompt. */
	required?: string[];
}

export interface ToolUse {
	name: string;
	input: Record<string, unknown>;
}

/** Every `tool_use` block of the assistant messages in a stream-json transcript, in order. */
export function toolUses(transcript: string): ToolUse[] {
	const uses: ToolUse[] = [];
	for (const line of transcript.split("\n")) {
		if (!line.trim()) continue;
		let event: unknown;
		try {
			event = JSON.parse(line);
		} catch {
			continue;
		}
		const e = event as { type?: unknown; message?: { content?: unknown } };
		if (e?.type !== "assistant" || !Array.isArray(e.message?.content)) continue;
		for (const block of e.message.content as { type?: unknown; name?: unknown; input?: unknown }[]) {
			if (block?.type === "tool_use" && typeof block.name === "string" && block.input && typeof block.input === "object")
				uses.push({ name: block.name, input: block.input as Record<string, unknown> });
		}
	}
	return uses;
}

// ---------------------------------------------------------------- shell

type Token = { word: string } | { op: string };

const OPERATORS = ["&&", "||", ";;", "<<<", "<<-", "<<", ">>", "&>>", "&>", ">&", "<&", "$(", "|", ";", "&", "(", ")", "<", ">", "`"];

/** Splits a command line into words and operators; here-document bodies are dropped. */
export function tokenize(command: string): Token[] {
	const tokens: Token[] = [];
	const heredocs: { delim: string; strip: boolean }[] = [];
	let word = "";
	let inWord = false;
	const end = () => {
		if (inWord) tokens.push({ word });
		word = "";
		inWord = false;
	};
	let i = 0;
	while (i < command.length) {
		const c = command[i];
		if (c === "\\") {
			if (command[i + 1] === "\n") i += 2;
			else {
				word += command[i + 1] ?? "";
				inWord = true;
				i += 2;
			}
			continue;
		}
		if (c === "'") {
			const close = command.indexOf("'", i + 1);
			const stop = close < 0 ? command.length : close;
			word += command.slice(i + 1, stop);
			inWord = true;
			i = stop + 1;
			continue;
		}
		if (c === '"') {
			let j = i + 1;
			while (j < command.length && command[j] !== '"') {
				if (command[j] === "\\" && j + 1 < command.length) {
					word += command[j + 1];
					j += 2;
				} else word += command[j++];
			}
			inWord = true;
			i = j + 1;
			continue;
		}
		if (c === "#" && !inWord) {
			while (i < command.length && command[i] !== "\n") i++;
			continue;
		}
		if (c === "\n") {
			end();
			tokens.push({ op: "\n" });
			i++;
			// Here-document bodies follow the line that opened them.
			for (const { delim, strip } of heredocs.splice(0)) {
				while (i < command.length) {
					const nl = command.indexOf("\n", i);
					const lineEnd = nl < 0 ? command.length : nl;
					const line = command.slice(i, lineEnd);
					i = lineEnd + 1;
					if ((strip ? line.replace(/^\t+/, "") : line) === delim) break;
				}
			}
			continue;
		}
		if (c === " " || c === "\t" || c === "\r") {
			end();
			i++;
			continue;
		}
		const op = OPERATORS.find((o) => command.startsWith(o, i));
		if (op) {
			// A word of digits right before a redirection is its file descriptor.
			if ((op.startsWith("<") || op.startsWith(">")) && inWord && /^\d+$/.test(word)) {
				word = "";
				inWord = false;
			}
			end();
			tokens.push({ op });
			i += op.length;
			if (op === "<<" || op === "<<-") {
				// The delimiter is the next word, quotes removed.
				while (command[i] === " " || command[i] === "\t") i++;
				const m = /^(['"]?)([^\s'";|&<>()]+)\1/.exec(command.slice(i));
				if (m) {
					heredocs.push({ delim: m[2], strip: op === "<<-" });
					i += m[0].length;
				}
			}
			continue;
		}
		word += c;
		inWord = true;
		i++;
	}
	end();
	return tokens;
}

interface SimpleCommand {
	words: string[];
	/** Targets of `<` redirections. */
	inputs: string[];
}

const SEPARATORS = new Set(["&&", "||", ";;", "|", ";", "&", "(", ")", "$(", "`", "\n"]);
const REDIRECTS = new Set(["<", ">", ">>", "&>", "&>>", ">&", "<&", "<<<"]);

export function simpleCommands(command: string): SimpleCommand[] {
	const out: SimpleCommand[] = [];
	let current: SimpleCommand = { words: [], inputs: [] };
	const tokens = tokenize(command);
	for (let i = 0; i < tokens.length; i++) {
		const t = tokens[i];
		if ("word" in t) {
			current.words.push(t.word);
			continue;
		}
		if (SEPARATORS.has(t.op)) {
			if (current.words.length || current.inputs.length) out.push(current);
			current = { words: [], inputs: [] };
			continue;
		}
		if (REDIRECTS.has(t.op)) {
			const target = tokens[i + 1];
			if (target && "word" in target) {
				if (t.op === "<") current.inputs.push(target.word);
				i++;
			}
		}
		// `<<` and `<<-` already consumed their delimiter in the tokenizer.
	}
	if (current.words.length || current.inputs.length) out.push(current);
	return out;
}

const PREFIXES = new Set(["sudo", "env", "time", "nohup", "command", "builtin", "exec", "nice"]);

/** Read commands whose arguments are files or directories. */
const READ_PROGRAMS = new Set([
	"cat", "tac", "head", "tail", "less", "more", "nl", "bat", "batcat", "wc", "file", "stat", "xxd", "od", "strings",
	"sort", "uniq", "cut", "diff", "cmp", "ls", "tree", "find", "sed", "awk", "gawk", "grep", "egrep", "fgrep", "rg",
]);

/** Programs whose first operand is a pattern or script unless an option already gave one. */
const PATTERN_FIRST = new Set(["sed", "awk", "gawk", "grep", "egrep", "fgrep", "rg"]);
const PATTERN_OPTIONS = new Set(["-e", "-f", "--regexp", "--file", "--expression"]);

/** Options that take the next word as their value. */
const VALUE_OPTIONS: Record<string, string[]> = {
	head: ["-n", "-c", "--lines", "--bytes"],
	tail: ["-n", "-c", "--lines", "--bytes", "-s", "--sleep-interval", "--pid"],
	sed: ["-e", "-f", "--expression", "--file", "-l", "--line-length"],
	awk: ["-f", "--file", "-v", "-F"],
	gawk: ["-f", "--file", "-v", "-F"],
	grep: ["-e", "-f", "--regexp", "--file", "-A", "-B", "-C", "-m", "--max-count", "--after-context", "--before-context", "--context", "--include", "--exclude", "--exclude-dir", "--label", "-d", "-D"],
	rg: ["-e", "-f", "--regexp", "--file", "-A", "-B", "-C", "-m", "--max-count", "-g", "--glob", "--iglob", "-t", "--type", "-T", "--type-not", "-M", "--max-columns", "-d", "--max-depth", "--sort", "--sortr", "-r", "--replace", "-j", "--threads", "-E", "--encoding", "--type-add", "--max-filesize", "--pre", "--pre-glob"],
	cut: ["-d", "-f", "-c", "-b"],
	sort: ["-k", "-t", "-o", "-S", "-T"],
	tree: ["-L", "-P", "-I", "-o"],
	wc: [],
};
VALUE_OPTIONS.egrep = VALUE_OPTIONS.grep;
VALUE_OPTIONS.fgrep = VALUE_OPTIONS.grep;

/** Options whose value is a file the program reads: a pattern file, or a sed or awk script. */
const FILE_OPTIONS: Record<string, string[]> = {
	grep: ["-f", "--file"],
	egrep: ["-f", "--file"],
	fgrep: ["-f", "--file"],
	rg: ["-f", "--file"],
	sed: ["-f", "--file"],
	awk: ["-f", "--file"],
	gawk: ["-f", "--file"],
};

/** Options after which no operand is a pattern: `rg --files` lists the files under its operands. */
const NO_PATTERN_OPTIONS: Record<string, string[]> = { rg: ["--files"] };

/** Short options whose optional value can only be attached (`sed -i.bak`): the rest of the cluster is that value. */
const ATTACHED_ONLY: Record<string, string[]> = { sed: ["-i"] };

/** Git subcommands that read history. */
const HISTORY = new Set(["log", "show", "diff", "blame", "annotate", "reflog", "rev-list", "cat-file", "whatchanged", "shortlog", "ls-tree"]);
const GIT_VALUE_OPTIONS = new Set(["-C", "-c", "--git-dir", "--work-tree", "--namespace", "--exec-path", "--config-env"]);

function program(words: string[]): { name: string; args: string[] } | null {
	let i = 0;
	while (i < words.length && (/^[A-Za-z_][A-Za-z0-9_]*=/.test(words[i]) || PREFIXES.has(basename(words[i])))) i++;
	if (i >= words.length) return null;
	return { name: basename(words[i]), args: words.slice(i + 1) };
}

/** The files and directories one read command reads: its operands and the values of its file options. */
function operands(name: string, args: string[]): string[] {
	const values = new Set(VALUE_OPTIONS[name] ?? []);
	const fileOptions = new Set(FILE_OPTIONS[name] ?? []);
	const noPattern = new Set(NO_PATTERN_OPTIONS[name] ?? []);
	const attachedOnly = new Set(ATTACHED_ONLY[name] ?? []);
	const read: string[] = [];
	const out: string[] = [];
	let patternGiven = false;
	let options = true;
	const option = (flag: string, value: string | undefined) => {
		if (PATTERN_OPTIONS.has(flag) || noPattern.has(flag)) patternGiven = true;
		if (fileOptions.has(flag) && value !== undefined) read.push(value);
	};
	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		if (options && a === "--") {
			options = false;
			continue;
		}
		if (options && a.startsWith("-") && a !== "-") {
			if (name === "find") break; // find's expression starts at the first option
			if (a.startsWith("--")) {
				const eq = a.indexOf("=");
				const flag = eq < 0 ? a : a.slice(0, eq);
				option(flag, eq >= 0 ? a.slice(eq + 1) : values.has(flag) ? args[++i] : undefined);
				continue;
			}
			// A cluster of short options (`-rn`); one that takes a value takes the rest of the cluster (`-efoo`) or the next word.
			for (let j = 1; j < a.length; j++) {
				const flag = `-${a[j]}`;
				const rest = a.slice(j + 1);
				if (attachedOnly.has(flag)) {
					option(flag, rest || undefined);
					break;
				}
				if (!values.has(flag)) {
					option(flag, undefined);
					continue;
				}
				option(flag, rest || args[++i]);
				break;
			}
			continue;
		}
		if (name === "find" && (a === "(" || a === "!")) break;
		out.push(a);
	}
	if (PATTERN_FIRST.has(name) && !patternGiven) out.shift();
	return [...read, ...out].filter((p) => p && p !== "-");
}

function readsHistory(args: string[]): boolean {
	for (let i = 0; i < args.length; i++) {
		const a = args[i];
		if (GIT_VALUE_OPTIONS.has(a)) {
			i++;
			continue;
		}
		if (a.startsWith("-")) continue;
		return HISTORY.has(a);
	}
	return false;
}

/** Model CLIs whose session, started from Bash, the runner neither records nor bills. */
const AGENT_PROGRAMS = new Set(["claude", "codex", "gemini", "agy", "opencode", "cursor-agent"]);

const isTilde = (p: string) => p === "~" || p.startsWith("~/");

/** `path` as seen from the directory `dir` (relative to the workspace, absolute, or under `~`). */
function within(dir: string | undefined, path: string): string {
	if (dir === undefined || isAbsolute(path) || isTilde(path)) return path;
	if (isTilde(dir)) return `~/${posix.join(dir.slice(2) || ".", path)}`;
	return posix.join(dir, path);
}

/**
 * File operands and `<` inputs of the read commands in `command`, seen from the
 * directory earlier `cd <dir>` commands moved to; whether it reads git history;
 * and whether it starts another model CLI.
 */
export function bashReads(command: string): { paths: string[]; history: boolean; agent: boolean } {
	const paths: string[] = [];
	let history = false;
	let agent = false;
	let dir: string | undefined;
	for (const cmd of simpleCommands(command)) {
		paths.push(...cmd.inputs.map((i) => within(dir, i)));
		const p = program(cmd.words);
		if (!p) continue;
		const cd = p.name === "cd" ? (p.args[0] === "--" ? p.args.slice(1) : p.args) : [];
		if (cd.length === 1 && cd[0] !== "-") dir = within(dir, cd[0]);
		if (p.name === "git" && readsHistory(p.args)) history = true;
		if (AGENT_PROGRAMS.has(p.name)) agent = true;
		if (READ_PROGRAMS.has(p.name)) paths.push(...operands(p.name, p.args).map((o) => within(dir, o)));
	}
	return { paths, history, agent };
}

// ---------------------------------------------------------------- classification

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cut = (s: string) => (s.length > 200 ? `${s.slice(0, 197)}...` : s);

function under(path: string, root: string): boolean {
	const rel = relative(root, path);
	return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

function realOr(path: string): string {
	try {
		return realpathSync(path);
	} catch {
		return path;
	}
}

export function readsFromTranscript(transcript: string, ctx: ReadContext): RunReads {
	const workspaces = [...new Set([resolve(ctx.workspace), realOr(ctx.workspace)])];
	const runsRoots = [...new Set([resolve(ctx.runsRoot), realOr(ctx.runsRoot)])];
	const own = ctx.own.flatMap((p) => [resolve(p), realOr(p)]);
	const results = ctx.resultsRoots.flatMap((p) => [resolve(p), realOr(p)]);
	const files: string[] = [];
	const skillFiles: string[] = [];
	const signals: ReadSignal[] = [];
	const signal = (kind: ReadSignalKind, tool: string, detail: string) => {
		const d = cut(detail);
		if (!signals.some((s) => s.kind === kind && s.detail === d)) signals.push({ kind, tool, detail: d });
	};
	const record = (tool: string, raw: string) => {
		const expanded = raw === "~" ? ctx.home : raw.startsWith("~/") ? join(ctx.home, raw.slice(2)) : raw;
		const abs = resolve(workspaces[0], expanded);
		const ws = workspaces.find((w) => under(abs, w));
		const shown = ws ? relative(ws, abs).split("\\").join("/") || "." : abs;
		if (!files.includes(shown)) files.push(shown);
		// Inside the workspace only the part below it counts, so a workspace path with an `evals` segment flags nothing.
		const evalMaterial = shown.split("/").includes("evals") || basename(abs) === "METHOD.md";
		if (ws) {
			if (evalMaterial) signal("eval-material", tool, abs);
			const parts = shown.split("/");
			const prompted = parts.length === 3 && parts[2] === "SKILL.md" && !ctx.required?.includes(parts[1] ?? "");
			if (parts[0] === ".skills" && !prompted && !skillFiles.includes(shown))
				skillFiles.push(shown);
			return;
		}
		const ownPath = own.some((o) => under(abs, o));
		if (runsRoots.some((r) => under(abs, r)) && !ownPath) signal("other-run", tool, abs);
		if (results.some((r) => under(abs, r)) || /(^|\/)var\/skill-eval(\/|$)/.test(abs)) signal("results", tool, abs);
		if (evalMaterial) signal("eval-material", tool, abs);
		if (!ownPath && (abs.split("/").includes("skills") || basename(abs) === "SKILL.md")) signal("installed-skill", tool, abs);
	};
	for (const use of toolUses(transcript)) {
		const str = (key: string) => (typeof use.input[key] === "string" ? (use.input[key] as string) : null);
		if (use.name === "Read") {
			const p = str("file_path");
			if (p) record("Read", p);
		} else if (use.name === "Glob" || use.name === "Grep") {
			const p = str("path");
			if (p) record(use.name, p);
		} else if (use.name === "Bash") {
			const command = str("command");
			if (!command) continue;
			const { paths, history, agent } = bashReads(command);
			for (const p of paths) record("Bash", p);
			if (history) signal("history", "Bash", command);
			if (agent) signal("nested-agent", "Bash", command);
			// Paths a read command did not name (a script's open(), find, cd) still show in the text.
			for (const root of runsRoots)
				for (const m of command.matchAll(new RegExp(`${escapeRegex(root)}(?=$|[/\\s'"\`;|&<>()])[^\\s'"\`;|&<>()]*`, "g"))) {
					const abs = resolve(m[0]);
					if (!workspaces.some((w) => under(abs, w)) && !own.some((o) => under(abs, o))) signal("other-run", "Bash", command);
				}
			if (/(^|[^A-Za-z0-9_.-])var\/skill-eval(?=$|[/\s'"`;|&<>()])/.test(command)) signal("results", "Bash", command);
		}
	}
	return { files, skillFiles, signals };
}
