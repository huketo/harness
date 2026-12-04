/**
 * Isolated `claude -p` calls: the session runs without the person's own Claude
 * Code configuration. The routing runner always calls this way; the skill-eval
 * runner does under `--isolated`. Flags checked against Claude Code 2.1.329
 * (`claude --help` and the executable); 2.1.336 documents them the same way.
 *
 * - `--safe-mode` turns off CLAUDE.md, auto-memory, hooks, installed plugins,
 *   and other customizations while keeping the login.
 * - an empty `--setting-sources` loads no user, project, or local settings file.
 * - safe mode keeps the built-in plugins, so `--settings` turns off
 *   `cc-plugin-agents-md`, the one that loads AGENTS.md files. `--settings`
 *   applies whatever `--setting-sources` says.
 *
 * Managed (policy) settings and the hooks of managed plugins still apply and no
 * flag turns them off; `managedHookFiles` finds them so a paid call can refuse.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderSource } from "../../safe-generate.ts";

/** The settings every isolated call passes, merged with `extra` (whose keys win). */
export function isolationSettings(extra: Record<string, unknown> = {}): string {
	return JSON.stringify({ enabledPlugins: { "cc-plugin-agents-md@builtin": false }, ...extra });
}

export function isolationArgs(extra?: Record<string, unknown>): string[] {
	return ["--safe-mode", "--setting-sources", "", "--settings", isolationSettings(extra)];
}

/** The credential deny rules of the checkout this runner belongs to. */
export const CREDENTIAL_RULES = join(import.meta.dirname, "..", "..", "..", ".rulesync", "permissions.jsonc");

/**
 * The credential `Read` denials of `.rulesync/permissions.jsonc`, as Claude Code
 * permission rules. An empty `--setting-sources` also drops the deny rules the
 * installer wrote into the person's settings, so an isolated run that has tools
 * passes these through `--settings` instead.
 */
export function credentialDenyRules(where: { home: string; claudeDir: string }, file = CREDENTIAL_RULES): string[] {
	const text = renderSource(readFileSync(file, "utf8"), where);
	// The file holds whole-line `//` comments only; a path such as `~/.ssh/**` never starts a line with them.
	const json = text
		.split("\n")
		.filter((line) => !line.trim().startsWith("//"))
		.join("\n");
	const read = (JSON.parse(json) as { permission?: { read?: Record<string, string> } }).permission?.read ?? {};
	return Object.entries(read)
		.filter(([, action]) => action === "deny")
		.map(([pattern]) => `Read(${pattern})`);
}

/**
 * Where Claude Code reads managed (administrator) settings: each file and its `managed-settings.d/` drop-in folder.
 * Their hooks run even in --safe-mode.
 */
export const MANAGED_SETTINGS = [
	"/etc/claude-code",
	"/Library/Application Support/ClaudeCode",
	"/mnt/c/Program Files/ClaudeCode",
	"C:\\Program Files\\ClaudeCode",
];

/**
 * The managed settings files under the given folders (managed-settings.json and every non-hidden
 * managed-settings.d/*.json) that define hooks or a policy helper, or that cannot be listed, read or parsed and so
 * cannot be shown free of them. A managed hook runs in safe mode
 * and can add context before the first model turn, so a paid run refuses while any is found.
 */
export function managedHookFiles(dirs: readonly string[] = MANAGED_SETTINGS): string[] {
	const missing = (e: unknown) => (e as NodeJS.ErrnoException).code === "ENOENT";
	const found: string[] = [];
	const files: string[] = [];
	for (const dir of dirs) {
		files.push(join(dir, "managed-settings.json"));
		const dropIns = join(dir, "managed-settings.d");
		try {
			// Claude Code skips hidden files in the drop-in folder.
			files.push(...readdirSync(dropIns).filter((n) => n.endsWith(".json") && !n.startsWith(".")).sort().map((n) => join(dropIns, n)));
		} catch (e) {
			if (!missing(e)) found.push(dropIns); // a folder that cannot be listed cannot be shown free of hooks
		}
	}
	for (const p of files) {
		let text: string;
		try {
			text = readFileSync(p, "utf8");
		} catch (e) {
			if (!missing(e)) found.push(p);
			continue;
		}
		try {
			const settings = JSON.parse(text) as { hooks?: unknown; policyHelper?: unknown };
			const hooks = settings.hooks;
			// A policy helper supplies settings this check cannot read, hooks included.
			if ((hooks !== undefined && hooks !== null && Object.keys(hooks as object).length > 0) || settings.policyHelper !== undefined) found.push(p);
		} catch {
			found.push(p); // unreadable managed settings cannot be shown to be free of hooks
		}
	}
	return found;
}

/** The refusal a paid isolated call logs when `managedHookFiles` found anything. */
export function managedRefusal(files: string[]): string {
	return `refused: these managed settings could not be verified as hook-free (a hook, a policy helper, or a path that cannot be read); managed hooks run even in --safe-mode and could add context to each call: ${files.join(", ")}. Run on a machine without managed policy.`;
}

/** A shell word for a printed command line: bare when safe, else JSON-quoted. */
export const shellWord = (arg: string) => (/^[\w./=:@-]+$/.test(arg) ? arg : JSON.stringify(arg));
