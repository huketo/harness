// Contract tests for skills/review-loop/scripts/tree-unchanged.mjs, against a temporary repository with one linked
// worktree. Fixture commits do not inherit the workstation's signer, hooks, or global config.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { configChanges } from "./tree-unchanged.mjs";

const SCRIPT = join(import.meta.dirname, "tree-unchanged.mjs");
const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.invalid", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.invalid" };
let tmp, repo, wt, base, snapshotFile;
const git = (cwd, ...argv) => execFileSync("git", argv, { cwd, encoding: "utf8", env }).trim();
const run = (...argv) => spawnSync(process.execPath, [SCRIPT, ...argv], { encoding: "utf8", env });
const check = () => run("check", wt, base, snapshotFile);

before(() => {
	tmp = mkdtempSync(join(tmpdir(), "tree-unchanged-"));
	repo = join(tmp, "repo");
	wt = join(tmp, "child");
	snapshotFile = join(tmp, "before.json");
	git(tmp, "init", "-q", "-b", "main", repo);
	git(repo, "remote", "add", "origin", "https://example.invalid/owner/repo.git");
	git(repo, "config", "branch.main.remote", "origin");
	git(repo, "config", "branch.main.merge", "refs/heads/main");
	writeFileSync(join(repo, "a"), "a\n");
	writeFileSync(join(repo, ".gitignore"), "out/\n");
	git(repo, "add", "-A");
	git(repo, "commit", "-qm", "base");
	base = git(repo, "rev-parse", "HEAD");
	git(repo, "worktree", "add", "-q", wt, "-b", "child");
	writeFileSync(snapshotFile, run("snapshot", repo).stdout);
});
after(() => rmSync(tmp, { recursive: true, force: true }));

/** Runs the check between a change and its undo, and returns the result. */
function during(change, undo) {
	change();
	try {
		return check();
	} finally {
		undo();
	}
}
const withConfig = (...settings) => {
	copyFileSync(join(repo, ".git/config"), join(tmp, "config.bak"));
	for (const [key, value] of settings) git(wt, "config", key, value);
};
const restoreConfig = () => copyFileSync(join(tmp, "config.bak"), join(repo, ".git/config"));

test("a clean child worktree passes, and ignored build output is only counted", () => {
	assert.match(check().stdout, /^UNCHANGED head [0-9a-f]{12}; ignored entries 0\n$/);
	const built = during(
		() => {
			mkdirSync(join(wt, "out"));
			writeFileSync(join(wt, "out/x"), "");
		},
		() => rmSync(join(wt, "out"), { recursive: true }),
	);
	assert.equal(built.status, 0, built.stdout);
	assert.match(built.stdout, /ignored entries 1/);
});

test("any change to the working tree or to HEAD fails", () => {
	const restore = () => git(wt, "reset", "-q", "--hard", base);
	const edited = during(() => writeFileSync(join(wt, "a"), "b"), restore);
	const untracked = during(() => writeFileSync(join(wt, "new"), ""), () => rmSync(join(wt, "new")));
	const staged = during(() => {
		writeFileSync(join(wt, "a"), "c");
		git(wt, "add", "a");
	}, restore);
	const committed = during(() => git(wt, "commit", "-q", "--allow-empty", "-m", "x"), restore);
	for (const result of [edited, untracked, staged]) {
		assert.equal(result.status, 1, result.stdout);
		assert.match(result.stdout, /^CHANGED working tree\n/);
	}
	assert.equal(committed.status, 1);
	assert.match(committed.stdout, /\nCHANGED head /);
});

