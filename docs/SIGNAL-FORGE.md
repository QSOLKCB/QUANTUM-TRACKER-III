# SIGNAL FORGE — original synthesis and bounded DSP

Candidate implementation for QT-SIGNAL-001. `src/signal.js` supplies original sample generators, an instrument descriptor, sample-frame ADSR and stereo effects. Generated PCM is ordinary portable tracker sample data; playback never requires Python or a synthesis runtime. This document describes the DSP contract; UI, mixer, browser and performance acceptance are recorded separately by the integrating milestone.

## Generators

`generateSignal(options)` returns `{name, rate, channels, pcm, root, fine, loop, instrument, generator}`. Optional Paula source PCM is copied into `source` as signed little-endian 16-bit mono bytes. All parameters and computational limits are checked before output allocation. Generator receipts are `qt.signal.v1`, engine version 1, result class ARTISTIC MAPPING; they preserve parameters, actual frame/harmonic counts, method and clipping count. Source/output hashes belong in the sample analysis receipt, not inside a self-referential PCM hash field.

| Engine | Numerical method | Alias contract |
| --- | --- | --- |
| Sine | `sin(2πft + phase)` | Fundamental below 0.2 sample rate |
| Triangle | Odd Fourier terms with alternating sign and inverse-square weight | At most 64 requested harmonics, each strictly below 0.45 sample rate |
| Saw | Alternating-sign inverse-harmonic Fourier sum | Same finite harmonic bound |
| Pulse/square | Duty-cycle Fourier series with DC omitted; duty 0.5 is square | Same finite harmonic bound; duty 0.05–0.95 |
| Seeded noise | Unsigned 32-bit LCG, multiplier 1664525, increment 1013904223 | Broad-band discrete noise; no analog noise claim |
| Subtractive | Bounded saw spectrum into low-pass biquad | Excitation is finite harmonic sum; filter can resonate and PCM clamps explicitly |
| FM | Sine phase modulation with configurable ratio/depth, four internal samples averaged per output | Engineering sideband budget `f*(1+ratio*(depth+1)) <= 0.4*rate`; averaging reduces some high-frequency energy but does **not** prove zero aliasing for infinite FM sidebands |
| Additive | Inverse-square harmonic weights | Same finite harmonic bound |
| Paula-inspired | 8-bit quantization and zero-order hold at declared source rate, either original procedural sine or retained user PCM | Deliberately aliases; no hardware accuracy, DMA, period-register or analog-filter emulation claim |

Each generation starts from the specified phase and seed; it has no hidden prior state or wall-clock entropy. Synthesis runs outside the audio render callback. Harmonic weights are divided by their sum of absolute values, an explicit oscillator definition rather than data-dependent output normalization. Output uses gain 0.6 and 3 ms endpoint ramps, then rounds/clamps to signed PCM16 (`round(x*32767)`). Live instrument volume and ADSR are additional playback controls. Resampling a generated sample to high keyboard pitches can alias; harmonic limiting describes generation at the declared rate, not all later transpositions.

Limits: 8–96 kHz, 0.001–8 requested seconds, at most 262,144 rendered frames, 64 harmonics, and 8,388,608 oscillator-term operations. The frame/work limits can reject an otherwise valid duration/rate pair. Noise is repeatable from seed 0–2³²−1. Frequency is 1 Hz to 0.2 rate; initial phase −2π to 2π; FM ratio 0.125–8, depth 0–8; source-rate 1–96 kHz. Optional Paula source is 2–65,536 Int16 samples. No waveform expression or imported bytes execute as code.

## Envelopes

`Envelope` and allocation-free `envelopeAt` use rounded output-frame durations. Attack starts at zero, reaches one at frame A; decay reaches sustain at A+D. Zero attack/decay skips that segment. Explicit note-off captures the most recently emitted envelope value and releases linearly from it; frame R is zero. Zero release stops immediately. Release does not reset when note-off repeats. Instrument voice limits and oldest-voice stealing are descriptor contracts implemented by the integrated voice bank, not by the standalone generator.

## Effects

`new StereoEffects(rate, defaultEffects(overrides))` allocates all buffers before rendering. `process(left,right)` writes `.left` and `.right` scalars; it does not create arrays, objects, promises, perform I/O or take locks. `.stateBytes` reports typed-array storage. `.reset()` zeros filters, delay/comb buffers, compressor envelope and counters. Change configuration by constructing a validated replacement outside the callback. Caller must not mutate admitted effect parameters during processing. State is instance-local, so live/offline paths must create fresh equivalent instances at the same reset boundary.

