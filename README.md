# Harness

[English](README.md) · [한국어](README.ko.md)

**A version-controlled personal workstation setup for coding agents: shared skills, T3 Code integration, guardrails, and guarded automation.**

Harness configures an existing [T3 Code](https://github.com/pingdotgg/t3code) workstation whose agents run as threads on Claude Code, Codex CLI, and Antigravity CLI (`agy`). It is a personal configuration and extension showcase, not a standalone agent, a hosted service, or a replacement for those tools. [Herdr](https://github.com/herdrdev/herdr) stays only as a plain terminal multiplexer for terminal work a person watches. Retired Herdr agent-runtime, Oh My Pi, and benchmark sources are frozen in [`archived/`](archived/); nothing installs or runs them.

[Installation](docs/guides/installation.md) · [Documentation](docs/index.md) · [Usage](docs/guides/usage.md) · [Reuse policy](CONTRIBUTING.md) · [MIT License](LICENSE)

## What it adds

| Capability | What you get |
| --- | --- |
| Shared skills | Repository-owned instructions linked into Claude Code, Codex, and AGY, with retained notices for adopted material. |
| UI design workflows | Four focused skills for interface design/review, image-to-web implementation, UI/brand reference-image generation, and optional design-system documentation; no mandatory image or document pipeline. `make-font` builds a font only on one OFL-1.1 variable font the person approves, fitted to measured references, Hangul included; `make-logo` measures proportions from reference logos and checks its marks' distance from them, and traces only a source file the person has stated rights in. Both run their scripts with `uv` (make-font declares Python 3.12, make-logo Python 3.10 or later; the gate tests run on 3.12), and trademark review and legal judgment of their output stay with a person. See [usage](docs/guides/usage.md). |
| T3 Code path | `t3-orchestrate`, `review-loop`, and `council` delegate through T3's orchestration tools; `t3-handoff` continues the work in a new thread from a handoff document; [T3 human-in-the-loop rules](docs/agents/hitl.md) route questions through the thread; `codex/review.ts` runs an independent review in Codex's read-only sandbox outside T3 (inside T3 the Codex reviewer is a `delegate_task` child); `t3/scheduled/guard.mjs` adds timeouts and run limits to scheduled tasks. |
| Watched terminal work | `t3-terminal` opens Herdr workspaces, tabs, and panes for dev servers, interactive prompts, REPLs, ssh, and TUIs that a person must watch or step into. It is not a substitute for background processes. |
| Interactive visuals | `t3-show` builds explorable views inside the thread with `html_render`: codebase maps, algorithm steppers, assumption-driven simulations such as GTM metrics, and data exploration. Each page is grounded in code read or numbers computed in the shell, self-checks against them, and is driven through its interactions in `html_preview` before it is shown. |
| MR lifecycle and work modes | GitLab MR and GitHub PR skills adapted from tstack (`file-mr`, `babysit-mr`, `leaving-mr-comments`, `takeover`, `modernize`) and the user-selected `full-send`/`full-stop` modes. A merge-guard hook in the `hstack` plugin for Claude Code and AGY, and `codex/harness.rules` for Codex, block merges the mode does not allow; `full-send` merges only in repositories you list in an allowlist that also hold a CI definition and a `verify-*` skill. See [AGENT-CONFIG](docs/AGENT-CONFIG.md). |
| Corrections as repository structure | `repo-bootstrap` installs a default stack with boundary rules that fail a wrong import, `codebase-design` sketches a shape and names what enforces it, `correct` turns a mistake made twice into a type, lint, or test, `verify-init` generates a repository's own verification skill and feature map, `formal-verify` checks properties with model checkers, code verifiers, or generated inputs and keeps them synced against code drift, and `hard-oracle` pairs extreme structural goals (10x–100x speedup, 50% lossless deletion, counterexample hunting, noise reduction) with falsifiable oracles, immutable boundaries, a read-only diagnosis gate, and honest lower-bound stops. `make-skill` applies the same order to skills: a check or a tool before prose, a known method before an invented one, and cases run without the skill before it is written. They apply to existing repositories as well, and `harness-flow` reads what a repository already has and names the next skill. Adapted in part from pstack. See [usage](docs/guides/usage.md). |
| Deciding what to build | `brainstorming` spreads ideas across different angles and lets the person react, `akinator` narrows what the person wants one yes-or-no question at a time and records what it assumed, and `prototype` builds a product-like prototype to try. `pm` owns the product content: it finds the risky assumptions, decides what to check first, ties market, user, pricing, analytics, and operational facts to files or cited sources, builds product strategy, startup/business-model canvases, 6-part JTBD value propositions, pricing/monetization plans with migration and experiments, and product metrics dashboards with North Star, input/health/counter-metrics, and Green/Yellow/Red alert thresholds, writes PRDs with measurable success results and marked assumptions, runs pre-launch risk reviews, maps customer journeys and Mom Test interview scripts, sizes markets (TAM/SAM/SOM) and compares direct and indirect competitors, analyzes or designs A/B tests (SRM, power/MDE, guardrails, ship/extend/stop/investigate) and right-censored cohort retention with follow-up research plans, drafts equal-weight quarterly OKR candidates linked to North Star and health metrics, triages feature requests into customer problems and outcome-focused roadmaps, and plans capacity-buffered sprints (with DoR/DoD), retrospectives, and Power × Interest stakeholder maps with RACI and conflict alignment, handing ideation to `brainstorming`, preference questions to `akinator`, external primary-source checks to `research`, meeting minutes to `writing-for-humans`, and external launch/release copy to `marketing`. Each works alone; `harness-flow` names the order. |
| Personal operations | Cost audits over Claude Code and Codex sessions, and guarded host synchronization. These are not hosted services. |

## Recommended environment

The maintained showcase target is **Linux or WSL2 with [mise](https://mise.jdx.dev)**. `mise.toml` pins Node.js 24 and [rulesync](https://github.com/dyoshikawa/rulesync); every script runs on that Node, and Python 3 runs the cost-audit analyzer and skill collectors. Install and authenticate T3 Code, Claude Code, Codex CLI, and AGY separately. Native Windows and macOS are not maintained installation targets. Future agent CLI, Node, or rulesync releases must be reviewed rather than assumed compatible.

```bash
git clone https://github.com/huketo/harness.git
cd harness
mise trust && mise install
mise run plan
```

Review the [installation guide](docs/guides/installation.md), the source, and the proposed workstation changes before proceeding.

```bash
mise run install
```

**Installation changes your workstation:** it links shared skills and the Codex execpolicy file, backs up an eligible existing file before replacing it with a link, merges credential-read deny rules into the Claude Code and AGY settings files through rulesync without dropping any existing setting, and installs the `hstack` plugin into Claude Code (from this repository's marketplace, with auto-update) and AGY when they are on `PATH`. A foreign or unexpected entry remains a conflict and is not removed; `mise run plan` reports the plan without mutating anything. Running install again on an unchanged checkout changes nothing. Start new agent sessions afterwards so they load the current skills. AGY settings and T3 scheduled tasks are not restored by the installer.

On a shared workstation, `node scripts/install.ts --skills-only --apply` links only skills and leaves tool configuration unchanged. Keep the clone at a stable path; `mise run update` fast-forwards a clean `main` clone and reinstalls. Review updates first because installed links are live. See [installation and update boundaries](docs/guides/installation.md).

To take only the merge guard and read-only reviewer into Claude Code, without the skills or settings changes, install the plugin from this repository's marketplace in Claude Code: `/plugin install hstack --marketplace huketo/harness`.

## Everyday use

Agents run as T3 Code threads. In a thread, `t3-orchestrate` splits independent work across worktree children, `review-loop` and `council` run read-only reviews by other model families, and the MR skills (`file-mr`, `babysit-mr`, `takeover`, `modernize`) carry GitLab MRs and GitHub PRs. Questions and approvals go through the thread under the [human-in-the-loop rules](docs/agents/hitl.md).

Send terminal work a person must watch or step into through `t3-terminal`; attach with `herdr` in your own terminal to watch it or type. Run short reads, builds, tests, and background processes with normal tools.

Check the boundary of the Codex reviewer used outside T3 without calling a model:

```bash
node codex/review.ts --cwd <worktree> --inspect-tools
```

See [detailed usage and state boundaries](docs/guides/usage.md) (Korean). Dated measurements live in [FACTS](docs/FACTS.md) and pricing evidence in [PRICING](docs/PRICING.md); they are observations, not performance guarantees.

## Configuration and safety

- **One owner per asset:** hand-maintained assets are symlinked; tool-managed state stays with its owning tool. Distributed snapshots are review examples, not host backup or restore instructions.
- **Credentials stay local:** keep API keys, OAuth state, private calendar URLs, messaging tokens, session logs, and report inputs outside version control. `.gitignore` is not a secret scanner and does not erase history.
- **Review external effects:** T3 schedule activation, messages, plugin updates, remote writes, merges, and Git publication require deliberate owner action. The merge guard is a guardrail against accidental merges, not an authorization system. No distributed snapshot should be activated unchanged.
- **No sandbox claim:** permission policies and file-tool deny rules do not isolate arbitrary shell access. Treat permissive workstation settings as personal risk choices, not security defaults.
- **Live links matter:** editing or updating this checkout changes installed assets immediately. There is no automated uninstaller; [manual rollback boundaries](docs/guides/installation.md#updating-and-undoing) explain what link removal does not undo.

## Find your way around

| Path | Purpose |
| --- | --- |
| [`skills/`](skills/) | Personal skills and adopted skills with retained notices. |
| [`plugin/`](plugin/) | The `hstack` plugin for Claude Code and AGY: merge guard, read-only reviewer agent, common rules (`plugin/rules/common.md`) and AGY rules, builder, and plugin installer. The repository root is its marketplace. |
| [`scripts/`](scripts/) and [`.rulesync/`](.rulesync/) | The installer, updater, and rulesync wrapper behind `mise run`, and the credential deny rules it applies. |
| [`codex/`](codex/) | Read-only Codex reviewer and the execpolicy rules that make Codex ask before merging. |
| [`t3/`](t3/) | Guard for T3 Code scheduled tasks and the guarded host sync; the distributed job list is empty. |
| [`agy/`](agy/) | An example AGY settings snapshot. |
| [`third-party/`](third-party/) | External provenance, lock snapshots, and patches. |
| [`docs/`](docs/index.md) | Installation, usage, ownership, evidence, and maintenance guidance. |
| [`archived/`](archived/) | Frozen retired sources (Herdr agent runtime, OMP, benchmark runner); nothing installs, runs, or tests them. |
| `var/` | Ignored local reports and generated state; only `.gitkeep` is tracked. |

## License, reuse, and maintenance

Harness is released under the [MIT License](LICENSE). Third-party and adopted components retain their own copyright notices and license terms; [adopted-skills.json](third-party/adopted-skills.json) records their provenance.

This repository is a personal showcase maintained only for its owner. Bug reports, feature requests, pull requests, other contributions, support requests, and vulnerability reports are not accepted. You may fork, modify, and redistribute the code under the MIT License, but no maintainer service or response is offered. See [CONTRIBUTING.md](CONTRIBUTING.md) for the complete policy.

Coding agents enter through [AGENTS.md](AGENTS.md). The README's language switch, capability overview, quick start, and deeper-documentation layout take structural inspiration from [oh-my-hermes](https://github.com/rlaope/oh-my-hermes); its branding, artwork, implementation, and product claims are not copied.
