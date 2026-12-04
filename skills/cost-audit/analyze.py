#!/usr/bin/env python3
"""Audit Claude Code and Codex CLI for avoidable nominal token spend."""

from __future__ import annotations

import argparse
import bisect
import json
import math
import os
import re
import shlex
import statistics
import subprocess
import sys
import time
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any, Callable

REPO_ROOT = Path(__file__).resolve().parents[2]
FACTS_PATH = REPO_ROOT / "docs" / "FACTS.md"
DEFAULT_OUTPUT_DIR = REPO_ROOT / "var" / "audit"

DEFAULT_CONTEXT_THRESHOLD = 400_000
CACHE_REBUILD_THRESHOLD = 20_000
SHORT_CACHE_TTL_MINUTES = 5
LONG_CACHE_TTL_MINUTES = 60
# Catalog documentation multipliers. These are counterfactual estimates, not bills.
SHORT_CACHE_WRITE_PREMIUM_ESTIMATE = 1.25
LONG_CACHE_WRITE_PREMIUM_ESTIMATE = 2.0
CHARS_PER_TOKEN_ESTIMATE = 4
MARKDOWN_FINDINGS_LIMIT = 10
# Opus 5.5 defaults to `medium`, which the harness uses on purpose, so only the
# levels below it count as low-effort use of an expensive model.
LOW_EFFORT_LEVELS = {"minimal", "low"}
ERROR_STOP_MARKERS = ("error", "abort", "fail", "timeout", "cancel")
NOTICE = (
    "Costs are nominal catalog-price equivalents for subscription accounts, "
    "not actual billed charges."
)

Message = dict[str, Any]
DetectorResult = dict[str, Any]
DocumentRead = tuple[Path, Path, str]


@dataclass
class AuditData:
    messages: list[Message]
    tool_calls: list[dict[str, Any]]
    prices: dict[tuple[str, str], dict[str, Any]]
    start_ms: int
    end_ms: int
    context_threshold: int
    filters: dict[str, Any]
    low_effort_segments: list[dict[str, Any]]
    compactions: list[dict[str, Any]]
    parse_warnings: list[str]


def default_claude_dirs(env: Any, home: Path) -> list[Path]:
    """~/.claude and CLAUDE_CONFIG_DIR, each once and only when it exists; a second account keeps its own logs."""
    candidates = [home / ".claude"]
    if env.get("CLAUDE_CONFIG_DIR"):
        candidates.append(Path(env["CLAUDE_CONFIG_DIR"]).expanduser())
    found: list[Path] = []
    for path in candidates:
        if path.is_dir() and all(path.resolve() != seen.resolve() for seen in found):
            found.append(path)
    return found


def positive_int(value: str) -> int:
    parsed = int(value)
    if parsed <= 0:
        raise argparse.ArgumentTypeError("must be greater than zero")
    return parsed


def utc_iso(timestamp_ms: int) -> str:
    return (
        datetime.fromtimestamp(timestamp_ms / 1000, tz=timezone.utc)
        .isoformat(timespec="seconds")
        .replace("+00:00", "Z")
    )


def parse_timestamp_ms(value: Any) -> int | None:
    if isinstance(value, (int, float)):
        return int(value)
    if not isinstance(value, str) or not value:
        return None
    try:
        return int(datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp() * 1000)
    except ValueError:
        return None


def number(value: Any) -> float:
    return float(value or 0)


def integer(value: Any) -> int:
    return int(value or 0)


def percentile(sorted_values: list[int], fraction: float) -> float:
    if not sorted_values:
        return 0.0
    if len(sorted_values) == 1:
        return float(sorted_values[0])
    position = (len(sorted_values) - 1) * fraction
    lower = math.floor(position)
    upper = math.ceil(position)
    if lower == upper:
        return float(sorted_values[lower])
    weight = position - lower
    return sorted_values[lower] * (1 - weight) + sorted_values[upper] * weight


def distribution(values: list[int]) -> dict[str, float | int]:
    ordered = sorted(values)
    if not ordered:
        return {"mean": 0, "median": 0, "p90": 0, "p99": 0, "max": 0}
    return {
        "mean": round(statistics.fmean(ordered), 2),
        "median": round(statistics.median(ordered), 2),
        "p90": round(percentile(ordered, 0.90), 2),
        "p99": round(percentile(ordered, 0.99), 2),
        "max": ordered[-1],
    }


def context_tokens(row: Message) -> int:
    return (
        integer(row.get("input_tokens"))
        + integer(row.get("cache_read_tokens"))
        + integer(row.get("cache_write_tokens"))
    )


def resolve_session_filter(raw: str | None) -> tuple[str | None, str | None]:
    if not raw:
        return None, None
    expanded = Path(raw).expanduser()
    if "/" in raw or raw.endswith(".jsonl"):
        return "exact", str(expanded.resolve())
    return "contains", raw


def rates_for_row(
    prices: dict[tuple[str, str], dict[str, Any]], row: Message
) -> dict[str, Any] | None:
    return prices.get((str(row.get("source", "")), str(row.get("model", ""))))


def counterfactual_cost(
    prices: dict[tuple[str, str], dict[str, Any]],
    row: Message,
    model: str,
) -> float | None:
    target = dict(row)
    target["model"] = model
    rates = rates_for_row(prices, target)
    if not rates:
        return None
    return (
        integer(row.get("input_tokens")) * number(rates.get("input"))
        + integer(row.get("output_tokens")) * number(rates.get("output"))
        + integer(row.get("cache_read_tokens")) * number(rates.get("cacheRead"))
        + integer(row.get("cache_write_tokens")) * number(rates.get("cacheWrite"))
    ) / 1_000_000


def load_rates(path: Path) -> dict[tuple[str, str], dict[str, Any]]:
    """Convert LiteLLM per-token USD to the detector's per-million rates."""
    document = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(document, dict) and "fetchedAtMs" in document and "document" in document:
        document = document["document"]
    if not isinstance(document, dict):
        raise ValueError("Rates must contain a LiteLLM object")
    fields = {"input": "input_cost_per_token", "output": "output_cost_per_token",
              "cacheRead": "cache_read_input_token_cost",
              "cacheWrite": "cache_creation_input_token_cost"}
    prices = {}
    # Preserve exact IDs; a provider-qualified alias only fills an absent ID.
    for model, value in document.items():
        if isinstance(value, dict) and "input_cost_per_token" in value:
            for source in ("claude", "codex"):
                prices[(source, model)] = {
                    name: number(value.get(field)) * 1_000_000 for name, field in fields.items()
                }
    for (source, model), rates in list(prices.items()):
        prices.setdefault((source, model.rsplit("/", 1)[-1]), rates)
    return prices


def content_chars(value: Any) -> int:
    if isinstance(value, str):
        return len(value)
    if isinstance(value, list):
        return sum(content_chars(item) for item in value)
    if isinstance(value, dict):
        return content_chars(value.get("text", ""))
    return 0


