# Read-only reference admission catalog

Inventory for QT-RAW-001 through QT-QUANTUM-001. Paths use `~/` aliases; no personal absolute paths, donor bundles, private assets or upstream implementation source are admitted. Test presence is distinct from executed evidence.

# Audio, engineering and visualization reference inventory

Read-only inventory on 2026-12-03. Paths are portable owner-local locators, not deployment dependencies. All listed repositories were available with clean tracked/untracked Git status at inventory. Exact identities below are observed local HEAD identities, not inferred from repository names. No donor repository was changed. No source, media, generated dataset or private fixture was imported. Existing tests were inventoried, not executed, except the separately reported Schism regression.

Disposition describes admitted research role, not licence relicensing. ORACLE does not claim numerical parity until a target comparison actually executes. ADAPT here admits methodology only; all tracker implementation remains independently authored.

## SONIFICATION

- Identity: `https://github.com/QSOLKCB/SONIFICATION`; available at `~/SONIFICATION`; clean.
- Commit: `2ca65c6540d7051a77ed571b83f5a9df453094ec`. Tree: `96257d5a3beedfc34615226e6f2127d2fb77d2ac`.
- Licence: MPL-2.0; retain file-level source/notices if ever adapted. Root ETQ workflows prohibit PCM, distinct APP/ and sonification/ music laboratories allow their own synthesis.
- Inspected files: `src/etq-model.mjs`, `APP/js/synthesis.js`, `APP/js/audio.js`, `sonification/core/synthesis/envelopes.py`.
- Actual methods: Explicit finite/rate/duration admission; discrete ADSR release from last gate level; seeded additive voices omit partials above 0.47*sampleRate; 2x FM with short smoothing; separate mathematical and receiver contracts.
- Existing tests/evidence: `APP/tests/tests.js`, `tests/test_audio.py`, `tests/test_renderer.py`, `tests/etq-model.test.mjs`.
- Disposition: **ORACLE**. Independent envelopes, bounded rendering, provenance and claim-boundary design. No source/PCM from root ETQ pipelines copied or executed.

## SPECTRAL

- Identity: `https://github.com/QSOLKCB/SPECTRAL`; available at `~/SPECTRAL`; clean.
- Commit: `9287041aebf93b7d33a5bea0a138c7f79024c596`. Tree: `b75768962d8e32b987bb2f99de8e5177fbb61fdb`.
- Licence: MIT at root and APP/LICENSE.txt; nested research components require their own licence checks before copying.
- Inspected files: `APP/js/audio/dsp.js`, `APP/js/audio/wav.js`, `APP/js/ui/spectrogram.js`, `e8_fractal_power_module.py`, `APP/AGENTS.md`.
- Actual methods: Q15 and phase-u32 rendering; explicit clamp/truncation; stereo DC removal and opt-in normalization; PCM16 LE packing; iterative FFT with Hann windows; bounded visual columns. Python power-module unit-norm E8 and heuristic qutrit soft projection are not norm-2/physical-state correctness oracles.
- Existing tests/evidence: `APP/tests/test-runner.js`, `security-tests/`.
- Disposition: **ORACLE**. Use signal-analysis definitions and separate display clock; independently implement DSP. REJECT power-module root scaling and heuristic qutrit state as mission correctness references; DEFER whole-block held modulation without numerical bound.

## E8

- Identity: `https://github.com/QSOLKCB/E8`; available at `~/E8`; clean.
- Commit: `292cc9a41dd08bb8bc48b060c9e36157dbe3d1f0`. Tree: `e52dfb8d7b2c325eb3f96b0c6ce8c3f80a3233cc`.
- Licence: MPL-2.0.
- Inspected files: `e8-core.js`, `audio-core.js`, `tests/smoke.mjs`.
- Actual methods: Exact doubled-integer roots, 112 integer-family plus 128 even-parity half-family; lexicographic ordering; triality graph; formula 14+33q+m; full upstream codebook separately adds fixed bookends 13 and 113.
- Existing tests/evidence: `tests/smoke.mjs`.
- Disposition: **ORACLE**. Independent 240-root norm-2 and 99-entry codebook fixtures for QT-LATTICE preparation only. Do not conflate upstream 101-state selector with the mission 99-state formula.

## E8_MUSIC

- Identity: `https://github.com/QSOLKCB/E8_MUSIC`; available at `~/E8_MUSIC`; clean.
- Commit: `d8e5983d84af03f03a969abe3356dcf80c0e0e97`. Tree: `54a4e79cd080563ac6296f3e60822c5ef80aa4d0`.
- Licence: MPL-2.0; optional translation dependency is a distinct network boundary and not admitted.
- Inspected files: `js/audio-engine.js`, `js/canonical-engine.js`, `js/e8-core.js`, `CANONICAL_SONIFICATION.md`.
- Actual methods: Phase wrapping, seeded tone mapping, stereo pan, explicit PCM/WAV identities; interpretive master has cross-feedback delay, DC blocker, fades, tanh and automatic 0.92 peak normalization. Canonical profile is independently versioned.
- Existing tests/evidence: `tests/audio.test.js`, `tests/canonical.test.js`, `tests/core.test.js`, `tests/formal-conformance.test.js`.
- Disposition: **ORACLE**. Reference recipes, root invariants and receipt structure. Do not copy interpretive auto-normalization into tracker mixer; explicit user action only. No external audio samples admitted.

## PSYCLE-LINUX