test("entries that the agent host, gh, glab, an editor, or a new branch add are noted and pass", () => {
	const result = during(
		() =>
			withConfig(
				["branch.review-r1.t3-merge-base", "main"],
				["branch.review-r1.t3-merge-base-ref", "origin/feat/a"],
				["branch.review-r1.gh-merge-base", "main"],
				["branch.feat.vscode-merge-base", "origin/main"],
				["branch.feat.remote", "origin"],
				["branch.feat.merge", "refs/heads/feat"],
				["remote.origin.glab-resolved", "base"],
				["remote.origin.glab-resolved-head", "head"],
				["remote.origin.glab-resolved-base", "base"],
			),
		restoreConfig,
	);
	assert.equal(result.status, 0, result.stdout);
	assert.match(result.stdout, /^NOTE config entries that other tools keep \(not a failure\):\nconfig: \+ /);
	for (const line of ["+ branch.feat.merge=refs/heads/feat", "+ branch.review-r1.t3-merge-base=main", "+ remote.origin.glab-resolved-head=head"]) assert.equal(result.stdout.includes(`config: ${line}\n`), true, line);
	assert.equal(result.stdout.split("\n").filter((line) => line.startsWith("config: + ")).length, 9);
	assert.match(result.stdout, /UNCHANGED head /);
});

test("every other config entry fails, and a command it names does not run during the check", () => {
	const fails = (settings, pattern) => {
		const result = during(() => withConfig(...settings), restoreConfig);
		assert.equal(result.status, 1, result.stdout);
		assert.match(result.stdout, /CHANGED git control files\n/);
		assert.match(result.stdout, pattern);
	};
	fails([["core.fsmonitor", `touch ${join(tmp, "pwned")}`]], /config: entries of core\.fsmonitor differ/);
	assert.equal(existsSync(join(tmp, "pwned")), false);
	fails([["core.hooksPath", "/tmp/elsewhere"]], /config: entries of core\.hookspath differ/);
	fails([["alias.status", "!sh -c true"]], /config: entries of alias\.status differ/);
	fails([["include.path", "/tmp/other.config"]], /config: entries of include\.path differ/);
	// An existing branch pointed at another remote is a change of value, not new tracking.
	fails([["branch.main.remote", "elsewhere"]], /config: entries of branch\.main\.remote differ/);
	// glab's note holds "base" or "head"; anything else could name another project.
	fails([["remote.origin.glab-resolved", "other/project"]], /config: entries of remote\.origin\.glab-resolved differ/);
	// A failure names the key and keeps both values out of the transcript: a remote url can hold a credential.
	const url = during(() => withConfig(["remote.origin.url", "https://user:secret@example.invalid/other/repo.git"]), restoreConfig);
	assert.match(url.stdout, /config: entries of remote\.origin\.url differ\n/);
	assert.doesNotMatch(url.stdout, /example\.invalid|secret/);
});

test("a second value, a swapped order, a bare key made empty, and an unreadable config fail", () => {
	const config = join(repo, ".git/config");
	const rewritten = (edit) =>
		during(
			() => {
				copyFileSync(config, join(tmp, "config.bak"));
				edit();
			},
			restoreConfig,
		);
	// git reads the last value, so a second one changes where an existing branch pushes.
	const second = rewritten(() => git(repo, "config", "--add", "branch.main.remote", "elsewhere"));
	assert.match(second.stdout, /config: entries of branch\.main\.remote differ/);
	// With two urls, git fetches from the first.
	git(repo, "config", "--add", "remote.origin.url", "https://example.invalid/mirror/repo.git");
	appendFileSync(config, "[probe]\n\tflag\n");
	writeFileSync(snapshotFile, run("snapshot", repo).stdout);
	const swapped = rewritten(() => {
		git(repo, "config", "--unset-all", "remote.origin.url");
		git(repo, "config", "--add", "remote.origin.url", "https://example.invalid/mirror/repo.git");
		git(repo, "config", "--add", "remote.origin.url", "https://example.invalid/owner/repo.git");
	});
	assert.match(swapped.stdout, /config: entries of remote\.origin\.url differ/);
	// `flag` alone reads as true, `flag =` as false.
	const emptied = rewritten(() => writeFileSync(config, readFileSync(config, "utf8").replace("\tflag\n", "\tflag =\n")));
	assert.match(emptied.stdout, /config: entries of probe\.flag differ/);
	const broken = rewritten(() => appendFileSync(config, "[unterminated\n"));
	assert.equal(broken.stdout, "CHANGED git cannot read this worktree's repository\n");
	// Two values that differ only in bytes that are not UTF-8 are different values.
	git(repo, "config", "probe.path", "x");
	const bytes = (hex) => writeFileSync(config, Buffer.concat([readFileSync(config).subarray(0, readFileSync(config).lastIndexOf("path = ")), Buffer.from("path = "), Buffer.from(hex, "hex"), Buffer.from("\n")]));
	bytes("ff");
	writeFileSync(snapshotFile, run("snapshot", repo).stdout);
	const rebyted = rewritten(() => bytes("fe"));
	assert.match(rebyted.stdout, /config: entries of probe\.path differ/);
	// A note is printed as the text it is.
	const named = rewritten(() => git(repo, "config", "branch.리뷰.t3-merge-base", "main"));
	assert.equal(named.stdout.includes("config: + branch.리뷰.t3-merge-base=main\n"), true, named.stdout);
	const renamed = rewritten(() => git(repo, "config", "remote.리뷰.url", "https://example.invalid/x.git"));
	assert.equal(renamed.stdout.includes("config: entries of remote.리뷰.url differ\n"), true, renamed.stdout);
	for (const result of [second, swapped, emptied, broken, rebyted]) assert.equal(result.status, 1, result.stdout);
	assert.equal(check().status, 0);
});

