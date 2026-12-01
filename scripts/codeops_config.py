#!/usr/bin/env python3
"""Deterministic configuration helper for the `repo` integration section.

The helper validates the committed project configuration, previews a merge,
writes the `repo` section without disturbing any other byte, writes a complete
validated configuration for the scaffold and other callers, and stores the
per-user auto-create consent outside the repository. It never talks to a
provider and never judges label names.

Every command prints one JSON object. Validation failures print
`{"ok": false, "errors": [...]}` and exit 1; usage errors exit 2; success
exits 0.

Usage:
    python3 codeops_config.py validate --root DIR
    python3 codeops_config.py read --root DIR
    python3 codeops_config.py write-repo --root DIR --payload FILE [--dry-run] [--create]
    python3 codeops_config.py write-config --root DIR --payload FILE [--dry-run] [--create]
    python3 codeops_config.py consent get --root DIR --host H --owner O --name N
    python3 codeops_config.py consent set --root DIR --host H --owner O --name N --value true|false

The script targets Python 3.8 and the standard library only.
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
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from codeops_repo import HOST_PATTERN, load_config, normalize_host, validate_config

#: Repository-relative config path shared by every command.
CONFIG_RELATIVE = ("codeops", "codeops.json")

#: The fields a `repo` payload may carry; anything else is a wrong payload shape.
REPO_FIELDS = frozenset(
    {"enabled", "provider", "host", "remote", "labels", "priorityLabels", "pinDashboard"}
)

#: Permission bits for a newly created configuration file.
DEFAULT_CONFIG_MODE = 0o644

#: Largest accepted payload file; a `repo` or project config is kilobytes.
MAX_PAYLOAD_BYTES = 1024 * 1024

#: Version stamped into the consent file; any other value is never consent.
CONSENT_VERSION = 1

#: Permission bits for the per-user consent file.
CONSENT_FILE_MODE = 0o600

#: Permission bits for the private directory that holds the consent file.
CONSENT_DIRECTORY_MODE = 0o700

#: Repository owner and name accepted for a consent key. A leading
#: alphanumeric keeps `.`, `..`, and a leading dash out of the key.
REPOSITORY_PART_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*\Z")


class ConfigError(Exception):
    """An expected failure reported as one JSON error envelope.

    The message list is printed under `errors` and the process exits 1. The
    class exists so command functions can fail without printing or exiting
    themselves, which keeps every output path in one place.
    """

    def __init__(self, *errors: str) -> None:
        super().__init__("; ".join(errors))
        self.errors = list(errors)


def resolve_root(raw: str) -> Path:
    """Return the Git top-level directory for `raw`.

    Args:
        raw: A directory inside (or equal to) the repository root.

    Returns:
        The absolute repository root.

    Raises:
        ConfigError: When `raw` is not inside a Git repository.
    """
    completed = subprocess.run(
        ["git", "rev-parse", "--show-toplevel"],
        cwd=raw,
        text=True,
        encoding="utf-8",
        errors="replace",
        capture_output=True,
        check=False,
        shell=False,
    )
    if completed.returncode != 0:
        raise ConfigError("not a git repository")
    return Path(completed.stdout.strip())


def _string_end(text: str, start: int) -> int:
    """Return the index just after the JSON string that starts at `start`."""
    index = start + 1
    while index < len(text):
        if text[index] == "\\":
            index += 2
            continue
        if text[index] == '"':
            return index + 1
        index += 1
    raise ConfigError("config: unterminated string")


def _bracket_end(text: str, start: int) -> int:
    """Return the index just after the object or array that starts at `start`."""
    depth = 0
    index = start
    while index < len(text):
        character = text[index]
        if character == '"':
            index = _string_end(text, index)
            continue
        if character in "{[":
            depth += 1
        elif character in "}]":
            depth -= 1
            if depth == 0:
                return index + 1
        index += 1
    raise ConfigError("config: unterminated object or array")


def _value_end(text: str, start: int) -> int:
    """Return the index just after the JSON value that starts at `start`."""
    if text[start] == '"':
        return _string_end(text, start)
    if text[start] in "{[":
        return _bracket_end(text, start)
    index = start
    while index < len(text) and text[index] not in ",}]":
        index += 1
    return index


def _repo_span(text: str) -> Optional[Tuple[int, int, int]]:
    """Locate the top-level `repo` member in a JSON object text.

    The scanner tracks strings and escapes, so a `repo` substring inside a value
    or a nested `repo` key is ignored, and each top-level key is decoded before
    comparison, so an escaped key (for example `"\\u0072epo"`) is recognized.
    A repeated top-level key is ambiguous because a parser's last-wins choice
    would validate one value while an earlier one survives a span write, so any
    duplicate is rejected.

    Args:
        text: The complete JSON text of the configuration file.

    Returns:
        `(key_start, value_start, value_end)` for the member, or None when the
        top-level `repo` member is absent.

    Raises:
        ConfigError: When the text is not a JSON object, a duplicate top-level
            `repo` key exists, or the text is malformed.
    """
    index = 0
    while index < len(text) and text[index].isspace():
        index += 1
    if index >= len(text) or text[index] != "{":
        raise ConfigError("config: the top-level value must be an object")
    depth = 0
    pending_key: Optional[str] = None
    key_start = -1
    expect_value = False
    seen = set()
    found: List[Tuple[int, int, int]] = []
    while index < len(text):
        character = text[index]
        if character.isspace():
            index += 1
            continue
        if character == '"':
            if depth == 1 and not expect_value:
                key = json.loads(text[index:_string_end(text, index)])
                if key in seen:
                    raise ConfigError(f'duplicate "{key}" key')
                seen.add(key)
                pending_key = key
                key_start = index
                index = _string_end(text, index)
                continue
            if expect_value and depth == 1 and pending_key == "repo":
                value_end = _value_end(text, index)
                found.append((key_start, index, value_end))
                expect_value = False
                index = value_end
                continue
            index = _string_end(text, index)
            continue
        if character == ":":
            if depth == 1:
                expect_value = True
            index += 1
            continue
        if character in "{[":
            if expect_value and depth == 1 and pending_key == "repo":
                value_end = _value_end(text, index)
                found.append((key_start, index, value_end))
                expect_value = False
                index = value_end
                continue
            depth += 1
            index += 1
            continue
        if character in "}]":
            depth -= 1
            index += 1
            continue
        if character == ",":
            if depth == 1:
                pending_key = None
                expect_value = False
            index += 1
            continue
        if expect_value and depth == 1 and pending_key == "repo":
            value_end = _value_end(text, index)
            found.append((key_start, index, value_end))
            expect_value = False
            index = value_end
            continue
        index += 1
    return found[0] if found else None


def _detect_format(text: str) -> Tuple[Optional[str], str]:
    """Return the indentation unit and line ending a config file already uses.

    Args:
        text: The complete JSON text.

    Returns:
        `(indent_unit, newline)`. `indent_unit` is None for a single-line file.
    """
    newline = "\r\n" if "\r\n" in text else "\n"
    match = re.search(r"\n([ \t]+)\S", text)
    return (match.group(1) if match else None), newline


def _serialize_member(value: Any, indent_unit: Optional[str], member_indent: str, newline: str) -> str:
    """Serialize a top-level member value in the file's own formatting."""
    if indent_unit is None:
        return json.dumps(value, ensure_ascii=False)
    pretty = json.dumps(value, indent=indent_unit, ensure_ascii=False)
    return pretty.replace("\n", newline + member_indent)


