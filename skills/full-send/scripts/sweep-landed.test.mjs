// Contract tests for skills/full-send/scripts/sweep-landed.mjs. The origin, the clone, HOME, and the gh
// executable are temporary stand-ins; nothing contacts a remote.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { decide, parseWorktrees } from "./sweep-landed.mjs";

const SCRIPT = join(import.meta.dirname, "sweep-landed.mjs");

test("worktree entries carry the branch, the lock, and which one is the main worktree", () => {
	const list = parseWorktrees(
		"worktree /r\nHEAD aaa\nbranch refs/heads/main\n\nworktree /w/one\nHEAD bbb\nbranch refs/heads/feat/one\nlocked by hand\n\nworktree /w/two\nHEAD ccc\ndetached\n\nworktree /w/gone\nHEAD ddd\nbranch refs/heads/gone\nprunable gitdir file points to non-existent location\n",
	);
	assert.deepEqual(
		list.map((entry) => [entry.path, entry.branch, entry.locked, entry.prunable, entry.main]),
		[
			["/r", "main", false, false, true],
			["/w/one", "feat/one", true, false, false],
			["/w/two", null, false, false, false],
			["/w/gone", "gone", false, true, false],
		],
	);
});

test("a branch is removed only when it landed and nothing may still be using its worktree", () => {
	const clean = { main: false, current: false, locked: false, dirty: false, prunable: false };
	const d = (over = {}) => decide({ branch: "task", defaultBranch: "main", landed: true, unmoved: false, idle: () => false, worktree: null, ...over });
	assert.equal(d().remove, true);
	assert.equal(d({ worktree: clean }).remove, true);
	assert.match(d({ worktree: { ...clean, prunable: true } }).reason, /missing/);
	assert.equal(d({ unmoved: true }).remove, true);
	assert.match(d({ branch: "main" }).reason, /default branch/);
	assert.match(d({ landed: false }).reason, /not on the default branch/);
	assert.match(d({ landed: false, worktree: clean }).reason, /not on the default branch/);
	assert.match(d({ worktree: { ...clean, main: true } }).reason, /main worktree/);
	assert.match(d({ worktree: { ...clean, current: true } }).reason, /runs in/);
	assert.match(d({ worktree: { ...clean, locked: true } }).reason, /locked/);
	assert.match(d({ worktree: { ...clean, dirty: true } }).reason, /modified or untracked/);
	assert.match(d({ worktree: clean, unmoved: true }).reason, /no commit of its own/);
	assert.equal(d({ worktree: clean, unmoved: true, idle: () => true }).remove, true);
	assert.match(d({ worktree: { ...clean, dirty: true }, unmoved: true, idle: () => assert.fail("asked before the keep rules") }).reason, /modified or untracked/);
	for (const verdict of [d({ branch: "main" }), d({ landed: false }), d({ worktree: { ...clean, dirty: true } })]) assert.equal(verdict.remove, false);
});

let root, clone, env;
const URL = "https://github.com/example-owner/sweep";
const git = (cwd, ...argv) => execFileSync("git", argv, { cwd, encoding: "utf8", env }).trim();
const commit = (cwd, file) => {
	writeFileSync(join(cwd, file), file);
	git(cwd, "add", "-A");
	git(cwd, "commit", "-q", "-m", file);
	return git(cwd, "rev-parse", "HEAD");
};
const sweep = (cwd, ...argv) => spawnSync(process.execPath, [SCRIPT, ...argv], { cwd, encoding: "utf8", env });
const branches = () => git(clone, "for-each-ref", "--format=%(refname:short)", "refs/heads").split("\n").sort();

before(() => {
	root = mkdtempSync(join(tmpdir(), "sweep-landed-"));
	const home = join(root, "home");
	const bin = join(root, "bin");
	mkdirSync(home);
	mkdirSync(bin);
	env = { ...process.env, HOME: home, XDG_CONFIG_HOME: join(home, ".config"), GIT_CONFIG_NOSYSTEM: "1", PATH: `${bin}:${process.env.PATH}`, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.invalid", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.invalid" };
	writeFileSync(join(bin, "gh"), `#!/bin/sh\ncat "${join(root, "merged.json")}"\n`);
	chmodSync(join(bin, "gh"), 0o755);
	const bare = join(root, "origin.git");
	git(root, "init", "-q", "--bare", "-b", "main", bare);
	git(root, "config", "--global", `url.${bare}.insteadOf`, URL);
	git(root, "config", "--global", "init.defaultBranch", "main");
	clone = join(root, "clone");
	git(root, "init", "-q", clone);
	git(clone, "remote", "add", "origin", URL);
	commit(clone, "base");
	git(clone, "push", "-q", "-u", "origin", "main");

	// merged-commit: landed through a merge commit, clean worktree.
	const wt = (name, start = "main") => {
		git(clone, "worktree", "add", "-q", "-b", name, join(root, "wt", name), start);
		return join(root, "wt", name);
	};
	// fast-forwarded: landed without a merge commit, so its tip is a commit the default branch pointed at.
	git(clone, "merge", "-q", "--ff-only", commit(wt("fast-forwarded"), "ff"));
	const mergedCommit = commit(wt("merged-commit"), "a");
	// reviewer: cut from the first commit of the squashed PR, no worktree.
	const squashedDir = wt("squashed");
	const first = commit(squashedDir, "b1");
	git(clone, "branch", "reviewer", first);
	const squashedHead = commit(squashedDir, "b2");
	// dirty: landed, but its worktree holds an untracked file.
	const dirtyDir = wt("dirty");
	const dirtyHead = commit(dirtyDir, "c");
	writeFileSync(join(dirtyDir, "note"), "unsaved");
	// unfinished: commits nobody merged.
	commit(wt("unfinished"), "d");
	// here: landed, and the sweep runs inside its worktree.
	const hereHead = commit(wt("here"), "e");

	git(clone, "merge", "-q", "--no-ff", "-m", "merge merged-commit", mergedCommit);
	git(clone, "merge", "-q", "--squash", squashedHead);
	git(clone, "commit", "-q", "-m", "squashed");
	git(clone, "merge", "-q", "--no-ff", "-m", "merge dirty", dirtyHead);
	git(clone, "merge", "-q", "--no-ff", "-m", "merge here", hereHead);
	git(clone, "push", "-q", "origin", "main");
	// on-release: a commit that sits under a PR merged into another branch, and never reached the default branch.
	git(clone, "branch", "on-release", "unfinished");
	git(clone, "branch", "release-pr", "unfinished");
	// On origin, a tag named like the default branch, on unmerged work; locally, a tag named like a landed branch.
	git(clone, "push", "-q", "origin", "unfinished:refs/tags/main");
	git(clone, "tag", "merged-commit", "main");
	// fresh: a task that just started from the default branch and has no commit yet.
	wt("fresh-old");
	git(clone, "branch", "-m", "fresh-old", "fresh");
	git(clone, "worktree", "move", join(root, "wt", "fresh-old"), join(root, "wt", "fresh"));
	// idle: like fresh, but nothing has happened to its branch for two days, as with a reviewer that only read.
	const twoDaysAgo = `@${Math.floor(Date.now() / 1000) - 2 * 86400} +0000`;
	execFileSync("git", ["worktree", "add", "-q", "-b", "idle", join(root, "wt", "idle"), "main"], { cwd: clone, env: { ...env, GIT_COMMITTER_DATE: twoDaysAgo } });
	// reset-long-ago: idle too, but the only reflog entry left is a reset, so an earlier tip may live only in that reflog.
	const old = { cwd: clone, env: { ...env, GIT_COMMITTER_DATE: twoDaysAgo } };
	execFileSync("git", ["worktree", "add", "-q", "-b", "reset-long-ago", join(root, "wt", "reset-long-ago"), "main"], old);
	const tip = git(clone, "rev-parse", "main");
	writeFileSync(join(git(clone, "rev-parse", "--path-format=absolute", "--git-common-dir"), "logs/refs/heads/reset-long-ago"), `${"1".repeat(40)} ${tip} t <t@example.invalid> ${twoDaysAgo.slice(1)}\treset: moving to main\n`);
	// wandered: idle too, but a commit was made in it while detached, and only its HEAD reflog remembers that commit.
	const wandered = join(root, "wt", "wandered");
	execFileSync("git", ["worktree", "add", "-q", "-b", "wandered", wandered, "main"], old);
	execFileSync("git", ["checkout", "-q", "--detach"], { ...old, cwd: wandered });
	writeFileSync(join(wandered, "side"), "side");
	execFileSync("git", ["add", "-A"], { ...old, cwd: wandered });
	execFileSync("git", ["commit", "-q", "-m", "side"], { ...old, cwd: wandered });
	execFileSync("git", ["checkout", "-q", "wandered"], { ...old, cwd: wandered });
	// reset-expired: its reflog kept the creation and a reset back to main, whose old side is an unlanded commit.
	const logs = join(git(clone, "rev-parse", "--path-format=absolute", "--git-common-dir"), "logs");
	const stamp = `t <t@example.invalid> ${twoDaysAgo.slice(1)}`;
	const unlanded = git(clone, "rev-parse", "unfinished");
	execFileSync("git", ["worktree", "add", "-q", "-b", "reset-expired", join(root, "wt", "reset-expired"), "main"], old);
	writeFileSync(join(logs, "refs/heads/reset-expired"), `${"0".repeat(40)} ${tip} ${stamp}\tbranch: Created from main\n${unlanded} ${tip} ${stamp}\treset: moving to main\n`);
	// wandered-expired: its HEAD log kept only the checkout back from a detached commit, which is that entry's old side.
	const expired = join(root, "wt", "wandered-expired");
	execFileSync("git", ["worktree", "add", "-q", "-b", "wandered-expired", expired, "main"], old);
	writeFileSync(git(expired, "rev-parse", "--path-format=absolute", "--git-path", "logs/HEAD"), `${unlanded} ${tip} ${stamp}\tcheckout: moving from ${unlanded} to wandered-expired\n`);
	// hidden-note: idle too, with an untracked file that this repository's status setting hides.
	execFileSync("git", ["worktree", "add", "-q", "-b", "hidden-note", join(root, "wt", "hidden-note"), "main"], old);
	writeFileSync(join(root, "wt", "hidden-note", "note"), "unsaved");
	git(clone, "config", "status.showUntrackedFiles", "no");
	writeFileSync(join(root, "merged.json"), JSON.stringify([{ number: 7, headRefOid: squashedHead, baseRefName: "main" }, { number: 8, headRefOid: git(clone, "rev-parse", "release-pr"), baseRefName: "release" }]));
});

