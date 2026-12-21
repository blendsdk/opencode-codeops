#!/usr/bin/env python3
"""Deterministic deliver protocol helpers.

The helper owns deliver register initialization, question parking, answer
selection, plan digests, preflight state, question-mode classification,
outcome/status rendering, and stage derivation. Every command prints one JSON
object to standard output.

Usage:
  python3 codeops_deliver.py plan-digest --root . --plan-dir PLAN
  python3 codeops_deliver.py preflight-state --root . --plan-dir PLAN
  python3 codeops_deliver.py check-questions --visibility private|public|internal|unknown --questions FILE
  python3 codeops_deliver.py register-init --root . --plan-dir PLAN --issue N --base BASE
  python3 codeops_deliver.py park --root . --plan-dir PLAN --issue N --issue-file FILE \
      --visibility private|public|internal|unknown --questions FILE
  python3 codeops_deliver.py resolve-answers --root . --plan-dir PLAN --issue N \
      --issue-file FILE --login LOGIN --visibility private|public|internal|unknown \
      [--rederived FILE] [--paraphrases FILE]
  python3 codeops_deliver.py classify-question --result-file FILE
  python3 codeops_deliver.py report --issue N --outcome done|parked|stopped --reason-code CODE \
      [--issue-ref M] [--branch BRANCH|none] [--commits SHA,...|none] \
      [--verification pass|fail|"not run"]
  python3 codeops_deliver.py stage --root . --plan-dir PLAN --open-questions N \
      --current-head SHA --outcome-pushed true|false --worktree-clean true|false \
      --evidence-committed true|false --roadmap-state done|pending|absent

The script targets Python 3.8 and the standard library only.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

sys.path.insert(0, str(Path(__file__).resolve().parent))
from codeops_repo import scrub_text  # noqa: E402
from codeops_plan import fence_step, parse_issue_closes, parse_tasks  # noqa: E402

#: Fixed outcome reason catalog keyed by stable code; every text stays within 120 characters.
REASON_CATALOG: Dict[str, str] = {
    "verified": "delivery verified and pushed",
    "already-done": "already complete",
    "follow-up-complete": "delivery complete; follow-up finished",
    "questions-open": "questions parked on the issue",
    "answers-waiting": "waiting for trusted answers",
    "repo-disabled": "repository integration is off; run setup-repo first",
    "provider-unavailable": "no supported hosting provider was detected",
    "unsupported-host": "hosting provider is not supported",
    "cli-unavailable": "the gh CLI is unavailable",
    "rate-limited": "tracker rate limit reached",
    "adapter-error": "tracker request failed",
    "timeout-unknown": "tracker mutation timed out with unknown outcome",
    "issue-missing": "issue not found",
    "issue-closed": "issue is closed",
    "issue-pull-request": "issue reference is a pull request",
    "issue-security-marked": "issue is security-marked",
    "issue-assigned-other": "issue is assigned to another account",
    "account-unavailable": "running account identity is unavailable",
    "blocked-by-open": "blocked by an open issue",
    "relation-unreadable": "issue dependency relation is unreadable",
    "comments-truncated": "issue comment read is truncated",
    "base-unavailable": "base branch is missing or unreadable",
    "branch-unavailable": "issue branch is missing or unreadable",
    "branch-behind-remote": "branch is behind remote",
    "branch-diverged": "branch diverged from remote",
    "dirty-tree-other": "dirty tree from #M; rerun #M first",
    "dirty-tree": "dirty tree; commit or stash first",
    "no-deliver-plan": "no deliver plan for this issue",
    "multiple-plans": "multiple deliver plans match this issue",
    "invalid-register": "deliver register is malformed",
    "invalid-state": "repository state is invalid for this run",
    "invalid-input": "run input is invalid",
    "comment-too-large": "rendered comment exceeds the size limit",
    "foreign-author": "branch contains commits by another author",
    "feature-required": "feature required in nested layout",
    "preflight-blocked": "preflight is blocked",
    "preflight-finding": "preflight needs a user ruling",
    "preflight-iteration-bound": "preflight iteration limit reached",
    "ci-red": "CI is red or paused after the automatic fix",
    "ci-watch-active": "CI watch is still active",
    "merge-conflict": "merge conflict",
    "hook-failed": "commit hook failed",
    "credentials-unavailable": "credentials are unavailable",
    "permission-denied": "permission denied for a required action",
    "follow-up-failed": "follow-up failed; delivery is pushed",
    "security-question": "security question cannot be parked on this repository",
    "user-cancelled": "user ended the interactive run",
    "verify-unavailable": "verification command is unavailable",
    "blocked-task": "plan has an unresolved blocked task",
}

#: Closed origin enum for deliver question records.
ORIGINS = (
    "scope",
    "planning",
    "file-split",
    "complexity",
    "preflight-finding",
    "execution",
    "security-finding",
    "follow-up",
)
#: Visibility values accepted by helper security checks.
VISIBILITIES = ("private", "public", "internal", "unknown")
#: Bounds shared with the adapter comment and option contracts.
MAX_COMMENT = 60000
MAX_OPTIONS = 26
MIN_OPTIONS = 2
MAX_PARAPHRASE = 500
#: Branch/base reference syntax accepted by deliver helpers.
REF_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$")
#: Delivery register and comment markers understood by the helper.
DELIVER_HEADING_RE = re.compile(r"^##\s+Deliver questions\s*$")
MARKER_RE = re.compile(r"^<!--\s*codeops:deliver-plan v1 issue=([1-9][0-9]*)\s*-->$")
QUESTIONS_MARKER_RE = re.compile(
    r"^<!--\s*codeops:deliver-questions v1 body=([0-9a-f]{16})\s*-->$"
)
QUESTIONS_MARKER_ANY_RE = re.compile(
    r"<!--\s*codeops:deliver-questions v1 body=([0-9a-f]{16})\s*-->"
)
#: Fixed deliver questions table columns and separator.
DELIVER_COLUMNS = ["Q", "AR", "Question", "Options", "Status", "Answer", "Comment"]
DELIVER_HEADER_LINE = "| Q | AR | Question | Options | Status | Answer | Comment |"
DELIVER_SEPARATOR_LINE = "|---|----|----------|---------|--------|--------|---------|"
#: Control-character run collapsed before table or comment output.
CONTROL_RUN_RE = re.compile(r"[\r\n\t\x00-\x1f\x7f-\x9f]+")
#: Option labels rendered in question comments.
OPTION_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"


class LocalError(Exception):
    """A refused operation with a closed local code and exit status 1."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def _print(payload: Dict[str, Any]) -> None:
    """Print one JSON payload object to standard output."""
    print(json.dumps(payload, ensure_ascii=False))


def _ok(payload: Dict[str, Any]) -> int:
    """Print a success envelope with extra fields and return exit status 0."""
    _print({"ok": True, **payload})
    return 0


def _fail(error: LocalError) -> int:
    """Print a closed refusal envelope and return exit status 1."""
    _print({"ok": False, "code": error.code, "message": error.message})
    return 1


def _resolve_root(root_text: str) -> Path:
    """Resolve and validate the repository root directory, or raise invalid-input."""
    try:
        root = Path(root_text).resolve(strict=True)
    except (OSError, ValueError, RuntimeError):
        raise LocalError("invalid-input", "the repository root could not be resolved")
    if not root.is_dir():
        raise LocalError("invalid-input", "the repository root is not a directory")
    return root


def _resolve_plan_dir(root: Path, plan_text: str) -> Path:
    """Resolve a plan directory against the repository root, rejecting escapes."""
    candidate = Path(plan_text)
    if not candidate.is_absolute():
        candidate = root / candidate
    try:
        resolved = candidate.resolve(strict=False)
    except (OSError, RuntimeError):
        raise LocalError("invalid-input", "the plan directory could not be resolved")
    try:
        resolved.relative_to(root)
    except ValueError:
        raise LocalError("invalid-input", "the plan directory escapes the repository root")
    return resolved


def _register_path(root: Path, plan_dir: Path) -> Path:
    """Return the contained register path for a plan, rejecting symlink escapes."""
    path = plan_dir / "00-ambiguity-register.md"
    try:
        resolved = path.resolve(strict=False)
    except (OSError, RuntimeError):
        raise LocalError("invalid-input", "the register path could not be resolved")
    try:
        resolved.relative_to(plan_dir)
    except ValueError:
        raise LocalError("invalid-input", "the register path escapes the plan folder")
    if path.is_symlink():
        raise LocalError("invalid-input", "the register path must not be a symlink")
    return path


def _validate_ref(value: str, label: str) -> str:
    """Validate a branch or path reference and raise invalid-input when malformed."""
    if not isinstance(value, str) or not REF_RE.fullmatch(value or "") or ".." in (value or ""):
        raise LocalError("invalid-input", f"{label} is not a valid reference")
    return value


def _scrub(text: str, root: Path) -> str:
    """Scrub tracker-derived text with the adapter scrubber and collapse control runs."""
    scrubbed, _ = scrub_text(text, root)
    collapsed = CONTROL_RUN_RE.sub(" ", scrubbed)
    return collapsed


def _escape_cell(text: str) -> str:
    """Collapse control runs and escape backslashes and pipes for one table cell."""
    collapsed = CONTROL_RUN_RE.sub(" ", text)
    return collapsed.replace("\\", "\\\\").replace("|", "\\|")


