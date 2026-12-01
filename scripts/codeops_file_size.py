#!/usr/bin/env python3
"""Measure files against the size signal and maintain the committed verdict registry.

The helper owns every deterministic fact the file-size judgment needs: whether a path is measured
at all, its physical line count, which threshold applies, the stored keep-whole verdict, and the
git history. It never decides whether a file should be split and never edits source files.

Examples:
    python3 scripts/codeops_file_size.py measure --root . src/app.ts
    python3 scripts/codeops_file_size.py changed --root . --baseline <tree>
    python3 scripts/codeops_file_size.py record --root . --path src/app.ts \
        --verdict keep-whole --reason "One parser; every rule shares the token cursor"
"""

from __future__ import annotations

import argparse
import datetime
import fnmatch
import json
import os
import re
import subprocess
import sys
import tempfile
import unicodedata
import urllib.parse
from pathlib import Path

from codeops_worktree_snapshot import SnapshotError, snapshot_worktree

SOURCE_THRESHOLD = 700
TEST_THRESHOLD = 300
STRONG_LINE = 1500
GROWTH_STEP = 300
HISTORY_DAYS = 90
GENERATED_SCAN_LINES = 20
BINARY_SCAN_BYTES = 8192
REASON_MAX = 200

DOCS_CONFIG_EXTENSIONS = frozenset(
    ".md .mdx .markdown .rst .adoc .txt .yml .yaml .toml .ini .cfg .conf .properties .env".split()
)
DATA_EXTENSIONS = frozenset(".json .jsonc .csv .tsv .snap .xml .svg".split())
LOCK_NAMES = frozenset("package-lock.json npm-shrinkwrap.json pnpm-lock.yaml go.sum yarn.lock".split())
PATH_PATTERNS = frozenset({"vendor", "node_modules", "dist", "fixtures"})
TEST_SEGMENTS = frozenset({"tests", "test", "__tests__"})
ATTRIBUTE_SET_VALUES = frozenset({"set", "true"})
SAFE_PATH_CHARACTERS = "/._-~!$&'()*+,;=:@"
OBJECT_ID_RE = re.compile(r"[0-9a-f]{40,64}")
DATE_RE = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")

REGISTRY_TITLE = "# File-size decisions"
REGISTRY_NOTICE = "> Written only by the `assess-file-size` skill. One row per file; the newest verdict wins."
REGISTRY_STAMP = "> **CodeOps Artifact Schema**: 1"
REGISTRY_HEADER = "| Path | Verdict | Reason | Lines | Date |"
REGISTRY_SEPARATOR = "|------|---------|--------|-------|------|"
REGISTRY_PREAMBLE = (
    REGISTRY_TITLE + "\n"
    "\n"
    + REGISTRY_NOTICE + "\n"
    + REGISTRY_STAMP + "\n"
    "\n"
    + REGISTRY_HEADER + "\n"
    + REGISTRY_SEPARATOR + "\n"
)


class FileSizeError(RuntimeError):
    """Report a safe, user-facing failure without a traceback."""


def run_git(root: Path, args: list) -> "subprocess.CompletedProcess[bytes]":
    """Run one Git command as an argument list and return its raw result.

    No shell is involved, so a path containing spaces, quotes, or shell metacharacters stays a
    single argument. Callers decide which exit codes are normal.
    """
    return subprocess.run(["git", "-C", str(root), *args], capture_output=True, check=False)


def git_stdout(root: Path, args: list) -> bytes:
    """Run a Git command that must succeed and return its standard output bytes."""
    result = run_git(root, args)
    if result.returncode != 0:
        message = result.stderr.decode("utf-8", "replace").strip().splitlines()
        raise FileSizeError(message[0] if message else "git command failed")
    return result.stdout