test("a hook, a per-worktree config, or a redirected .git fails", () => {
	const hook = join(repo, ".git/hooks/post-checkout");
	const linked = join(repo, ".git/hooks/pre-commit");
	const perWorktree = join(repo, ".git/worktrees/child/config.worktree");
	const results = [
		during(() => writeFileSync(hook, "#!/bin/sh\n"), () => rmSync(hook)),
		during(() => symlinkSync("/bin/true", linked), () => rmSync(linked)),
		during(() => writeFileSync(perWorktree, "[core]\n\tfsmonitor = x\n"), () => rmSync(perWorktree)),
		during(
			() => {
				copyFileSync(join(wt, ".git"), join(tmp, "dotgit.bak"));
				git(tmp, "init", "-q", join(tmp, "other"));
				git(join(tmp, "other"), "commit", "-q", "--allow-empty", "-m", "o");
				writeFileSync(join(wt, ".git"), `gitdir: ${join(tmp, "other/.git")}\n`);
			},
			() => copyFileSync(join(tmp, "dotgit.bak"), join(wt, ".git")),
		),
	];
	for (const result of results) {
		assert.equal(result.status, 1, result.stdout);
		assert.match(result.stdout, /CHANGED git control files\n/);
	}
	assert.match(results[2].stdout, /worktrees\/child\/config\.worktree: absent -> sha256 /);
	// A per-worktree config fails whatever it holds, a note included.
	const noted = during(() => writeFileSync(perWorktree, "[branch \"child\"]\n\tt3-merge-base = main\n"), () => rmSync(perWorktree));
	assert.equal(noted.status, 1, noted.stdout);
	assert.match(results[3].stdout, /\ncommon-dir .* -> .*other\/\.git\n/);
});

test("another branch that moved is reported and does not fail", () => {
	const result = during(() => git(repo, "commit", "-q", "--allow-empty", "-m", "other"), () => git(repo, "reset", "-q", "--hard", base));
	assert.equal(result.status, 0, result.stdout);
	assert.match(result.stdout, /^NOTE refs moved /);
});

test("a missing snapshot or a wrong argument count exits 2", () => {
	assert.equal(run("check", wt, base).status, 2);
	assert.equal(run("check", wt, base, join(tmp, "nope")).status, 2);
	assert.equal(run("snapshot").status, 2);
});

