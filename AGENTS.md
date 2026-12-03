# AGENTS.md — QUANTUM TRACKER III

## Mission and authority

Build an independent browser-native tracker and experimental audiovisual instrument. Read README.md, ROADMAP.md, docs/ARCHITECTURE.md, docs/VALIDATION.md and THIRD_PARTY_NOTICES.md before implementation. Work on one bounded mission per PR. Owner decisions supersede proposals; this document is not permission to merge, release, publish private research, install software on the owner's machine or activate external services.

## Operating discipline

- Inspect exact HEAD, tree, working state, existing checks and relevant contracts before work. Record baseline and candidate SHAs; distinguish executed evidence from inference.
- Preserve Git history, archive trees, licence notices, prior evidence and owner assets. Never rewrite or delete archive contents to fix active code. Changes to historical snapshots require separate owner approval.
- Use vanilla HTML/CSS/ES modules and Web APIs; Bun for JS tests and tooling, uv run for Python, uv add/uv lock only when justified. Standard library first. No mandatory Node/npm, bundlers, Docker, Kubernetes, cloud or backend. Development installs are not runtime dependencies. Pin toolchain versions and dependencies before claiming reproducibility.
- C99/WASM, C++, Rust, Faust, Csound, SuperCollider, Pure Data, Strudel, Hydra and shader toolchains are optional adapters, not mandatory dependencies. Preserve exact upstream revisions and notices; do not copy GPL/AGPL code into the Apache core without an explicit licence decision.
- Prefer direct inspectable code, bounded memory and numerical correctness. No speculative optimizations without measured comparison; report negative results.
- Keep the audio thread bounded: no network, blocking I/O, locks, unbounded loops, logging or avoidable allocation in the render callback. Use fixed-capacity event/voice queues, sample-index timing and clear overflow policies. Never let visual frame rate drive audio.
- User gesture gates audio, conservative initial gain, panic/all-notes-off, finite sample validation, bounded file decoding. Treat imported files as inert; no automatic code execution, eval, external plugin fetching or native process launch.
- Maintain unsaved work on failed imports. Validate project schemas and lengths before allocation. No automatic microphone capture or telemetry. Native bridges are optional and explicit.
- Define tests for normal, boundary and adversarial cases. Bun tests do not substitute for browser audio tests. Independent Python references where appropriate; hardware listening and physical latency require explicit evidence.
- Record reproducibility level: D0 events, D1 numerical tolerance or D2 identical PCM under a declared renderer. Never assert browser-wide bit equality without verification.
- Label art, formal math, software properties, simulations and perceptual results separately. Do not imply audible gravity, quantum hardware or physical discoveries.
- PR descriptions include scope, exact candidate SHA, commands, results, limitations and regression risks. Request exact-head review, require green applicable CI and explicit owner authorization before merging or tagging. No self-approval, bypass or force-push.

## Foundation boundary

The archived MUSIC tree is historical, not active code. The first app mission is KEYJAZZ, not an omnibus port. All future integrations remain proposals until admitted by tests and licensing review.
