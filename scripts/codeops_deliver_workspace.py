#!/usr/bin/env python3
"""Read-only local Git workspace classification and commit listing for deliver.

The helper classifies explicit local/remote target refs, base ancestry, dirty
ownership, and author identity without network calls or branch mutation, and
returns oldest-first commit ranges for reports. One scoped restore operation
is available for returning to the original branch.

Usage:
  python3 codeops_deliver_workspace.py check --root . --issue N \
      --branch BRANCH --base BASE --base-tip SHA --remote-exists 0|1 \
      [--remote-tip SHA] [--remote-ref REF]
  python3 codeops_deliver_workspace.py commits --root . --base-tip SHA --ref REF
  python3 codeops_deliver_workspace.py restore --root . --branch BRANCH

The script targets Python 3.8 and the standard library only.
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

#: Branch and ref syntax accepted by the workspace helper.
REF_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$")
#: Full hexadecimal commit SHA format.
SHA_RE = re.compile(r"^[0-9a-fA-F]{40,64}$")
#: Per-issue branch name pattern used for dirty ownership.
ISSUE_BRANCH_RE = re.compile(r"^codeops/issue-([1-9][0-9]*)$")


class LocalError(Exception):
    """A scoped refusal with a closed local code."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def _print(payload: Dict[str, Any]) -> None:
    """Print one JSON payload object to standard output."""
    print(json.dumps(payload, ensure_ascii=False))


def _ok(payload: Dict[str, Any], exit_code: int = 0) -> int:
    """Print a success envelope with extra fields and return exit status 0."""
    _print({"ok": True, **payload})
    return exit_code


def _fail(error: LocalError) -> int:
    """Print a closed refusal envelope and return exit status 1."""
    _print({"ok": False, "code": error.code, "message": error.message})
    return 1


def _gcwd(root_text: str) -> Path:
    """Resolve and validate the repository root directory, or raise invalid-input."""
    try:
        root = Path(root_text).resolve(strict=True)
    except (OSError, ValueError, RuntimeError):
        raise LocalError("invalid-input", "the repository root could not be resolved")
    if not root.is_dir():
        raise LocalError("invalid-input", "the repository root is not a directory")
    return root


def _git(root: Path, args: List[str]) -> Tuple[int, str, str]:
    """Run one bounded local Git command and return exit code and output."""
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


def _validate_ref(value: str, label: str) -> str:
    """Validate a branch or ref name, raising invalid-input when malformed."""
    if not isinstance(value, str) or not REF_RE.fullmatch(value or "") or ".." in (value or ""):
        raise LocalError("invalid-input", f"{label} is not a valid reference")
    return value


def _resolve_commit(root: Path, value: str) -> Optional[str]:
    """Resolve a commit-ish to a full commit SHA, or None when absent."""
    if not value:
        return None
    code, output, _ = _git(root, ["rev-parse", "--verify", "--quiet", f"{value}^{{commit}}"])
    if code != 0:
        return None
    resolved = output.strip()
    return resolved or None


def _current_branch(root: Path) -> Optional[str]:
    """Return the checked-out branch name, or None when HEAD is detached."""
    code, output, _ = _git(root, ["symbolic-ref", "--quiet", "--short", "HEAD"])
    if code != 0:
        return None
    branch = output.strip()
    return branch or None


def _is_dirty(root: Path) -> bool:
    """Return whether the worktree has uncommitted or untracked changes."""
    code, output, _ = _git(root, ["status", "--porcelain", "--untracked-files=normal"])
    return code == 0 and bool(output.strip())


def _merge_base(root: Path, left: str, right: str) -> Optional[str]:
    """Return the merge-base commit for two refs, or None."""
    code, output, _ = _git(root, ["merge-base", left, right])
    if code != 0:
        return None
    value = output.strip().splitlines()
    return value[0].strip() if value else None


def _is_ancestor(root: Path, ancestor: str, descendant: str) -> bool:
    """Return whether one commit is an ancestor of another."""
    code, _, _ = _git(root, ["merge-base", "--is-ancestor", ancestor, descendant])
    return code == 0


def _commit_range(root: Path, base_tip: str, target_ref: str) -> Optional[List[str]]:
    """List oldest-first commits in merge-base(base,ref)..ref, or None."""
    merge_base = _merge_base(root, base_tip, target_ref)
    if merge_base is None:
        return None
    code, output, _ = _git(root, ["rev-list", "--reverse", f"{merge_base}..{target_ref}"])
    if code != 0:
        return None
    return [line.strip() for line in output.splitlines() if line.strip()]


def _local_sha(root: Path, branch: str) -> Optional[str]:
    """Return the local branch tip SHA, or None when the branch is absent."""
    return _resolve_commit(root, f"refs/heads/{branch}")