test("notes come and go in any number; everything else must keep its entries and their order", () => {
	const fetch = ["remote.origin.fetch", "+refs/heads/*:refs/remotes/origin/*"];
	assert.deepEqual(configChanges([fetch], [fetch, fetch]).failures, ["entries of remote.origin.fetch differ"]);
	assert.deepEqual(configChanges([["a.x", "1"], ["b.y", "2"]], [["b.y", "2"], ["a.x", "1"]]).failures, ["the order of the entries differs"]);
	assert.deepEqual(configChanges([["branch.x.t3-merge-base", "main"], ["remote.origin.glab-resolved", "base"], ["branch.x.remote", "origin"], fetch], [fetch, ["branch.y.gh-merge-base", "main"]]), {
		notes: ["- branch.x.t3-merge-base=main", "- remote.origin.glab-resolved=base", "- branch.x.remote=origin", "+ branch.y.gh-merge-base=main"],
		failures: [],
	});
	// Removing a glab note that named a project is not a note, and neither is tracking that both sides have.
	assert.deepEqual(configChanges([["remote.origin.glab-resolved", "other/project"]], []).failures, ["entries of remote.origin.glab-resolved differ"]);
	assert.deepEqual(configChanges([["branch.x.remote", "origin"]], [["branch.x.remote", "origin"], ["branch.x.remote", "fork"]]).failures, ["entries of branch.x.remote differ"]);
	assert.deepEqual(configChanges([["core.flag", null]], [["core.flag", ""]]).failures, ["entries of core.flag differ"]);
});

function makeCleanupFixture(defaultBranch = "main", { setOriginHead = true, withBareOrigin = true } = {}) {
	const dir = mkdtempSync(join(tmpdir(), "tree-cleanup-"));
	const mainRepo = join(dir, "repo");
	git(dir, "init", "-q", "-b", defaultBranch, mainRepo);
	writeFileSync(join(mainRepo, "a"), "a\n");
	git(mainRepo, "add", "-A");
	git(mainRepo, "commit", "-qm", "base");
	const head = git(mainRepo, "rev-parse", "HEAD");
	if (withBareOrigin) {
		const bare = join(dir, "origin.git");
		git(dir, "init", "-q", "--bare", "-b", defaultBranch, bare);
		git(mainRepo, "remote", "add", "origin", bare);
		git(mainRepo, "push", "-q", "-u", "origin", defaultBranch);
		if (setOriginHead) {
			git(mainRepo, "symbolic-ref", "refs/remotes/origin/HEAD", `refs/remotes/origin/${defaultBranch}`);
		}
	}
	const addT3 = (id8, branch, start = head, parentDir = dir) => {
		const wtDir = join(parentDir, `${id8}-0123456789abcdef`);
		git(mainRepo, "worktree", "add", "-q", wtDir, "-b", id8, start);
		git(mainRepo, "branch", "-m", id8, branch);
		git(mainRepo, "config", "--local", `branch.${branch}.t3-merge-base`, defaultBranch);
		return wtDir;
	};
	return { dir, mainRepo, head, addT3 };
}

test("cleanup verifies unchanged, resolves relative paths canonically, and removes a T3 linked worktree and its unmoved branch", () => {
	const fx = makeCleanupFixture();
	try {
		const cleanWt = fx.addT3("a1b2c3d4", "rev-clean");
		// S1: put a second linked worktree inside `mainRepo` with the same basename to ensure relative path
		// from caller cwd removes ONLY caller's verified worktree, never mainRepo's sibling.
		const decoyWt = join(fx.mainRepo, "a1b2c3d4-0123456789abcdef");
		writeFileSync(join(fx.mainRepo, ".git/info/exclude"), "a1b2c3d4-0123456789abcdef/\n");
		git(fx.mainRepo, "worktree", "add", "-q", decoyWt, "-b", "decoy-branch", fx.head);
		const snap = join(fx.dir, "before-clean.json");
		writeFileSync(snap, run("snapshot", fx.mainRepo).stdout);
		const res = spawnSync(process.execPath, [SCRIPT, "cleanup", "./a1b2c3d4-0123456789abcdef", fx.head, snap], { cwd: fx.dir, encoding: "utf8", env });
		assert.equal(res.status, 0, res.stdout + res.stderr);
		assert.match(res.stdout, /UNCHANGED head /);
		assert.match(res.stdout, /CLEANED worktree .* \(branch rev-clean, nested 0\)/);
		assert.equal(existsSync(cleanWt), false);
		assert.equal(git(fx.mainRepo, "branch", "--list", "rev-clean"), "");
		assert.equal(existsSync(decoyWt), true, "sibling worktree inside main repo must stay untouched");
		assert.equal(git(fx.mainRepo, "for-each-ref", "--format=%(refname:short)", "refs/heads/decoy-branch"), "decoy-branch");
	} finally {
		rmSync(fx.dir, { recursive: true, force: true });
	}
});

