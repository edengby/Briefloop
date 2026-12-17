# Environment freeze

| Item | Value |
|------|--------|
| OS | Windows 10.0.26300 |
| Node | (see `package.json` engines / local `node -v` on RC machine) |
| Vitest | 188 tests PASS in remediation session (52 files) |
| Next build | PASS after remediation |
| Docker RC | Not rebuilt in this session |

**Working tree notes:** Remove stray `{m.runMigrations()` file before release commit. Regenerated proof-output and PPTX binaries may be noise — review before commit.