after(() => rmSync(root, { recursive: true, force: true }));

test("without --apply the sweep lists the landed branches and deletes nothing", () => {
	const all = branches();
	const result = sweep(join(root, "wt", "here"));
	assert.equal(result.status, 0, result.stderr);
	for (const name of ["merged-commit", "squashed", "reviewer", "fast-forwarded", "idle"]) assert.match(result.stdout, new RegExp(`would delete {2}${name}\\b`));
	for (const name of ["dirty", "unfinished", "here", "fresh", "main", "on-release", "release-pr", "reset-long-ago", "reset-expired", "wandered", "wandered-expired", "hidden-note"]) assert.doesNotMatch(result.stdout, new RegExp(`would delete {2}${name}\\b`));
	assert.deepEqual(branches(), all);
	assert.equal(existsSync(join(root, "wt", "merged-commit")), true);
});

test("with --apply it deletes landed branches and their clean worktrees, and keeps everything that may be in use", () => {
	const result = sweep(join(root, "wt", "here"), "--apply");
	assert.equal(result.status, 0, result.stderr);
	assert.deepEqual(branches(), ["dirty", "fresh", "here", "hidden-note", "main", "on-release", "release-pr", "reset-expired", "reset-long-ago", "unfinished", "wandered", "wandered-expired"]);
	for (const name of ["merged-commit", "squashed", "fast-forwarded", "idle"]) assert.equal(existsSync(join(root, "wt", name)), false, name);
	for (const name of ["dirty", "unfinished", "here", "fresh", "reset-long-ago", "reset-expired", "wandered", "wandered-expired", "hidden-note"]) assert.equal(existsSync(join(root, "wt", name)), true, name);
	assert.match(result.stdout, /deleted 5 of 17 local branches/);
});

test("when GitHub cannot be asked, a squashed branch is kept", () => {
	const dir = join(root, "wt", "later");
	git(clone, "worktree", "add", "-q", "-b", "later", dir, "main");
	const head = commit(dir, "f");
	git(clone, "merge", "-q", "--squash", head);
	git(clone, "commit", "-q", "-m", "squashed later");
	git(clone, "push", "-q", "origin", "main");
	writeFileSync(join(root, "bin", "gh"), "#!/bin/sh\nexit 1\n");
	const result = sweep(clone, "--apply");
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, /could not be read from GitHub/);
	assert.equal(branches().includes("later"), true);
	// Run from the main worktree, `here` is no longer the current worktree and its landed branch goes.
	assert.equal(branches().includes("here"), false);
});

test("a deletion that fails is reported and the sweep exits 1", () => {
	const dir = join(root, "wt", "stuck");
	git(clone, "worktree", "add", "-q", "-b", "stuck", dir, "main");
	git(clone, "merge", "-q", "--no-ff", "-m", "merge stuck", commit(dir, "g"));
	git(clone, "push", "-q", "origin", "main");
	// Git refuses to delete this one ref, as it would when the branch moved after the sweep read it.
	mkdirSync(join(root, "hooks"));
	writeFileSync(join(root, "hooks", "reference-transaction"), "#!/bin/sh\n[ \"$1\" = prepared ] && grep -q ' refs/heads/stuck$' && exit 1\nexit 0\n");
	chmodSync(join(root, "hooks", "reference-transaction"), 0o755);
	git(clone, "config", "core.hooksPath", join(root, "hooks"));
	const result = sweep(clone, "--apply");
	git(clone, "config", "--unset", "core.hooksPath");
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.match(result.stdout, /failed {2}stuck/);
	assert.equal(branches().includes("stuck"), true);
});

test("a file that appears after the sweep read the worktree keeps it, even when the repository hides untracked files", () => {
	const dir = join(root, "wt", "racer");
	execFileSync("git", ["worktree", "add", "-q", "-b", "racer", dir, "main"], { cwd: clone, env: { ...env, GIT_COMMITTER_DATE: `@${Math.floor(Date.now() / 1000) - 2 * 86400} +0000` } });
	// The stand-in for GitHub writes the file, which is after the sweep looked at every worktree.
	writeFileSync(join(root, "bin", "gh"), `#!/bin/sh\necho late > "${join(dir, "note")}"\necho '[]'\n`);
	const result = sweep(clone, "--apply");
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.match(result.stdout, /failed {2}racer/);
	assert.equal(existsSync(join(dir, "note")), true);
	assert.equal(branches().includes("racer"), true);
});

test("any argument other than --apply is refused", () => {
	assert.equal(sweep(clone, "--force").status, 2);
	assert.equal(sweep(clone, "--apply", "--apply").status, 2);
});