def replace_repo_member(text: str, value: Any) -> str:
    """Return `text` with only its top-level `repo` value replaced or inserted.

    Every byte outside the `repo` value span is copied unchanged. When the
    member is absent it is inserted before the closing brace using the
    indentation the file already uses.

    Args:
        text: The complete JSON text of the configuration file.
        value: The complete `repo` object to place in the file.

    Returns:
        The new JSON text.

    Raises:
        ConfigError: When the text is malformed or holds a duplicate `repo` key.
    """
    indent_unit, newline = _detect_format(text)
    member_indent = indent_unit or ""
    serialized = _serialize_member(value, indent_unit, member_indent, newline)
    span = _repo_span(text)
    if span is not None:
        _, value_start, value_end = span
        return text[:value_start] + serialized + text[value_end:]

    start = 0
    while start < len(text) and text[start].isspace():
        start += 1
    close = _bracket_end(text, start) - 1
    prefix = text[:close]
    trimmed = prefix.rstrip()
    if indent_unit is None:
        separator = " " if trimmed.endswith("{") else ', "repo": '
        if trimmed.endswith("{"):
            return trimmed + '"repo": ' + serialized + " " + text[close:]
        return trimmed + separator + serialized + text[close:]
    if trimmed.endswith("{"):
        inserted = newline + member_indent + '"repo": ' + serialized + newline
    else:
        inserted = "," + newline + member_indent + '"repo": ' + serialized + newline
    return trimmed + inserted + text[close:]