- Identity: `https://github.com/QSOLKCB/PSYCLE-LINUX`; available at `~/PSYCLE-LINUX`; clean.
- Commit: `d87fc4ce655d80c2c59b9f0f3f72d14be1e84f44`. Tree: `2046573e7f3ac5d5dbf1fb20301b806fbb81d02a`.
- Licence: Apache-2.0 original scaffolding; cpsycle and imported Psycle C/C++ implementations GPL-2.0-or-later where headers state it; component exceptions documented in LICENSING.md, THIRD_PARTY_INVENTORY.md and PHASE6B_CPP_THIRD_PARTY_NOTICES.md.
- Inspected files: `UPSTREAM_ARCHITECTURE.md`, `cpsycle/audio/src/sequencer.c`, `cpsycle/audio/src/itmodule2.c`, `cpsycle/audio/src/sampler.c`, `LICENSING.md`.
- Actual methods: Beat/line/tick bridge, work splitting at tracker boundaries, delayed retrigger ordering, logical-channel mapping; IT loader speed-to-lines mapping and compressed sample bit-block handling.
- Existing tests/evidence: `tests/phase6c_sequence_order.py`, `tests/phase6c_bpm_lpb_tick.py`, `tests/phase6c_historical_it.py`, `phase6c/evidence/sequencer-delayed-retrigger/`.
- Disposition: **ORACLE**. Behavioral architecture and independent tracker comparisons only; no GPL core incorporation. External historical SickMaate fixture explicitly not redistributed by donor: not admitted.

## Audio-To-Video

- Identity: `https://github.com/QSOLKCB/Audio-To-Video`; available at `~/Audio-To-Video`; clean.
- Commit: `6cd8839764b4926de4bcc71463014886bcdf1aa2`. Tree: `59194f8ac488cd9f399e1849c3d59328d0363d0b`.
- Licence: Apache-2.0 surrounding application; a2v/etq.py is MPL-2.0; bundled DejaVu has separate notices.
- Inspected files: `a2v/scopes.py`, `a2v/visualizer.py`, `docs/visualizers.md`, `docs/optimization.md`, `docs/etq.md`.
- Actual methods: Frame-local deterministic visualization; rising-zero-crossing trigger on stronger stereo channel; mid/side vectorscope; precomputed radial basis and bounded cached static grids.
- Existing tests/evidence: `tests/test_scopes.py`, `tests/test_optimization.py`, `tests/test_styles.py`, `scripts/benchmark_visuals.py`.
- Disposition: **ORACLE**. Original Canvas scope can independently use frame-local windows and stereo phase-preserving plots. Native Pillow/FFmpeg pipeline deferred; no media imported.

## SAW-1

- Identity: `https://github.com/QSOLKCB/SAW-1`; available at `~/SAW-1`; clean.
- Commit: `e709a89bc6213d1cc63ba494c7541d3ee1ba1b83`. Tree: `cca0fb3c2e15b13ac3a477fce55739a225c914b1`.
- Licence: MPL-2.0 utilities; CC-BY-4.0 original note/metadata; private closed-source lab, MP3 evidence and third-party material excluded from grant.
- Inspected files: `analysis/audio_probe.py`, `LICENSE.md`, `AGENTS.md`, `artifacts/manifest.json`, `SAW1.lean`.
- Actual methods: Hash-checked input identity, FFmpeg mono f32 decode, 2-second Hann rFFT power, RMS, spectral centroid/bandwidth/85% rolloff. Source assumes positive spectral energy; independent analyzer must handle silence explicitly.
- Existing tests/evidence: `scripts/validate_metadata.py`, `SAW1/`, `FORMALIZATION_1_2_1.md`.
- Disposition: **ORACLE**. Independently reproduce basic RMS/Hann spectral formulas with silence and bounded-input handling; REJECT importing private application/source/audio as demonstrations. Formal pair algebra is unrelated to DSP correctness.

## schismtracker

- Identity: `https://github.com/schismtracker/schismtracker.git`; available at `~/schismtracker`; clean.
- Commit: `5c96862b2796f7ec950404412fa384a19f27859b`. Tree: `80b579fb9d70f1f5541284af6a8978dd6355a5b9`.
- Licence: GPL-2.0-or-later in relevant source headers; COPYING GPLv2. AGENTS disallows LLM-authored contributions to Schism; no modifications made.
- Inspected files: `fmt/it.c`, `fmt/its.c`, `schism/main.c`, `schism/audio_playback.c`, `schism/config.c`, `sys/sdl2/audio.c`, `sys/sdl2/init.c`, `sys/sdl2/mt.c`, `configure.ac`.
- Actual methods: Native IT header/sample parsing and packed-mask cache; offline headless diskwriter; SDL backend abstraction with optional dynamic loading; native event loop and filesystem.
- Existing tests/evidence: `test/harness.c`, `test/tempfile.c`, `test/cases/`, `build/schismtrackertest`.
- Disposition: **ORACLE**. Exact native external oracle; GPL code remains outside Apache core. Isolated source-only WASM feasibility inspection; compilation blocked by absent emcc, no port success claimed.

## OPT

- Identity: `https://github.com/QSOLKCB/OPT`; available at `~/OPT`; clean.
- Commit: `071fedcae596f7254bbd47bbd1c55e168c5fcfd3`. Tree: `dbea3b449b5d1f8785182813bb1410c1f83e00ca`.
- Licence: Apache-2.0 original catalog/examples; external donors have separate restrictions.
- Inspected files: `README4AI.md`, `OPTIMIZATION-PROBLEM.md`, `CATALOG.md`, `optimizations/OPT-DSP-001-control-rate-sparse-vector-dsp.md`, `examples/invariant_elision.py`, `examples/hybrid_execution.py`.
- Actual methods: Define correctness/resource/evaluation contract first; finite exact identity discriminators only exclude equality; serial/parallel paid-lifecycle comparison; DSP control/sample-rate separation with explicit approximation bounds.
- Existing tests/evidence: `tests/test_invariant_elision.py`, `tests/test_hybrid_execution.py`, `tests/test_execution_evidence.py`.
- Disposition: **ADAPT**. Admit methodology only, no copied implementation: immutable workload fixtures, retained scalar path, alternating paired trials, complete identity and failed-attempt retention. Source timings are not tracker speedup claims.