test("cleanup removes nested T3 child worktrees in postorder and refuses when nested child is dirty, deep repo, or non-T3", async () => {
	const fx = makeCleanupFixture();
	const childFx = makeCleanupFixture();
	try {
		const id8 = "b2c3d4e5";
		const parentWt = fx.addT3(id8, "rev-nested");
		writeFileSync(join(fx.mainRepo, ".git/info/exclude"), "sub-repo/\ndeps/\n");
		const nestedChild = join(parentWt, "sub-repo");
		git(childFx.mainRepo, "worktree", "add", "-q", nestedChild, "-b", id8, "main");
		git(childFx.mainRepo, "branch", "-m", id8, "rev-nested");
		git(childFx.mainRepo, "config", "--local", "branch.rev-nested.t3-merge-base", "main");

		// Dirty nested child blocks cleanup.
		writeFileSync(join(nestedChild, "unsaved.txt"), "x\n");
		const snap = join(fx.dir, "before-nested.json");
		writeFileSync(snap, run("snapshot", fx.mainRepo).stdout);
		const refusedDirty = run("cleanup", parentWt, fx.head, snap);
		assert.equal(refusedDirty.status, 1, refusedDirty.stdout);
		assert.match(refusedDirty.stdout, /REFUSED cleanup: nested worktree \(sub-repo\) has modified or untracked files/);
		assert.equal(existsSync(parentWt), true);
		rmSync(join(nestedChild, "unsaved.txt"));

		// S2: deep ignored independent repo under deps/cache/child blocks cleanup.
		const deepRepo = join(parentWt, "deps", "cache", "child");
		mkdirSync(deepRepo, { recursive: true });
		git(deepRepo, "init", "-q");
		const refusedDeep = run("cleanup", parentWt, fx.head, snap);
		assert.equal(refusedDeep.status, 1, refusedDeep.stdout);
		assert.match(refusedDeep.stdout, /REFUSED cleanup: contains a nested git repository \(deps\/cache\/child\)/);
		rmSync(join(parentWt, "deps"), { recursive: true, force: true });

		// S2: ignored bare repository under deps/cache/bare.git (including symlinked objects/) blocks cleanup.
		const { renameSync } = await import("node:fs");
		const deepBare = join(parentWt, "deps", "cache", "bare.git");
		mkdirSync(deepBare, { recursive: true });
		git(deepBare, "init", "-q", "--bare");
		const refusedBare = run("cleanup", parentWt, fx.head, snap);
		assert.equal(refusedBare.status, 1, refusedBare.stdout);
		assert.match(refusedBare.stdout, /REFUSED cleanup: contains a nested bare git repository \(deps\/cache\/bare\.git\)/);
		assert.equal(existsSync(deepBare), true);
		const extObj = join(fx.dir, "ext-bare-objects");
		renameSync(join(deepBare, "objects"), extObj);
		symlinkSync(extObj, join(deepBare, "objects"));
		const refusedBareLink = run("cleanup", parentWt, fx.head, snap);
		assert.equal(refusedBareLink.status, 1, refusedBareLink.stdout);
		assert.match(refusedBareLink.stdout, /REFUSED cleanup: contains a nested bare git repository \(deps\/cache\/bare\.git\)/);
		assert.equal(existsSync(deepBare), true);
		rmSync(join(parentWt, "deps"), { recursive: true, force: true });
		rmSync(extObj, { recursive: true, force: true });

		// Clean nested T3 child: cleanup removes child first, then parent, leaving zero prunable entries.
		const cleaned = run("cleanup", parentWt, fx.head, snap);
		assert.equal(cleaned.status, 0, cleaned.stdout + cleaned.stderr);
		assert.match(cleaned.stdout, /CLEANED worktree .* \(branch rev-nested, nested 1\)/);
		assert.equal(existsSync(parentWt), false);
		assert.equal(git(fx.mainRepo, "branch", "--list", "rev-nested"), "");
		assert.equal(git(childFx.mainRepo, "branch", "--list", "rev-nested"), "");
		assert.doesNotMatch(git(childFx.mainRepo, "worktree", "list", "--porcelain"), /prunable/);
	} finally {
		rmSync(fx.dir, { recursive: true, force: true });
		rmSync(childFx.dir, { recursive: true, force: true });
	}
});

