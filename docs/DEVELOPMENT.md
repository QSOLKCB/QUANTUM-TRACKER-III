# Development and verification

The active v0.1.0 candidate has a dependency-free browser runtime and archive-integrity verification. To verify the foundation from a checkout:

```sh
python3 scripts/verify_archive.py
```

This script needs Git and Python 3; no package install. The CI job uses the same check. A shallow checkout is sufficient because it compares the archived subtree object ID to the recorded baseline.

## Toolchain

- Bun: unit/property tests, test runner, local development utilities. CI pins Bun 1.3.3. Use `bun test`; no npm CLI or mandatory Node.js.
- Python: stdlib references first; use uv run, uv add and uv lock for explicitly justified dependencies. Pin the Python version and lock dependencies when introduced.
- Python Playwright: actual browser integration, audio lifecycle and offline fixture tests. Pin browser/tool versions; browser setup is a development-only dependency.
- GCC/Clang and Emscripten: optional C99/WASM kernels and Schism feasibility. Record versions, flags, licence inventory and artifacts.
- Optional research: NumPy, SciPy, SymPy, QuTiP, mpmath, Matplotlib, Pillow, Manim and FFmpeg, installed only in isolated tooling profiles when needed.

Run the current tests and local application with:

```sh
bun test tests
uvx --from playwright==1.56.0 playwright install chromium
uv run --no-project --with playwright==1.56.0 python scripts/smoke_browser.py
uv run --no-project python -m http.server 8000 --bind 127.0.0.1
```

CI uses uv 0.9.13 and Playwright 1.56.0 for the isolated browser tool; the tool environment is not a fully locked research environment. The smoke test serves only the active app from a temporary subpath. Local browser installation may require OS dependencies. Python reference unit tests beyond browser validation are future work.

## Evidence

Record baseline and candidate commits/trees, command, environment, fixture hashes, observed metrics, failure cases and tolerance. Separate wall-clock measurements from DSP sample-time tests. Browser CI cannot certify physical key-to-speaker latency; use owner acceptance and instrumented hardware tests. Do not call a check green until its result is observed.

SIGNAL references and performance commands (stdlib Python; Bun, no Node executable):

```sh
uv run --no-project python scripts/reference_signal.py --check
bun scripts/performance_observatory.js > /tmp/qt-performance.json
uv run --no-project --with playwright==1.56.0 python scripts/smoke_performance.py --output /tmp/qt-browser-performance.json
```

The Bun benchmark uses Bun's built-in `node:os` compatibility namespace solely for host metadata. This does not add Node/npm as a development or runtime dependency. On the observed Ubuntu 26.04 host, pinned Playwright 1.56 required the Ubuntu24 browser download override; CI remains Ubuntu24 with checksum-pinned Bun1.3.3/uv0.9.13.
