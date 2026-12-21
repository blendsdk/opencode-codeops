#!/usr/bin/env python3
"""Provider-neutral adapter for the repository issue tracker and CI.

The adapter detects the hosting provider from the Git remotes, delegates every
operation to the provider's command-line tool, and prints one neutral JSON
envelope. It is the single content-safety choke point: text leaving the process
is scrubbed, credentials embedded in URLs are removed, provider API paths are
restricted to an internal allowlist, and every subprocess is an argument list.

Usage:
    python3 codeops_repo.py detect [--strict] [--branch NAME] [--root DIR]
    python3 codeops_repo.py doctor [--format json|table] [--root DIR]
    python3 codeops_repo.py issue get NUMBER [--root DIR]
    python3 codeops_repo.py issue list [--label NAME] [--state open|closed|all] [--page N] [--full]
    python3 codeops_repo.py issue search --title TEXT [--root DIR]
    python3 codeops_repo.py issue find --payload FILE [--root DIR]
    python3 codeops_repo.py issue create --payload FILE [--capture] [--root DIR]
    python3 codeops_repo.py branch get NAME [--repository issue|push] [--root DIR]
    python3 codeops_repo.py pr create --payload FILE [--root DIR]
    python3 codeops_repo.py issue ref NUMBER [--root DIR]
    python3 codeops_repo.py pipeline list --commit SHA|--branch NAME [--root DIR]
    python3 codeops_repo.py pipeline status --commit SHA [--root DIR]
    python3 codeops_repo.py pipeline watch --commit SHA [--timeout 30] [--grace 0] [--root DIR]
    python3 codeops_repo.py pipeline logs RUN [--failed] [--full] [--lines N] [--root DIR]
    python3 codeops_repo.py pipeline workflows [--root DIR]
    python3 codeops_repo.py scrub --payload FILE [--root DIR]

The script targets Python 3.8 and the standard library only.
"""

from __future__ import annotations

import argparse
import bisect
import hashlib
import io
import json
import math
import os
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import time
import urllib.parse
import zipfile
import zlib
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Dict, Iterable, List, Optional, Tuple

MINIMUM_GH_VERSION = "2.103.0"
DEFAULT_CALL_TIMEOUT = 60.0
RATE_LIMIT_BACKOFFS = (10.0, 30.0)
MAX_TITLE = 256
MAX_BODY = 60000
MAX_DESCRIPTION = 200
MAX_SCRUB_CHARS = 60000
MAX_SCRUB_DEPTH = 8
#: Raw JSON input bound allowing six-character escapes around the decoded bounds.
MAX_PAYLOAD_CHARS = (MAX_BODY + MAX_TITLE + 512) * 12 + 8192

#: JSON Schema keywords the bundled validator understands. The set is closed:
#: any other keyword in the committed schema is reported as a validation error.
SCHEMA_KEYWORDS = frozenset(
    {
        "type",
        "const",
        "enum",
        "minimum",
        "minLength",
        "maxLength",
        "pattern",
        "required",
        "properties",
        "additionalProperties",
    }
)

#: Schema-description keywords that carry no validation rule and are ignored.
SCHEMA_METADATA_KEYWORDS = frozenset(
    {"$schema", "$id", "title", "description", "default", "$comment"}
)

#: JSON Schema type names the bundled validator understands. A misspelled type
#: is a schema error rather than a silently disabled check.
SCHEMA_TYPES = frozenset(
    {"object", "array", "string", "integer", "number", "boolean", "null"}
)

#: One anchored bare-host pattern shared by the schema, the config helper, and
#: the `--host` flag: lowercase DNS labels, at least one dot, no port, scheme,
#: path, userinfo, or whitespace.
HOST_PATTERN = re.compile(
    r"^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\Z"
)

DEFAULT_LIST_CAP = 200
FULL_LIST_CAP = 1000
DEFAULT_BODY_SLICE = 500
FULL_BODY_SLICE = 2000
DEFAULT_COMMENT_CAP = 100
FULL_COMMENT_CAP = 1000
LOOKUP_CAP = 1000
MAX_LABEL_PAGES = 100
WATCH_POLL_SECONDS = 30.0
MAX_WATCH_MINUTES = 30
TEST_WATCH_SCALE = 1.0
TEST_POLL_SECONDS = 0.02
LOG_JOB_CAP = 20
LOG_LINES_PER_JOB = 200
MAX_LOG_LINES = 1000
LOG_TOTAL_LINES = 2000
LOG_EXCERPT_BYTES = 1024 * 1024
LOG_FULL_LINES_PER_JOB = 1000
LOG_FULL_TOTAL_LINES = 4000
LOG_FULL_EXCERPT_BYTES = 5 * 1024 * 1024
LOG_FILE_BYTES = 5 * 1024 * 1024
LOG_ARCHIVE_ENTRIES = 100
FAILED_CONCLUSIONS = {"failure", "timed_out", "action_required", "startup_failure", "cancelled"}
PER_PAGE = 100
ENTROPY_BITS_PER_CHAR = 3.5

EXIT_OK = 0
EXIT_ERROR = 1
EXIT_USAGE = 2
EXIT_SKIPPED = 3
EXIT_UNKNOWN = 4

AUTHOR_ASSOCIATIONS = ("OWNER", "MEMBER", "COLLABORATOR")
KINDS = ("bug", "gap", "tech-debt", "task")
CLOSE_REASONS = {"completed": "completed", "not-planned": "not planned", "duplicate": "duplicate"}
CLOSE_STATE_REASONS = {
    "completed": "completed",
    "not-planned": "not_planned",
    "duplicate": "duplicate",
}
AZURE_WARNING = "Azure DevOps support arrives in CodeOps 4.1.0"
SETUP_REPO_WARNING = "repository integration is disabled; run setup-repo to enable it"

API_TEMPLATES: Tuple[Tuple[str, "re.Pattern[str]"], ...] = (
    ("GET", re.compile(r"^/user$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/branches/[^/]+$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/issues$")),
    ("POST", re.compile(r"^/repos/[^/]+/[^/]+/issues$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/issues/\d+$")),
    ("PATCH", re.compile(r"^/repos/[^/]+/[^/]+/issues/\d+$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/issues/\d+/comments$")),
    ("POST", re.compile(r"^/repos/[^/]+/[^/]+/issues/\d+/comments$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/issues/\d+/labels$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/issues/\d+/sub_issues$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/issues/\d+/parent$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/issues/\d+/dependencies/(?:blocked_by|blocking)$")),
    ("DELETE", re.compile(r"^/repos/[^/]+/[^/]+/issues/\d+/sub_issue$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/labels$")),
    ("POST", re.compile(r"^/repos/[^/]+/[^/]+/labels$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/rules/branches/[^/]+$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/branches/[^/]+/protection$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/actions/runs$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/actions/runs/\d+$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/actions/runs/\d+/jobs$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/actions/jobs/\d+/logs$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/actions/workflows$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/commits/[^/]+/check-runs$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/commits/[^/]+/status$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/commits/[^/]+/pulls$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/commits/[^/]+/branches-where-head$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/compare/[A-Za-z0-9._/-]+\.\.\.[A-Za-z0-9._/-]+$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/pulls$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/pulls/\d+$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/security-advisories$")),
    ("POST", re.compile(r"^/repos/[^/]+/[^/]+/security-advisories$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/contents/(?:\.github\/)?SECURITY\.md$")),
    ("GET", re.compile(r"^/repos/[^/]+/[^/]+/contents/docs/SECURITY\.md$")),
)

TOKEN_RULES: Tuple[Tuple[str, "re.Pattern[str]"], ...] = (
    (
        "authorization-header",
        re.compile(
            r"(?i)\bAuthorization\s*:\s*(?:Bearer|Basic|Token)\s+[A-Za-z0-9._~+/=-]{8,}"
        ),
    ),
    (
        "bearer-token",
        re.compile(r"(?i)\bBearer\s+[A-Za-z0-9._~+/=-]{16,}"),
    ),
    (
        "github-token",
        re.compile(r"\b(?:ghp_|gho_|ghu_|ghs_|github_pat_)[A-Za-z0-9_]{20,}"),
    ),
    ("aws-key", re.compile(r"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b")),
    ("slack-token", re.compile(r"\bxox[abprscde]-[A-Za-z0-9-]{10,}\b")),
    ("openai-key", re.compile(r"\bsk-[A-Za-z0-9_-]{20,}\b")),
    (
        "jwt",
        re.compile(r"\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b"),
    ),
    (
        "private-key",
        re.compile(
            r"-----BEGIN [A-Z ]*PRIVATE KEY-----.*?-----END [A-Z ]*PRIVATE KEY-----",
            re.DOTALL,
        ),
    ),
)
CREDENTIAL_RE = re.compile(
    r"(?i)\b([A-Za-z0-9_.-]*(?:password|passwd|pwd|pass|secret|token|api[-_]?key"
    r"|access[-_]?key|private[-_]?key)[A-Za-z0-9_.-]*)(\s*[\"']?\s*[:=]\s*)"
    r"(\"(?:[^\"\\\n]|\\.)*\"|'(?:[^'\\\n]|\\.)*'|[^\s,;\"']+)"
)
EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
HIGH_ENTROPY_RE = re.compile(r"[A-Za-z0-9+/=_-]{32,}")
URL_RE = re.compile(r"https?://\S+")
PATH_RE = re.compile(r"(?<![\w:/])/(?:[A-Za-z0-9._-]+/)+[A-Za-z0-9._-]*")
ANSI_RE = re.compile(
    r"\x1b(?:\[[0-?]*[ -/]*[@-~]|\][^\x07\x1b]*(?:\x07|\x1b\\)|[@-Z\\-_])"
)
CONTROL_RE = re.compile(
    r"[\x00-\x08\x0b-\x1f\x7f-\x9f"
    r"\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e"
    r"\u2060-\u2064\u2066-\u206f\ufeff]"
)
FILE_URL_RE = re.compile(r"file://(/(?:[A-Za-z0-9._-]+/)*[A-Za-z0-9._-]*)")
UUID_RE = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
FINGERPRINT_RE = re.compile(r"<!--\s*codeops:fp=(v1:[0-9a-f]{16})\s*-->")
DUPLICATE_RE = re.compile(r"Duplicate of #(\d+)", re.IGNORECASE)
REMOTE_CREDENTIAL_RE = re.compile(r"(?P<scheme>https?://)(?P<user>[^/@\s]+)@")
GH_ERROR_STATUS_RE = re.compile(r"HTTP\s+(\d{3})")
VERSION_RE = re.compile(r"(\d+)\.(\d+)\.(\d+)")


class RepoError(Exception):
    """A command failure carrying the closed error code and the process exit code."""

    def __init__(
        self,
        code: str,
        message: str,
        exit_code: int = EXIT_ERROR,
        warnings: Optional[Iterable[str]] = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.exit_code = exit_code
        self.warnings = list(warnings or ())


@dataclass
class Settings:
    """Resolved process settings shared by every command."""

    root: Path
    test_clock: bool = False
    call_timeout: float = DEFAULT_CALL_TIMEOUT
    backoffs: Tuple[float, ...] = RATE_LIMIT_BACKOFFS
    #: Bare host override for a read-only discovery command; never written.
    host: Optional[str] = None
    #: Issue-remote override for a read-only discovery command; never written.
    remote: Optional[str] = None
    #: Drop the `repo` section before validation and manual checks.
    ignore_repo_config: bool = False

    @classmethod
    def build(cls, root: Path, test_clock: bool) -> "Settings":
        """Build settings for one run, honoring the hidden test clock when enabled."""
        if not test_clock:
            return cls(root=root)
        raw = os.environ.get("CODEOPS_REPO_TEST_TIMEOUT", "0.5")
        try:
            timeout = float(raw)
        except ValueError:
            timeout = 0.5
        timeout = max(0.1, min(5.0, timeout))
        return cls(root=root, test_clock=True, call_timeout=timeout, backoffs=(0.02, 0.05))

    def sleep(self, seconds: float) -> None:
        """Sleep for a backoff interval, which the test clock keeps very short."""
        if seconds > 0:
            time.sleep(seconds)


def _session_temp_root() -> Optional[str]:
    """Return the configured session temp root, or None for the OS default."""
    configured = os.environ.get("CODEOPS_TMPDIR")
    if configured and Path(configured).is_dir():
        return configured
    return None


@dataclass
class Context:
    """Detected provider, repositories, configuration, and diagnostics."""

    settings: Settings
    provider: Optional[str] = None
    host: Optional[str] = None
    issue_repository: Optional[str] = None
    push_repository: Optional[str] = None
    issue_remote: Optional[str] = None
    push_remote: Optional[str] = None
    branch: Optional[str] = None
    visibility: Optional[str] = None
    cli_path: Optional[str] = None
    cli_version: Optional[str] = None
    signed_in: bool = False
    config: Optional[Dict[str, Any]] = None
    config_error: Optional[str] = None
    config_present: bool = False
    #: Remote names with a structured host and repository, never a raw URL.
    remotes: List[Dict[str, Optional[str]]] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)
    #: Cached authenticated login read once per run.
    account_login: Optional[str] = None
    #: Cached issue-repository default branch read once per run.
    issue_default_branch: Optional[str] = None

    @property
    def repo_config(self) -> Dict[str, Any]:
        """Return the `repo` configuration section, or an empty mapping."""
        if isinstance(self.config, dict):
            section = self.config.get("repo")
            if isinstance(section, dict):
                return section
        return {}

    @property
    def labels_config(self) -> Dict[str, Any]:
        """Return the configured label mapping, or an empty mapping."""
        labels = self.repo_config.get("labels")
        return labels if isinstance(labels, dict) else {}

    @property
    def pin(self) -> Optional[str]:
        """Return the `host/owner/repo` target used by provider subcommands."""
        if self.host and self.issue_repository:
            return f"{self.host}/{self.issue_repository}"
        return None


def strip_credentials(text: str) -> str:
    """Remove user information from HTTP URLs so a token never reaches output."""
    return REMOTE_CREDENTIAL_RE.sub(lambda match: match.group("scheme") + "***@", text)


def redact_tokens(text: str) -> str:
    """Remove URL userinfo and known token shapes from one output string.

    Remote identity errors and provider diagnostics can quote user-supplied
    text. Redacting the final envelope keeps a pasted token out of transcripts
    and logs even when the token sits in a value rather than a URL.
    """
    redacted = strip_credentials(text)
    for label, pattern in TOKEN_RULES:
        redacted = pattern.sub(f"[redacted {label}]", redacted)
    return redacted


def _pointer_escape(key: str) -> str:
    """Escape one JSON Pointer reference token."""
    return key.replace("~", "~0").replace("/", "~1")


def _entropy(text: str) -> float:
    """Return the Shannon entropy of a string in bits per character."""
    if not text:
        return 0.0
    counts = {}
    for character in text:
        counts[character] = counts.get(character, 0) + 1
    total = float(len(text))
    return -sum((count / total) * math.log2(count / total) for count in counts.values())


def _is_entropy_exempt(candidate: str) -> bool:
    """Tell whether a high-length string is a digest, identifier, URL, or fixture."""
    if UUID_RE.match(candidate):
        return True
    if FINGERPRINT_RE.search(candidate):
        return True
    if candidate.endswith("=") and len(candidate) % 4 == 0:
        return True
    if all(character in "0123456789abcdefABCDEF" for character in candidate):
        return len(candidate) in (32, 40, 64)
    return False


def _rewrite_path(path: str, root: Path) -> str:
    """Rewrite an absolute path to a repository-relative or home-relative form."""
    segments = [segment for segment in path.split("/") if segment]
    for index in range(1, len(segments)):
        candidate = "/".join(segments[index:])
        if candidate and (root / candidate).exists():
            return candidate
    parts = path.split("/")
    if len(parts) > 2 and parts[1] in ("home", "Users"):
        return "~/" + "/".join(parts[3:])
    return "~/" + (segments[-1] if segments else "")


def scrub_text(text: str, root: Path, pointer: str = "") -> Tuple[str, List[Dict[str, str]]]:
    """Redact credentials and rewrite paths in one string.

    Each match's location is reported against the original input, even though
    later rules run on already-mutated text. A sorted edit map stores the
    current end and cumulative shift of every prior replacement, so a match is
    mapped back with one binary search instead of a full scan.

    Args:
        text: The text to inspect.
        root: Repository root used to rewrite absolute paths.
        pointer: JSON Pointer of the string inside its payload.

    Returns:
        The scrubbed text and the ordered match descriptions (type, action, location).
    """
    matches: List[Dict[str, str]] = []
    edits: List[Tuple[int, int, int]] = []
    ends: List[int] = []
    shifts: List[int] = []

    def rebuild_map() -> None:
        """Rebuild the ordered current-end and cumulative-shift arrays.

        A later rule can replace text that contains an earlier rule's match
        (for example a token inside a quoted credential). The outer replacement
        subsumes the nested edit, so nested or overlapping edits are dropped
        before the arrays are built; otherwise the end positions would not be
        monotonic and the binary search would map offsets wrongly.
        """
        nonlocal ends, shifts
        ordered = sorted(edits, key=lambda edit: (edit[0], -edit[1]))
        kept: List[Tuple[int, int, int]] = []
        for edit in ordered:
            if kept and edit[0] < kept[-1][1]:
                continue
            kept.append(edit)
        edits[:] = kept
        ends = []
        shifts = []
        shift = 0
        for original_start, original_end, new_length in edits:
            current_end = original_start + shift + new_length
            shift += new_length - (original_end - original_start)
            ends.append(current_end)
            shifts.append(shift)

    def to_original(position: int, end_map: List[int], shift_map: List[int]) -> int:
        """Map a position in the current text back to the original string."""
        count = bisect.bisect_right(end_map, position)
        shift = shift_map[count - 1] if count else 0
        return position - shift

    def apply_rule(
        pattern: "re.Pattern[str]",
        callback: Callable[["re.Match[str]", List[int], List[int]], str],
    ) -> None:
        nonlocal text
        end_map = list(ends)
        shift_map = list(shifts)
        new_edits: List[Tuple[int, int, int]] = []

        def wrapped(match: "re.Match[str]") -> str:
            replacement = callback(match, end_map, shift_map)
            if replacement != match.group(0):
                new_edits.append(
                    (
                        to_original(match.start(), end_map, shift_map),
                        to_original(match.end(), end_map, shift_map),
                        len(replacement),
                    )
                )
            return replacement

        updated = pattern.sub(wrapped, text)
        edits.extend(new_edits)
        rebuild_map()
        text = updated

    def record(kind: str, action: str, start: int, end: int) -> None:
        matches.append(
            {
                "type": kind,
                "action": action,
                "location": f"{pointer}:{start}-{end}",
            }
        )

    def redact(
        match: "re.Match[str]", end_map: List[int], shift_map: List[int], kind: str
    ) -> str:
        record(
            kind,
            "redacted",
            to_original(match.start(), end_map, shift_map),
            to_original(match.end(), end_map, shift_map),
        )
        return f"[REDACTED:{kind}]"

    def strip_url_userinfo(
        match: "re.Match[str]", end_map: List[int], shift_map: List[int]
    ) -> str:
        record(
            "credential",
            "redacted",
            to_original(match.start("user"), end_map, shift_map),
            to_original(match.end("user"), end_map, shift_map),
        )
        return match.group("scheme") + "***@"

    apply_rule(REMOTE_CREDENTIAL_RE, strip_url_userinfo)
    for kind, pattern in TOKEN_RULES:
        apply_rule(
            pattern,
            lambda match, end_map, shift_map, kind=kind: redact(match, end_map, shift_map, kind),
        )

    def replace_credential(
        match: "re.Match[str]", end_map: List[int], shift_map: List[int]
    ) -> str:
        value = match.group(3)
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            replacement = value[0] + "[REDACTED:credential]" + value[-1]
        else:
            replacement = "[REDACTED:credential]"
        record(
            "credential",
            "redacted",
            to_original(match.start(3), end_map, shift_map),
            to_original(match.end(3), end_map, shift_map),
        )
        return match.group(1) + match.group(2) + replacement

    apply_rule(CREDENTIAL_RE, replace_credential)

    url_spans = [match.span() for match in URL_RE.finditer(text)]

    def replace_entropy(
        match: "re.Match[str]", end_map: List[int], shift_map: List[int]
    ) -> str:
        candidate = match.group(0)
        inside_url = any(
            start <= match.start() and match.end() <= end for start, end in url_spans
        )
        if (
            inside_url
            or _is_entropy_exempt(candidate)
            or _entropy(candidate) < ENTROPY_BITS_PER_CHAR
        ):
            return candidate
        record(
            "high-entropy",
            "redacted",
            to_original(match.start(), end_map, shift_map),
            to_original(match.end(), end_map, shift_map),
        )
        return "[REDACTED:high-entropy]"

    apply_rule(HIGH_ENTROPY_RE, replace_entropy)

    def replace_email(
        match: "re.Match[str]", end_map: List[int], shift_map: List[int]
    ) -> str:
        record(
            "email",
            "redacted",
            to_original(match.start(), end_map, shift_map),
            to_original(match.end(), end_map, shift_map),
        )
        return "[REDACTED:email]"

    apply_rule(EMAIL_RE, replace_email)

    def replace_path(
        match: "re.Match[str]", end_map: List[int], shift_map: List[int]
    ) -> str:
        rewritten = _rewrite_path(match.group(0), root)
        record(
            "path",
            "rewritten",
            to_original(match.start(), end_map, shift_map),
            to_original(match.end(), end_map, shift_map),
        )
        return rewritten

    apply_rule(PATH_RE, replace_path)

    def replace_file_url(
        match: "re.Match[str]", end_map: List[int], shift_map: List[int]
    ) -> str:
        rewritten = _rewrite_path(match.group(1), root)
        record(
            "path",
            "rewritten",
            to_original(match.start(), end_map, shift_map),
            to_original(match.end(), end_map, shift_map),
        )
        return "file://" + rewritten

    apply_rule(FILE_URL_RE, replace_file_url)
    return text, matches