def load_local_source(
    source: str, directories: list[Path], prices: dict, start_ms: int, end_ms: int,
    folder: str | None, session: str | None, *, doc_reads: list[DocumentRead] | None = None,
) -> tuple[list[Message], list[dict], list[dict], list[str]]:
    messages, tools, compactions, warnings = [], [], [], []
    pattern = "projects/**/*.jsonl" if source == "claude" else "sessions/**/rollout-*.jsonl"
    paths = sorted({path.resolve() for directory in directories for path in directory.glob(pattern)})
    if not paths:
        warnings.append(f"{source}: no local session logs found")
    seen_claude = set()
    seen_read_calls = set()
    session_mode, session_value = resolve_session_filter(session)
    unpriced = set()
    for path in paths:
        if session_mode == "exact" and str(path) != session_value:
            continue
        if session_mode == "contains" and session_value not in str(path):
            continue
        cwd, model, effort = "", "unknown", None
        agent = "subagent" if "subagents" in path.parts else "main"
        calls, requests = {}, {}
        file_tools, file_compactions = [], []
        last_usage_key = None
        last_timestamp = None
        pending_compact_boundary = False
        try:
            with path.open(encoding="utf-8") as handle:
                for line_number, line in enumerate(handle, 1):
                    try:
                        entry = json.loads(line)
                        if not isinstance(entry, dict):
                            raise ValueError("expected object")
                    except (ValueError, TypeError):
                        warnings.append(f"{source}: invalid JSON object at line {line_number}; skipped")
                        continue
                    kind = entry.get("type")
                    timestamp = parse_timestamp_ms(entry.get("timestamp"))
                    last_timestamp = timestamp if timestamp is not None else last_timestamp
                    payload = (entry.get("payload") or {}) if source == "codex" else entry
                    if not isinstance(payload, dict):
                        continue
                    cwd = payload.get("cwd") or cwd
                    if source == "codex" and kind == "session_meta":
                        origin = payload.get("source")
                        if isinstance(origin, dict) and "subagent" in origin:
                            agent = "subagent"
                    if source == "codex" and kind == "turn_context":
                        model = payload.get("model") or "unknown"
                        effort = payload.get("effort") or payload.get("reasoning_effort")
                        if effort is None and isinstance(payload.get("reasoning"), dict):
                            effort = payload["reasoning"].get("effort")
                    is_summary = kind == "summary" or entry.get("isCompactSummary") is True
                    is_compaction = (
                        source == "claude" and (entry.get("subtype") == "compact_boundary" or is_summary)
                    ) or (source == "codex" and (
                        kind in ("compacted", "compaction") or payload.get("type") in ("context_compacted", "compaction")
                    ))
                    if doc_reads is None and is_compaction and last_timestamp is not None:
                        if source == "claude":
                            if is_summary and pending_compact_boundary:
                                continue
                            pending_compact_boundary = entry.get("subtype") == "compact_boundary"
                        metadata = entry.get("compactMetadata") or {}
                        event = {"source": source, "session_file": str(path),
                                 "timestamp_ms": last_timestamp, "timestamp": utc_iso(last_timestamp),
                                 "tokens_before": integer(metadata.get("preTokens") or payload.get("tokens_before")),
                                 "entry_id": entry.get("uuid"), "folder": cwd}
                        # A summary at the same boundary describes the same compaction.
                        if not file_compactions or file_compactions[-1]["timestamp_ms"] != last_timestamp:
                            file_compactions.append(event)
                        continue
                    message = (entry.get("message") or {}) if source == "claude" else payload
                    if not isinstance(message, dict):
                        continue
                    blocks = (message.get("content") or []) if source == "claude" else [payload]
                    if not isinstance(blocks, list):
                        blocks = []
                    for block in blocks:
                        if not isinstance(block, dict):
                            continue
                        block_type = block.get("type")
                        call_id = block.get("id") if block_type == "tool_use" else block.get("call_id")
                        if doc_reads is not None:
                            if timestamp is None or not start_ms <= timestamp <= end_ms or (folder and folder not in cwd):
                                continue
                            identity = ((source if source == "claude" else path), call_id)
                            if call_id and identity in seen_read_calls:
                                continue
                            read_paths = list(tool_read_paths(source, kind, block, cwd))
                            if read_paths and call_id:
                                seen_read_calls.add(identity)
                            doc_reads.extend((doc, path, agent) for doc in read_paths)
                            continue
                        if block_type in ("tool_use", "function_call", "custom_tool_call"):
                            calls[call_id] = block.get("name") or "unknown"
                        if block_type in ("tool_result", "function_call_output", "custom_tool_call_output") and timestamp is not None:
                            call_id = block.get("tool_use_id") or block.get("call_id")
                            result = block.get("content") if source == "claude" else block.get("output")
                            file_tools.append({"source": source, "tool_name": calls.get(call_id, "unknown"),
                                               "tool_call_id": call_id, "result_chars": content_chars(result),
                                               "timestamp": timestamp, "session_file": str(path),
                                               "model": model, "folder": cwd})
                    if doc_reads is not None:
                        continue
                    if source == "claude":
                        usage = message.get("usage")
                        if kind != "assistant" or not isinstance(usage, dict) or timestamp is None:
                            continue
                        pending_compact_boundary = False
                        model = message.get("model") or "unknown"
                        identity = (message.get("id"), entry.get("requestId"))
                        if not any(identity):
                            identity = (str(path), line_number)
                        if identity in seen_claude:
                            continue
                        input_tokens = integer(usage.get("input_tokens"))
                        cache_read = integer(usage.get("cache_read_input_tokens"))
                        cache_write = integer(usage.get("cache_creation_input_tokens"))
                    else:
                        info = payload.get("info")
                        if kind != "event_msg" or payload.get("type") != "token_count" or not isinstance(info, dict) or timestamp is None:
                            continue
                        usage = info.get("last_token_usage")
                        if not isinstance(usage, dict):
                            continue
                        # Repeated status notifications can carry the same request usage.
                        # Totals identify a replay only; they are never added to usage.
                        total = info.get("total_token_usage")
                        usage_key = json.dumps(total, sort_keys=True) if isinstance(total, dict) else None
                        if usage_key is not None and usage_key == last_usage_key:
                            continue
                        last_usage_key = usage_key
                        identity = (str(path), line_number)
                        cache_read = integer(usage.get("cached_input_tokens"))
                        input_tokens = max(0, integer(usage.get("input_tokens")) - cache_read)
                        cache_write = 0
                    output_tokens = integer(usage.get("output_tokens"))
                    row = {"source": source, "provider": "anthropic" if source == "claude" else "openai-codex",
                           "model": model, "session_file": str(path),
                           "entry_id": str(message.get("id") or entry.get("uuid") or f"line-{line_number}"),
                           "timestamp": timestamp, "input_tokens": input_tokens, "output_tokens": output_tokens,
                           "cache_read_tokens": cache_read, "cache_write_tokens": cache_write,
                           "total_tokens": input_tokens + output_tokens + cache_read + cache_write,
                           "stop_reason": message.get("stop_reason"), "error_message": entry.get("error"),
                           "agent_type": agent, "folder": cwd, "effort": effort,
                           "previous_timestamp": None}
                    # Keep the final usage/stop reason of a streamed Claude response,
                    # retaining its first timestamp for ordering and idle intervals.
                    if identity in requests:
                        row["timestamp"] = requests[identity]["timestamp"]
                    requests[identity] = row
        except OSError:
            warnings.append(f"{source}: could not read a local session log")
            continue
        previous = None
        for identity, row in sorted(requests.items(), key=lambda item: item[1]["timestamp"]):
            if source == "claude":
                seen_claude.add(identity)
            row["previous_timestamp"] = previous
            previous = row["timestamp"]
            if not start_ms <= row["timestamp"] <= end_ms or (folder and folder not in row["folder"]):
                continue
            rates = rates_for_row(prices, row)
            if rates is None:
                unpriced.add(row["model"])
            for component, token_key, rate_key in (
                ("input", "input_tokens", "input"), ("output", "output_tokens", "output"),
                ("cache_read", "cache_read_tokens", "cacheRead"), ("cache_write", "cache_write_tokens", "cacheWrite"),
            ):
                row[f"cost_{component}"] = row[token_key] * number((rates or {}).get(rate_key)) / 1_000_000
            row["cost_total"] = sum(row[f"cost_{name}"] for name in ("input", "output", "cache_read", "cache_write"))
            messages.append(row)
        tools.extend(call for call in file_tools if start_ms <= call["timestamp"] <= end_ms and (not folder or folder in call["folder"]))
        compactions.extend(event for event in file_compactions if start_ms <= event["timestamp_ms"] <= end_ms and (not folder or folder in event["folder"]))
    if unpriced:
        warnings.append(f"{source}: {len(unpriced)} model IDs have no rates; nominal costs for them are unavailable (stored as zero)")
    if doc_reads is None and paths and not messages:
        warnings.append(f"{source}: no request rows matched the selected period and filters")
    return messages, tools, compactions, warnings


DOC_PATTERNS = (
    "AGENTS.md", "CLAUDE.md", "GLOSSARY.md", "docs/agents/**/*.md",
    "docs/adr/**/*.md", "skills/*/*.md", "plugin/rules/*.md",
)
DOC_READ_NOTICE = (
    "Zero observed reads do not imply non-use: AGENTS.md, CLAUDE.md, and plugin rules "
    "can arrive in the system prompt without a tool call."
)
READ_COMMANDS = {"cat", "sed", "head", "tail", "less", "bat", "nl", "rg", "grep"}
# Options that take a separate argument. Attached values stay in the option token.
READ_OPTIONS = {
    "sed": ("e f l", "expression file line-length"),
    "head": ("n c", "lines bytes"),
    "tail": ("n c s", "lines bytes sleep-interval pid"),
    "less": ("j p P x y", "pattern tabs jump-target"),
    "bat": ("r l", "line-range language style theme color paging pager file-name tabs diff-context"),
    "nl": ("b d f h i l n p s v w", "body-numbering section-delimiter footer-numbering "
           "header-numbering line-increment join-blank-lines number-format number-separator "
           "starting-line-number number-width"),
    "rg": ("e f g t T A B C m M j r E d", "regexp file glob iglob type type-not after-context "
           "before-context context max-count max-columns threads replace encoding max-depth "
           "sort sortr color colors type-add type-clear"),
    "grep": ("e f A B C m D d", "regexp file after-context before-context context max-count "
             "devices directories include exclude exclude-dir exclude-from"),
}


