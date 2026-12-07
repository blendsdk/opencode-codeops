#!/usr/bin/env python3
"""Record, inspect and clear reasoning-effort requests in validated repository scratch.

Every command requires independent --root and --dir inputs. Unavailable or unsafe
storage exits with status 2; no command falls back to another repository or OS temp.
Writing a request does not establish which model variant the host actually applies.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import stat
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

EFFORT_LEVELS = ("low", "medium", "high", "xhigh", "max")
"""Canonical request levels; provider mappings remain the plugin's responsibility."""
STATE_FILE_NAME = "reasoning-effort.json"
"""The schema-1 state file shared with the plugin."""
MAX_STATE_BYTES = 4096
"""Reject oversized state rather than reading arbitrary scratch contents."""
RUNTIME_PATTERN = re.compile(r"^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,127}$")
"""Strict direct-child identifiers, never sanitised into a shared fallback."""


def git_query(directory: Path, args: list[str], output: bool = False) -> subprocess.CompletedProcess:
    """Run bounded Git queries with child-only filtering of every inherited GIT_ key.

    Ordinary on-disk configuration and non-Git environment keys remain intact.
    Index/ignore queries discard output so large indexes cannot expand diagnostics.
    """
    env = {key: value for key, value in os.environ.items() if not key.upper().startswith("GIT_")}
    return subprocess.run(
        ["git", *args], cwd=directory, env=env, timeout=5, check=False,
        stdout=subprocess.PIPE if output else subprocess.DEVNULL,
        stderr=subprocess.DEVNULL, text=True,
    )


def resolve_repository_root(raw_root: str) -> Path | None:
    """Independently verify the intended repository/worktree from the caller's root input."""
    if not raw_root:
        return None
    try:
        directory = Path(raw_root).resolve(strict=True)
        if not directory.is_dir():
            return None
        result = git_query(directory, ["rev-parse", "--show-toplevel"], output=True)
        if result.returncode != 0:
            return None
        root = Path(result.stdout.rstrip("\r\n")).resolve(strict=True)
        if directory != root and root not in directory.parents:
            return None
        return root if root.is_dir() else None
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
        return None


def safe_entry(path: Path, directory: bool, required: bool = False) -> None:
    """Reject symlinks and unexpected types without following a final filesystem component."""
    try:
        info = path.lstat()
    except FileNotFoundError:
        if required:
            raise
        return
    expected = stat.S_ISDIR(info.st_mode) if directory else stat.S_ISREG(info.st_mode)
    if stat.S_ISLNK(info.st_mode) or not expected:
        raise OSError("unsafe scratch path")


def directory_identity(session_dir: Path, root: Path, expected: tuple[int, int] | None = None) -> tuple[int, int]:
    """Recheck lexical descendants and pin the runtime's device/inode before filesystem operations.

    No Git process runs after these checks. A replacement must not become authority
    for overwriting or cleaning files that belong to a different directory.
    """
    tmp = root / "codeops" / "tmp"
    if session_dir.parent != tmp or not RUNTIME_PATTERN.fullmatch(session_dir.name):
        raise OSError("not a direct runtime child")
    for path in (root / "codeops", tmp, session_dir):
        safe_entry(path, True, required=True)
    for path in (tmp / ".gitignore", session_dir / STATE_FILE_NAME,
                 session_dir / "reasoning-effort-trace.jsonl"):
        safe_entry(path, False)
    if not os.access(session_dir, os.R_OK | os.W_OK | os.X_OK):
        raise OSError("runtime storage is not usable")
    info = session_dir.lstat()
    identity = (info.st_dev, info.st_ino)
    if expected is not None and identity != expected:
        raise OSError("runtime storage was replaced")
    return identity


def validate_directory(session_dir: Path, root: Path, expected: tuple[int, int] | None = None) -> tuple[int, int]:
    """Require safe, writable, untracked and ignored storage, unchanged across Git queries."""
    identity = directory_identity(session_dir, root, expected)
    tracked = git_query(root, ["ls-files", "--error-unmatch", "--", "codeops/tmp"])
    if tracked.returncode != 1:
        raise OSError("scratch is tracked or its index cannot be validated")
    for path in (f"codeops/tmp/{session_dir.name}/",
                 f"codeops/tmp/{session_dir.name}/{STATE_FILE_NAME}",
                 f"codeops/tmp/{session_dir.name}/reasoning-effort-trace.jsonl",
                 "codeops/tmp/.gitignore"):
        if git_query(root, ["check-ignore", "--quiet", "--no-index", "--", path]).returncode != 0:
            raise OSError("scratch is not effectively ignored")
    return directory_identity(session_dir, root, identity)


def resolve_session_dir(raw_dir: str, root: Path | None) -> Path | None:
    """Validate candidate spelling against independently verified authority.

    A user alias at the worktree boundary is allowed. Links below that boundary
    are not: inspect lexical descendants before resolving the candidate.
    """
    if root is None:
        return None
    try:
        candidate = Path(raw_dir).absolute()
        if ".." in candidate.parts or len(candidate.parents) < 3:
            return None
        alias = candidate.parents[2]
        if candidate.parent.name != "tmp" or candidate.parent.parent.name != "codeops":
            return None
        if alias.resolve(strict=True) != root:
            return None
        for path in (alias / "codeops", alias / "codeops" / "tmp", candidate):
            safe_entry(path, True, required=True)
        resolved = candidate.resolve(strict=True)
        validate_directory(resolved, root)
        return resolved
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
        return None