def printf(value: object) -> None:
    """Print one compact JSON object to standard output.

    Escaping non-ASCII keeps the output printable even when a path contains bytes that do not
    decode cleanly; a JSON parser restores the same string.
    """
    print(json.dumps(value, ensure_ascii=True, sort_keys=False))


def repository_root(raw_root: str) -> Path:
    """Resolve the repository top level, rejecting a directory that is not in a repository."""
    start = Path(raw_root).resolve()
    result = run_git(start, ["rev-parse", "--show-toplevel"])
    top = os.fsdecode(result.stdout).strip()
    if result.returncode != 0 or not top:
        raise FileSizeError(f"not a git repository: {raw_root}")
    return Path(top).resolve()


def contained(root: Path, path: Path) -> bool:
    """Tell whether a resolved path stays inside the resolved repository root."""
    try:
        return Path(os.path.commonpath([str(root), str(path)])) == root
    except ValueError:
        return False


def resolve_target(root: Path, argument: str) -> str:
    """Resolve a file argument to a repository-relative POSIX path with containment checks.

    Relative arguments are joined to the repository root, not the process directory, so the same
    command behaves identically from any working directory. A symlink is resolved before the
    containment, existence, and regular-file checks, which is why a link to an outside file is
    rejected rather than measured under its target's name.
    """
    candidate = Path(argument)
    if not candidate.is_absolute():
        candidate = root / candidate
    resolved = Path(os.path.realpath(str(candidate)))
    if not contained(root, resolved):
        raise FileSizeError(f"outside the repository: {argument}")
    if not resolved.exists():
        raise FileSizeError(f"not found: {argument}")
    if not resolved.is_file():
        raise FileSizeError(f"not a regular file: {argument}")
    return resolved.relative_to(root).as_posix()


def is_test_path(relative: str) -> bool:
    """Tell whether a repository-relative path follows a test-file naming convention."""
    name = relative.rsplit("/", 1)[-1]
    segments = relative.split("/")[:-1]
    if ".test." in name or ".spec." in name:
        return True
    if name.startswith("test_") and name.endswith(".py"):
        return True
    if fnmatch.fnmatchcase(name, "*_test.*"):
        return True
    return any(segment in TEST_SEGMENTS for segment in segments)


def is_docs_or_config(relative: str) -> bool:
    """Tell whether a path is documentation or configuration and therefore never measured."""
    name = relative.rsplit("/", 1)[-1]
    suffix = Path(name).suffix
    if suffix in DOCS_CONFIG_EXTENSIONS:
        return True
    return name.startswith(".") and suffix == ""


def classify(root: Path, relative: str) -> "str | None":
    """Return the exclusion reason for a path, or ``None`` when it must be measured.

    The rules run in the documented order and the first match wins, so an ignored file inside a
    vendor directory is reported as a path pattern rather than as ignored. Git errors other than
    the normal "not ignored" exit code fail closed.
    """
    name = relative.rsplit("/", 1)[-1]
    if is_docs_or_config(relative):
        return "docs-config"
    if name in LOCK_NAMES or name.endswith(".lock"):
        return "lock"
    if Path(name).suffix in DATA_EXTENSIONS:
        return "data"
    if any(segment in PATH_PATTERNS for segment in relative.split("/")[:-1]):
        return "path-pattern"

    ignored = run_git(root, ["check-ignore", "-q", "--", relative])
    if ignored.returncode == 0:
        return "ignored"
    if ignored.returncode > 1 or ignored.stderr.strip():
        raise FileSizeError(git_message(ignored, "check-ignore failed"))

    attributes = run_git(root, ["check-attr", "-z", "linguist-generated", "linguist-vendored", "--", relative])
    if attributes.returncode != 0:
        raise FileSizeError(git_message(attributes, "check-attr failed"))
    values = attributes.stdout.split(b"\0")
    for index in range(0, len(values) - 2, 3):
        attribute = os.fsdecode(values[index + 1])
        value = os.fsdecode(values[index + 2])
        if value in ATTRIBUTE_SET_VALUES:
            return "generated" if attribute == "linguist-generated" else "vendored"

    try:
        with (root / relative).open("rb") as handle:
            head = handle.read(BINARY_SCAN_BYTES)
            if b"\0" in head:
                return "binary"
            handle.seek(0)
            text_head = "".join(
                handle.readline().decode("utf-8", "replace") for _ in range(GENERATED_SCAN_LINES)
            )
    except OSError as error:
        raise FileSizeError(f"cannot read: {relative} ({error.strerror})")
    if "@generated" in text_head:
        return "generated"
    return None