## RIVET

- Identity: `https://github.com/QSOLKCB/RIVET`; available at `~/RIVET`; clean.
- Commit: `64454066afe1de6a020a376045a7b9bea4a934c2`. Tree: `e5aa68282e9df012885d9148cd04853ba6e40950`.
- Licence: MPL-2.0.
- Inspected files: `core/rivet.c`, `AGENTS.md`, `RUNTIME-PLAN-v1.md`, `ARCHITECTURE-v2.md`.
- Actual methods: Fixed-capacity command registry and event loop validate state before use; duplicate command identifiers rejected; explicit unsupported capability result; bounded caller-owned state.
- Existing tests/evidence: `tests/`, `examples/r1_headless.c`, `examples/r8_browser_proof.c`.
- Disposition: **DEFER**. Architecture reference for finite capability contracts and refusal to infer execution from compilation. A C interface/runtime is unnecessary for the current ES-module tracker; no core imported.

## RUNE

- Identity: `https://github.com/QSOLKCB/RUNE`; available at `~/RUNE`; clean.
- Commit: `d491910c9356ba132ed9a0c9b585bd82e8543a29`. Tree: `ec01ff1b5b1f614496606eea6a90f24192a12db1`.
- Licence: MPL-2.0.
- Inspected files: `src/ring.c`, `src/arena.c`, `src/operation.c`, `R7-MEMORY-WALL-STUDY.md`, `AGENTS.md`.
- Actual methods: Fixed caller-owned ring storage with separately validated cursors, two-span wraparound, exact nonmutating failure; reusable arenas and operation receipts; source-bound measurement methodology.
- Existing tests/evidence: `tests/test_ring.c`, `tests/test_arena.c`, `tests/test_operation.c`, `tests/test_r7_clock.c`.
- Disposition: **DEFER**. Finite storage/transaction design reference. No generic C substrate required for browser DSP; no performance transfer claimed.

## NEXUS

- Identity: `https://github.com/QSOLKCB/NEXUS`; available at `~/NEXUS`; clean.
- Commit: `ac9ef5ac79008b46be3351c57cab946b93dd37e8`. Tree: `03cdef54ea3a0c0ffc9c85a3f911bc59069b42b1`.
- Licence: MPL-2.0.
- Inspected files: `src/sonify.rs`, `src/transit.rs`, `src/exec.rs`, `src/ve/lattice.rs`, `docs/FORMALISATION.md`.
- Actual methods: Bounded strand representation of centre-transit field; deterministic event map finite-validates frequency and gain, maps radius to gain and x/radius to pan; equations explicitly artistic receiver choices; complete-state browser/Rust conformance fixtures.
- Existing tests/evidence: `tests/boundaries.rs`, `tests/cli.rs`, `tests/test_evidence.py`, `examples/web_reference.rs`.
- Disposition: **ORACLE**. Trajectory-to-control normalization and reproducibility design; no Rust/browser engine copied; theorem coverage is not audible quality or physical validation.

## ROADRUNNER

- Identity: `https://github.com/QSOLKCB/ROADRUNNER`; available at `~/ROADRUNNER`; clean.
- Commit: `0e33162d8eec8619b0fa8c578043fd3b2e0d7034`. Tree: `2bf5a45a20639a102ff38723a53a0eb1061c9051`.
- Licence: Apache-2.0.
- Inspected files: `src/roadrunner.c`, `include/roadrunner.h`, `benchmarks/compare.py`, `docs/BENCHMARKS.md`, `AGENTS.md`.
- Actual methods: Immutable CSR graph, deterministic reusable query workspace, allocation overflow guard, exact shortest paths; AB/BA native comparison binds graph/query/checksum and rejects behavioral mismatch; zero timings become inconclusive.
- Existing tests/evidence: `tests/test_roadrunner.c`, `tests/test_benchmark_comparison.py`, `tests/test_benchmark_oracle.py`.
- Disposition: **ADAPT**. Methodology only: matched repeated A/B trials, correct-result gate, raw retained samples and explicit timer-resolution limits. Routing engine deferred as unrelated to current audio hot path.

## VIZ

- Identity: `https://github.com/QSOLKCB/VIZ`; available at `~/VIZ`; clean.
- Commit: `90a3ab3e72d7f46f3e8e99b1dbd5a68182f4c363`. Tree: `c9d75a2880b8ee26c5b5c2a15705cd6783b3b8dc`.
- Licence: MPL-2.0.
- Inspected files: `js/audio-reactive.js`, `js/visuals.js`, `js/etq-core.js`.
- Actual methods: AnalyserNode fftSize 2048 with reusable time/frequency arrays, RMS of centered byte-domain time data, bounded 96-bin snapshots, Canvas/SVG graph and geometry receivers.
- Existing tests/evidence: `tests/etq-core.test.js`, `tests/static.test.js`.
- Disposition: **ORACLE**. Snapshot-only display architecture; do not promote browser AnalyserNode bytes to canonical PCM numerical identity. Do not copy microphone/network paths or auto-request recording.