def _read_text(path: Path) -> str:
    """Read a file without translating its line endings."""
    with open(path, "r", encoding="utf-8", newline="") as handle:
        return handle.read()


def _payload_text(raw: str) -> str:
    """Read a payload file after requiring a regular file of bounded size.

    The payload path comes from a caller, so a FIFO or device node must not be
    opened (it could block or read without bound) and a symlink is not trusted.

    Args:
        raw: Payload file path.

    Returns:
        The decoded payload text.

    Raises:
        ConfigError: When the path is not a regular file, is too large, or
            cannot be read as UTF-8.
    """
    try:
        info = os.lstat(raw)
    except OSError as error:
        raise ConfigError(f"payload: {error}") from error
    if not stat.S_ISREG(info.st_mode):
        raise ConfigError("payload must be a regular file")
    if info.st_size > MAX_PAYLOAD_BYTES:
        raise ConfigError("payload is too large")
    try:
        return _read_text(Path(raw))
    except (OSError, UnicodeDecodeError) as error:
        raise ConfigError(f"payload: {error}") from error


def _load_repo_payload(raw: str) -> Dict[str, Any]:
    """Read a `write-repo` payload that must be exactly the `repo` object.

    Args:
        raw: Payload file path.

    Returns:
        The payload object.

    Raises:
        ConfigError: When the file is unreadable, not a JSON object, or carries
            a field that does not belong to the `repo` section.
    """
    try:
        payload = json.loads(_payload_text(raw))
    except ValueError as error:
        raise ConfigError(f"payload: {error}") from error
    if not isinstance(payload, dict) or any(key not in REPO_FIELDS for key in payload):
        raise ConfigError("payload must be the repo object")
    return payload


def _load_config_payload(raw: str) -> Dict[str, Any]:
    """Read a `write-config` payload that must be a complete valid config.

    Args:
        raw: Payload file path.

    Returns:
        The validated configuration object.

    Raises:
        ConfigError: When the file is unreadable, not an object, or does not
            satisfy the committed schema.
    """
    try:
        payload = json.loads(_payload_text(raw))
    except ValueError as error:
        raise ConfigError(f"payload: {error}") from error
    if not isinstance(payload, dict):
        raise ConfigError("payload must be a complete config object")
    errors = validate_config(payload)
    if errors:
        raise ConfigError(*errors)
    return payload


def _json_equal(left: Any, right: Any) -> bool:
    """Compare two JSON values strictly, treating a boolean as distinct from 1."""
    if type(left) is not type(right):
        return False
    if isinstance(left, dict):
        if set(left) != set(right):
            return False
        return all(_json_equal(left[key], right[key]) for key in left)
    if isinstance(left, list):
        if len(left) != len(right):
            return False
        return all(_json_equal(a, b) for a, b in zip(left, right))
    return left == right


def _is_within(path: Path, root: Path) -> bool:
    """Return whether `path` resolves inside `root`."""
    try:
        return os.path.commonpath([os.path.realpath(str(root)), os.path.realpath(str(path))]) == os.path.realpath(
            str(root)
        )
    except ValueError:
        return False