def read_operands(command: str, args: list[str]):
    short, long = (options.split() for options in READ_OPTIONS.get(command, ("", "")))
    operands, extra_files = [], []
    explicit_pattern = False
    for arg in (tokens := iter(args)):
        if arg == "--":
            operands.extend(tokens)
            break
        if arg.startswith("--"):
            option, equals, value = arg[2:].partition("=")
            if command == "rg" and option == "files":
                return
            if not equals and option in long:
                value = next(tokens, "")
        elif arg.startswith("-") and arg != "-":
            for index, flag in enumerate(arg[1:], 2):
                if flag in short:
                    option, value = flag, arg[index:] or next(tokens, "")
                    break
            else:
                continue
        else:
            operands.append(arg)
            continue
        if option in {"e", "expression", "regexp", "f", "file"} and command in {"sed", "rg", "grep"}:
            explicit_pattern = True
            if option in {"f", "file"}:
                extra_files.append(value)
    implicit_pattern = command in {"sed", "rg", "grep"} and not explicit_pattern
    yield from extra_files
    yield from operands[implicit_pattern:]


def literal_path(raw: str, cwd: Path | None) -> Path | None:
    if not raw or raw == "-" or any(char in raw for char in ("\0", "$", "`")):
        return None
    path = Path(raw)
    if raw.startswith("~/"):
        path = Path.home() / raw[2:]
    return path if path.is_absolute() else cwd / path if cwd is not None else None


@lru_cache(maxsize=4096)
def checkout_root(path: Path) -> Path | None:
    return next((parent for parent in (path, *path.parents) if (parent / ".git").exists()), None)


def shell_segments(command: str):
    lexer = shlex.shlex(command, posix=True, punctuation_chars="|&;<>\n()")
    lexer.whitespace = " \t\r"
    lexer.whitespace_split = True
    try:
        tokens = list(lexer)
    except ValueError:
        return
    if any("<<" in token and token.strip("<>-") == "" for token in tokens):
        return
    segment = []
    for token in tokens:
        if token and not token.strip("|&;\n()"):
            if segment:
                yield segment, token
                segment = []
        else:
            segment.append(token)
    if segment:
        yield segment, ""


def shell_read_paths(command: str, cwd: Path | None, depth: int = 0):
    if depth > 4:
        return
    for segment, separator in shell_segments(command.replace("\\\n", "")):
        args, inputs = [], []
        for token in (tokens := iter(segment)):
            if re.fullmatch(r"[<>]+[&]?", token):
                target = next(tokens, "")
                if token == "<":
                    inputs.append(target)
            else:
                args.append(token)
        if not args:
            continue
        name, *args = args
        name = Path(name).name
        if name == "cd" and len(args) == 1 and separator.strip() in {"&&", ";", ""}:
            cwd = literal_path(args[0], cwd)
            continue
        if name in {"bash", "sh", "zsh"} and len(args) >= 2 and args[0] in {"-c", "-lc", "-cl"}:
            yield from shell_read_paths(args[1], cwd, depth + 1)
        if name == "git":
            git_cwd = cwd
            while len(args) >= 2 and args[0] == "-C":
                git_cwd = literal_path(args[1], git_cwd)
                args = args[2:]
            if args and args[0] == "show" and git_cwd is not None:
                for arg in args[1:]:
                    if not arg.startswith("-") and ":" in arg:
                        _, relative = arg.split(":", 1)
                        base = git_cwd if relative.startswith(("./", "../")) else checkout_root(git_cwd)
                        path = literal_path(relative, base) if not relative.startswith("/") else None
                        if path is not None:
                            yield path
        if name in READ_COMMANDS:
            inputs.extend(read_operands(name, args))
        for raw in inputs:
            path = literal_path(raw, cwd)
            if path is not None:
                yield path


def tool_read_paths(source: str, kind: str, block: dict, cwd: str):
    name = block.get("name")
    base = literal_path(cwd, None) if isinstance(cwd, str) else None
    if source == "claude":
        if kind != "assistant" or block.get("type") != "tool_use":
            return
        args = block.get("input")
        if not isinstance(args, dict):
            return
        if name == "Read" and isinstance(args.get("file_path"), str):
            path = literal_path(args["file_path"], base)
            if path is not None:
                yield path
        if name == "Bash" and isinstance(args.get("command"), str):
            yield from shell_read_paths(args["command"], base)
    elif (kind == "response_item" and block.get("type") == "function_call"
          and isinstance(name, str) and name.rsplit("__", 1)[-1] in {"exec_command", "shell_command", "shell"}):
        args = block.get("arguments")
        if isinstance(args, str):
            try:
                args = json.loads(args)
            except ValueError:
                return
        if isinstance(args, dict):
            command = args.get("cmd") or args.get("command")
            workdir = args.get("workdir") or args.get("cwd")
            if isinstance(workdir, str):
                base = literal_path(workdir, base)
            if isinstance(command, str):
                yield from shell_read_paths(command, base)


def git_value(root: Path, *args: str) -> str:
    try:
        return subprocess.run(
            ["git", "-C", str(root), *args], capture_output=True, text=True, timeout=5,
            errors="replace", check=True,
        ).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return ""


def read_counts(roots: list[Path], inventories: list[set[str]], reads: list[DocumentRead]):
    @lru_cache(maxsize=None)
    def git_identity(checkout: Path):
        return (git_value(checkout, "rev-parse", "--path-format=absolute", "--git-common-dir"),
                git_value(checkout, "config", "--local", "--get", "remote.origin.url"))

    representatives = [git_identity(root) if (root / ".git").exists() else ("", "") for root in roots]
    sessions, main, subagent = defaultdict(set), defaultdict(int), defaultdict(int)
    for path, session, agent in reads:
        if path.suffix != ".md":
            continue
        path = Path(os.path.abspath(path))
        checkout = None
        for index, root in enumerate(roots):
            relative = path.relative_to(root).as_posix() if path.is_relative_to(root) else None
            if relative not in inventories[index] and any(representatives[index]):
                if checkout is None:
                    checkout = checkout_root(path.parent)
                if checkout is not None and any(
                    original and original == current
                    for original, current in zip(representatives[index], git_identity(checkout))
                ):
                    relative = path.relative_to(checkout).as_posix()
            if relative in inventories[index]:
                key = index + 1, relative
                sessions[key].add(session)
                (main if agent == "main" else subagent)[key] += 1
    return sessions, main, subagent


def build_doc_reads(args: argparse.Namespace, start_ms: int, end_ms: int) -> dict[str, Any]:
    roots = list(dict.fromkeys(path.expanduser().resolve() for path in (args.doc_root or [REPO_ROOT])))
    inventories = []
    for index, root in enumerate(roots, 1):
        if not root.is_dir():
            raise ValueError(f"Document root {index} is not a directory")
        inventories.append({
            path.relative_to(root).as_posix() for pattern in DOC_PATTERNS
            for path in root.glob(pattern) if path.is_file()
        })
    reads, warnings = [], []
    sources = ("claude", "codex") if args.source == "all" else (args.source,)
    claude_dirs = args.claude_dir
    if claude_dirs is None:
        claude_dirs = default_claude_dirs(os.environ, Path.home())
    for source in sources:
        directories = claude_dirs if source == "claude" else [args.codex_dir]
        _, _, _, source_warnings = load_local_source(
            source, [path.expanduser() for path in directories], {},
            start_ms, end_ms, args.folder, args.session, doc_reads=reads,
        )
        warnings.extend(source_warnings)
    sessions, main, subagent = read_counts(roots, inventories, reads)
    return {
        "mode": "doc-reads", "days": args.days, "notice": DOC_READ_NOTICE,
        "documents": [
            {"root": root, "path": path, "sessions": len(sessions[root, path]),
             "reads": main[root, path] + subagent[root, path],
             "main_reads": main[root, path], "subagent_reads": subagent[root, path]}
            for root, path in sorted(sessions)
        ],
        "unread": [
            {"root": index, "path": path} for index, inventory in enumerate(inventories, 1)
            for path in sorted(inventory) if (index, path) not in sessions
        ],
        "parse_warning_count": len(warnings),
    }


