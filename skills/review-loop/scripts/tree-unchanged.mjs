#!/usr/bin/env node
// tree-unchanged.mjs snapshot <worktree> > before.json      (run before delegating the reviewer)
// tree-unchanged.mjs check <worktree> <sha> <before.json>   (run after it returns)
// tree-unchanged.mjs cleanup <worktree> <sha> <before.json> (verify unchanged, then remove T3 linked worktree & branch)
// Read-only proof for a reviewer that ran with write access in a linked worktree. `check` exits 0 only when HEAD is
// still <sha>, the worktree has no staged, unstaged, untracked, or index-suppressed (`assume-unchanged`/`skip-worktree`)
// change, and the shared git control files that can run code or redirect git (config, config.worktree, hooks/, info/)
// hold nothing new.
// `cleanup` runs the exact same proof first and, only when it passes, verifies T3 worktree/branch lifecycle ownership,
// default-branch safety, and clean reflogs, removes any verified nested T3 child worktrees in postorder, removes the
// verified linked worktree by canonical absolute path, and deletes its unmoved local branch.
// The config files are compared entry by entry, because other writers touch them while a review runs: the agent host
// records a merge base for each worktree it makes, gh, glab, and editors keep their own notes, and a new branch
// gains its tracking. Those entries are printed as NOTE and do not fail; `noteOnly` below is the whole list. With
// them set aside, the remaining entries must be the same in the same order, and a per-worktree config must be the
// same file.
// Ref changes are listed but do not fail, because other workers may commit to their own branches meanwhile. Ignored
// files are counted, not failed. Every git call disables hooks and fsmonitor, so a tampered config cannot run code
// during the check itself.
// This catches a well-meaning reviewer's stray writes; it is not a sandbox against a hostile one (use codex/review.ts).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
	assertNoNestedGitDirs,
	branchNeverMoved,
	findEnclosingT3Worktree,
	hasT3Lifecycle,
	headNeverMoved,
	inspectNestedWorktrees,
	parseWorktrees,
	readReflogBuffer,
	reflogBuffersEqual,
	reflogEntries,
	removeNestedWorktrees,
	resolveDefaultBranch,
	suppressedIndexEntries,
} from "../../full-send/scripts/sweep-landed.mjs";

const BRANCH_NOTES = /^branch\..+\.(t3-merge-base|t3-merge-base-ref|gh-merge-base|vscode-merge-base)$/;
const REMOTE_NOTES = /^remote\..+\.(glab-resolved|glab-resolved-base|glab-resolved-head)$/;
const TRACKING = /^branch\..+\.(remote|merge)$/;

/**
 * Whether one `[key, value]` entry of the shared config is a note that may come and go. `other` is the set of keys
 * on the other side of the comparison: tracking is a note only for a branch that has none there, so a second value
 * for an existing branch, which git would read instead of the first, is not one.
 */
export function noteOnly([key, value], other) {
	if (BRANCH_NOTES.test(key)) return true;
	if (REMOTE_NOTES.test(key)) return value === "base" || value === "head";
	return TRACKING.test(key) && !other.has(key);
}

/**
 * `{ notes, failures }` as printable lines, from the ordered `[key, value]` entries of the shared config before and
 * after; a value is null for a key written without one. With the notes set aside, the two sequences must be equal,
 * order included, because git reads the last value of a key and the first url of a remote. A failure names the key
 * and not its values, which can hold a credential.
 */
export function configChanges(before, after) {
	const keys = (entries) => new Set(entries.map(([key]) => key));
	const split = (entries, other) => ({ notes: entries.filter((entry) => noteOnly(entry, other)), rest: entries.filter((entry) => !noteOnly(entry, other)) });
	const [was, now] = [split(before, keys(after)), split(after, keys(before))];
	const id = (entry) => JSON.stringify(entry);
	const only = (mine, theirs) => {
		const left = theirs.map(id);
		return mine.filter((entry) => {
			const at = left.indexOf(id(entry));
			if (at >= 0) left.splice(at, 1);
			return at < 0;
		});
	};
	const text = (bytes) => Buffer.from(bytes, "latin1").toString("utf8");
	const line = (sign) => ([key, value]) => text(`${sign} ${key}${value === null ? "" : `=${value}`}`);
	const notes = [...only(was.notes, now.notes).map(line("-")), ...only(now.notes, was.notes).map(line("+"))];
	const failures = [];
	if (was.rest.map(id).join("\n") !== now.rest.map(id).join("\n")) {
		const values = (entries, key) => id(entries.filter((entry) => entry[0] === key));
		const changed = [...new Set([...was.rest, ...now.rest].map(([key]) => key))].filter((key) => values(was.rest, key) !== values(now.rest, key));
		failures.push(...(changed.length > 0 ? changed.sort().map((key) => `entries of ${text(key)} differ`) : ["the order of the entries differs"]));
	}
	return { notes, failures };
}