def _check_targets(root: Path, create: bool) -> Tuple[Path, Path, bool]:
    """Validate the `codeops/` directory and config file containment.

    Read-only checks run for a preview as well, so a dry run never promises a
    write that the real write would refuse. A symlinked directory, a symlinked
    file, a directory in the file's place, or a path outside the repository is
    rejected.

    Args:
        root: Repository root.
        create: Whether an absent `codeops/` may be created later.

    Returns:
        `(codeops_directory, config_file, directory_exists)`.

    Raises:
        ConfigError: When a target is unsafe or absent without `--create`.
    """
    directory = root.joinpath(*CONFIG_RELATIVE[:-1])
    target = directory / CONFIG_RELATIVE[-1]
    if not _is_within(directory, root) or not _is_within(target, root):
        raise ConfigError("config path is not contained")
    if directory.exists() or directory.is_symlink():
        if directory.is_symlink() or not directory.is_dir():
            raise ConfigError("config path is not contained")
    elif not create:
        raise ConfigError("codeops/ is missing; rerun with --create after the user agrees")
    if target.exists() or target.is_symlink():
        info = target.lstat()
        if stat.S_ISLNK(info.st_mode) or not stat.S_ISREG(info.st_mode):
            raise ConfigError("config path is not contained")
    return directory, target, directory.exists()


def _artifacts_for(root: Path) -> Dict[str, str]:
    """Resolve the informational `artifacts` value from the layout marker."""
    if root.joinpath("codeops", ".codeops.yml").exists():
        return {"layout": "nested", "root": "codeops"}
    return {"layout": "flat", "root": "."}


def _write_atomic(target: Path, text: str, root: Path, directory: Path, mode: int) -> None:
    """Write `text` through a unique temporary file and an atomic replace.

    Args:
        target: The final config path.
        text: The complete new file text.
        root: Repository root, used for the repeated containment check.
        directory: The `codeops/` directory that hosts the temporary file.
        mode: Permission bits for the final file.

    Raises:
        ConfigError: When a repeated containment check fails.
        OSError: When the write fails; the temporary file is removed first.
    """
    temporary: Optional[str] = None
    handle = None
    try:
        descriptor, temporary = tempfile.mkstemp(prefix=".codeops-config-", dir=str(directory))
        handle = os.fdopen(descriptor, "w", encoding="utf-8", newline="")
        handle.write(text)
        handle.flush()
        os.fsync(handle.fileno())
        handle.close()
        handle = None
        os.chmod(temporary, mode)
        _check_targets(root, True)
        os.replace(temporary, target)
        temporary = None
    finally:
        if handle is not None:
            handle.close()
        if temporary is not None and os.path.exists(temporary):
            os.unlink(temporary)


def _command_write_repo(args: argparse.Namespace) -> Tuple[Dict[str, Any], int]:
    """Merge, preview, or write the top-level `repo` section."""
    root = resolve_root(args.root)
    payload = _load_repo_payload(args.payload)
    directory, target, directory_exists = _check_targets(root, args.create)

    text: Optional[str] = None
    existing: Dict[str, Any]
    present = False
    if target.exists():
        loaded, error, present = load_config(root)
        if error is not None:
            raise ConfigError(error)
        text = _read_text(target)
        existing = dict(loaded or {})
        errors = validate_config({key: value for key, value in existing.items() if key != "repo"})
        if errors:
            raise ConfigError(*errors)
        # A duplicate top-level key is ambiguous even when the merged value is
        # unchanged, so the tokenizer runs before the action decision.
        _repo_span(text)
    else:
        existing = {"schema": 1, "mode": "strict", "artifacts": _artifacts_for(root)}

    merged = dict(existing)
    merged["repo"] = payload
    errors = validate_config(merged)
    if errors:
        raise ConfigError(*errors)

    if not present:
        action = "created"
    elif _json_equal(existing.get("repo"), payload):
        action = "unchanged"
    else:
        action = "updated"
    envelope: Dict[str, Any] = {"ok": True, "action": action, "config": merged, "errors": []}
    if args.dry_run or action == "unchanged":
        return envelope, 0

    if not directory_exists:
        os.mkdir(directory, 0o755)
    new_text = replace_repo_member(text, payload) if text is not None else (
        json.dumps(merged, indent=2, ensure_ascii=False) + "\n"
    )
    try:
        reparsed = json.loads(new_text)
    except ValueError as error:
        raise ConfigError(f"config: the merged file is not valid JSON: {error}") from error
    errors = validate_config(reparsed)
    if errors:
        raise ConfigError(*errors)
    mode = stat.S_IMODE(target.stat().st_mode) if target.exists() else DEFAULT_CONFIG_MODE
    _write_atomic(target, new_text, root, directory, mode)
    return envelope, 0


