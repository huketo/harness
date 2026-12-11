# Harness

[English](README.md) · [한국어](README.ko.md)

Version-controlled setup for coding agents on a [T3 Code](https://github.com/pingdotgg/t3code) workstation: shared skills, a merge guard, and credential guardrails for Claude Code, Codex CLI, and Antigravity CLI (`agy`).

> [!WARNING]
> This is one person's workstation setup, published as a showcase. Installing it links into your agent configuration and merges permission rules into your settings. Run `mise run plan` and read [the installation guide](docs/guides/installation.md) before `mise run install`.

![Terminal running mise run plan against an empty home directory, with the per-skill links filtered out: it lists the directories, Codex rules, and plugin installs it would make, then writes nothing](docs/media/plan.gif)

## Install

Requires Linux or WSL2 with [mise](https://mise.jdx.dev), and T3 Code, Claude Code, Codex CLI, and `agy` installed and signed in separately.

```bash
git clone https://github.com/huketo/harness.git
cd harness
mise trust && mise install
mise run plan      # prints the planned changes, writes nothing
```

Read the plan, then apply it:

```bash
mise run install
```

Running install again on an unchanged checkout changes nothing. Start new agent sessions afterwards. To take less:

- Skills only: `node scripts/install.ts --skills-only --apply`
- Only the `hstack` plugin (merge guard and read-only reviewer) in Claude Code: `claude plugin install hstack --marketplace huketo/harness`

Links are live, and there is no uninstaller. Permission rules are not a sandbox. [Installation](docs/guides/installation.md) covers updates, conflicts, and manual rollback.

## How it fits together

The installer links files from this checkout into each agent's configuration, so editing the checkout changes what the agents load.

```mermaid
flowchart LR
  skills["skills/"] --> shared["~/.agents/skills"]
  shared --> codex["Codex CLI"]
  shared --> claude["Claude Code<br/>~/.claude/skills"]
  shared --> agy["agy<br/>~/.gemini/config/skills"]
  rules["codex/harness.rules<br/>plugin/rules/common.md"] --> codex
  deny[".rulesync/"] -- "deny rules merged" --> settings["Claude Code and agy settings"]
  plugin["plugin/ (hstack)"] -- "merge guard, reviewer agent" --> claude
  plugin --> agy
```

## Use

Agents run as T3 Code threads. Some entry points:

| Work | Skills |
| --- | --- |
| Split, review, and hand off work in T3 | [`t3-orchestrate`](skills/t3-orchestrate/), [`review-loop`](skills/review-loop/), [`council`](skills/council/), [`t3-handoff`](skills/t3-handoff/) |
| GitLab MRs and GitHub PRs | [`file-mr`](skills/file-mr/), [`babysit-mr`](skills/babysit-mr/), [`takeover`](skills/takeover/), [`full-send`](skills/full-send/), [`full-stop`](skills/full-stop/) |
| Turn mistakes into checks | [`correct`](skills/correct/), [`codebase-design`](skills/codebase-design/), [`verify-init`](skills/verify-init/), [`formal-verify`](skills/formal-verify/) |
| Decide what to build | [`brainstorming`](skills/brainstorming/), [`akinator`](skills/akinator/), [`pm`](skills/pm/), [`prototype`](skills/prototype/) |
| Interfaces, documents, and media | [`awesome-interface`](skills/awesome-interface/), [`writing-for-humans`](skills/writing-for-humans/), [`diagram-design`](skills/diagram-design/), [`make-readme`](skills/make-readme/), [`make-video`](skills/make-video/), [`yt-research`](skills/yt-research/) |

Every skill is a directory under [`skills/`](skills/); [`harness-flow`](skills/harness-flow/) reads a repository and names the next skill to use. [Usage](docs/guides/usage.md) (Korean) explains each workflow, and [docs](docs/index.md) lists the rest.

## Repository layout

| Path | Contents |
| --- | --- |
| [`skills/`](skills/) | Repository-owned and adopted skills |
| [`plugin/`](plugin/) | The `hstack` plugin for Claude Code and `agy`; the repository root is its marketplace |
| [`scripts/`](scripts/) | Installer, updater, and repository checks behind `mise run` |
| [`codex/`](codex/) | Read-only Codex reviewer and execpolicy rules |
| [`t3/`](t3/) | Guard for T3 Code scheduled tasks and the guarded host sync |
| [`archived/`](archived/) | Retired sources; nothing installs or runs them |

## License

[MIT](LICENSE). Adopted components keep their own notices; [adopted-skills.json](third-party/adopted-skills.json) records their origin. This repository accepts no issues, pull requests, or support requests; you may fork it under the license. See [CONTRIBUTING.md](CONTRIBUTING.md).

Coding agents start at [AGENTS.md](AGENTS.md). The language switch and quick-start layout take structural inspiration from [oh-my-hermes](https://github.com/rlaope/oh-my-hermes).