def render_doc_reads(report: dict[str, Any]) -> str:
    lines = ["# Agent Document Reads", "", f"Lookback days: {report['days']}", "",
             f"> {report['notice']}", "", "| Root | Document | Sessions | Reads | Main | Subagent |",
             "| --- | --- | ---: | ---: | ---: | ---: |"]
    for row in report["documents"]:
        lines.append(f"| {row['root']} | {markdown_escape(row['path'])} | {row['sessions']} "
                     f"| {row['reads']} | {row['main_reads']} | {row['subagent_reads']} |")
    lines.extend(["", "## No observed reads", ""])
    lines.extend(f"- {row['root']} · {markdown_escape(row['path'])}" for row in report["unread"])
    lines.extend(["", f"Parse warnings: {report['parse_warning_count']}"])
    return "\n".join(lines) + "\n"


def make_result(
    detector_id: str,
    title: str,
    severity: str,
    findings: list[dict[str, Any]],
    estimated_usd: float,
    recommendation: str,
    details: dict[str, Any] | None = None,
) -> DetectorResult:
    return {
        "id": detector_id,
        "title": title,
        "severity": severity,
        "findings": findings,
        "estimated_usd": round(estimated_usd, 6),
        "recommendation": recommendation,
        "details": details or {},
    }


def detect_context_bloat(data: AuditData) -> DetectorResult:
    all_contexts = [context_tokens(row) for row in data.messages]
    oversized = [row for row in data.messages if context_tokens(row) > data.context_threshold]
    grouped: dict[str, list[Message]] = defaultdict(list)
    for row in oversized:
        grouped[str(row["session_file"])].append(row)
    findings: list[dict[str, Any]] = []
    for session_file, rows in grouped.items():
        largest = sorted(rows, key=context_tokens, reverse=True)[:3]
        findings.append(
            {
                "count": len(rows),
                "estimated_usd": round(sum(number(row.get("cost_cache_read")) for row in rows), 6),
                "summary": (
                    f"{Path(session_file).name}: {len(rows)} oversized requests; "
                    f"maximum context {max(context_tokens(row) for row in rows):,} tokens"
                ),
                "evidence": [
                    {
                        "session_file": session_file,
                        "entry_id": row.get("entry_id"),
                        "timestamp": utc_iso(integer(row["timestamp"])),
                        "context_tokens": context_tokens(row),
                        "cache_read_tokens": integer(row.get("cache_read_tokens")),
                        "cost_cache_read_usd": round(number(row.get("cost_cache_read")), 6),
                    }
                    for row in largest
                ],
            }
        )
    findings.sort(key=lambda item: item["estimated_usd"], reverse=True)
    estimated = sum(number(row.get("cost_cache_read")) for row in oversized)
    severity = "high" if oversized else "info"
    return make_result(
        "context_bloat",
        "Oversized request context",
        severity,
        findings,
        estimated,
        (
            f"Keep active context below {data.context_threshold:,} tokens by starting focused "
            "sessions, narrowing tool reads, and reviewing the harness's auto-compaction threshold."
        ),
        {
            "threshold_tokens": data.context_threshold,
            "request_count": len(oversized),
            "context_distribution_tokens": distribution(all_contexts),
            "attributed_cost": "sum(cost_cache_read) for requests above the threshold",
        },
    )


def detect_cache_rebuild(data: AuditData) -> DetectorResult:
    rebuilds = [
        row for row in data.messages if integer(row.get("cache_write_tokens")) > CACHE_REBUILD_THRESHOLD
    ]
    grouped: dict[str, list[Message]] = defaultdict(list)
    for row in rebuilds:
        grouped[str(row["session_file"])].append(row)

    findings: list[dict[str, Any]] = []
    for session_file, rows in grouped.items():
        evidence = []
        idle_5 = 0
        idle_60 = 0
        for row in sorted(rows, key=lambda item: number(item.get("cost_cache_write")), reverse=True):
            previous = row.get("previous_timestamp")
            gap_minutes = (
                (integer(row["timestamp"]) - integer(previous)) / 60_000 if previous is not None else None
            )
            if gap_minutes is not None and gap_minutes > SHORT_CACHE_TTL_MINUTES:
                idle_5 += 1
            if gap_minutes is not None and gap_minutes > LONG_CACHE_TTL_MINUTES:
                idle_60 += 1
            if len(evidence) < 5:
                evidence.append(
                    {
                        "session_file": session_file,
                        "entry_id": row.get("entry_id"),
                        "timestamp": utc_iso(integer(row["timestamp"])),
                        "gap_minutes": round(gap_minutes, 2) if gap_minutes is not None else None,
                        "cache_write_tokens": integer(row.get("cache_write_tokens")),
                        "cost_cache_write_usd": round(number(row.get("cost_cache_write")), 6),
                    }
                )
        findings.append(
            {
                "count": len(rows),
                "estimated_usd": round(sum(number(row.get("cost_cache_write")) for row in rows), 6),
                "summary": (
                    f"{Path(session_file).name}: {len(rows)} prefix rebuilds, "
                    f"{idle_5} after >5m idle and {idle_60} after >60m idle"
                ),
                "evidence": evidence,
            }
        )
    findings.sort(key=lambda item: item["estimated_usd"], reverse=True)

    over_5 = []
    five_to_60 = []
    over_60 = []
    unknown_gap_count = 0
    for row in rebuilds:
        previous = row.get("previous_timestamp")
        if previous is None:
            unknown_gap_count += 1
            continue
        gap = (integer(row["timestamp"]) - integer(previous)) / 60_000
        if gap > SHORT_CACHE_TTL_MINUTES:
            over_5.append(row)
        if SHORT_CACHE_TTL_MINUTES < gap <= LONG_CACHE_TTL_MINUTES:
            five_to_60.append(row)
        if gap > LONG_CACHE_TTL_MINUTES:
            over_60.append(row)

    rebuild_cost = sum(number(row.get("cost_cache_write")) for row in rebuilds)
    expired_5_cost = sum(number(row.get("cost_cache_write")) for row in over_5)
    recoverable_1h_cost = sum(number(row.get("cost_cache_write")) for row in five_to_60)
    expired_60_cost = sum(number(row.get("cost_cache_write")) for row in over_60)
    current_write_cost = sum(number(row.get("cost_cache_write")) for row in data.messages)
    premium_ratio = LONG_CACHE_WRITE_PREMIUM_ESTIMATE / SHORT_CACHE_WRITE_PREMIUM_ESTIMATE - 1
    extra_write_premium = current_write_cost * premium_ratio
    net = recoverable_1h_cost - extra_write_premium
    known_gap_count = len(rebuilds) - unknown_gap_count
    if net > 0:
        recommendation = (
            "The coarse estimate favors 1-hour cache retention; test it against the 5-minute "
            "default where the harness supports it and compare cache-write spend because the "
            "estimate cannot model provider eviction."
        )
    else:
        recommendation = (
            "Keep the 5-minute cache retention on this estimate; the projected 1-hour write "
            "premium exceeds rebuild savings. Reduce idle resumes or remeasure before changing it."
        )
    return make_result(
        "cache_rebuild",
        "Large cache prefix rebuilds",
        "high" if rebuilds else "info",
        findings,
        rebuild_cost,
        recommendation,
        {
            "threshold_cache_write_tokens": CACHE_REBUILD_THRESHOLD,
            "rebuild_count": len(rebuilds),
            "rebuild_cost_usd": round(rebuild_cost, 6),
            "median_rebuild_tokens": round(
                statistics.median([integer(row["cache_write_tokens"]) for row in rebuilds]), 2
            )
            if rebuilds
            else 0,
            "after_5m_count": len(over_5),
            "after_5m_percent_of_all": round(len(over_5) / len(rebuilds) * 100, 2)
            if rebuilds
            else 0,
            "after_5m_percent_of_known_gaps": round(len(over_5) / known_gap_count * 100, 2)
            if known_gap_count
            else 0,
            "after_5m_cost_usd": round(expired_5_cost, 6),
            "between_5m_and_60m_count": len(five_to_60),
            "between_5m_and_60m_cost_usd": round(recoverable_1h_cost, 6),
            "after_60m_count": len(over_60),
            "after_60m_cost_usd": round(expired_60_cost, 6),
            "unknown_previous_request_count": unknown_gap_count,
            "retention_estimate": {
                "five_minute_write_multiplier": SHORT_CACHE_WRITE_PREMIUM_ESTIMATE,
                "one_hour_write_multiplier": LONG_CACHE_WRITE_PREMIUM_ESTIMATE,
                "incremental_write_premium_usd": round(extra_write_premium, 6),
                "potential_5_to_60m_rebuild_savings_usd": round(recoverable_1h_cost, 6),
                "net_savings_usd": round(net, 6),
                "method": (
                    "Estimated: save observed >5m and <=60m rebuild writes, while applying the "
                    "2.0/1.25 premium delta to all observed cache-write cost."
                ),
            },
        },
    )