def git_message(result: "subprocess.CompletedProcess[bytes]", fallback: str) -> str:
    """Extract the first stderr line from a failed Git command."""
    lines = result.stderr.decode("utf-8", "replace").strip().splitlines()
    return lines[0] if lines else fallback


def count_lines(path: Path) -> int:
    """Count physical lines: newline bytes plus one for a final unterminated line."""
    data = path.read_bytes()
    count = data.count(b"\n")
    if data and not data.endswith(b"\n"):
        count += 1
    return count


def head_exists(root: Path) -> bool:
    """Tell whether the repository has at least one commit."""
    return run_git(root, ["rev-parse", "--verify", "-q", "HEAD"]).returncode == 0


def history_counts(root: Path, relative: str) -> dict:
    """Count commits that touched a path in total and within the recent window.

    The literal pathspec is essential: a framework route such as ``pages/[id].tsx`` would
    otherwise act as a glob and count an unrelated sibling file's commits. An unborn repository
    and an untracked file both report zero instead of failing.
    """
    if not head_exists(root):
        return {"last90Days": 0, "total": 0}
    pathspec = f":(literal){relative}"
    total = git_stdout(root, ["log", "--follow", "--format=%H", "--", pathspec]).count(b"\n")
    recent = git_stdout(
        root, ["log", "--follow", f"--since={HISTORY_DAYS} days ago", "--format=%H", "--", pathspec]
    ).count(b"\n")
    return {"last90Days": recent, "total": total}


def parse_encoded_path(raw: str) -> str:
    """Decode one registry Path cell and reject values that cannot be repository-relative."""
    path = urllib.parse.unquote(raw)
    if not path or path.startswith("/") or ".." in path.split("/") or "\0" in path:
        raise ValueError("invalid path")
    return path


def encode_path(relative: str) -> str:
    """Encode a repository-relative path for a single markdown table cell."""
    return urllib.parse.quote(relative, safe=SAFE_PATH_CHARACTERS)


def valid_reason(reason: str) -> str:
    """Trim and validate a one-line registry reason, rejecting markdown and control characters."""
    cleaned = reason.strip()
    if not cleaned:
        raise FileSizeError("reason must not be empty")
    if len(cleaned) > REASON_MAX:
        raise FileSizeError(f"reason must be at most {REASON_MAX} characters")
    if "|" in cleaned:
        raise FileSizeError("reason must not contain '|'")
    for character in cleaned:
        if character in "\r\n\u2028\u2029" or unicodedata.category(character) in {"Cc", "Cf"}:
            raise FileSizeError("reason must be one line without control characters")
    return cleaned


def registry_directory(root: Path) -> Path:
    """Return the resolved registry directory and refuse one that escapes the repository."""
    directory = root / "codeops"
    if os.path.lexists(str(directory)):
        if directory.is_symlink() or not directory.is_dir():
            raise FileSizeError(f"registry path is not contained: {directory}")
        resolved = Path(os.path.realpath(str(directory)))
        if not contained(root, resolved):
            raise FileSizeError(f"registry path is not contained: {directory}")
        return resolved
    return directory


