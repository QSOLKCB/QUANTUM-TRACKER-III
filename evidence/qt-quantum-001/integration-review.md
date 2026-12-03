# QT-QUANTUM-001 uncommitted integration review

Baseline commit: `ae71a5ee42c931ce5a9c9b603d928892a420a445`

Baseline tree: `c853b11e12fb5ae8934981c6895ea4349d7b14e5`

This review concerns the uncommitted QUANTUM source snapshot recorded below. It is not an exact-commit approval. The owner-facing browser suite was reported passing by the integrating agent; this reviewer inspected its coverage and ran the additional small reproductions described here. No full-suite or browser run is claimed by this review. The numerical engines themselves are outside the principal integration scope; their independent numerical review belongs to the separate research/algorithm evidence.

## Q1 — medium: ping-pong telemetry exposes phase instead of source position (corrected during review)

Original location: `src/worklet.js:41`, consumed by `src/quantum-ui.js:153–159`.

`Mixer` stores an unfolded triangular-wave phase for a ping-pong loop. The new worklet status copied `voice.pos` directly into `previewPosition`; the UI treated it as a source-frame index. After adding a ping-pong loop to a generated instrument and loading its matching recipe, the visual timeline could move forward while audio read backward and could visit frames beyond the loop end. Audio interpolation itself remained correct.

The executed independent frame-index fixture with loop `[2,7)` and 128 rendered frames reported preview position 8 while the next emitted sample corresponded exactly to source frame 4. Script/result: `/tmp/qt-quantum-preview-probe.js` and `/tmp/qt-quantum-preview-probe.json`.

The integrating agent then authorized this reviewer to modify only `src/worklet.js` and `tests/worklet.test.js`. The correction maps the selected voice phase through its admitted forward/ping-pong source-position function before writing the scalar status field. It adds no render-time arrays, objects, search beyond the existing bounded voice/bank scans, or extra reports.

The extended existing mock-port regression uses a fractional resampling step and nonzero loop start: expected source position `14/3`, previous reported phase `16/3`. Before correction it failed exactly on that mismatch (0 pass, 1 fail, 927 assertions). After correction the existing combined worklet test passed (1 pass, 0 fail, 1,153 assertions). The added checks cover selected bank index, immutable previous clone, reused status record, minimum reporting interval, blocked pending reports, Panic clearing preview fields, and return to stable-idle suppression. The prior SIGNAL limiter-reset correction remains intact.

Logs: `/tmp/qt-quantum-preview-before.log`, `/tmp/qt-quantum-preview-after.log`. This is an implementation correction followed by a targeted test, not independent self-approval of the changed final candidate.

## Q2 — low: hash-only recipe matching can mislabel altered sample layout as synchronized (parent correction inspected)

Location in reviewed snapshot: `src/quantum-ui.js:93–96` (`same = hash === data.receipt.pcmSHA256`) and the source-time computation in `paint`; current model intentionally permits edited sample metadata while retaining original generator provenance.

A portable project can retain exactly the generated PCM bytes while changing the current sample rate or channel interpretation. The metadata remains valid because the original recipe describes the original generated asset. Recipe loading verifies the PCM hash but not the current rate/channel layout, then marks the visuals synchronizable. `paint` divides source frame by the current sample rate although visual points carry the original generator's time coordinates.

Executed reproduction: generate 160 stereo frames at 8 kHz, retain original PCM, change current sample rate to 16 kHz, serialize and deserialize successfully. PCM SHA-256 still matches the recipe. At source frame 80 the display computes 0.005 s while the original model snapshot time is 0.010 s. Script/result: `/tmp/qt-quantum-layout-probe.js` and `/tmp/qt-quantum-layout-probe.json`. The audio follows the stored sample metadata correctly; the defect is synchronization labeling and geometry selection.

Suggested correction: permit synchronized recipe mode only when the PCM digest **and** the stored sample rate/channel layout agree with the regenerated receipt (and source frame count agrees). Otherwise retain the existing manual-preview fallback with wording covering both PCM and layout changes. Do not reject legitimate edited PCM merely to make provenance agree; retain the original receipt and distinguish its model from current playback. A browser regression can load a modified standalone instrument project, reload its recipe and verify manual mode during audition.

While this report was being written, the integrating agent added rate/channel equality to the matching predicate and updated the manual-fallback wording. The new browser cases alter rate and channel layout in standalone instruments, reload the recipe, audition actual worklet output and require manual visualization mode. This reviewer inspected that correction and the new test cases, but did not execute the browser suite. The changed UI/browser hashes are in the post-correction identity file below. PCM digest plus channel equality also establishes the same current frame count for the admitted Int16 layout.

