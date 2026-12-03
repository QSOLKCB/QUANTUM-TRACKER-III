# Performance observatory — SIGNAL candidate

These are observed SOFTWARE PROPERTY measurements, not hardware latency or hard-real-time guarantees. No optimization or parallel renderer was adopted. OPT/ROADRUNNER methodology informed bounded identical fixtures and alternating comparisons; no implementation was copied. The previous scalar engine is retained at `tests/oracles/module-engine.js`, with only its import path changed, and is checked for exact default-path PCM.

## Render measurements

Bun 1.4.5, Linux 7.0.0-44/glibc2.43, AMD Ryzen 9 5950X 16-Core Processor. 48 kHz, 128-frame blocks (2.6667 ms nominal interval), 128 warmup blocks, eight rounds of 512 measured blocks per configuration. Effects order alternates forward/reverse each round; the same looping PCM and note choices are used. Timing-array allocations belong to the harness, outside Engine.render.

| Voices | Effects | Median ms | p95 ms | p99 ms | Worst ms |
| --- | --- | --- | --- | --- | --- |
| 1 | bypass | 0.0092 | 0.0143 | 0.0321 | 0.0767 |
| 1 | filter-delay | 0.0115 | 0.0153 | 0.0157 | 0.0227 |
| 1 | full-chain | 0.0172 | 0.0260 | 0.0276 | 0.0463 |
| 8 | bypass | 0.0237 | 0.0289 | 0.0407 | 0.3073 |
| 8 | filter-delay | 0.0258 | 0.0264 | 0.0307 | 0.0788 |
| 8 | full-chain | 0.0319 | 0.0331 | 0.0365 | 0.0718 |
| 24 | bypass | 0.0562 | 0.0592 | 0.0610 | 0.0729 |
| 24 | filter-delay | 0.0593 | 0.0623 | 0.0640 | 0.0987 |
| 24 | full-chain | 0.0654 | 0.0688 | 0.0705 | 0.0806 |

No measured block exceeded the nominal interval in this run. This does not prove absence of browser/device underruns. Offline 3.84-second fixture: median 15.396 ms, 249.4 times real time. Observed process snapshots: JS heap 4316221 bytes, RSS 57409536 bytes. These are highest sampled observations, not an instrumented allocation trace or guaranteed peak.

## Browser observations

Chromium 141.0.7390.37, Playwright 1.56.0, 48 kHz. Three AB/BA pairs of 90 rAF intervals compare visualization disabled/enabled on the same one-voice 400 Hz loop. Both medians were 16.70 ms; p95/p99/worst about 16.80 ms. Headless rAF quantization and environment scheduling limit this result; no performance improvement is inferred. The committed exploratory receipt was collected during development and binds every staged source file; exact-candidate revalidation is recorded in the post-commit report.

DOM keydown to first voiced status: six samples, median 29.00 ms, p95~33.80 ms, p99~34.28 ms, worst 34.40 ms. This includes the 2048-frame reporting interval and message dispatch; it is explicitly not key-to-sample-onset or speaker latency.

A real 200 ms main-thread busy loop followed by a 120 ms deliberate status-ack hold retained at most one outstanding status. After acknowledgement the frame counter had advanced 15872 frames (0.331 s); no catch-up message burst or sub-2048-frame report interval occurred. Stable idle produced no additional reports. This observes sample-clock progress, not physical audible continuity.

## Allocation and state discipline

Voice slots, envelope fields, channel gains/meters and delay/reverb buffers are preallocated. Source inspection and integrated stress tests find no application-created objects/arrays, logging, locks or I/O in Engine.render/AudioWorklet.process. Configuration, PCM decoding and synthesis are outside process; synthesis runs in a worker. The status object and typed meter array are reused, with one outstanding acknowledged report and stable-idle suppression. Browser message cloning and internal dispatch remain implementation-dependent allocations; no blanket zero-allocation claim is made.

A full effect chain in this benchmark allocated 310304 bytes of delay/reverb state. Other admitted rates/delays have different bounded state sizes. New configuration resets state; the two-second effect tail is identical for arrangement live/offline rendering.

Commands and full parameters: `bun scripts/performance_observatory.js` and `uv run --no-project --with playwright==1.56.0 python scripts/smoke_performance.py --output /tmp/qt-browser-performance.json`. Receipts are in `evidence/qt-signal-001/`. Hardware listening, physical latency, device underruns and Firefox/WebKit performance remain unmeasured.