const env = { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_OPTIONAL_LOCKS: "0" };
const git = (worktree, ...argv) =>
	execFileSync("git", ["-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null", "-C", worktree, ...argv], { encoding: "utf8", env, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });

/** The ordered `[key, value]` entries of a config file, one character per byte; a value is null for a key written without one. It throws when git cannot list the file. */
function configEntries(file) {
	// latin1 keeps every byte apart: decoded as UTF-8, two different invalid sequences would both become U+FFFD.
	const listed = execFileSync("git", ["config", "--file", file, "--list", "--null"], { encoding: "latin1", env, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1024 * 1024 * 1024 });
	return listed.split("\0").filter(Boolean).map((entry) => {
		const cut = entry.indexOf("\n");
		return cut < 0 ? [entry, null] : [entry.slice(0, cut), entry.slice(cut + 1)];
	});
}

/** Every file and symlink under `dir`, as `{ <path relative to base>: "sha256 <hex>" | "symlink <target>" }`. */
function digests(base, dir, out = {}) {
	const stat = lstatSync(dir, { throwIfNoEntry: false });
	if (!stat) return out;
	if (stat.isSymbolicLink()) out[relative(base, dir)] = `symlink ${readlinkSync(dir)}`;
	else if (stat.isDirectory()) for (const name of readdirSync(dir).sort()) digests(base, join(dir, name), out);
	else if (stat.isFile()) out[relative(base, dir)] = `sha256 ${createHash("sha256").update(readFileSync(dir)).digest("hex")}`;
	return out;
}

function snapshot(worktree) {
	const common = realpathSync(git(worktree, "rev-parse", "--path-format=absolute", "--git-common-dir").trim());
	// Only the shared config is read entry by entry. A per-worktree config is where nothing is expected to write, so it is digested like a hook.
	const linked = lstatSync(join(common, "worktrees"), { throwIfNoEntry: false })?.isDirectory() ? readdirSync(join(common, "worktrees")).sort() : [];
	const files = {};
	for (const path of ["config", "config.worktree", "hooks", "info", ...linked.map((name) => join("worktrees", name, "config.worktree"))]) digests(common, join(common, path), files);
	let config = null;
	if (files.config?.startsWith("sha256 ")) {
		try {
			config = configEntries(join(common, "config"));
		} catch {
			// Left null: the check then fails, whatever the other snapshot holds.
		}
	}
	delete files.config;
	const refs = git(worktree, "for-each-ref", "--format=%(objectname) %(refname)").split("\n").filter(Boolean);
	return { commonDir: common, config, files, refs };
}