def _unescape_cell(text: str) -> str:
    """Decode escaped backslashes and pipes from one table cell."""
    result: List[str] = []
    index = 0
    while index < len(text):
        char = text[index]
        if char == "\\" and index + 1 < len(text) and text[index + 1] in ("\\", "|"):
            result.append(text[index + 1])
            index += 2
            continue
        result.append(char)
        index += 1
    return "".join(result)


def _split_row(line: str) -> List[str]:
    """Split one Markdown table row on unescaped pipes into trimmed cells."""
    stripped = line.strip()
    if not (stripped.startswith("|") and stripped.endswith("|")) or len(stripped) < 2:
        raise LocalError("invalid-register", "malformed register table row")
    cells: List[str] = []
    current: List[str] = []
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
            cells.append(_unescape_cell("".join(current).strip()))
            current = []
            index += 1
            continue
        current.append(char)
        index += 1
    cells.append(_unescape_cell("".join(current).strip()))
    return cells


def _render_row(cells: List[str]) -> str:
    """Render escaped table cells as one Markdown table row."""
    return "| " + " | ".join(_escape_cell(cell) for cell in cells) + " |"


def _strip_eol(line: str) -> str:
    """Remove a line's trailing CR/LF characters."""
    return line.rstrip("\r\n")


def _atomic_write(path: Path, text: str) -> None:
    """Atomically replace a file with UTF-8 text, preserving permissions."""
    path.parent.mkdir(parents=True, exist_ok=True)
    target = path.resolve()
    temporary = target.with_name(f".{target.name}.{os.getpid()}.tmp")
    try:
        with temporary.open("w", encoding="utf-8", newline="") as handle:
            handle.write(text)
            handle.flush()
            os.fsync(handle.fileno())
        if target.exists():
            os.chmod(temporary, target.stat().st_mode & 0o7777)
        os.replace(temporary, target)
    finally:
        if temporary.exists():
            temporary.unlink()


def _find_shared_table(
    lines: List[str],
) -> Tuple[int, int, List[str], List[int]]:
    """Return header index, last row index, header cells, and data-row indices."""
    header_index = -1
    header_cells: List[str] = []
    for index, line in enumerate(lines):
        stripped = _strip_eol(line).strip()
        if not stripped.startswith("|"):
            continue
        try:
            cells = _split_row(stripped)
        except LocalError:
            continue
        if len(cells) == 6 and cells[0] == "#" and cells[1].lower() == "category":
            header_index = index
            header_cells = cells
            break
    if header_index < 0:
        raise LocalError("invalid-register", "the shared register table was not found")
    sep_index = header_index + 1
    if sep_index >= len(lines):
        raise LocalError("invalid-register", "the shared register separator is missing")
    sep_cells = _split_row(_strip_eol(lines[sep_index]).strip())
    if len(sep_cells) != 6 or any(set(cell) - set("-: ") for cell in sep_cells):
        raise LocalError("invalid-register", "the shared register separator is malformed")
    row_indices: List[int] = []
    last = sep_index
    for index in range(sep_index + 1, len(lines)):
        stripped = _strip_eol(lines[index]).strip()
        if not stripped.startswith("|"):
            break
        cells = _split_row(stripped)
        if len(cells) != 6:
            raise LocalError("invalid-register", "a shared register row is malformed")
        if not re.fullmatch(r"[1-9][0-9]*", cells[0]):
            raise LocalError("invalid-register", "a shared register row has an invalid number")
        row_indices.append(index)
        last = index
    return header_index, last, header_cells, row_indices


def _find_deliver_section(lines: List[str]) -> Optional[Tuple[int, int]]:
    """Locate the level-two Deliver questions section bounds in register lines."""
    start = -1
    for index, line in enumerate(lines):
        if DELIVER_HEADING_RE.match(_strip_eol(line).strip()):
            start = index
            break
    if start < 0:
        return None
    end = len(lines)
    for index in range(start + 1, len(lines)):
        if _strip_eol(lines[index]).startswith("## "):
            end = index
            break
    return start, end


def _parse_deliver_section(
    lines: List[str],
) -> Tuple[int, int, Dict[str, Any], List[Dict[str, Any]]]:
    """Parse marker, base, table header, and rows of the deliver section."""
    section = _find_deliver_section(lines)
    if section is None:
        raise LocalError("invalid-register", "the deliver questions section is missing")
    start, end = section
    body = [_strip_eol(line) for line in lines[start:end]]
    marker_lines = []
    for offset, line in enumerate(body):
        match = MARKER_RE.match(line.strip())
        if match:
            marker_lines.append((start + offset, int(match.group(1))))
    if len(marker_lines) != 1:
        raise LocalError("invalid-register", "the deliver register marker is missing or repeated")
    marker_index, issue = marker_lines[0]
    base: Optional[str] = None
    for offset, line in enumerate(body):
        absolute = start + offset
        if absolute <= marker_index:
            continue
        match = re.match(r"^Base:\s*(\S.*?)\s*$", line.strip())
        if match:
            base = match.group(1)
            break
        if line.strip().startswith("|"):
            break
    if base is None:
        raise LocalError("invalid-register", "the deliver register Base line is missing")
    if not REF_RE.fullmatch(base) or ".." in base:
        raise LocalError("invalid-register", "the deliver register Base is invalid")
    header_index = -1
    for index in range(marker_index + 1, end):
        if _strip_eol(lines[index]).strip() == DELIVER_HEADER_LINE:
            header_index = index
            break
    if header_index < 0:
        raise LocalError("invalid-register", "the deliver questions table header is missing")
    if header_index + 1 >= end:
        raise LocalError("invalid-register", "the deliver questions table separator is missing")
    separator = _split_row(_strip_eol(lines[header_index + 1]).strip())
    if len(separator) != 7 or any(set(cell) - set("-: ") for cell in separator):
        raise LocalError("invalid-register", "the deliver questions table separator is malformed")
    rows: List[Dict[str, Any]] = []
    seen_q: set = set()
    seen_ar: set = set()
    row_index = header_index + 2
    while row_index < end:
        stripped = _strip_eol(lines[row_index]).strip()
        if not stripped.startswith("|"):
            break
        cells = _split_row(stripped)
        if len(cells) != 7:
            raise LocalError("invalid-register", "a deliver questions row is malformed")
        rows.append(_parse_deliver_row(cells, seen_q, seen_ar, row_index))
        row_index += 1
    return start, end, {"marker": f"<!-- codeops:deliver-plan v1 issue={issue} -->",
                        "issue": issue, "base": base, "header_index": header_index,
                        "rows_end": row_index}, rows


def _parse_deliver_row(
    cells: List[str], seen_q: set, seen_ar: set, line_index: int
) -> Dict[str, Any]:
    """Validate and decode one deliver questions table row."""
    q_text, ar_text, question, options_text, status, answer, comment = cells
    q_match = re.fullmatch(r"Q([1-9][0-9]*)", q_text.strip())
    if not q_match:
        raise LocalError("invalid-register", "a deliver row has an invalid Q identifier")
    ar_match = re.fullmatch(r"AR-([1-9][0-9]*)", ar_text.strip())
    if not ar_match:
        raise LocalError("invalid-register", "a deliver row has an invalid AR identifier")
    q_number = int(q_match.group(1))
    ar_number = int(ar_match.group(1))
    if q_number in seen_q or ar_number in seen_ar:
        raise LocalError("invalid-register", "duplicate Q or AR identifier in deliver rows")
    seen_q.add(q_number)
    seen_ar.add(ar_number)
    if not question.strip():
        raise LocalError("invalid-register", "a deliver row has an empty question")
    try:
        options = json.loads(options_text)
    except ValueError:
        raise LocalError("invalid-register", "a deliver row has malformed options JSON")
    if (
        not isinstance(options, list)
        or not MIN_OPTIONS <= len(options) <= MAX_OPTIONS
        or any(not isinstance(option, str) or not option.strip() for option in options)
    ):
        raise LocalError("invalid-register", "a deliver row has invalid options")
    if status not in ("open", "answered"):
        raise LocalError("invalid-register", "a deliver row has an invalid status")
    answer = answer.strip()
    comment = comment.strip()
    if status == "open":
        if answer or comment:
            raise LocalError("invalid-register", "an open deliver row must not have an answer")
    else:
        valid_letter = bool(re.fullmatch(r"[A-Z]", answer))
        valid_other = answer.startswith("other: ") and bool(answer[len("other: "):].strip())
        if not (valid_letter or valid_other) or not comment:
            raise LocalError("invalid-register", "an answered deliver row is malformed")
    return {
        "q_number": q_number,
        "ar_number": ar_number,
        "q": f"Q{q_number}",
        "ar": f"AR-{ar_number}",
        "question": question,
        "options": options,
        "status": status,
        "answer": answer,
        "comment": comment,
        "line_index": line_index,
    }


def _load_register_document(
    root: Path, plan_dir: Path
) -> Tuple[Path, str, List[str], Dict[str, Any]]:
    """Load and validate the register, markers, and deliver rows for a plan."""
    path = _register_path(root, plan_dir)
    if not path.is_file():
        raise LocalError("invalid-register", "the deliver register does not exist")
    try:
        text = path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        raise LocalError("invalid-register", "the register could not be read")
    lines = text.splitlines(keepends=True)
    markers = [
        (index, int(match.group(1)))
        for index, line in enumerate(lines)
        for match in [MARKER_RE.match(_strip_eol(line).strip())]
        if match
    ]
    if not markers:
        raise LocalError("invalid-register", "the deliver register marker is missing")
    if len(markers) > 1:
        raise LocalError("invalid-register", "the deliver register marker is repeated")
    start, end, parsed, rows = _parse_deliver_section(lines)
    if not (start <= markers[0][0] < end):
        raise LocalError("invalid-register", "the deliver register marker is outside its section")
    return path, text, lines, {
        "section_start": start,
        "section_end": end,
        "parsed": parsed,
        "rows": rows,
        "issue": markers[0][1],
    }