## res-rag-viz

- Identity: `https://github.com/QSOLKCB/res-rag-viz`; available at `~/res-rag-viz`; clean.
- Commit: `71dd4b6e9eee347a841eb4797365840a82d6d103`. Tree: `59f5089c302ed9863b688e9afc000ef368f868a9`.
- Licence: MPL-2.0.
- Inspected files: `js/core.js`, `js/audio.js`, `js/visuals.js`.
- Actual methods: Finite validated receipt tables, strict JSON/canonicalization, parameter-to-frequency/FM/filter/pan artistic mapping, reusable 2048-sample analyzer buffers, bounded spectrum snapshots; PCA/correlation visual exploration.
- Existing tests/evidence: `tests/core.test.js`, `tests/static.test.js`.
- Disposition: **DEFER**. General trajectory mapping and receipt/UI design reference. Domain-specific RES=RAG interpretation and experimental theory not needed for current engines, not admitted as physics facts.

## Schism native verification and WASM feasibility

- Observed checkout commit `5c96862b2796f7ec950404412fa384a19f27859b`, tree `80b579fb9d70f1f5541284af6a8978dd6355a5b9`: both match owner baseline.
- `build/schismtracker` SHA-256: `658f33e7b0376bd8ef51c854f23e67d9a73a56f263165690cf8c219349dcf499`: exact owner binary match.
- Installed GCC `15.2.0 (Ubuntu 15.2.0-16ubuntu1)`; `pkg-config --modversion sdl2`: `2.32.10`; `pkg-config --modversion libutf8proc`: `3.1.0`.
- After inspecting `test/harness.c` and `test/tempfile.c`, executed `~/schismtracker/build/schismtrackertest` with a fresh temporary working directory. Exit 0; **308 passed, 0 failed**; reported elapsed 1.512 seconds. Full log retained in `evidence/qt-raw-001/schism-native-tests.log`; this is a native regression run, not IT target-render parity.
- `schism/main.c` option table and headless path confirm `--headless --diskwrite=OUTPUT.wav INPUT.it`. WAV versus AIFF depends on output suffix, `%c` selects multichannel export. No command was guessed. Headless still initializes/saves config; later oracle runs must use an isolated copy of the verified binary beside an empty `portable.txt`, supported by `schism/config.c`, to protect owner settings and hooks.
- Native `event_loop` uses an infinite `for (;;)` with event polling; browser integration needs yielding rather than retaining that loop unchanged.
- `sys/sdl2/init.c` uses SDL dynamic symbol/function-pointer loading when enabled; browser build needs an admitted static SDL path. `schism/loadso.c` contains native dlopen/LoadLibrary handling.
- `sys/sdl2/audio.c` uses SDL audio devices/callbacks/locks; `schism/audio_playback.c` performs buffer reallocation and native format conversion. A browser AudioWorklet bridge must be separately evaluated, not assumed safe.
- `sys/sdl2/mt.c` provides threads/mutex support. Browser threading would need appropriate deployment headers and isolation; a nonthreaded path needs investigation.
- Native file selection, persistent config, and imports use filesystem paths. Browser files/downloads require explicit virtual-filesystem/user-gesture adapters.
- `configure.ac:333` requires `libutf8proc`; absence fails configuration. Native library presence does not provide a WASM build.
- `emcc` is unavailable on PATH. No Emscripten build was attempted, no isolated port checkout needed for this read-only assessment, no successful port or command transcript claimed. A compilation experiment remains blocked pending an approved local toolchain.
- GPL remains outside the Apache core. No Schism code generated or modified; its AGENTS contribution prohibition is respected.

## Admission notes for RAW FORGE

Use independent integer byte conversion with explicit sign extension and exact endian tests. Independently reproduce RMS = sqrt(mean(x²)), DC = mean(x), peak = max(abs(x)), and a declared Hann-window spectrum; silence has a defined zero spectrum. SOURCE SHA-256 and rendered PCM SHA-256 identify different layers. E8_MUSIC automatic normalization is not admitted into normal tracker playback. SAW-1 audio is private evidence and is not a demonstration source. SPECTRAL reference methods do not justify expanding parser input or output budgets.

No test or timing from a donor certifies the tracker. These reports are source inspection and the explicitly recorded native Schism test execution only.


# Mathematical and quantum reference inventory

Inspection date: 2026-12-03. Read-only local snapshot; no research scripts, tests, native tools or proof builds executed. No source, fixtures, datasets or binaries are admitted by this inventory. Paths use home-relative notation. Every Git checkout below was available and `git status --short` was empty when inspected. Exact identities are local snapshots, not assertions that remote main or a published release currently equals them.

Repository-root AGENTS contracts were read where present. Their evidence/claim and preservation rules informed this inventory; no reference repository was modified. Inventory is selective source-level inspection, not a complete audit. Dispositions below govern reference use, not a claim that upstream tests pass.

## NS

- Identity: `https://github.com/QSOLKCB/NS`; available at `~/NS`; clean.
- Commit: `66206230bc8504dc57808468adac6f1b5ffd39b4`.
- Tree: `8d4e40fe285d77f67c3eeffd7d3019734cfdff6b`.
- Licence: Apache-2.0 code/tests/schema; LICENSES.md reserves explicit CC-BY-4.0 marked research prose and third-party notices.
- Inspected algorithms/files: src/ns_lab/solver.py: deterministic RK4 periodic 3D pseudo-spectral Taylor–Green reference; spectral.py: FFT derivatives, divergence-free projection, strict two-thirds de-aliasing; diagnostics.py and artifacts.py separate state diagnostics and receipts.
- Existing tests/evidence: tests/test_solver.py inspects divergence residual, viscous energy, repeated state identity, changed-parameter identity, strict de-aliasing, nonfinite parameters and unstable integration reporting. Precision-referee and ledger tests are present; not run here.
- Disposition: **ORACLE**. Future bounded offline fluid trajectories or independently authored Taylor–Green analytic envelopes. Keep NumPy simulation outside AudioWorklet. The present mission needs a trajectory adapter, not a CFD solver; numerical regularity does not prove continuum regularity.