function check(worktree, sha, beforeFile) {
	let before;
	try {
		before = JSON.parse(readFileSync(beforeFile, "utf8"));
	} catch {
		process.stderr.write(`missing or unreadable snapshot: ${beforeFile}\n`);
		process.exit(2);
	}
	const print = (lines) => process.stdout.write(`${lines.slice(0, 20).join("\n")}\n`);
	const stop = (lines) => {
		print(lines);
		process.exit(1);
	};
	let now;
	try {
		now = snapshot(worktree);
	} catch {
		// git's own message can repeat a config value, so it is not printed.
		stop(["CHANGED git cannot read this worktree's repository"]);
	}
	const notes = [];
	const failures = [];
	if (now.commonDir !== before.commonDir) failures.push(`common-dir ${before.commonDir} -> ${now.commonDir}`);
	if (!Array.isArray(before.config) || !Array.isArray(now.config)) failures.push("config: is not a plain file that git can list, before or after, so it cannot be compared");
	else {
		const changes = configChanges(before.config, now.config);
		notes.push(...changes.notes.map((line) => `config: ${line}`));
		failures.push(...changes.failures.map((line) => `config: ${line}`));
	}
	for (const path of new Set([...Object.keys(before.files), ...Object.keys(now.files)]))
		if (before.files[path] !== now.files[path]) failures.push(`${path}: ${before.files[path] ?? "absent"} -> ${now.files[path] ?? "absent"}`);
	const moved = [...before.refs.filter((ref) => !now.refs.includes(ref)).map((ref) => `< ${ref}`), ...now.refs.filter((ref) => !before.refs.includes(ref)).map((ref) => `> ${ref}`)];
	if (moved.length > 0) print(["NOTE refs moved (judge whether another writer explains them):", ...moved]);
	if (notes.length > 0) print(["NOTE config entries that other tools keep (not a failure):", ...notes]);
	if (failures.length > 0) stop(["CHANGED git control files", ...failures]);
	let want;
	try {
		want = git(worktree, "rev-parse", "--verify", "--quiet", `${sha}^{commit}`).trim();
	} catch {
		stop([`CHANGED ${sha} is not a commit in this worktree's repository`]);
	}
	const head = git(worktree, "rev-parse", "HEAD").trim();
	if (head !== want) stop([`CHANGED head ${head} != ${want}`, ...git(worktree, "log", "--oneline", `${want}..${head}`).split("\n").filter(Boolean)]);
	const changes = git(worktree, "status", "--porcelain=v1", "--untracked-files=all").split("\n").filter(Boolean);
	if (changes.length > 0) stop(["CHANGED working tree", ...changes]);
	const flagged = suppressedIndexEntries(worktree);
	if (flagged.length > 0) stop(["CHANGED working tree index flags", ...flagged]);
	const ignored = git(worktree, "status", "--porcelain=v1", "--ignored=matching").split("\n").filter((line) => line.startsWith("!!")).length;
	process.stdout.write(`UNCHANGED head ${head.slice(0, 12)}; ignored entries ${ignored}\n`);
	return { head, commonDir: now.commonDir };
}