def _register_gate_passed(register_text: str) -> bool:
    """Return whether the register's Status header starts with a passing gate marker."""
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


def _register_init(root: Path, plan_text: str, issue: int, base: str) -> Dict[str, Any]:
    """Create or make idempotent the plan register and Deliver questions section."""
    if issue <= 0:
        raise LocalError("invalid-input", "issue must be a positive integer")
    validated_base = _validate_ref(base, "base branch")
    plan_dir = _resolve_plan_dir(root, plan_text)
    register = _register_path(root, plan_dir)
    marker = f"<!-- codeops:deliver-plan v1 issue={issue} -->"
    try:
        plan_relative = plan_dir.relative_to(root).as_posix()
    except ValueError:
        raise LocalError("invalid-input", "the plan directory escapes the repository root")
    if plan_relative == ".":
        plan_relative = ""
    register_relative = (
        f"{plan_relative}/00-ambiguity-register.md"
        if plan_relative
        else "00-ambiguity-register.md"
    )
    plan_name = plan_dir.name or "Plan"

    if register.exists():
        try:
            text = register.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            raise LocalError("invalid-register", "the register could not be read")
        lines = text.splitlines(keepends=True)
        markers = [
            (index, match)
            for index, line in enumerate(lines)
            for match in [MARKER_RE.match(_strip_eol(line).strip())]
            if match
        ]
        section = _find_deliver_section(lines)
        if section is None:
            if markers:
                raise LocalError(
                    "invalid-register", "the deliver marker exists outside a deliver section"
                )
            header_index, last_index, _, _ = _find_shared_table(lines)
            block = [
                "\n",
                "## Deliver questions\n",
                "\n",
                f"{marker}\n",
                f"Base: {validated_base}\n",
                "\n",
                f"{DELIVER_HEADER_LINE}\n",
                f"{DELIVER_SEPARATOR_LINE}\n",
            ]
            insertion = last_index + 1
            prefix = lines[:insertion]
            suffix = lines[insertion:]
            if prefix and not prefix[-1].endswith("\n"):
                prefix[-1] = prefix[-1] + "\n"
            new_lines = prefix + block
            if suffix and _strip_eol(suffix[0]).strip() != "":
                new_lines.append("\n")
            new_lines.extend(suffix)
            updated = "".join(new_lines)
            _atomic_write(register, updated)
            return {
                "planDir": plan_relative,
                "register": register_relative,
                "base": validated_base,
                "marker": marker,
            }
        if len(markers) != 1:
            raise LocalError("invalid-register", "the deliver register marker is missing or repeated")
        start, end, parsed, _ = _parse_deliver_section(lines)
        marker_index = markers[0][0]
        if not (start <= marker_index < end):
            raise LocalError("invalid-register", "the deliver register marker is outside its section")
        if parsed["issue"] != issue:
            raise LocalError(
                "invalid-register", "the deliver register belongs to another issue"
            )
        if parsed["base"] != validated_base:
            raise LocalError(
                "invalid-register", "the deliver register already records a different base"
            )
        return {
            "planDir": plan_relative,
            "register": register_relative,
            "base": parsed["base"],
            "marker": marker,
        }
    now = datetime.now().strftime("%Y-%m-%d %H:%M")
    content = "\n".join(
        [
            f"# Ambiguity Register: {plan_name}",
            "",
            "> **Status**: ❌ GATE BLOCKED — 0 items unresolved",
            f"> **Last Updated**: {now}",
            "",
            "| # | Category | Ambiguity / Gap | Options Presented | User Decision | Status |",
            "|---|----------|-----------------|-------------------|---------------|--------|",
            "",
            "## Deliver questions",
            "",
            marker,
            f"Base: {validated_base}",
            "",
            DELIVER_HEADER_LINE,
            DELIVER_SEPARATOR_LINE,
            "",
        ]
    )
    _atomic_write(register, content)
    return {
        "planDir": plan_relative,
        "register": register_relative,
        "base": validated_base,
        "marker": marker,
    }



def _load_json_file(path_text: str, label: str) -> Any:
    """Read and decode a JSON file, raising invalid-input on failure."""
    try:
        raw = Path(path_text).read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        raise LocalError("invalid-input", f"{label} could not be read")
    try:
        return json.loads(raw)
    except ValueError:
        raise LocalError("invalid-input", f"{label} is not valid JSON")


def _validate_question_record(record: Any, index: int, allow_q: bool = False) -> Dict[str, Any]:
    """Validate one closed-schema question record and return its normalized fields."""
    if not isinstance(record, dict):
        raise LocalError("invalid-input", f"question {index} must be an object")
    allowed = {"category", "question", "options", "security", "origin", "uncertain"}
    if allow_q:
        allowed.add("q")
    unknown = set(record) - allowed
    if unknown:
        raise LocalError("invalid-input", f"question {index} has unknown fields")
    for key in ("category", "question", "options", "security", "origin"):
        if key not in record:
            raise LocalError("invalid-input", f"question {index} is missing {key}")
    category = record["category"]
    question = record["question"]
    options = record["options"]
    security = record["security"]
    origin = record["origin"]
    if not isinstance(category, str) or not category.strip():
        raise LocalError("invalid-input", f"question {index} category must be a non-empty string")
    if not isinstance(question, str) or not question.strip():
        raise LocalError("invalid-input", f"question {index} question must be a non-empty string")
    if (
        not isinstance(options, list)
        or not MIN_OPTIONS <= len(options) <= MAX_OPTIONS
        or any(not isinstance(option, str) or not option.strip() for option in options)
    ):
        raise LocalError("invalid-input", f"question {index} options must be 2 to 26 non-empty strings")
    if not isinstance(security, bool):
        raise LocalError("invalid-input", f"question {index} security must be a boolean")
    if not isinstance(origin, str) or origin not in ORIGINS:
        raise LocalError("invalid-input", f"question {index} origin is not supported")
    if "uncertain" in record and not isinstance(record["uncertain"], bool):
        raise LocalError("invalid-input", f"question {index} uncertain must be a boolean")
    result = {
        "category": category,
        "question": question,
        "options": list(options),
        "security": security,
        "origin": origin,
    }
    if "uncertain" in record:
        result["uncertain"] = record["uncertain"]
    if allow_q and "q" in record:
        if not isinstance(record["q"], str) or not re.fullmatch(r"Q[1-9][0-9]*", record["q"]):
            raise LocalError("invalid-input", f"question {index} q must be a Q identifier")
        result["q"] = record["q"]
    return result


def _validate_questions(payload: Any, allow_q: bool = False) -> List[Dict[str, Any]]:
    """Validate a JSON array of question records."""
    if not isinstance(payload, list):
        raise LocalError("invalid-input", "questions must be a JSON array")
    return [
        _validate_question_record(record, index, allow_q=allow_q)
        for index, record in enumerate(payload)
    ]


def _question_is_security(record: Dict[str, Any]) -> bool:
    """Return whether a question record is security-classified."""
    return bool(
        record.get("security") is True
        or record.get("origin") == "security-finding"
        or record.get("uncertain") is True
        or str(record.get("category", "")).strip().casefold() == "security & compliance"
    )


def _refuse_security(
    records: List[Dict[str, Any]], visibility: str
) -> bool:
    """Refuse security questions on non-private visibility and return the security flag."""
    security = any(_question_is_security(record) for record in records)
    if security and visibility != "private":
        raise LocalError(
            "security-question",
            "a security question cannot be parked on a non-private repository",
        )
    return security


def _check_questions(visibility: str, questions_path: str) -> Dict[str, Any]:
    """Validate questions and enforce their visibility security rule."""
    records = _validate_questions(_load_json_file(questions_path, "questions file"))
    security = _refuse_security(records, visibility)
    return {"security": security}



def _hash_body(body: str) -> str:
    """Return the first 16 lowercase hex characters of SHA-256 over a UTF-8 body."""
    return hashlib.sha256(body.encode("utf-8")).hexdigest()[:16]