def detect_model_misroute(data: AuditData) -> DetectorResult:
    rows = [
        row
        for row in data.messages
        if row.get("agent_type") == "subagent" and str(row.get("model", "")).startswith("claude-opus")
    ]
    grouped: dict[str, list[Message]] = defaultdict(list)
    for row in rows:
        grouped[str(row["session_file"])].append(row)
    findings: list[dict[str, Any]] = []
    total_actual = 0.0
    total_haiku = 0.0
    total_sol = 0.0
    unpriced = 0
    for session_file, group in grouped.items():
        actual = sum(number(row.get("cost_total")) for row in group)
        haiku_values = [
            counterfactual_cost(data.prices, row, "claude-haiku-5-5") for row in group
        ]
        sol_values = [
            counterfactual_cost(data.prices, row, "gpt-6.1-sol") for row in group
        ]
        if any(value is None for value in haiku_values + sol_values):
            unpriced += len(group)
        haiku = sum(value or 0 for value in haiku_values)
        sol = sum(value or 0 for value in sol_values)
        total_actual += actual
        total_haiku += haiku
        total_sol += sol
        evidence_rows = sorted(group, key=lambda row: number(row.get("cost_total")), reverse=True)[:3]
        findings.append(
            {
                "count": len(group),
                "estimated_usd": round(max(0.0, actual - haiku), 6),
                "summary": (
                    f"{Path(session_file).name}: Opus ${actual:.4f}; "
                    f"Haiku ${haiku:.4f}; Sol ${sol:.4f}"
                ),
                "actual_opus_usd": round(actual, 6),
                "counterfactual_haiku_usd": round(haiku, 6),
                "counterfactual_sol_usd": round(sol, 6),
                "potential_savings_haiku_usd": round(actual - haiku, 6),
                "potential_savings_sol_usd": round(actual - sol, 6),
                "evidence": [
                    {
                        "session_file": session_file,
                        "entry_id": row.get("entry_id"),
                        "timestamp": utc_iso(integer(row["timestamp"])),
                        "model": row.get("model"),
                        "context_tokens": context_tokens(row),
                        "output_tokens": integer(row.get("output_tokens")),
                        "cost_total_usd": round(number(row.get("cost_total")), 6),
                    }
                    for row in evidence_rows
                ],
            }
        )
    findings.sort(key=lambda item: item["estimated_usd"], reverse=True)
    upper_bound_savings = max(0.0, total_actual - total_haiku)
    return make_result(
        "model_misroute",
        "Subagents routed to an expensive model",
        "high" if rows else "info",
        findings,
        upper_bound_savings,
        (
            "Route lightweight subagents to a cheaper model in the harness's subagent model "
            "setting (for Claude Code, the agent definition's model field); keep Opus for work "
            "that needs it."
        ),
        {
            "request_count": len(rows),
            "session_file_count": len(grouped),
            "actual_opus_usd": round(total_actual, 6),
            "counterfactual_haiku_usd": round(total_haiku, 6),
            "counterfactual_sol_usd": round(total_sol, 6),
            "potential_savings_haiku_usd": round(total_actual - total_haiku, 6),
            "potential_savings_sol_usd": round(total_actual - total_sol, 6),
            "unpriced_request_count": unpriced,
            "pricing_source": "--rates LiteLLM document",
            "role_attribution_limitation": (
                "Session logs identify subagents but not their role. Haiku savings are an upper "
                "bound; Sol savings are a separate counterfactual at the supplied per-token rates."
            ),
        },
    )


def detect_low_effort_expensive(data: AuditData) -> DetectorResult:
    findings = []
    for segment in data.low_effort_segments:
        findings.append(
            {
                "count": segment["request_count"],
                "estimated_usd": round(segment["cost_usd"], 6),
                "summary": (
                    f"{Path(segment['session_file']).name}: {segment['model']} "
                    f"at {segment['thinking_level']} for {segment['request_count']} requests"
                ),
                "evidence": [
                    {
                        "session_file": segment["session_file"],
                        "start_timestamp": segment["start_timestamp"],
                        "end_timestamp": segment["end_timestamp"],
                        "thinking_level": segment["thinking_level"],
                        "model": segment["model"],
                        "request_count": segment["request_count"],
                        "total_tokens": segment["total_tokens"],
                        "cost_total_usd": round(segment["cost_usd"], 6),
                        "entry_ids": segment["entry_ids"],
                    }
                ],
            }
        )
    findings.sort(key=lambda item: item["estimated_usd"], reverse=True)
    total_cost = sum(item["estimated_usd"] for item in findings)
    request_count = sum(item["count"] for item in findings)
    return make_result(
        "low_effort_expensive",
        "Expensive model at low or medium thinking effort",
        "high" if findings else "info",
        findings,
        total_cost,
        (
            "Route low-effort work to a cheaper model and reserve Opus for work that needs "
            "its default medium effort or more. Artificial Analysis Intelligence Index v4.3.2 "
            "(2026-10-13) puts Opus 5.5 low at 42 for $0.55 per task, below GPT-6.1 Sol medium at 48 "
            "for $0.21; Terminal-Bench 4.0 agrees (31% vs 48%)."
        ),
        {
            "segment_count": len(findings),
            "request_count": request_count,
            "levels": sorted(LOW_EFFORT_LEVELS),
            "attributed_cost_usd": round(total_cost, 6),
            "benchmark_reason": (
                "AA Intelligence Index v4.3.2: Opus 5.5 low 42/$0.55 vs GPT-6.1 Sol medium 48/$0.21 "
                "and Claude Haiku 5.5 high 38/$0.08 per task."
            ),
        },
    )


def build_replay_indexes(data: AuditData) -> dict[str, dict[str, Any]]:
    grouped: dict[str, list[Message]] = defaultdict(list)
    for row in data.messages:
        grouped[str(row["session_file"])].append(row)
    indexes: dict[str, dict[str, Any]] = {}
    for session_file, rows in grouped.items():
        rows.sort(key=lambda row: (integer(row["timestamp"]), integer(row.get("id"))))
        timestamps = [integer(row["timestamp"]) for row in rows]
        rates = []
        for row in rows:
            catalog = rates_for_row(data.prices, row)
            rates.append(number(catalog.get("cacheRead")) if catalog else 0.0)
        suffix = [0.0] * (len(rates) + 1)
        for index in range(len(rates) - 1, -1, -1):
            suffix[index] = suffix[index + 1] + rates[index]
        indexes[session_file] = {
            "timestamps": timestamps,
            "suffix_cache_read_rates": suffix,
        }
    return indexes