test("T3-owned unmoved reviewer worktree on an unmerged/pre-squash commit is swept after 24h idle while non-T3, orphan, fresh, and worktree-less branches stay", () => {
	const twoDaysAgo = `@${Math.floor(Date.now() / 1000) - 2 * 86400} +0000`;
	const oldEnv = { ...env, GIT_COMMITTER_DATE: twoDaysAgo };
	const makeT3 = (id8, branch, start, useOldEnv) => {
		const dir = join(root, "wt", `${id8}-0123456789abcdef`);
		const runEnv = useOldEnv ? oldEnv : env;
		execFileSync("git", ["worktree", "add", "-q", "-b", id8, dir, start], { cwd: clone, env: runEnv });
		execFileSync("git", ["branch", "-m", id8, branch], { cwd: clone, env: runEnv });
		execFileSync("git", ["config", "--local", `branch.${branch}.t3-merge-base`, start], { cwd: clone, env: runEnv });
		return dir;
	};
	// Real 24h+ idle T3 worktree cut from unmerged `unfinished` -> swept.
	const t3Dir = makeT3("a1b2c3d4", "review-pre-squash", "unfinished", true);
	// Fresh (<24h) T3 worktree on `unfinished` -> kept.
	makeT3("b2c3d4e5", "review-fresh-t3", "unfinished", false);
	// S5: manual rename from 8-hex `deadbeef` -> `manual-rename` without T3 directory/config -> kept.
	const manualDir = join(root, "wt", "manual-rename");
	execFileSync("git", ["worktree", "add", "-q", "-b", "deadbeef", manualDir, "unfinished"], { cwd: clone, env: oldEnv });
	execFileSync("git", ["branch", "-m", "deadbeef", "manual-rename"], { cwd: clone, env: oldEnv });
	// S8: unlanded T3-renamed branch with NO registered worktree (no HEAD reflog) -> kept.
	execFileSync("git", ["branch", "t3/c3d4e5f6", "unfinished"], { cwd: clone, env: oldEnv });
	execFileSync("git", ["branch", "-m", "t3/c3d4e5f6", "review-no-wt"], { cwd: clone, env: oldEnv });
	execFileSync("git", ["config", "--local", "branch.review-no-wt.t3-merge-base", "unfinished"], { cwd: clone, env: oldEnv });
	// S8: fresh (<24h) T3 reviewer cut from a squash-merged PR head (`landed === true`) -> kept until 24h idle.
	const sqSrc = join(root, "wt", "sq-src");
	git(clone, "worktree", "add", "-q", "-b", "sq-src", sqSrc, "main");
	const sqCommit = commit(sqSrc, "sq-s8");
	git(clone, "merge", "-q", "--squash", sqCommit);
	git(clone, "commit", "-q", "-m", "squash s8");
	git(clone, "push", "-q", "origin", "main");
	const freshSqDir = makeT3("d4e5f601", "review-fresh-squashed", sqCommit, false);
	// S4: orphan branch whose first reflog entry is `commit (initial)` -> kept.
	const orphanDir = join(root, "wt", "e5f60102-0123456789abcdef");
	execFileSync("git", ["worktree", "add", "-q", "--orphan", "-b", "e5f60102", orphanDir], { cwd: clone, env: oldEnv });
	writeFileSync(join(orphanDir, "orphan.txt"), "only-commit");
	execFileSync("git", ["add", "-A"], { cwd: orphanDir, env: oldEnv });
	execFileSync("git", ["commit", "-q", "-m", "orphan initial"], { cwd: orphanDir, env: oldEnv });
	execFileSync("git", ["branch", "-m", "e5f60102", "review-orphan"], { cwd: clone, env: oldEnv });
	execFileSync("git", ["config", "--local", "branch.review-orphan.t3-merge-base", "main"], { cwd: clone, env: oldEnv });

	writeFileSync(join(root, "bin", "gh"), `#!/bin/sh\necho '${JSON.stringify([{ number: 99, headRefOid: sqCommit, baseRefName: "main" }])}'\n`);
	const res = sweep(clone, "--apply");
	assert.equal(res.status, 0, res.stdout + res.stderr);
	assert.equal(branches().includes("review-pre-squash"), false, res.stdout);
	assert.equal(existsSync(t3Dir), false);
	assert.equal(branches().includes("sq-src"), false, "squashed source branch with commits is swept");
	assert.equal(branches().includes("review-fresh-t3"), true, res.stdout);
	assert.equal(branches().includes("manual-rename"), true, "manual rename from 8-hex must stay");
	assert.equal(branches().includes("review-no-wt"), true, "unlanded branch without worktree/HEAD reflog must stay");
	assert.equal(branches().includes("review-fresh-squashed"), true, "fresh T3 reviewer on squash-merged PR head must wait 24h");
	assert.equal(existsSync(freshSqDir), true);
	assert.equal(branches().includes("review-orphan"), true, "orphan branch with initial commit must stay");
	assert.equal(branches().includes("on-release"), true, "non-T3 manual branch must stay");
	assert.equal(branches().includes("unfinished"), true, "real unmerged work must stay");
});

test("nested child worktrees are scanned recursively in postorder, require T3 proof/clean index, and block when dirty or deep repo appears", async () => {
	const childOrigin = join(root, "child-origin.git");
	const childRepo = join(root, "child-repo");
	const grandOrigin = join(root, "grand-origin.git");
	const grandRepo = join(root, "grand-repo");
	for (const [bare, repoDir, file] of [
		[childOrigin, childRepo, "child-base"],
		[grandOrigin, grandRepo, "grand-base"],
	]) {
		git(root, "init", "-q", "--bare", "-b", "main", bare);
		git(root, "init", "-q", repoDir);
		git(repoDir, "remote", "add", "origin", bare);
		commit(repoDir, file);
		git(repoDir, "push", "-q", "-u", "origin", "main");
	}

	const twoDaysAgo = `@${Math.floor(Date.now() / 1000) - 2 * 86400} +0000`;
	const oldEnv = { ...env, GIT_COMMITTER_DATE: twoDaysAgo };
	const id8 = "f1e2d3c4";
	// Parent ignores sub-child/ and deps/ just like a mani workspace ignores child repos and caches.
	writeFileSync(join(clone, ".git/info/exclude"), "sub-child/\ndeps/\n");
	writeFileSync(join(childRepo, ".git/info/exclude"), "grand-child/\n");
	const parentDir = join(root, "wt", `${id8}-fedcba9876543210`);
	execFileSync("git", ["worktree", "add", "-q", "-b", id8, parentDir, "main"], { cwd: clone, env: oldEnv });
	execFileSync("git", ["branch", "-m", id8, "nested-parent"], { cwd: clone, env: oldEnv });
	execFileSync("git", ["config", "--local", "branch.nested-parent.t3-merge-base", "main"], { cwd: clone, env: oldEnv });

	// Nested child and grandchild T3 worktrees.
	const nestedChildDir = join(parentDir, "sub-child");
	execFileSync("git", ["worktree", "add", "-q", "-b", id8, nestedChildDir, "main"], { cwd: childRepo, env: oldEnv });
	execFileSync("git", ["branch", "-m", id8, "nested-parent"], { cwd: childRepo, env: oldEnv });
	execFileSync("git", ["config", "--local", "branch.nested-parent.t3-merge-base", "main"], { cwd: childRepo, env: oldEnv });
	const nestedGrandDir = join(nestedChildDir, "grand-child");
	execFileSync("git", ["worktree", "add", "-q", "-b", id8, nestedGrandDir, "main"], { cwd: grandRepo, env: oldEnv });
	execFileSync("git", ["branch", "-m", id8, "nested-parent"], { cwd: grandRepo, env: oldEnv });
	execFileSync("git", ["config", "--local", "branch.nested-parent.t3-merge-base", "main"], { cwd: grandRepo, env: oldEnv });

	writeFileSync(join(root, "bin", "gh"), `#!/bin/sh\necho '[]'\n`);

	// S2: deep ignored independent repo under deps/cache/child blocks parent deletion.
	const deepRepo = join(parentDir, "deps", "cache", "child");
	mkdirSync(deepRepo, { recursive: true });
	git(deepRepo, "init", "-q");
	const blockedDeep = sweep(clone, "--apply");
	assert.equal(blockedDeep.status, 0, blockedDeep.stdout + blockedDeep.stderr);
	assert.equal(branches().includes("nested-parent"), true);
	assert.match(blockedDeep.stdout, /contains a nested git repository \(deps\/cache\/child\)/);
	rmSync(join(parentDir, "deps"), { recursive: true, force: true });

	// S2: ignored bare repository under deps/cache/bare.git (and one with symlinked objects/) blocks parent deletion.
	const { renameSync, symlinkSync } = await import("node:fs");
	const deepBare = join(parentDir, "deps", "cache", "bare.git");
	mkdirSync(deepBare, { recursive: true });
	git(deepBare, "init", "-q", "--bare");
	git(clone, "push", "-q", deepBare, "unfinished:refs/heads/only-here");
	const blockedBare = sweep(clone, "--apply");
	assert.equal(blockedBare.status, 0, blockedBare.stdout + blockedBare.stderr);
	assert.equal(branches().includes("nested-parent"), true);
	assert.equal(existsSync(deepBare), true);
	assert.match(blockedBare.stdout, /contains a nested bare git repository \(deps\/cache\/bare\.git\)/);
	const extObjects = join(root, "ext-objects");
	renameSync(join(deepBare, "objects"), extObjects);
	symlinkSync(extObjects, join(deepBare, "objects"));
	const blockedBareLink = sweep(clone, "--apply");
	assert.equal(blockedBareLink.status, 0, blockedBareLink.stdout + blockedBareLink.stderr);
	assert.equal(branches().includes("nested-parent"), true);
	assert.equal(existsSync(deepBare), true);
	assert.match(blockedBareLink.stdout, /contains a nested bare git repository \(deps\/cache\/bare\.git\)/);
	rmSync(join(parentDir, "deps"), { recursive: true, force: true });
	rmSync(extObjects, { recursive: true, force: true });

	// S8: freshly created (<24h) nested T3 worktree blocks sweeping an otherwise idle parent.
	const freshNested = join(parentDir, "deps", "fresh-child");
	mkdirSync(join(parentDir, "deps"), { recursive: true });
	git(childRepo, "worktree", "add", "-q", "-b", id8, freshNested, "main");
	git(childRepo, "branch", "-m", id8, "nested-fresh");
	git(childRepo, "config", "--local", "branch.nested-fresh.t3-merge-base", "main");
	const blockedFreshNested = sweep(clone, "--apply");
	assert.equal(blockedFreshNested.status, 0, blockedFreshNested.stdout + blockedFreshNested.stderr);
	assert.equal(branches().includes("nested-parent"), true);
	assert.match(blockedFreshNested.stdout, /nested worktree \(deps\/fresh-child\) has not been idle for 24 hours/);
	git(childRepo, "worktree", "remove", freshNested);
	git(childRepo, "branch", "-D", "nested-fresh");
	rmSync(join(parentDir, "deps"), { recursive: true, force: true });

	// S10: assume-unchanged modified file in nested child blocks parent deletion.
	git(nestedChildDir, "update-index", "--assume-unchanged", "child-base");
	writeFileSync(join(nestedChildDir, "child-base"), "hidden-edit");
	const blockedFlag = sweep(clone, "--apply");
	assert.equal(blockedFlag.status, 0, blockedFlag.stdout + blockedFlag.stderr);
	assert.equal(branches().includes("nested-parent"), true);
	assert.match(blockedFlag.stdout, /index flags suppressing change detection/);
	git(nestedChildDir, "update-index", "--no-assume-unchanged", "child-base");
	git(nestedChildDir, "checkout", "--", "child-base");

	// S7: ignored nested repo created DURING remote I/O (`gh`) blocks parent deletion.
	const lateRepo = join(parentDir, "deps", "late-repo");
	writeFileSync(join(root, "bin", "gh"), `#!/bin/sh\nmkdir -p "${lateRepo}" && git -C "${lateRepo}" init -q\necho '[]'\n`);
	const blockedLate = sweep(clone, "--apply");
	assert.equal(blockedLate.status, 0, blockedLate.stdout + blockedLate.stderr);
	assert.equal(branches().includes("nested-parent"), true);
	assert.equal(existsSync(lateRepo), true);
	assert.match(blockedLate.stdout, /contains a nested git repository \(deps\/late-repo\)/);
	rmSync(join(parentDir, "deps"), { recursive: true, force: true });
	writeFileSync(join(root, "bin", "gh"), `#!/bin/sh\necho '[]'\n`);

	// S13: direct sweep from the middle child repo (`sub-child`) falls back to the verified T3 ancestor (`parentDir`)
	// and sweeps both `sub-child` and its valid T3 `grand-child` cleanly in postorder.
	const directChildRes = sweep(childRepo, "--apply");
	assert.equal(directChildRes.status, 0, directChildRes.stdout + directChildRes.stderr);
	assert.equal(git(childRepo, "branch", "--list", "nested-parent"), "", directChildRes.stdout);
	assert.equal(git(grandRepo, "branch", "--list", "nested-parent"), "", directChildRes.stdout);
	assert.equal(existsSync(nestedChildDir), false);
	assert.doesNotMatch(git(childRepo, "worktree", "list", "--porcelain"), /prunable/);
	assert.doesNotMatch(git(grandRepo, "worktree", "list", "--porcelain"), /prunable/);

	// Re-create nested child & grandchild with DIFFERENT verified T3 IDs at outer vs middle (S15) so parent sweep
	// proves 3-level postorder removal resolves each child's immediate verified enclosing T3 worktree.
	const midId8 = "aabbccdd";
	const midT3Dir = join(parentDir, "deps", `${midId8}-1111222233334444`);
	mkdirSync(join(parentDir, "deps"), { recursive: true });
	execFileSync("git", ["worktree", "add", "-q", "-b", midId8, midT3Dir, "main"], { cwd: childRepo, env: oldEnv });
	execFileSync("git", ["branch", "-m", midId8, "nested-parent"], { cwd: childRepo, env: oldEnv });
	execFileSync("git", ["config", "--local", "branch.nested-parent.t3-merge-base", "main"], { cwd: childRepo, env: oldEnv });
	const midGrandDir = join(midT3Dir, "grand-child");
	execFileSync("git", ["worktree", "add", "-q", "-b", midId8, midGrandDir, "main"], { cwd: grandRepo, env: oldEnv });
	execFileSync("git", ["branch", "-m", midId8, "nested-parent"], { cwd: grandRepo, env: oldEnv });
	execFileSync("git", ["config", "--local", "branch.nested-parent.t3-merge-base", "main"], { cwd: grandRepo, env: oldEnv });

	// Once clean, sweeping parent removes grandchild -> child -> parent in postorder with zero prunable entries.
	const swept = sweep(clone, "--apply");
	assert.equal(swept.status, 0, swept.stdout + swept.stderr);
	assert.equal(branches().includes("nested-parent"), false, swept.stdout);
	assert.equal(existsSync(parentDir), false);
	assert.equal(git(childRepo, "branch", "--list", "nested-parent"), "");
	assert.equal(git(grandRepo, "branch", "--list", "nested-parent"), "");
	assert.doesNotMatch(git(childRepo, "worktree", "list", "--porcelain"), /prunable/);
	assert.doesNotMatch(git(grandRepo, "worktree", "list", "--porcelain"), /prunable/);
	writeFileSync(join(clone, ".git/info/exclude"), "");
});