def _parse_issue_file(path_text: str, expected_issue: int, root: Path) -> Dict[str, Any]:
    """Validate and normalize the issue-get envelope, comments, and body hash."""
    data = _load_json_file(path_text, "issue file")
    if not isinstance(data, dict):
        raise LocalError("invalid-input", "issue file must contain a JSON object")
    result = data.get("result") if "result" in data and "issue" not in data else data
    if not isinstance(result, dict):
        raise LocalError("invalid-input", "issue file result must be an object")
    issue = result.get("issue")
    if not isinstance(issue, dict):
        raise LocalError("invalid-input", "issue file is missing the issue object")
    number = issue.get("number")
    if isinstance(number, bool) or not isinstance(number, int) or number != expected_issue:
        raise LocalError("invalid-input", "issue file number does not match the requested issue")
    body = issue.get("body")
    if not isinstance(body, str):
        raise LocalError("invalid-input", "issue file body must be a string")
    comments = result.get("comments")
    if not isinstance(comments, list):
        raise LocalError("invalid-input", "issue file comments must be a list")
    truncated = result.get("truncated")
    if not isinstance(truncated, bool):
        raise LocalError("invalid-input", "issue file truncated must be a boolean")
    normalized: List[Dict[str, Any]] = []
    for index, comment in enumerate(comments):
        if not isinstance(comment, dict):
            raise LocalError("invalid-input", f"comment {index} must be an object")
        comment_id = comment.get("id")
        author = comment.get("author")
        association = comment.get("authorAssociation")
        comment_body = comment.get("body")
        created = comment.get("createdAt")
        url = comment.get("url")
        if (
            isinstance(comment_id, bool)
            or not isinstance(comment_id, int)
            or not isinstance(author, str)
            or not isinstance(association, str)
            or not isinstance(comment_body, str)
            or not isinstance(created, str)
            or not isinstance(url, str)
            or not url.strip()
            or CONTROL_RUN_RE.search(url)
            or not re.fullmatch(r"https?://\S+", url)
        ):
            raise LocalError("invalid-input", f"comment {index} is malformed")
        normalized_url = _scrub(url, root)
        if not normalized_url or CONTROL_RUN_RE.search(normalized_url):
            raise LocalError("invalid-input", f"comment {index} url is malformed")
        normalized.append(
            {
                "id": comment_id,
                "author": author,
                "authorAssociation": association,
                "body": comment_body,
                "createdAt": created,
                "url": normalized_url,
            }
        )
    return {
        "body": body,
        "comments": normalized,
        "truncated": truncated,
        "hash": _hash_body(body),
    }


def _parse_shared_rows(
    lines: List[str],
) -> Tuple[int, int, List[str], List[Dict[str, Any]]]:
    """Parse numbered rows from the shared ambiguity register table."""
    header_index, last, header_cells, row_indices = _find_shared_table(lines)
    if header_cells[4] not in ("Decision", "User Decision"):
        raise LocalError("invalid-register", "the shared register decision column is malformed")
    rows: List[Dict[str, Any]] = []
    seen: set = set()
    for index in row_indices:
        cells = _split_row(_strip_eol(lines[index]).strip())
        if not re.fullmatch(r"[1-9][0-9]*", cells[0]):
            raise LocalError("invalid-register", "a shared register row has an invalid number")
        number = int(cells[0])
        if number in seen:
            raise LocalError("invalid-register", "duplicate shared register row number")
        seen.add(number)
        rows.append({"number": number, "cells": cells, "line_index": index})
    return header_index, last, header_cells, rows


def _validate_lockstep(
    deliver_rows: List[Dict[str, Any]], shared_rows: List[Dict[str, Any]]
) -> None:
    """Verify deliver rows and shared register rows match one-to-one."""
    shared_numbers = {row["number"] for row in shared_rows}
    deliver_numbers = {row["ar_number"] for row in deliver_rows}
    for row in deliver_rows:
        if row["ar_number"] not in shared_numbers:
            raise LocalError("invalid-register", "a deliver row has no matching shared register row")
    for row in shared_rows:
        if row["cells"][1].strip() == "Deliver question" and row["number"] not in deliver_numbers:
            raise LocalError("invalid-register", "a shared deliver row has no matching deliver row")


def _insert_lines(lines: List[str], index: int, additions: List[str]) -> List[str]:
    """Insert newline-terminated lines at one position, preserving surrounding bytes."""
    if not additions:
        return lines
    prefix = list(lines[:index])
    suffix = list(lines[index:])
    if prefix and not prefix[-1].endswith("\n"):
        prefix[-1] = prefix[-1] + "\n"
    normalized = [line if line.endswith("\n") else line + "\n" for line in additions]
    return prefix + normalized + suffix


def _option_lines(question: str, options: List[str], q_label: str) -> List[str]:
    """Render one question's text, lettered options, and reply instructions."""
    lines = [f"{q_label}: {question}"]
    for index, option in enumerate(options):
        lines.append(f"{OPTION_LETTERS[index]}) {option}")
    lines.append(f"Reply with `{q_label}: <letter>` or `{q_label}: other: <text>`.")
    return lines


def _render_questions_comment(
    rows: List[Dict[str, Any]],
    body_hash: str,
    open_qs: List[str],
    repark_trigger: Optional[str] = None,
) -> str:
    """Render the marker-stamped questions comment with optional repark trigger."""
    open_set = set(open_qs)
    lines = [f"<!-- codeops:deliver-questions v1 body={body_hash} -->"]
    if repark_trigger:
        lines.append(f"Repark-for: {repark_trigger}")
    for row in sorted(rows, key=lambda item: item["q_number"]):
        if row["q"] not in open_set:
            continue
        lines.append("")
        lines.extend(_option_lines(row["question"], row["options"], row["q"]))
    return "\n".join(lines)


def _row_view(row: Dict[str, Any]) -> Dict[str, Any]:
    """Return the public view of one deliver question row."""
    return {
        "q": row["q"],
        "ar": row["ar"],
        "question": row["question"],
        "options": list(row["options"]),
        "status": row["status"],
        "answer": row["answer"],
        "comment": row["comment"],
    }


def _park(
    root: Path,
    plan_text: str,
    issue: int,
    issue_path: str,
    visibility: str,
    questions_path: str,
) -> Dict[str, Any]:
    """Park questions into both register tables and render their comment."""
    if issue <= 0:
        raise LocalError("invalid-input", "issue must be a positive integer")
    records = _validate_questions(_load_json_file(questions_path, "questions file"))
    _refuse_security(records, visibility)
    issue_data = _parse_issue_file(issue_path, issue, root)
    register, _, lines, document = _load_register_document(root, _resolve_plan_dir(root, plan_text))
    if document["issue"] != issue:
        raise LocalError("invalid-register", "the deliver register belongs to another issue")
    shared_header, shared_last, _, shared_rows = _parse_shared_rows(lines)
    rows: List[Dict[str, Any]] = list(document["rows"])
    _validate_lockstep(rows, shared_rows)
    next_q = max((row["q_number"] for row in rows), default=0) + 1
    next_ar = max(
        [row["number"] for row in shared_rows] + [row["ar_number"] for row in rows],
        default=0,
    ) + 1
    new_deliver_lines: List[str] = []
    new_shared_lines: List[str] = []
    for record in records:
        question_text = _scrub(record["question"], root)
        options = [_scrub(option, root) for option in record["options"]]
        if not question_text.strip() or any(not option.strip() for option in options):
            raise LocalError("invalid-input", "a question or option became empty after scrubbing")
        row = {
            "q_number": next_q,
            "ar_number": next_ar,
            "q": f"Q{next_q}",
            "ar": f"AR-{next_ar}",
            "question": question_text,
            "options": options,
            "status": "open",
            "answer": "",
            "comment": "",
        }
        rows.append(row)
        options_json = json.dumps(options, ensure_ascii=False, separators=(",", ":"))
        new_deliver_lines.append(
            _render_row([row["q"], row["ar"], question_text, options_json, "open", "", ""])
        )
        rendered_options = "; ".join(
            f"{OPTION_LETTERS[index]}) {option}" for index, option in enumerate(options)
        )
        new_shared_lines.append(
            _render_row(
                [str(next_ar), "Deliver question", question_text, rendered_options, "—", "❌ Open"]
            )
        )
        next_q += 1
        next_ar += 1
    open_qs = [row["q"] for row in sorted(rows, key=lambda item: item["q_number"]) if row["status"] == "open"]
    comment_body = _render_questions_comment(rows, issue_data["hash"], open_qs)
    if len(comment_body) > MAX_COMMENT:
        raise LocalError("comment-too-large", "rendered questions comment exceeds the size limit")
    rows_end = document["parsed"]["rows_end"]
    updated = _insert_lines(lines, rows_end, new_deliver_lines)
    updated = _insert_lines(updated, shared_last + 1, new_shared_lines)
    updated_text = "".join(updated)
    if updated_text != "".join(lines):
        _atomic_write(register, updated_text)
    return {
        "questions": [_row_view(row) for row in sorted(rows, key=lambda item: item["q_number"])],
        "open": open_qs,
        "hash": issue_data["hash"],
        "commentBody": comment_body,
    }



#: Author associations whose answers are trusted.
TRUSTED_ASSOCIATIONS = ("OWNER", "MEMBER", "COLLABORATOR")
#: Standalone answer-line and markdown fence patterns.
ATTEMPT_RE = re.compile(r"^[Qq]([0-9]+)\s*:(.*)$")
FENCE_RE = re.compile(r"^(`{3,}|~{3,})")


def _comment_key(comment: Dict[str, Any]) -> Tuple[str, int]:
    """Return the deterministic (createdAt, id) ordering key for a comment."""
    return (comment["createdAt"], comment["id"])


def _answer_attempts(body: str) -> Dict[int, List[str]]:
    """Extract standalone Qn answer attempts from a comment body."""
    attempts: Dict[int, List[str]] = {}
    fence_char = ""
    fence_length = 0
    for raw_line in body.split("\n"):
        line = raw_line.rstrip("\r")
        stripped = line.strip()
        if fence_char:
            if stripped.startswith(fence_char * fence_length) and set(stripped) == {fence_char}:
                fence_char = ""
            continue
        opener = FENCE_RE.match(stripped)
        if opener:
            fence_char = opener.group(1)[0]
            fence_length = len(opener.group(1))
            continue
        if stripped.startswith(">"):
            continue
        match = ATTEMPT_RE.match(stripped)
        if not match:
            continue
        number = int(match.group(1))
        if number <= 0:
            continue
        attempts.setdefault(number, []).append(match.group(2).strip())
    return attempts