def _command_write_config(args: argparse.Namespace) -> Tuple[Dict[str, Any], int]:
    """Validate and write a complete configuration, atomically."""
    root = resolve_root(args.root)
    payload = _load_config_payload(args.payload)
    directory, target, directory_exists = _check_targets(root, args.create)

    action = "created"
    if target.exists():
        if args.create:
            raise ConfigError("codeops/codeops.json exists; --create only creates")
        existing, error, _ = load_config(root)
        if error is not None:
            raise ConfigError(error)
        errors = validate_config(existing or {})
        if errors:
            raise ConfigError(*errors)
        action = "unchanged" if _json_equal(existing, payload) else "updated"
    envelope: Dict[str, Any] = {"ok": True, "action": action, "config": payload, "errors": []}
    if args.dry_run or action == "unchanged":
        return envelope, 0

    if not directory_exists:
        os.mkdir(directory, 0o755)
    text = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
    mode = stat.S_IMODE(target.stat().st_mode) if target.exists() else DEFAULT_CONFIG_MODE
    _write_atomic(target, text, root, directory, mode)
    return envelope, 0


def _consent_base(root: Path) -> Path:
    """Return the resolved per-user data directory for consent.

    The base comes from `$CODEOPS_DATA_DIR` when set, otherwise from the
    platform-neutral CodeOps data directory. A base inside the repository is
    refused; the final `<base>/repo/auto-create.json` path is checked again
    after the `repo` segment is appended, so a base that merely contains the
    repository cannot place consent inside it.

    Args:
        root: Repository root.

    Returns:
        The resolved data-directory base.

    Raises:
        ConfigError: When the base resolves inside the repository.
    """
    configured = os.environ.get("CODEOPS_DATA_DIR")
    if configured:
        base = Path(os.path.expanduser(configured)).resolve()
    else:
        base = Path(os.path.expanduser("~/.local/share/opencode/codeops")).resolve()
    if _is_within(base, root):
        raise ConfigError("consent data directory must be outside the repository")
    return base


def _consent_key(host: str, owner: str, name: str) -> str:
    """Build the `<normalized host>/<owner>/<name>` consent key.

    The host is lowercased and `www.github.com` folds to `github.com`, so a
    detection and a direct consent call always name the same repository.

    Raises:
        ConfigError: When one identity part is empty or malformed.
    """
    normalized = normalize_host(host) or ""
    if not HOST_PATTERN.match(normalized):
        raise ConfigError("invalid repository host")
    for part in (owner, name):
        if not REPOSITORY_PART_PATTERN.match(part):
            raise ConfigError("invalid repository owner or name")
    return f"{normalized}/{owner}/{name}"


def _assert_private_directory(directory: Path) -> None:
    """Refuse a consent directory owned by another user or writable by others.

    A shared writable directory would let another local user create the
    consent file before this helper does, so a stored `true` would be read as
    consent the user never gave.

    Raises:
        ConfigError: When the directory is a symlink, not a directory, owned by
            another user, or writable by a group or other users.
    """
    info = directory.lstat()
    if stat.S_ISLNK(info.st_mode) or not stat.S_ISDIR(info.st_mode):
        raise ConfigError("consent directory is not a regular directory")
    if info.st_uid != os.getuid() or info.st_mode & 0o022:
        raise ConfigError("consent directory is not private")