test("GitLab repositories query glab with strict merged-state validation and fail closed on malformed or failed responses", () => {
	const glRoot = mkdtempSync(join(tmpdir(), "sweep-gitlab-"));
	try {
		const glBin = join(glRoot, "bin");
		mkdirSync(glBin);
		const glEnv = { ...env, PATH: `${glBin}:${process.env.PATH}` };
		const glUrl = "https://gitlab.example/team/svc";
		const glBare = join(glRoot, "origin.git");
		const glClone = join(glRoot, "clone");
		execFileSync("git", ["init", "-q", "--bare", "-b", "main", glBare], { cwd: glRoot, env: glEnv });
		execFileSync("git", ["config", "--global", `url.${glBare}.insteadOf`, glUrl], { cwd: glRoot, env: glEnv });
		execFileSync("git", ["init", "-q", glClone], { cwd: glRoot, env: glEnv });
		execFileSync("git", ["remote", "add", "origin", glUrl], { cwd: glClone, env: glEnv });
		writeFileSync(join(glClone, "base"), "base");
		execFileSync("git", ["add", "-A"], { cwd: glClone, env: glEnv });
		execFileSync("git", ["commit", "-q", "-m", "base"], { cwd: glClone, env: glEnv });
		execFileSync("git", ["push", "-q", "-u", "origin", "main"], { cwd: glClone, env: glEnv });

		const mrWt = join(glRoot, "wt-mr");
		execFileSync("git", ["worktree", "add", "-q", "-b", "feat/gl-squash", mrWt, "main"], { cwd: glClone, env: glEnv });
		writeFileSync(join(mrWt, "f"), "f");
		execFileSync("git", ["add", "-A"], { cwd: mrWt, env: glEnv });
		execFileSync("git", ["commit", "-q", "-m", "gl feat"], { cwd: mrWt, env: glEnv });
		const mrHead = execFileSync("git", ["rev-parse", "HEAD"], { cwd: mrWt, encoding: "utf8", env: glEnv }).trim();
		execFileSync("git", ["merge", "-q", "--squash", mrHead], { cwd: glClone, env: glEnv });
		execFileSync("git", ["commit", "-q", "-m", "squash gl feat"], { cwd: glClone, env: glEnv });
		execFileSync("git", ["push", "-q", "origin", "main"], { cwd: glClone, env: glEnv });

		// Unmerged open MR branch that must never be deleted by an opened/malformed glab response.
		const openWt = join(glRoot, "wt-open");
		execFileSync("git", ["worktree", "add", "-q", "-b", "feat/gl-open", openWt, "main"], { cwd: glClone, env: glEnv });
		writeFileSync(join(openWt, "o"), "o");
		execFileSync("git", ["add", "-A"], { cwd: openWt, env: glEnv });
		execFileSync("git", ["commit", "-q", "-m", "gl open"], { cwd: openWt, env: glEnv });
		const openHead = execFileSync("git", ["rev-parse", "HEAD"], { cwd: openWt, encoding: "utf8", env: glEnv }).trim();

		// When glab fails, squashed branch stays (fail-closed).
		writeFileSync(join(glBin, "glab"), "#!/bin/sh\nexit 1\n");
		chmodSync(join(glBin, "glab"), 0o755);
		const failRes = spawnSync(process.execPath, [SCRIPT, "--apply"], { cwd: glClone, encoding: "utf8", env: glEnv });
		assert.equal(failRes.status, 0, failRes.stderr);
		assert.match(failRes.stdout, /could not be read from GitLab/);
		assert.equal(execFileSync("git", ["branch", "--list", "feat/gl-squash"], { cwd: glClone, encoding: "utf8", env: glEnv }).trim() !== "", true);

		// S9: open MR, missing state, invalid iid, or invalid sha must NOT be accepted as merge evidence.
		writeFileSync(
			join(glBin, "glab"),
			`#!/bin/sh\necho '${JSON.stringify([
				{ iid: 43, state: "opened", sha: openHead, target_branch: "main" },
				{ iid: 44, sha: openHead, target_branch: "main" },
				{ iid: -1, state: "merged", sha: openHead, target_branch: "main" },
				{ iid: 45, state: "merged", sha: "not-a-sha", target_branch: "main" },
			])}'\n`,
		);
		const badRes = spawnSync(process.execPath, [SCRIPT, "--apply"], { cwd: glClone, encoding: "utf8", env: glEnv });
		assert.equal(badRes.status, 0, badRes.stderr);
		assert.equal(execFileSync("git", ["branch", "--list", "feat/gl-open"], { cwd: glClone, encoding: "utf8", env: glEnv }).trim() !== "", true);
		assert.equal(existsSync(openWt), true);

		// S9: non-object entry fails closed as unreadable.
		writeFileSync(join(glBin, "glab"), `#!/bin/sh\necho '[null]'\n`);
		const nullRes = spawnSync(process.execPath, [SCRIPT, "--apply"], { cwd: glClone, encoding: "utf8", env: glEnv });
		assert.equal(nullRes.status, 0, nullRes.stderr);
		assert.match(nullRes.stdout, /could not be read from GitLab/);

		// Valid merged MR entry deletes only the squash-merged branch while open MR stays.
		writeFileSync(
			join(glBin, "glab"),
			`#!/bin/sh\necho '${JSON.stringify([
				{ iid: 42, state: "merged", sha: mrHead, target_branch: "main" },
				{ iid: 43, state: "opened", sha: openHead, target_branch: "main" },
			])}'\n`,
		);
		const okRes = spawnSync(process.execPath, [SCRIPT, "--apply"], { cwd: glClone, encoding: "utf8", env: glEnv });
		assert.equal(okRes.status, 0, okRes.stderr);
		assert.equal(execFileSync("git", ["branch", "--list", "feat/gl-squash"], { cwd: glClone, encoding: "utf8", env: glEnv }).trim(), "");
		assert.equal(existsSync(mrWt), false);
		assert.equal(execFileSync("git", ["branch", "--list", "feat/gl-open"], { cwd: glClone, encoding: "utf8", env: glEnv }).trim() !== "", true);
	} finally {
		rmSync(glRoot, { recursive: true, force: true });
	}
});