def detect_fat_tool_result(data: AuditData) -> DetectorResult:
    replay_indexes = build_replay_indexes(data)
    grouped: dict[str, dict[str, Any]] = defaultdict(
        lambda: {
            "count": 0,
            "total_chars": 0,
            "approx_tokens": 0,
            "replay_requests": 0,
            "estimated_usd": 0.0,
            "calls": [],
        }
    )
    for call in data.tool_calls:
        result_chars = integer(call.get("result_chars"))
        if result_chars <= 0:
            continue
        session_file = str(call["session_file"])
        index = replay_indexes.get(session_file)
        replay_count = 0
        replay_rate_sum = 0.0
        if index:
            position = bisect.bisect_right(index["timestamps"], integer(call["timestamp"]))
            replay_count = len(index["timestamps"]) - position
            replay_rate_sum = index["suffix_cache_read_rates"][position]
        approximate_tokens = math.ceil(result_chars / CHARS_PER_TOKEN_ESTIMATE)
        estimated = approximate_tokens * replay_rate_sum / 1_000_000
        bucket = grouped[str(call.get("tool_name") or "unknown")]
        bucket["count"] += 1
        bucket["total_chars"] += result_chars
        bucket["approx_tokens"] += approximate_tokens
        bucket["replay_requests"] += replay_count
        bucket["estimated_usd"] += estimated
        bucket["calls"].append(
            {
                "session_file": session_file,
                "tool_call_id": call.get("tool_call_id"),
                "timestamp": utc_iso(integer(call["timestamp"])),
                "model": call.get("model"),
                "result_chars": result_chars,
                "approx_tokens": approximate_tokens,
                "subsequent_requests": replay_count,
                "estimated_replay_usd": round(estimated, 6),
            }
        )
    findings = []
    for tool_name, bucket in grouped.items():
        evidence = sorted(bucket["calls"], key=lambda item: item["result_chars"], reverse=True)[:5]
        findings.append(
            {
                "count": bucket["count"],
                "estimated_usd": round(bucket["estimated_usd"], 6),
                "summary": (
                    f"{tool_name}: {bucket['total_chars']:,} result characters across "
                    f"{bucket['count']:,} calls; {bucket['replay_requests']:,} downstream requests"
                ),
                "total_result_chars": bucket["total_chars"],
                "approx_result_tokens": bucket["approx_tokens"],
                "subsequent_request_count": bucket["replay_requests"],
                "evidence": evidence,
            }
        )
    findings.sort(key=lambda item: item["estimated_usd"], reverse=True)
    total_estimated = sum(item["estimated_usd"] for item in findings)
    return make_result(
        "fat_tool_result",
        "Large tool results replayed into later requests",
        "medium" if findings else "info",
        findings,
        total_estimated,
        (
            "Keep large tool output in files and read only required ranges; prefer narrow queries "
            "so repeated context does not carry unused results."
        ),
        {
            "tool_name_count": len(findings),
            "call_count": sum(item["count"] for item in findings),
            "estimated_replay_cost_usd": round(total_estimated, 6),
            "method": (
                f"Estimated at {CHARS_PER_TOKEN_ESTIMATE} characters/token and each later request's "
                "catalog cache-read rate. Characters are only a token proxy; compaction and prefix "
                "boundaries are not observable here, so this can overstate replay duration."
            ),
        },
    )


def is_error_row(row: Message) -> bool:
    if str(row.get("error_message") or "").strip():
        return True
    reason = str(row.get("stop_reason") or "").lower()
    return any(marker in reason for marker in ERROR_STOP_MARKERS)


def detect_error_and_retry_spend(data: AuditData) -> DetectorResult:
    error_rows = [row for row in data.messages if is_error_row(row)]
    grouped: dict[str, list[Message]] = defaultdict(list)
    for row in error_rows:
        message = str(row.get("error_message") or "").strip()
        key = message or f"stop_reason={row.get('stop_reason')}"
        grouped[key].append(row)
    findings = []
    for error_message, rows in grouped.items():
        evidence_rows = sorted(rows, key=lambda row: number(row.get("cost_total")), reverse=True)[:3]
        cost = sum(number(row.get("cost_total")) for row in rows)
        findings.append(
            {
                "count": len(rows),
                "estimated_usd": round(cost, 6),
                "summary": error_message,
                "evidence": [
                    {
                        "session_file": row.get("session_file"),
                        "entry_id": row.get("entry_id"),
                        "timestamp": utc_iso(integer(row["timestamp"])),
                        "stop_reason": row.get("stop_reason"),
                        "error_message": row.get("error_message"),
                        "total_tokens": integer(row.get("total_tokens")),
                        "cost_total_usd": round(number(row.get("cost_total")), 6),
                    }
                    for row in evidence_rows
                ],
            }
        )
    findings.sort(key=lambda item: (item["count"], item["estimated_usd"]), reverse=True)
    total_cost = sum(number(row.get("cost_total")) for row in error_rows)
    return make_result(
        "error_and_retry_spend",
        "Errors, aborts, and discarded request spend",
        "medium" if error_rows else "info",
        findings,
        total_cost,
        (
            "Separate provider overloads from user aborts, then review the harness's retry and "
            "fallback settings for repeatable provider failures before increasing retry work."
        ),
        {
            "request_count": len(error_rows),
            "discarded_cost_usd": round(total_cost, 6),
            "distinct_error_count": len(findings),
        },
    )


def max_events_in_hour(timestamps: list[int]) -> int:
    maximum = 0
    left = 0
    for right, timestamp in enumerate(timestamps):
        while timestamp - timestamps[left] > 60 * 60 * 1000:
            left += 1
        maximum = max(maximum, right - left + 1)
    return maximum


def detect_compaction_churn(data: AuditData) -> DetectorResult:
    rows_by_session: dict[str, list[Message]] = defaultdict(list)
    for row in data.messages:
        rows_by_session[str(row["session_file"])].append(row)
    for rows in rows_by_session.values():
        rows.sort(key=lambda row: (integer(row["timestamp"]), integer(row.get("id"))))

    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for compaction in data.compactions:
        session_file = compaction["session_file"]
        rows = rows_by_session.get(session_file, [])
        timestamps = [integer(row["timestamp"]) for row in rows]
        position = bisect.bisect_right(timestamps, compaction["timestamp_ms"])
        following = rows[position] if position < len(rows) else None
        enriched = dict(compaction)
        enriched["following_cache_write_tokens"] = (
            integer(following.get("cache_write_tokens")) if following else 0
        )
        enriched["following_cache_write_usd"] = (
            round(number(following.get("cost_cache_write")), 6) if following else 0.0
        )
        enriched["following_entry_id"] = following.get("entry_id") if following else None
        grouped[session_file].append(enriched)

    findings = []
    for session_file, compactions in grouped.items():
        compactions.sort(key=lambda item: item["timestamp_ms"])
        timestamps = [item["timestamp_ms"] for item in compactions]
        peak = max_events_in_hour(timestamps)
        rebuild_cost = sum(number(item["following_cache_write_usd"]) for item in compactions)
        findings.append(
            {
                "count": len(compactions),
                "estimated_usd": round(rebuild_cost, 6),
                "priority_score": peak,
                "summary": (
                    f"{Path(session_file).name}: {len(compactions)} compactions; "
                    f"peak {peak} within 60m"
                ),
                "evidence": [
                    {
                        "session_file": session_file,
                        "timestamp": item["timestamp"],
                        "tokens_before": item["tokens_before"],
                        "following_entry_id": item["following_entry_id"],
                        "following_cache_write_tokens": item["following_cache_write_tokens"],
                        "following_cache_write_usd": item["following_cache_write_usd"],
                    }
                    for item in sorted(
                        compactions, key=lambda item: item["tokens_before"], reverse=True
                    )[:5]
                ],
            }
        )
    findings.sort(
        key=lambda item: (item["priority_score"], item["count"], item["estimated_usd"]),
        reverse=True,
    )
    total_cost = sum(item["estimated_usd"] for item in findings)
    peak = max((item["priority_score"] for item in findings), default=0)
    severity = "high" if peak >= 3 else "medium" if findings else "info"
    return make_result(
        "compaction_churn",
        "Repeated compaction and following cache rebuilds",
        severity,
        findings,
        total_cost,
        (
            "Inspect high-frequency sessions first and tune the auto-compaction threshold only "
            "after comparing context-bloat cost with the following rebuild cost."
        ),
        {
            "compaction_count": len(data.compactions),
            "session_count": len(grouped),
            "following_rebuild_cost_usd": round(total_cost, 6),
            "peak_compactions_within_60m": peak,
            "limitation": (
                "Compaction entries record tokens before compaction but not after; savings "
                "and compression ratio cannot be calculated."
            ),
        },
    )