def state_path(session_dir: Path) -> Path:
    """Return the state target inside an already validated runtime directory."""
    return session_dir / STATE_FILE_NAME


def set_level(session_dir: Path, level: str, root: Path) -> int:
    """Atomically record a schema-1 request, preserving old state on filesystem failure.

    The private temporary file is allocated in the validated runtime. Revalidate
    before replacement; cleanup never follows an unsafe runtime link.
    """
    temporary_name = None
    descriptor = None
    identity = None
    try:
        identity = validate_directory(session_dir, root)
        descriptor, temporary_name = tempfile.mkstemp(
            prefix=f"{STATE_FILE_NAME}.", suffix=".tmp", dir=session_dir,
        )
        directory_identity(session_dir, root, identity)
        handle = os.fdopen(descriptor, "w", encoding="utf-8")
        descriptor = None  # The file object now owns descriptor cleanup.
        with handle:
            json.dump({
                "schema": 1, "reasoning": level,
                "setAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            }, handle, separators=(",", ":"), sort_keys=True)
            handle.write("\n")
        validate_directory(session_dir, root, identity)
        os.replace(temporary_name, state_path(session_dir))
        temporary_name = None
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
        print("Error: could not record the reasoning-effort request.", file=sys.stderr)
        return 2
    finally:
        if descriptor is not None:
            try:
                os.close(descriptor)
            except OSError:
                pass
        if temporary_name is not None:
            try:
                validate_directory(session_dir, root, identity)
                os.unlink(temporary_name)
            except (OSError, RuntimeError, subprocess.SubprocessError):
                print("Warning: could not clean an owned effort temporary file.", file=sys.stderr)
    print(f"Reasoning effort requested and recorded: {level}; application requires host disclosure.")
    return 0


def clear_level(session_dir: Path, root: Path) -> int:
    """Clear only a safe state target; this shared clear does not provide session ownership."""
    try:
        identity = validate_directory(session_dir, root)
        try:
            state_path(session_dir).unlink()
        except FileNotFoundError:
            # Missing state is success only if its containing runtime still exists safely.
            directory_identity(session_dir, root, identity)
    except (OSError, RuntimeError, subprocess.SubprocessError):
        print("Error: could not clear the reasoning-effort request.", file=sys.stderr)
        return 2
    print("Reasoning effort cleared.")
    return 0


def show_status(session_dir: Path, root: Path) -> int:
    """Read bounded regular state without following links; malformed state means no request."""
    try:
        validate_directory(session_dir, root)
    except (OSError, RuntimeError, subprocess.SubprocessError):
        print("Error: reasoning-effort storage is unavailable.", file=sys.stderr)
        return 2
    level = None
    descriptor = None
    try:
        descriptor = os.open(state_path(session_dir),
                             os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0))
        info = os.fstat(descriptor)
        if stat.S_ISREG(info.st_mode) and info.st_size <= MAX_STATE_BYTES:
            raw = os.read(descriptor, MAX_STATE_BYTES + 1)
            if len(raw) <= MAX_STATE_BYTES:
                payload = json.loads(raw.decode("utf-8"))
                # Python booleans compare equal to integers, but JSON true is not schema 1.
                if (isinstance(payload, dict) and payload.get("schema") == 1
                        and not isinstance(payload.get("schema"), bool)):
                    value = payload.get("reasoning")
                    if value in EFFORT_LEVELS:
                        level = value
    except (OSError, ValueError, UnicodeError, RuntimeError, subprocess.SubprocessError):
        level = None
    finally:
        if descriptor is not None:
            try:
                os.close(descriptor)
            except OSError:
                pass
    print("No session reasoning effort set." if level is None else f"Session reasoning effort: {level}")
    return 0


def parse_args() -> argparse.Namespace:
    """Parse required independent repository and runtime inputs for each public command."""
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    for command in ("set", "clear", "status"):
        child = sub.add_parser(command, help=f"{command} a repository-bound effort request")
        child.add_argument("--root", required=True, help="independent repository/worktree directory")
        child.add_argument("--dir", required=True, help="existing direct runtime scratch directory")
        if command == "set":
            child.add_argument("--reasoning", required=True, help="canonical reasoning level")
    return parser.parse_args()


def main() -> int:
    """Validate authority before dispatch; invalid input exits 2 without fallback or mutation."""
    args = parse_args()
    root = resolve_repository_root(args.root)
    session_dir = resolve_session_dir(args.dir, root)
    if session_dir is None:
        print("Error: --root and --dir must identify safe, ignored repository runtime scratch.", file=sys.stderr)
        return 2
    if args.command == "set":
        if args.reasoning not in EFFORT_LEVELS:
            print(f"Error: --reasoning must be one of: {', '.join(EFFORT_LEVELS)}.", file=sys.stderr)
            return 2
        return set_level(session_dir, args.reasoning, root)
    if args.command == "clear":
        return clear_level(session_dir, root)
    return show_status(session_dir, root)


if __name__ == "__main__":
    raise SystemExit(main())