test("direct child-repo sweep verifies enclosing T3 worktree, same-repo parent-first nested child does not abort loop, and child removal revalidates subtree", async () => {
	const { inspectNestedWorktrees, removeNestedWorktrees } = await import("./sweep-landed.mjs");
	const twoDaysAgo = `@${Math.floor(Date.now() / 1000) - 2 * 86400} +0000`;
	const oldEnv = { ...env, GIT_COMMITTER_DATE: twoDaysAgo };
	const childOrigin = join(root, "s5-child-origin.git");
	const childRepo = join(root, "s5-child-repo");
	const childUrl = "https://github.com/example-owner/s5-child";
	git(root, "init", "-q", "--bare", "-b", "main", childOrigin);
	git(root, "config", "--global", `url.${childOrigin}.insteadOf`, childUrl);
	git(root, "init", "-q", childRepo);
	git(childRepo, "remote", "add", "origin", childUrl);
	commit(childRepo, "c0");
	git(childRepo, "push", "-q", "-u", "origin", "main");
	// Create an unmerged commit in childRepo so the nested T3 branch is unlanded (tests S5 enclosing ownership).
	git(childRepo, "checkout", "-q", "-b", "child-unmerged");
	commit(childRepo, "c-wip");
	git(childRepo, "checkout", "-q", "main");

	const id8 = "11223344";
	const encDir = join(root, "wt", `${id8}-1122334455667788`);
	writeFileSync(join(clone, ".git/info/exclude"), "sub-child/\nsame-child/\n");
	execFileSync("git", ["worktree", "add", "-q", "-b", id8, encDir, "main"], { cwd: clone, env: oldEnv });
	execFileSync("git", ["branch", "-m", id8, "a-same-parent"], { cwd: clone, env: oldEnv });
	execFileSync("git", ["config", "--local", "branch.a-same-parent.t3-merge-base", "main"], { cwd: clone, env: oldEnv });

	// S5: verified enclosing T3 worktree -> sweeping directly from childRepo sweeps its unlanded T3 branch.
	const nestedInRegistered = join(encDir, "sub-child");
	execFileSync("git", ["worktree", "add", "-q", "-b", id8, nestedInRegistered, "child-unmerged"], { cwd: childRepo, env: oldEnv });
	execFileSync("git", ["branch", "-m", id8, "child-t3-idle"], { cwd: childRepo, env: oldEnv });
	execFileSync("git", ["config", "--local", "branch.child-t3-idle.t3-merge-base", "child-unmerged"], { cwd: childRepo, env: oldEnv });

	// S5: bogus plain directory named <8hex>-<16hex> (NOT a registered worktree) -> sweeping from childRepo keeps it!
	const bogusEnc = join(root, "wt", "55667788-1122334455667788");
	mkdirSync(bogusEnc, { recursive: true });
	const nestedInBogus = join(bogusEnc, "sub-child");
	execFileSync("git", ["worktree", "add", "-q", "-b", "55667788", nestedInBogus, "child-unmerged"], { cwd: childRepo, env: oldEnv });
	execFileSync("git", ["branch", "-m", "55667788", "child-bogus-t3"], { cwd: childRepo, env: oldEnv });
	execFileSync("git", ["config", "--local", "branch.child-bogus-t3.t3-merge-base", "child-unmerged"], { cwd: childRepo, env: oldEnv });

	// S5: registered linked worktree named <8hex>-<16hex> WITHOUT its own T3 branch/config cannot lend its prefix!
	const nonT3Enc = join(root, "wt", "99aabbcc-1122334455667788");
	execFileSync("git", ["worktree", "add", "-q", "-b", "manual-enclosing", nonT3Enc, "main"], { cwd: clone, env: oldEnv });
	const nestedInNonT3Enc = join(nonT3Enc, "sub-child");
	execFileSync("git", ["worktree", "add", "-q", "-b", "99aabbcc", nestedInNonT3Enc, "child-unmerged"], { cwd: childRepo, env: oldEnv });
	execFileSync("git", ["branch", "-m", "99aabbcc", "child-unverified-enc"], { cwd: childRepo, env: oldEnv });
	execFileSync("git", ["config", "--local", "branch.child-unverified-enc.t3-merge-base", "child-unmerged"], { cwd: childRepo, env: oldEnv });

	writeFileSync(join(root, "bin", "gh"), `#!/bin/sh\necho '[]'\n`);
	const childSweep = sweep(childRepo, "--apply");
	assert.equal(childSweep.status, 0, childSweep.stdout + childSweep.stderr);
	assert.equal(git(childRepo, "branch", "--list", "child-t3-idle"), "", childSweep.stdout);
	assert.equal(existsSync(nestedInRegistered), false);
	assert.equal(git(childRepo, "for-each-ref", "--format=%(refname:short)", "refs/heads/child-bogus-t3"), "child-bogus-t3");
	assert.equal(existsSync(nestedInBogus), true);
	assert.equal(git(childRepo, "for-each-ref", "--format=%(refname:short)", "refs/heads/child-unverified-enc"), "child-unverified-enc");
	assert.equal(existsSync(nestedInNonT3Enc), true);
	// Also verify parent sweep refuses to sweep `manual-enclosing` because its own enclosing T3 lifecycle is missing.
	const parentBlocked = sweep(clone);
	assert.equal(parentBlocked.status, 0, parentBlocked.stdout + parentBlocked.stderr);
	assert.match(parentBlocked.stdout, /nested worktree \(sub-child\) lacks T3 lifecycle proof/);
	git(childRepo, "worktree", "remove", nestedInNonT3Enc);
	git(childRepo, "branch", "-D", "child-unverified-enc");
	git(clone, "worktree", "remove", nonT3Enc);
	git(clone, "branch", "-D", "manual-enclosing");

	// S7: child subtree revalidation immediately before child removal blocks deleting a newly created ignored repo inside the child.
	git(childRepo, "remote", "set-url", "origin", childOrigin);
	const s7Child = join(encDir, "sub-child");
	execFileSync("git", ["worktree", "add", "-q", "-b", id8, s7Child, "main"], { cwd: childRepo, env: oldEnv });
	execFileSync("git", ["branch", "-m", id8, "child-s7"], { cwd: childRepo, env: oldEnv });
	execFileSync("git", ["config", "--local", "branch.child-s7.t3-merge-base", "main"], { cwd: childRepo, env: oldEnv });
	writeFileSync(join(childRepo, ".git/info/exclude"), "late-nested/\n");
	const plan = inspectNestedWorktrees(encDir, clone);
	assert.equal(plan.ok, true, plan.reason);
	assert.equal(plan.nested.length, 1);
	const lateInsideChild = join(s7Child, "late-nested");
	mkdirSync(lateInsideChild, { recursive: true });
	git(lateInsideChild, "init", "-q");
	assert.throws(() => removeNestedWorktrees(plan.nested), /contains a nested git repository or worktree \(late-nested\)/);
	assert.equal(existsSync(lateInsideChild), true);
	rmSync(lateInsideChild, { recursive: true, force: true });
	// S5: losing the child's T3 config marker after planning blocks removeNestedWorktrees.
	git(childRepo, "config", "--local", "--unset", "branch.child-s7.t3-merge-base");
	assert.throws(() => removeNestedWorktrees(plan.nested), /lacks T3 lifecycle proof/);
	assert.equal(existsSync(s7Child), true);
	git(childRepo, "config", "--local", "branch.child-s7.t3-merge-base", "main");
	removeNestedWorktrees(plan.nested);
	assert.equal(existsSync(s7Child), false);

	// S11: same-repository parent (`a-same-parent`) containing nested child (`b-same-child`) of the SAME repo plus
	// a later-sorting candidate (`c-after-same`) sweeps all three without crashing on the deleted child ref.
	const sameChildDir = join(encDir, "same-child");
	execFileSync("git", ["worktree", "add", "-q", "-b", id8, sameChildDir, "main"], { cwd: clone, env: oldEnv });
	execFileSync("git", ["branch", "-m", id8, "b-same-child"], { cwd: clone, env: oldEnv });
	execFileSync("git", ["config", "--local", "branch.b-same-child.t3-merge-base", "main"], { cwd: clone, env: oldEnv });
	const afterDir = join(root, "wt", "c-after-same");
	execFileSync("git", ["worktree", "add", "-q", "-b", "c-after-same", afterDir, "main"], { cwd: clone, env: oldEnv });
	const sameRes = sweep(clone, "--apply");
	assert.equal(sameRes.status, 0, sameRes.stdout + sameRes.stderr);
	assert.equal(branches().includes("a-same-parent"), false, sameRes.stdout);
	assert.equal(branches().includes("b-same-child"), false, sameRes.stdout);
	assert.equal(branches().includes("c-after-same"), false, sameRes.stdout);
	assert.equal(existsSync(encDir), false);
	assert.equal(existsSync(afterDir), false);
	writeFileSync(join(clone, ".git/info/exclude"), "");
});