def _authoritative_comment(
    comments: List[Dict[str, Any]], login: str
) -> Optional[Tuple[Dict[str, Any], str]]:
    """Select the newest own-account questions comment and its body hash."""
    lowered = login.casefold()
    matches: List[Tuple[Tuple[str, int], Dict[str, Any], str]] = []
    for comment in comments:
        if comment["author"].casefold() != lowered:
            continue
        marker = QUESTIONS_MARKER_ANY_RE.search(comment["body"])
        if marker:
            matches.append((_comment_key(comment), comment, marker.group(1)))
    if not matches:
        return None
    matches.sort(key=lambda item: item[0])
    _, comment, body_hash = matches[-1]
    return comment, body_hash


def _load_paraphrases(path_text: Optional[str], root: Path) -> Dict[str, str]:
    """Load, scrub, and bound paraphrase summaries keyed by question and comment URL."""
    if not path_text:
        return {}
    payload = _load_json_file(path_text, "paraphrases file")
    if not isinstance(payload, dict):
        raise LocalError("invalid-input", "paraphrases file must be a JSON object")
    result: Dict[str, str] = {}
    for key, value in payload.items():
        if not isinstance(key, str) or not key or "@" not in key:
            raise LocalError("invalid-input", "paraphrase keys must be <Qn>@<comment-url>")
        if not isinstance(value, str) or not value.strip():
            raise LocalError("invalid-input", "paraphrase summaries must be non-empty strings")
        scrubbed = _scrub(value, root)
        if not scrubbed.strip():
            raise LocalError("invalid-input", "paraphrase summaries must be non-empty")
        result[key] = scrubbed[:MAX_PARAPHRASE]
    return result


def _render_shared_decision(row: Dict[str, Any]) -> Tuple[str, str]:
    """Return the shared register decision and status cells for a deliver row."""
    if row["status"] == "open":
        return "—", "❌ Open"
    return (
        f"✅ Resolved — answered via comment: {row['comment']} ({row['answer']})",
        "✅ Resolved",
    )


def _answer_view(row: Dict[str, Any]) -> Dict[str, Any]:
    """Return the resolved-answer view of one deliver row."""
    return {"q": row["q"], "answer": row["answer"], "comment": row["comment"]}


def _normalize_question(text: str) -> str:
    """Normalize whitespace for semantic question comparison."""
    return re.sub(r"\s+", " ", text.strip())


def _resolve_answers(
    root: Path,
    plan_text: str,
    issue: int,
    issue_path: str,
    login: str,
    visibility: str,
    rederived_path: Optional[str] = None,
    paraphrases_path: Optional[str] = None,
) -> Dict[str, Any]:
    """Resolve trusted answers, re-derive questions, and render repark comments."""
    if issue <= 0:
        raise LocalError("invalid-input", "issue must be a positive integer")
    if not isinstance(login, str) or not login.strip():
        raise LocalError("invalid-input", "login must be a non-empty string")
    issue_data = _parse_issue_file(issue_path, issue, root)
    if issue_data["truncated"]:
        raise LocalError("invalid-state", "the issue comment read is truncated")
    register, original_text, lines, document = _load_register_document(
        root, _resolve_plan_dir(root, plan_text)
    )
    if document["issue"] != issue:
        raise LocalError("invalid-register", "the deliver register belongs to another issue")
    _, _, _, shared_rows = _parse_shared_rows(lines)
    rows: List[Dict[str, Any]] = [dict(row) for row in document["rows"]]
    _validate_lockstep(rows, shared_rows)
    paraphrases = _load_paraphrases(paraphrases_path, root)
    rederived_records: Optional[List[Dict[str, Any]]] = None
    if rederived_path:
        rederived_payload = _load_json_file(rederived_path, "rederived file")
        rederived_records = _validate_questions(rederived_payload, allow_q=True)
        _refuse_security(rederived_records, visibility)
    current_hash = issue_data["hash"]
    authoritative = _authoritative_comment(issue_data["comments"], login.strip())
    if authoritative is None:
        open_qs = [
            row["q"]
            for row in sorted(rows, key=lambda item: item["q_number"])
            if row["status"] == "open"
        ]
        repark = bool(open_qs)
        comment_body = (
            _render_questions_comment(rows, current_hash, open_qs, "recovery")
            if repark
            else None
        )
        if comment_body is not None and len(comment_body) > MAX_COMMENT:
            raise LocalError("comment-too-large", "rendered questions comment exceeds the size limit")
        return {
            "hash": current_hash,
            "authoritativeMissing": True,
            "bodyChanged": False,
            "needsRederivation": False,
            "needsParaphrase": [],
            "resolved": [
                _answer_view(row)
                for row in sorted(rows, key=lambda item: item["q_number"])
                if row["status"] == "answered"
            ],
            "open": open_qs,
            "hasNewTrustedReply": False,
            "reparkRequired": repark,
            "commentBody": comment_body,
        }
    questions_comment, authoritative_hash = authoritative
    body_changed = current_hash != authoritative_hash
    if body_changed and rederived_records is None:
        open_qs = [
            row["q"]
            for row in sorted(rows, key=lambda item: item["q_number"])
            if row["status"] == "open"
        ]
        return {
            "hash": current_hash,
            "authoritativeMissing": False,
            "bodyChanged": True,
            "needsRederivation": True,
            "needsParaphrase": [],
            "resolved": [
                _answer_view(row)
                for row in sorted(rows, key=lambda item: item["q_number"])
                if row["status"] == "answered"
            ],
            "open": open_qs,
            "hasNewTrustedReply": False,
            "reparkRequired": False,
            "commentBody": None,
        }

    original_rows = {row["q"]: dict(row) for row in rows}
    rederived_changed = False
    skip_answers: set = set()
    new_rows: List[Dict[str, Any]] = []
    if rederived_records is not None:
        existing = {row["q"]: row for row in rows}
        seen: set = set()
        pending_new: List[Dict[str, Any]] = []
        for record in rederived_records:
            if "q" in record:
                qid = record["q"]
                if qid not in existing:
                    raise LocalError("invalid-input", "rederived question references an unknown Q")
                if qid in seen:
                    raise LocalError("invalid-input", "rederived question repeats a Q identifier")
                seen.add(qid)
                row = existing[qid]
                scrubbed_question = _scrub(record["question"], root)
                scrubbed_options = [_scrub(option, root) for option in record["options"]]
                if not scrubbed_question.strip() or any(
                    not option.strip() for option in scrubbed_options
                ):
                    raise LocalError("invalid-input", "a re-derived question or option became empty")
                unchanged = (
                    _normalize_question(scrubbed_question) == _normalize_question(row["question"])
                    and scrubbed_options == row["options"]
                )
                if not unchanged:
                    row["question"] = scrubbed_question
                    row["options"] = scrubbed_options
                    row["status"] = "open"
                    row["answer"] = ""
                    row["comment"] = ""
                    rederived_changed = True
                    skip_answers.add(row["q_number"])
            else:
                pending_new.append(record)
        missing = [row["q"] for row in rows if row["q"] not in seen]
        if missing:
            raise LocalError("invalid-input", "rederived input omitted existing questions")
        next_q = max((row["q_number"] for row in rows), default=0) + 1
        next_ar = max(
            [row["number"] for row in shared_rows]
            + [row["ar_number"] for row in rows],
            default=0,
        ) + 1
        for record in pending_new:
            scrubbed_question = _scrub(record["question"], root)
            scrubbed_options = [_scrub(option, root) for option in record["options"]]
            if not scrubbed_question.strip() or any(
                not option.strip() for option in scrubbed_options
            ):
                raise LocalError("invalid-input", "a re-derived question or option became empty")
            row = {
                "q_number": next_q,
                "ar_number": next_ar,
                "q": f"Q{next_q}",
                "ar": f"AR-{next_ar}",
                "question": scrubbed_question,
                "options": scrubbed_options,
                "status": "open",
                "answer": "",
                "comment": "",
                "line_index": None,
            }
            rows.append(row)
            new_rows.append(row)
            rederived_changed = True
            skip_answers.add(next_q)
            next_q += 1
            next_ar += 1

    eligible = [
        comment
        for comment in issue_data["comments"]
        if comment["authorAssociation"] in TRUSTED_ASSOCIATIONS
        and _comment_key(comment) > _comment_key(questions_comment)
    ]
    parsed_attempts = {comment["id"]: _answer_attempts(comment["body"]) for comment in eligible}
    newest_first = sorted(eligible, key=_comment_key, reverse=True)
    needs_paraphrase: List[Dict[str, str]] = []
    for row in rows:
        if row["status"] != "open" or row["q_number"] in skip_answers:
            continue
        q_number = row["q_number"]
        attempts: Optional[List[str]] = None
        chosen_comment: Optional[Dict[str, Any]] = None
        for comment in newest_first:
            if row["comment"] and comment["url"] == row["comment"] and row["status"] == "answered":
                continue
            found = parsed_attempts[comment["id"]].get(q_number)
            if found:
                attempts = found
                chosen_comment = comment
                break
        if not attempts or chosen_comment is None or len(attempts) != 1:
            continue
        remainder = attempts[0]
        letter_match = re.fullmatch(r"[A-Za-z]", remainder)
        if letter_match:
            index = OPTION_LETTERS.index(remainder.upper())
            if index < len(row["options"]):
                row["status"] = "answered"
                row["answer"] = remainder.upper()
                row["comment"] = chosen_comment["url"]
                continue
        other_match = re.match(r"(?i)^other\s*:\s*(.*)$", remainder)
        if other_match and other_match.group(1).strip():
            key = f"{row['q']}@{chosen_comment['url']}"
            if key not in paraphrases:
                selected = _scrub(other_match.group(1).strip(), root)
                needs_paraphrase.append(
                    {"q": row["q"], "comment": chosen_comment["url"], "text": selected}
                )
                continue
            summary = paraphrases[key][:MAX_PARAPHRASE]
            row["status"] = "answered"
            row["answer"] = f"other: {summary}"
            row["comment"] = chosen_comment["url"]
            continue

    if needs_paraphrase:
        return {
            "hash": current_hash,
            "authoritativeMissing": False,
            "bodyChanged": body_changed,
            "needsRederivation": False,
            "needsParaphrase": needs_paraphrase,
            "resolved": [
                _answer_view(row)
                for row in sorted(rows, key=lambda item: item["q_number"])
                if row["status"] == "answered"
            ],
            "open": [
                row["q"]
                for row in sorted(rows, key=lambda item: item["q_number"])
                if row["status"] == "open"
            ],
            "hasNewTrustedReply": False,
            "reparkRequired": False,
            "commentBody": None,
        }

    open_rows = [row for row in sorted(rows, key=lambda item: item["q_number"]) if row["status"] == "open"]
    open_qs = [row["q"] for row in open_rows]
    open_numbers = {row["q_number"] for row in open_rows}
    triggering = [
        comment
        for comment in eligible
        if any(number in parsed_attempts[comment["id"]] for number in open_numbers)
    ]
    has_new_reply = bool(triggering)
    newest_reply_url = (
        max(triggering, key=_comment_key)["url"] if triggering else None
    )
    repark = bool(open_qs and (body_changed or rederived_changed or has_new_reply))
    trigger: Optional[str] = None
    if repark:
        if body_changed:
            trigger = "body-change"
        elif newest_reply_url:
            trigger = newest_reply_url
        else:
            trigger = "body-change"
    comment_body = (
        _render_questions_comment(rows, current_hash, open_qs, trigger) if repark else None
    )
    if comment_body is not None and len(comment_body) > MAX_COMMENT:
        raise LocalError("comment-too-large", "rendered questions comment exceeds the size limit")

    original_by_q = original_rows
    changed_existing: List[Dict[str, Any]] = []
    for row in rows:
        if row.get("line_index") is None:
            continue
        before = original_by_q[row["q"]]
        if any(
            row[field] != before[field]
            for field in ("question", "options", "status", "answer", "comment")
        ):
            changed_existing.append(row)
    updated = list(lines)
    for row in changed_existing:
        original_line = updated[row["line_index"]]
        ending = (
            "\r\n"
            if original_line.endswith("\r\n")
            else ("\n" if original_line.endswith("\n") else "")
        )
        options_json = json.dumps(row["options"], ensure_ascii=False, separators=(",", ":"))
        rendered = _render_row(
            [
                row["q"],
                row["ar"],
                row["question"],
                options_json,
                row["status"],
                row["answer"],
                row["comment"],
            ]
        )
        updated[row["line_index"]] = rendered + ending

    shared_by_number = {row["number"]: row for row in shared_rows}
    new_shared_lines: List[str] = []
    changed_existing_numbers = {row["q_number"] for row in changed_existing}
    for row in rows:
        is_changed = row["q_number"] in changed_existing_numbers
        is_new = row.get("line_index") is None
        if not (is_changed or is_new):
            continue
        decision, status = _render_shared_decision(row)
        rendered_options = "; ".join(
            f"{OPTION_LETTERS[index]}) {option}"
            for index, option in enumerate(row["options"])
        )
        shared_line = _render_row(
            [
                str(row["ar_number"]),
                "Deliver question",
                row["question"],
                rendered_options,
                decision,
                status,
            ]
        )
        shared = shared_by_number.get(row["ar_number"])
        if shared is not None and is_changed:
            original_line = updated[shared["line_index"]]
            ending = (
                "\r\n"
                if original_line.endswith("\r\n")
                else ("\n" if original_line.endswith("\n") else "")
            )
            updated[shared["line_index"]] = shared_line + ending
        elif shared is None and is_new:
            new_shared_lines.append(shared_line + "\n")

    new_deliver_lines: List[str] = []
    for row in rows:
        if row.get("line_index") is not None:
            continue
        options_json = json.dumps(row["options"], ensure_ascii=False, separators=(",", ":"))
        new_deliver_lines.append(
            _render_row(
                [
                    row["q"],
                    row["ar"],
                    row["question"],
                    options_json,
                    row["status"],
                    row["answer"],
                    row["comment"],
                ]
            )
            + "\n"
        )
    if new_deliver_lines:
        updated = _insert_lines(updated, document["parsed"]["rows_end"], new_deliver_lines)
    if new_shared_lines:
        _, last_index, _, _ = _find_shared_table(updated)
        updated = _insert_lines(updated, last_index + 1, new_shared_lines)
    updated_text = "".join(updated)
    if updated_text != original_text:
        _atomic_write(register, updated_text)
    return {
        "hash": current_hash,
        "authoritativeMissing": False,
        "bodyChanged": body_changed,
        "needsRederivation": False,
        "needsParaphrase": [],
        "resolved": [
            _answer_view(row)
            for row in sorted(rows, key=lambda item: item["q_number"])
            if row["status"] == "answered"
        ],
        "open": open_qs,
        "hasNewTrustedReply": has_new_reply,
        "reparkRequired": repark,
        "commentBody": comment_body,
    }



