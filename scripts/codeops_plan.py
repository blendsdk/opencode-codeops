#!/usr/bin/env python3
"""Derive CodeOps plan progress directly from Markdown artifacts, and record task transitions.

Markdown remains authoritative: the helper has no state store, revision counter, lock, or
journal. Inspection is read-only. The one write is ``mark``, which records a single task
transition in ``99-execution-plan.md`` — the task's marker and status suffix, the Progress
header, and the Last Updated stamp — and prints the progress bar, so exec-plan spends one call per
transition instead of several bookkeeping steps.

Usage:
  python3 codeops_plan.py [--root ROOT] [--plan PLAN] [--json | --progress-bar]
  python3 codeops_plan.py mark [--root ROOT] --plan PLAN --task ID --state implemented|done|blocked [--note TEXT]
  python3 codeops_plan.py closes [--root ROOT] [--json] [--pending]
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from dataclasses import asdict, dataclass
from datetime import datetime
from pathlib import Path
from typing import Iterator


IMPLEMENTS_RE = re.compile(r"^>[ \t]*\*\*Implements\*\*:[ \t]*(.+?)[ \t]*$", re.MULTILINE)
TARGET_RE = re.compile(
    r"(?<![A-Za-z0-9_/-])(?:"
    r"(?:[A-Za-z0-9_][A-Za-z0-9_-]*/)?"
    r"(?:RD-(?:[A-Za-z0-9]+-)*\d+|T-\d+|REQ-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)"
    r"|gh:[0-9]+(?![A-Za-z0-9_.#/-])"
    r"|gh:[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+#[0-9]+(?![A-Za-z0-9_.#/-])"
    r")(?![A-Za-z0-9_-])"
)
#: A bare `#<n>` issue input. It is canonicalized to `gh:<n>` on read; the
#: character class before `#` keeps it from matching the tail of `owner/repo#12`.
ISSUE_INPUT_RE = re.compile(r"(?<![A-Za-z0-9_/#-])#([0-9]+)(?![0-9A-Za-z_./#-])")
#: Issue-shaped text that is not a valid target: a feature-qualified issue, a
#: cross-repository ref without the `gh:` prefix, or a truncated `gh:<n>`.
INVALID_ISSUE_RE = re.compile(
    r"(?<![A-Za-z0-9_/:-])(?:"
    r"[A-Za-z0-9_][A-Za-z0-9_-]*/gh:[0-9]+"
    r"|[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+#[0-9]+"
    r"|gh:[0-9]+[.#/][0-9A-Za-z_./-]*"
    r")"
)
TASK_RE = re.compile(r"^-\s*\[([ xX~!])\]\s+(.+?)\s*$")
FENCE_OPEN_RE = re.compile(r"^ {0,3}(`{3,}|~{3,})")
TASK_ID_RE = re.compile(r"^\s*(?:\*\*)?([0-9]+\.[0-9]+\.[0-9]+|T-[0-9]+\.[0-9]+)(?=[\s*—–-]|$)")
BLOCKED_REASON_RE = re.compile(r"(?:blocked|reason)\s*:\s*\S", re.IGNORECASE)
#: A task line's trailing status suffix written by ``mark`` (or by hand in the same format): the
#: last emoji-and-label group whose label is followed by ``:`` or a date, closing with ``)`` at the
#: end of the line or before trailing `` — evidence``. Task text that merely quotes the format
#: (``the ⏳ (implemented) state``) stays intact.
STATUS_SUFFIX_RE = re.compile(
    r"\s+(?:✅|⏳|🚫)\s*\((?:completed|implemented|Blocked)(?::|\s+\d{4}-)"
    r"(?:(?!\s(?:✅|⏳|🚫)\s*\().)*?\)(?:\s+[—–-]\s+(?:(?!(?:✅|⏳|🚫)\s*\().)*)?\s*$"
)
#: The parts of a status suffix: emoji, label, and the text inside the parentheses.
SUFFIX_PARTS_RE = re.compile(r"^(✅|⏳|🚫)\s*\((completed|implemented|Blocked):?\s*(.*?)\)(?:\s+[—–-]\s+.*)?$")
PROGRESS_HEADER_RE = re.compile(r"^(>[ \t]*\*\*Progress\*\*:[ \t]*)\d+\s*/\s*\d+\s+tasks\s*\(\d+%\)", re.MULTILINE)
LAST_UPDATED_RE = re.compile(r"^(>[ \t]*\*\*Last Updated\*\*:[ \t]*)[^\r\n]*", re.MULTILINE)
MARK_STATES = {
    "implemented": ("~", "⏳", "implemented"),
    "done": ("x", "✅", "completed"),
    "blocked": ("!", "🚫", "Blocked"),
}
_PROGRESS_WIDTH = 10
_PROGRESS_FILLED = "█"
_PROGRESS_EMPTY = "░"


@dataclass(frozen=True)
class Task:
    """One authoritative Markdown checklist task and its derived state."""

    marker: str
    text: str

    @property
    def state(self) -> str:
        """Return the stable user-facing state represented by the task marker."""
        return {" ": "not-started", "~": "verification-pending", "x": "verified", "!": "blocked"}[
            self.marker.lower()
        ]


@dataclass(frozen=True)
class PlanStatus:
    """Read-only lifecycle, progress, and diagnostics derived for one plan."""

    plan: str
    implements: tuple[str, ...]
    lifecycle: str
    total: int
    not_started: int
    verification_pending: int
    verified: int
    blocked: int
    next_task: str | None
    problems: tuple[str, ...]
    warnings: tuple[str, ...] = ()


def parse_implements(index_text: str) -> tuple[str, ...]:
    """Return ordered, de-duplicated requirement, tracker, or issue targets for a plan.

    A bare ``#<n>`` is canonicalized to ``gh:<n>`` on read so plans written
    before the issue-reference convention still resolve. The tuple keeps the
    input order, which keeps a plan's own target list stable in diagnostics.
    """
    match = IMPLEMENTS_RE.search(index_text)
    if not match:
        return ()
    value = match.group(1)
    found = [(item.start(), item.group(0)) for item in TARGET_RE.finditer(value)]
    found.extend(
        (item.start(), f"gh:{item.group(1)}") for item in ISSUE_INPUT_RE.finditer(value)
    )
    found.sort(key=lambda item: item[0])
    return tuple(dict.fromkeys(target for _, target in found))


def canonicalization_warnings(index_text: str) -> tuple[str, ...]:
    """Return non-fatal warnings for bare issue inputs that will be canonicalized.

    The warning does not change the command's exit code: the plan remains
    readable, and the next write of the target line uses the canonical form.
    """
    match = IMPLEMENTS_RE.search(index_text)
    if not match:
        return ()
    value = match.group(1)
    warnings = [
        f"canonicalize #{item.group(1)} to gh:{item.group(1)}"
        for item in ISSUE_INPUT_RE.finditer(value)
    ]
    warnings.extend(
        f"issue-shaped target is not valid: {item.group(0)}; "
        "use gh:<n> or gh:<owner>/<repo>#<n>"
        for item in INVALID_ISSUE_RE.finditer(value)
    )
    return tuple(warnings)


def _task_line_numbers(execution_text: str) -> Iterator[tuple[int, str]]:
    """Yield ``(line index, task id)`` for every real execution-task line, in document order.

    The same rule as ``_task_lines``: fenced blocks are skipped and the text must begin with a
    task id. Lines are split on ``\n`` only, so indices match the lines ``mark_task`` rewrites
    even when the text holds other line-break characters (form feeds, U+2028).
    """
    fence_char = ""
    fence_length = 0
    for index, line in enumerate(execution_text.split("\n")):
        line = line.rstrip()
        if fence_char:
            indent = len(line) - len(line.lstrip(" "))
            body = line[indent:] if indent <= 3 else ""
            if len(body) >= fence_length and body == fence_char * len(body):
                fence_char = ""
            continue
        opener = FENCE_OPEN_RE.match(line)
        if opener:
            fence_char = opener.group(1)[0]
            fence_length = len(opener.group(1))
            continue
        task = TASK_RE.match(line)
        task_id = TASK_ID_RE.match(task.group(2)) if task else None
        if task_id is not None:
            yield index, task_id.group(1)


def _task_lines(execution_text: str) -> Iterator[tuple[str, str, str]]:
    """Yield ``(marker, text, task_id)`` for every real execution-task line.

    A line qualifies when it carries one of the four checkbox markers outside a
    fenced code block and its text begins with a task id. Fences follow the
    Markdown shape: an opening run of three or more backticks or tildes (at
    most three leading spaces, optional info string) hides everything up to a
    closing run of the same character with at least the same length and nothing
    else on the line; an unclosed fence hides the rest of the document. An id
    is ``N.N.N`` or ``T-N.N`` after an optional ``**`` opener and must be
    followed by whitespace, ``*``, a dash, or the end of the line, so
    near-misses such as ``1.1.1.1``, ``T-05.1x``, and ``1.1.1:`` stay ignored.
    Duplicate ids are yielded; the caller decides which occurrence counts.
    """
    fence_char = ""
    fence_length = 0
    for line in execution_text.splitlines():
        line = line.rstrip()
        if fence_char:
            indent = len(line) - len(line.lstrip(" "))
            body = line[indent:] if indent <= 3 else ""
            if len(body) >= fence_length and body == fence_char * len(body):
                fence_char = ""
            continue
        opener = FENCE_OPEN_RE.match(line)
        if opener:
            fence_char = opener.group(1)[0]
            fence_length = len(opener.group(1))
            continue
        task = TASK_RE.match(line)
        task_id = TASK_ID_RE.match(task.group(2)) if task else None
        if task_id is None:
            continue
        yield task.group(1).lower(), task.group(2).strip(), task_id.group(1)


def parse_tasks(execution_text: str) -> tuple[Task, ...]:
    """Return the execution tasks a plan document really declares.

    Fenced examples and checkbox lines without a task id (deliverable and
    acceptance lists, quoted templates) are ignored, and a task id that appears
    more than once counts once, from its first occurrence in document order.
    """
    tasks: list[Task] = []
    seen: set[str] = set()
    for marker, text, task_id in _task_lines(execution_text):
        if task_id in seen:
            continue
        seen.add(task_id)
        tasks.append(Task(marker, text))
    return tuple(tasks)


def has_checkbox_lines(execution_text: str) -> bool:
    """Return whether a document carries at least one checklist line.

    Presence is deliberately id-agnostic: legacy execution plans may list
    tasks without ids, and migration admission must stay tolerant of them.
    Counting correctness is ``parse_tasks``' job; this predicate only answers
    "does the document look like it declares tasks at all". Fences are not
    stripped here for the same reason — a quoted checklist still proves the
    document format.
    """
    return any(TASK_RE.match(line.rstrip()) for line in execution_text.splitlines())


def next_task(tasks: tuple[Task, ...]) -> Task | None:
    """Resume verification first, otherwise start the first untouched task."""
    return next((task for task in tasks if task.marker == "~"), None) or next(
        (task for task in tasks if task.marker == " "), None
    )


def lifecycle(tasks: tuple[Task, ...]) -> str:
    """Derive the plan's Ready/Executing/Done/Blocked lifecycle from its checklist."""
    if any(task.marker == "!" for task in tasks):
        return "Blocked"
    if tasks and all(task.marker == "x" for task in tasks):
        return "Done"
    if any(task.marker in {"~", "x"} for task in tasks):
        return "Executing"
    return "Ready"