test("SHA-256 GitLab repositories reject abbreviated 41-63 hex OIDs and accept exact 64-hex OIDs", () => {
	const s256Root = mkdtempSync(join(tmpdir(), "sweep-sha256-"));
	try {
		const bin = join(s256Root, "bin");
		mkdirSync(bin);
		const sEnv = { ...env, PATH: `${bin}:${process.env.PATH}` };
		const url = "https://gitlab.example/team/sha256-svc";
		const bare = join(s256Root, "origin.git");
		const repo = join(s256Root, "clone");
		execFileSync("git", ["init", "-q", "--bare", "--object-format=sha256", "-b", "main", bare], { cwd: s256Root, env: sEnv });
		execFileSync("git", ["config", "--global", `url.${bare}.insteadOf`, url], { cwd: s256Root, env: sEnv });
		execFileSync("git", ["init", "-q", "--object-format=sha256", "-b", "main", repo], { cwd: s256Root, env: sEnv });
		execFileSync("git", ["remote", "add", "origin", url], { cwd: repo, env: sEnv });
		writeFileSync(join(repo, "base"), "base");
		execFileSync("git", ["add", "-A"], { cwd: repo, env: sEnv });
		execFileSync("git", ["commit", "-q", "-m", "base"], { cwd: repo, env: sEnv });
		execFileSync("git", ["push", "-q", "-u", "origin", "main"], { cwd: repo, env: sEnv });

		const openWt = join(s256Root, "wt-open");
		execFileSync("git", ["worktree", "add", "-q", "-b", "feat/open-256", openWt, "main"], { cwd: repo, env: sEnv });
		writeFileSync(join(openWt, "o"), "o");
		execFileSync("git", ["add", "-A"], { cwd: openWt, env: sEnv });
		execFileSync("git", ["commit", "-q", "-m", "open 256"], { cwd: openWt, env: sEnv });
		const openHead = execFileSync("git", ["rev-parse", "HEAD"], { cwd: openWt, encoding: "utf8", env: sEnv }).trim();
		assert.equal(openHead.length, 64);

		// 45-char abbreviated SHA-256 prefix must be rejected (S9).
		writeFileSync(join(bin, "glab"), `#!/bin/sh\necho '${JSON.stringify([{ iid: 1, state: "merged", sha: openHead.slice(0, 45), target_branch: "main" }])}'\n`);
		chmodSync(join(bin, "glab"), 0o755);
		const abbrevRes = spawnSync(process.execPath, [SCRIPT, "--apply"], { cwd: repo, encoding: "utf8", env: sEnv });
		assert.equal(abbrevRes.status, 0, abbrevRes.stderr);
		assert.equal(execFileSync("git", ["for-each-ref", "--format=%(refname:short)", "refs/heads/feat/open-256"], { cwd: repo, encoding: "utf8", env: sEnv }).trim(), "feat/open-256");

		// Full 64-char SHA-256 is accepted.
		writeFileSync(join(bin, "glab"), `#!/bin/sh\necho '${JSON.stringify([{ iid: 1, state: "merged", sha: openHead, target_branch: "main" }])}'\n`);
		const fullRes = spawnSync(process.execPath, [SCRIPT, "--apply"], { cwd: repo, encoding: "utf8", env: sEnv });
		assert.equal(fullRes.status, 0, fullRes.stderr);
		assert.equal(execFileSync("git", ["branch", "--list", "feat/open-256"], { cwd: repo, encoding: "utf8", env: sEnv }).trim(), "");
	} finally {
		rmSync(s256Root, { recursive: true, force: true });
	}
});

test("switching origin default branch during gh/glab query aborts --apply and preserves the new default branch", () => {
	const swRoot = mkdtempSync(join(tmpdir(), "sweep-switch-default-"));
	try {
		const bin = join(swRoot, "bin");
		mkdirSync(bin);
		const sEnv = { ...env, PATH: `${bin}:${process.env.PATH}` };
		const url = "https://github.com/example-owner/switch-default";
		const bare = join(swRoot, "origin.git");
		const repo = join(swRoot, "clone");
		execFileSync("git", ["init", "-q", "--bare", "-b", "main", bare], { cwd: swRoot, env: sEnv });
		execFileSync("git", ["config", "--global", `url.${bare}.insteadOf`, url], { cwd: swRoot, env: sEnv });
		execFileSync("git", ["init", "-q", "-b", "main", repo], { cwd: swRoot, env: sEnv });
		execFileSync("git", ["remote", "add", "origin", url], { cwd: repo, env: sEnv });
		writeFileSync(join(repo, "base"), "base");
		execFileSync("git", ["add", "-A"], { cwd: repo, env: sEnv });
		execFileSync("git", ["commit", "-q", "-m", "base"], { cwd: repo, env: sEnv });
		execFileSync("git", ["push", "-q", "-u", "origin", "main"], { cwd: repo, env: sEnv });

		// Create a candidate `trunk` branch with a 2-day-old idle worktree that would otherwise be swept when default is `main`.
		const twoDaysAgo = `@${Math.floor(Date.now() / 1000) - 2 * 86400} +0000`;
		const trunkWt = join(swRoot, "wt-trunk");
		execFileSync("git", ["worktree", "add", "-q", "-b", "trunk", trunkWt, "main"], { cwd: repo, env: { ...sEnv, GIT_COMMITTER_DATE: twoDaysAgo } });
		execFileSync("git", ["push", "-q", "origin", "trunk"], { cwd: repo, env: sEnv });

		// During `gh`, origin switches its default branch from `main` to `trunk`.
		writeFileSync(join(bin, "gh"), `#!/bin/sh\ngit -C "${bare}" symbolic-ref HEAD refs/heads/trunk\necho '[]'\n`);
		chmodSync(join(bin, "gh"), 0o755);
		const res = spawnSync(process.execPath, [SCRIPT, "--apply"], { cwd: repo, encoding: "utf8", env: sEnv });
		assert.equal(res.status, 1, res.stdout + res.stderr);
		assert.match(res.stderr, /default branch changed or could not be re-verified/);
		assert.equal(existsSync(trunkWt), true);
		assert.equal(execFileSync("git", ["for-each-ref", "--format=%(refname:short)", "refs/heads/trunk"], { cwd: repo, encoding: "utf8", env: sEnv }).trim(), "trunk");
	} finally {
		rmSync(swRoot, { recursive: true, force: true });
	}
});

