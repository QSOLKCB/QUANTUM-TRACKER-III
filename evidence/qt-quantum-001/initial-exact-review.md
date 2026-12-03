# QUANTUM FORGE exact-head review

Reviewed commit: `16f57417c48965a269592a446c2ce37886b817fe`  
Reviewed Git tree: `d4864c92339ca1a30c12aa3e19443f9abca46a09`  
Immediate predecessor: `ae71a5ee42c931ce5a9c9b603d928892a420a445`  
Predecessor tree: `c853b11e12fb5ae8934981c6895ea4349d7b14e5`

The reviewed checkout was `/tmp/qt-quantum-exact`, clean before and after verification. The predecessor is an ancestor of this head. This review made no checkout, source, fixture, Git or GitHub changes; this external report is its only output. It is a review result, not a GitHub approval or permission to merge. This reviewer previously authored the independent boundary tests and expanded the research artifact manifest; that prior contribution is disclosed rather than presented as independent authorship of every tested component.

## Findings

**No blocking finding in the reviewed scope.** One nonblocking display limitation remains:

- **P3 — manual recipe timeline follows edited sample layout.** `src/quantum-ui.js:119` computes manual preview time using the selected sample's current frame count and sample rate, even when the corrected compatibility predicate has disabled synchronization because rate/channels differ from regeneration. For example, keeping the generated PCM bytes but doubling their sample rate makes the manual slider's end time half the original recipe duration, so it cannot display the latter half of the generated model trajectory. The display correctly says manual/PCM-or-layout differs and audio is unaffected. A follow-up can use the regenerated descriptor/receipt timeline for manual model-state selection while retaining the current PCM timeline for the waveform. The current browser gate covers refusal of synchronized mode, not full manual timeline coverage.

The two previously reported synchronization defects are corrected in this head:

1. Worklet preview positions fold forward and ping-pong phase through the same half-open loop/source-frame mapping used by the renderer. The reporting scan remains bounded by the fixed voice/sample banks, runs only at status publication, and allocates no new arrays or objects in the render callback. Existing one-outstanding-report, acknowledgment, 2048-frame interval and stable-idle policies remain intact.
2. Recipe synchronization requires matching canonical PCM digest, sample rate and channel count. With identical PCM and channel layout, current frame count also agrees. Rate/channel changes preserve playable PCM and original provenance while explicitly falling back to manual state display. The browser regression for both changed layouts was inspected; this reviewer did not rerun the full browser suite.

## Executed exact-head verification

```sh
bun test tests/quantum.test.js tests/quantum-boundaries.test.js tests/worklet.test.js tests/raw-project.test.js tests/signal-engine.test.js
uv run --no-project python scripts/reference_quantum.py --check
# From evidence/qt-quantum-001/research:
sha256sum --check SHA256SUMS
```

- Focused suite: **35 passed, zero failed, 3705 assertions** across five files, Bun `1.4.5 (a7733435c)`.
- Independent Python reference: PASS under uv-selected Python `3.13.14`; fixture SHA-256 remains `ce1e778b9614befc0d7af5ca4d3807d8b29914d755d73414e747303a7fc4edf1`.
- All six committed research artifacts pass `SHA256SUMS` in this fresh checkout. `research/.gitattributes` marks CSV as `-text`, preserving the original independent Python bytes rather than changing the recorded hashes to fit checkout conversion.
- Independently recomputed all **54 source hashes** and **26 artifact hashes** listed by `evidence/qt-quantum-001/validation.json`; **zero mismatches**.
- Independently recomputed the **three source hashes** in the research parameter manifest; **zero mismatches**. The split pure generator contract is included.
- HEAD/tree and clean working state were checked again after the tests. The full repository/browser/archive/CI gates belong to the integrating agent and are not claimed as executed by this review.

## Numerical and provenance assessment

The pure validator prevents circular computation through the project model and admits bounded resolved descriptors before PCM rendering. Maximum frame, oscillator-site, coin-site, trajectory and metadata limits remain explicit; expensive model work stays in the generator worker. Stored PCM remains independently playable after save/load without regeneration or Python.

The Cayley propagator's exact-arithmetic unitarity is distinguished from second-order approximation to continuous evolution. Independent matrix-exponential trajectories, complex Gram/energy checks, diagonal eigenphases, periodic-walk dense references and maximum-ring normalization checks remain passing. E8's 240 roots and the 99-entry ternary bijection remain preparation identities, without lattice synthesis or correction claims.

Generator receipts retain the original rendered asset's hash and dimensions through edits. Imported receipts are bounded project metadata, not authenticated attestations. Regeneration plus comparison supplies a separate consistency check. The committed manifest identifies the independent oracle, mathematical generator and split validator source bytes, explicit WAV/envelope/quantization parameters and DFT scaling.

The evidence accurately distinguishes D1 comparisons, repeated local PCM, unverified cross-environment D2, numerical simulation, artistic mapping and physical claims. Single worst-domain render observations are not represented as distributions; observed RSS is not represented as peak memory. Snapshot-driven visuals are explicitly delayed, not sample-accurate video. Negative admission/preview findings and their corrections are retained. No new claim of quantum hardware, physical discovery, entanglement or verified QEC recovery was found.

## Review disposition

The exact reviewed head has no identified blocker in these numerical, provenance and audio-status integration checks. Retain the P3 manual-preview timeline item as a follow-up or address it with a new candidate and targeted verification. Owner review, complete applicable CI and musical/hardware acceptance remain separate gates. No merge, release, tag or approval action was performed.