def _read_consent(path: Path) -> Dict[str, bool]:
    """Read the consent map, failing closed on every malformed or unsafe form.

    Args:
        path: Consent file path.

    Returns:
        The decoded `autoCreate` map; empty when the file is absent.

    Raises:
        ConfigError: When the parent directory is unsafe, or the file is
            unreadable, malformed, owned by another user, writable by others,
            carries an unsupported version, or holds a value that is not a
            JSON boolean.
    """
    directory = path.parent
    if directory.exists() or directory.is_symlink():
        _assert_private_directory(directory)
    if not path.exists() and not path.is_symlink():
        return {}
    info = path.lstat()
    if stat.S_ISLNK(info.st_mode) or not stat.S_ISREG(info.st_mode):
        raise ConfigError("consent file is malformed; move it aside and rerun")
    if info.st_uid != os.getuid() or info.st_mode & 0o022:
        raise ConfigError("consent file is malformed; move it aside and rerun")
    try:
        document = json.loads(_read_text(path))
    except (OSError, ValueError) as error:
        raise ConfigError("consent file is malformed; move it aside and rerun") from error
    if not isinstance(document, dict):
        raise ConfigError("consent file is malformed; move it aside and rerun")
    version = document.get("version")
    if type(version) is not int or version != CONSENT_VERSION:
        raise ConfigError("consent file is malformed; move it aside and rerun")
    auto_create = document.get("autoCreate")
    if not isinstance(auto_create, dict):
        raise ConfigError("consent file is malformed; move it aside and rerun")
    for key, value in auto_create.items():
        if not isinstance(key, str) or type(value) is not bool:
            raise ConfigError("consent file is malformed; move it aside and rerun")
    return auto_create


def _write_consent(path: Path, auto_create: Dict[str, bool]) -> None:
    """Write the consent map atomically with mode 0600 in a private directory."""
    directory = path.parent
    base = directory.parent
    if not base.exists() and not base.is_symlink():
        os.makedirs(str(base), mode=CONSENT_DIRECTORY_MODE)
    _assert_private_directory(base)
    if directory.exists() or directory.is_symlink():
        _assert_private_directory(directory)
    else:
        os.mkdir(str(directory), CONSENT_DIRECTORY_MODE)
    text = json.dumps({"version": CONSENT_VERSION, "autoCreate": auto_create}, indent=2) + "\n"
    temporary: Optional[str] = None
    try:
        descriptor, temporary = tempfile.mkstemp(prefix=".auto-create-", dir=str(directory))
        with os.fdopen(descriptor, "w", encoding="utf-8", newline="") as handle:
            handle.write(text)
            handle.flush()
            os.fsync(handle.fileno())
        os.chmod(temporary, CONSENT_FILE_MODE)
        os.replace(temporary, path)
        temporary = None
    finally:
        if temporary is not None and os.path.exists(temporary):
            os.unlink(temporary)


def _consent_args(args: argparse.Namespace) -> Tuple[Path, str]:
    """Resolve the consent file path and key, refusing a path inside the root.

    Raises:
        ConfigError: When the final file path resolves inside the repository,
            which can happen when `$CODEOPS_DATA_DIR` is the repository's
            parent and its `repo` child is the repository itself.
    """
    root = resolve_root(args.root)
    key = _consent_key(args.host, args.owner, args.name)
    path = _consent_base(root) / "repo" / "auto-create.json"
    if _is_within(path, root):
        raise ConfigError("consent data directory must be outside the repository")
    return path, key


def _command_consent_get(args: argparse.Namespace) -> Tuple[Dict[str, Any], int]:
    """Report the stored per-user auto-create consent for one repository."""
    path, key = _consent_args(args)
    auto_create = _read_consent(path)
    return {"ok": True, "value": auto_create.get(key, False), "key": key}, 0


def _command_consent_set(args: argparse.Namespace) -> Tuple[Dict[str, Any], int]:
    """Store or remove the per-user auto-create consent for one repository."""
    path, key = _consent_args(args)
    auto_create = _read_consent(path)
    value = args.value == "true"
    if value:
        auto_create[key] = True
    else:
        auto_create.pop(key, None)
    _write_consent(path, auto_create)
    return {"ok": True, "value": value, "key": key}, 0


def _check_top_level_keys(root: Path) -> None:
    """Reject a repeated top-level key in the committed configuration text.

    A parser keeps the last value of a repeated key, but an earlier value would
    still be present in the file. The helper certifies and rewrites the file,
    so an ambiguous duplicate must be reported instead of blessed.

    Raises:
        ConfigError: When the file cannot be read or a top-level key repeats.
    """
    try:
        text = _read_text(root.joinpath(*CONFIG_RELATIVE))
    except (OSError, UnicodeDecodeError) as error:
        raise ConfigError(str(error)) from error
    _repo_span(text)