## NS-SIM

- Identity: `https://github.com/QSOLKCB/NS-SIM.git`; available at `~/NS-SIM`; clean.
- Commit: `1573ce65788da369f269fb7d3ab19506799a2561`.
- Tree: `60211f0ef5e71e01b54f391037219d951c3efcd4`.
- Licence: Apache-2.0 at root; no different notice found in inspected numerics/solver files.
- Inspected algorithms/files: src/ns_sim/numerics.py: periodic backward divergence, forward gradient, centered derivatives and Laplacian. solver.py: pressure Jacobi iteration, mean removal, explicit residual/iteration reporting, finite CPU step. receipt.py/canonical.py: experiment identity surfaces.
- Existing tests/evidence: tests/test_verification_phase2.py includes second-order Poiseuille and Taylor–Green refinement, parameter-regime guards, cavity/cylinder reference gates. tests/test_solver.py, test_runtime.py and CUDA comparison tests exist. Not executed.
- Disposition: **ORACLE**. Useful finite state and residual patterns, declared dt/backend and physical-validation separation. Possible imported vorticity/energy trajectories; do not transplant the simulation or claim benchmark validation from this inventory.

## YANG-MILLS

- Identity: `https://github.com/QSOLKCB/YANG-MILLS`; available at `~/YANG-MILLS`; clean.
- Commit: `998501be9b886a477424fb77b45a68c396aabde8`.
- Tree: `baa052be42c94d1fd6a2b9e84e576b26d332a5b1`.
- Licence: MPL-2.0, including inspected reference/rust/src/su3.rs. No code copied; original equations/independent implementation avoids incorporating covered files.
- Inspected algorithms/files: reference/rust/src/su3.rs: three-by-three complex matrices, eight Gell-Mann generators T=lambda/2, bounded matrix exponential using scaling/Taylor terms, group residual gates. Constants: tolerance 5e-12, coefficient bound 64, 64 Taylor terms. su3_lattice.rs and path_holonomy.rs preserve lattice/path conventions.
- Existing tests/evidence: Rust inline tests and scripts/test_su3_contract_validation.py, scripts/test_path_contract_validation.py, related machine-contract validators. No test or finite-lattice benchmark rerun.
- Disposition: **ORACLE**. The SU(3) matrix algebra is relevant to checking a three-level unitary model. Reference only; QUTRIT should independently specify Hermitian H and compare trajectories with a separate Python matrix method. No mass-gap or continuum inference.

## COSMO

- Identity: `https://github.com/QSOLKCB/COSMO`; available at `~/COSMO`; clean.
- Commit: `51bdc9221553b06668168d1d8c21ec245b9b6707`.
- Tree: `ba2c65493b2759cfd7356320a597fc7ac8871300`.
- Licence: MIT root LICENSE; retain notices if source ever admitted. No code/artifacts copied.
- Inspected algorithms/files: cosmo_core/dynamics.py: explicit six-state deterministic cycle, modular iteration, transition witnesses and reachability. cosmo_core/ecc.py: extended Hamming (8,4,4) SECDED, nibble encoding, single-bit correction and two-bit detection. State names are explicitly symbolic vocabulary.
- Existing tests/evidence: tests/test_phase_c.py, tests/test_phase_b2.py through b5.py, tests/test_phase_d.py and formal-source provenance scripts. Inspected implementation docstrings/contracts; tests not run.
- Disposition: **DEFER**. Finite cycles could provide a future authored composition schedule; conventional SECDED can illustrate error/correction but is not qutrit Hamiltonian evolution. Neither warrants adding an engine in the current four milestones.

## CTC

- Identity: `https://github.com/QSOLKCB/CTC`; available at `~/CTC`; clean.
- Commit: `9b365dc08f774fba346905d2ba3c9a11ea12506d`.
- Tree: `0237a4d7e4fbfaff451bc20073ff38ec619bbd01`.
- Licence: Apache-2.0 root LICENSE.
- Inspected algorithms/files: src/ctc/model.py: bounded positive-coupling capability dynamics, exact Fraction intermediates around binary64 inputs, RK4 stages, rejection barriers and capped epochs. saturation.py: x/(x0+x). timescale.py: positive-floor recurrences and explicit under/overflow rejection.
- Existing tests/evidence: tests/test_model.py, test_saturation.py, test_timescale.py, test_verification.py and test_review_regressions.py; deterministic reference scenarios and reference/SHA256SUMS exist. Not run.
- Disposition: **DEFER**. Generic smooth saturated trajectories or timing sequences are possible musical data, with all cognitive interpretations discarded. Implement the trajectory interface first; no need to bind the app to the full social model.

## EDGEWALK

