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

test("nested child worktrees are scanned recursively in postorder, require T3 proof/clean index, and block when dirty or deep repo appears", () => {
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