test("final remote refresh races: late ignored repo, commit+reset on a landed branch, and post-remove default switch all preserve work", () => {
	const rRoot = mkdtempSync(join(tmpdir(), "sweep-refresh-races-"));
	try {
		const bin = join(rRoot, "bin");
		mkdirSync(bin);
		const sEnv = { ...env, PATH: `${bin}:${process.env.PATH}` };
		const url = "https://github.com/example-owner/refresh-races";
		const bare = join(rRoot, "origin.git");
		const repo = join(rRoot, "clone");
		execFileSync("git", ["init", "-q", "--bare", "-b", "main", bare], { cwd: rRoot, env: sEnv });
		execFileSync("git", ["config", "--global", `url.${bare}.insteadOf`, url], { cwd: rRoot, env: sEnv });
		execFileSync("git", ["init", "-q", "-b", "main", repo], { cwd: rRoot, env: sEnv });
		execFileSync("git", ["remote", "add", "origin", url], { cwd: repo, env: sEnv });
		writeFileSync(join(repo, "base"), "base");
		writeFileSync(join(repo, ".gitignore"), "deps/\n");
		execFileSync("git", ["add", "-A"], { cwd: repo, env: sEnv });
		execFileSync("git", ["commit", "-q", "-m", "base"], { cwd: repo, env: sEnv });
		execFileSync("git", ["push", "-q", "-u", "origin", "main"], { cwd: repo, env: sEnv });
		writeFileSync(join(bin, "gh"), "#!/bin/sh\necho '[]'\n");
		chmodSync(join(bin, "gh"), 0o755);

		// Helper: create a landed, previously moved branch+worktree.
		const makeLanded = (name) => {
			const wtDir = join(rRoot, `wt-${name}`);
			execFileSync("git", ["worktree", "add", "-q", "-b", name, wtDir, "main"], { cwd: repo, env: sEnv });
			writeFileSync(join(wtDir, `${name}.txt`), name);
			execFileSync("git", ["add", "-A"], { cwd: wtDir, env: sEnv });
			execFileSync("git", ["commit", "-q", "-m", name], { cwd: wtDir, env: sEnv });
			const tip = execFileSync("git", ["rev-parse", "HEAD"], { cwd: wtDir, encoding: "utf8", env: sEnv }).trim();
			execFileSync("git", ["merge", "-q", "--no-ff", "-m", `merge ${name}`, tip], { cwd: repo, env: sEnv });
			execFileSync("git", ["push", "-q", "origin", "main"], { cwd: repo, env: sEnv });
			return { wtDir, tip };
		};

		// S7: ignored nested repo created DURING the final apply-time ls-remote refresh is caught and preserved.
		const s7 = makeLanded("race-s7");
		const lateRepo = join(s7.wtDir, "deps", "late-during-refresh");
		const s7Count = join(rRoot, "s7-count");
		const s7Pack = join(rRoot, "s7-uploadpack.sh");
		// Call 1: startup ls-remote; Call 2: fetch; Call 3: apply pre-check ls-remote; Call 4: post-nested ls-remote (right before local-only subtree check).
		writeFileSync(
			s7Pack,
			`#!/bin/sh
n=$(cat "${s7Count}" 2>/dev/null || echo 0)
n=$((n + 1))
echo "$n" > "${s7Count}"
if [ "$n" = "4" ]; then
  mkdir -p "${lateRepo}" && git -C "${lateRepo}" init -q
fi
exec git-upload-pack "$@"
`,
		);
		chmodSync(s7Pack, 0o755);
		execFileSync("git", ["config", "remote.origin.uploadpack", s7Pack], { cwd: repo, env: sEnv });
		const s7Res = spawnSync(process.execPath, [SCRIPT, "--apply"], { cwd: repo, encoding: "utf8", env: sEnv });
		assert.equal(s7Res.status, 1, s7Res.stdout + s7Res.stderr);
		assert.match(s7Res.stdout, /failed {2}race-s7.*contains a nested git repository or worktree \(deps\/late-during-refresh\)/);
		assert.equal(existsSync(lateRepo), true);
		rmSync(join(s7.wtDir, "deps"), { recursive: true, force: true });
		execFileSync("git", ["config", "--unset", "remote.origin.uploadpack"], { cwd: repo, env: sEnv });
		execFileSync("git", ["worktree", "remove", s7.wtDir], { cwd: repo, env: sEnv });
		execFileSync("git", ["branch", "-D", "race-s7"], { cwd: repo, env: sEnv });

		// S12: commit + reset --hard <tip> on a landed, previously moved branch during the final ls-remote refresh is caught.
		const s12 = makeLanded("race-s12");
		const s12Count = join(rRoot, "s12-count");
		const s12Pack = join(rRoot, "s12-uploadpack.sh");
		writeFileSync(
			s12Pack,
			`#!/bin/sh
n=$(cat "${s12Count}" 2>/dev/null || echo 0)
n=$((n + 1))
echo "$n" > "${s12Count}"
if [ "$n" = "4" ]; then
  git -C "${s12.wtDir}" commit -q --allow-empty -m "lost-if-deleted"
  git -C "${s12.wtDir}" reset -q --hard "${s12.tip}"
fi
exec git-upload-pack "$@"
`,
		);
		chmodSync(s12Pack, 0o755);
		execFileSync("git", ["config", "remote.origin.uploadpack", s12Pack], { cwd: repo, env: sEnv });
		const s12Res = spawnSync(process.execPath, [SCRIPT, "--apply"], { cwd: repo, encoding: "utf8", env: sEnv });
		assert.equal(s12Res.status, 1, s12Res.stdout + s12Res.stderr);
		assert.match(s12Res.stdout, /failed {2}race-s12.*reflogs changed during cleanup/);
		assert.equal(existsSync(s12.wtDir), true);
		assert.match(execFileSync("git", ["reflog", "show", "race-s12"], { cwd: repo, encoding: "utf8", env: sEnv }), /lost-if-deleted/);
		execFileSync("git", ["config", "--unset", "remote.origin.uploadpack"], { cwd: repo, env: sEnv });
		execFileSync("git", ["worktree", "remove", s12.wtDir], { cwd: repo, env: sEnv });
		execFileSync("git", ["branch", "-D", "race-s12"], { cwd: repo, env: sEnv });

		// S6: switching origin default to the candidate right AFTER git worktree remove preserves the local branch ref.
		const s6 = makeLanded("trunk");
		execFileSync("git", ["push", "-q", "origin", "trunk"], { cwd: repo, env: sEnv });
		const s6Count = join(rRoot, "s6-count");
		const s6Pack = join(rRoot, "s6-uploadpack.sh");
		// Call 5 is the post-worktree-remove ls-remote immediately before update-ref -d.
		writeFileSync(
			s6Pack,
			`#!/bin/sh
n=$(cat "${s6Count}" 2>/dev/null || echo 0)
n=$((n + 1))
echo "$n" > "${s6Count}"
if [ "$n" = "5" ]; then
  git -C "${bare}" symbolic-ref HEAD refs/heads/trunk
fi
exec git-upload-pack "$@"
`,
		);
		chmodSync(s6Pack, 0o755);
		execFileSync("git", ["config", "remote.origin.uploadpack", s6Pack], { cwd: repo, env: sEnv });
		const s6Res = spawnSync(process.execPath, [SCRIPT, "--apply"], { cwd: repo, encoding: "utf8", env: sEnv });
		assert.equal(s6Res.status, 1, s6Res.stdout + s6Res.stderr);
		assert.match(s6Res.stderr, /preserving ref and aborting deletion/);
		assert.equal(execFileSync("git", ["for-each-ref", "--format=%(refname:short)", "refs/heads/trunk"], { cwd: repo, encoding: "utf8", env: sEnv }).trim(), "trunk");
		// Restore bare HEAD to main for S14 checks.
		execFileSync("git", ["symbolic-ref", "HEAD", "refs/heads/main"], { cwd: bare, env: sEnv });
		execFileSync("git", ["config", "--unset", "remote.origin.uploadpack"], { cwd: repo, env: sEnv });
		execFileSync("git", ["branch", "-D", "trunk"], { cwd: repo, env: sEnv });

		// S14 (with worktree): branch advanced to a new commit and restored to original tip during post-worktree-remove ls-remote preserves the ref & reflog.
		const s14Wt = makeLanded("race-s14-wt");
		const mainHead = execFileSync("git", ["rev-parse", "main"], { cwd: repo, encoding: "utf8", env: sEnv }).trim();
		const s14WtCount = join(rRoot, "s14-wt-count");
		const s14WtPack = join(rRoot, "s14-wt-uploadpack.sh");
		writeFileSync(
			s14WtPack,
			`#!/bin/sh
n=$(cat "${s14WtCount}" 2>/dev/null || echo 0)
n=$((n + 1))
echo "$n" > "${s14WtCount}"
if [ "$n" = "5" ]; then
  git -C "${repo}" update-ref -m "late-advance" refs/heads/race-s14-wt "${mainHead}"
  git -C "${repo}" update-ref -m "late-restore" refs/heads/race-s14-wt "${s14Wt.tip}"
fi
exec git-upload-pack "$@"
`,
		);
		chmodSync(s14WtPack, 0o755);
		execFileSync("git", ["config", "remote.origin.uploadpack", s14WtPack], { cwd: repo, env: sEnv });
		const s14WtRes = spawnSync(process.execPath, [SCRIPT, "--apply"], { cwd: repo, encoding: "utf8", env: sEnv });
		assert.equal(s14WtRes.status, 1, s14WtRes.stdout + s14WtRes.stderr);
		assert.match(s14WtRes.stdout, /failed {2}race-s14-wt.*branch reflog changed before ref deletion/);
		assert.equal(execFileSync("git", ["for-each-ref", "--format=%(refname:short)", "refs/heads/race-s14-wt"], { cwd: repo, encoding: "utf8", env: sEnv }).trim(), "race-s14-wt");
		assert.match(execFileSync("git", ["reflog", "show", "race-s14-wt"], { cwd: repo, encoding: "utf8", env: sEnv }), /late-advance/);
		execFileSync("git", ["config", "--unset", "remote.origin.uploadpack"], { cwd: repo, env: sEnv });
		execFileSync("git", ["branch", "-D", "race-s14-wt"], { cwd: repo, env: sEnv });

		// S14 (without worktree): branch advanced and restored during pre-delete ls-remote preserves the ref & reflog.
		execFileSync("git", ["branch", "race-s14-nowt", s14Wt.tip], { cwd: repo, env: sEnv });
		const s14NoWtCount = join(rRoot, "s14-nowt-count");
		const s14NoWtPack = join(rRoot, "s14-nowt-uploadpack.sh");
		// Call 1: startup ls-remote; Call 2: fetch; Call 3: apply liveDefault; Call 4: preDeleteDefault right before CAS delete.
		writeFileSync(
			s14NoWtPack,
			`#!/bin/sh
n=$(cat "${s14NoWtCount}" 2>/dev/null || echo 0)
n=$((n + 1))
echo "$n" > "${s14NoWtCount}"
if [ "$n" = "4" ]; then
  git -C "${repo}" update-ref -m "nowt-advance" refs/heads/race-s14-nowt "${mainHead}"
  git -C "${repo}" update-ref -m "nowt-restore" refs/heads/race-s14-nowt "${s14Wt.tip}"
fi
exec git-upload-pack "$@"
`,
		);
		chmodSync(s14NoWtPack, 0o755);
		execFileSync("git", ["config", "remote.origin.uploadpack", s14NoWtPack], { cwd: repo, env: sEnv });
		const s14NoWtRes = spawnSync(process.execPath, [SCRIPT, "--apply"], { cwd: repo, encoding: "utf8", env: sEnv });
		assert.equal(s14NoWtRes.status, 1, s14NoWtRes.stdout + s14NoWtRes.stderr);
		assert.match(s14NoWtRes.stdout, /failed {2}race-s14-nowt.*branch reflog changed before ref deletion/);
		assert.equal(execFileSync("git", ["for-each-ref", "--format=%(refname:short)", "refs/heads/race-s14-nowt"], { cwd: repo, encoding: "utf8", env: sEnv }).trim(), "race-s14-nowt");
		assert.match(execFileSync("git", ["reflog", "show", "race-s14-nowt"], { cwd: repo, encoding: "utf8", env: sEnv }), /nowt-advance/);
		execFileSync("git", ["config", "--unset", "remote.origin.uploadpack"], { cwd: repo, env: sEnv });
		execFileSync("git", ["branch", "-D", "race-s14-nowt"], { cwd: repo, env: sEnv });

		// S14 (registration-check race): branch advanced and restored DURING `git worktree list --porcelain` before `update-ref` is caught and preserved.
		execFileSync("git", ["branch", "race-s14-reg", s14Wt.tip], { cwd: repo, env: sEnv });
		const realGit = execFileSync("which", ["git"], { encoding: "utf8" }).trim();
		const regCount = join(rRoot, "s14-reg-count");
		const wrapBin = join(rRoot, "wrap-bin");
		mkdirSync(wrapBin);
		writeFileSync(join(wrapBin, "gh"), "#!/bin/sh\necho '[]'\n");
		chmodSync(join(wrapBin, "gh"), 0o755);
		// The 3rd `worktree list --porcelain` call is the registration check immediately before `update-ref`.
		writeFileSync(
			join(wrapBin, "git"),
			`#!/bin/sh
case "$*" in
  *"worktree list --porcelain"*)
    n=$(cat "${regCount}" 2>/dev/null || echo 0)
    n=$((n + 1))
    echo "$n" > "${regCount}"
    if [ "$n" = "3" ]; then
      "${realGit}" -C "${repo}" update-ref -m "reg-advance" refs/heads/race-s14-reg "${mainHead}"
      "${realGit}" -C "${repo}" update-ref -m "reg-restore" refs/heads/race-s14-reg "${s14Wt.tip}"
    fi
    ;;
esac
exec "${realGit}" "$@"
`,
		);
		chmodSync(join(wrapBin, "git"), 0o755);
		const regRes = spawnSync(process.execPath, [SCRIPT, "--apply"], { cwd: repo, encoding: "utf8", env: { ...sEnv, PATH: `${wrapBin}:${process.env.PATH}` } });
		assert.equal(regRes.status, 1, regRes.stdout + regRes.stderr);
		assert.match(regRes.stdout, /failed {2}race-s14-reg.*branch reflog changed before ref deletion/);
		assert.equal(execFileSync("git", ["for-each-ref", "--format=%(refname:short)", "refs/heads/race-s14-reg"], { cwd: repo, encoding: "utf8", env: sEnv }).trim(), "race-s14-reg");
		assert.match(execFileSync("git", ["reflog", "show", "race-s14-reg"], { cwd: repo, encoding: "utf8", env: sEnv }), /reg-advance/);
		execFileSync("git", ["branch", "-D", "race-s14-reg"], { cwd: repo, env: sEnv });

		// S17: worktree-less branch created with core.logAllRefUpdates=false (no branch reflog) is kept without deletion.
		execFileSync("git", ["-c", "core.logAllRefUpdates=false", "branch", "no-reflog-branch", s14Wt.tip], { cwd: repo, env: sEnv });
		const noLogRes = spawnSync(process.execPath, [SCRIPT, "--apply"], { cwd: repo, encoding: "utf8", env: sEnv });
		assert.equal(noLogRes.status, 0, noLogRes.stdout + noLogRes.stderr);
		assert.match(noLogRes.stdout, /kept \(its branch reflog is missing\): no-reflog-branch/);
		assert.equal(execFileSync("git", ["for-each-ref", "--format=%(refname:short)", "refs/heads/no-reflog-branch"], { cwd: repo, encoding: "utf8", env: sEnv }).trim(), "no-reflog-branch");
	} finally {
		rmSync(rRoot, { recursive: true, force: true });
	}
});