- Identity: `https://github.com/QSOLKCB/EDGEWALK`; available at `~/EDGEWALK`; clean.
- Commit: `b850c1d8650cd7bd1bfcd17640f00e28e0d1226d`.
- Tree: `41d4d9c7d5543bb8e1f3d918f373988d5ebf1383`.
- Licence: Apache-2.0 root LICENSE; source/fixtures retain their declared source identities.
- Inspected algorithms/files: edgewalk/core.py: exact bit-packed GF(2) RREF/nullspace/span, Golay generator 0xAE3, CSS parity, Tanner graph, adjacency-checked 303-step schedule, domain-separated walk receipt. etq.py verifies external ETQ bundles rather than reconstructing missing provenance.
- Existing tests/evidence: tests/test_evidence.py, test_controls.py, test_physical_cli.py and test_proof_conformance_bridge.py; proofs/spark and proofs/lean are separate authority surfaces. No proof compiler or tests run.
- Disposition: **ORACLE**. Useful distinction between graph adjacency, deterministic walk schedules and quantum amplitudes. Its Tanner walk is not a coined quantum walk; implement the latter independently. Future QEC GLITCH needs exact error and recovery checks, not just audible corruption.

## UFT-ID-3.0

- Identity: `https://github.com/QSOLKCB/UFT-ID-3.0.git`; available at `~/UFT-ID-3.0`; clean.
- Commit: `bb745ce65abbfafd569e182a455504292f70be27`.
- Tree: `a044fafbc10f331981b984b879d4bbab4fb6f9c2`.
- Licence: MIT root LICENSE; external papers/corpora retain source restrictions. No research artifacts copied.
- Inspected algorithms/files: experiments/lib/information.py: finite probability validation, Shannon entropy, row-stochastic matrix validation/application, coarse-graining and explicit fail-closed invariants that survive python -O. Source contracts separate state, dynamics, observation, recovery and interpretation.
- Existing tests/evidence: tests/test_information_comparability.py, test_pr2_finite_results.py, test_reproducibility_tooling.py and many contract/proof-audit regression tests. None executed.
- Disposition: **ORACLE**. Use independent finite probability and normalization guards for qutrit/walk trajectories. A deterministic receipt proves identity under its encoding, not physical truth or recoverability.

## QAI-UFT

- Identity: `https://github.com/QSOLKCB/QAI-UFT.git`; available at `~/QAI-UFT`; clean.
- Commit: `5311460ada59d54852beef8578e0b991d49cc8bd`.
- Tree: `695427efe8b32ba1f37202260ce4fbc3202b7146`.
- Licence: No root LICENSE. README shows CC-BY-4.0 badge; src/tensor_phase_cube.py separately says MIT, without a full component licence manifest. Other React component licence scope unresolved; no admission.
- Inspected algorithms/files: src/tensor_phase_cube.py constructs an N^3 complex grid multiplied by time-dependent global phase; its seeded RNG is set but no random draw is used in the inspected function. src/components/QutritStateDisplay.tsx updates amplitudes/phases using Math.random at 200 ms intervals; no normalization or Hamiltonian evolution.
- Existing tests/evidence: No dedicated test directory located at top level. package/source inventory is React/Vite presentation-oriented. No scripts executed.
- Disposition: **REJECT**. Reject the qutrit widget as a scientific or deterministic numerical oracle. Defer visual inspiration and phase-cube source until licensing and scientific scope are resolved. Calling a global phase factor self-duality in comments does not prove that property.

## TFT

- Identity: `https://github.com/QSOLKCB/TFT.git`; available at `~/TFT`; clean.
- Commit: `5cdc27bf8722b0841d2dba8ba5a0740c51138e08`.
- Tree: `d34973eb5e7bac66ee2a1d56f2998f323d21ff42`.
- Licence: CC-BY-4.0 root LICENSE, including current source scope absent a contrary notice. Do not copy code into Apache core without a deliberate component licensing decision; independent algorithms only.
- Inspected algorithms/files: src/tft/resonance.py: real symmetric matrix validation, seeded SO(n) rotations, T→RTR^T, eigenvalue/Frobenius residuals, analytic signal/quadrature and finite min-max spectral pitch mapping. Constant spectra map to midpoint; overflow-resistant normalization handles extreme span. experiment.py bounds generated samples at 6,000,000.
- Existing tests/evidence: tests/test_resonance.py, test_experiment.py, test_artifacts.py, test_metadata.py and test_cli.py. Not run; evidence from source/tests inventory only.
- Disposition: **ORACLE**. Good independent reference for quadrature and explicit artistic eigenvalue mapping, plus nonfinite/overflow edge cases. Not a physical tensor-field solver. Keep normalization choices audible and documented rather than introducing hidden gain normalization.

## BLOCH

- Identity: `https://github.com/QSOLKCB/BLOCH`; available at `~/BLOCH`; clean.
- Commit: `907c7234a2d9f02b04d2058d8e01f81c7f658b99`.
- Tree: `ab7bd4ada3418585ccef021b21589ce5ad117d7c`.
- Licence: MPL-2.0 root and file SPDXs. No source copied.
- Inspected algorithms/files: js/bloch-core.js: normalized S2 vectors, Rodrigues rotations, exponential/log maps, octahedral LUT encoding, parallel tangent transport, quantized path frames, domain-separated SHA chains, geometric/holonomy witnesses. js/bloch-audio.js maps LUT x to pitch, y to equal-power pan, errors to envelope/glide and hash-derived noise.
- Existing tests/evidence: tests/core.test.js tests hash vector, geometry and recorded state contracts; tests/browser-tests.js and static.test.js exist. No execution.
- Disposition: **ORACLE**. Useful geometric visualization and phase-sensitive artistic mapping reference. A Bloch sphere describes two-level pure states; it is not a complete qutrit state space. The donor audio normalizes peak to 0.9 after rendering; do not inherit that hidden gain policy in QT.

## TAS