test("cleanup refuses main, locked, dirty, detached, non-T3, default-unknown/trunk, and assume-unchanged/skip-worktree worktrees", () => {
	const fx = makeCleanupFixture();
	const trunkFx = makeCleanupFixture("trunk", { setOriginHead: false, withBareOrigin: false });
	try {
		const snap = join(fx.dir, "before.json");
		writeFileSync(snap, run("snapshot", fx.mainRepo).stdout);

		// Main worktree refused.
		const mainRes = run("cleanup", fx.mainRepo, fx.head, snap);
		assert.equal(mainRes.status, 1);
		assert.match(mainRes.stdout, /REFUSED cleanup: refusing to remove the main worktree/);

		// S3: detached worktree (even after commit + reset back to base) refused.
		const detachedWt = join(fx.dir, "c3d4e5f6-0123456789abcdef");
		git(fx.mainRepo, "worktree", "add", "-q", "--detach", detachedWt, fx.head);
		git(detachedWt, "commit", "-q", "--allow-empty", "-m", "secret");
		git(detachedWt, "reset", "-q", "--hard", fx.head);
		writeFileSync(snap, run("snapshot", fx.mainRepo).stdout);
		const detachedRes = run("cleanup", detachedWt, fx.head, snap);
		assert.equal(detachedRes.status, 1, detachedRes.stdout);
		assert.match(detachedRes.stdout, /REFUSED cleanup: worktree is detached/);
		assert.equal(existsSync(detachedWt), true);

		// S5: manual non-T3 branch refused.
		const manualWt = join(fx.dir, "manual-wt");
		git(fx.mainRepo, "worktree", "add", "-q", manualWt, "-b", "manual-branch", fx.head);
		writeFileSync(snap, run("snapshot", fx.mainRepo).stdout);
		const manualRes = run("cleanup", manualWt, fx.head, snap);
		assert.equal(manualRes.status, 1, manualRes.stdout);
		assert.match(manualRes.stdout, /REFUSED cleanup: .*lacks T3 lifecycle proof/);
		assert.equal(existsSync(manualWt), true);

		// S6: repo with default branch `trunk` and no origin/HEAD refuses deletion when default cannot be established.
		git(trunkFx.mainRepo, "checkout", "-q", "-b", "other");
		const trunkWt = join(trunkFx.dir, "d4e5f601-0123456789abcdef");
		git(trunkFx.mainRepo, "worktree", "add", "-q", trunkWt, "trunk");
		git(trunkFx.mainRepo, "config", "--local", "branch.trunk.t3-merge-base", "trunk");
		const trunkSnap = join(trunkFx.dir, "before-trunk.json");
		writeFileSync(trunkSnap, run("snapshot", trunkFx.mainRepo).stdout);
		const trunkRes = run("cleanup", trunkWt, trunkFx.head, trunkSnap);
		assert.equal(trunkRes.status, 1, trunkRes.stdout);
		assert.match(trunkRes.stdout, /REFUSED cleanup: default branch cannot be established/);
		assert.equal(existsSync(trunkWt), true);

		// S6: stale local origin/HEAD pointing to `main` after remote switched default to `trunk` still refuses deleting `trunk`.
		const switchedFx = makeCleanupFixture("main", { setOriginHead: true, withBareOrigin: true });
		try {
			const switchedWt = switchedFx.addT3("778899aa", "trunk");
			git(switchedFx.mainRepo, "push", "-q", "origin", "trunk");
			git(join(switchedFx.dir, "origin.git"), "symbolic-ref", "HEAD", "refs/heads/trunk");
			// Local refs/remotes/origin/HEAD still says main!
			assert.equal(git(switchedFx.mainRepo, "symbolic-ref", "refs/remotes/origin/HEAD"), "refs/remotes/origin/main");
			const swSnap = join(switchedFx.dir, "before-switched.json");
			writeFileSync(swSnap, run("snapshot", switchedFx.mainRepo).stdout);
			const swRes = run("cleanup", switchedWt, switchedFx.head, swSnap);
			assert.equal(swRes.status, 1, swRes.stdout);
			assert.match(swRes.stdout, /REFUSED cleanup: refusing to remove default branch trunk/);
			assert.equal(existsSync(switchedWt), true);
		} finally {
			rmSync(switchedFx.dir, { recursive: true, force: true });
		}

		// Locked, dirty, and S10 (assume-unchanged & skip-worktree) on a T3 worktree.
		const t3Wt = fx.addT3("e5f60102", "rev-guards");
		writeFileSync(snap, run("snapshot", fx.mainRepo).stdout);

		git(fx.mainRepo, "worktree", "lock", t3Wt);
		const lockedRes = run("cleanup", t3Wt, fx.head, snap);
		assert.equal(lockedRes.status, 1);
		assert.match(lockedRes.stdout, /REFUSED cleanup: worktree is locked/);
		git(fx.mainRepo, "worktree", "unlock", t3Wt);

		writeFileSync(join(t3Wt, "stray.txt"), "x");
		const dirtyRes = run("cleanup", t3Wt, fx.head, snap);
		assert.equal(dirtyRes.status, 1);
		assert.match(dirtyRes.stdout, /^CHANGED working tree/);
		rmSync(join(t3Wt, "stray.txt"));

		// S10: assume-unchanged hidden edit fails check and refuses cleanup.
		git(t3Wt, "update-index", "--assume-unchanged", "a");
		writeFileSync(join(t3Wt, "a"), "hidden-edit\n");
		const assumeRes = run("cleanup", t3Wt, fx.head, snap);
		assert.equal(assumeRes.status, 1, assumeRes.stdout);
		assert.match(assumeRes.stdout, /^CHANGED working tree index flags/);
		assert.equal(existsSync(t3Wt), true);
		git(t3Wt, "update-index", "--no-assume-unchanged", "a");
		git(t3Wt, "checkout", "--", "a");

		// S10: skip-worktree hidden edit fails check and refuses cleanup.
		git(t3Wt, "update-index", "--skip-worktree", "a");
		writeFileSync(join(t3Wt, "a"), "skip-edit\n");
		const skipRes = run("cleanup", t3Wt, fx.head, snap);
		assert.equal(skipRes.status, 1, skipRes.stdout);
		assert.match(skipRes.stdout, /^CHANGED working tree index flags/);
		assert.equal(existsSync(t3Wt), true);
		git(t3Wt, "update-index", "--no-skip-worktree", "a");
		git(t3Wt, "checkout", "--", "a");

		// Clean T3 worktree removes cleanly once all guards clear.
		assert.equal(run("cleanup", t3Wt, fx.head, snap).status, 0);
		assert.equal(existsSync(t3Wt), false);
	} finally {
		rmSync(fx.dir, { recursive: true, force: true });
		rmSync(trunkFx.dir, { recursive: true, force: true });
	}
});