def scrub_value(
    value: Any, root: Path, pointer: str = "", depth: int = 0
) -> Tuple[Any, List[Dict[str, str]]]:
    """Scrub every string in a JSON value, returning the new value and its matches."""
    if depth > MAX_SCRUB_DEPTH:
        raise RepoError("invalid-input", f"payload nesting exceeds {MAX_SCRUB_DEPTH} levels")
    if isinstance(value, str):
        return scrub_text(value, root, pointer)
    if isinstance(value, dict):
        result: Dict[str, Any] = {}
        matches: List[Dict[str, str]] = []
        for key, item in value.items():
            child, found = scrub_value(item, root, f"{pointer}/{_pointer_escape(str(key))}", depth + 1)
            result[key] = child
            matches.extend(found)
        return result, matches
    if isinstance(value, list):
        items: List[Any] = []
        matches = []
        for index, item in enumerate(value):
            child, found = scrub_value(item, root, f"{pointer}/{index}", depth + 1)
            items.append(child)
            matches.extend(found)
        return items, matches
    return value, []


def normalize_title(title: str) -> str:
    """Normalize a title for the fingerprint and for local search matching.

    Unicode letters and digits are kept, so a title written in a non-Latin
    script still produces a distinct identity instead of collapsing to empty.
    """
    return re.sub(r"[\W_]+", " ", title.casefold()).strip()


def fingerprint(kind: str, title: str, path: str) -> str:
    """Return the stable `v1` fingerprint for an issue identity."""
    identity = kind + "\n" + normalize_title(title) + "\n" + (path or "-")
    digest = hashlib.sha256(identity.encode("utf-8")).hexdigest()[:16]
    return "v1:" + digest


def fingerprint_line(value: str) -> str:
    """Render the hidden last body line that carries a fingerprint."""
    return f"<!-- codeops:fp={value} -->"


def body_with_fingerprint(body: str, value: str) -> str:
    """Strip any existing fingerprint line and append exactly one."""
    kept = [line for line in body.splitlines() if not FINGERPRINT_RE.fullmatch(line.strip())]
    cleaned = "\n".join(kept).rstrip()
    marker = fingerprint_line(value)
    return f"{cleaned}\n\n{marker}" if cleaned else marker


#: Provider subcommand options that consume the following argument as a value.
_GH_VALUE_OPTIONS = frozenset(
    {
        "--title",
        "--body",
        "--body-file",
        "--label",
        "--reason",
        "--duplicate-of",
        "--add-label",
        "--remove-label",
        "--add-sub-issue",
        "--remove-sub-issue",
        "--base",
        "--head",
        "--description",
        "--color",
        "--name",
    }
)


def _has_repo_option(args: List[str]) -> bool:
    """Tell whether provider arguments already carry a repository option.

    Values of value-taking options are skipped so a title or label equal to
    ``--repo`` or ``-R`` never suppresses the repository pin.
    """
    index = 0
    while index < len(args):
        item = args[index]
        if item in ("--repo", "-R"):
            return True
        if item in _GH_VALUE_OPTIONS:
            index += 2
            continue
        index += 1
    return False


class Runner:
    """Run `gh` and `git` with argument lists, timeouts, retries, and error mapping."""

    def __init__(self, settings: Settings, context: Optional[Context] = None) -> None:
        self.settings = settings
        self.context = context

    def git(self, args: List[str]) -> str:
        """Run one read-only Git command and return its standard output."""
        completed = self._run(["git", *args], mutation=False)
        return completed.stdout or ""

    def gh(
        self,
        args: List[str],
        *,
        mutation: bool = False,
        input_text: Optional[str] = None,
    ) -> str:
        """Run one provider CLI command and return its standard output."""
        return self._run(self._gh_command(args), mutation=mutation, input_text=input_text).stdout or ""

    def api(
        self,
        method: str,
        path: str,
        *,
        params: Optional[Dict[str, Any]] = None,
        body: Optional[Any] = None,
        mutation: bool = False,
    ) -> Any:
        """Call one allowlisted provider API path and decode its JSON response."""
        self._check_allowlist(method, path)
        query = ""
        if params:
            pairs = [(key, str(value)) for key, value in sorted(params.items()) if value is not None]
            if pairs:
                query = "?" + urllib.parse.urlencode(pairs)
        args = ["api", path + query, "--method", method]
        if self.context and self.context.host:
            args.extend(["--hostname", self.context.host])
        input_text = None
        if body is not None:
            args.extend(["--input", "-"])
            input_text = json.dumps(body)
        output = self.gh(args, mutation=mutation, input_text=input_text)
        if not output.strip():
            return None
        try:
            return json.loads(output)
        except ValueError as error:
            raise RepoError("cli-error", f"malformed provider response: {error}")

    def api_raw(self, path: str) -> bytes:
        """Fetch one allowlisted GET path as raw bytes, for log downloads.

        Newer `gh` builds refuse to print a response that contains terminal
        escape sequences, which CI logs routinely do. The caller strips every
        escape sequence before the text is used, so the read opts in only when
        the CLI asks for it; an older CLI without the flag is never sent it.
        """
        self._check_allowlist("GET", path)
        command = ["gh", "api", path, "--method", "GET"]
        if self.context and self.context.host:
            command.extend(["--hostname", self.context.host])
        try:
            completed = self._run(command, mutation=False, binary=True)
        except RepoError as error:
            if "--allow-escape-sequences" not in error.message:
                raise
            completed = self._run(
                [*command, "--allow-escape-sequences"], mutation=False, binary=True
            )
        return completed.stdout or b""

    def _gh_command(self, args: List[str]) -> List[str]:
        """Prefix a provider subcommand with the pinned repository target."""
        command = ["gh", *args]
        if (
            self.context
            and self.context.pin
            and args
            and args[0] not in ("api", "auth")
            and not _has_repo_option(args)
        ):
            command = ["gh", args[0], *args[1:], "-R", self.context.pin]
        return command

    def _run(
        self,
        command: List[str],
        *,
        mutation: bool,
        input_text: Optional[str] = None,
        binary: bool = False,
    ) -> "subprocess.CompletedProcess[Any]":
        """Execute one argument list with the timeout, retry, and error policy."""
        attempt = 0
        while True:
            options: Dict[str, Any] = {
                "cwd": str(self.settings.root),
                "input": input_text,
                "stdin": subprocess.DEVNULL if input_text is None else None,
                "capture_output": True,
                "timeout": self.settings.call_timeout,
                "check": False,
                "shell": False,
            }
            if binary:
                options["text"] = False
            else:
                options["text"] = True
                options["encoding"] = "utf-8"
                options["errors"] = "replace"
            try:
                completed = subprocess.run(command, **options)
            except subprocess.TimeoutExpired:
                if mutation:
                    raise RepoError(
                        "timeout-unknown",
                        "the mutation timed out with an unknown outcome; re-read before retrying",
                        EXIT_UNKNOWN,
                    )
                raise RepoError("cli-error", "the provider command timed out")
            if completed.returncode == 0:
                return completed
            stderr = completed.stderr or (b"" if binary else "")
            if binary:
                stderr = stderr.decode("utf-8", "replace")
            if _is_rate_limit(stderr, completed.returncode) and attempt < len(self.settings.backoffs):
                self.settings.sleep(self.settings.backoffs[attempt])
                attempt += 1
                continue
            raise _map_failure(stderr, completed.returncode)

    def _check_allowlist(self, method: str, path: str) -> None:
        """Reject any API method or path outside the internal allowlist."""
        if any(segment in (".", "..") for segment in path.split("/")):
            raise RepoError("invalid-input", "API path contains a dot segment")
        for allowed_method, pattern in API_TEMPLATES:
            if allowed_method == method and pattern.match(path):
                return
        raise RepoError("invalid-input", f"API path is not allowlisted: {method} {path}")


def _is_rate_limit(stderr: str, returncode: int) -> bool:
    """Tell whether a failed provider call is a rate limit rather than a denial."""
    text = stderr.lower()
    if returncode == 0:
        return False
    status = GH_ERROR_STATUS_RE.search(stderr)
    code = int(status.group(1)) if status else None
    if code == 429:
        return True
    if code == 403:
        return "rate limit" in text or "abuse" in text
    return "rate limit" in text and "saml" not in text


def _map_failure(stderr: str, returncode: int) -> RepoError:
    """Map a failed provider call to one closed error code."""
    message = strip_credentials(stderr.strip().splitlines()[0] if stderr.strip() else "provider command failed")
    status = GH_ERROR_STATUS_RE.search(stderr)
    code = int(status.group(1)) if status else None
    lowered = stderr.lower()
    if returncode == 4 or code == 401 or "not logged" in lowered or "authentication" in lowered:
        return RepoError("not-authenticated", message, EXIT_SKIPPED)
    if _is_rate_limit(stderr, returncode):
        return RepoError("rate-limited", message)
    if code == 403 or "forbidden" in lowered or "saml" in lowered:
        return RepoError("permission-denied", message)
    if code == 404 or "not found" in lowered:
        return RepoError("not-found", message)
    if code == 422 or "unprocessable" in lowered:
        return RepoError("invalid-input", message)
    return RepoError("cli-error", message)


def load_config(root: Path) -> Tuple[Optional[Dict[str, Any]], Optional[str], bool]:
    """Read the project configuration, returning `(config, error, present)`."""
    path = root / "codeops" / "codeops.json"
    if not path.is_file():
        return None, "config-missing: codeops/codeops.json not found", False
    try:
        raw = path.read_text(encoding="utf-8")
        config = json.loads(raw)
    except (OSError, ValueError) as error:
        return None, f"invalid config: {error}", True
    if not isinstance(config, dict):
        return None, "invalid config: the top-level value must be an object", True
    return config, None, True


def _schema_path() -> Path:
    """Return the committed configuration schema next to the scripts directory."""
    return Path(__file__).resolve().parent.parent / "schemas" / "codeops-config.schema.json"