def detect_idle_session_resume(data: AuditData) -> DetectorResult:
    idle_rows = []
    for row in data.messages:
        previous = row.get("previous_timestamp")
        if previous is None:
            continue
        gap_minutes = (integer(row["timestamp"]) - integer(previous)) / 60_000
        if gap_minutes > LONG_CACHE_TTL_MINUTES:
            enriched = dict(row)
            enriched["gap_minutes"] = gap_minutes
            idle_rows.append(enriched)
    grouped: dict[str, list[Message]] = defaultdict(list)
    for row in idle_rows:
        grouped[str(row["session_file"])].append(row)
    findings = []
    for session_file, rows in grouped.items():
        cost = sum(number(row.get("cost_cache_write")) for row in rows)
        evidence_rows = sorted(rows, key=lambda row: row["gap_minutes"], reverse=True)[:5]
        findings.append(
            {
                "count": len(rows),
                "estimated_usd": round(cost, 6),
                "summary": (
                    f"{Path(session_file).name}: {len(rows)} resumes after >60m; "
                    f"${cost:.4f} cache writes at resume"
                ),
                "evidence": [
                    {
                        "session_file": session_file,
                        "entry_id": row.get("entry_id"),
                        "timestamp": utc_iso(integer(row["timestamp"])),
                        "gap_minutes": round(row["gap_minutes"], 2),
                        "cache_write_tokens": integer(row.get("cache_write_tokens")),
                        "cost_cache_write_usd": round(number(row.get("cost_cache_write")), 6),
                    }
                    for row in evidence_rows
                ],
            }
        )
    findings.sort(key=lambda item: item["estimated_usd"], reverse=True)
    total_cost = sum(number(row.get("cost_cache_write")) for row in idle_rows)
    return make_result(
        "idle_session_resume",
        "Session resumes after more than one hour idle",
        "medium" if idle_rows else "info",
        findings,
        total_cost,
        (
            "Start a fresh focused session after long idle periods when old conversation state is "
            "not required; retain the old session only when its context is worth the rebuild."
        ),
        {
            "idle_threshold_minutes": LONG_CACHE_TTL_MINUTES,
            "resume_count": len(idle_rows),
            "resume_cache_write_cost_usd": round(total_cost, 6),
        },
    )


DETECTORS: list[Callable[[AuditData], DetectorResult]] = [
    detect_context_bloat,
    detect_cache_rebuild,
    detect_model_misroute,
    detect_low_effort_expensive,
    detect_fat_tool_result,
    detect_error_and_retry_spend,
    detect_compaction_churn,
    detect_idle_session_resume,
]


def build_baseline(data: AuditData) -> dict[str, Any]:
    request_count = len(data.messages)
    costs = {
        "input": sum(number(row.get("cost_input")) for row in data.messages),
        "output": sum(number(row.get("cost_output")) for row in data.messages),
        "cache_read": sum(number(row.get("cost_cache_read")) for row in data.messages),
        "cache_write": sum(number(row.get("cost_cache_write")) for row in data.messages),
    }
    total_cost = sum(number(row.get("cost_total")) for row in data.messages)
    context_total = sum(context_tokens(row) for row in data.messages)
    cache_read_tokens = sum(integer(row.get("cache_read_tokens")) for row in data.messages)
    model_groups: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"requests": 0, "nominal_cost_usd": 0.0}
    )
    source_groups: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"requests": 0, "nominal_cost_usd": 0.0}
    )
    agent_groups: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"requests": 0, "nominal_cost_usd": 0.0}
    )
    for row in data.messages:
        source = str(row.get("source") or "unknown")
        source_groups[source]["requests"] += 1
        source_groups[source]["nominal_cost_usd"] += number(row.get("cost_total"))
        model = str(row.get("model") or "unknown")
        model_groups[model]["requests"] += 1
        model_groups[model]["nominal_cost_usd"] += number(row.get("cost_total"))
        agent_type = str(row.get("agent_type") or "unknown")
        agent_groups[agent_type]["requests"] += 1
        agent_groups[agent_type]["nominal_cost_usd"] += number(row.get("cost_total"))
    for groups in (model_groups, agent_groups, source_groups):
        for values in groups.values():
            values["nominal_cost_usd"] = round(values["nominal_cost_usd"], 6)
            values["cost_percent"] = round(
                values["nominal_cost_usd"] / total_cost * 100, 2
            ) if total_cost else 0.0
    cost_composition = {
        name: {
            "nominal_cost_usd": round(value, 6),
            "percent": round(value / total_cost * 100, 2) if total_cost else 0.0,
        }
        for name, value in costs.items()
    }
    return {
        "period": {
            "start": utc_iso(data.start_ms),
            "end": utc_iso(data.end_ms),
            "days": round((data.end_ms - data.start_ms) / 86_400_000, 4),
        },
        "filters": data.filters,
        "request_count": request_count,
        "total_tokens": sum(integer(row.get("total_tokens")) for row in data.messages),
        "nominal_cost_usd": round(total_cost, 6),
        "source_spend": dict(source_groups),
        "model_spend": dict(
            sorted(model_groups.items(), key=lambda item: item[1]["nominal_cost_usd"], reverse=True)
        ),
        "cost_composition": cost_composition,
        "cache_hit_rate_percent": round(
            cache_read_tokens / context_total * 100, 2
        ) if context_total else 0.0,
        "context_distribution_tokens": distribution(
            [context_tokens(row) for row in data.messages]
        ),
        "agent_type_spend": dict(
            sorted(agent_groups.items(), key=lambda item: item[1]["nominal_cost_usd"], reverse=True)
        ),
    }


def format_integer(value: Any) -> str:
    return f"{integer(value):,}"


def format_money(value: Any) -> str:
    amount = number(value)
    return f"${amount:,.4f}" if abs(amount) < 100 else f"${amount:,.2f}"


def markdown_escape(value: Any) -> str:
    text = str(value).replace("\n", " ").replace("|", "\\|")
    return text if len(text) <= 320 else text[:317] + "..."


def detail_text(value: Any) -> str:
    if isinstance(value, dict):
        return ", ".join(f"{key}={detail_text(item)}" for key, item in value.items())
    if isinstance(value, list):
        return ", ".join(detail_text(item) for item in value)
    if isinstance(value, float):
        return f"{value:,.6f}".rstrip("0").rstrip(".")
    return str(value)


def evidence_text(evidence: list[dict[str, Any]]) -> str:
    if not evidence:
        return "No per-request evidence"
    item = evidence[0]
    return "; ".join(f"{key}={detail_text(value)}" for key, value in item.items())


def render_baseline_markdown(baseline: dict[str, Any]) -> list[str]:
    period = baseline["period"]
    contexts = baseline["context_distribution_tokens"]
    lines = [
        "## Baseline",
        "",
        f"- Period: `{period['start']}` to `{period['end']}` ({period['days']} days)",
        f"- Requests: **{format_integer(baseline['request_count'])}**",
        f"- Total tokens: **{format_integer(baseline['total_tokens'])}**",
        f"- Nominal spend: **{format_money(baseline['nominal_cost_usd'])}**",
        f"- Cache hit rate: **{baseline['cache_hit_rate_percent']:.2f}%**",
        (
            "- Context/request: mean {mean}, median {median}, p90 {p90}, p99 {p99}, "
            "max {max} tokens"
        ).format(**{key: format_integer(value) for key, value in contexts.items()}),
    ]
    filters = baseline.get("filters", {})
    active_filters = [f"{key}={value}" for key, value in filters.items() if value is not None]
    if active_filters:
        lines.append(f"- Filters: `{markdown_escape(', '.join(active_filters))}`")
    lines.extend(
        [
            "",
            "### Model spend",
            "",
            "| Model | Requests | Nominal spend | Share |",
            "| --- | ---: | ---: | ---: |",
        ]
    )
    for model, values in baseline["model_spend"].items():
        lines.append(
            f"| {markdown_escape(model)} | {format_integer(values['requests'])} | "
            f"{format_money(values['nominal_cost_usd'])} | {values['cost_percent']:.2f}% |"
        )
    lines.extend(
        [
            "",
            "### Cost composition",
            "",
            "| Component | Nominal spend | Share |",
            "| --- | ---: | ---: |",
        ]
    )
    for component, values in baseline["cost_composition"].items():
        lines.append(
            f"| {component} | {format_money(values['nominal_cost_usd'])} | "
            f"{values['percent']:.2f}% |"
        )
    lines.extend(
        [
            "",
            "### Main vs. subagent",
            "",
            "| Agent type | Requests | Nominal spend | Share |",
            "| --- | ---: | ---: | ---: |",
        ]
    )
    for agent_type, values in baseline["agent_type_spend"].items():
        lines.append(
            f"| {markdown_escape(agent_type)} | {format_integer(values['requests'])} | "
            f"{format_money(values['nominal_cost_usd'])} | {values['cost_percent']:.2f}% |"
        )
    lines.extend(["", "### Source spend", "", "| Source | Requests | Nominal spend | Share |",
                  "| --- | ---: | ---: | ---: |"])
    for source, values in baseline["source_spend"].items():
        lines.append(f"| {source} | {format_integer(values['requests'])} | "
                     f"{format_money(values['nominal_cost_usd'])} | {values['cost_percent']:.2f}% |")
    return lines


