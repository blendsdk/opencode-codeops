# File-size decisions

> Written only by the `assess-file-size` skill. One row per file; the newest verdict wins.
> **CodeOps Artifact Schema**: 1

| Path | Verdict | Reason | Lines | Date |
|------|---------|--------|-------|------|
| scripts/codeops_file_size.impl.test.mjs | keep-whole | One implementation suite for one helper; the rename, registry, and platform cases share the same fixtures; splitting would duplicate the harness | 492 | 2026-12-01 |
| scripts/codeops_file_size.py | keep-whole | One CLI helper; measure, changed, and record share the path resolver, registry, and rename map; a split would export internals or duplicate state | 729 | 2026-12-01 |
| scripts/codeops_file_size.spec.test.mjs | keep-whole | One specification suite for one helper; every case shares the same git fixture, runner, and registry builders, so a split would duplicate the harness | 756 | 2026-12-01 |