def registry_file(root: Path) -> Path:
    """Return the registry file path, refusing a symlink, a non-file, or a path outside the root."""
    directory = registry_directory(root)
    target = directory / "file-size-decisions.md"
    if os.path.lexists(str(target)):
        if target.is_symlink():
            raise FileSizeError(f"registry path is not contained: {target}")
        resolved = Path(os.path.realpath(str(target)))
        if not contained(root, resolved) or resolved.parent != directory:
            raise FileSizeError(f"registry path is not contained: {target}")
        if not resolved.is_file():
            raise FileSizeError(f"registry path is not a regular file: {target}")
        return resolved
    return target


def load_registry(root: Path) -> list:
    """Read and validate the registry, failing closed on malformed content.

    The preamble before the table is ignored so a hand-edited notice never blocks a write; the
    exact table header and separator are required. Rows run to the end of the file or the first
    blank line after the table.
    """
    target = registry_file(root)
    if not target.exists():
        return []
    try:
        text = target.read_bytes().decode("utf-8")
    except UnicodeDecodeError:
        raise FileSizeError("malformed registry at line 1: not UTF-8")
    except OSError as error:
        raise FileSizeError(f"cannot read registry: {error.strerror or error}")
    lines = text.replace("\r\n", "\n").split("\n")
    try:
        header = lines.index(REGISTRY_HEADER)
    except ValueError:
        raise FileSizeError("malformed registry at line 1: missing table header")
    if header + 1 >= len(lines) or lines[header + 1] != REGISTRY_SEPARATOR:
        raise FileSizeError(f"malformed registry at line {header + 2}: missing table separator")
    rows = []
    seen = set()
    for offset in range(header + 2, len(lines)):
        line = lines[offset]
        number = offset + 1
        if not line.strip():
            break
        cells = [cell.strip() for cell in line.split("|")]
        if len(cells) != 7 or cells[0] or cells[-1]:
            raise FileSizeError(f"malformed registry at line {number}: expected five cells")
        raw_path, verdict, reason, raw_lines, date = cells[1:6]
        try:
            path = parse_encoded_path(raw_path)
        except ValueError:
            raise FileSizeError(f"malformed registry at line {number}: invalid path")
        if verdict != "keep-whole":
            raise FileSizeError(f"malformed registry at line {number}: unsupported verdict")
        if not reason or len(reason) > REASON_MAX or "|" in reason:
            raise FileSizeError(f"malformed registry at line {number}: invalid reason")
        if not raw_lines.isdigit():
            raise FileSizeError(f"malformed registry at line {number}: invalid line count")
        if not DATE_RE.fullmatch(date):
            raise FileSizeError(f"malformed registry at line {number}: invalid date")
        if path in seen:
            raise FileSizeError(f"malformed registry at line {number}: duplicate path")
        seen.add(path)
        rows.append({"path": path, "verdict": verdict, "reason": reason, "lines": int(raw_lines), "date": date})
    return rows


def render_registry(rows: list) -> str:
    """Serialize rows into the canonical registry bytes, sorted by decoded path."""
    body = "".join(
        f"| {encode_path(row['path'])} | keep-whole | {row['reason']} | {row['lines']} | {row['date']} |\n"
        for row in sorted(rows, key=lambda row: row["path"])
    )
    return REGISTRY_PREAMBLE + body