def _git_config(root: Path, key: str) -> Optional[str]:
    """Return one non-empty Git configuration value, or None."""
    code, output, _ = _git(root, ["config", "--get", key])
    if code != 0:
        return None
    value = output.strip()
    return value or None


def _author_info(root: Path, sha: str) -> Optional[Tuple[str, str]]:
    """Return a commit's author name and email, or None when unreadable."""
    code, output, _ = _git(root, ["show", "-s", "--format=%an%x00%ae", sha])
    if code != 0:
        return None
    parts = output.rstrip("\r\n").split("\x00")
    if len(parts) != 2:
        return None
    return parts[0], parts[1]


def _empty_shape(branch: str, base: str, base_tip: str, remote_exists: bool) -> Dict[str, Any]:
    """Build the default check result for an unavailable base."""
    return {
        "action": "stop",
        "reason": "base-unavailable",
        "branch": branch,
        "base": base,
        "baseTip": base_tip,
        "baseMoved": False,
        "localExists": False,
        "remoteExists": remote_exists,
        "dirty": False,
        "dirtyOwner": None,
        "dirtyBranch": None,
        "dirtyIssue": None,
        "foreignCommits": [],
        "commits": [],
        "restoreOriginal": False,
        "originalBranch": None,
    }


def _check(args: argparse.Namespace) -> Dict[str, Any]:
    """Classify workspace branch, base, dirty, and author state without mutating."""
    root = _gcwd(args.root)
    try:
        issue = int(args.issue)
    except (TypeError, ValueError):
        raise LocalError("invalid-input", "issue must be a positive integer")
    if issue <= 0:
        raise LocalError("invalid-input", "issue must be a positive integer")
    branch = _validate_ref(args.branch, "branch")
    base = _validate_ref(args.base, "base")
    remote_exists = str(args.remote_exists) == "1"
    base_sha = _resolve_commit(root, args.base_tip)
    original_branch = _current_branch(root)
    dirty = _is_dirty(root)
    if base_sha is None:
        shape = _empty_shape(branch, base, args.base_tip, remote_exists)
        shape["dirty"] = dirty
        shape["originalBranch"] = original_branch
        return shape

    local_sha = _local_sha(root, branch)
    local_exists = local_sha is not None
    remote_sha: Optional[str] = None
    if remote_exists:
        remote_ref = getattr(args, "remote_ref", None)
        remote_tip = getattr(args, "remote_tip", None)
        if not remote_ref or not remote_tip:
            shape = _empty_shape(branch, base, base_sha, remote_exists)
            shape["reason"] = "branch-unavailable"
            shape["localExists"] = local_exists
            shape["dirty"] = dirty
            shape["originalBranch"] = original_branch
            return shape
        _validate_ref(remote_ref, "remote ref")
        resolved_remote = _resolve_commit(root, remote_ref)
        if (
            resolved_remote is None
            or not isinstance(remote_tip, str)
            or not SHA_RE.fullmatch(remote_tip)
            or resolved_remote.lower() != remote_tip.lower()
        ):
            shape = _empty_shape(branch, base, base_sha, remote_exists)
            shape["reason"] = "branch-unavailable"
            shape["localExists"] = local_exists
            shape["dirty"] = dirty
            shape["originalBranch"] = original_branch
            return shape
        remote_sha = resolved_remote

    target_ref: Optional[str] = None
    target_sha: Optional[str] = None
    if local_exists:
        target_ref = f"refs/heads/{branch}"
        target_sha = local_sha
    elif remote_exists:
        target_ref = getattr(args, "remote_ref", None)
        target_sha = remote_sha

    relation_action = "create"
    relation_reason: Optional[str] = None
    if local_exists and not remote_exists:
        relation_action = "reuse" if original_branch == branch else "checkout-local"
    elif remote_exists and not local_exists:
        relation_action = "checkout-remote"
    elif local_exists and remote_exists and local_sha and remote_sha:
        if local_sha.lower() == remote_sha.lower():
            relation_action = "reuse" if original_branch == branch else "checkout-local"
        elif _is_ancestor(root, remote_sha, local_sha):
            relation_action = "reuse" if original_branch == branch else "checkout-local"
        elif _is_ancestor(root, local_sha, remote_sha):
            relation_action = "stop"
            relation_reason = "branch-behind-remote"
        else:
            relation_action = "stop"
            relation_reason = "branch-diverged"

    commits: List[str] = []
    base_moved = False
    if target_ref is not None:
        listed = _commit_range(root, base_sha, target_ref)
        if listed is not None:
            commits = listed
        merge_base = _merge_base(root, base_sha, target_ref)
        if merge_base is not None:
            base_moved = not _is_ancestor(root, base_sha, merge_base)

    dirty_owner = None
    dirty_branch = None
    dirty_issue = None
    dirty_reason = None
    if dirty:
        if original_branch == branch:
            dirty_owner = "own"
        else:
            dirty_owner = "other"
            dirty_branch = original_branch
            match = ISSUE_BRANCH_RE.match(original_branch or "")
            if match and int(match.group(1)) != issue:
                dirty_issue = int(match.group(1))
                dirty_reason = "dirty-tree-other"
            else:
                dirty_reason = "dirty-tree"

    foreign_commits: List[str] = []
    foreign_author = False
    if target_ref is not None:
        local_name = _git_config(root, "user.name")
        local_email = _git_config(root, "user.email")
        if not local_name or not local_email:
            foreign_commits = list(commits)
            foreign_author = True
        else:
            for sha in commits:
                info = _author_info(root, sha)
                if info is None or info[0] != local_name or info[1] != local_email:
                    foreign_commits.append(sha)
            foreign_author = bool(foreign_commits)

    action = relation_action
    reason = relation_reason
    if action != "stop":
        if dirty_reason is not None:
            action = "stop"
            reason = dirty_reason
        elif foreign_author:
            action = "stop"
            reason = "foreign-author"

    restore_original = (
        action in ("create", "checkout-local", "checkout-remote")
        and not dirty
        and original_branch is not None
        and original_branch != branch
    )
    return {
        "action": action,
        "reason": reason,
        "branch": branch,
        "base": base,
        "baseTip": base_sha,
        "baseMoved": base_moved,
        "localExists": local_exists,
        "remoteExists": remote_exists,
        "dirty": dirty,
        "dirtyOwner": dirty_owner,
        "dirtyBranch": dirty_branch,
        "dirtyIssue": dirty_issue,
        "foreignCommits": foreign_commits,
        "commits": commits,
        "restoreOriginal": restore_original,
        "originalBranch": original_branch,
    }