#: Execution-owned task status suffixes and inline scope metadata normalized from plans.
STATUS_SUFFIX_RE = re.compile(
    r"\s+(?:✅|⏳|🚫)\s*\((?:completed|implemented|Blocked)(?::|\s+\d{4}-)"
    r"(?:(?!\s(?:✅|⏳|🚫)\s*\().)*?\)(?:\s+[—–-]\s+(?:(?!(?:✅|⏳|🚫)\s*\().)*)?\s*$"
)
INLINE_SCOPE_RE = re.compile(
    r"(?i)\s*·\s*(?:\*\*)?(?:scope mode|scope)(?:\*\*)?\s*:\s*[^·\n]*"
)


def _normalize_execution_plan(text: str) -> str:
    """Normalize execution-owned metadata in an execution plan for digestion."""
    output: List[str] = []
    skip_expected_continuation = False
    for raw_line in text.splitlines(keepends=True):
        ending = "\r\n" if raw_line.endswith("\r\n") else ("\n" if raw_line.endswith("\n") else "")
        line = raw_line[: len(raw_line) - len(ending)]
        if skip_expected_continuation:
            if line.lstrip().startswith(">") and not re.match(r"^>\s*\*\*", line):
                continue
            skip_expected_continuation = False
        if re.match(r"^>\s*\*\*Phase baseline tree\*\*:.*$", line):
            output.append("> **Phase baseline tree**: <normalized>" + ending)
            continue
        if re.match(
            r"^>\s*\*\*Expected modifications?(?:\s+set)?\*\*(?:\s*\([^)]*\))?\s*:.*$",
            line,
            re.IGNORECASE,
        ):
            output.append("> **Expected modification set**: <normalized>" + ending)
            skip_expected_continuation = True
            continue
        if re.match(r"^>\s*\*\*Scope mode\*\*\s*:.*$", line, re.IGNORECASE):
            output.append("> **Scope mode**: <normalized>" + ending)
            continue
        if re.match(r"^\s*-\s*\[[ xX~!]\]\s+", line):
            body = STATUS_SUFFIX_RE.sub("", line)
            body = re.sub(r"^(\s*-\s*\[)[ xX~!](\]\s+)", r"\1 \2", body)
            if re.match(r"^\s*-\s*\[\s*\]\s+(?:\d+\.\d+\.\d+\s+)?Fix CI:", body):
                continue
            line = body
        else:
            line = INLINE_SCOPE_RE.sub(" · <scope-mode-normalized>", line)
        line = re.sub(
            r"^(>\s*\*\*Progress\*\*:\s*)\d+\s*/\s*\d+\s+tasks\s*\(\d+%\)",
            r"\1 0/0 tasks (0%)".lstrip(),
            line,
        )
        line = re.sub(
            r"^(>\s*\*\*Last Updated\*\*:\s*).*$", r"\1<normalized>", line
        )
        output.append(line + ending)
    return "".join(output)


def _plan_digest(root: Path, plan_text: str) -> str:
    """Compute the SHA-256 digest over sorted normalized design artifacts."""
    plan_dir = _resolve_plan_dir(root, plan_text)
    names = [
        "00-index.md",
        "01-requirements.md",
        "02-current-state.md",
    ]
    if plan_dir.is_dir():
        names.extend(sorted(path.name for path in plan_dir.glob("03-*.md")))
    names.extend(["07-testing-strategy.md", "99-execution-plan.md"])
    ordered = sorted(dict.fromkeys(names))
    lines: List[str] = []
    for name in ordered:
        path = plan_dir / name
        if not path.exists() or path.is_symlink() or not path.is_file():
            continue
        try:
            if name == "99-execution-plan.md":
                text = path.read_text(encoding="utf-8")
                normalized = _normalize_execution_plan(text)
                digest = hashlib.sha256(normalized.encode("utf-8")).hexdigest()
            else:
                digest = hashlib.sha256(path.read_bytes()).hexdigest()
        except (OSError, UnicodeDecodeError):
            raise LocalError("invalid-input", f"plan document could not be read: {name}")
        lines.append(f"{name}\n{digest}\n")
    return hashlib.sha256("".join(lines).encode("utf-8")).hexdigest()