function cleanup(worktree, sha, beforeFile) {
	let wtReal;
	try {
		wtReal = realpathSync(worktree);
	} catch {
		check(worktree, sha, beforeFile);
		process.exit(1);
	}
	const { head, commonDir } = check(wtReal, sha, beforeFile);
	const refuse = (reason) => {
		process.stdout.write(`REFUSED cleanup: ${reason}\n`);
		process.exit(1);
	};
	const here = realpathSync(process.cwd());
	if (here === wtReal || here.startsWith(wtReal + sep)) refuse("cannot remove the current working directory");

	const list = parseWorktrees(git(wtReal, "worktree", "list", "--porcelain"));
	const mainEntry = list.find((e) => e.main);
	const entry = list.find((e) => {
		try {
			return e.path && realpathSync(e.path) === wtReal;
		} catch {
			return false;
		}
	});
	if (!mainEntry?.path || !entry) refuse("worktree is not registered");
	if (entry.main) refuse("refusing to remove the main worktree");
	if (entry.locked) refuse("worktree is locked");
	if (entry.prunable) refuse("worktree is prunable");
	if (!entry.branch) refuse("worktree is detached");

	const mainReal = realpathSync(mainEntry.path);
	const defaultBranchCache = new Map();
	const defBranch = resolveDefaultBranch(mainReal, defaultBranchCache);
	if (!defBranch) refuse("default branch cannot be established");
	const branch = entry.branch;
	if (branch === defBranch) refuse(`refusing to remove default branch ${branch}`);

	const ref = `refs/heads/${branch}`;
	let branchLog;
	try {
		branchLog = reflogEntries(join(commonDir, "logs", ref));
		const headLog = reflogEntries(git(wtReal, "rev-parse", "--path-format=absolute", "--git-path", "logs/HEAD").trim());
		if (!branchNeverMoved(branchLog, head) || !headNeverMoved(headLog, (oid) => oid === head)) {
			refuse(`branch ${branch} has commits or reflog moves beyond its creation at ${head.slice(0, 12)}`);
		}
	} catch {
		refuse(`branch ${branch} lacks clean reflog proof`);
	}
	const enclosingRealPath = findEnclosingT3Worktree(wtReal);
	if (!hasT3Lifecycle(mainReal, wtReal, branch, branchLog, { enclosingRealPath })) {
		refuse(`worktree ${wtReal} lacks T3 lifecycle proof for branch ${branch}`);
	}

	const nestedCheck = inspectNestedWorktrees(wtReal, here, { defaultBranchCache });
	if (!nestedCheck.ok) refuse(nestedCheck.reason);

	// Re-verify HEAD, branch, nested children, and index flags right before deletion; remove nested children in postorder.
	if (git(wtReal, "symbolic-ref", "HEAD").trim() !== ref) refuse("worktree branch changed during cleanup");
	if (git(wtReal, "rev-parse", "HEAD").trim() !== head) refuse("worktree HEAD moved during cleanup");

	try {
		if (nestedCheck.nested.length > 0) removeNestedWorktrees(nestedCheck.nested);
		const liveDefBranch = resolveDefaultBranch(mainReal);
		if (!liveDefBranch || liveDefBranch !== defBranch || branch === liveDefBranch) {
			throw new Error("default branch changed or could not be re-verified");
		}
		assertNoNestedGitDirs(wtReal);
		if (git(wtReal, "symbolic-ref", "HEAD").trim() !== ref) throw new Error("worktree branch changed during cleanup");
		if (git(wtReal, "rev-parse", "HEAD").trim() !== head) throw new Error("worktree HEAD moved during cleanup");
		const branchLogFile = join(commonDir, "logs", ref);
		const branchLogBuf = readReflogBuffer(branchLogFile);
		const finalBranchLog = reflogEntries(branchLogFile);
		const finalHeadLog = reflogEntries(git(wtReal, "rev-parse", "--path-format=absolute", "--git-path", "logs/HEAD").trim());
		if (!branchNeverMoved(finalBranchLog, head) || !headNeverMoved(finalHeadLog, (oid) => oid === head)) {
			throw new Error("worktree reflogs changed during cleanup");
		}
		const liveEnclosing = findEnclosingT3Worktree(wtReal);
		if (!hasT3Lifecycle(mainReal, wtReal, branch, finalBranchLog, { enclosingRealPath: liveEnclosing })) {
			throw new Error("worktree T3 lifecycle proof no longer holds");
		}
		if (suppressedIndexEntries(wtReal).length > 0) throw new Error("worktree has index flags suppressing change detection");
		git(mainReal, "-c", "status.showUntrackedFiles=normal", "worktree", "remove", wtReal);
		const postRemoveDef = resolveDefaultBranch(mainReal);
		if (!postRemoveDef || postRemoveDef !== defBranch || branch === postRemoveDef) {
			throw new Error("default branch changed or could not be re-verified before ref deletion");
		}
		if (!git(mainReal, "worktree", "list", "--porcelain").split("\n").includes(`branch ${ref}`)) {
			if (!reflogBuffersEqual(readReflogBuffer(branchLogFile), branchLogBuf)) {
				throw new Error("branch reflog changed before ref deletion");
			}
			git(mainReal, "update-ref", "--no-deref", "-d", ref, head);
		}
	} catch (error) {
		refuse(String(error.stderr || error.message).trim().split("\n")[0]);
	}
	process.stdout.write(`CLEANED worktree ${wtReal} (branch ${branch}, nested ${nestedCheck.nested.length})\n`);
}

function main() {
	const [command, ...rest] = process.argv.slice(2);
	if (command === "snapshot" && rest.length === 1) process.stdout.write(`${JSON.stringify(snapshot(rest[0]), null, "\t")}\n`);
	else if (command === "check" && rest.length === 3) check(...rest);
	else if (command === "cleanup" && rest.length === 3) cleanup(...rest);
	else {
		process.stderr.write("usage: tree-unchanged.mjs snapshot <worktree> | check <worktree> <sha> <before.json> | cleanup <worktree> <sha> <before.json>\n");
		process.exit(2);
	}
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