Order is **filter → parametric EQ → waveshaper → linked compressor → delay → reverb → hard output limiter**. There is no hidden normalization or makeup gain. Low/high-pass and constant-peak band-pass biquads use public bilinear-transform equations; peaking EQ uses the same convention. The formulas were checked against the [W3C Audio EQ Cookbook](https://www.w3.org/TR/2021/NOTE-audio-eq-cookbook-20210608/); the implementation is independently authored, with no upstream source copied.

| Stage | Parameter bounds and behavior |
| --- | --- |
| Filter | off/lowpass/highpass/bandpass; 10 Hz–0.45 rate; Q 0.1–12 |
| EQ | 10 Hz–0.45 rate; Q 0.1–12; gain −18 to +18 dB; zero dB is identity |
| Distortion | normalized tanh drive 1–16, wet mix 0–1; no antialiasing guarantee for generated harmonics |
| Compressor | stereo-linked peak detector; threshold 0.01–1 linear amplitude, ratio 1–20, attack 0.1–200 ms, release 1–2000 ms; exponential detector, static power-law gain; ratio 1 skips processing |
| Delay | rounded 1-frame–2-second delay, feedback −0.85 to +0.85, wet mix 0–1; same-channel echoes, first echo exactly at delay frames |
| Reverb | four independent parallel feedback combs per side, slightly different fixed delays around 30–45 ms; average wet output, feedback 0–0.85, mix 0–1; intentionally small metallic reverberator, not a room simulation |
| Limiter | instantaneous hard bound, ceiling 0.1–1; counts clipped stereo frames; no lookahead or true-peak claim |

Global bypass defaults on: finite input passes exactly and effect state freezes. With effects active, input and feedback storage have a ±32 safety bound, and final output is limited. Nonfinite input silences the frame and increments a diagnostic counter. Nonfinite/out-of-domain configuration rejects before buffers are allocated. Per-stage mix zero skips and freezes that stage; reset or replacement prevents old tails from reappearing after a new configuration. Direct path adds zero lookahead latency; wet delay/reverb have their declared delays. Whether to retain a tail after song end is the integrating renderer's declared duration policy, applied identically live and offline.

At maximum 192 kHz effect rate and two-second delay, one instance has under 7 MiB of typed state. An integrating channel-effects design must enforce an aggregate budget; this core does not authorize arbitrary instance counts. Normal use is one master stereo chain.

## Independent numerical verification

Run:

```sh
uv run --no-project python scripts/reference_signal.py --check
bun test tests/signal.test.js
```

The Python standard-library oracle derives coefficients with `tan(πf/rate)` and uses direct-form-I recurrence; JavaScript uses sine/cosine coefficients and transposed direct form II. The committed fixture checks 384 impulse values, 20 complex frequency-response magnitudes, 15 ADSR boundary values, a coherent 1 kHz sine's phase/RMS and sparse feedback-delay timing. D1 absolute tolerance is 1e−11 for filters and 1e−12 for envelope/delay; PCM sine comparison permits one quantization unit. Other tests cover deterministic generation, rate-dependent harmonic limits, resource rejection, copied source, stereo linking, bypass/reset, maximum-feedback decay and finite/clipped output. `--write` explicitly regenerates fixtures; ordinary checks never overwrite them.

Research references informed boundaries only: SONIFICATION separate music-laboratory synthesis, SPECTRAL FFT/DSP separation, E8_MUSIC receipts, SAW-1 analysis definitions, PSYCLE external architecture and OPT/ROADRUNNER measurement discipline. No research implementation, audio asset or copyleft source was incorporated.

Standalone core tests do not establish browser latency, voice-policy integration, live/offline mixer parity, subjective audio quality or a completed milestone. Actual Keyjazz, project and mixer checks belong to the integration evidence. Physical listening remains owner acceptance.

## Integrated workstation contract

The SIGNAL workbench renders synthesis in a dedicated worker, then admits ordinary self-contained PCM plus the versioned instrument/generator descriptor. Keyjazz and pattern cells select that sample immediately. Existing samples without a descriptor retain the exact legacy 16-frame attack/32-frame release path; the previous scalar engine is retained under `tests/oracles/module-engine.js` (only its import path changed). Explicit instrument assignment enables ADSR, volume/pan and per-instrument polyphony. Voice limits are per bank: up to 24 live physical-key slots and four monophonic arrangement slots. Oldest serial number is stolen within the relevant bank; releasing a stolen key cannot release its replacement.

Instrument root/fine/loop and RAW sample metadata must agree; crop and other length-changing RAW edits reset both loop descriptors. Project v2 persists instrument/generator/effect/mixer state, with bounded validation and no runtime code loading. Current generated PCM and original PCM remain portable.

The mixer uses linear stereo balance (centre leaves both sides unchanged), per-channel volume/mute/solo and a master multiplier 0–2 after the fixed conservative 0.12 engine gain. Live audition bypasses arrangement channel faders but respects its instrument volume/pan and the same master effects. Applying settings resets state and stops transport. Monitor gain remains listening-only, outside exported PCM. Per-channel peaks are bounded block snapshots, not sample-peak-hold meters.

An arrangement with active effects includes exactly two additional seconds of effect tail in both live song playback and offline WAV. Song voices stop at the content boundary. Output gates to silence after the tail, and the next explicit note/start clears effects outside the render loop. Bypassed projects retain the previous exact duration. Audition effects likewise have a two-second idle tail; Panic clears immediately. These are intentional finite export bounds, not infinite reverberation.

The spectral lab uses Web Audio AnalyserNode snapshots: 1024-point FFT, oscilloscope and rolling waterfall, refreshed at most every 80 ms. The toggle disables drawing while audio continues. Impulse measurement is a separate 4096-frame experiment at 48 kHz with 0.25 input amplitude, with a magnitude DFT display; it does not capture long delay/reverb tails and nonlinear effects are level-dependent. Drawing does not schedule events or change the audio clock.

Assigning an explicit instrument descriptor to an imported IT sample admits the SIGNAL note-off envelope for that voice; untouched IT sample voices retain sample-mode OFF no-op. Such extended projects cannot be exported as the IT subset. Arrangement content remains capped at 120 seconds; the active-effects WAV cap is 122 seconds including the tail.