## Integration assessment

- Generation is performed in a module worker. Descriptors reject unknown fields, invalid versions, nonfinite data and out-of-domain parameters before model/PCM work. Source engines impose finite duration, sample, oscillator/site/step, trajectory and visual-snapshot bounds. Main-thread trajectory JSON is limited to 120 KiB and admitted numeric series to 4,096 values.
- The workbench admits one active worker, disables its generation controls while busy and terminates it on completion, worker error, postMessage failure or the 20-second UI deadline. The deadline is a UI timer, not a guaranteed wall-clock kill during an independently stalled main thread. Models remain computationally bounded regardless. Replacing the project prevents result admission; changing selected sample during asynchronous preview hashing also rejects the preview. There is no direct user Cancel control; the bounded deadline is the available recovery mechanism.
- Candidate sample admission validates against per-sample and aggregate asset limits before assigning the new project. A failed worker result or append preserves the prior project. Expensive numerical computation is not put in `AudioWorklet.process()`.
- Receipts are bounded data with validated generator schema/version, engine, frame/rate/channel agreement with the descriptor, digest syntax and finite normalization diagnostics. Original PCM dimensions are checked when retained. Loaded receipts are provenance supplied with the project, not cryptographically trusted attestations; loading a recipe regenerates model PCM and compares its digest. No receipt field or numeric series executes code.
- Saving an instrument packages PCM and descriptor/receipt in an ordinary portable project. Existing PCM playback does not run the generator or require Python. Edited PCM retains its original generator receipt rather than silently rewriting the claimed source model.
- The animation loop consumes bounded model snapshots and worklet source positions; it never posts a note or changes the audio clock. Q1 and Q2 are synchronization defects at that boundary. Walk playback explicitly uses the final distribution while manual preview shows walk-step history, avoiding a false live-evolution claim.
- Status remains a preallocated record with two additional scalar fields. Voice selection scans at most 24 live slots then four arrangement slots; sample lookup scans the admitted bank. Telemetry retains the one-outstanding-report acknowledgment gate, 2,048-rendered-frame minimum and the corrected limiter-counter idle transition. Browser clone/dispatch allocations remain distinct from application render-callback allocation.

No critical/high-severity project-loss, source-execution, unbounded-worker or preventable render-callback-allocation defect was found in the inspected integration. This is a scoped review, not proof that no defects remain.

## Reviewed source identity

Initial snapshot SHA-256 (also retained in `/tmp/qt-quantum-integration-review-hashes.json`):

| File | SHA-256 |
| --- | --- |
| src/quantum-ui.js | d67579c8f512d74bdee3b1b950af80244f5596dbd4d603a6acc421037d8e30bf |
| src/app.js | 864d7219de8e70dc41acf0b1d0d1a69d92c06f16b6d25eeb047d4b75258990b5 |
| src/model.js | a921b19c62c1f755bb6401f56e4bb4456c95f34254fe477cb1fdff39f3e2f1e5 |
| src/worklet.js | 42520be7856ec8ccfc501a0f295f6f29a950ab450459c92e9ae2f4a706162037 |
| src/generator-worker.js | a7c2cd71c2f9a61ba58323885def2908bf1982683e1bf097827c524f75772b95 |
| src/generator-contract.js | 69ae3628f4121a040f7c91fb0acc835d1cc77a72ddf6618cd9f80f1882e8f306 |
| src/quantum.js | 6f061444246f60a9955f982dc95f7b1d87cf2192e2ae2e9b6fa7cdd313a67f63 |
| src/engine.js | 4d987a46ed5638b4bc01145e680bb95bcbb447df79af234a073559e129531cbc |
| tests/quantum-boundaries.test.js | 0935ba8bcb9427ac9974c1b22bf4fb88bac8d2581f84cea7956e5e79000b556a |
| scripts/smoke_browser.py | 937f3eb478ad0ff2bb3cc2bdede4b53443eb3ca1c736a05b89a67315173372d3 |

Post-Q1-correction identities, including the changed worklet test, are retained separately in `/tmp/qt-quantum-integration-review-current-hashes.json`. Other integration work may continue after this report, so it must not be presented as approval of a later unrecorded snapshot. Only the two explicitly authorized Q1 source/test files were edited by this reviewer. No commit, push, approval, merge, tag or release was performed.