def write_registry(root: Path, rows: list, create: bool) -> None:
    """Write the registry atomically after containment and symlink checks.

    A unique temporary file in the same directory removes the predictable-name window; the file is
    flushed and fsynced before the rename, and the containment check is repeated immediately
    before the replace so a directory swapped for a link cannot redirect the write.
    """
    directory = registry_directory(root)
    if not os.path.lexists(str(directory)):
        if not create:
            raise FileSizeError("registry directory missing; rerun with --create after the user agrees")
        directory.mkdir(mode=0o755)
    if directory.is_symlink() or not directory.is_dir() or not contained(root, Path(os.path.realpath(str(directory)))):
        raise FileSizeError(f"registry path is not contained: {directory}")
    target = registry_file(root)
    mode = 0o644
    if target.exists():
        mode = target.stat().st_mode & 0o7777
    try:
        descriptor, temporary_name = tempfile.mkstemp(prefix=".file-size-decisions-", dir=str(directory))
    except OSError as error:
        raise FileSizeError(f"cannot write registry: {error.strerror}")
    temporary = Path(temporary_name)
    try:
        try:
            with os.fdopen(descriptor, "w", encoding="utf-8", newline="") as handle:
                handle.write(render_registry(rows))
                handle.flush()
                os.fsync(handle.fileno())
            os.chmod(temporary, mode)
            if target.is_symlink() or not contained(root, Path(os.path.realpath(str(target.parent))) / target.name):
                raise FileSizeError(f"registry path is not contained: {target}")
            os.replace(temporary, target)
        except OSError as error:
            raise FileSizeError(f"cannot write registry: {error.strerror}")
    finally:
        if temporary.exists():
            temporary.unlink()


def resolve_rename(mapping: dict, path: str) -> str:
    """Follow a rename chain to its final destination, tolerating cycles."""
    seen = set()
    while path in mapping and path not in seen:
        seen.add(path)
        path = mapping[path]
    return path


def parse_rename_records(data: bytes) -> list:
    """Parse NUL-separated ``--name-status`` output into rename pairs."""
    tokens = data.split(b"\0")
    renames = []
    index = 0
    while index < len(tokens):
        token = tokens[index]
        if token[:1] == b"R" and index + 2 < len(tokens):
            renames.append((os.fsdecode(tokens[index + 1]), os.fsdecode(tokens[index + 2])))
            index += 3
            continue
        index += 1
    return renames


def parse_diff_entries(data: bytes) -> list:
    """Parse NUL-separated ``git diff --name-status`` output into status, old, and new paths."""
    tokens = data.split(b"\0")
    entries = []
    index = 0
    while index < len(tokens):
        token = tokens[index]
        status = token.decode("ascii", "replace")
        if not status:
            index += 1
            continue
        if status[:1] in {"R", "C"} and index + 2 < len(tokens):
            entries.append((status, os.fsdecode(tokens[index + 1]), os.fsdecode(tokens[index + 2])))
            index += 3
            continue
        if index + 1 < len(tokens):
            entries.append((status, os.fsdecode(tokens[index + 1]), os.fsdecode(tokens[index + 1])))
        index += 2
    return entries


def rename_map(root: Path, base: str, rows: list) -> dict:
    """Build the rename map from committed history and from the base-to-worktree diff.

    Committed renames are applied oldest first so the newest destination wins; the worktree diff
    then overrides. Chains are resolved at lookup, which also covers renames split across commits.
    """
    mapping = {}
    if rows and head_exists(root):
        oldest = min(row["date"] for row in rows)
        data = git_stdout(
            root,
            [
                "log",
                "-M",
                "--diff-filter=R",
                "--name-status",
                "-z",
                "--format=",
                f"--since={oldest}T00:00:00",
                "HEAD",
            ],
        )
        for old, new in reversed(parse_rename_records(data)):
            mapping[old] = new
    if head_exists(root):
        try:
            current = snapshot_worktree(root)
        except SnapshotError as error:
            raise FileSizeError(str(error))
        data = git_stdout(root, ["diff", "-M", "--name-status", "-z", base, current])
        for status, old, new in parse_diff_entries(data):
            if status[:1] == "R":
                mapping[old] = new
    return mapping


def row_is_current(row: dict, lines: int) -> bool:
    """Tell whether a keep-whole row still describes the file's size."""
    if lines >= row["lines"] + GROWTH_STEP:
        return False
    if row["lines"] < STRONG_LINE <= lines:
        return False
    return True