def _preflight_state(root: Path, plan_text: str) -> Dict[str, Any]:
    """Classify the plan preflight state and return the current and reported digests."""
    plan_dir = _resolve_plan_dir(root, plan_text)
    digest = _plan_digest(root, plan_text)
    report = plan_dir / "00-preflight-report.md"
    notes = plan_dir / "_preflight-notes.md"
    report_digest: Optional[str] = None
    if report.exists() and not report.is_symlink() and report.is_file():
        try:
            text = report.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            raise LocalError("invalid-input", "the preflight report could not be read")
        match = re.search(r"^>\s*\*\*Plan digest\*\*:\s*([0-9a-fA-F]{64})\s*$", text, re.MULTILINE)
        if match:
            report_digest = match.group(1).lower()
        status_match = re.search(r"^>\s*\*\*Status\*\*:\s*(.*)$", text, re.MULTILINE)
        if status_match:
            status = status_match.group(1).strip()
            if status.startswith("✅") and "PASSED" in status:
                state = "current" if report_digest and report_digest == digest else "stale"
            elif "❌" in status or "BLOCKED" in status:
                state = "blocked"
            elif re.search(r"review\s+in\s+progress|in\s+progress", status, re.IGNORECASE):
                state = "in-progress"
            else:
                state = "stale"
        elif re.search(r"review\s+in\s+progress", text, re.IGNORECASE):
            state = "in-progress"
        else:
            state = "stale"
    elif notes.exists():
        state = "in-progress"
    else:
        state = "missing"
    return {"state": state, "digest": digest, "reportDigest": report_digest}



def _classify_text(text: str) -> Optional[str]:
    """Classify one question-tool result text family."""
    lowered = text.replace("\u2019", "'").lower()
    if "user has answered your questions:" in lowered:
        return "answered"
    if "permission denied: question" in lowered or "cannot ask the user for permission" in lowered:
        return "permission-rejected"
    if "the user dismissed this question" in lowered:
        return "interactive-cancel"
    if (
        "this non-interactive run cannot ask the user questions" in lowered
        or "the question couldn't be shown to the user in this client" in lowered
    ):
        return "non-interactive"
    if "rejected" in lowered and "permission" in lowered:
        return "permission-rejected"
    if "cancelled" in lowered or "canceled" in lowered:
        return "interactive-cancel"
    return None


def _classify_json(value: Any) -> Optional[str]:
    """Classify a decoded question-tool result object."""
    if isinstance(value, str):
        return _classify_text(value)
    if not isinstance(value, dict):
        return None
    if "answers" in value and isinstance(value["answers"], list):
        return "answered"
    status = value.get("status")
    if isinstance(status, str):
        lowered = status.strip().lower()
        if lowered in ("answered", "answers"):
            return "answered"
        if "rejected" in lowered:
            return "permission-rejected"
        if lowered in ("cancelled", "canceled"):
            message = value.get("message") or value.get("reason") or ""
            if isinstance(message, str):
                classified = _classify_text(message)
                if classified and classified != "interactive-cancel":
                    return classified
            return "interactive-cancel"
    if "result" in value:
        result = value["result"]
        if isinstance(result, str):
            classified = _classify_text(result)
            if classified:
                return classified
        elif isinstance(result, dict):
            classified = _classify_json(result)
            if classified:
                return classified
    if value.get("rejected") is True:
        return "permission-rejected"
    if "permission" in value and "rejected" in json.dumps(value).lower():
        return "permission-rejected"
    for key in ("error", "message", "detail", "details", "body"):
        item = value.get(key)
        if isinstance(item, str):
            classified = _classify_text(item)
            if classified:
                return classified
        elif isinstance(item, dict):
            classified = _classify_json(item)
            if classified:
                return classified
    string_values = [item for item in value.values() if isinstance(item, str)]
    if string_values:
        return _classify_text("\n".join(string_values))
    return None


def _classify_question(result_path: str) -> str:
    """Read and classify one question-tool result file."""
    try:
        raw = Path(result_path).read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        raise LocalError("invalid-input", "result file could not be read")
    stripped = raw.strip()
    if not stripped:
        raise LocalError("invalid-input", "result file is empty")
    try:
        payload = json.loads(stripped)
    except ValueError:
        payload = None
        classified = _classify_text(stripped)
    else:
        classified = _classify_json(payload)
    if not classified:
        raise LocalError("invalid-input", "unrecognized question-tool result")
    return classified



def _report(args: argparse.Namespace) -> Dict[str, Any]:
    """Validate report inputs and render the outcome line and status body."""
    issue_text = str(args.issue or "")
    if not re.fullmatch(r"[0-9]+", issue_text) or int(issue_text) <= 0:
        raise LocalError("invalid-input", "issue must be a positive integer")
    issue = int(issue_text)
    outcome = args.outcome
    if outcome not in ("done", "parked", "stopped"):
        raise LocalError("invalid-input", "outcome must be done, parked, or stopped")
    code = args.reason_code
    if code not in REASON_CATALOG:
        raise LocalError("invalid-input", "reason code is not in the fixed catalog")
    issue_ref = args.issue_ref
    if code == "dirty-tree-other":
        if not isinstance(issue_ref, str) or not re.fullmatch(r"[1-9][0-9]*", issue_ref):
            raise LocalError("invalid-input", "dirty-tree-other requires a positive numeric --issue-ref")
    elif issue_ref is not None:
        raise LocalError("invalid-input", "--issue-ref is valid only for dirty-tree-other")
    reason_text = REASON_CATALOG[code]
    if code == "dirty-tree-other":
        reason_text = reason_text.replace("#M", f"#{issue_ref}")

    branch_output = "none"
    if args.branch != "none":
        value = args.branch
        if (
            not isinstance(value, str)
            or not REF_RE.fullmatch(value)
            or ".." in value
            or CONTROL_RUN_RE.search(value)
            or "<!--" in value
        ):
            raise LocalError("invalid-input", "branch is not a valid reference")
        branch_output = value

    commits_output = "none"
    if args.commits != "none":
        values = [part.strip() for part in args.commits.split(",")]
        if not values or any(not re.fullmatch(r"[0-9a-fA-F]{40,64}", part) for part in values):
            raise LocalError("invalid-input", "commits must be full hexadecimal SHAs or none")
        commits_output = ", ".join(values)

    verification = args.verification
    if verification not in ("pass", "fail", "not run"):
        raise LocalError("invalid-input", "verification must be pass, fail, or not run")

    outcome_line = f"CODEOPS-DELIVER #{issue}: {outcome} — {reason_text}"
    status_body: Optional[str] = None
    if outcome in ("done", "stopped"):
        status_body = "\n".join(
            [
                "<!-- codeops:deliver-status v1 -->",
                f"outcome: {outcome}",
                f"branch: {branch_output}",
                f"commits: {commits_output}",
                f"verification: {verification}",
                f"reason: {reason_text}",
            ]
        )
        if len(status_body) > MAX_COMMENT:
            raise LocalError("comment-too-large", "rendered status comment exceeds the size limit")
    return {"outcomeLine": outcome_line, "statusBody": status_body}



def _plan_complete(root: Path, plan_dir: Path) -> bool:
    """Return whether the plan has all required documents and a passed gate header."""
    required = [
        "00-index.md",
        "01-requirements.md",
        "02-current-state.md",
        "07-testing-strategy.md",
        "99-execution-plan.md",
    ]
    for name in required:
        path = plan_dir / name
        if not path.is_file() or path.is_symlink():
            return False
    if not any(path.is_file() and not path.is_symlink() for path in plan_dir.glob("03-*.md")):
        return False
    register = plan_dir / "00-ambiguity-register.md"
    if not register.is_file() or register.is_symlink():
        return False
    try:
        text = register.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        return False
    return _register_gate_passed(text)


def _parse_bool(value: str, label: str) -> bool:
    """Parse a strict true/false CLI flag value."""
    if value == "true":
        return True
    if value == "false":
        return False
    raise LocalError("invalid-input", f"{label} must be true or false")


def _parse_delivery_evidence(text: str) -> Optional[Dict[str, str]]:
    """Parse exact delivery verification bullets outside fenced blocks."""
    lines = text.splitlines()
    fence = None
    start = None
    for index, line in enumerate(lines):
        fence, ignored = fence_step(fence, line)
        if ignored:
            continue
        if line.strip() == "## Delivery verification":
            start = index
            break
    if start is None:
        return None
    end = len(lines)
    fence = None
    for index in range(start + 1, len(lines)):
        fence, ignored = fence_step(fence, lines[index])
        if ignored:
            continue
        if lines[index].startswith("## "):
            end = index
            break
    values: Dict[str, str] = {}
    patterns = {
        "final-verify": re.compile(r"^- final-verify: (pass|fail)$"),
        "verified-head": re.compile(r"^- verified-head: ([0-9a-f]{40,64})$"),
        "verified-at": re.compile(r"^- verified-at: (\d{4}-\d{2}-\d{2}(?: \d{2}:\d{2})?)$"),
        "ci-closure": re.compile(r"^- ci-closure: (settled|active|red)$"),
    }
    fence = None
    for line in lines[start + 1 : end]:
        fence, ignored = fence_step(fence, line)
        if ignored:
            continue
        for key, pattern in patterns.items():
            match = pattern.match(line)
            if match:
                if key in values:
                    return None
                values[key] = match.group(1)
    if set(values) != set(patterns):
        return None
    return values