def _commits(args: argparse.Namespace) -> Dict[str, Any]:
    """List oldest-first commits for a validated ref and base tip."""
    root = _gcwd(args.root)
    ref = _validate_ref(args.ref, "ref")
    base_sha = _resolve_commit(root, args.base_tip)
    if base_sha is None:
        raise LocalError("base-unavailable", "base tip is unavailable")
    target_sha = _resolve_commit(root, ref)
    if target_sha is None:
        raise LocalError("branch-unavailable", "ref is unavailable")
    listed = _commit_range(root, base_sha, ref)
    if listed is None:
        raise LocalError("branch-unavailable", "no merge base exists for the ref")
    return {"commits": listed}



def _restore(args: argparse.Namespace) -> Dict[str, Any]:
    """Restore a named branch only when the worktree is clean and the branch exists."""
    root = _gcwd(args.root)
    branch = _validate_ref(args.branch, "branch")
    if _is_dirty(root):
        raise LocalError("invalid-state", "the worktree is dirty")
    if _resolve_commit(root, f"refs/heads/{branch}") is None:
        raise LocalError("invalid-state", "the branch does not exist")
    code, _, _ = _git(root, ["checkout", "-q", branch])
    if code != 0:
        raise LocalError("invalid-state", "the branch could not be checked out")
    return {"restored": True, "branch": branch}


def _build_parser() -> argparse.ArgumentParser:
    """Build the command-line parser for workspace operations."""
    parser = argparse.ArgumentParser(prog="codeops_deliver_workspace.py", description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("check", help="classify workspace branch state")
    check.add_argument("--root", required=True)
    check.add_argument("--issue", required=True)
    check.add_argument("--branch", required=True)
    check.add_argument("--base", required=True)
    check.add_argument("--base-tip", required=True)
    check.add_argument("--remote-exists", choices=("0", "1"), required=True)
    check.add_argument("--remote-tip")
    check.add_argument("--remote-ref")
    commits = commands.add_parser("commits", help="list oldest-first commits from merge-base")
    commits.add_argument("--root", required=True)
    commits.add_argument("--base-tip", required=True)
    commits.add_argument("--ref", required=True)
    restore = commands.add_parser("restore", help="restore the original branch on a clean tree")
    restore.add_argument("--root", required=True)
    restore.add_argument("--branch", required=True)
    return parser


def main(argv: Optional[List[str]] = None) -> int:
    """Dispatch one workspace command and print its JSON envelope."""
    args = _build_parser().parse_args(argv)
    try:
        if args.command == "check":
            return _ok(_check(args))
        if args.command == "commits":
            return _ok(_commits(args))
        if args.command == "restore":
            return _ok(_restore(args))
        raise LocalError("invalid-input", "unknown command")
    except LocalError as error:
        return _fail(error)


if __name__ == "__main__":
    sys.exit(main())