def row_for(relative: str, rows: list, mapping: dict) -> tuple:
    """Find the row that applies to a path, preferring a direct row over a renamed one."""
    direct = next((row for row in rows if row["path"] == relative), None)
    if direct is not None:
        return direct, None
    for row in rows:
        if resolve_rename(mapping, row["path"]) == relative:
            return row, row["path"]
    return None, None


def measure_relative(root: Path, relative: str, rows: list, mapping: dict) -> dict:
    """Build the measurement object for a validated repository-relative path."""
    excluded = classify(root, relative)
    if excluded is not None:
        return {
            "path": relative,
            "status": "excluded",
            "kind": None,
            "lines": None,
            "threshold": None,
            "strongerJustification": False,
            "excluded": excluded,
            "row": None,
            "renamedFrom": None,
            "history": None,
        }
    lines = count_lines(root / relative)
    kind = "test" if is_test_path(relative) else "source"
    threshold = TEST_THRESHOLD if kind == "test" else SOURCE_THRESHOLD
    row, renamed_from = row_for(relative, rows, mapping)
    if lines <= threshold:
        status = "under-threshold"
    elif row is not None and row_is_current(row, lines):
        status = "current"
    else:
        status = "assess"
    history = history_counts(root, relative) if status in {"assess", "current"} else None
    return {
        "path": relative,
        "status": status,
        "kind": kind,
        "lines": lines,
        "threshold": threshold,
        "strongerJustification": lines >= STRONG_LINE,
        "excluded": None,
        "row": row,
        "renamedFrom": renamed_from,
        "history": history,
    }


def measure_argument(root: Path, argument: str) -> dict:
    """Measure one user-supplied path."""
    relative = resolve_target(root, argument)
    rows = load_registry(root)
    mapping = rename_map(root, "HEAD", rows) if head_exists(root) else {}
    return measure_relative(root, relative, rows, mapping)


def present_in_index(root: Path, relative: str) -> bool:
    """Tell whether the index still knows a path."""
    result = run_git(root, ["ls-files", "--error-unmatch", "--", f":(literal){relative}"])
    return result.returncode == 0


def present_in_head(root: Path, relative: str) -> bool:
    """Tell whether the last commit still contains a path."""
    if not head_exists(root):
        return False
    return run_git(root, ["cat-file", "-e", f"HEAD:{relative}"]).returncode == 0


def move_and_prune(root: Path, rows: list, mapping: dict) -> tuple:
    """Apply detected renames to the stored rows, then drop rows gone from every source.

    A row moves only when its destination does not already have its own row. Pruning requires the
    path to be absent from the worktree, the index, and the last commit, so a sparse checkout or
    an uncommitted deletion keeps its verdict.
    """
    moved = []
    original = {row["path"] for row in rows}
    relocated = []
    for row in rows:
        destination = resolve_rename(mapping, row["path"])
        if destination == row["path"]:
            relocated.append(row)
            continue
        if destination in original:
            continue
        moved.append({"from": row["path"], "to": destination})
        relocated.append(dict(row, path=destination))
    deduped = {}
    for row in relocated:
        deduped.setdefault(row["path"], row)
    kept = []
    pruned = []
    for row in deduped.values():
        if (
            os.path.lexists(str(root / row["path"]))
            or present_in_index(root, row["path"])
            or present_in_head(root, row["path"])
        ):
            kept.append(row)
        else:
            pruned.append(row["path"])
    return kept, moved, pruned


