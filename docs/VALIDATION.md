# Validation and evidence gates

## Foundation

The archive verifier must show the exact archived Git tree matches the pre-transition main tree. This checks paths, blobs and file modes transitively; it does not rerun native MUSIC tests. The foundation contained no browser or DSP implementation. The v0.1.0 candidate adds those components; see [KEYJAZZ](KEYJAZZ.md).

## First musical release acceptance gates

- WAV and bounded raw 8-bit PCM import from local files, including non-audio bytes; invalid lengths, oversized files and malformed inputs rejected without altering current work.
- Keyboard audition: at least two octaves, configurable octave, overlapping notes, repeated note policy, no unintended edits, key-up/focus-loss/panic stops voices. Step entry advances correctly, live capture if admitted has documented quantization.
- Pattern/order playback, tempo/speed, deterministic event ordering, sample reference integrity; no dropped or stuck note under bounded load. Sample loops and tune semantics documented if implemented.
- Conservative initial audio level; explicit user gesture, no NaN/Infinity, finite PCM, no silent clipping claims. Offline WAV export with valid container and portable project round trip.
- Actual browser tests for context lifecycle, keyboard input, worklet output, import/save/export and deployment under a subpath. Chromium baseline; Firefox/WebKit results reported separately. Owner listening test on real hardware.
- Measure key-event-to-render scheduling and physical audio latency separately. Record buffer sizes, sample rates, browser/backend, sample workload, underruns and percentile distributions. No numeric latency guarantee before measurement.

## Determinism levels

D0: identical canonical event stream for specified inputs. D1: numerically equivalent PCM within predeclared tolerance, alignment and metrics. D2: identical PCM bytes under specified renderer/toolchain. Do not promote D0/D1 to D2 without evidence. SHA-256 of rendered files is not proof of correct physics or signal mapping.

## Later gates

Module formats: declared IT/XM/S3M/MOD subsets, malformed fixtures, no silent semantic loss, comparison against pinned native reference and independent oracle; preserve unsupported features or explicitly reject.

DSP: impulse/frequency response, aliasing where relevant, finite outputs, clipping, voice exhaustion, bounded render deadlines, A/B measurements. Models: exact math properties or numerical convergence and independent reference. Visuals: shared timeline, dropped frames cannot change audio events, resource limits and reduced motion. Plugins: licence and trust review, schema/version compatibility, failure isolation, bounded resources and no unsupported security claims.

Evidence receipt: source commit/tree, toolchain versions, parameters, fixture and output hashes, commands, observed results, omissions, tolerances, operator and claim class. Release requires owner authorization and applicable exact-head CI/review; physical listening remains separate.

## RAW FORGE candidate

`bun test tests` adds all integer formats/endian orders, 24-bit sign extension, float nonfinite policy, stride/offset/trailing frames, independent Python amplitude/DFT/hash vectors, immutable transforms, edit identities, history limits, v1 migration/v2 portability and loop seam/reflection checks. `python3 scripts/reference_raw.py --check` independently regenerates committed fixture values. Browser smoke retains the baseline exact WAV assertion and adds actual looped Keyjazz, reinterpretation, crop/undo/redo, failed-edit preservation and retained-source round trips. See `evidence/qt-raw-001/`. Physical listening and latency remain owner acceptance checks.

## MODULE HERITAGE candidate

Tests distinguish structural PCM/events, canonical QT events, native-original versus native-export PCM, and QT versus native rendering. Seven independent Python fixtures undergo 14 Schism renders; exact equality for those native pairs does not imply QT/native PCM equivalence. The browser imports, auditions, plays and exports a supported module, then rejects truncation while preserving the project. IT sample-mode OFF is explicitly retained through project save/load and is not the QT key-release envelope. See `evidence/qt-module-001/` and the compatibility matrix.
RAW provenance regression: a source imported at 8 kHz mono is reinterpreted at 16 kHz stereo, edited and round-tripped. `originalInterpretation` must retain the original rate, channels and decoding options, while the current interpretation tracks the new result. A legacy v2 sample without this optional receipt remains loadable and must not receive invented original metadata. WAV receipts preserve the parsed PCM payload layout. Receipt version, asset dimensions, ranges and 2 KiB bound reject malformed values.

## SIGNAL FORGE candidate

Independent Python fixtures cover four filter responses (384 impulse values, 20 frequency values), ADSR, oscillator frequency and delay timing. Integrated tests preserve the prior scalar path, check voice ownership/stealing/reuse, stereo volume/pan/mute/solo, effect bypass, finite overload output, mixed IT/SIGNAL note-off and live/offline PCM at different block lengths including the two-second tail. Browser smoke exercises worker generation, actual Keyjazz, instrument setting/save/load, mix/effects and nonzero finite WAV. Performance commands record environment, percentile distributions, alternating visualization/effect trials and observed memory; no hardware latency claim.

## QUANTUM FORGE candidate

An independent Python complex matrix exponential checks Cayley trajectories and second-order convergence; a dense walk operator checks complex amplitudes, interference and normalization. Boundary checks cover inner products, Hamiltonian expectation, all admitted ring sizes at maximum depth, full-precision 4096-value trajectories, invalid descriptors and original-PCM receipt preservation through edits. Independent enumeration verifies 240 E8 roots of squared norm two and all 99 forward/inverse codebook pairs. These identities do not establish physical hypotheses.

The browser renders and actually auditions each admitted engine, checks state cursors against reported source-frame positions, rejects a nonfinite trajectory without replacing the project, downloads receipts and reloads a self-contained instrument before optional model regeneration. Every predecessor browser assertion remains enabled, including the original PCM hash. Evidence separates numerical accuracy, software bounds, artistic mapping and single-observation worst-domain worker timings. See `evidence/qt-quantum-001/`; exact commit/tree and CI identities belong in post-commit PR reports.