def validate_config(config: Dict[str, Any]) -> List[str]:
    """Validate the closed configuration subset against the committed schema.

    Besides the schema keywords, the label mapping is checked semantically:
    the five kind and provenance labels must be pairwise distinct, otherwise a
    later label lookup would be ambiguous. The rule lives here so the config
    helper and the provider adapter agree.
    """
    try:
        schema = json.loads(_schema_path().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return ["schema: the committed configuration schema could not be read"]
    errors = _validate_schema(config, schema, "")
    repo = config.get("repo") if isinstance(config, dict) else None
    labels = repo.get("labels") if isinstance(repo, dict) else None
    if isinstance(labels, dict):
        values = [value for value in labels.values() if isinstance(value, str)]
        if len(values) != len(set(values)):
            errors.append("/repo/labels: label values must be distinct")
    return errors


def _validate_schema(value: Any, schema: Dict[str, Any], path: str) -> List[str]:
    """Validate one value against the supported JSON Schema keywords.

    The keyword set is closed: an unknown keyword is an error, so a schema edit
    cannot silently outrun this validator. Metadata keywords are ignored at any
    depth because they describe the document rather than the value.
    """
    errors: List[str] = []
    label = path or "(root)"
    for keyword in schema:
        if keyword not in SCHEMA_KEYWORDS and keyword not in SCHEMA_METADATA_KEYWORDS:
            errors.append(f"{label}: schema: unsupported keyword {keyword}")
    expected = schema.get("type")
    if expected is not None and (not isinstance(expected, str) or expected not in SCHEMA_TYPES):
        errors.append(f"{label}: schema: unsupported type {expected}")
    elif expected and not _matches_type(value, expected):
        return [f"{label}: expected {expected}"]
    if "const" in schema and not _same_json_value(value, schema["const"]):
        errors.append(f"{label}: expected {schema['const']!r}")
    if "enum" in schema and not any(_same_json_value(value, item) for item in schema["enum"]):
        errors.append(f"{label}: invalid value {value!r}")
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        minimum = schema.get("minimum")
        if minimum is not None and value < minimum:
            errors.append(f"{label}: must be at least {minimum}")
    if isinstance(value, str) and "minLength" in schema and len(value) < schema["minLength"]:
        errors.append(f"{label}: must be at least {schema['minLength']} characters")
    if isinstance(value, str) and "maxLength" in schema and len(value) > schema["maxLength"]:
        errors.append(f"{label}: must be at most {schema['maxLength']} characters")
    if isinstance(value, str) and "pattern" in schema:
        try:
            matched = re.search(schema["pattern"], value) is not None
        except re.error:
            errors.append(f"{label}: schema: invalid pattern")
        else:
            if not matched:
                errors.append(f"{label}: must match {schema['pattern']}")
    if isinstance(value, dict):
        properties = schema.get("properties", {})
        required = schema.get("required", [])
        for key in required:
            if key not in value:
                errors.append(f"{path}/{key}: is required")
        additional = schema.get("additionalProperties", True)
        for key, item in value.items():
            child_path = f"{path}/{_pointer_escape(str(key))}"
            if key in properties:
                errors.extend(_validate_schema(item, properties[key], child_path))
            elif additional is False:
                errors.append(f"{child_path}: unknown property")
            elif isinstance(additional, dict):
                errors.extend(_validate_schema(item, additional, child_path))
    return errors


def _same_json_value(left: Any, right: Any) -> bool:
    """Compare two JSON values without treating a boolean as an integer."""
    return type(left) is type(right) and left == right


def _matches_type(value: Any, expected: str) -> bool:
    """Return whether a JSON value matches one schema type name."""
    if expected == "object":
        return isinstance(value, dict)
    if expected == "array":
        return isinstance(value, list)
    if expected == "string":
        return isinstance(value, str)
    if expected == "integer":
        return isinstance(value, int) and not isinstance(value, bool)
    if expected == "number":
        return isinstance(value, (int, float)) and not isinstance(value, bool)
    if expected == "boolean":
        return isinstance(value, bool)
    if expected == "null":
        return value is None
    return False


def normalize_host(host: Optional[str]) -> Optional[str]:
    """Return a lowercased host with `www.github.com` folded to `github.com`.

    Hostnames are case-insensitive, and the provider treats the `www` spelling
    as the same GitHub identity, so diagnostics, consent keys, and `--host`
    checks all use one spelling.
    """
    if not host:
        return host
    normalized = host.strip().lower()
    if normalized == "www.github.com":
        return "github.com"
    return normalized


def is_azure_host(host: Optional[str]) -> bool:
    """Return whether a host belongs to a known Azure DevOps endpoint."""
    if not host:
        return False
    return host in ("dev.azure.com", "ssh.dev.azure.com") or host.endswith(".visualstudio.com")


def summarize_remotes(remotes: Dict[str, str]) -> List[Dict[str, Optional[str]]]:
    """Return remote names with a structured host and repository, never a URL.

    The issue-remote choice and the per-user consent key both need a stable
    `host` plus `owner/name` identity. Raw remote URLs can embed credentials, so
    they never leave this function.
    """
    summaries: List[Dict[str, Optional[str]]] = []
    for name in sorted(remotes):
        _, host, owner, repo_name = parse_remote(remotes[name])
        summaries.append(
            {
                "name": name,
                "host": host,
                "repository": f"{owner}/{repo_name}" if owner and repo_name else None,
            }
        )
    return summaries


def parse_remote(url: str) -> Tuple[Optional[str], Optional[str], Optional[str], Optional[str]]:
    """Parse a remote URL into `(provider, host, owner, name)`.

    Unknown hosts return no provider but still expose the host and repository
    path so diagnostics and reference rendering stay useful.
    """
    cleaned = strip_credentials(url.strip())
    host = None
    path = ""
    if cleaned.startswith("git@"):
        host, _, path = cleaned[4:].partition(":")
    elif "://" in cleaned:
        try:
            parsed = urllib.parse.urlparse(cleaned)
            host = parsed.hostname
            path = parsed.path.lstrip("/")
        except ValueError:
            # A malformed URL (for example a bad IPv6 literal) is treated as an
            # unparseable remote, not as a process-wide failure.
            return None, None, None, None
    elif ":" in cleaned:
        # A scheme-less remote can still carry userinfo. Split at the last '@'
        # in the host part so a pasted token never becomes a host or path.
        head, _, tail = cleaned.partition(":")
        host = head.rpartition("@")[2]
        path = tail
    else:
        return None, None, None, None
    host = normalize_host(host.rpartition("@")[2])
    if not host or not HOST_PATTERN.match(host):
        return None, None, None, None
    if path.endswith(".git"):
        path = path[:-4]
    segments = [segment for segment in path.split("/") if segment]
    provider = None
    owner = None
    name = None
    if host == "github.com":
        provider = "github"
    elif host == "dev.azure.com" and "_git" in segments:
        provider = "azure"
        index = segments.index("_git")
        owner = "/".join(segments[:index])
        name = segments[index + 1] if len(segments) > index + 1 else None
    elif host.endswith(".visualstudio.com"):
        provider = "azure"
        owner = host.split(".")[0]
        name = segments[0] if segments else None
    elif host == "ssh.dev.azure.com" and segments[:1] == ["v3"]:
        provider = "azure"
        owner = segments[1] if len(segments) > 1 else None
        name = segments[-1] if len(segments) > 2 else None
    if owner is None and name is None and len(segments) >= 2:
        owner, name = segments[0], segments[1]
    if owner in (".", "..") or name in (".", ".."):
        owner, name = None, None
    if (owner and "@" in owner) or (name and "@" in name):
        owner, name = None, None
    return provider, host, owner, name


def resolve_toplevel(root: Path) -> Path:
    """Resolve and validate the repository top level for one run."""
    try:
        completed = subprocess.run(
            ["git", "rev-parse", "--show-toplevel"],
            cwd=str(root),
            text=True,
            encoding="utf-8",
            errors="replace",
            capture_output=True,
            timeout=DEFAULT_CALL_TIMEOUT,
            check=False,
            shell=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        raise RepoError("invalid-input", "the Git repository could not be resolved")
    if completed.returncode != 0 or not completed.stdout.strip():
        raise RepoError("invalid-input", "the command must run inside a Git repository")
    return Path(completed.stdout.strip()).resolve()


def _git_remotes(runner: Runner) -> Dict[str, str]:
    """Return remote name to URL for the current repository."""
    try:
        output = runner.git(["remote", "-v"])
    except RepoError as error:
        raise RepoError("invalid-input", error.message)
    remotes: Dict[str, str] = {}
    for line in output.splitlines():
        parts = line.split()
        if len(parts) >= 2 and (len(parts) == 2 or parts[2] == "(fetch)"):
            remotes.setdefault(parts[0], parts[1])
    return remotes


def _git_config(runner: Runner, key: str) -> Optional[str]:
    """Return one Git configuration value, or None when it is unset."""
    try:
        value = runner.git(["config", "--get", key]).strip()
    except RepoError:
        return None
    return value or None


def _git_branch(runner: Runner) -> Optional[str]:
    """Return the current branch name, or None when detached."""
    try:
        branch = runner.git(["rev-parse", "--abbrev-ref", "HEAD"]).strip()
    except RepoError:
        return None
    return None if branch in ("", "HEAD") else branch


def _push_default_branch(
    runner: Runner, remote: Optional[str], current: Optional[str]
) -> str:
    """Return the push remote's default branch, falling back to the current branch."""
    if remote:
        try:
            ref = runner.git(
                ["symbolic-ref", "--short", f"refs/remotes/{remote}/HEAD"]
            ).strip()
        except RepoError:
            ref = ""
        if ref.startswith(remote + "/"):
            return ref[len(remote) + 1 :]
    return current or "main"


def _repository_default_branch(
    runner: Runner, repository: str, warnings: List[str]
) -> Optional[str]:
    """Read one repository's default branch without guessing from the current branch.

    A feature-branch checkout often has no ``refs/remotes/<remote>/HEAD``. The
    API is the authoritative source for the base branch used by attribution.
    """
    try:
        raw = runner.api("GET", f"/repos/{repository}")
    except RepoError as error:
        warnings.append(
            f"the default branch of {repository} is not readable ({error.code})"
        )
        return None
    if not isinstance(raw, dict):
        warnings.append(f"the repository response for {repository} is malformed")
        return None
    branch = raw.get("default_branch")
    if not isinstance(branch, str) or not branch:
        warnings.append(f"{repository} did not report a default branch")
        return None
    return branch


def resolve_context(settings: Settings, strict_config: bool) -> Context:
    """Detect the provider, repositories, configuration, and CLI state.

    The committed configuration is one validity contract for every consumer.
    `--ignore-repo-config` drops the `repo` section before validation and
    before the manual host/provider checks, so `setup-repo` can repair a
    malformed section. A read-only command is non-strict and warns instead of
    raising for an invalid configuration.
    """
    context = Context(settings=settings)
    runner = Runner(settings)
    context.config, context.config_error, context.config_present = load_config(settings.root)
    if context.config_error and strict_config and context.config_present:
        raise RepoError("invalid-input", context.config_error)
    if context.config_error:
        context.warnings.append(context.config_error)
    if settings.ignore_repo_config and isinstance(context.config, dict):
        context.config = {key: value for key, value in context.config.items() if key != "repo"}
    if isinstance(context.config, dict):
        errors = validate_config(context.config)
        if errors:
            message = "invalid configuration: " + "; ".join(errors)
            if strict_config:
                raise RepoError("invalid-input", message)
            context.warnings.append(message)

    remotes = _git_remotes(runner)
    context.remotes = summarize_remotes(remotes)
    context.branch = _git_branch(runner)
    repo_config = context.repo_config

    configured_remote = repo_config.get("remote")
    if settings.remote is not None:
        if settings.remote not in remotes:
            raise RepoError(
                "invalid-input", f"repository remote {settings.remote!r} does not exist"
            )
        issue_remote = settings.remote
    elif isinstance(configured_remote, str) and configured_remote in remotes:
        issue_remote = configured_remote
    else:
        if configured_remote is not None:
            context.warnings.append(
                f"invalid-input: repository remote {configured_remote!r} does not exist; using the default"
            )
        issue_remote = "upstream" if "upstream" in remotes else "origin"
    if issue_remote not in remotes:
        message = "invalid-input: no issue repository remote was found"
        if strict_config:
            raise RepoError("invalid-input", message)
        context.warnings.append(message)
        return context
    context.issue_remote = issue_remote

    push_remote = None
    if context.branch:
        push_remote = _git_config(runner, f"branch.{context.branch}.pushRemote")
    push_remote = push_remote or _git_config(runner, "remote.pushDefault")
    if context.branch:
        push_remote = push_remote or _git_config(runner, f"branch.{context.branch}.remote")
    push_remote = push_remote or ("origin" if "origin" in remotes else issue_remote)
    if push_remote not in remotes:
        push_remote = issue_remote
    context.push_remote = push_remote

    provider, host, owner, name = parse_remote(remotes[issue_remote])
    _, _, push_owner, push_name = parse_remote(remotes[push_remote])
    context.host = host
    context.provider = provider
    if owner and name:
        context.issue_repository = f"{owner}/{name}"
    if push_owner and push_name:
        context.push_repository = f"{push_owner}/{push_name}"

    if settings.host is not None:
        override_host = normalize_host(settings.host)
        if not override_host or not HOST_PATTERN.match(override_host):
            raise RepoError("invalid-input", "--host must be a bare host name")
        context.host = override_host
        context.provider = "azure" if is_azure_host(override_host) else "github"
    else:
        configured_provider = repo_config.get("provider")
        configured_host = repo_config.get("host")
        if configured_provider is not None and configured_provider not in ("github", "azure"):
            message = "invalid-input: repo.provider must be github or azure"
            if strict_config:
                raise RepoError("invalid-input", message)
            context.warnings.append(message)
            configured_provider = None
        if isinstance(configured_host, str):
            configured_host = normalize_host(configured_host)
        if configured_host is not None and (
            not isinstance(configured_host, str) or not HOST_PATTERN.match(configured_host)
        ):
            message = "invalid-input: repo.host must be a bare host name"
            if strict_config:
                raise RepoError("invalid-input", message)
            context.warnings.append(message)
            configured_host = None
        if configured_provider and provider and configured_provider != provider:
            message = f"invalid-input: repo.provider {configured_provider!r} contradicts the remote"
            if strict_config:
                raise RepoError("invalid-input", message)
            context.warnings.append(message)
            configured_provider = None
        if configured_provider:
            context.provider = configured_provider
        if configured_host:
            if host and host != configured_host:
                message = f"invalid-input: repo.host {configured_host!r} contradicts the remote"
                if strict_config:
                    raise RepoError("invalid-input", message)
                context.warnings.append(message)
            else:
                context.host = configured_host

    context.cli_path = shutil.which("gh")
    if context.cli_path:
        context.cli_version = _cli_version(settings)
        context.signed_in = _signed_in(settings, context.host)
    else:
        context.warnings.append("cli-missing: gh is not on PATH")
    return context


def _cli_version(settings: Settings) -> Optional[str]:
    """Return the installed provider CLI version, or None when unreadable."""
    try:
        completed = subprocess.run(
            ["gh", "--version"],
            cwd=str(settings.root),
            text=True,
            encoding="utf-8",
            errors="replace",
            capture_output=True,
            timeout=settings.call_timeout,
            check=False,
            shell=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    match = VERSION_RE.search(completed.stdout or "")
    return match.group(0) if match else None


def _signed_in(settings: Settings, host: Optional[str]) -> bool:
    """Return whether the provider CLI reports an authenticated session."""
    command = ["gh", "auth", "status"]
    if host:
        command.extend(["--hostname", host])
    try:
        completed = subprocess.run(
            command,
            cwd=str(settings.root),
            text=True,
            encoding="utf-8",
            errors="replace",
            capture_output=True,
            timeout=settings.call_timeout,
            check=False,
            shell=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return False
    return completed.returncode == 0


def require_provider(context: Context) -> None:
    """Raise the skip error when a command cannot reach a usable provider."""
    if context.provider is None:
        raise RepoError("no-provider", "no supported hosting provider was detected", EXIT_SKIPPED)
    if context.provider == "azure":
        raise RepoError("unsupported-host", AZURE_WARNING, EXIT_SKIPPED, [AZURE_WARNING])
    if not context.issue_repository:
        raise RepoError("invalid-input", "the issue repository could not be resolved")
    if not context.cli_path:
        raise RepoError("cli-missing", "gh is not installed", EXIT_SKIPPED)
    if not context.signed_in:
        raise RepoError("not-authenticated", "the GitHub CLI is not signed in", EXIT_SKIPPED)


def require_capture(context: Context) -> None:
    """Raise the skip error when automatic capture is disabled for this repository."""
    repo = context.repo_config
    if not repo or repo.get("enabled") is not True:
        raise RepoError(
            "no-provider",
            SETUP_REPO_WARNING,
            EXIT_SKIPPED,
            [SETUP_REPO_WARNING],
        )


def _map_milestone(raw: Any) -> Optional[Dict[str, Any]]:
    """Map a provider milestone object into the neutral shape, or ``None``.

    The provider sends either an object with a numeric id and a title or
    ``null``. A partial object is treated as unavailable rather than producing
    a half-filled milestone the caller cannot reason about.
    """
    if not isinstance(raw, dict):
        return None
    number = raw.get("number")
    title = raw.get("title")
    if isinstance(number, bool) or not isinstance(number, int):
        return None
    if not isinstance(title, str):
        return None
    return {"number": number, "title": title}


def _map_issue_type(raw: Any) -> Optional[str]:
    """Return the provider's native issue type name, or ``None``.

    GitHub reports the native type as an object with a ``name`` field. A plain
    string is accepted too so a provider that flattens the field still maps
    cleanly.
    """
    if isinstance(raw, dict):
        name = raw.get("name")
        return name if isinstance(name, str) and name else None
    if isinstance(raw, str) and raw:
        return raw
    return None


def _map_sub_issues(raw: Any) -> Optional[Dict[str, int]]:
    """Map the provider's sub-issue summary, or ``None`` when it is absent.

    A missing summary means the provider did not expose the relation; it does
    not mean the issue has no children.
    """
    if not isinstance(raw, dict):
        return None
    total = raw.get("total")
    completed = raw.get("completed")
    if isinstance(total, bool) or not isinstance(total, int):
        return None
    if isinstance(completed, bool) or not isinstance(completed, int):
        return None
    return {"total": total, "completed": completed}


def _map_relation_items(
    context: Context, name: str, number: int, raw: Any
) -> Optional[List[Dict[str, Any]]]:
    """Map one relation listing to ``[{number, title}]``, or ``None``.

    ``None`` is reserved for "the provider did not expose this relation" so the
    caller never confuses unavailable data with an empty relation. A listing
    that contains an entry the adapter cannot read is treated as unavailable,
    with a warning, rather than silently dropping part of the relation.
    """
    if not isinstance(raw, list):
        return None
    items: List[Dict[str, Any]] = []
    for item in raw:
        if not isinstance(item, dict):
            context.warnings.append(
                f"the {name} relation for issue {number} contains a malformed entry"
            )
            return None
        item_number = item.get("number")
        if isinstance(item_number, bool) or not isinstance(item_number, int):
            context.warnings.append(
                f"the {name} relation for issue {number} contains a malformed entry"
            )
            return None
        items.append({"number": item_number, "title": item.get("title") or ""})
    return items


def map_issue(raw: Dict[str, Any]) -> Dict[str, Any]:
    """Map a provider issue object to the neutral issue shape.

    The projection is additive: every key that consumers already rely on keeps
    its meaning, and the newer overview fields are present on every issue. The
    relation fields default to ``None`` because a list response does not carry
    them; a detail read fills them from the dedicated endpoints.
    """
    body = raw.get("body") or ""
    association = raw.get("author_association") or "NONE"
    labels = []
    for label in raw.get("labels") or []:
        if isinstance(label, dict):
            labels.append(label.get("name", ""))
        elif isinstance(label, str):
            labels.append(label)
    assignees = [
        item.get("login", "")
        for item in raw.get("assignees") or []
        if isinstance(item, dict) and item.get("login")
    ]
    return {
        "number": raw.get("number"),
        "state": raw.get("state"),
        "stateReason": raw.get("state_reason"),
        "title": raw.get("title") or "",
        "body": body,
        "author": (raw.get("user") or {}).get("login", ""),
        "authorAssociation": association,
        "external": association not in AUTHOR_ASSOCIATIONS,
        "labels": labels,
        "url": raw.get("html_url") or "",
        "createdAt": raw.get("created_at") or "",
        "updatedAt": raw.get("updated_at") or "",
        "assignees": assignees,
        "milestone": _map_milestone(raw.get("milestone")),
        "type": _map_issue_type(raw.get("type")),
        "subIssues": _map_sub_issues(raw.get("sub_issues_summary")),
        "parent": None,
        "blockedBy": None,
        "blocking": None,
    }


def map_comment(raw: Dict[str, Any]) -> Dict[str, Any]:
    """Map a provider comment object to the neutral comment shape."""
    return {
        "id": raw.get("id"),
        "author": (raw.get("user") or {}).get("login", ""),
        "authorAssociation": raw.get("author_association") or "NONE",
        "body": raw.get("body") or "",
        "external": True,
        "createdAt": raw.get("created_at") or "",
        "url": raw.get("html_url") or "",
    }


def _load_payload(path_text: str, *, allow_any: bool = False) -> Any:
    """Load a JSON payload file and enforce the raw size bound before reading."""
    path = Path(path_text)
    try:
        size = path.stat().st_size
    except OSError as error:
        raise RepoError("invalid-input", f"payload file cannot be read: {error}")
    if size > MAX_PAYLOAD_CHARS:
        raise RepoError("invalid-input", f"payload exceeds {MAX_PAYLOAD_CHARS} characters")
    try:
        raw = path.read_text(encoding="utf-8")
    except OSError as error:
        raise RepoError("invalid-input", f"payload file cannot be read: {error}")
    if len(raw) > MAX_PAYLOAD_CHARS:
        raise RepoError("invalid-input", f"payload exceeds {MAX_PAYLOAD_CHARS} characters")
    try:
        payload = json.loads(raw)
    except ValueError as error:
        raise RepoError("invalid-input", f"payload is not valid JSON: {error}")
    if not allow_any and not isinstance(payload, dict):
        raise RepoError("invalid-input", "payload must be a JSON object")
    return payload


def _require_fields(payload: Dict[str, Any], required: Iterable[str], allowed: Iterable[str]) -> None:
    """Enforce required fields and reject unknown top-level fields."""
    allowed_set = set(allowed)
    for key in payload:
        if key not in allowed_set:
            raise RepoError("invalid-input", f"unknown payload field: {key}")
    for key in required:
        if key not in payload:
            raise RepoError("invalid-input", f"missing payload field: {key}")


def _bounded_string(payload: Dict[str, Any], key: str, limit: int, *, required: bool = True) -> str:
    """Return one bounded string field from a payload."""
    value = payload.get(key)
    if value is None:
        if required:
            raise RepoError("invalid-input", f"missing payload field: {key}")
        return ""
    if not isinstance(value, str):
        raise RepoError("invalid-input", f"payload field {key} must be a string")
    if len(value) > limit:
        raise RepoError("invalid-input", f"payload field {key} exceeds {limit} characters")
    return value


def _positive_int(value: str, label: str) -> int:
    """Parse and validate a positive numeric identifier."""
    try:
        number = int(value, 10)
    except (TypeError, ValueError):
        raise RepoError("invalid-input", f"{label} must be a positive integer")
    if number <= 0:
        raise RepoError("invalid-input", f"{label} must be a positive integer")
    return number


def list_issues(
    context: Context,
    *,
    labels: Optional[List[str]] = None,
    state: str = "all",
    page: Optional[int] = None,
    cap: int = DEFAULT_LIST_CAP,
    scan_all: bool = False,
    assignee: Optional[str] = None,
    author: Optional[str] = None,
    milestone: Optional[str] = None,
) -> Tuple[List[Dict[str, Any]], bool]:
    """Read issues through the REST listing, filtering pull requests.

    Assignee, author, and milestone are provider query parameters; they narrow
    the listing before the local cap is applied. Returns the neutral issue
    objects and whether the result was clipped.
    """
    runner = Runner(context.settings, context)
    collected: List[Dict[str, Any]] = []
    truncated = False
    current = page or 1
    pages = 1 if page else 0
    while True:
        params: Dict[str, Any] = {
            "state": state,
            "per_page": PER_PAGE,
            "page": current,
            "sort": "created",
            "direction": "desc",
        }
        if labels:
            params["labels"] = ",".join(labels)
        if assignee:
            params["assignee"] = assignee
        if author:
            params["creator"] = author
        if milestone:
            params["milestone"] = milestone
        raw = runner.api("GET", f"/repos/{context.issue_repository}/issues", params=params)
        if not isinstance(raw, list):
            raise RepoError("cli-error", "malformed issue listing")
        for item in raw:
            if not isinstance(item, dict) or "pull_request" in item:
                continue
            collected.append(item if scan_all else map_issue(item))
            if not scan_all and len(collected) > cap:
                truncated = True
                break
        if truncated:
            break
        pages += 1
        if page or len(raw) < PER_PAGE or pages * PER_PAGE >= cap:
            if len(raw) == PER_PAGE and pages * PER_PAGE >= cap:
                truncated = True
            break
        current += 1
    if len(collected) > cap:
        collected = collected[:cap]
        truncated = True
    return collected, truncated


def _lookup_by_fingerprint(context: Context, value: str) -> Optional[Dict[str, Any]]:
    """Find an issue whose body carries a fingerprint, following one duplicate hop."""
    runner = Runner(context.settings, context)
    provenance = context.labels_config.get("provenance")
    recent, _ = list_issues(context, state="all", cap=LOOKUP_CAP, scan_all=True)
    if isinstance(provenance, str) and provenance:
        try:
            labeled, _ = list_issues(
                context, labels=[provenance], state="all", cap=LOOKUP_CAP, scan_all=True
            )
        except RepoError:
            labeled = []
        seen = {item.get("number") for item in recent}
        recent.extend(item for item in labeled if item.get("number") not in seen)
    marker = fingerprint_line(value)
    for item in recent:
        body = item.get("body") or ""
        if marker in body:
            number = item.get("number")
            match = {
                "number": number,
                "state": item.get("state"),
                "stateReason": item.get("state_reason"),
            }
            duplicate = DUPLICATE_RE.search(body)
            if duplicate is None:
                try:
                    comments = _all_comments(context, number, cap=FULL_COMMENT_CAP)
                except RepoError:
                    comments = []
                for comment in comments:
                    duplicate = DUPLICATE_RE.search(comment["body"])
                    if duplicate is not None:
                        break
            if duplicate is not None:
                target_number = int(duplicate.group(1))
                if target_number == number:
                    context.warnings.append(
                        f"duplicate target #{target_number} is a self-reference; stopped after one hop"
                    )
                else:
                    try:
                        target = runner.api(
                            "GET",
                            f"/repos/{context.issue_repository}/issues/{target_number}",
                        )
                    except RepoError:
                        return match
                    if isinstance(target, dict):
                        return {
                            "number": target.get("number"),
                            "state": target.get("state"),
                            "stateReason": target.get("state_reason"),
                        }
            return match
    return None


def _issue_by_number(context: Context, number: int) -> Dict[str, Any]:
    """Read one issue or raise the mapped error for a missing or pull-request number."""
    runner = Runner(context.settings, context)
    raw = runner.api("GET", f"/repos/{context.issue_repository}/issues/{number}")
    if not isinstance(raw, dict):
        raise RepoError("cli-error", "malformed issue response")
    if "pull_request" in raw:
        raise RepoError("invalid-input", f"#{number} is a pull request, not an issue")
    return raw


def _account_login(context: Context) -> str:
    """Return the authenticated provider login, caching the one provider read."""
    if context.account_login:
        return context.account_login
    runner = Runner(context.settings, context)
    raw = runner.api("GET", "/user")
    if not isinstance(raw, dict):
        raise RepoError("cli-error", "malformed provider response: /user")
    login = raw.get("login")
    if not isinstance(login, str) or not login.strip():
        raise RepoError(
            "invalid-input", "account: the provider user response has no login"
        )
    context.account_login = login.strip()
    return context.account_login


def _resolve_push_target(context: Context, branch: Optional[str]) -> Tuple[str, str]:
    """Resolve a branch's push remote and repository in Git configuration order.

    The order matches `resolve_context` and Git's own precedence:
    `branch.<name>.pushRemote`, then `remote.pushDefault`, then
    `branch.<name>.remote`, then the origin/issue-remote fallback. The
    context's own `branch` and current-branch resolution are left unchanged.
    """
    runner = Runner(context.settings, context)
    remotes = _git_remotes(runner)
    selected = branch if branch is not None else context.branch
    push_remote: Optional[str] = None
    if selected:
        push_remote = _git_config(runner, f"branch.{selected}.pushRemote")
    push_remote = push_remote or _git_config(runner, "remote.pushDefault")
    if selected:
        push_remote = push_remote or _git_config(runner, f"branch.{selected}.remote")
    fallback = "origin" if "origin" in remotes else context.issue_remote
    push_remote = push_remote or fallback
    if push_remote not in remotes:
        push_remote = context.issue_remote or fallback
    repository = None
    if isinstance(push_remote, str) and push_remote in remotes:
        _, _, owner, name = parse_remote(remotes[push_remote])
        if owner and name:
            repository = f"{owner}/{name}"
    return push_remote or "", repository or ""


def command_detect(
    context: Context, strict: bool = False, branch: Optional[str] = None
) -> Dict[str, Any]:
    """Return the provider, repositories, visibility, CLI, and sign-in report."""
    runner = Runner(context.settings, context)
    selected_branch = context.branch
    if branch is not None:
        selected_branch = _validate_ref(branch, "branch")
    if strict:
        require_provider(context)
    if context.provider == "azure":
        context.warnings.append(AZURE_WARNING)
    elif context.provider is None:
        context.warnings.append("no-provider: no supported hosting provider was detected")
    default_branch: Optional[str] = None
    if context.provider == "github" and context.issue_repository and context.signed_in:
        try:
            metadata = runner.api("GET", f"/repos/{context.issue_repository}")
        except RepoError as error:
            if strict:
                raise
            context.warnings.append(f"{error.code}: {error.message}")
        else:
            if not isinstance(metadata, dict):
                if strict:
                    raise RepoError("cli-error", "malformed repository metadata response")
                context.warnings.append("cli-error: malformed repository metadata response")
            else:
                context.visibility = metadata.get("visibility")
                candidate = metadata.get("default_branch")
                if isinstance(candidate, str) and candidate.strip():
                    default_branch = candidate.strip()
                    context.issue_default_branch = default_branch
                else:
                    message = (
                        "default-branch: the issue repository metadata has no default branch"
                    )
                    if strict:
                        raise RepoError("invalid-input", message)
                    context.warnings.append(message)
        try:
            _account_login(context)
        except RepoError as error:
            if strict:
                raise
            context.warnings.append(f"{error.code}: {error.message}")
    elif (
        not strict
        and context.provider == "github"
        and context.cli_path
        and not context.signed_in
    ):
        context.warnings.append("not-authenticated: the GitHub CLI is not signed in")
    push_remote, push_repository = _resolve_push_target(context, selected_branch)
    account = {"login": context.account_login} if context.account_login else None
    cli = None
    if context.cli_path:
        cli = {"path": context.cli_path, "version": context.cli_version}
    return {
        "provider": context.provider,
        "host": context.host,
        "issueRepository": context.issue_repository,
        "pushRepository": push_repository or None,
        "issueRemote": context.issue_remote,
        "remotes": context.remotes,
        "visibility": context.visibility,
        "cli": cli,
        "signedIn": context.signed_in,
        "account": account,
        "issueDefaultBranch": default_branch,
        "pushRemote": push_remote or context.push_remote,
        "branch": selected_branch,
    }


def _branch_read(context: Context, name: str, repository: str) -> Dict[str, Any]:
    """Read one branch tip from a repository, returning absence for a 404.

    The branch name is validated before the URL-encoded path segment is built,
    so a slash branch becomes one path segment without reaching unlisted API
    paths. Missing branches return ``exists: false``; other provider errors
    propagate their closed code, and malformed payloads become ``cli-error``.
    """
    validated = _validate_ref(name, "branch")
    runner = Runner(context.settings, context)
    path = f"/repos/{repository}/branches/{urllib.parse.quote(validated, safe='')}"
    try:
        raw = runner.api("GET", path)
    except RepoError as error:
        if error.code == "not-found":
            return {"repository": repository, "branch": validated, "exists": False, "sha": ""}
        raise
    if not isinstance(raw, dict):
        raise RepoError("cli-error", "malformed branch response")
    commit = raw.get("commit")
    if not isinstance(commit, dict):
        raise RepoError("cli-error", "malformed branch response")
    sha = commit.get("sha")
    if not isinstance(sha, str):
        raise RepoError("cli-error", "malformed branch response")
    try:
        sha = _validate_sha(sha)
    except RepoError:
        raise RepoError("cli-error", "malformed branch response")
    return {"repository": repository, "branch": validated, "exists": True, "sha": sha}


def command_branch_get(
    context: Context, name: str, repository: str
) -> Dict[str, Any]:
    """Read one branch from the issue repository or the branch's push repository."""
    validated = _validate_ref(name, "branch")
    if repository == "push":
        _, resolved = _resolve_push_target(context, validated)
        repo = resolved
    else:
        repo = context.issue_repository
    if not repo:
        raise RepoError("invalid-input", "the repository for the branch read is unavailable")
    return _branch_read(context, validated, repo)


def _doctor_check(name: str, status: str, detail: str) -> Dict[str, str]:
    """Build one doctor check row."""
    return {"name": name, "status": status, "detail": detail}


def command_doctor(context: Context) -> Dict[str, Any]:
    """Return the ordered health report for the repository integration."""
    checks: List[Dict[str, str]] = []
    runner = Runner(context.settings, context)
    if context.provider == "azure":
        context.warnings.append(AZURE_WARNING)
    elif context.provider is None:
        context.warnings.append("no-provider: no supported hosting provider was detected")
    checks.append(
        _doctor_check(
            "cli-present",
            "pass" if context.cli_path else "fail",
            context.cli_path or "gh is not on PATH",
        )
    )
    if not context.cli_path:
        checks.append(_doctor_check("cli-version", "fail", "gh is not installed"))
    elif context.cli_version and _version_tuple(context.cli_version) < _version_tuple(MINIMUM_GH_VERSION):
        checks.append(
            _doctor_check(
                "cli-version",
                "warn",
                f"{context.cli_version} is older than {MINIMUM_GH_VERSION}",
            )
        )
    else:
        checks.append(_doctor_check("cli-version", "pass", context.cli_version or "unknown"))
    checks.append(
        _doctor_check(
            "signed-in",
            "pass" if context.signed_in else "warn",
            "authenticated" if context.signed_in else "not authenticated",
        )
    )
    if context.provider == "github":
        checks.append(_doctor_check("provider-supported", "pass", "github"))
    elif context.provider == "azure":
        checks.append(_doctor_check("provider-supported", "warn", AZURE_WARNING))
    else:
        checks.append(_doctor_check("provider-supported", "warn", "no supported provider"))
    checks.append(
        _doctor_check(
            "issue-repository",
            "pass" if context.issue_repository else "fail",
            context.issue_repository or "unresolved",
        )
    )
    checks.append(
        _doctor_check(
            "push-repository",
            "pass" if context.push_repository else "fail",
            context.push_repository or "unresolved",
        )
    )

    metadata: Optional[Dict[str, Any]] = None
    metadata_error: Optional[RepoError] = None
    if context.provider == "github" and context.issue_repository and context.signed_in:
        try:
            raw = runner.api("GET", f"/repos/{context.issue_repository}")
            metadata = raw if isinstance(raw, dict) else None
        except RepoError as error:
            metadata_error = error
    if metadata is not None:
        checks.append(
            _doctor_check("visibility", "pass", str(metadata.get("visibility") or "unknown"))
        )
    else:
        checks.append(
            _doctor_check(
                "visibility",
                "warn",
                metadata_error.message if metadata_error else "not readable",
            )
        )
    permissions = (metadata or {}).get("permissions") or {}
    if metadata is not None:
        readable = bool(permissions.get("pull"))
        checks.append(
            _doctor_check(
                "issue-permission",
                "pass" if readable else "fail",
                "read" if readable else "no read permission",
            )
        )
        writable = any(
            bool(permissions.get(key)) for key in ("triage", "push", "maintain", "admin")
        )
        checks.append(
            _doctor_check(
                "label-write",
                "pass" if writable else "warn",
                "write" if writable else "no label write permission",
            )
        )
    else:
        checks.append(_doctor_check("issue-permission", "warn", "not readable"))
        checks.append(_doctor_check("label-write", "warn", "not readable"))

    labels = context.labels_config
    label_names = [value for value in labels.values() if isinstance(value, str) and value]
    if label_names:
        available: Optional[List[str]] = None
        label_error: Optional[RepoError] = None
        if context.provider == "github" and context.signed_in:
            try:
                available = _list_labels(context)
            except RepoError as error:
                label_error = error
        for value in label_names:
            if available is None:
                checks.append(
                    _doctor_check(
                        f"label:{value}", "warn", str(label_error) if label_error else "not checked"
                    )
                )
            elif value in available:
                checks.append(_doctor_check(f"label:{value}", "pass", "present"))
            else:
                checks.append(_doctor_check(f"label:{value}", "warn", "missing"))

    probe = None
    if context.provider == "github" and context.issue_repository and context.signed_in:
        try:
            issues = runner.api(
                "GET",
                f"/repos/{context.issue_repository}/issues",
                params={"per_page": 1, "state": "all"},
            )
            if isinstance(issues, list) and issues:
                probe = runner.api(
                    "GET",
                    f"/repos/{context.issue_repository}/issues/{issues[0].get('number')}",
                )
        except RepoError:
            probe = None
    if isinstance(probe, dict) and "sub_issues_summary" in probe:
        checks.append(_doctor_check("sub-issues", "pass", "supported"))
    else:
        checks.append(_doctor_check("sub-issues", "warn", "not probeable"))
    pin_supported = False
    if context.cli_path:
        try:
            completed = subprocess.run(
                ["gh", "issue", "pin", "--help"],
                cwd=str(context.settings.root),
                text=True,
                encoding="utf-8",
                errors="replace",
                capture_output=True,
                timeout=context.settings.call_timeout,
                check=False,
                shell=False,
            )
            pin_supported = completed.returncode == 0
        except (OSError, subprocess.TimeoutExpired):
            pin_supported = False
    checks.append(
        _doctor_check(
            "pin",
            "pass" if pin_supported else "warn",
            "supported" if pin_supported else "not probeable",
        )
    )

    branch = _push_default_branch(runner, context.push_remote, context.branch)
    if context.provider == "github" and context.issue_repository and context.signed_in:
        try:
            rules = runner.api(
                "GET",
                f"/repos/{context.issue_repository}/rules/branches/{urllib.parse.quote(branch, safe='')}",
            )
            checks.append(_doctor_check("branch-rules", "pass", f"{len(rules or [])} rule(s)"))
        except RepoError as error:
            checks.append(_doctor_check("branch-rules", "warn", f"{error.code}: {error.message}"))
    else:
        checks.append(_doctor_check("branch-rules", "warn", "not readable"))

    if not context.config_present:
        checks.append(
            _doctor_check(
                "repo-config",
                "warn",
                context.config_error or "config-missing: codeops/codeops.json not found",
            )
        )
    elif context.config_error:
        checks.append(_doctor_check("repo-config", "fail", context.config_error))
    else:
        config = dict(context.config or {})
        has_repo = "repo" in config
        errors = validate_config(config)
        if errors:
            checks.append(_doctor_check("repo-config", "fail", "; ".join(errors)))
        elif has_repo:
            section = config.get("repo")
            enabled = isinstance(section, dict) and section.get("enabled") is True
            detail = "valid" if enabled else "valid (integration disabled)"
            checks.append(_doctor_check("repo-config", "pass", detail))
        else:
            checks.append(
                _doctor_check(
                    "repo-config",
                    "warn",
                    "the repo section is absent; run setup-repo to enable integration",
                )
            )
    return {"checks": checks}


def _list_labels(context: Context) -> List[str]:
    """Return every label name in the issue repository, up to the page ceiling."""
    return [item["name"] for item in _label_objects(context) if item.get("name")]


def _version_tuple(value: str) -> Tuple[int, int, int]:
    """Parse a dotted version into a comparable tuple."""
    match = VERSION_RE.search(value)
    if not match:
        return (0, 0, 0)
    return (int(match.group(1)), int(match.group(2)), int(match.group(3)))


def command_scrub(context: Context, payload_path: str) -> Dict[str, Any]:
    """Scrub a draft payload without sending it anywhere."""
    payload = _load_payload(payload_path, allow_any=True)
    if isinstance(payload, str) and len(payload) > MAX_SCRUB_CHARS:
        raise RepoError("invalid-input", f"payload exceeds {MAX_SCRUB_CHARS} characters")
    redacted, matches = scrub_value(payload, context.settings.root)
    changed = bool(matches) or redacted != payload
    return {"payload": redacted, "matches": matches, "scrubbed": changed}


def _validated_scratch_root(context: Context) -> Path:
    """Return the validated repository scratch root for temporary body files.

    The bound CODEOPS_TMPDIR must exist as a real directory below the
    repository scratch root with no symlink component. There is no OS-temp
    fallback: an absent or unsafe binding is ``invalid-input``.
    """
    configured = os.environ.get("CODEOPS_TMPDIR")
    if not configured:
        raise RepoError("invalid-input", "CODEOPS_TMPDIR is not set")
    candidate = Path(configured)
    if ".." in candidate.parts:
        raise RepoError("invalid-input", "CODEOPS_TMPDIR must not contain parent segments")
    root = context.settings.root.resolve()
    lexical = candidate if candidate.is_absolute() else root / candidate
    try:
        relative = lexical.relative_to(root)
    except ValueError:
        raise RepoError(
            "invalid-input", "CODEOPS_TMPDIR is outside the repository scratch root"
        )
    current = root
    for part in relative.parts:
        current = current / part
        try:
            info = current.lstat()
        except OSError:
            raise RepoError("invalid-input", "CODEOPS_TMPDIR is unavailable")
        if stat.S_ISLNK(info.st_mode):
            raise RepoError("invalid-input", "CODEOPS_TMPDIR must not contain a symlink")
        if not stat.S_ISDIR(info.st_mode):
            raise RepoError("invalid-input", "CODEOPS_TMPDIR is not a directory")
    try:
        resolved = lexical.resolve(strict=True)
    except (OSError, RuntimeError):
        raise RepoError("invalid-input", "CODEOPS_TMPDIR is unavailable")
    if not resolved.is_dir():
        raise RepoError("invalid-input", "CODEOPS_TMPDIR is not a directory")
    base = (root / "codeops" / "tmp").resolve(strict=False)
    try:
        resolved.relative_to(base)
    except ValueError:
        raise RepoError(
            "invalid-input", "CODEOPS_TMPDIR is outside the repository scratch root"
        )
    return resolved


def command_pr_create(context: Context, payload_path: str) -> Dict[str, Any]:
    """Create or reuse a pull request from one validated payload."""
    payload = _load_payload(payload_path)
    _require_fields(payload, ("title", "body", "base"), ("title", "body", "base", "draft"))
    title = _bounded_string(payload, "title", MAX_TITLE)
    body = _bounded_string(payload, "body", MAX_BODY)
    base = _validate_ref(_bounded_string(payload, "base", 200), "base branch")
    draft = payload.get("draft", False)
    if "draft" in payload and not isinstance(draft, bool):
        raise RepoError("invalid-input", "payload field draft must be a boolean")
    scrubbed_title, _ = scrub_text(title, context.settings.root)
    if len(scrubbed_title) > MAX_TITLE:
        raise RepoError("invalid-input", f"payload field title exceeds {MAX_TITLE} characters")
    scrubbed_body, _ = scrub_text(body, context.settings.root)
    if len(scrubbed_body) > MAX_BODY:
        raise RepoError("invalid-input", f"payload field body exceeds {MAX_BODY} characters")
    scratch = _validated_scratch_root(context)
    runner = Runner(context.settings, context)
    head = _git_branch(runner)
    if not head:
        raise RepoError("invalid-input", "HEAD is detached")
    _validate_ref(head, "head branch")
    if head == base:
        raise RepoError("invalid-input", "the head branch must differ from the base branch")
    try:
        local_head = runner.git(["rev-parse", "HEAD"]).strip()
        local_head = _validate_sha(local_head)
    except RepoError:
        raise RepoError("invalid-input", "local HEAD could not be read")
    issue_repo = context.issue_repository
    push_repo = context.push_repository or issue_repo
    base_info = _branch_read(context, base, issue_repo)
    if not base_info["exists"]:
        raise RepoError("invalid-input", f"base branch {base} does not exist")
    head_info = _branch_read(context, head, push_repo)
    if not head_info["exists"]:
        raise RepoError("invalid-input", f"head branch {head} is not pushed")
    if head_info["sha"].lower() != local_head.lower():
        raise RepoError(
            "invalid-input", "local HEAD differs from the pushed head branch"
        )
    push_owner = push_repo.split("/", 1)[0]
    pulls = runner.api(
        "GET",
        f"/repos/{issue_repo}/pulls",
        params={"head": f"{push_owner}:{head}", "state": "open"},
    )
    if not isinstance(pulls, list):
        raise RepoError("cli-error", "malformed pull request listing")
    if len(pulls) > 1:
        raise RepoError("invalid-input", "multiple open pull requests exist for the head")
    if len(pulls) == 1:
        existing = pulls[0]
        if not isinstance(existing, dict) or not isinstance(existing.get("base"), dict):
            raise RepoError("cli-error", "malformed pull request entry")
        base_ref = existing["base"].get("ref")
        number = existing.get("number")
        url = existing.get("html_url")
        if (
            not isinstance(base_ref, str)
            or isinstance(number, bool)
            or not isinstance(number, int)
            or not isinstance(url, str)
        ):
            raise RepoError("cli-error", "malformed pull request entry")
        if base_ref != base:
            raise RepoError(
                "invalid-input", "an open pull request targets a different base branch"
            )
        return {"created": False, "number": number, "url": url}
    args = [
        "pr",
        "create",
        "--repo",
        context.pin or issue_repo,
        "--title",
        scrubbed_title,
    ]
    if push_repo.lower() != issue_repo.lower():
        args.extend(["--head", f"{push_owner}:{head}"])
    if draft is True:
        args.append("--draft")
    descriptor = None
    body_path = None
    try:
        try:
            descriptor, body_path = tempfile.mkstemp(
                prefix="codeops-repo-pr-", suffix=".md", dir=str(scratch)
            )
            with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
                descriptor = None
                handle.write(scrubbed_body)
        except OSError:
            raise RepoError("invalid-input", "the PR body file could not be created")
        full_args = [*args, "--body-file", body_path, "--base", base]
        output = runner.gh(full_args, mutation=True)
    finally:
        if descriptor is not None:
            try:
                os.close(descriptor)
            except OSError:
                pass
        if body_path is not None:
            try:
                os.unlink(body_path)
            except OSError:
                pass
    matches = list(re.finditer(r"(https?://\S+/pull/(\d+))", output))
    if not matches:
        raise RepoError("cli-error", "the create response did not contain a pull request URL")
    match = matches[-1]
    return {
        "created": True,
        "number": int(match.group(2)),
        "url": match.group(1).rstrip(".,;)]"),
    }


def command_issue_ref(context: Context, number: int) -> Dict[str, Any]:
    """Return the commit reference for an issue number.

    A fork's commit message references the issue where it lives, so a
    cross-repository reference names the issue repository, not the push fork.
    """
    if (
        context.issue_repository
        and context.push_repository
        and context.issue_repository != context.push_repository
    ):
        return {"ref": f"{context.issue_repository}#{number}"}
    return {"ref": f"#{number}"}


def _read_relation(
    context: Context, number: int, name: str, *, absent_means_none: bool = False
) -> Optional[Any]:
    """Read one native relation endpoint, reporting an unavailable relation.

    A provider that does not implement the relation endpoints answers 403/404;
    the caller receives ``None`` plus a warning and falls back to the other
    relation sources instead of treating the relation as empty.

    ``absent_means_none`` marks a relation where a 404 is the provider's normal
    "there is no such relation" answer, such as a missing parent issue. That
    case returns ``None`` without a warning so an ordinary issue does not look
    degraded.
    """
    runner = Runner(context.settings, context)
    try:
        return runner.api(
            "GET", f"/repos/{context.issue_repository}/issues/{number}/{name}"
        )
    except RepoError as error:
        if absent_means_none and error.code == "not-found":
            return None
        context.warnings.append(
            f"the {name} relation is not available for issue {number} ({error.code})"
        )
        return None


def command_issue_get(context: Context, number: int, full: bool) -> Dict[str, Any]:
    """Read one issue with its comments and native relations.

    The issue body stays complete here; only the listing slices bodies. The
    parent, blocked-by, and blocking relations come from their dedicated
    endpoints so an absent relation is distinguishable from an unreadable one.
    """
    raw = _issue_by_number(context, number)
    issue = map_issue(raw)
    parent_raw = _read_relation(context, number, "parent", absent_means_none=True)
    if isinstance(parent_raw, dict):
        parent_number = parent_raw.get("number")
        if isinstance(parent_number, int) and not isinstance(parent_number, bool):
            issue["parent"] = {
                "number": parent_number,
                "title": parent_raw.get("title") or "",
            }
        else:
            context.warnings.append(
                f"the parent relation for issue {number} contains a malformed entry"
            )
    elif parent_raw is not None:
        context.warnings.append(
            f"the parent relation for issue {number} is malformed"
        )
    blocked_raw = _read_relation(context, number, "dependencies/blocked_by")
    if blocked_raw is not None:
        issue["blockedBy"] = _map_relation_items(
            context, "blocked_by", number, blocked_raw
        )
    blocking_raw = _read_relation(context, number, "dependencies/blocking")
    if blocking_raw is not None:
        issue["blocking"] = _map_relation_items(
            context, "blocking", number, blocking_raw
        )
    comment_cap = FULL_COMMENT_CAP if full else DEFAULT_COMMENT_CAP
    comments = _all_comments(context, number, cap=comment_cap)
    return {"issue": issue, "comments": comments, "truncated": len(comments) >= comment_cap}


def _matches_search(item: Dict[str, Any], needle: str, root: Path) -> bool:
    """Tell whether one issue's normalized title or body contains the search text."""
    title, _ = scrub_text(item.get("title") or "", root)
    body, _ = scrub_text(item.get("body") or "", root)
    return needle in normalize_title(title) or needle in normalize_title(body)


def command_issue_list(
    context: Context,
    *,
    labels: Optional[List[str]],
    state: str,
    page: Optional[int],
    full: bool,
    assignee: Optional[str] = None,
    author: Optional[str] = None,
    milestone: Optional[str] = None,
    search_text: Optional[str] = None,
) -> Dict[str, Any]:
    """List issues with the published display caps.

    ``--search`` runs locally over the normalized title and body so the
    provider-neutral behavior does not depend on a provider search syntax. The
    result keeps the same cap and truncation disclosure as an unfiltered list.
    """
    cap = FULL_LIST_CAP if full else DEFAULT_LIST_CAP
    body_limit = FULL_BODY_SLICE if full else DEFAULT_BODY_SLICE
    items, truncated = list_issues(
        context,
        labels=labels,
        state=state,
        page=page,
        cap=cap,
        scan_all=False,
        assignee=assignee,
        author=author,
        milestone=milestone,
    )
    if search_text is not None:
        scrubbed, _ = scrub_text(search_text, context.settings.root)
        needle = normalize_title(scrubbed)
        if len(needle) < 2:
            raise RepoError(
                "invalid-input", "search text must contain at least two letters or digits"
            )
        items = [
            item for item in items if _matches_search(item, needle, context.settings.root)
        ]
    for item in items:
        if len(item.get("body") or "") > body_limit:
            item["body"] = item["body"][:body_limit]
            truncated = True
    return {"items": items, "truncated": truncated}


def command_issue_search(context: Context, title: str) -> Dict[str, Any]:
    """Search open and closed issues by normalized local title matching."""
    scrubbed, _ = scrub_text(title, context.settings.root)
    needle = normalize_title(scrubbed)
    if not needle:
        raise RepoError("invalid-input", "search title must contain a letter or digit")
    items, truncated = list_issues(context, state="all", cap=DEFAULT_LIST_CAP)
    matched = []
    for item in items:
        stored, _ = scrub_text(item.get("title") or "", context.settings.root)
        if needle in normalize_title(stored):
            if len(item.get("body") or "") > DEFAULT_BODY_SLICE:
                item["body"] = item["body"][:DEFAULT_BODY_SLICE]
                truncated = True
            matched.append(item)
    return {"items": matched, "truncated": truncated}


def command_issue_find(context: Context, payload_path: str) -> Dict[str, Any]:
    """Look up an issue by the fingerprint of a payload identity."""
    payload = _load_payload(payload_path)
    _require_fields(payload, ("kind", "title"), ("kind", "title", "path"))
    kind = _bounded_string(payload, "kind", 32)
    if kind not in KINDS:
        raise RepoError("invalid-input", f"kind must be one of {', '.join(KINDS)}")
    title = _bounded_string(payload, "title", MAX_TITLE)
    path = _bounded_string(payload, "path", 512, required=False) or "-"
    scrubbed_title, _ = scrub_text(title, context.settings.root)
    scrubbed_path, _ = scrub_text(path, context.settings.root)
    value = fingerprint(kind, scrubbed_title, scrubbed_path)
    match = _lookup_by_fingerprint(context, value)
    return {"match": match}


def _resolve_create_labels(
    context: Context, kind: str, requested: List[str]
) -> List[str]:
    """Resolve the kind, provenance, and explicit labels for a create request."""
    labels = context.labels_config
    resolved: List[str] = []
    for candidate in (labels.get(kind), labels.get("provenance"), *requested):
        if isinstance(candidate, str) and candidate and candidate not in resolved:
            resolved.append(candidate)
    return resolved


def command_issue_create(context: Context, payload_path: str, capture: bool) -> Dict[str, Any]:
    """Create an issue idempotently from a payload."""
    if capture:
        require_capture(context)
    payload = _load_payload(payload_path)
    _require_fields(
        payload, ("title", "body", "kind"), ("title", "body", "kind", "path", "labels")
    )
    kind = _bounded_string(payload, "kind", 32)
    if kind not in KINDS:
        raise RepoError("invalid-input", f"kind must be one of {', '.join(KINDS)}")
    title = _bounded_string(payload, "title", MAX_TITLE)
    body = _bounded_string(payload, "body", MAX_BODY)
    path = _bounded_string(payload, "path", 512, required=False) or "-"
    requested = payload.get("labels", [])
    if not isinstance(requested, list) or any(not isinstance(item, str) for item in requested):
        raise RepoError("invalid-input", "payload field labels must be a list of strings")
    if len(requested) > 50 or any(len(item) > 50 for item in requested):
        raise RepoError("invalid-input", "payload labels exceed the 50-item or 50-character bound")
    scrubbed_title, _ = scrub_text(title, context.settings.root)
    scrubbed_body, _ = scrub_text(body, context.settings.root)
    scrubbed_path, _ = scrub_text(path, context.settings.root)
    value = fingerprint(kind, scrubbed_title, scrubbed_path)
    existing = _lookup_by_fingerprint(context, value)
    if existing is not None:
        return {"created": False, "match": existing}

    runner = Runner(context.settings, context)
    resolved_labels = _resolve_create_labels(context, kind, requested)
    final_body = body_with_fingerprint(scrubbed_body, value)
    args = ["issue", "create", "--title", scrubbed_title]
    for label in resolved_labels:
        args.extend(["--label", label])
    output = _run_with_body_file(runner, args, final_body)
    line = ""
    match = None
    for line in reversed(output.splitlines()):
        match = re.search(r"/issues/(\d+)\s*$", line.strip())
        if match:
            break
    if not match:
        raise RepoError("cli-error", "the create response did not contain an issue URL")
    number = int(match.group(1))
    result: Dict[str, Any] = {
        "created": True,
        "match": None,
        "number": number,
        "url": line.strip(),
    }
    if resolved_labels:
        raw = _issue_by_number(context, number)
        actual = set(map_issue(raw).get("labels") or [])
        dropped = [label for label in resolved_labels if label not in actual]
        result["labelsDropped"] = dropped
        result["labelsApplied"] = not dropped
        if dropped:
            context.warnings.append(
                "the issue was created without these labels: " + ", ".join(dropped)
            )
    return result


def operation_marker(number: int, body: str) -> str:
    """Return the deterministic hidden marker that makes a repeated post a no-op."""
    digest = hashlib.sha256(f"{number}\n{body}".encode("utf-8")).hexdigest()[:16]
    return f"<!-- codeops:op=v1:{digest} -->"


def advisory_marker(
    summary: str,
    description: str,
    severity: str,
    vulnerabilities: List[Dict[str, Any]],
) -> str:
    """Return the deterministic marker for the whole advisory request.

    Severity and the vulnerability list participate in the identity so a retry
    with a corrected severity or a refined package list is not mistaken for the
    earlier draft.
    """
    identity = "\n".join(
        (
            summary,
            description,
            severity,
            json.dumps(vulnerabilities, sort_keys=True, separators=(",", ":")),
        )
    )
    digest = hashlib.sha256(identity.encode("utf-8")).hexdigest()[:16]
    return f"<!-- codeops:advisory=v1:{digest} -->"


def _issue_state(raw: Dict[str, Any]) -> Dict[str, Any]:
    """Return the compact issue state used by mutation results."""
    return {
        "number": raw.get("number"),
        "state": raw.get("state"),
        "stateReason": raw.get("state_reason"),
    }


def _body_file(text: str) -> str:
    """Write one temporary body file and return its path for a provider command."""
    descriptor, path = tempfile.mkstemp(
        prefix="codeops-repo-body-", suffix=".md", dir=_session_temp_root()
    )
    with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
        handle.write(text)
    return path


def _run_with_body_file(runner: Runner, args: List[str], body: str) -> str:
    """Run one mutating provider command with a temporary body file."""
    path = _body_file(body)
    try:
        return runner.gh([*args, "--body-file", path], mutation=True)
    finally:
        try:
            os.unlink(path)
        except OSError:
            pass


def command_issue_update(context: Context, number: int, payload_path: str) -> Dict[str, Any]:
    """Update an issue body or its final label set, preserving the fingerprint line."""
    payload = _load_payload(payload_path)
    _require_fields(payload, (), ("title", "body", "labels"))
    if not any(key in payload for key in ("body", "labels")):
        raise RepoError("invalid-input", "payload must contain body or labels")
    raw = _issue_by_number(context, number)
    current = map_issue(raw)
    if "title" in payload:
        title = _bounded_string(payload, "title", MAX_TITLE)
        if title != current["title"]:
            raise RepoError("invalid-input", "the title is create-only and cannot change")
    new_body: Optional[str] = None
    if "body" in payload:
        body = _bounded_string(payload, "body", MAX_BODY)
        scrubbed, _ = scrub_text(body, context.settings.root)
        existing = FINGERPRINT_RE.search(current["body"])
        if existing:
            new_body = body_with_fingerprint(scrubbed, existing.group(1))
        else:
            new_body = scrubbed
    add: List[str] = []
    remove: List[str] = []
    if "labels" in payload:
        requested = payload.get("labels")
        if not isinstance(requested, list) or any(not isinstance(item, str) for item in requested):
            raise RepoError("invalid-input", "payload field labels must be a list of strings")
        if len(requested) > 50 or any(len(item) > 50 for item in requested):
            raise RepoError("invalid-input", "payload labels exceed the bound")
        desired = list(dict.fromkeys(requested))
        add = [label for label in desired if label not in current["labels"]]
        remove = [label for label in current["labels"] if label not in desired]
    changed = bool(add or remove or (new_body is not None and new_body != current["body"]))
    if not changed:
        return {"issue": _issue_state(raw), "changed": False}
    runner = Runner(context.settings, context)
    if new_body is not None and new_body != current["body"]:
        _run_with_body_file(runner, ["issue", "edit", str(number)], new_body)
    if add or remove:
        args = ["issue", "edit", str(number)]
        for label in add:
            args.extend(["--add-label", label])
        for label in remove:
            args.extend(["--remove-label", label])
        runner.gh(args, mutation=True)
    return {"issue": _issue_state(raw), "changed": True}


def _ensure_comment(context: Context, number: int, body: str) -> bool:
    """Post a comment unless the running account already posted its marker or exact text.

    Deduplication only considers comments authored by the authenticated
    account, so an untrusted commenter cannot suppress a CodeOps comment by
    copying its marker or text. An unreadable login fails closed before any
    post is attempted.
    """
    login = _account_login(context)
    lowered_login = login.casefold()
    scrubbed, _ = scrub_text(body, context.settings.root)
    marker = operation_marker(number, scrubbed)
    comments = _all_comments(context, number, cap=FULL_COMMENT_CAP)
    if any(
        str(comment.get("author") or "").casefold() == lowered_login
        and (marker in comment["body"] or comment["body"] == scrubbed)
        for comment in comments
    ):
        return False
    runner = Runner(context.settings, context)
    _run_with_body_file(
        runner, ["issue", "comment", str(number)], f"{scrubbed}\n\n{marker}"
    )
    return True


def command_issue_comment(context: Context, number: int, payload_path: str, capture: bool) -> Dict[str, Any]:
    """Post a comment once, guarding against a duplicate after an unknown outcome."""
    if capture:
        require_capture(context)
    payload = _load_payload(payload_path)
    _require_fields(payload, ("body",), ("body",))
    body = _bounded_string(payload, "body", MAX_BODY)
    raw = _issue_by_number(context, number)
    changed = _ensure_comment(context, number, body)
    return {"issue": _issue_state(raw), "changed": changed}


def _all_comments(context: Context, number: int, cap: int) -> List[Dict[str, Any]]:
    """Return mapped comments for one issue, up to the given cap."""
    runner = Runner(context.settings, context)
    comments: List[Dict[str, Any]] = []
    page = 1
    while True:
        batch = runner.api(
            "GET",
            f"/repos/{context.issue_repository}/issues/{number}/comments",
            params={"per_page": PER_PAGE, "page": page},
        )
        if not isinstance(batch, list):
            raise RepoError("cli-error", "malformed comment listing")
        comments.extend(map_comment(item) for item in batch if isinstance(item, dict))
        if len(batch) < PER_PAGE or len(comments) >= cap:
            break
        page += 1
    return comments[:cap]


def _sub_issue_items(context: Context, parent: int) -> List[Dict[str, Any]]:
    """Return the parent's linked sub-issues, paging up to the page ceiling."""
    runner = Runner(context.settings, context)
    linked: List[Dict[str, Any]] = []
    page = 1
    while page <= 10:
        batch = runner.api(
            "GET",
            f"/repos/{context.issue_repository}/issues/{parent}/sub_issues",
            params={"per_page": PER_PAGE, "page": page},
        )
        if not isinstance(batch, list):
            break
        linked.extend(item for item in batch if isinstance(item, dict))
        if len(batch) < PER_PAGE:
            break
        page += 1
    return linked


def command_issue_link(context: Context, parent: int, child: int) -> Dict[str, Any]:
    """Link a child issue under a parent and reconcile an existing link."""
    runner = Runner(context.settings, context)
    raw = _issue_by_number(context, parent)
    numbers = {item.get("number") for item in _sub_issue_items(context, parent)}
    if child in numbers:
        return {"issue": _issue_state(raw), "changed": False}
    runner.gh(["issue", "edit", str(parent), "--add-sub-issue", str(child)], mutation=True)
    return {"issue": _issue_state(raw), "changed": True}


def command_issue_unlink(context: Context, parent: int, child: int) -> Dict[str, Any]:
    """Remove one sub-issue link, treating an absent link as a no-op.

    The CLI removal is preferred because it also updates the parent's task list.
    Older clients lack the flag, so a failure falls back to the REST endpoint
    with the child's database id; the link is resolved from the parent's listing
    first so the fallback needs no extra read when the id is present.
    """
    raw = _issue_by_number(context, parent)
    linked = _sub_issue_items(context, parent)
    match = next((item for item in linked if item.get("number") == child), None)
    if match is None:
        return {"issue": _issue_state(raw), "changed": False}
    runner = Runner(context.settings, context)
    try:
        runner.gh(["issue", "edit", str(parent), "--remove-sub-issue", str(child)], mutation=True)
    except RepoError as error:
        # An unknown mutation outcome must be re-read, never retried with a
        # second removal path: the first call may already have unlinked the child.
        if error.code == "timeout-unknown":
            raise
        child_id = match.get("id")
        if not isinstance(child_id, int) or isinstance(child_id, bool):
            try:
                child_id = _issue_by_number(context, child).get("id")
            except RepoError:
                child_id = None
        if not isinstance(child_id, int) or isinstance(child_id, bool):
            raise error
        runner.api(
            "DELETE",
            f"/repos/{context.issue_repository}/issues/{parent}/sub_issue",
            body={"sub_issue_id": child_id},
            mutation=True,
        )
    return {"issue": _issue_state(raw), "changed": True}


def command_issue_close(
    context: Context,
    number: int,
    reason: str,
    duplicate_of: Optional[int],
    payload_path: Optional[str],
) -> Dict[str, Any]:
    """Close an issue with one of the three supported reasons."""
    if reason not in CLOSE_REASONS:
        raise RepoError("invalid-input", "reason must be completed, not-planned, or duplicate")
    if reason != "duplicate" and duplicate_of is not None:
        raise RepoError("invalid-input", "--duplicate-of is valid only with the duplicate reason")
    if reason == "duplicate":
        if duplicate_of is None:
            raise RepoError("invalid-input", "a duplicate close requires --duplicate-of")
        if duplicate_of == number:
            raise RepoError("invalid-input", "an issue cannot duplicate itself")
    comment_body = ""
    if payload_path:
        payload = _load_payload(payload_path)
        _require_fields(payload, (), ("body",))
        comment_body = _bounded_string(payload, "body", MAX_BODY, required=False)
    raw = _issue_by_number(context, number)
    comment = comment_body
    if reason == "duplicate":
        duplicate_line = f"Duplicate of #{duplicate_of}"
        comment = f"{comment}\n\n{duplicate_line}" if comment else duplicate_line
    if raw.get("state") == "closed":
        # The issue is already closed: keep its actual reason. A comment is a
        # separate outcome and must never make the issue state look changed.
        posted = _ensure_comment(context, number, comment) if comment else False
        return {
            "issue": _issue_state(raw),
            "changed": False,
            "comment": {"posted": posted} if comment else None,
        }
    runner = Runner(context.settings, context)
    args = ["issue", "close", str(number), "--reason", CLOSE_REASONS[reason]]
    if duplicate_of is not None:
        args.extend(["--duplicate-of", str(duplicate_of)])
    runner.gh(args, mutation=True)
    posted = _ensure_comment(context, number, comment) if comment else False
    closed = dict(raw)
    closed["state"] = "closed"
    closed["state_reason"] = CLOSE_STATE_REASONS[reason]
    return {
        "issue": _issue_state(closed),
        "changed": True,
        "comment": {"posted": posted} if comment else None,
    }


def command_issue_reopen(context: Context, number: int) -> Dict[str, Any]:
    """Reopen a closed issue, treating an already-open issue as a no-op."""
    raw = _issue_by_number(context, number)
    if raw.get("state") == "open":
        return {"issue": _issue_state(raw), "changed": False}
    runner = Runner(context.settings, context)
    runner.gh(["issue", "reopen", str(number)], mutation=True)
    reopened = dict(raw)
    reopened["state"] = "open"
    reopened["state_reason"] = "reopened"
    return {"issue": _issue_state(reopened), "changed": True}


def command_issue_pin(context: Context, number: int) -> Dict[str, Any]:
    """Pin an issue through the CLI, treating an already-pinned issue as a no-op."""
    raw = _issue_by_number(context, number)
    runner = Runner(context.settings, context)
    try:
        runner.gh(["issue", "pin", str(number)], mutation=True)
    except RepoError as error:
        if "already pinned" in error.message.lower():
            return {"issue": _issue_state(raw), "changed": False}
        raise
    return {"issue": _issue_state(raw), "changed": True}


def _label_objects(context: Context) -> List[Dict[str, Any]]:
    """Return every label object in the issue repository, up to the page ceiling."""
    runner = Runner(context.settings, context)
    labels: List[Dict[str, Any]] = []
    page = 1
    while page <= MAX_LABEL_PAGES:
        batch = runner.api(
            "GET",
            f"/repos/{context.issue_repository}/labels",
            params={"per_page": PER_PAGE, "page": page},
        )
        if not isinstance(batch, list):
            raise RepoError("cli-error", "malformed label listing")
        labels.extend(item for item in batch if isinstance(item, dict))
        if len(batch) < PER_PAGE:
            break
        page += 1
    return labels


def map_label(raw: Dict[str, Any]) -> Dict[str, Any]:
    """Map a provider label object to the neutral label shape."""
    return {
        "name": raw.get("name") or "",
        "color": raw.get("color") or "",
        "description": raw.get("description") or "",
    }


def command_label_list(context: Context) -> Dict[str, Any]:
    """Return every label in the issue repository."""
    return {"items": [map_label(label) for label in _label_objects(context)], "truncated": False}


def command_label_create(
    context: Context, name: str, color: str, payload_path: str
) -> Dict[str, Any]:
    """Create one label with a scrubbed description, or report the existing label."""
    if not name or len(name) > 50:
        raise RepoError("invalid-input", "label name must be 1 to 50 characters")
    if not re.fullmatch(r"[0-9a-fA-F]{6}", color or ""):
        raise RepoError("invalid-input", "label color must be six hexadecimal characters")
    payload = _load_payload(payload_path)
    _require_fields(payload, (), ("description",))
    description = _bounded_string(payload, "description", MAX_DESCRIPTION, required=False)
    scrubbed, _ = scrub_text(description, context.settings.root)
    labels = _label_objects(context)
    existing = next((label for label in labels if label.get("name") == name), None)
    if existing is not None:
        context.warnings.append(f"label {name} already exists")
        return {"label": map_label(existing), "created": False, "existing": True}
    runner = Runner(context.settings, context)
    response = runner.api(
        "POST",
        f"/repos/{context.issue_repository}/labels",
        body={"name": name, "color": color, "description": scrubbed},
        mutation=True,
    )
    label = map_label(response if isinstance(response, dict) else {"name": name, "color": color, "description": scrubbed})
    return {"label": label, "created": True, "existing": False}


def _security_path(context: Context) -> Optional[str]:
    """Return the first readable SECURITY.md path, or None."""
    runner = Runner(context.settings, context)
    for candidate in ("SECURITY.md", ".github/SECURITY.md", "docs/SECURITY.md"):
        try:
            response = runner.api("GET", f"/repos/{context.issue_repository}/contents/{candidate}")
        except RepoError:
            continue
        if isinstance(response, dict) and response.get("path"):
            return response["path"]
        return candidate
    return None


def _validate_advisory(payload: Dict[str, Any]) -> Tuple[str, str, str, List[Dict[str, Any]]]:
    """Validate and bound the closed advisory payload."""
    _require_fields(
        payload,
        ("summary", "description", "severity", "vulnerabilities"),
        ("summary", "description", "severity", "vulnerabilities"),
    )
    summary = _bounded_string(payload, "summary", 1024)
    description = _bounded_string(payload, "description", 65535)
    severity = payload.get("severity")
    if severity not in ("low", "medium", "high", "critical"):
        raise RepoError("invalid-input", "severity must be low, medium, high, or critical")
    vulnerabilities = payload.get("vulnerabilities")
    if not isinstance(vulnerabilities, list):
        raise RepoError("invalid-input", "vulnerabilities must be a list")
    for item in vulnerabilities:
        if not isinstance(item, dict):
            raise RepoError("invalid-input", "each vulnerability must be an object")
        package = item.get("package")
        if not isinstance(package, dict) or not package.get("name") or not package.get("ecosystem"):
            raise RepoError("invalid-input", "each vulnerability needs package name and ecosystem")
        if not isinstance(item.get("vulnerable_version_range"), str):
            raise RepoError("invalid-input", "each vulnerability needs vulnerable_version_range")
        allowed = {"package", "vulnerable_version_range", "patched_versions"}
        if set(item) - allowed:
            raise RepoError("invalid-input", "unknown vulnerability field")
        if "patched_versions" in item and not isinstance(item["patched_versions"], str):
            raise RepoError("invalid-input", "patched_versions must be a string")
    return summary, description, severity, vulnerabilities


def _advisory_hint(context: Context, error: RepoError) -> RepoError:
    """Append the SECURITY.md location to a permission or not-found failure."""
    if error.code in ("permission-denied", "not-found"):
        path = _security_path(context)
        if path:
            return RepoError(
                error.code,
                f"{error.message}; report the issue in {path}",
                error.exit_code,
                error.warnings,
            )
    return error


def command_advisory_draft(context: Context, payload_path: str) -> Dict[str, Any]:
    """Create a private draft advisory, reconciling a retried attempt by marker."""
    payload = _load_payload(payload_path)
    summary, description, severity, vulnerabilities = _validate_advisory(payload)
    scrubbed_summary, _ = scrub_text(summary, context.settings.root)
    scrubbed_description, _ = scrub_text(description, context.settings.root)
    marker = advisory_marker(
        scrubbed_summary, scrubbed_description, severity, vulnerabilities
    )
    runner = Runner(context.settings, context)
    drafts: List[Dict[str, Any]] = []
    page = 1
    while page <= 10:
        try:
            batch = runner.api(
                "GET",
                f"/repos/{context.issue_repository}/security-advisories",
                params={"state": "draft", "per_page": 100, "page": page},
            )
        except RepoError as error:
            raise _advisory_hint(context, error)
        if not isinstance(batch, list):
            break
        drafts.extend(item for item in batch if isinstance(item, dict))
        if len(batch) < 100:
            break
        page += 1
    for draft in drafts:
        if marker in (draft.get("description") or ""):
            return {
                "ghsaId": draft.get("ghsa_id") or None,
                "url": draft.get("html_url") or "",
                "state": "draft",
                "existing": True,
            }
    body = {
        "summary": scrubbed_summary,
        "description": f"{scrubbed_description}\n\n{marker}",
        "severity": severity,
        "vulnerabilities": vulnerabilities,
    }
    try:
        created = runner.api(
            "POST",
            f"/repos/{context.issue_repository}/security-advisories",
            body=body,
            mutation=True,
        )
    except RepoError as error:
        raise _advisory_hint(context, error)
    created = created if isinstance(created, dict) else {}
    return {
        "ghsaId": created.get("ghsa_id") or None,
        "url": created.get("html_url") or "",
        "state": "draft",
        "existing": False,
    }


def _map_run_status(
    raw: Dict[str, Any], warnings: List[str]
) -> Dict[str, Any]:
    """Map one provider workflow run, check run, or job to the neutral run shape."""
    status = raw.get("status") or ""
    conclusion = raw.get("conclusion")
    if status in ("queued", "requested", "waiting", "pending"):
        mapped = "queued"
    elif status in ("in_progress", "running"):
        mapped = "running"
    elif conclusion == "cancelled":
        mapped = "cancelled"
    elif conclusion == "success":
        mapped = "success"
    elif conclusion in ("skipped", "neutral"):
        mapped = "success"
        warnings.append(f"run {raw.get('name')} concluded {conclusion}; treated as success")
    elif conclusion == "stale":
        mapped = "none"
        warnings.append(f"run {raw.get('name')} is stale; treated as none")
    elif conclusion in FAILED_CONCLUSIONS:
        mapped = "failure"
    else:
        mapped = "none"
    return {
        "id": raw.get("id") or 0,
        "name": raw.get("name") or "",
        "status": mapped,
        "conclusion": conclusion,
        "url": raw.get("html_url") or "",
        "headSha": raw.get("head_sha") or "",
        "createdAt": raw.get("created_at") or "",
        "required": True,
    }


def _validate_ref(value: str, label: str) -> str:
    """Validate a branch or commit reference before it reaches an API path."""
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._/-]{0,199}", value or ""):
        raise RepoError("invalid-input", f"{label} is not a valid reference")
    return value


def _validate_commit(value: str) -> str:
    """Validate a hexadecimal commit id before it reaches the close proof.

    A branch name is not a commit: accepting one would let a compare of the
    branch against itself look contained with no change at all.
    """
    if not re.fullmatch(r"[0-9a-fA-F]{7,64}", value or ""):
        raise RepoError("invalid-input", "commit is not a hexadecimal commit id")
    return value


def _validate_sha(value: str) -> str:
    """Validate a full commit SHA for the pipeline read commands.

    A branch name would make a watch follow a moving tip, and a short SHA can
    collide or be ambiguous. The adapter accepts 40–64 hex so a SHA-256
    repository is usable; the ledger records the same full id.
    """
    if not re.fullmatch(r"[0-9a-fA-F]{40,64}", value or ""):
        raise RepoError("invalid-input", "commit must be a full hexadecimal commit id")
    return value


def _fetch_runs(
    context: Context,
    commit: Optional[str],
    branch: Optional[str],
    cap: int = DEFAULT_LIST_CAP,
    repository: Optional[str] = None,
) -> Tuple[List[Dict[str, Any]], bool]:
    """Read the workflow runs for one commit or branch, paging up to the cap."""
    runner = Runner(context.settings, context)
    run_repository = repository or context.issue_repository
    collected: List[Dict[str, Any]] = []
    truncated = False
    page = 1
    while page <= (cap // PER_PAGE) + 1:
        params: Dict[str, Any] = {"per_page": PER_PAGE, "page": page}
        if commit:
            params["head_sha"] = commit
        else:
            params["branch"] = branch
        raw = runner.api(
            "GET", f"/repos/{run_repository}/actions/runs", params=params
        )
        batch = raw.get("workflow_runs") if isinstance(raw, dict) else raw
        if not isinstance(batch, list):
            raise RepoError("cli-error", "malformed run listing")
        collected.extend(item for item in batch if isinstance(item, dict))
        if len(collected) >= cap:
            truncated = True
            break
        if len(batch) < PER_PAGE:
            break
        page += 1
    return collected[:cap], truncated or len(collected) > cap


def _pipeline_repository(context: Context) -> str:
    """Return the repository that owns the runs a watch reads.

    Pipeline commands use the push repository. The issue repository owns the
    PR association used to resolve a base branch.
    """
    repository = context.push_repository or context.issue_repository
    if not repository:
        raise RepoError("invalid-input", "no push repository was resolved")
    return repository


def _resolve_branches(context: Context, commit: str, warnings: List[str]) -> Tuple[str, str, str]:
    """Resolve the rules repository, the rules branch, and the base branch.

    A single pull request targeting the issue repository supplies the merge
    base: its base branch and repository own the required-check rules. A direct
    push has no PR, so the push repository's branch rules govern the commit and
    the push default branch is the comparison base.

    Returns:
        ``(rules_repository, rules_branch, base_branch)``.
    """
    runner = Runner(context.settings, context)
    push_repository = _pipeline_repository(context)
    default = _repository_default_branch(runner, push_repository, warnings)
    if default is None:
        default = _push_default_branch(runner, context.push_remote, context.branch)
    try:
        pulls = runner.api("GET", f"/repos/{context.issue_repository}/commits/{commit}/pulls")
    except RepoError as error:
        warnings.append(
            f"the pull-request association is not readable ({error.code}); using the push repository rules"
        )
        pulls = []
    valid: List[str] = []
    for pull in pulls or []:
        if not isinstance(pull, dict):
            continue
        base = pull.get("base") or {}
        repository = base.get("repo") or {}
        full_name = repository.get("full_name")
        ref = base.get("ref")
        if full_name == context.issue_repository and ref:
            valid.append(ref)
        elif full_name and full_name != context.issue_repository:
            warnings.append(
                f"ignored a pull request from the third repository {full_name}"
            )
    if len(valid) > 1:
        warnings.append("several pull-request bases apply; using the push default branch")
        return push_repository, default, default
    if valid:
        return context.issue_repository or push_repository, valid[0], valid[0]
    try:
        heads = runner.api(
            "GET", f"/repos/{context.issue_repository}/commits/{commit}/branches-where-head"
        )
    except RepoError as error:
        warnings.append(
            f"the branch head is not readable ({error.code}); using the push default branch"
        )
        heads = []
    names = [
        item.get("name") for item in heads or [] if isinstance(item, dict) and item.get("name")
    ]
    if len(names) > 1:
        warnings.append("several branches point at the commit; using the push default branch")
        return push_repository, default, default
    if names:
        return push_repository, names[0], default
    return push_repository, default, default


def _required_set(
    context: Context, branch: str, warnings: List[str], repository: Optional[str] = None
) -> Tuple[str, List[str]]:
    """Resolve the required-check mode and contexts for one branch."""
    runner = Runner(context.settings, context)
    rules_repository = repository or context.issue_repository
    encoded = urllib.parse.quote(branch, safe="")
    rules: Optional[Any] = None
    protection: Optional[Any] = None
    failures: List[RepoError] = []
    try:
        rules = runner.api("GET", f"/repos/{rules_repository}/rules/branches/{encoded}")
    except RepoError as error:
        failures.append(error)
    try:
        protection = runner.api(
            "GET", f"/repos/{rules_repository}/branches/{encoded}/protection"
        )
    except RepoError as error:
        failures.append(error)
    if rules is None and protection is None:
        codes = ", ".join(sorted({error.code for error in failures})) or "unreadable"
        warnings.append(
            f"branch rules are not readable ({codes}); every triggered run is treated as required"
        )
        return "unknown", []
    # A source that failed for any reason other than "not configured" could
    # hide required contexts. Even a partial context list is then untrustworthy,
    # so the required set is unknown and the proof fails closed.
    blocking = [error for error in failures if error.code != "not-found"]
    if blocking:
        codes = ", ".join(sorted({error.code for error in blocking}))
        warnings.append(
            f"branch rules are only partly readable ({codes}); the required checks are unknown"
        )
        return "unknown", []
    contexts: List[str] = []
    if isinstance(rules, list):
        for rule in rules:
            if not isinstance(rule, dict):
                continue
            parameters = rule.get("parameters") or {}
            for check in parameters.get("required_status_checks") or []:
                if isinstance(check, dict) and check.get("context"):
                    contexts.append(check["context"])
    if isinstance(protection, dict):
        required = protection.get("required_status_checks") or {}
        for context_name in required.get("contexts") or []:
            if isinstance(context_name, str):
                contexts.append(context_name)
        for check in required.get("checks") or []:
            if isinstance(check, dict) and check.get("context"):
                contexts.append(check["context"])
    unique = list(dict.fromkeys(contexts))
    if not unique:
        return "all", []
    return "rules", unique


def _fetch_check_runs(
    context: Context,
    commit: str,
    warnings: List[str],
    repository: Optional[str] = None,
    errors: Optional[List[str]] = None,
) -> List[Dict[str, Any]]:
    """Read the commit check runs that can satisfy a required context."""
    runner = Runner(context.settings, context)
    check_repository = repository or context.issue_repository
    collected: List[Dict[str, Any]] = []
    page = 1
    while page <= 10:
        try:
            raw = runner.api(
                "GET",
                f"/repos/{check_repository}/commits/{commit}/check-runs",
                params={"per_page": PER_PAGE, "page": page},
            )
        except RepoError as error:
            if errors is not None:
                errors.append(f"check-runs:{error.code}")
            warnings.append(
                f"commit check runs are not readable ({error.code}); a required context may be missing"
            )
            break
        batch = raw.get("check_runs") if isinstance(raw, dict) else raw
        if not isinstance(batch, list):
            break
        collected.extend(item for item in batch if isinstance(item, dict))
        if len(batch) < PER_PAGE:
            break
        page += 1
    mapped: List[Dict[str, Any]] = []
    for item in collected:
        mapped.append(
            _map_run_status(
                {
                    "id": item.get("id"),
                    "name": item.get("name"),
                    "status": item.get("status"),
                    "conclusion": item.get("conclusion"),
                    "html_url": item.get("html_url") or item.get("details_url"),
                    "head_sha": item.get("head_sha") or commit,
                    "created_at": item.get("started_at") or item.get("completed_at") or "",
                },
                warnings,
            )
        )
    return mapped


def _fetch_statuses(
    context: Context,
    commit: str,
    repository: Optional[str] = None,
    warnings: Optional[List[str]] = None,
    errors: Optional[List[str]] = None,
) -> List[Dict[str, Any]]:
    """Read the commit statuses that can satisfy a required context."""
    runner = Runner(context.settings, context)
    status_repository = repository or context.issue_repository
    collected: List[Dict[str, Any]] = []
    page = 1
    while page <= 10:
        try:
            raw = runner.api(
                "GET",
                f"/repos/{status_repository}/commits/{commit}/status",
                params={"per_page": PER_PAGE, "page": page},
            )
        except RepoError as error:
            if errors is not None:
                errors.append(f"statuses:{error.code}")
            if warnings is not None:
                warnings.append(
                    f"commit statuses are not readable ({error.code}); a required context may be missing"
                )
            break
        batch = raw.get("statuses") if isinstance(raw, dict) else raw
        if not isinstance(batch, list):
            break
        collected.extend(item for item in batch if isinstance(item, dict))
        if len(batch) < PER_PAGE:
            break
        page += 1
    mapped: List[Dict[str, Any]] = []
    for item in collected:
        if not item.get("context"):
            continue
        state = item.get("state") or ""
        mapped.append(
            {
                "id": 0,
                "name": item.get("context"),
                "status": {
                    "pending": "queued",
                    "success": "success",
                    "failure": "failure",
                    "error": "failure",
                }.get(state, "none"),
                "conclusion": state,
                "url": item.get("target_url") or "",
                "headSha": commit,
                "createdAt": item.get("created_at") or "",
                "required": True,
            }
        )
    return mapped


def _fetch_jobs_for_runs(
    context: Context,
    runs: List[Dict[str, Any]],
    wanted: List[str],
    warnings: List[str],
    repository: Optional[str] = None,
    errors: Optional[List[str]] = None,
) -> List[Dict[str, Any]]:
    """Read job names for the triggered runs when a context is not found yet."""
    runner = Runner(context.settings, context)
    job_repository = repository or context.issue_repository
    wanted_set = set(wanted)
    jobs: List[Dict[str, Any]] = []
    if len(runs) > LOG_JOB_CAP:
        warnings.append(
            f"job names were scanned for the first {LOG_JOB_CAP} triggered runs only"
        )
    for run in runs[:LOG_JOB_CAP]:
        run_id = run.get("id")
        if not run_id:
            continue
        page = 1
        while page <= 10:
            try:
                raw = runner.api(
                    "GET",
                    f"/repos/{job_repository}/actions/runs/{int(run_id)}/jobs",
                    params={"per_page": PER_PAGE, "page": page},
                )
            except RepoError as error:
                if errors is not None:
                    errors.append(f"jobs:{error.code}")
                warnings.append(
                    f"job names for run {run_id} are not readable ({error.code})"
                )
                break
            batch = raw.get("jobs") if isinstance(raw, dict) else raw
            if not isinstance(batch, list):
                break
            for item in batch:
                if not isinstance(item, dict) or item.get("name") not in wanted_set:
                    continue
                jobs.append(
                    _map_run_status(
                        {
                            "id": item.get("id"),
                            "name": item.get("name"),
                            "status": item.get("status"),
                            "conclusion": item.get("conclusion"),
                            "html_url": item.get("html_url"),
                            "head_sha": run.get("headSha"),
                            "created_at": item.get("started_at")
                            or item.get("completed_at")
                            or "",
                        },
                        [],
                    )
                )
            if len(batch) < PER_PAGE:
                break
            page += 1
    return jobs


def _collapse_superseded(
    runs: List[Dict[str, Any]], warnings: List[str]
) -> List[Dict[str, Any]]:
    """Keep the newest usable run per name and warn about superseded runs.

    A workflow re-run or a newer workflow execution supersedes an earlier one
    with the same name. A cancelled or stale run is ignored when a usable run
    with the same name exists; a lone cancelled run stays visible so the watch
    can report the cancellation instead of pretending there was no run.
    """
    grouped: Dict[str, List[Dict[str, Any]]] = {}
    order: List[str] = []
    for run in runs:
        name = run.get("name") or ""
        if name not in grouped:
            grouped[name] = []
            order.append(name)
        grouped[name].append(run)
    kept: List[Dict[str, Any]] = []
    for name in order:
        candidates = sorted(
            grouped[name],
            key=lambda item: (item.get("createdAt") or "", item.get("id") or 0),
            reverse=True,
        )
        usable = [
            item for item in candidates if item.get("status") not in ("cancelled", "none")
        ]
        chosen = usable[0] if usable else candidates[0]
        dropped = len(candidates) - 1
        if dropped:
            warnings.append(
                f"ignored {dropped} superseded or cancelled run(s) named {name}"
            )
        kept.append(chosen)
    return kept


def _aggregate_state(runs: List[Dict[str, Any]]) -> str:
    """Aggregate the required runs into the highest-precedence state.

    A running or queued required run is more informative than a cancelled
    sibling, so it is checked first. A failure is terminal and still wins.
    """
    required = [run for run in runs if run.get("required")]
    statuses = [run.get("status") for run in required]
    if not statuses:
        return "none"
    if "failure" in statuses:
        return "failure"
    if "running" in statuses:
        return "running"
    if "queued" in statuses:
        return "queued"
    if "cancelled" in statuses:
        return "cancelled"
    if "none" in statuses:
        return "none"
    if all(status == "success" for status in statuses):
        return "success"
    return "none"


def _pipeline_status(
    context: Context,
    commit: str,
    warnings: List[str],
    branch: Optional[str] = None,
    repository: Optional[str] = None,
    rules_repository: Optional[str] = None,
    base_branch: Optional[str] = None,
) -> Dict[str, Any]:
    """Build the required-check status for one commit.

    Args:
        context: Detected provider context.
        commit: The commit whose checks are aggregated.
        warnings: Collected warnings; the function appends rather than raises.
        branch: The branch whose required-check rules govern the commit. When
            omitted, the branch and base branch are resolved from the commit's
            pull request or the push default.
        repository: The repository that owns the runs. Defaults to the push
            repository for the pipeline commands; close-check passes the issue
            repository explicitly.
        rules_repository: The repository that owns the required-check rules.
            Defaults to the run repository when ``branch`` is supplied, or to
            the PR base repository resolved by ``_resolve_branches``.
        base_branch: The base branch used for attribution. Defaults to the
            rule branch when ``branch`` is supplied.

    Returns:
        The runs, the required mode, the aggregate state, the truncation flag,
        the resolved repositories/branches, and the missing required contexts.
    """
    run_repository = repository or _pipeline_repository(context)
    if branch is None:
        rules_repository, branch, base_branch = _resolve_branches(
            context, commit, warnings
        )
    else:
        rules_repository = rules_repository or run_repository
        base_branch = base_branch or branch
    required, contexts = _required_set(
        context, branch, warnings, repository=rules_repository
    )
    workflow_runs, truncated = _fetch_runs(
        context, commit, None, cap=DEFAULT_LIST_CAP, repository=run_repository
    )
    runs = [_map_run_status(item, warnings) for item in workflow_runs]
    runs = _collapse_superseded(runs, warnings)
    missing: List[str] = []
    evidence_errors: List[str] = []
    if required == "rules":
        pool = list(runs)
        pool.extend(
            _fetch_check_runs(
                context,
                commit,
                warnings,
                repository=run_repository,
                errors=evidence_errors,
            )
        )
        pool.extend(
            _fetch_statuses(
                context,
                commit,
                repository=run_repository,
                warnings=warnings,
                errors=evidence_errors,
            )
        )
        by_name: Dict[str, List[Dict[str, Any]]] = {}
        for run in pool:
            by_name.setdefault(run["name"], []).append(run)
        missing = [name for name in contexts if name not in by_name]
        if missing and runs:
            for job in _fetch_jobs_for_runs(
                context,
                runs,
                missing,
                warnings,
                repository=run_repository,
                errors=evidence_errors,
            ):
                by_name.setdefault(job["name"], []).append(job)
            missing = [name for name in contexts if name not in by_name]
        final = list(runs)
        required_ids = set()
        for name in contexts:
            candidates = by_name.get(name) or []
            if not candidates:
                final.append(
                    {
                        "id": 0,
                        "name": name,
                        "status": "none",
                        "conclusion": None,
                        "url": "",
                        "headSha": commit,
                        "createdAt": "",
                        "required": True,
                    }
                )
                continue
            chosen = max(candidates, key=lambda run: run.get("createdAt") or "")
            if not any(item is chosen for item in final):
                final.append(chosen)
            chosen["required"] = True
            required_ids.add(id(chosen))
        for run in runs:
            if id(run) not in required_ids:
                run["required"] = False
        runs = final
    else:
        for run in runs:
            run["required"] = True
    state = _aggregate_state(runs)
    if len(runs) > DEFAULT_LIST_CAP:
        runs.sort(key=lambda run: 0 if run.get("required") else 1)
        runs = runs[:DEFAULT_LIST_CAP]
        truncated = True
    return {
        "repository": run_repository,
        "rulesRepository": rules_repository,
        "branch": branch,
        "baseBranch": base_branch,
        "runs": runs,
        "required": required,
        "state": state,
        "missing": missing,
        "evidenceUnreadable": bool(evidence_errors),
        "truncated": truncated,
    }


def command_pipeline_list(
    context: Context, commit: Optional[str], branch: Optional[str]
) -> Dict[str, Any]:
    """List the workflow runs triggered by a commit or branch."""
    if bool(commit) == bool(branch):
        raise RepoError("invalid-input", "exactly one of --commit or --branch is required")
    if commit:
        commit = _validate_sha(commit)
    if branch:
        branch = _validate_ref(branch, "branch")
    warnings: List[str] = []
    raw_runs, truncated = _fetch_runs(
        context,
        commit,
        branch,
        cap=DEFAULT_LIST_CAP,
        repository=_pipeline_repository(context),
    )
    runs = [_map_run_status(item, warnings) for item in raw_runs]
    context.warnings.extend(warnings)
    return {
        "repository": _pipeline_repository(context),
        "runs": runs,
        "truncated": truncated,
    }


def command_pipeline_status(context: Context, commit: str) -> Dict[str, Any]:
    """Return the required-check aggregate for one commit."""
    result = _pipeline_status(
        context,
        _validate_sha(commit),
        context.warnings,
        repository=_pipeline_repository(context),
    )
    for name in result.get("missing") or []:
        context.warnings.append(
            f"required context {name} did not trigger for commit {commit}"
        )
    return result


def _watch_should_wait(
    result: Dict[str, Any], grace_deadline: float, now: float
) -> bool:
    """Tell whether the watch should poll again before returning.

    A queued/running run is always pending. A zero-run or missing-context state
    waits through the grace; a missing context with another running run waits
    until the deadline because the context may still appear.
    """
    state = result.get("state")
    if state in ("queued", "running"):
        return True
    if state != "none":
        return False
    runs = result.get("runs") or []
    missing = result.get("missing") or []
    if missing:
        if any(run.get("status") in ("queued", "running") for run in runs):
            return True
        return now < grace_deadline
    return now < grace_deadline


def command_pipeline_watch(
    context: Context,
    commit: str,
    timeout_minutes: int,
    grace_minutes: int = 0,
) -> Dict[str, Any]:
    """Poll until every required run is terminal or the deadline passes."""
    if timeout_minutes <= 0:
        raise RepoError("invalid-input", "timeout must be a positive number of minutes")
    if timeout_minutes > MAX_WATCH_MINUTES:
        raise RepoError(
            "invalid-input", f"timeout must not exceed {MAX_WATCH_MINUTES} minutes"
        )
    if grace_minutes < 0:
        raise RepoError("invalid-input", "grace must not be negative")
    if grace_minutes > timeout_minutes:
        raise RepoError("invalid-input", "grace must not exceed the timeout")
    commit = _validate_sha(commit)
    repository = _pipeline_repository(context)
    seen = set(context.warnings)

    def remember(items: List[str]) -> None:
        for item in items:
            if item not in seen:
                seen.add(item)
                context.warnings.append(item)

    def finish(result: Dict[str, Any]) -> Dict[str, Any]:
        for name in result.get("missing") or []:
            remember(
                [f"required context {name} did not trigger for commit {commit}"]
            )
        return result

    scale = TEST_WATCH_SCALE if context.settings.test_clock else 60.0
    started = time.monotonic()
    deadline = started + timeout_minutes * scale
    grace_deadline = started + grace_minutes * scale
    while True:
        poll: List[str] = []
        result = _pipeline_status(
            context, commit, poll, repository=repository
        )
        remember(poll)
        now = time.monotonic()
        if not _watch_should_wait(result, grace_deadline, now):
            return finish(result)
        remaining = deadline - now
        if remaining <= 0:
            result["state"] = "timed-out"
            remember(
                ["the CI watch timed out with runs still pending; re-run watch to continue"]
            )
            return finish(result)
        interval = (
            TEST_POLL_SECONDS if context.settings.test_clock else WATCH_POLL_SECONDS
        )
        time.sleep(min(interval, remaining))


def _issue_default_branch(context: Context, warnings: List[str]) -> Optional[str]:
    """Read the issue repository's default branch.

    The close proof must use the repository that owns the issue, not the push
    fork's default branch. An unreadable response is reported and never guessed.
    """
    runner = Runner(context.settings, context)
    try:
        raw = runner.api("GET", f"/repos/{context.issue_repository}")
    except RepoError as error:
        warnings.append(
            f"the issue repository default branch is not readable ({error.code})"
        )
        return None
    if not isinstance(raw, dict):
        warnings.append("the issue repository response is malformed")
        return None
    branch = raw.get("default_branch")
    if not isinstance(branch, str) or not branch:
        warnings.append("the issue repository did not report a default branch")
        return None
    return branch


def _pull_targets_issue_repository(context: Context, raw: Dict[str, Any]) -> bool:
    """Tell whether a pull request's base belongs to the issue repository.

    A pull request from a fork still targets the issue repository. A pull
    request whose base names a different repository is not proof for this issue.
    """
    repository = ((raw.get("base") or {}).get("repo") or {}).get("full_name")
    return repository in (None, context.issue_repository)


def _pull_head_commit(raw: Optional[Dict[str, Any]]) -> Optional[str]:
    """Return the head commit of a pull request payload, or ``None``."""
    if not isinstance(raw, dict):
        return None
    head = raw.get("head") or {}
    value = head.get("sha")
    return value if isinstance(value, str) and value else None


def _map_pull_request(context: Context, raw: Dict[str, Any]) -> Dict[str, Any]:
    """Map a provider pull request into the close-proof shape.

    The full pull-request resource has a ``merged`` boolean, but the smaller
    association shape used by commit and branch listings does not. A non-null
    ``merged_at`` is the portable merged signal, so both shapes are accepted.
    """
    base = raw.get("base") or {}
    repository = (base.get("repo") or {}).get("full_name")
    merged_at = raw.get("merged_at")
    return {
        "number": raw.get("number"),
        "repository": repository or context.issue_repository,
        "state": raw.get("state"),
        "merged": bool(raw.get("merged")) or bool(merged_at),
        "mergedAt": merged_at or "",
        "mergeCommit": raw.get("merge_commit_sha") or "",
        "baseRef": base.get("ref") or "",
    }


def _is_merged(raw: Dict[str, Any]) -> bool:
    """Tell whether a pull-request payload is merged, across both provider shapes."""
    return bool(raw.get("merged")) or bool(raw.get("merged_at"))


def _select_pull_request(
    context: Context, items: Iterable[Any], default_branch: Optional[str] = None
) -> Optional[Dict[str, Any]]:
    """Pick the strongest usable pull request from a listing.

    A merged pull request is stronger proof than an open one, so it wins
    regardless of the provider's listing order. When a default branch is known,
    a merged pull request that targets it outranks one that targets another
    branch, so a release-branch merge cannot mask the valid proof.
    """
    usable = [
        item
        for item in items
        if isinstance(item, dict) and _pull_targets_issue_repository(context, item)
    ]
    merged = [item for item in usable if _is_merged(item)]
    if merged:
        if default_branch:
            for item in merged:
                base = (item.get("base") or {}).get("ref")
                if base == default_branch:
                    return item
        return merged[0]
    return usable[0] if usable else None


def _resolve_pull_request(
    context: Context,
    explicit: Optional[int],
    commits: List[str],
    branch: Optional[str],
    default_branch: Optional[str],
    warnings: List[str],
) -> Optional[Dict[str, Any]]:
    """Resolve the pull request that carries the change.

    The order is explicit number, then commit association, then branch head.
    A merged association wins over an open one because it is the stronger proof.
    """
    runner = Runner(context.settings, context)
    if explicit is not None:
        try:
            raw = runner.api(
                "GET", f"/repos/{context.issue_repository}/pulls/{explicit}"
            )
        except RepoError as error:
            warnings.append(f"pull request {explicit} is not readable ({error.code})")
            return None
        if isinstance(raw, dict) and _pull_targets_issue_repository(context, raw):
            return raw
        warnings.append(f"pull request {explicit} does not target the issue repository")
        return None
    associations: List[Any] = []
    for commit in commits:
        try:
            pulls = runner.api(
                "GET", f"/repos/{context.issue_repository}/commits/{commit}/pulls"
            )
        except RepoError:
            continue
        associations.extend(pulls or [])
    chosen = _select_pull_request(context, associations, default_branch)
    if chosen is not None:
        return chosen
    if branch:
        owner_source = context.push_repository or context.issue_repository or ""
        owner = owner_source.split("/", 1)[0]
        try:
            pulls = runner.api(
                "GET",
                f"/repos/{context.issue_repository}/pulls",
                params={"head": f"{owner}:{branch}", "state": "all"},
            )
        except RepoError:
            pulls = []
        return _select_pull_request(context, pulls or [], default_branch)
    return None


def _commit_containment(
    context: Context, commit: str, default_branch: str, warnings: List[str]
) -> Dict[str, Any]:
    """Prove whether one commit is contained in the issue repository's default branch."""
    runner = Runner(context.settings, context)
    try:
        raw = runner.api(
            "GET",
            f"/repos/{context.issue_repository}/compare/{commit}...{default_branch}",
        )
    except RepoError as error:
        warnings.append(
            f"commit {commit} containment is not readable ({error.code})"
        )
        return {"commit": commit, "contained": False}
    if not isinstance(raw, dict):
        warnings.append(f"commit {commit} containment response is malformed")
        return {"commit": commit, "contained": False}
    behind = raw.get("behind_by")
    contained = (
        raw.get("status") in ("ahead", "identical")
        and isinstance(behind, int)
        and not isinstance(behind, bool)
        and behind == 0
    )
    return {"commit": commit, "contained": contained}


def command_close_check(
    context: Context,
    number: int,
    pull_request: Optional[int] = None,
    commits: Optional[List[str]] = None,
    branch: Optional[str] = None,
) -> Dict[str, Any]:
    """Prove that an issue's change is merged and its required checks are green.

    The proof never mutates the tracker. A squash or rebase merge is proven by
    the merged pull request and checks on its merge commit; a direct push is
    proven by commit containment and checks on the pushed commit. Missing proof
    is reported as ``green: false`` with a reason, never assumed.
    """
    validated = [_validate_commit(item) for item in (commits or [])]
    validated_branch = _validate_ref(branch, "branch") if branch else None
    warnings = context.warnings
    _issue_by_number(context, number)
    default_branch = _issue_default_branch(context, warnings)
    raw_pull = _resolve_pull_request(
        context, pull_request, validated, validated_branch, default_branch, warnings
    )
    pull = _map_pull_request(context, raw_pull) if raw_pull else None
    containment: List[Dict[str, Any]] = []
    if default_branch:
        containment = [
            _commit_containment(context, commit, default_branch, warnings)
            for commit in validated
        ]
    else:
        containment = [{"commit": commit, "contained": False} for commit in validated]

    # A merged pull request proves the change only when it merged into the
    # issue repository's default branch; a release-branch merge is not proof.
    merged = bool(
        pull
        and pull["merged"]
        and default_branch
        and pull["baseRef"] == default_branch
    )
    all_contained = bool(containment) and all(item["contained"] for item in containment)
    proof = merged or all_contained

    anchor: Optional[str] = None
    if merged and pull is not None:
        anchor = pull["mergeCommit"] or _pull_head_commit(raw_pull)
    elif all_contained:
        anchor = validated[-1]
    elif pull is not None:
        anchor = _pull_head_commit(raw_pull)

    checks: Optional[Dict[str, Any]] = None
    if anchor and default_branch:
        status = _pipeline_status(
            context,
            anchor,
            warnings,
            branch=default_branch,
            repository=context.issue_repository,
            rules_repository=context.issue_repository,
            base_branch=default_branch,
        )
        checks = {
            "commit": anchor,
            "required": status["required"],
            "state": status["state"],
            "green": status["required"] != "unknown" and status["state"] == "success",
            "truncated": bool(status["truncated"]),
        }

    reasons: List[str] = []
    if not default_branch:
        reasons.append("the issue repository default branch is not readable")
    if not proof:
        if pull is None:
            reasons.append("no pull request is associated with the issue or commits")
        elif not pull["merged"]:
            reasons.append(f"pull request {pull['number']} is not merged")
        elif default_branch and pull["baseRef"] != default_branch:
            reasons.append(
                f"pull request {pull['number']} targets {pull['baseRef'] or 'an unknown branch'}, not {default_branch}"
            )
        if containment and not all_contained:
            reasons.append(
                f"the commits are not contained in {default_branch or 'the default branch'}"
            )
    if checks is None:
        if anchor is None:
            if validated:
                reasons.append(
                    "the required checks cannot be evaluated without a merged pull request or contained commit"
                )
            else:
                reasons.append("no commit is available to evaluate the required checks")
        elif default_branch:
            reasons.append("the required checks could not be evaluated")
    elif not checks["green"]:
        if checks["required"] == "unknown":
            reasons.append(
                f"the required checks for {default_branch or 'the default branch'} are unknown"
            )
        elif checks["state"] == "none":
            reasons.append("no required checks were reported for the commit")
        else:
            reasons.append(f"the required checks are {checks['state']} rather than success")

    return {
        "issue": number,
        "repository": context.issue_repository,
        "defaultBranch": default_branch or "",
        "pr": pull,
        "containment": containment,
        "checks": checks,
        "green": bool(default_branch) and proof and checks is not None and checks["green"],
        "reasons": reasons,
    }


def _decode_log(data: bytes) -> str:
    """Decode a plain or zip-compressed job log into deterministic text."""
    if data[:2] != b"PK":
        return data.decode("utf-8", "replace")
    try:
        archive = zipfile.ZipFile(io.BytesIO(data))
    except (zipfile.BadZipFile, OSError):
        raise RepoError("cli-error", "the job log archive is not readable")
    names = sorted(archive.namelist())
    if len(names) > LOG_ARCHIVE_ENTRIES:
        raise RepoError("cli-error", "the job log archive has too many entries")
    parts: List[str] = []
    for name in names:
        normalized = name.replace("\\", "/")
        if normalized.startswith("/") or ".." in normalized.split("/"):
            raise RepoError("cli-error", f"unsafe log archive entry: {name}")
        info = archive.getinfo(name)
        if info.file_size > LOG_FILE_BYTES:
            raise RepoError("cli-error", f"log archive entry exceeds the size ceiling: {name}")
        try:
            content = archive.read(name).decode("utf-8", "replace")
        except (zipfile.BadZipFile, RuntimeError, NotImplementedError, OSError, zlib.error):
            raise RepoError("cli-error", f"log archive entry is not readable: {name}")
        parts.append(f"=== {name} ===\n{content}")
    return "\n".join(parts)


def _strip_control(text: str) -> str:
    """Remove ANSI escape sequences and non-printing control/format characters."""
    return CONTROL_RE.sub("", ANSI_RE.sub("", text))


def _write_private_file(text: str) -> str:
    """Write a scrubbed log file with mode 0600 under the session temp root."""
    descriptor, path = tempfile.mkstemp(
        prefix="codeops-repo-log-", suffix=".log", dir=_session_temp_root()
    )
    try:
        os.fchmod(descriptor, 0o600)
        payload = text.encode("utf-8")[:LOG_FILE_BYTES].decode("utf-8", "ignore")
        with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
            handle.write(payload)
    except OSError:
        try:
            os.unlink(path)
        except OSError:
            pass
        raise RepoError("cli-error", "the log file could not be written")
    return path


def command_pipeline_logs(
    context: Context,
    run_id: int,
    failed_only: bool,
    full: bool,
    max_lines: Optional[int] = None,
) -> Dict[str, Any]:
    """Return the failed job excerpts and one scrubbed full-log file."""
    if max_lines is not None and not 1 <= max_lines <= MAX_LOG_LINES:
        raise RepoError(
            "invalid-input", f"--lines must be between 1 and {MAX_LOG_LINES}"
        )
    repository = _pipeline_repository(context)
    runner = Runner(context.settings, context)
    jobs: List[Dict[str, Any]] = []
    page = 1
    while page <= 10:
        raw = runner.api(
            "GET",
            f"/repos/{repository}/actions/runs/{run_id}/jobs",
            params={"per_page": PER_PAGE, "page": page},
        )
        batch = raw.get("jobs") if isinstance(raw, dict) else raw
        if not isinstance(batch, list):
            raise RepoError("cli-error", "malformed job listing")
        jobs.extend(item for item in batch if isinstance(item, dict))
        if len(batch) < PER_PAGE:
            break
        page += 1
    selected = [
        job
        for job in jobs
        if not failed_only or job.get("conclusion") in FAILED_CONCLUSIONS
    ]
    truncated = len(selected) > LOG_JOB_CAP
    selected = selected[:LOG_JOB_CAP]
    line_cap = (
        max_lines
        if max_lines is not None
        else (LOG_FULL_LINES_PER_JOB if full else LOG_LINES_PER_JOB)
    )
    total_cap = LOG_FULL_TOTAL_LINES if full else LOG_TOTAL_LINES
    byte_cap = LOG_FULL_EXCERPT_BYTES if full else LOG_EXCERPT_BYTES
    secret_types: List[str] = []
    result_jobs: List[Dict[str, Any]] = []
    sections: List[str] = []
    total_lines = 0
    excerpt_bytes = 0
    for job in selected:
        job_id = job.get("id")
        if isinstance(job_id, bool) or not isinstance(job_id, int) or job_id <= 0:
            raise RepoError("cli-error", "malformed job listing")
        data = runner.api_raw(
            f"/repos/{repository}/actions/jobs/{job_id}/logs"
        )
        text = _decode_log(data)
        if len(text) > LOG_FILE_BYTES:
            # Keep the failure tail and bound the work before control stripping,
            # path rewriting, and entropy scanning.
            text = text[-LOG_FILE_BYTES:]
            truncated = True
        text = _strip_control(text)
        if re.search(r"-----BEGIN [A-Z ]*PRIVATE KEY-----", text) and not re.search(
            r"-----END [A-Z ]*PRIVATE KEY-----", text
        ):
            context.warnings.append(
                "the job log contains an unterminated private key (private-key) and was not written"
            )
            raise RepoError(
                "cli-error",
                "the job log contains an unterminated private key and cannot be made safe",
            )
        scrubbed, matches = scrub_text(text, context.settings.root)
        for match in matches:
            if match["action"] == "redacted" and match["type"] not in secret_types:
                secret_types.append(match["type"])
        # Slice the excerpt from the true tail, even when the full log is
        # larger than the file ceiling.
        lines = scrubbed.splitlines()[-line_cap:]
        allowed = max(0, min(len(lines), total_cap - total_lines))
        if allowed < len(lines):
            truncated = True
        selected_lines = lines[-allowed:] if allowed else []
        final_lines: List[str] = []
        for line in reversed(selected_lines):
            cost = len(line.encode("utf-8")) + (1 if final_lines else 0)
            if excerpt_bytes + cost > byte_cap:
                truncated = True
                break
            final_lines.append(line)
            excerpt_bytes += cost
        final_lines.reverse()
        total_lines += len(final_lines)
        result_jobs.append(
            {
                "id": job_id,
                "name": job.get("name") or "",
                "status": job.get("status") or "",
                "conclusion": job.get("conclusion"),
                "lines": final_lines,
            }
        )
        header, _ = scrub_text(str(job.get("name") or job_id), context.settings.root)
        sections.append(f"=== {_strip_control(header)} ===\n{scrubbed}")
    content = "\n".join(sections)
    if len(content.encode("utf-8")) > LOG_FILE_BYTES:
        content = content.encode("utf-8")[-LOG_FILE_BYTES:].decode("utf-8", "ignore")
        truncated = True
    result: Dict[str, Any] = {
        "jobs": result_jobs,
        "truncated": truncated,
    }
    if secret_types:
        result["secretTypes"] = sorted(secret_types)
        context.warnings.append(
            "the CI log contained credentials; rotate them and review the redacted file"
        )
    result["fullLogPath"] = _write_private_file(content)
    return result


def command_pipeline_workflows(context: Context) -> Dict[str, Any]:
    """List the workflows configured on the push repository.

    The endpoint reads the default-branch registry. A workflow added only on
    the pushed branch may therefore be invisible. An empty result means no
    workflows on the default branch and the protocol reports ``no CI``; an
    unreadable result is ``not triggered`` with a warning.
    """
    repository = _pipeline_repository(context)
    runner = Runner(context.settings, context)
    collected: List[Dict[str, Any]] = []
    total: Optional[int] = None
    page = 1
    while page <= (DEFAULT_LIST_CAP // PER_PAGE) + 1:
        raw = runner.api(
            "GET",
            f"/repos/{repository}/actions/workflows",
            params={"per_page": PER_PAGE, "page": page},
        )
        batch = raw.get("workflows") if isinstance(raw, dict) else raw
        if not isinstance(batch, list):
            raise RepoError("cli-error", "malformed workflow listing")
        if total is None and isinstance(raw, dict):
            reported = raw.get("total_count")
            if isinstance(reported, int) and not isinstance(reported, bool):
                total = reported
        collected.extend(item for item in batch if isinstance(item, dict))
        if len(batch) < PER_PAGE:
            break
        page += 1
    workflows = [
        {
            "name": item.get("name") or "",
            "path": item.get("path") or "",
            "state": item.get("state") or "",
        }
        for item in collected[:DEFAULT_LIST_CAP]
    ]
    return {
        "repository": repository,
        "total": max(total or 0, len(workflows)),
        "workflows": workflows,
        "truncated": len(collected) > DEFAULT_LIST_CAP,
    }


def build_parser() -> argparse.ArgumentParser:
    """Build the command-line parser for every supported command."""
    parser = argparse.ArgumentParser(
        prog="codeops_repo.py",
        description="Provider-neutral repository adapter.",
    )
    commands = parser.add_subparsers(dest="command", required=True)

    detect = commands.add_parser("detect", help="report provider, repositories, and CLI state")
    detect.add_argument("--host")
    detect.add_argument("--remote")
    detect.add_argument("--branch")
    detect.add_argument("--strict", action="store_true")

    doctor = commands.add_parser("doctor", help="report integration health")
    doctor.add_argument("--format", choices=("json", "table"), default="json")
    doctor.add_argument("--host")
    doctor.add_argument("--remote")

    branch = commands.add_parser("branch", help="branch operations")
    branch_commands = branch.add_subparsers(dest="branch_command", required=True)
    branch_get = branch_commands.add_parser("get", help="read one branch tip")
    branch_get.add_argument("name")
    branch_get.add_argument("--repository", choices=("issue", "push"), default="issue")

    pr = commands.add_parser("pr", help="pull request operations")
    pr_commands = pr.add_subparsers(dest="pr_command", required=True)
    pr_create = pr_commands.add_parser("create", help="create or reuse a pull request")
    pr_create.add_argument("--payload", required=True)

    issue = commands.add_parser("issue", help="issue operations")
    issue_commands = issue.add_subparsers(dest="issue_command", required=True)

    get = issue_commands.add_parser("get", help="read one issue and its comments")
    get.add_argument("number")
    get.add_argument("--full", action="store_true")

    listing = issue_commands.add_parser("list", help="list issues")
    listing.add_argument("--label", action="append", default=[])
    listing.add_argument("--state", choices=("open", "closed", "all"), default="all")
    listing.add_argument("--page", type=int)
    listing.add_argument("--full", action="store_true")
    listing.add_argument("--assignee")
    listing.add_argument("--author")
    listing.add_argument("--milestone")
    listing.add_argument("--search")

    search = issue_commands.add_parser("search", help="search issue titles")
    search.add_argument("--title", required=True)

    find = issue_commands.add_parser("find", help="find an issue by fingerprint")
    find.add_argument("--payload", required=True)

    create = issue_commands.add_parser("create", help="create an issue idempotently")
    create.add_argument("--payload", required=True)
    create.add_argument("--capture", action="store_true")

    update = issue_commands.add_parser("update", help="update an issue body or labels")
    update.add_argument("number")
    update.add_argument("--payload", required=True)

    comment = issue_commands.add_parser("comment", help="post one issue comment")
    comment.add_argument("number")
    comment.add_argument("--payload", required=True)
    comment.add_argument("--capture", action="store_true")

    link = issue_commands.add_parser("link", help="link a child issue to a parent")
    link.add_argument("--parent", required=True)
    link.add_argument("--child", required=True)

    unlink = issue_commands.add_parser("unlink", help="remove a child issue from a parent")
    unlink.add_argument("--parent", required=True)
    unlink.add_argument("--child", required=True)

    close = issue_commands.add_parser("close", help="close an issue")
    close.add_argument("number")
    close.add_argument("--reason", required=True)
    close.add_argument("--duplicate-of")
    close.add_argument("--payload")

    reopen = issue_commands.add_parser("reopen", help="reopen an issue")
    reopen.add_argument("number")

    pin = issue_commands.add_parser("pin", help="pin an issue")
    pin.add_argument("number")

    ref = issue_commands.add_parser("ref", help="render a commit reference")
    ref.add_argument("number")

    label = commands.add_parser("label", help="label operations")
    label_commands = label.add_subparsers(dest="label_command", required=True)
    label_list = label_commands.add_parser("list", help="list every label")
    label_list.add_argument("--host")
    label_list.add_argument("--remote")
    label_list.add_argument("--ignore-repo-config", action="store_true")
    label_create = label_commands.add_parser("create", help="create one label")
    label_create.add_argument("--name", required=True)
    label_create.add_argument("--color", required=True)
    label_create.add_argument("--payload", required=True)

    advisory = commands.add_parser("advisory", help="security advisory operations")
    advisory_commands = advisory.add_subparsers(dest="advisory_command", required=True)
    advisory_draft = advisory_commands.add_parser("draft", help="create a private draft advisory")
    advisory_draft.add_argument("--payload", required=True)

    pipeline = commands.add_parser("pipeline", help="CI pipeline operations")
    pipeline_commands = pipeline.add_subparsers(dest="pipeline_command", required=True)
    pipeline_list = pipeline_commands.add_parser("list", help="list runs for a commit or branch")
    pipeline_list.add_argument("--commit")
    pipeline_list.add_argument("--branch")
    pipeline_status = pipeline_commands.add_parser("status", help="required-check status")
    pipeline_status.add_argument("--commit", required=True)
    pipeline_watch = pipeline_commands.add_parser("watch", help="poll until the required checks settle")
    pipeline_watch.add_argument("--commit", required=True)
    pipeline_watch.add_argument("--timeout", type=int, default=30)
    pipeline_watch.add_argument("--grace", type=int, default=0)
    pipeline_logs = pipeline_commands.add_parser("logs", help="failed job logs")
    pipeline_logs.add_argument("run")
    pipeline_logs.add_argument("--failed", action="store_true")
    pipeline_logs.add_argument("--full", action="store_true")
    pipeline_logs.add_argument("--lines", type=int)
    pipeline_commands.add_parser("workflows", help="list the workflows on the push repository")

    close_check = commands.add_parser(
        "close-check", help="prove an issue can be closed after a merged, green change"
    )
    close_check.add_argument("--issue", required=True)
    close_check.add_argument("--pr")
    close_check.add_argument("--commit", action="append", default=[])
    close_check.add_argument("--branch")

    scrub = commands.add_parser("scrub", help="scrub a draft payload")
    scrub.add_argument("--payload", required=True)

    return parser


def run_command(context: Context, args: argparse.Namespace) -> Any:
    """Dispatch one parsed command to its handler."""
    if args.command == "detect":
        return command_detect(context, strict=bool(args.strict), branch=args.branch)
    if args.command == "doctor":
        result = command_doctor(context)
        if args.format == "table":
            rows = ["Check | Status | Detail"]
            rows.append("--- | --- | ---")
            rows.extend(
                f"{check['name']} | {check['status']} | {check['detail']}"
                for check in result["checks"]
            )
            result["table"] = "\n".join(rows)
        return result
    if args.command == "scrub":
        return command_scrub(context, args.payload)
    if args.command == "branch":
        require_provider(context)
        if args.branch_command == "get":
            return command_branch_get(context, args.name, args.repository)
    if args.command == "pr":
        require_provider(context)
        require_capture(context)
        if args.pr_command == "create":
            return command_pr_create(context, args.payload)
    if args.command == "issue":
        if args.issue_command == "get":
            require_provider(context)
            return command_issue_get(context, _positive_int(args.number, "issue number"), args.full)
        if args.issue_command == "list":
            require_provider(context)
            page = args.page
            if page is not None and page <= 0:
                raise RepoError("invalid-input", "--page must be a positive integer")
            return command_issue_list(
                context,
                labels=args.label,
                state=args.state,
                page=page,
                full=args.full,
                assignee=args.assignee,
                author=args.author,
                milestone=args.milestone,
                search_text=args.search,
            )
        if args.issue_command == "search":
            require_provider(context)
            return command_issue_search(context, args.title)
        if args.issue_command == "find":
            require_provider(context)
            return command_issue_find(context, args.payload)
        if args.issue_command == "create":
            require_provider(context)
            return command_issue_create(context, args.payload, args.capture)
        if args.issue_command == "update":
            require_provider(context)
            return command_issue_update(
                context, _positive_int(args.number, "issue number"), args.payload
            )
        if args.issue_command == "comment":
            require_provider(context)
            return command_issue_comment(
                context,
                _positive_int(args.number, "issue number"),
                args.payload,
                args.capture,
            )
        if args.issue_command == "link":
            require_provider(context)
            return command_issue_link(
                context,
                _positive_int(args.parent, "parent issue number"),
                _positive_int(args.child, "child issue number"),
            )
        if args.issue_command == "unlink":
            require_provider(context)
            return command_issue_unlink(
                context,
                _positive_int(args.parent, "parent issue number"),
                _positive_int(args.child, "child issue number"),
            )
        if args.issue_command == "close":
            require_provider(context)
            duplicate_of = (
                _positive_int(args.duplicate_of, "duplicate target")
                if args.duplicate_of is not None
                else None
            )
            return command_issue_close(
                context,
                _positive_int(args.number, "issue number"),
                args.reason,
                duplicate_of,
                args.payload,
            )
        if args.issue_command == "reopen":
            require_provider(context)
            return command_issue_reopen(
                context, _positive_int(args.number, "issue number")
            )
        if args.issue_command == "pin":
            require_provider(context)
            return command_issue_pin(context, _positive_int(args.number, "issue number"))
        if args.issue_command == "ref":
            require_provider(context)
            return command_issue_ref(context, _positive_int(args.number, "issue number"))
    if args.command == "close-check":
        require_provider(context)
        return command_close_check(
            context,
            _positive_int(args.issue, "issue number"),
            _positive_int(args.pr, "pull request number") if args.pr is not None else None,
            args.commit,
            args.branch,
        )
    if args.command == "label":
        require_provider(context)
        if args.label_command == "list":
            return command_label_list(context)
        if args.label_command == "create":
            return command_label_create(context, args.name, args.color, args.payload)
    if args.command == "advisory":
        require_provider(context)
        if args.advisory_command == "draft":
            return command_advisory_draft(context, args.payload)
    if args.command == "pipeline":
        require_provider(context)
        require_capture(context)
        if args.pipeline_command == "list":
            return command_pipeline_list(context, args.commit, args.branch)
        if args.pipeline_command == "status":
            return command_pipeline_status(context, args.commit)
        if args.pipeline_command == "watch":
            return command_pipeline_watch(
                context, args.commit, args.timeout, args.grace
            )
        if args.pipeline_command == "logs":
            return command_pipeline_logs(
                context,
                _positive_int(args.run, "run id"),
                args.failed,
                args.full,
                args.lines,
            )
        if args.pipeline_command == "workflows":
            return command_pipeline_workflows(context)
    raise RepoError("invalid-input", "unknown command")


VALUE_OPTIONS = {
    "--title",
    "--payload",
    "--label",
    "--state",
    "--page",
    "--parent",
    "--child",
    "--reason",
    "--duplicate-of",
    "--issue",
    "--pr",
    "--search",
    "--assignee",
    "--author",
    "--milestone",
    "--format",
    "--host",
    "--remote",
    "--name",
    "--color",
    "--commit",
    "--branch",
    "--timeout",
    "--grace",
    "--lines",
    "--repository",
}


def _extract_globals(argv: List[str]) -> Tuple[Optional[str], bool, List[str], Optional[str]]:
    """Remove the global options from anywhere in the argument list.

    Option values are preserved even when a value happens to spell a global
    option name, so a search title or payload path is never consumed.

    Returns the root value, the test-clock flag, the remaining arguments, and an
    optional usage error.
    """
    root = None
    test_clock = False
    remaining: List[str] = []
    index = 0
    while index < len(argv):
        item = argv[index]
        if item == "--root":
            if index + 1 >= len(argv):
                return None, False, [], "--root requires a value"
            root = argv[index + 1]
            index += 2
            continue
        if item.startswith("--root="):
            root = item.split("=", 1)[1]
            index += 1
            continue
        if item == "--test-clock":
            test_clock = True
            index += 1
            continue
        if item in VALUE_OPTIONS and index + 1 < len(argv):
            remaining.extend([item, argv[index + 1]])
            index += 2
            continue
        remaining.append(item)
        index += 1
    return root, test_clock, remaining, None


def _emit(
    provider: Optional[str],
    result: Any,
    error: Optional[RepoError],
    warnings: Iterable[str],
) -> None:
    """Print the one neutral envelope object."""
    payload = {
        "ok": error is None,
        "provider": provider,
        "result": result,
        "error": None
        if error is None
        else {"code": error.code, "message": redact_tokens(error.message)},
        "warnings": [redact_tokens(item) for item in warnings],
    }
    print(json.dumps(payload, ensure_ascii=False))


def main(argv: Optional[List[str]] = None) -> int:
    """Parse and execute one command, printing the neutral envelope."""
    argv = sys.argv[1:] if argv is None else argv
    root_text, test_clock, remaining, usage_error = _extract_globals(argv)
    if usage_error:
        print(f"codeops_repo.py: error: {usage_error}", file=sys.stderr)
        return EXIT_USAGE
    parser = build_parser()
    args = parser.parse_args(remaining)
    try:
        provided = Path(root_text).expanduser() if root_text else Path.cwd()
        settings = Settings.build(resolve_toplevel(provided), test_clock)
        settings.host = getattr(args, "host", None)
        settings.remote = getattr(args, "remote", None)
        settings.ignore_repo_config = bool(getattr(args, "ignore_repo_config", False))
    except RepoError as error:
        _emit(None, None, error, error.warnings)
        return error.exit_code

    context: Optional[Context] = None
    try:
        strict = args.command not in ("detect", "doctor", "scrub")
        context = resolve_context(settings, strict)
        result = run_command(context, args)
        _emit(context.provider, result, None, context.warnings)
        return EXIT_OK
    except RepoError as error:
        warnings = list(context.warnings) if context else []
        warnings.extend(error.warnings)
        _emit(context.provider if context else None, None, error, warnings)
        return error.exit_code
    except Exception:
        warnings = list(context.warnings) if context else []
        _emit(
            context.provider if context else None,
            None,
            RepoError("cli-error", "an unexpected internal failure occurred"),
            warnings,
        )
        return EXIT_ERROR


if __name__ == "__main__":
    sys.exit(main())