def record_verdict(root: Path, argument: str, verdict: str, reason: "str | None", create: bool) -> dict:
    """Validate a verdict, apply rename upkeep, and write the registry only when it changes."""
    if verdict == "keep-whole":
        reason = valid_reason(reason or "")
    relative = resolve_target(root, argument)
    measurement = measure_relative(root, relative, [], {})
    if measurement["status"] in {"excluded", "under-threshold"}:
        raise FileSizeError(f"nothing to record: {measurement['status']}")
    rows = load_registry(root)
    mapping = rename_map(root, "HEAD", rows) if head_exists(root) else {}
    rows, moved, pruned = move_and_prune(root, rows, mapping)
    existing = next((index for index, row in enumerate(rows) if row["path"] == relative), None)
    if verdict == "keep-whole":
        row = {
            "path": relative,
            "verdict": "keep-whole",
            "reason": reason,
            "lines": measurement["lines"],
            "date": datetime.date.today().isoformat(),
        }
        if existing is None:
            rows.append(row)
            action = "inserted"
        else:
            rows[existing] = row
            action = "replaced"
    else:
        if existing is None:
            action = "none"
        else:
            del rows[existing]
            action = "deleted"
    if action != "none" or moved or pruned:
        write_registry(root, rows, create)
    return {
        "path": relative,
        "verdict": verdict,
        "lines": measurement["lines"],
        "action": action,
        "moved": moved,
        "pruned": pruned,
    }


def changed_paths(root: Path, baseline: str) -> dict:
    """Measure every path that differs between a baseline tree and the current worktree."""
    if not OBJECT_ID_RE.fullmatch(baseline):
        raise FileSizeError(f"invalid baseline: {baseline}")
    check = run_git(root, ["cat-file", "-e", f"{baseline}^{{tree}}"])
    if check.returncode != 0:
        raise FileSizeError(f"invalid baseline: {baseline}")
    rows = load_registry(root)
    mapping = rename_map(root, baseline, rows)
    try:
        current = snapshot_worktree(root)
    except SnapshotError as error:
        raise FileSizeError(str(error))
    entries = parse_diff_entries(git_stdout(root, ["diff", "-M", "--name-status", "-z", baseline, current]))
    files = []
    deleted = []
    renamed = []
    skipped = []
    for status, old, new in entries:
        if status[:1] == "D":
            deleted.append(old)
            continue
        if status[:1] == "R":
            renamed.append({"from": old, "to": new})
        path = new
        candidate = root / path
        if candidate.is_symlink():
            skipped.append({"path": path, "reason": "symlink"})
            continue
        try:
            if candidate.is_dir():
                raise FileSizeError("not a regular file")
            files.append(measure_relative(root, path, rows, mapping))
        except FileSizeError as error:
            skipped.append({"path": path, "reason": str(error)})
    files.sort(key=lambda entry: entry["path"])
    deleted.sort()
    renamed.sort(key=lambda entry: entry["to"])
    skipped.sort(key=lambda entry: entry["path"])
    return {"baseline": baseline, "files": files, "deleted": deleted, "renamed": renamed, "skipped": skipped}


def build_parser() -> argparse.ArgumentParser:
    """Build the three-command argument parser."""
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)

    measure = commands.add_parser("measure", help="measure one file")
    measure.add_argument("--root", default=".", help="repository root")
    measure.add_argument("path", help="file to measure")

    changed = commands.add_parser("changed", help="measure the paths changed since a baseline tree")
    changed.add_argument("--root", default=".", help="repository root")
    changed.add_argument("--baseline", required=True, help="baseline tree identifier")

    record = commands.add_parser("record", help="record or delete a verdict")
    record.add_argument("--root", default=".", help="repository root")
    record.add_argument("--path", required=True, help="file the verdict applies to")
    record.add_argument("--verdict", required=True, choices=("keep-whole", "split"))
    record.add_argument("--reason", help="one-line justification required for keep-whole")
    record.add_argument("--create", action="store_true", help="create the registry directory")
    return parser


def main(argv: "list | None" = None) -> int:
    """Run one helper command and print its JSON result."""
    args = build_parser().parse_args(argv)
    try:
        root = repository_root(args.root)
        if args.command == "measure":
            printf(measure_argument(root, args.path))
        elif args.command == "changed":
            printf(changed_paths(root, args.baseline))
        else:
            printf(record_verdict(root, args.path, args.verdict, args.reason, args.create))
    except FileSizeError as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