def render_progress(verified: int, total: int) -> str:
    """Render verified task progress with both visual and textual context.

    The bar deliberately rounds filled cells down so it never visually suggests that a completion
    threshold has been reached early. The accompanying rounded percentage and exact fraction make
    the display understandable when block glyphs are unavailable or difficult to distinguish.

    Args:
        verified: Number of tasks whose verification passed.
        total: Total number of tasks in the checklist.

    Returns:
        A single user-facing progress line containing ten cells, counts, and percentage.

    Raises:
        ValueError: If either count is negative or verified exceeds total.
        TypeError: If either count is not an integer.

    Example:
        >>> render_progress(1, 3)
        'Progress: [███░░░░░░░] 1/3 tasks (33%)'
    """
    if isinstance(verified, bool) or not isinstance(verified, int):
        raise TypeError("verified must be an integer")
    if isinstance(total, bool) or not isinstance(total, int):
        raise TypeError("total must be an integer")
    if verified < 0 or total < 0:
        raise ValueError("task counts cannot be negative")
    if verified > total:
        raise ValueError("verified tasks cannot exceed total tasks")

    filled = (verified * _PROGRESS_WIDTH // total) if total else 0
    percentage = round(verified / total * 100) if total else 0
    cells = (_PROGRESS_FILLED * filled) + (_PROGRESS_EMPTY * (_PROGRESS_WIDTH - filled))
    return f"Progress: [{cells}] {verified}/{total} tasks ({percentage}%)"


def inspect_plan(plan_dir: Path, root: Path | None = None) -> PlanStatus:
    """Inspect one plan directory without mutating it."""
    index_path = plan_dir / "00-index.md"
    execution_path = plan_dir / "99-execution-plan.md"
    problems: list[str] = []
    index_text = index_path.read_text(encoding="utf-8") if index_path.is_file() else ""
    execution_text = execution_path.read_text(encoding="utf-8") if execution_path.is_file() else ""
    if not index_path.is_file():
        problems.append("missing required 00-index.md")
    if not execution_path.is_file():
        problems.append("missing required 99-execution-plan.md")
    implements = parse_implements(index_text)
    if not implements:
        problems.append("00-index.md must declare one or more requirement or tracker targets in **Implements**")
    warnings = canonicalization_warnings(index_text)
    tasks = parse_tasks(execution_text)
    if not tasks:
        problems.append("99-execution-plan.md contains no execution tasks")
    for task in tasks:
        if task.marker == "!" and not BLOCKED_REASON_RE.search(task.text):
            problems.append(f"blocked task lacks a visible 'Blocked: <reason>': {task.text}")
    counts = {marker: sum(task.marker == marker for task in tasks) for marker in (" ", "~", "x", "!")}
    candidate = next_task(tasks)
    display = str(plan_dir.resolve())
    if root is not None:
        try:
            display = plan_dir.resolve().relative_to(root.resolve()).as_posix()
        except ValueError:
            pass
    return PlanStatus(
        plan=display,
        implements=implements,
        lifecycle=lifecycle(tasks),
        total=len(tasks),
        not_started=counts[" "],
        verification_pending=counts["~"],
        verified=counts["x"],
        blocked=counts["!"],
        next_task=candidate.text if candidate else None,
        problems=tuple(problems),
        warnings=warnings,
    )


class MarkError(ValueError):
    """A ``mark`` request that cannot be applied; the plan is left unchanged."""


def mark_task(execution_text: str, task_id: str, state: str, note: str | None, now: str) -> str:
    """Return the plan text with one task transition recorded.

    The counted (first) occurrence of ``task_id`` gets the state's marker and a fresh status
    suffix — ``⏳ (implemented: <now>)``, ``✅ (completed: <now>)``, or ``🚫 (Blocked: <note>;
    <now>)`` — replacing any previous suffix; a note is carried inside the suffix. The Progress
    header (verified / total) and the Last Updated stamp are refreshed when the plan has them.
    Repeating a transition the task already shows changes nothing, so the call is idempotent.

    Args:
        execution_text: The current ``99-execution-plan.md`` text.
        task_id: A task id such as ``1.1.2`` or ``T-03.1``.
        state: ``implemented``, ``done``, or ``blocked``.
        note: Optional text for the suffix; required for ``blocked`` (the visible reason).
        now: The timestamp to record, ``YYYY-MM-DD HH:MM``.

    Returns:
        The updated plan text.

    Raises:
        MarkError: For an unknown state, a missing blocked reason, or an id the plan does not
            declare as a task.

    Example:
        >>> mark_task("- [ ] 1.1.1 Do it", "1.1.1", "done", None, "2026-01-02 03:04")
        '- [x] 1.1.1 Do it ✅ (completed: 2026-01-02 03:04)'
    """
    if state not in MARK_STATES:
        raise MarkError(f"unknown state {state!r}; use implemented, done, or blocked")
    if state == "blocked" and not (note and note.strip()):
        raise MarkError("a blocked task needs --note with the visible reason")
    marker, emoji, label = MARK_STATES[state]
    lines = execution_text.split("\n")
    index = next((i for i, tid in _task_line_numbers(execution_text) if tid == task_id), None)
    if index is None:
        raise MarkError(f"no execution task {task_id} in the plan")
    line = lines[index]
    ending = "\r" if line.endswith("\r") else ""
    task = TASK_RE.match(line.rstrip())
    current = STATUS_SUFFIX_RE.search(task.group(2))
    note_text = note.strip() if note and note.strip() else ""
    if task.group(1).lower() == marker and current and _same_status(current.group(0), emoji, label, note_text):
        return execution_text
    body = STATUS_SUFFIX_RE.sub("", task.group(2).strip())
    detail = f"Blocked: {note_text}; {now}" if state == "blocked" else \
        f"{label}: {now}" + (f"; {note_text}" if note_text else "")
    lines[index] = f"- [{marker}] {body} {emoji} ({detail}){ending}"
    text = "\n".join(lines)
    tasks = parse_tasks(text)
    verified = sum(task.marker == "x" for task in tasks)
    percentage = round(verified / len(tasks) * 100) if tasks else 0
    text = PROGRESS_HEADER_RE.sub(lambda m: f"{m.group(1)}{verified}/{len(tasks)} tasks ({percentage}%)", text, count=1)
    return LAST_UPDATED_RE.sub(lambda m: f"{m.group(1)}{now}", text, count=1)


def _same_status(suffix: str, emoji: str, label: str, note: str) -> bool:
    """Tell whether an existing status suffix already records this state and exactly this note.

    ``mark`` writes ``Blocked: <reason>; <time>`` for a block and ``<label>: <time>[; <note>]``
    otherwise; the note is compared against the segment the same state writes.
    """
    parts = SUFFIX_PARTS_RE.match(suffix.strip())
    if not parts or parts.group(1) != emoji or parts.group(2) != label:
        return False
    inner = parts.group(3)
    if label == "Blocked":
        return inner.rsplit("; ", 1)[0] == note
    recorded = inner.split("; ", 1)[1] if "; " in inner else ""
    return not note or recorded == note


def _write_atomically(path: Path, text: str) -> None:
    """Replace a file's content so a crash leaves either the old or the new plan, never a torn one.

    The new text goes to a temporary file beside the target (same filesystem), is flushed to disk,
    and is then renamed over the target. A symlinked plan is resolved first so the link stays a
    link; the original file's permission bits are kept.
    """
    target = path.resolve()
    temporary = target.with_name(f".{target.name}.{os.getpid()}.tmp")
    try:
        with temporary.open("w", encoding="utf-8", newline="") as handle:
            handle.write(text)
            handle.flush()
            os.fsync(handle.fileno())
        os.chmod(temporary, target.stat().st_mode & 0o7777)
        os.replace(temporary, target)
    finally:
        if temporary.exists():
            temporary.unlink()


def mark_main(argv: list[str]) -> int:
    """Record one task transition in a plan and print its progress bar."""
    parser = argparse.ArgumentParser(prog="codeops_plan.py mark", description=mark_task.__doc__.split("\n")[0])
    parser.add_argument("--root", type=Path, default=Path.cwd())
    parser.add_argument("--plan", type=Path, required=True, help="the plan directory")
    parser.add_argument("--task", required=True, help="task id, for example 1.1.2 or T-03.1")
    parser.add_argument("--state", required=True, choices=sorted(MARK_STATES))
    parser.add_argument("--note", help="text carried in the status suffix; the reason when blocked")
    args = parser.parse_args(argv)
    plan_dir = args.plan if args.plan.is_absolute() else args.root.resolve() / args.plan
    path = plan_dir / "99-execution-plan.md"
    if not path.is_file():
        print(f"codeops_plan.py mark: missing {path}", file=sys.stderr)
        return 2
    with path.open(encoding="utf-8", newline="") as handle:  # keep CRLF files byte-stable
        original = handle.read()
    try:
        updated = mark_task(original, args.task, args.state, args.note, datetime.now().strftime("%Y-%m-%d %H:%M"))
    except MarkError as error:
        print(f"codeops_plan.py mark: {error}", file=sys.stderr)
        return 2
    if updated != original:
        _write_atomically(path, updated)
    tasks = parse_tasks(updated)
    print(render_progress(sum(task.marker == "x" for task in tasks), len(tasks)))
    return 0


def discover_plans(root: Path, *, include_archived: bool = False) -> tuple[Path, ...]:
    """Discover live plan directories by their execution plan.

    Live reports exclude the archive trees by default; the close-ledger reader
    passes ``include_archived=True`` because an issue can still be awaiting a
    merge after its plan was archived.
    """
    paths = set((root / "plans").glob("*/99-execution-plan.md"))
    paths.update((root / "codeops" / "features").glob("*/plans/*/99-execution-plan.md"))
    if include_archived:
        paths.update((root / "plans" / "_archive").glob("**/99-execution-plan.md"))
        paths.update((root / "codeops" / "_archive").glob("**/99-execution-plan.md"))
    return tuple(sorted(path.parent for path in paths))


#: The close-ledger heading. The section ends at the next level-two heading.
CLOSES_HEADING_RE = re.compile(r"^##\s+Issue closes\s*$")


def parse_issue_closes(findings_text: str) -> tuple[dict[str, str], ...]:
    """Return the close-ledger rows from one `05-findings.md` text.

    Fenced examples are ignored, as are the header, the separator, and any row
    that does not carry the five published columns. The values are returned as
    written; the state keeps its full text, including a `blocked (<reason>)`.
    """
    rows: list[dict[str, str]] = []
    in_section = False
    in_fence = False
    for line in findings_text.split("\n"):
        stripped = line.strip()
        if stripped.startswith(("```", "~~~")):
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        if not in_section:
            if CLOSES_HEADING_RE.match(line):
                in_section = True
            continue
        if line.startswith("## "):
            break
        if not stripped.startswith("|"):
            continue
        cells = [cell.strip().strip("`") for cell in stripped.strip("|").split("|")]
        if len(cells) != 5:
            continue
        if cells[0].lower() == "issue":
            continue
        if set(cells[0]) <= set("-: "):
            continue
        issue, pr, commits, branch, state = cells
        if not issue:
            continue
        rows.append(
            {
                "issue": issue,
                "pr": pr,
                "commits": commits,
                "branch": branch,
                "state": state,
            }
        )
    return tuple(rows)


def collect_issue_closes(root: Path, *, pending_only: bool = False) -> tuple[dict[str, str], ...]:
    """Collect close-ledger rows from every discovered live and archived plan.

    ``pending_only`` keeps the scan set the pending-close mode acts on:
    `awaiting merge`, `blocked`, and `stale`. Terminal `declined` and
    `closed #n` rows are dropped so a second run cannot re-propose them.
    """
    entries: list[dict[str, str]] = []
    for plan_dir in discover_plans(root, include_archived=True):
        ledger = plan_dir / "05-findings.md"
        if not ledger.is_file():
            continue
        try:
            text = ledger.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        try:
            plan = plan_dir.resolve().relative_to(root.resolve()).as_posix()
        except ValueError:
            plan = str(plan_dir)
        for row in parse_issue_closes(text):
            if pending_only and not row["state"].startswith(
                ("awaiting merge", "blocked", "stale")
            ):
                continue
            entries.append({"plan": plan, **row})
    return tuple(entries)


def closes_main(argv: list[str]) -> int:
    """Print the close-ledger rows from live and archived plans."""
    parser = argparse.ArgumentParser(
        prog="codeops_plan.py closes", description="List the issue-close ledger rows."
    )
    parser.add_argument("--root", type=Path, default=Path.cwd())
    parser.add_argument("--json", action="store_true")
    parser.add_argument(
        "--pending",
        action="store_true",
        help="keep only awaiting merge, blocked, and stale rows",
    )
    args = parser.parse_args(argv)
    root = args.root.resolve()
    entries = collect_issue_closes(root, pending_only=args.pending)
    if args.json:
        print(json.dumps({"closes": list(entries)}, indent=2))
    else:
        for entry in entries:
            print(f"{entry['plan']}: {entry['issue']} ({entry['state']})")
    return 0


def rd_delivery(statuses: tuple[PlanStatus, ...]) -> dict[str, str]:
    """Derive each RD's delivery state from its implementing plan or plans."""
    grouped: dict[str, list[str]] = {}
    for status in statuses:
        for rd_id in status.implements:
            if not rd_id.rsplit("/", 1)[-1].startswith("RD-"):
                continue
            grouped.setdefault(rd_id, []).append(status.lifecycle)
    result: dict[str, str] = {}
    for rd_id, states in grouped.items():
        if "Blocked" in states:
            result[rd_id] = "Blocked"
        elif states and all(state == "Done" for state in states):
            result[rd_id] = "Done"
        elif any(state == "Executing" for state in states):
            result[rd_id] = "Executing"
        else:
            result[rd_id] = "Ready"
    return result



#: Exact deliver-plan discovery marker line in a plan register.

FENCE_OPEN_RE = re.compile(r"^ {0,3}(`{3,}|~{3,})")


def fence_step(state, line):
    """Track a Markdown fence and tell whether a line is inside or opens/closes one.

    ``state`` is ``None`` or a ``(character, length)`` tuple. Closing requires
    the same fence character with at least the opening run length and no
    trailing info text.
    """
    if state is not None:
        character, length = state
        match = re.match(r"^ {0,3}(`{3,}|~{3,})\s*$", line)
        if match and match.group(1)[0] == character and len(match.group(1)) >= length:
            return None, True
        return state, True
    match = FENCE_OPEN_RE.match(line)
    if match:
        token = match.group(1)
        return (token[0], len(token)), True
    return None, False


DELIVER_MARKER_LINE_RE = re.compile(r"^<!--\s*codeops:deliver-plan v1 issue=([1-9][0-9]*)\s*-->$")


def _split_plan_row(line: str) -> list[str]:
    """Split one Markdown table row on unescaped pipes into trimmed cells."""
    stripped = line.strip()
    if not (stripped.startswith("|") and stripped.endswith("|")):
        return []
    cells: list[str] = []
    current: list[str] = []
    index = 1
    end = len(stripped) - 1
    while index < end:
        char = stripped[index]
        if char == "\\" and index + 1 < end:
            current.append(char)
            current.append(stripped[index + 1])
            index += 2
            continue
        if char == "|":
            cells.append("".join(current).strip())
            current = []
            index += 1
            continue
        current.append(char)
        index += 1
    cells.append("".join(current).strip())
    return cells


def _deliver_marker_info(register_text: str, issue: int) -> tuple[bool, str | None, int]:
    """Return marker presence, base, and open-question count for a register."""
    lines = register_text.splitlines()
    marker_index = -1
    for index, line in enumerate(lines):
        match = DELIVER_MARKER_LINE_RE.match(line.strip())
        if match and int(match.group(1)) == issue:
            marker_index = index
            break
    if marker_index < 0:
        return False, None, 0
    base: str | None = None
    for line in lines[marker_index + 1 :]:
        match = re.match(r"^Base:\s*(\S.*?)\s*$", line.strip())
        if match:
            base = match.group(1)
            break
        if line.strip().startswith("|"):
            break
    open_count = 0
    header_index = -1
    for index in range(marker_index + 1, len(lines)):
        cells = _split_plan_row(lines[index])
        if len(cells) >= 7 and cells[0] == "Q" and cells[1] == "AR":
            header_index = index
            break
    if header_index >= 0:
        for line in lines[header_index + 1 :]:
            cells = _split_plan_row(line)
            if len(cells) != 7:
                if line.strip().startswith("|"):
                    continue
                break
            if set(cells[0]) <= set("-: "):
                continue
            if cells[4].strip() == "open":
                open_count += 1
    return True, base, open_count



def _deliver_gate_passed(register_text: str) -> bool:
    """Return whether the register Status header starts with a passing gate marker."""
    fence = None
    for line in register_text.splitlines():
        fence, ignored = fence_step(fence, line)
        if ignored:
            continue
        match = re.match(r"^>\s*\*\*Status\*\*:\s*(.*)$", line.strip())
        if match:
            status = match.group(1).strip()
            return status.startswith("✅") and "GATE PASSED" in status and "BLOCKED" not in status
    return False


def _implements_matches(index_text: str, issue: int, repository: str | None) -> bool:
    """Return whether an Implements line matches issue and optional repository."""
    for target in parse_implements(index_text):
        if target == f"gh:{issue}":
            return True
        if target.startswith("gh:") and "#" in target:
            repo_part, number = target[3:].rsplit("#", 1)
            if (
                number == str(issue)
                and repository is not None
                and repo_part.casefold() == repository.casefold()
            ):
                return True
    return False


def _git_plan_output(root: Path, args: list[str]) -> tuple[int, str, str]:
    """Run one bounded Git command for ref-based plan discovery."""
    try:
        completed = subprocess.run(
            ["git", *args],
            cwd=str(root),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=30,
            check=False,
            shell=False,
        )
    except (OSError, subprocess.SubprocessError):
        return 1, "", "git failed"
    return completed.returncode, completed.stdout, completed.stderr


def _deliver_plan_error(message: str) -> int:
    """Print an invalid-input JSON error envelope and return exit status 1."""
    print(json.dumps({"ok": False, "code": "invalid-input", "message": message}))
    return 1


def deliver_plan_main(argv: list[str]) -> int:
    """Discover deliver plans for one issue from the worktree or a Git ref."""
    parser = argparse.ArgumentParser(
        prog="codeops_plan.py deliver-plan",
        description="Discover deliver plans by marker or Implements.",
    )
    parser.add_argument("--root", type=Path, default=Path.cwd())
    parser.add_argument("--issue", type=int, required=True)
    parser.add_argument("--repository")
    parser.add_argument("--ref")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    if args.issue <= 0:
        return _deliver_plan_error("issue must be a positive integer")
    if args.repository is not None:
        if (
            not isinstance(args.repository, str)
            or not re.fullmatch(r"[^/\s]+/[^/\s]+", args.repository)
        ):
            return _deliver_plan_error("repository must be OWNER/REPO")
    root = args.root.resolve()
    if not root.is_dir():
        return _deliver_plan_error("the repository root is not a directory")

    if args.ref is not None:
        code, output, _ = _git_plan_output(root, ["rev-parse", "--verify", "--quiet", f"{args.ref}^{{commit}}"])
        if code != 0 or not output.strip():
            return _deliver_plan_error("the ref could not be resolved")
        commit = output.strip()
        code, output, _ = _git_plan_output(root, ["ls-tree", "-r", "--name-only", commit])
        if code != 0:
            return _deliver_plan_error("the ref tree could not be read")
        tree_files = {line.strip() for line in output.splitlines() if line.strip()}
        plan_dirs_set: set[str] = set()
        for path in tree_files:
            parts = path.split("/")
            if parts[0] == "plans" and len(parts) >= 3 and parts[1] != "_archive":
                plan_dirs_set.add(f"plans/{parts[1]}")
            if (
                len(parts) >= 6
                and parts[0] == "codeops"
                and parts[1] == "features"
                and parts[2] != "_archive"
                and parts[3] == "plans"
                and parts[4] != "_archive"
            ):
                plan_dirs_set.add(f"codeops/features/{parts[2]}/plans/{parts[4]}")
        plan_dirs = sorted(plan_dirs_set)
        cache: dict[str, str | None] = {}

        def read_file(plan_rel: str, name: str) -> str | None:
            full = f"{plan_rel}/{name}"
            if full not in tree_files:
                return None
            if full in cache:
                return cache[full]
            code, text, _ = _git_plan_output(root, ["show", f"{commit}:{full}"])
            value = text if code == 0 else None
            cache[full] = value
            return value

        def plan_files(plan_rel: str) -> set[str]:
            prefix = plan_rel + "/"
            return {
                path[len(prefix) :]
                for path in tree_files
                if path.startswith(prefix) and "/" not in path[len(prefix) :]
            }
    else:
        plan_dirs_set = set()
        for pattern in ("plans/*", "codeops/features/*/plans/*"):
            for path in root.glob(pattern):
                if not path.is_dir() or path.name == "_archive":
                    continue
                try:
                    rel = path.resolve().relative_to(root).as_posix()
                except ValueError:
                    continue
                if "_archive" in rel.split("/"):
                    continue
                plan_dirs_set.add(rel)
        plan_dirs = sorted(plan_dirs_set)

        def read_file(plan_rel: str, name: str) -> str | None:
            path = root / plan_rel / name
            if not path.is_file() or path.is_symlink():
                return None
            try:
                return path.read_text(encoding="utf-8")
            except (OSError, UnicodeDecodeError):
                return None

        def plan_files(plan_rel: str) -> set[str]:
            directory = root / plan_rel
            if not directory.is_dir():
                return set()
            return {
                path.name
                for path in directory.iterdir()
                if path.is_file() and not path.is_symlink()
            }

    matches: list[dict[str, object]] = []
    for plan_rel in plan_dirs:
        register_text = read_file(plan_rel, "00-ambiguity-register.md")
        index_text = read_file(plan_rel, "00-index.md")
        marker = False
        base: str | None = None
        open_questions = 0
        if register_text is not None:
            marker, base, open_questions = _deliver_marker_info(register_text, args.issue)
        implements = bool(index_text and _implements_matches(index_text, args.issue, args.repository))
        if not marker and not implements:
            continue
        files = plan_files(plan_rel)
        gate_passed = bool(register_text and _deliver_gate_passed(register_text))
        missing: list[str] = []
        if "00-ambiguity-register.md" not in files:
            missing.append("00-ambiguity-register.md")
        for required in (
            "00-index.md",
            "01-requirements.md",
            "02-current-state.md",
            "07-testing-strategy.md",
            "99-execution-plan.md",
        ):
            if required not in files:
                missing.append(required)
        if not any(name.startswith("03-") and name.endswith(".md") for name in files):
            missing.append("03-*.md")
        complete = not missing and gate_passed
        matches.append(
            {
                "plan": plan_rel,
                "marker": marker,
                "implements": implements,
                "gatePassed": gate_passed,
                "complete": complete,
                "missing": missing,
                "base": base,
                "openQuestions": open_questions,
            }
        )
    payload = {"issue": args.issue, "count": len(matches), "matches": matches}
    if args.json:
        print(json.dumps(payload, indent=2))
    else:
        for match in matches:
            print(
                f"{match['plan']}: marker={match['marker']} implements={match['implements']} "
                f"complete={match['complete']} open={match['openQuestions']}"
            )
        print(f"{len(matches)} plan(s) match issue #{args.issue}")
    return 0



def build_parser() -> argparse.ArgumentParser:
    """Build the command-line parser for read-only plan inspection."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path.cwd())
    parser.add_argument("--plan", type=Path, help="inspect one plan directory")
    output = parser.add_mutually_exclusive_group()
    output.add_argument("--json", action="store_true")
    output.add_argument(
        "--progress-bar",
        action="store_true",
        help="render verified task progress as an accessible ten-cell bar",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    """Inspect selected plans (read-only), record a task transition, or list close rows."""
    argv = sys.argv[1:] if argv is None else argv
    if argv[:1] == ["mark"]:
        return mark_main(argv[1:])
    if argv[:1] == ["closes"]:
        return closes_main(argv[1:])
    if argv[:1] == ["deliver-plan"]:
        return deliver_plan_main(argv[1:])
    args = build_parser().parse_args(argv)
    root = args.root.resolve()
    plan_dirs = (args.plan if args.plan.is_absolute() else root / args.plan,) if args.plan else discover_plans(root)
    statuses = tuple(inspect_plan(path, root) for path in plan_dirs)
    payload = {"plans": [asdict(status) for status in statuses], "requirements": rd_delivery(statuses)}
    if args.json:
        print(json.dumps(payload, indent=2))
    elif args.progress_bar:
        for status in statuses:
            print(render_progress(status.verified, status.total))
    else:
        for status in statuses:
            progress = f"{status.verified}/{status.total} verified"
            print(f"{status.plan}: {status.lifecycle} ({progress})")
            if status.next_task:
                print(f"  next: {status.next_task}")
            for problem in status.problems:
                print(f"  ERROR: {problem}")
            for warning in status.warnings:
                print(f"  WARNING: {warning}")
    return 1 if any(status.problems for status in statuses) else 0


if __name__ == "__main__":
    sys.exit(main())