def render_markdown(report: dict[str, Any]) -> str:
    if report["mode"] == "doc-reads":
        return render_doc_reads(report)
    lines = [
        "# Session Cost Audit",
        "",
        f"> **Caution:** {NOTICE}",
        "",
        f"Generated at `{report['generated_at']}`.",
        "",
        *render_baseline_markdown(report["baseline"]),
    ]
    detectors = report.get("detectors", [])
    if detectors:
        lines.extend(["", "## Detectors"])
    for result in detectors:
        lines.extend(
            [
                "",
                f"### {result['title']} (`{result['id']}`, {result['severity']})",
                "",
                f"- Attributed or potential amount: **{format_money(result['estimated_usd'])}**",
                f"- Recommendation: {result['recommendation']}",
            ]
        )
        for key, value in result.get("details", {}).items():
            lines.append(f"- {key.replace('_', ' ').title()}: {markdown_escape(detail_text(value))}")
        findings = result.get("findings", [])
        if not findings:
            message = (
                "No findings from supported signals; see unsupported sources above."
                if result.get("details", {}).get("unsupported_sources")
                else "No findings in the selected period."
            )
            lines.extend(["", message])
            continue
        displayed = findings[:MARKDOWN_FINDINGS_LIMIT]
        lines.extend(
            [
                "",
                f"Top findings (showing {len(displayed)} of {len(findings)}; JSON contains all):",
                "",
                "| # | Cases | Amount | Summary | Evidence |",
                "| ---: | ---: | ---: | --- | --- |",
            ]
        )
        for index, finding in enumerate(displayed, start=1):
            lines.append(
                f"| {index} | {format_integer(finding.get('count'))} | "
                f"{format_money(finding.get('estimated_usd'))} | "
                f"{markdown_escape(finding.get('summary', ''))} | "
                f"{markdown_escape(evidence_text(finding.get('evidence', [])))} |"
            )
    limitations = report.get("limitations", [])
    if limitations:
        lines.extend(["", "## Limitations", ""])
        lines.extend(f"- {item}" for item in limitations)
    return "\n".join(lines) + "\n"


def resolve_output_path(raw: str) -> Path:
    path = Path(raw).expanduser()
    if path.is_absolute():
        return path
    if path.parent == Path("."):
        return DEFAULT_OUTPUT_DIR / path
    return REPO_ROOT / path


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", choices=("claude", "codex", "all"), default="all")
    parser.add_argument("--claude-dir", action="append", type=Path, metavar="DIR",
                        help="Claude Code config directory; repeat to include multiple roots")
    parser.add_argument("--codex-dir", type=Path, default=Path.home() / ".codex", metavar="DIR")
    parser.add_argument("--rates", type=Path, default=Path.home() / ".t3/userdata/usage-model-rates.json")
    parser.add_argument("--days", type=positive_int, default=7, help="lookback days (default: 7)")
    parser.add_argument(
        "--format", choices=("markdown", "json"), default="markdown", help="report format"
    )
    parser.add_argument(
        "--out",
        metavar="PATH",
        help=(
            "write to PATH instead of stdout; a bare filename is placed under "
            "the repository's var/audit directory"
        ),
    )
    parser.add_argument("--folder", help="only rows whose project folder contains this value")
    parser.add_argument(
        "--session", help="only one exact JSONL path or session-id prefix/substring"
    )
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--baseline", action="store_true", help="recalculate and print only the baseline")
    modes.add_argument("--doc-reads", action="store_true", help="report observed agent-document reads")
    parser.add_argument("--doc-root", action="append", type=Path, metavar="DIR",
                        help="candidate repository root (repeatable; default: analyzer repository)")
    parser.add_argument(
        "--ctx-threshold",
        type=positive_int,
        default=DEFAULT_CONTEXT_THRESHOLD,
        help=f"context-bloat threshold in tokens (default: {DEFAULT_CONTEXT_THRESHOLD})",
    )
    args = parser.parse_args(argv)
    if args.doc_root and not args.doc_reads:
        parser.error("--doc-root requires --doc-reads")
    return args


def run(args: argparse.Namespace) -> dict[str, Any]:
    if not FACTS_PATH.is_file():
        raise RuntimeError(
            f"Repository root could not be verified: expected {FACTS_PATH}"
        )
    end_ms = int(time.time() * 1000)
    start_ms = end_ms - args.days * 86_400_000
    if args.doc_reads:
        return build_doc_reads(args, start_ms, end_ms)
    messages, tool_calls, compactions, low_effort_segments, parse_warnings = [], [], [], [], []
    prices = {}
    sources = ("claude", "codex") if args.source == "all" else (args.source,)
    try:
        prices.update(load_rates(args.rates.expanduser()))
    except (OSError, ValueError):
        parse_warnings.append("Local model rates unavailable or invalid; unpriced nominal costs are stored as zero")
    claude_dirs = args.claude_dir
    if claude_dirs is None:
        claude_dirs = default_claude_dirs(os.environ, Path.home())
    for source in sources:
        directories = claude_dirs if source == "claude" else [args.codex_dir]
        rows, calls, events, warnings = load_local_source(
            source, [path.expanduser() for path in directories], prices,
            start_ms, end_ms, args.folder, args.session,
        )
        messages.extend(rows)
        if not args.baseline:
            tool_calls.extend(calls)
            compactions.extend(events)
            for row in rows:
                if str(row["model"]).startswith("claude-opus") and row.get("effort") in LOW_EFFORT_LEVELS:
                    low_effort_segments.append({
                        "session_file": row["session_file"], "model": row["model"],
                        "thinking_level": row["effort"], "request_count": 1,
                        "start_timestamp": utc_iso(row["timestamp"]), "end_timestamp": utc_iso(row["timestamp"]),
                        "total_tokens": row["total_tokens"], "cost_usd": row["cost_total"],
                        "entry_ids": [row["entry_id"]],
                    })
        parse_warnings.extend(warnings)
    data = AuditData(
        messages=messages,
        tool_calls=tool_calls,
        prices=prices,
        start_ms=start_ms,
        end_ms=end_ms,
        context_threshold=args.ctx_threshold,
        filters={"folder": args.folder, "session": args.session, "source": args.source},
        low_effort_segments=low_effort_segments,
        compactions=compactions,
        parse_warnings=parse_warnings,
    )
    detectors = [] if args.baseline else [detector(data) for detector in DETECTORS]
    present = set(sources)
    unsupported = {
        "low_effort_expensive": {"claude": "Claude Code does not record request effort"},
        "cache_rebuild": {"codex": "Codex does not record cache-write usage"},
        "idle_session_resume": {"codex": "Idle intervals are available; cache-write attribution is unsupported"},
        "compaction_churn": {"codex": "Compaction counts are available; cache-write attribution is unsupported"},
        "error_and_retry_spend": {"codex": "token_count does not associate request stop/error status"},
    }
    for result in detectors:
        missing = {source: reason for source, reason in unsupported.get(result["id"], {}).items() if source in present}
        if missing:
            result["details"]["unsupported_sources"] = missing
            result["details"]["coverage"] = "Partial or unsupported; zero findings do not establish absence for these sources"
    return {
        "schema_version": 1,
        "mode": "baseline" if args.baseline else "audit",
        "generated_at": utc_iso(end_ms),
        "notice": NOTICE,
        "baseline": build_baseline(data),
        "detectors": detectors,
        "parse_warnings": parse_warnings,
        "limitations": [
            "Catalog-equivalent costs do not represent the subscription invoice.",
            (
                f"Tool result tokens use a {CHARS_PER_TOKEN_ESTIMATE}-characters-per-token proxy; "
                "actual tokenization and replay boundaries are unavailable."
            ),
            "Compaction records expose tokensBefore but not post-compaction token counts.",
            *parse_warnings,
        ],
    }


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        report = run(args)
        output = (
            json.dumps(report, ensure_ascii=False, indent=2) + "\n"
            if args.format == "json"
            else render_markdown(report)
        )
        if args.out:
            output_path = resolve_output_path(args.out)
            output_path.parent.mkdir(parents=True, exist_ok=True)
            output_path.write_text(output, encoding="utf-8")
            print(f"Wrote {output_path}", file=sys.stderr)
        else:
            sys.stdout.write(output)
        return 0
    except (RuntimeError, OSError, ValueError) as error:
        print(f"cost-audit: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
