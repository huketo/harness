#!/usr/bin/env node
// sweep-landed — delete the local branches and worktrees of work that already landed on the default branch.
// A branch has landed when its tip is a commit of the default branch, or a commit of a PR/MR that GitHub or GitLab
// reports as merged into the default branch (which covers squash merges and reviewer branches cut from a PR/MR's commits).
// What is kept, whatever else holds:
//   the default branch, the main worktree, the worktree this command runs in, a locked worktree, a worktree with
//   modified, untracked, or index-suppressed (`assume-unchanged`/`skip-worktree`) files, a detached worktree,
//   a worktree whose directory is missing, a worktree containing any nested repository or any nested linked worktree
//   that lacks clean T3 lifecycle/reflog proof, and a worktree whose branch has not moved since it was created on a
//   landed commit, because that is how a task that just started looks. That last one is kept for a day only: after
//   24 hours in which neither its branch reflog nor its worktree HEAD reflog recorded activity, it is how a reviewer
//   that only read looks once it is done, and it goes. The same 24-hour rule also covers a T3-owned worktree whose
//   reflogs prove it never moved from creation (even when cut from an intermediate commit before a rebase or squash
//   merge). Without complete reflog proof and (for unlanded or nested worktrees) T3 lifecycle proof tied to the exact
//   worktree and branch, the worktree is kept.
//   Ignored files that are not git repositories do not keep a worktree, as with `git worktree remove`.
// Usage: sweep-landed.mjs [--apply]
// Without --apply it prints what it would delete and deletes nothing. It never touches a remote.
// It exits 1 when a deletion it attempted failed.
import { execFileSync } from "node:child_process";
import { lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { repoKey } from "../../../plugin/hooks/merge-guard.mjs";

const IDLE_SECONDS = 24 * 60 * 60;
const GIT_SAFE_ENV = { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_OPTIONAL_LOCKS: "0" };
const OID_RE = /^[0-9a-f]{40,64}$/;
const T3_WORKTREE_DIR_RE = /^([0-9a-f]{8})-[0-9a-f]{16}$/;

function escapeRegExp(text) {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function safeGitRaw(dir, argv) {
	return execFileSync("git", ["-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null", "-C", dir, ...argv], {
		encoding: "utf8",
		env: GIT_SAFE_ENV,
		stdio: ["ignore", "pipe", "pipe"],
		maxBuffer: 64 * 1024 * 1024,
	});
}

function safeGit(dir, argv) {
	return safeGitRaw(dir, argv).trim();
}

/**
 * The lines of a reflog file, oldest first, as `{ from, to, time, message }`. It reads the file because `git reflog`
 * shows only the commit an entry moved to, and the commit it moved from can be the last trace of unlanded work.
 * It throws when the file is missing or a line does not parse.
 */
export function reflogEntries(file) {
	return readFileSync(file, "utf8")
		.split("\n")
		.filter(Boolean)
		.map((line) => {
			const match = /^([0-9a-f]{40,64}) ([0-9a-f]{40,64}) .*> (\d+) [+-]\d{4}(?:\t(.*))?$/.exec(line);
			if (!match) throw new Error(`unparseable reflog line in ${file}`);
			return { from: match[1], to: match[2], time: Number(match[3]), message: match[4] ?? "" };
		});
}

/**
 * Whether a branch reflog affirmatively starts at branch creation from an existing commit (`branch: Created from ...`,
 * rejecting orphan `commit (initial):` entries) and never moved away from `tip`.
 */
export function branchNeverMoved(entries, tip) {
	if (entries.length === 0) return false;
	const first = entries[0];
	if (!/^0+$/.test(first.from) || first.to !== tip) return false;
	if (!first.message.startsWith("branch: Created from ")) return false;
	return entries.slice(1).every((entry) => entry.from === tip && entry.to === tip && entry.message.startsWith("Branch: renamed "));
}

/**
 * Whether a worktree HEAD reflog starts at worktree creation (`0000... -> ...`), records no commits, and never names
 * a non-zero OID outside `allowedOid`.
 */
export function headNeverMoved(entries, allowedOid) {
	if (entries.length === 0) return false;
	if (!/^0+$/.test(entries[0].from)) return false;
	return entries.every(
		(entry) => !/^commit(\b|\s*\()/i.test(entry.message) && [entry.from, entry.to].every((oid) => /^0+$/.test(oid) || allowedOid(oid)),
	);
}

/**
 * Tracked index entries with flags that suppress change detection (`--assume-unchanged` lowercase tags or
 * `--skip-worktree` `S`/`s`, or any non-`H` tag in `git ls-files -v -z`).
 */
export function suppressedIndexEntries(dir) {
	return safeGitRaw(dir, ["ls-files", "-v", "-z"])
		.split("\0")
		.filter(Boolean)
		.filter((line) => !line.startsWith("H "));
}

/**
 * Whether the worktree and branch carry T3 Code lifecycle evidence tied to that exact worktree and branch:
 *   1. The worktree directory (or its enclosing parent T3 worktree for nested children) is named `<8hex>-<16hex>`.
 *   2. The branch is `<8hex>`, `t3/<8hex>`, or its reflog records renaming `(t3/)?<8hex>` to `<branch>`.
 *   3. The repository's local config records `branch.<branch>.t3-merge-base` or `branch.<branch>.t3-merge-base-ref`.
 */
export function hasT3Lifecycle(repoDir, worktreeRealPath, branch, branchLog, { enclosingRealPath = null } = {}) {
	const dirNames = [basename(worktreeRealPath)];
	if (enclosingRealPath) dirNames.push(basename(enclosingRealPath));
	const ids = [...new Set(dirNames.map((name) => T3_WORKTREE_DIR_RE.exec(name)?.[1]).filter(Boolean))];
	if (ids.length === 0) return false;

	const escapedBranch = escapeRegExp(branch);
	const matchedId = ids.some((id8) => {
		if (branch === id8 || branch === `t3/${id8}`) return true;
		const re = new RegExp(`^Branch: renamed refs/heads/(?:t3/)?${id8} to refs/heads/${escapedBranch}$`);
		return branchLog.some((entry) => re.test(entry.message));
	});
	if (!matchedId) return false;

	for (const suffix of ["t3-merge-base", "t3-merge-base-ref"]) {
		try {
			if (safeGit(repoDir, ["config", "--local", "--get", `branch.${branch}.${suffix}`])) return true;
		} catch {
			// continue
		}
	}
	return false;
}

/**
 * Establish a repository's default branch without guessing. Checks `refs/remotes/origin/HEAD` first, then queries
 * `origin` via `git ls-remote --symref origin HEAD`. Returns null when the default branch cannot be established.
 */
export function resolveDefaultBranch(repoDir, cache = null) {
	let cacheKey = null;
	if (cache) {
		try {
			cacheKey = realpathSync(safeGit(repoDir, ["rev-parse", "--path-format=absolute", "--git-common-dir"]));
			if (cache.has(cacheKey)) return cache.get(cacheKey);
		} catch {
			return null;
		}
	}
	const remember = (value) => {
		if (cache && cacheKey) cache.set(cacheKey, value);
		return value;
	};
	try {
		const ref = safeGit(repoDir, ["symbolic-ref", "--quiet", "refs/remotes/origin/HEAD"]);
		if (ref.startsWith("refs/remotes/origin/")) return remember(ref.slice("refs/remotes/origin/".length));
	} catch {
		// Fall through to authoritative remote HEAD query.
	}
	try {
		safeGit(repoDir, ["config", "--local", "--get", "remote.origin.url"]);
		const match = safeGit(repoDir, ["ls-remote", "--symref", "origin", "HEAD"]).match(/^ref: refs\/heads\/(\S+)\tHEAD$/m);
		if (match) return remember(match[1]);
	} catch {
		// Fail closed: caller must refuse deletion when default branch cannot be established.
	}
	return remember(null);
}

/** The entries of `git worktree list --porcelain`; the first one is the main worktree. */
export function parseWorktrees(porcelain) {
	return porcelain
		.split(/\n\n+/)
		.map((block) => block.trim())
		.filter(Boolean)
		.map((block, index) => {
			const entry = { path: null, branch: null, locked: false, prunable: false, main: index === 0 };
			for (const line of block.split("\n")) {
				if (line.startsWith("worktree ")) entry.path = line.slice(9);
				else if (line.startsWith("branch refs/heads/")) entry.branch = line.slice(18);
				else if (line === "locked" || line.startsWith("locked ")) entry.locked = true;
				else if (line === "prunable" || line.startsWith("prunable ")) entry.prunable = true;
			}
			return entry;
		});
}

/**
 * Recursively inspect `parentPath` (without following symlinks) for nested git repositories or linked worktrees.
 * Returns `{ ok: true, reason: null, nested }` in postorder (deepest verified children first) when every nested git
 * directory is a clean, unlocked, non-main, non-current, non-default, T3-owned linked worktree whose branch and HEAD
 * reflogs never moved from creation and has no suppressed index flags; otherwise `{ ok: false, reason, nested: [] }`.
 */
export function inspectNestedWorktrees(parentPath, hereReal, { defaultBranchCache = null, enclosingRealPath = null } = {}) {
	let parentReal;
	try {
		parentReal = realpathSync(parentPath);
	} catch {
		return { ok: false, reason: "its worktree directory could not be resolved", nested: [] };
	}
	const enclosing = enclosingRealPath ?? parentReal;
	const cache = defaultBranchCache ?? new Map();
	const nested = [];

	const fail = (reason) => ({ ok: false, reason, nested: [] });

	function walk(dir, relPrefix) {
		let dirents;
		try {
			dirents = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
		} catch {
			return fail(relPrefix ? `nested directory (${relPrefix}) could not be read` : "its worktree directory could not be read");
		}
		for (const dirent of dirents) {
			if (dirent.name === ".git") continue;
			const childPath = join(dir, dirent.name);
			const rel = relPrefix ? join(relPrefix, dirent.name) : dirent.name;
			const stat = lstatSync(childPath, { throwIfNoEntry: false });
			if (!stat || stat.isSymbolicLink() || !stat.isDirectory()) continue;

			const dotGit = join(childPath, ".git");
			const dotGitStat = lstatSync(dotGit, { throwIfNoEntry: false });
			if (!dotGitStat) {
				const sub = walk(childPath, rel);
				if (!sub.ok) return sub;
				continue;
			}
			if (dotGitStat.isSymbolicLink() || dotGitStat.isDirectory() || !dotGitStat.isFile()) {
				return fail(`contains a nested git repository (${rel})`);
			}

			let gitdirLine;
			try {
				gitdirLine = readFileSync(dotGit, "utf8").trim();
			} catch {
				return fail(`contains an unreadable nested .git file (${rel})`);
			}
			if (!gitdirLine.startsWith("gitdir:")) {
				return fail(`contains an unrecognized nested .git file (${rel})`);
			}
			const resolvedGitDir = resolve(childPath, gitdirLine.slice(7).trim());
			let childReal, childGitDir, childCommonDir, childWorktrees, mainReal;
			try {
				childReal = realpathSync(childPath);
				childGitDir = realpathSync(safeGit(childReal, ["rev-parse", "--path-format=absolute", "--git-dir"]));
				childCommonDir = realpathSync(safeGit(childReal, ["rev-parse", "--path-format=absolute", "--git-common-dir"]));
				childWorktrees = parseWorktrees(safeGit(childReal, ["worktree", "list", "--porcelain"]));
			} catch {
				return fail(`contains a broken nested git worktree (${rel})`);
			}
			// Must be a linked worktree (its gitdir is under <commonDir>/worktrees/), not a submodule.
			if (childGitDir === childCommonDir || dirname(childGitDir) !== join(childCommonDir, "worktrees")) {
				return fail(`contains a nested submodule or non-worktree gitdir (${rel})`);
			}
			try {
				if (realpathSync(resolvedGitDir) !== childGitDir) {
					return fail(`contains a redirected nested worktree (${rel})`);
				}
			} catch {
				return fail(`contains a broken nested gitdir (${rel})`);
			}

			const mainEntry = childWorktrees.find((e) => e.main);
			const entry = childWorktrees.find((e) => {
				try {
					return e.path && realpathSync(e.path) === childReal;
				} catch {
					return false;
				}
			});
			if (!mainEntry?.path || !entry || entry.main) {
				return fail(`contains a main or unregistered nested worktree (${rel})`);
			}
			try {
				mainReal = realpathSync(mainEntry.path);
			} catch {
				return fail(`nested worktree (${rel}) main repository could not be resolved`);
			}
			if (entry.locked) return fail(`nested worktree (${rel}) is locked`);
			if (entry.prunable) return fail(`nested worktree (${rel}) is prunable`);
			if (hereReal === childReal || hereReal.startsWith(childReal + sep)) {
				return fail(`this command runs inside nested worktree (${rel})`);
			}
			if (safeGit(childReal, ["status", "--porcelain", "--untracked-files=normal"]) !== "") {
				return fail(`nested worktree (${rel}) has modified or untracked files`);
			}
			if (suppressedIndexEntries(childReal).length > 0) {
				return fail(`nested worktree (${rel}) has index flags suppressing change detection`);
			}
			if (!entry.branch) {
				return fail(`nested worktree (${rel}) is detached`);
			}
			const childDefault = resolveDefaultBranch(mainReal, cache);
			if (!childDefault) {
				return fail(`nested worktree (${rel}) default branch cannot be established`);
			}
			if (entry.branch === childDefault) {
				return fail(`nested worktree (${rel}) is on its default branch`);
			}
			const ref = `refs/heads/${entry.branch}`;
			const tip = safeGit(childReal, ["rev-parse", "HEAD"]);
			let branchLog;
			try {
				branchLog = reflogEntries(join(childCommonDir, "logs", ref));
				const headLog = reflogEntries(safeGit(childReal, ["rev-parse", "--path-format=absolute", "--git-path", "logs/HEAD"]));
				if (!branchNeverMoved(branchLog, tip) || !headNeverMoved(headLog, (oid) => oid === tip)) {
					return fail(`nested worktree (${rel}) has commits or reflog history of its own`);
				}
			} catch {
				return fail(`nested worktree (${rel}) lacks clean reflog proof`);
			}
			if (!hasT3Lifecycle(mainReal, childReal, entry.branch, branchLog, { enclosingRealPath: enclosing })) {
				return fail(`nested worktree (${rel}) lacks T3 lifecycle proof`);
			}

			// Recurse into this verified child worktree first so grandchildren are removed before their parent (postorder).
			const sub = walk(childReal, rel);
			if (!sub.ok) return sub;
			nested.push({ name: rel, path: childReal, mainPath: mainReal, branch: entry.branch, ref, tip });
		}
		return { ok: true, reason: null, nested };
	}

	return walk(parentReal, "");
}

/** Remove validated nested child worktrees and their unmoved branches in postorder before removing their parent. */
export function removeNestedWorktrees(nested) {
	for (const child of nested) {
		if (safeGit(child.path, ["symbolic-ref", "HEAD"]) !== child.ref || safeGit(child.path, ["rev-parse", "HEAD"]) !== child.tip) {
			throw new Error(`nested worktree ${child.name} moved since it was checked`);
		}
		if (suppressedIndexEntries(child.path).length > 0) {
			throw new Error(`nested worktree ${child.name} has suppressed index flags`);
		}
		safeGit(child.mainPath, ["-c", "status.showUntrackedFiles=normal", "worktree", "remove", child.path]);
		if (!safeGit(child.mainPath, ["worktree", "list", "--porcelain"]).split("\n").includes(`branch ${child.ref}`)) {
			safeGit(child.mainPath, ["update-ref", "--no-deref", "-d", child.ref, child.tip]);
		}
	}
}

/**
 * What to do with one local branch: `{ remove, reason }`.
 * `landed` is whether the tip is a commit of the default branch or of a merged PR/MR; `unmoved` is whether the
 * branch still sits where it was created on a landed commit; `idle` is a function, called only when every other rule
 * would delete, that says whether the reflogs prove a day of nothing (see `main`); `unmovedT3Idle` proves a T3-owned
 * worktree never moved from creation and has been idle for a day even if cut from an intermediate commit before
 * rebase/squash; `nestedUnsafe` names a nested worktree blocker if any; `worktree` is the branch's worktree entry
 * with `current` and `dirty` added, or null.
 */
export function decide({ branch, defaultBranch, landed, unmoved, idle, unmovedT3Idle = () => false, nestedUnsafe = null, worktree }) {
	const keep = (reason) => ({ remove: false, reason });
	if (branch === defaultBranch) return keep("the default branch");
	if (worktree) {
		if (worktree.prunable) return keep("its worktree directory is missing (git worktree prune or repair)");
		if (worktree.main) return keep("checked out in the main worktree");
		if (worktree.current) return keep("this command runs in its worktree");
		if (worktree.locked) return keep("its worktree is locked");
		if (worktree.dirty) return keep("its worktree has modified or untracked files");
		if (nestedUnsafe) return keep(nestedUnsafe);
	}
	if (!landed) {
		if (unmovedT3Idle()) return { remove: true, reason: "T3 reviewer/temp branch with no commit of its own, idle for 24 hours" };
		return keep("has commits that are not on the default branch or in a merged PR/MR");
	}
	if (!worktree) return { remove: true, reason: "landed, no worktree" };
	if (unmoved && !idle()) return keep("its worktree has no commit of its own yet, and 24 idle hours could not be confirmed");
	if (unmoved) return { remove: true, reason: "no commit of its own, idle for 24 hours" };
	return { remove: true, reason: "landed, worktree clean" };
}

function run(file, argv, cwd) {
	return execFileSync(file, argv, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
}

function collectMergedCommits(items, refPrefix, upstream, git) {
	const has = (oid) => {
		try {
			git(["cat-file", "-e", `${oid}^{commit}`]);
			return true;
		} catch {
			return false;
		}
	};
	const missing = items.filter((item) => !has(item.headOid));
	if (missing.length > 0) {
		try {
			git(["fetch", "--quiet", "--no-tags", "--no-write-fetch-head", "origin", ...missing.map((item) => `${refPrefix}/${item.number}/head`)]);
		} catch {
			// A head that cannot be fetched is left out below; its branches are then kept.
		}
	}
	const heads = items.map((item) => item.headOid).filter((oid) => OID_RE.test(oid) && has(oid));
	if (heads.length === 0) return new Set();
	return new Set(git(["rev-list", ...heads, "--not", upstream]).split("\n").filter(Boolean));
}

/** Commits of GitHub PRs or GitLab MRs merged into the default branch that are not on it, or null on query failure. */
function mergedPrCommits(key, defaultBranch, upstream, git, cwd) {
	if (!key) return { commits: null, hostLabel: "remote host" };
	const parts = key.split("/");
	const host = parts[0];
	if (host === "github.com") {
		if (parts.length !== 3) return { commits: null, hostLabel: "GitHub" };
		let prs;
		try {
			const raw = JSON.parse(run("gh", ["pr", "list", "-R", key, "--state", "merged", "--base", defaultBranch, "--limit", "1000", "--json", "number,headRefOid,baseRefName"], cwd));
			if (!Array.isArray(raw)) return { commits: null, hostLabel: "GitHub" };
			prs = [];
			for (const pr of raw) {
				if (!pr || typeof pr !== "object") return { commits: null, hostLabel: "GitHub" };
				if (pr.baseRefName !== defaultBranch) continue;
				if (!Number.isInteger(pr.number) || pr.number <= 0 || typeof pr.headRefOid !== "string" || !OID_RE.test(pr.headRefOid)) continue;
				prs.push({ number: pr.number, headOid: pr.headRefOid });
			}
		} catch {
			return { commits: null, hostLabel: "GitHub" };
		}
		return { commits: collectMergedCommits(prs, "refs/pull", upstream, git), hostLabel: "GitHub" };
	}
	if (parts.length < 3) return { commits: null, hostLabel: "GitLab" };
	const projectPath = encodeURIComponent(parts.slice(1).join("/"));
	const target = encodeURIComponent(defaultBranch);
	const mrs = [];
	try {
		for (let page = 1; page <= 5; page++) {
			const raw = run("glab", ["api", "--hostname", host, `projects/${projectPath}/merge_requests?state=merged&target_branch=${target}&per_page=100&page=${page}`], cwd);
			const batch = JSON.parse(raw);
			if (!Array.isArray(batch)) return { commits: null, hostLabel: "GitLab" };
			for (const mr of batch) {
				if (!mr || typeof mr !== "object") return { commits: null, hostLabel: "GitLab" };
				if (mr.state !== "merged" || mr.target_branch !== defaultBranch) continue;
				if (!Number.isInteger(mr.iid) || mr.iid <= 0) continue;
				const headOid =
					typeof mr.sha === "string" && OID_RE.test(mr.sha)
						? mr.sha
						: typeof mr.diff_refs?.head_sha === "string" && OID_RE.test(mr.diff_refs.head_sha)
							? mr.diff_refs.head_sha
							: null;
				if (!headOid) continue;
				mrs.push({ number: mr.iid, headOid });
			}
			if (batch.length < 100) break;
		}
	} catch {
		return { commits: null, hostLabel: "GitLab" };
	}
	return { commits: collectMergedCommits(mrs, "refs/merge-requests", upstream, git), hostLabel: "GitLab" };
}

function main() {
	const argv = process.argv.slice(2);
	if (argv.some((arg) => arg !== "--apply") || argv.length > 1) {
		process.stderr.write("usage: sweep-landed.mjs [--apply]\n");
		process.exit(2);
	}
	const apply = argv.length === 1;
	const cwd = process.cwd();
	const git = (args, dir = cwd) => run("git", ["-c", "core.fsmonitor=false", ...args], dir).trim();
	let origin, defaultBranch, upstream;
	try {
		origin = git(["config", "--get", "remote.origin.url"]);
	} catch {
		process.stderr.write("sweep-landed: needs a git worktree with an origin remote\n");
		process.exit(2);
	}
	try {
		defaultBranch = git(["ls-remote", "--symref", "origin", "HEAD"]).match(/^ref: refs\/heads\/(\S+)\tHEAD$/m)[1];
		git(["fetch", "--quiet", "--no-tags", "origin", `refs/heads/${defaultBranch}`]);
		upstream = git(["rev-parse", "--verify", "FETCH_HEAD^{commit}"]);
	} catch {
		process.stderr.write("sweep-landed: could not read and fetch origin's default branch; nothing deleted\n");
		process.exit(1);
	}
	const here = realpathSync(cwd);
	const initialWorktrees = new Map();
	for (const entry of parseWorktrees(git(["worktree", "list", "--porcelain"]))) {
		if (!entry.branch) continue;
		if (!entry.prunable && !entry.locked) {
			try {
				entry.realPath = realpathSync(entry.path);
				entry.current = here === entry.realPath || here.startsWith(entry.realPath + sep);
				entry.dirty = git(["status", "--porcelain", "--untracked-files=normal"], entry.realPath) !== "" || suppressedIndexEntries(entry.realPath).length > 0;
			} catch {
				entry.prunable = true;
			}
		}
		initialWorktrees.set(entry.branch, entry);
	}
	const onDefault = new Set(git(["rev-list", upstream]).split("\n"));
	const commonDir = git(["rev-parse", "--path-format=absolute", "--git-common-dir"]);
	const { commits: merged, hostLabel } = mergedPrCommits(repoKey(origin), defaultBranch, upstream, git, cwd);
	if (merged === null) process.stdout.write(`sweep-landed: merged PRs could not be read from ${hostLabel}, so only branches whose tip is on the default branch count as landed\n`);

	// Rebuild worktree registration and inspect nested repositories AFTER remote I/O so newly created worktrees or
	// nested repos during `gh`/`glab` cannot be omitted from the plan. Preserve the pre-remote `dirty` flag for
	// already-known worktrees so late regular files still surface as a removal failure during `--apply`.
	const defaultBranchCache = new Map();
	const worktrees = new Map();
	for (const entry of parseWorktrees(git(["worktree", "list", "--porcelain"]))) {
		if (!entry.branch) continue;
		const prev = initialWorktrees.get(entry.branch);
		if (!entry.prunable && !entry.locked) {
			try {
				entry.realPath = realpathSync(entry.path);
				entry.current = here === entry.realPath || here.startsWith(entry.realPath + sep);
				entry.dirty =
					prev && prev.realPath === entry.realPath
						? prev.dirty || suppressedIndexEntries(entry.realPath).length > 0
						: git(["status", "--porcelain", "--untracked-files=normal"], entry.realPath) !== "" || suppressedIndexEntries(entry.realPath).length > 0;
				if (!entry.main && !entry.current && !entry.dirty) {
					entry.nestedCheck = inspectNestedWorktrees(entry.realPath, here, { defaultBranchCache });
				}
			} catch {
				entry.prunable = true;
			}
		}
		worktrees.set(entry.branch, entry);
	}

	const branches = git(["for-each-ref", "--format=%(refname) %(objectname)", "refs/heads"]).split("\n").filter(Boolean);
	let removed = 0;
	let failed = 0;
	const kept = new Map();
	for (const line of branches) {
		const [ref, tip] = line.split(" ");
		const branch = ref.slice("refs/heads/".length);
		const worktree = worktrees.get(branch) ?? null;
		const moves = worktree ? new Set(git(["reflog", "show", "--format=%H", ref]).split("\n").filter(Boolean)).size : 0;
		const landed = onDefault.has(tip) || (merged?.has(tip) ?? false);
		const idle = () => {
			if (!worktree?.realPath) return false;
			try {
				const cutoff = Date.now() / 1000 - IDLE_SECONDS;
				const branchLog = reflogEntries(join(commonDir, "logs", ref));
				const headLog = reflogEntries(git(["rev-parse", "--path-format=absolute", "--git-path", "logs/HEAD"], worktree.realPath));
				const created = branchNeverMoved(branchLog, tip);
				const stayed = headNeverMoved(headLog, (oid) => (onDefault.has(tip) ? onDefault.has(oid) : oid === tip));
				return created && stayed && branchLog.every((entry) => entry.time <= cutoff) && headLog.every((entry) => entry.time <= cutoff);
			} catch {
				return false;
			}
		};
		const unmovedT3Idle = () => {
			if (!worktree?.realPath) return false;
			try {
				const cutoff = Date.now() / 1000 - IDLE_SECONDS;
				const branchLog = reflogEntries(join(commonDir, "logs", ref));
				if (!branchNeverMoved(branchLog, tip)) return false;
				if (!hasT3Lifecycle(cwd, worktree.realPath, branch, branchLog)) return false;
				const headLog = reflogEntries(git(["rev-parse", "--path-format=absolute", "--git-path", "logs/HEAD"], worktree.realPath));
				if (!headNeverMoved(headLog, (oid) => oid === tip)) return false;
				return branchLog.every((entry) => entry.time <= cutoff) && headLog.every((entry) => entry.time <= cutoff);
			} catch {
				return false;
			}
		};
		const nestedUnsafe = worktree?.nestedCheck && !worktree.nestedCheck.ok ? worktree.nestedCheck.reason : null;
		const verdict = decide({
			branch,
			defaultBranch,
			landed,
			unmoved: landed && moves <= 1,
			idle,
			unmovedT3Idle,
			nestedUnsafe,
			worktree,
		});
		if (!verdict.remove) {
			kept.set(verdict.reason, [...(kept.get(verdict.reason) ?? []), branch]);
			continue;
		}
		const plannedNested = worktree?.nestedCheck?.nested ?? [];
		const nestedNote = plannedNested.length > 0 ? ` (+${plannedNested.length} nested)` : "";
		const where = worktree ? ` and worktree ${worktree.realPath ?? worktree.path}${nestedNote}` : "";
		if (apply) {
			try {
				if (worktree) {
					const wtPath = worktree.realPath ?? realpathSync(worktree.path);
					if (git(["symbolic-ref", "HEAD"], wtPath) !== ref || git(["rev-parse", "HEAD"], wtPath) !== tip) throw new Error("its worktree moved since the sweep read it");
					if (suppressedIndexEntries(wtPath).length > 0) throw new Error("its worktree has index flags suppressing change detection");
					const freshNested = inspectNestedWorktrees(wtPath, here, { defaultBranchCache });
					if (!freshNested.ok) throw new Error(freshNested.reason);
					if (freshNested.nested.length > 0) removeNestedWorktrees(freshNested.nested);
					const remainingNested = inspectNestedWorktrees(wtPath, here, { defaultBranchCache });
					if (!remainingNested.ok || remainingNested.nested.length > 0) {
						throw new Error(remainingNested.reason ?? "a nested worktree appeared during removal");
					}
					git(["-c", "status.showUntrackedFiles=normal", "worktree", "remove", wtPath]);
				}
				if (git(["worktree", "list", "--porcelain"]).split("\n").includes(`branch ${ref}`)) throw new Error("checked out in a worktree");
				git(["update-ref", "--no-deref", "-d", ref, tip]);
			} catch (error) {
				process.stdout.write(`failed  ${branch}${where}: ${String(error.stderr || error.message).trim().split("\n")[0]}\n`);
				failed++;
				continue;
			}
		}
		removed++;
		process.stdout.write(`${apply ? "deleted" : "would delete"}  ${branch}${where}\n`);
	}
	for (const [reason, names] of kept) process.stdout.write(`kept (${reason}): ${names.join(", ")}\n`);
	process.stdout.write(`sweep-landed: ${apply ? "deleted" : "would delete"} ${removed} of ${branches.length} local branches${apply ? "" : "; run with --apply to delete them"}\n`);
	if (failed > 0) process.exit(1);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main();
