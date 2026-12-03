# Development and verification

The foundation is documentation plus archive-integrity verification. It has no app runtime, package install or generated assets beyond the static banner. To verify the foundation from a checkout:

```sh
python3 scripts/verify_archive.py
```

This script needs Git and Python 3; no package install. The CI job uses the same check. A shallow checkout is sufficient because it compares the archived subtree object ID to the recorded baseline.

## Planned toolchain

- Bun: unit/property tests, test runner, local development utilities. Pin the exact Bun version on the first implementation PR. Use `bun test`; no npm CLI or mandatory Node.js.
- Python: stdlib references first; use uv run, uv add and uv lock for explicitly justified dependencies. Pin the Python version and lock dependencies when introduced.
- Python Playwright: actual browser integration, audio lifecycle and offline fixture tests. Pin browser/tool versions; browser setup is a development-only dependency.
- GCC/Clang and Emscripten: optional C99/WASM kernels and Schism feasibility. Record versions, flags, licence inventory and artifacts.
- Optional research: NumPy, SciPy, SymPy, QuTiP, mpmath, Matplotlib, Pillow, Manim and FFmpeg, installed only in isolated tooling profiles when needed.

Once the app and tests exist, the intended local commands are:

```sh
bun test
uv run python -m unittest discover -s tests/python
uv run python scripts/smoke_browser.py
uv run python -m http.server 8000
```

These commands other than archive verification are future contracts, not currently runnable app tests.

## Evidence

Record baseline and candidate commits/trees, command, environment, fixture hashes, observed metrics, failure cases and tolerance. Separate wall-clock measurements from DSP sample-time tests. Browser CI cannot certify physical key-to-speaker latency; use owner acceptance and instrumented hardware tests. Do not call a check green until its result is observed.