def _command_validate(args: argparse.Namespace) -> Tuple[Dict[str, Any], int]:
    """Validate the committed configuration and report its presence."""
    root = resolve_root(args.root)
    config, error, present = load_config(root)
    if error is not None and present:
        return {"ok": False, "present": True, "errors": [error]}, 1
    if not present:
        return {"ok": True, "present": False, "errors": []}, 0
    try:
        _check_top_level_keys(root)
    except ConfigError as error:
        return {"ok": False, "present": True, "errors": error.errors}, 1
    errors = validate_config(config or {})
    return {"ok": not errors, "present": True, "errors": errors}, 0 if not errors else 1


def _command_read(args: argparse.Namespace) -> Tuple[Dict[str, Any], int]:
    """Read the committed configuration, reporting invalid files as errors."""
    root = resolve_root(args.root)
    config, error, present = load_config(root)
    if error is not None and present:
        return {"ok": False, "present": True, "config": None, "errors": [error]}, 1
    if not present:
        return {"ok": True, "present": False, "config": None, "errors": []}, 0
    try:
        _check_top_level_keys(root)
    except ConfigError as error:
        return {"ok": False, "present": True, "config": None, "errors": error.errors}, 1
    errors = validate_config(config or {})
    if errors:
        return {"ok": False, "present": True, "config": None, "errors": errors}, 1
    return {"ok": True, "present": True, "config": config, "errors": []}, 0


def build_parser() -> argparse.ArgumentParser:
    """Build the command-line parser for every supported command."""
    parser = argparse.ArgumentParser(
        prog="codeops_config.py",
        description="Validate, preview, and write the CodeOps repository configuration.",
    )
    commands = parser.add_subparsers(dest="command", required=True)

    validate = commands.add_parser("validate", help="validate codeops/codeops.json")
    validate.add_argument("--root", default=".")
    validate.set_defaults(handler=_command_validate)

    read = commands.add_parser("read", help="read codeops/codeops.json")
    read.add_argument("--root", default=".")
    read.set_defaults(handler=_command_read)

    write_repo = commands.add_parser("write-repo", help="merge the repo section")
    write_repo.add_argument("--root", default=".")
    write_repo.add_argument("--payload", required=True)
    write_repo.add_argument("--dry-run", action="store_true")
    write_repo.add_argument("--create", action="store_true")
    write_repo.set_defaults(handler=_command_write_repo)

    write_config = commands.add_parser("write-config", help="write a complete config")
    write_config.add_argument("--root", default=".")
    write_config.add_argument("--payload", required=True)
    write_config.add_argument("--dry-run", action="store_true")
    write_config.add_argument("--create", action="store_true")
    write_config.set_defaults(handler=_command_write_config)

    consent = commands.add_parser("consent", help="per-user auto-create consent")
    consent_commands = consent.add_subparsers(dest="consent_command", required=True)
    consent_get = consent_commands.add_parser("get", help="read the consent value")
    consent_get.add_argument("--root", default=".")
    consent_get.add_argument("--host", required=True)
    consent_get.add_argument("--owner", required=True)
    consent_get.add_argument("--name", required=True)
    consent_get.set_defaults(handler=_command_consent_get)
    consent_set = consent_commands.add_parser("set", help="store or remove the consent value")
    consent_set.add_argument("--root", default=".")
    consent_set.add_argument("--host", required=True)
    consent_set.add_argument("--owner", required=True)
    consent_set.add_argument("--name", required=True)
    consent_set.add_argument("--value", required=True, choices=("true", "false"))
    consent_set.set_defaults(handler=_command_consent_set)

    return parser


def main(argv: Optional[List[str]] = None) -> int:
    """Run one command, print its JSON envelope, and return its exit code."""
    args = build_parser().parse_args(argv)
    try:
        payload, code = args.handler(args)
    except ConfigError as error:
        payload, code = {"ok": False, "errors": error.errors}, 1
    except (OSError, UnicodeDecodeError, RecursionError) as error:
        payload, code = {"ok": False, "errors": [str(error)]}, 1
    json.dump(payload, sys.stdout, indent=2)
    sys.stdout.write("\n")
    return code


if __name__ == "__main__":
    sys.exit(main())