- Identity: `https://github.com/QSOLKCB/TAS`; available at `~/TAS`; clean.
- Commit: `655569f871dae259bb0dbe56e0045e61864ce758`.
- Tree: `f51d368df91ca9bcfa8d823554cd6460a02e90e4`.
- Licence: MPL-2.0 root LICENSE. No source copied; source/ material treated as reference-only, not a sample collection.
- Inspected algorithms/files: js/physics.js: finite state sanitization, normal-incidence impedance reflection/transmission, path phase and attenuation, Hann array apodization, rectangular acoustic modes and bounded field computation. js/audio.js: named mode/reflection→audible-frequency mapping, bounded stereo rendering, WAV encoding.
- Existing tests/evidence: tests/physics.test.cjs, tests/audio.test.cjs, tests/layout.test.cjs and tests/static_check.py are present; not run.
- Disposition: **ORACLE**. Possible explicit field-slice/phase trajectory inputs and modal additive synthesis reference. Audible rendering is an artistic reduction of a declared acoustic model, not a medical or biological validation.

## SDMT-TATE-LAB

- Identity: `https://github.com/QSOLKCB/SDMT-TATE-LAB`; available at `~/SDMT-TATE-LAB`; clean.
- Commit: `2eebbc50a88d34868b1b29d7dfdb501acb1ea40b`.
- Tree: `93980b4e529bf8d188506045ead6090e624919b6`.
- Licence: MPL-2.0 root LICENSE and README notice. No implementation or supplied data copied.
- Inspected algorithms/files: js/model.js: original synthetic baseline/riblet/geometry/powered scenarios sampled at 30 Hz for 30 seconds; CSV/JSON histories with aliases, missing-value preservation and an energy ledger. js/audio.js maps finite force/power channels logarithmically into bounded audio controls; 30-second WAV path.
- Existing tests/evidence: tests/lab.test.mjs and tests/test_openfoam_to_lab.py, including parser and source/energy distinction. Not run. tools/openfoam_to_lab.py was inventoried, not executed.
- Disposition: **ORACLE**. Useful trajectory import design: missing quantities must remain unknown, shaft power remains explicit, source data and derived mapping stay separate. Adopt those requirements in original adapter code; do not claim force signatures validate propulsion hypotheses.

## GALAXY

- Identity: `https://github.com/QSOLKCB/GALAXY`; available at `~/GALAXY`; clean.
- Commit: `f219bb427b3a9b0c93900169d903f48f410ae67a`.
- Tree: `83742145ee6f79a5d14a83c07113904b3cc3399f`.
- Licence: Mixed scope: root Apache-2.0, but NOTICE.md preserves MPL-2.0 on galaxy-core.js/app.js/renderer.js/rotation-lab.html/style.css and associated tests. mutual-gravity.js and nbody-clock.js explicitly Apache-2.0. UFF data has separate provenance/NOTICE; not copied.
- Inspected algorithms/files: mutual-gravity.js: finite input/intermediate checks, softened pair expansions, bounded tree depth, paired accelerations and leapfrog integration. nbody-clock.js: fixed-rate clock, elapsed clamp 0.1 s and max steps, never increases dt to catch up with rendering.
- Existing tests/evidence: tests/ and scripts/bench-mutual-gravity.mjs plus retained evidence contain validation/performance surfaces. Historical CPU/GPU receipts were not rerun or promoted as QT measurements.
- Disposition: **ORACLE**. Use independent bounded-clock/snapshot principles so graphics cannot dictate audio time; orbital trajectories are future numeric series. Heavy N-body/GPU implementation is unnecessary in these milestones.

## GLUBALL

- Identity: `https://github.com/QSOLKCB/GLUBALL`; available at `~/GLUBALL`; clean.
- Commit: `d25da2a1ade877e2fe048fd4dabf019728cb25e7`.
- Tree: `0869f355127578e8bf81f676ae21c3a2db997f9d`.
- Licence: MPL-2.0 root and inspected JS file SPDXs. No source incorporated.
- Inspected algorithms/files: gluball-core.js: independent (2,3) torus-knot centerline and derivative, host-torus normal/frame and mesh; not retired VORTEX geometry. phase2-core.js: exact BigInt floor(iL/R) sampling, optional separately named phi-Weyl sequence, canonical/domain-separated SHA receipts, integer sonification events with metadataOnly=true.
- Existing tests/evidence: tests/smoke.mjs, tests/phase2.mjs, tests/release-preflight.mjs and sealed test-vectors/phase2-v1.json. GPU evidence is separate and was not read as model validation or executed.
- Disposition: **ORACLE**. Useful independent torus formula check and audio/visual provenance separation. Current TORUS needs only phase geometry; no integration of frozen GLUBALL topology/runtime contracts. Triality labels and ternary metadata do not establish topology or physics.

## QEC v177.2 downloaded source archives

Identity: archive top-level `QEC-177.2/`, repository identified inside as `QSOLKCB/QEC`. The download filenames and supplied release URL identify the intended source release. Archive SHA-256 is the exact available identity; no Git commit is inferred from its folder name.

- `~/QEC-177.2.tar.gz`: 82316900 bytes; SHA-256 `f0a00a6584497f094d0c0b73fa0a6f8ae5e9324a3a8e58dbff17cef55bb4edb0`.
- `~/QEC-177.2.zip`: 83743927 bytes; SHA-256 `286de5dc0385b735c3ee9ff687c76aa41d9f6b95262a15ef8e12f84bc2432962`.