def _git(root: Path, args: List[str]) -> Tuple[int, str, str]:
    """Run one bounded local Git command and return its exit code and output."""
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


def _head_is_current(
    root: Path, plan_rel: str, verified_head: str, current_head: str
) -> bool:
    """Return whether verified-head equals current-head or trails by ledger-only commits."""
    verified = verified_head.lower()
    current = current_head.lower()
    if verified == current:
        return True
    code, _, _ = _git(root, ["merge-base", "--is-ancestor", verified, current])
    if code != 0:
        return False
    code, output, _ = _git(root, ["rev-list", "--reverse", f"{verified}..{current}"])
    if code != 0:
        return False
    allowed = {f"{plan_rel}/05-findings.md", "plans/00-roadmap.md"}
    if plan_rel.startswith("codeops/features/"):
        parts = plan_rel.split("/")
        if len(parts) > 2:
            allowed.add(f"codeops/features/{parts[2]}/00-roadmap.md")
    for sha in [line.strip() for line in output.splitlines() if line.strip()]:
        code, parents_text, _ = _git(root, ["rev-list", "--parents", "-n", "1", sha])
        if code != 0:
            return False
        parents = parents_text.split()
        if len(parents) > 2:
            code, files, _ = _git(
                root,
                ["diff-tree", "--no-commit-id", "--name-only", "-r", parents[1], sha],
            )
        else:
            code, files, _ = _git(
                root,
                ["diff-tree", "--no-commit-id", "--name-only", "-r", "--root", sha],
            )
        if code != 0:
            return False
        changed = [line.strip() for line in files.splitlines() if line.strip()]
        if any(path not in allowed for path in changed):
            return False
    return True


def _stage(args: argparse.Namespace) -> Dict[str, Any]:
    """Derive the current rerun stage and catalog reason from plan evidence and flags."""
    try:
        open_questions = int(args.open_questions)
    except (TypeError, ValueError):
        raise LocalError("invalid-input", "--open-questions must be a non-negative integer")
    if open_questions < 0:
        raise LocalError("invalid-input", "--open-questions must be a non-negative integer")
    current_head = args.current_head
    if not isinstance(current_head, str) or not re.fullmatch(r"[0-9a-fA-F]{40,64}", current_head):
        raise LocalError("invalid-input", "--current-head must be a full hexadecimal SHA")
    outcome_pushed = _parse_bool(args.outcome_pushed, "--outcome-pushed")
    worktree_clean = _parse_bool(args.worktree_clean, "--worktree-clean")
    evidence_committed = _parse_bool(args.evidence_committed, "--evidence-committed")
    if args.roadmap_state not in ("done", "pending", "absent"):
        raise LocalError("invalid-input", "--roadmap-state must be done, pending, or absent")
    if open_questions > 0:
        return {"stage": "parked", "reason": "questions-open"}
    root = _resolve_root(args.root)
    plan_dir = _resolve_plan_dir(root, args.plan_dir)
    if not _plan_complete(root, plan_dir):
        return {"stage": "plan", "reason": None}
    preflight = _preflight_state(root, args.plan_dir)["state"]
    if preflight == "missing":
        return {"stage": "preflight", "reason": None}
    if preflight == "in-progress":
        return {"stage": "preflight-continue", "reason": None}
    if preflight == "stale":
        return {"stage": "preflight-rescan", "reason": None}
    if preflight == "blocked":
        return {"stage": "stopped", "reason": "preflight-blocked"}
    try:
        plan_text = (plan_dir / "99-execution-plan.md").read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        raise LocalError("invalid-input", "the execution plan could not be read")
    tasks = parse_tasks(plan_text)
    if not tasks or any(task.marker.lower() != "x" for task in tasks):
        return {"stage": "exec", "reason": None}
    findings_path = plan_dir / "05-findings.md"
    if not findings_path.is_file() or findings_path.is_symlink():
        return {"stage": "exec", "reason": None}
    try:
        findings_text = findings_path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        raise LocalError("invalid-input", "the findings ledger could not be read")
    evidence = _parse_delivery_evidence(findings_text)
    if evidence is None or evidence["final-verify"] != "pass":
        return {"stage": "exec", "reason": None}
    try:
        plan_rel = plan_dir.relative_to(root).as_posix()
    except ValueError:
        raise LocalError("invalid-input", "the plan directory escapes the repository root")
    if not _head_is_current(root, plan_rel, evidence["verified-head"], current_head):
        return {"stage": "exec", "reason": None}
    if not parse_issue_closes(findings_text):
        return {"stage": "exec", "reason": None}
    if not (worktree_clean and evidence_committed and outcome_pushed):
        return {"stage": "exec", "reason": None}
    ci_closure = evidence["ci-closure"]
    if ci_closure == "active":
        return {"stage": "exec", "reason": None}
    if ci_closure == "red":
        return {"stage": "stopped", "reason": "ci-red"}
    if args.roadmap_state == "pending":
        return {"stage": "exec", "reason": None}
    return {"stage": "done", "reason": "verified"}


def _build_parser() -> argparse.ArgumentParser:
    """Build the command-line parser for all deliver helper subcommands."""
    parser = argparse.ArgumentParser(prog="codeops_deliver.py", description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    register = commands.add_parser("register-init", help="create or ready a deliver register")
    register.add_argument("--root", required=True)
    register.add_argument("--plan-dir", required=True)
    register.add_argument("--issue", required=True, type=int)
    register.add_argument("--base", required=True)
    check = commands.add_parser("check-questions", help="validate questions and security visibility")
    check.add_argument("--visibility", choices=VISIBILITIES, required=True)
    check.add_argument("--questions", required=True)
    park = commands.add_parser("park", help="record open questions and render their comment")
    park.add_argument("--root", required=True)
    park.add_argument("--plan-dir", required=True)
    park.add_argument("--issue", required=True, type=int)
    park.add_argument("--issue-file", required=True)
    park.add_argument("--visibility", choices=VISIBILITIES, required=True)
    park.add_argument("--questions", required=True)
    answers = commands.add_parser("resolve-answers", help="resolve trusted answers from issue comments")
    answers.add_argument("--root", required=True)
    answers.add_argument("--plan-dir", required=True)
    answers.add_argument("--issue", required=True, type=int)
    answers.add_argument("--issue-file", required=True)
    answers.add_argument("--login", required=True)
    answers.add_argument("--visibility", choices=VISIBILITIES, required=True)
    answers.add_argument("--rederived")
    answers.add_argument("--paraphrases")
    digest = commands.add_parser("plan-digest", help="compute the normalized plan-design digest")
    digest.add_argument("--root", required=True)
    digest.add_argument("--plan-dir", required=True)
    preflight = commands.add_parser("preflight-state", help="classify the preflight report state")
    preflight.add_argument("--root", required=True)
    preflight.add_argument("--plan-dir", required=True)
    classify = commands.add_parser("classify-question", help="classify a question-tool result")
    classify.add_argument("--result-file", required=True)
    report_parser = commands.add_parser("report", help="render the outcome line and status body")
    report_parser.add_argument("--issue", required=True)
    report_parser.add_argument("--outcome", required=True)
    report_parser.add_argument("--reason-code", required=True)
    report_parser.add_argument("--issue-ref")
    report_parser.add_argument("--branch", default="none")
    report_parser.add_argument("--commits", default="none")
    report_parser.add_argument("--verification", default="not run")
    stage_parser = commands.add_parser("stage", help="derive the rerun stage and reason")
    stage_parser.add_argument("--root", required=True)
    stage_parser.add_argument("--plan-dir", required=True)
    stage_parser.add_argument("--open-questions", required=True)
    stage_parser.add_argument("--current-head", required=True)
    stage_parser.add_argument("--outcome-pushed", required=True)
    stage_parser.add_argument("--worktree-clean", required=True)
    stage_parser.add_argument("--evidence-committed", required=True)
    stage_parser.add_argument("--roadmap-state", required=True)
    return parser


def main(argv: Optional[List[str]] = None) -> int:
    """Dispatch one deliver helper command and print its JSON envelope."""
    args = _build_parser().parse_args(argv)
    try:
        if args.command == "register-init":
            root = _resolve_root(args.root)
            return _ok(_register_init(root, args.plan_dir, args.issue, args.base))
        if args.command == "check-questions":
            return _ok(_check_questions(args.visibility, args.questions))
        if args.command == "park":
            root = _resolve_root(args.root)
            return _ok(
                _park(root, args.plan_dir, args.issue, args.issue_file, args.visibility, args.questions)
            )
        if args.command == "resolve-answers":
            root = _resolve_root(args.root)
            return _ok(
                _resolve_answers(
                    root, args.plan_dir, args.issue, args.issue_file, args.login,
                    args.visibility, args.rederived, args.paraphrases,
                )
            )
        if args.command == "plan-digest":
            root = _resolve_root(args.root)
            return _ok({"digest": _plan_digest(root, args.plan_dir)})
        if args.command == "preflight-state":
            root = _resolve_root(args.root)
            return _ok(_preflight_state(root, args.plan_dir))
        if args.command == "classify-question":
            return _ok({"classification": _classify_question(args.result_file)})
        if args.command == "report":
            return _ok(_report(args))
        if args.command == "stage":
            return _ok(_stage(args))
        raise LocalError("invalid-input", "unknown command")
    except LocalError as error:
        return _fail(error)


if __name__ == "__main__":
    sys.exit(main())