Both archives were discovered by actual home-directory inventory. The tar member table was read and selected text members were inspected directly with Python tarfile; no archive was extracted and no member was executed. The source README still says v177.1 and Python metadata is described there as 173.0.0. These are retained metadata differences, not silently rewritten or interpreted as evidence that the tar is another release.

Licence: root MPL-2.0. `docs/LEGAL_THIRD_PARTY.md` confirms QEC-authored content uses MPL-2.0; optional css-decoupling and fusion-qec donors have separate MIT notices. No GPL/AGPL code or QEC implementation enters the Apache application. QEC remains **ORACLE**; copying even a small covered implementation would require explicit component licensing treatment.

Inspected finite-field/correction implementation:

- `src/qec/decoder/qutrit/gf3.py`: exact integer GF(3) normalization, rectangular matrix validation, Gaussian-elimination rank and span membership.
- `src/qec/decoder/qutrit/stabilizer.py`: `(x|z)` Weyl errors with global phase omitted, symplectic syndrome `a·z-b·x mod 3`, independent commuting check validation, bounded-weight Pauli enumeration and exact logical distance search.
- `src/qec/decoder/qutrit/exact.py`: bounded coset-leader table, immutable sparse one-site syndrome plan, collision rejection unless representatives differ by a stabilizer; correction remains checked through scalar syndrome computation.
- `viz/qutrit-core.js`: independent browser exact GF(3) model, cyclic [[5,1,3]]3, Shor [[9,1,3]]3 and ternary Golay [[11,1,5]]3 matrices; redundant first/second harmonic observation and third-harmonic dark invariant.
- `src/qec/sonify/qutrit_harmonics.py` / `docs/QUTRIT_HARMONIC_QEC.md`: finite characters `exp(2πihs/3)`, unitary DFT power identity, distinction between informative and state-dark harmonics; sonification is an observation channel, not what makes the code correct.

Existing evidence inspected: `tests/test_qutrit_harmonics.py` covers ambiguity, incomplete receiver, disagreement, dark-invariant corruption, Parseval and the ETQ 303-address bijection; `tests/test_qutrit_harmonic_cycle.py` enumerates admitted errors through correction. Documentation states 40 cyclic weight-one, 72 Shor weight-one, and 3,608 Golay weight-one/two nonidentity cases. Those counts are source claims and test intent; this inventory did not execute them. `tests/test_qutrit_css_decoupling_conformance.py` and MIT donor fixture provenance are available for a later isolated conformance task.

Reproducibility contracts inspected: canonical sorted compact UTF-8 JSON; explicit seeded RNG and logical-coordinate SHA-derived subseeds; deterministic metadata and runtime measurement off for repeated byte-identical benchmark artifacts; immutable historical receipts; hashes are byte commitments, not authenticity or correctness by themselves. Retain timings/runtime metadata outside deterministic payloads.

Rejected scientific substitutions:

- `src/qec/sims/qutrit_coupling.py` maps discrete labels 0/1/2 to multipliers 1.000/1.001/0.998. This is an authored deterministic field mapping, not normalized complex state or unitary quantum evolution. **REJECT** as the QUTRIT dynamics oracle.
- `src/qec/visualization/trajectory_audio.py` maps min-max-normalized spectral lambda values to 220–440 Hz, drift to amplitude, transitions to clicks, with classification-dependent closing motifs. This is useful mapping inspiration only; its concatenated allocations and lack of QT resource preflight make it unsuitable for direct runtime admission.
- QEC ETQ uses 101 check labels × 3 symbols = 303 addresses. It is not the QT ternary MIDI codebook (33×3=99), and neither count is the 240 E8 roots.

Recommended independent QT implementation/verification:

- Implement a declared three-dimensional complex state, Hermitian Hamiltonian and independently checked unitary propagator; do not derive physical dynamics from labels, phasor displays or classical syndrome tables.
- Implement the finite coined walk separately with explicit periodic or reflecting shift, normalization and small-step identities. EDGEWALK adjacency and QEC correction are different contracts.
- Keep the trajectory schema finite and bounded with explicit normalization, constant-series policy, interpolation and target ranges; use admitted numeric arrays, not an expression evaluator or arbitrary source execution.
- Use exact GF(3) and error/recovery fixtures only in future QEC GLITCH work, after independent exhaustive checks and provenance/licence admission. No correction claim is required or justified for v0.5 artistic corruption.

No new dependency is needed for this inventory. No tests or hardware measurements are reported as passed.

## Admission outcome through QUANTUM FORGE

The preceding inventory records source inspection, separately from executed implementation evidence. The four stacked candidates admit original RAW conversion/editing and Python vectors, an independent IT subset with original fixtures and an external Schism oracle, original scalar SIGNAL DSP, and original bounded mathematical generators. No donor source or research dataset was copied.

For QUANTUM, generic normalized numeric trajectories provide a useful interface for future NS/NS-SIM diagnostics and geometric/model outputs without importing physical assumptions. The admitted contour is authored locally. Qutrit dynamics use a stated real-symmetric Hamiltonian and Cayley propagator, checked by an independent Python matrix exponential; the finite coined walk has its own dense-operator oracle. E8 and the 99-note ternary mapping receive exact preparation fixtures only. Heuristic state widgets, different root scaling and QEC label-to-frequency multipliers remain rejected as correctness references. Full QEC recovery, density-matrix dissipation, lattice instruments and physical-model adapters remain deferred.

Original independent arrays, WAV, CSV, spectrum, SVG and parameter/checksum manifests are admitted under `evidence/qt-quantum-001/research/`. They contain no reference-repository source or private musical material. Executed results and claim classes appear in the milestone evidence and post-commit reports; the inventory itself is not a blanket execution or licence approval.
