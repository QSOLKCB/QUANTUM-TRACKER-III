# Architecture — baseline and proposed extensions

## Current implementation

The v0.5.0 candidate retains the `src/model.js`, `samples.js`, `engine.js`, `worklet.js`, `export-worker.js` and `app.js` core. RAW, IT, SIGNAL and QUANTUM modules extend it with validated data interfaces. A bounded, compiled song snapshot and separate live voice bank share a scalar mixer. AudioWorklet handles audio; workers handle WAV export and instrument generation. Canvas displays bounded audio/state snapshots. See the milestone documents for implemented limits; the directory layout and plugin architecture below remain proposals.

## Execution boundaries

```text
Keyboard / pattern editor / sample editor / code editors (main thread)
                     |
     validated project model + transport event compiler
                     |
       bounded note/parameter event queue (sample indices)
                     |
           AudioWorklet / optional WASM DSP
                     |
              master gain / output
                     |
  timestamped state snapshots -> Canvas / SVG / WebGL2 visuals

Python / uv -> reference arrays, fixtures, analysis, offline figures
Bun -> unit tests and tooling; Python Playwright -> browser acceptance
Optional local bridges -> separate processes, explicit user consent
```

The browser is the product, not Bun or Python. Static relative URLs must work under a GitHub Pages subpath. No bundler, native bridge, shared-memory isolation headers or cross-origin services required for baseline playback. Prefer portable message passing; shared memory is an optional measured optimization.

## Components

- **Tracker state:** explicit versioned song, orders, patterns, rows, channels, instruments and samples; stable integer identities; editing is independent from playback snapshots.
- **Keyjazz:** configurable physical key mapping, octave, audition/step/live modes, held-key identity, polyphony, key repeat handling, release on focus loss and panic. Preserve ability to play arbitrary samples without writing notes. Browser-reserved shortcuts need alternatives.
- **Transport:** integer sample positions and rational tick accounting, explicit tempo/speed semantics, ordered tie-breaking, bounded lookahead. Separate live input timing from deterministic song events.
- **DSP:** sample playback, interpolation, loops, note-off, envelopes, gain/pan, clipping metrics and bounded mixer; AudioWorklet owns render state. Reference scalar implementation before acceleration. Nonfinite output is silenced and diagnosed. Offline rendering follows the same admitted event/DSP semantics.
- **Raw/sample forge:** immutable source bytes, bounded decoders, explicit signedness, bit depth, byte order, sample rate and offsets; store transformations separately. Unknown files are inert input.
- **Project storage:** versioned, bounded, self-contained portable project with sample assets and generator provenance; IndexedDB optional local recovery; explicit export, no silent cloud persistence.
- **Visuals:** timestamped audio-clock snapshots, frame interpolation as needed, graphics cannot block or advance audio. Offline frames evaluated from a declared timeline. Canvas/SVG first, WebGL2 shaders next, WGSL/WebGPU optional.
- **Plugins:** versioned QAP (audio) and QVP (visual) interfaces, capability and resource declarations, explicit trust, isolated adapters. See INTEROPERABILITY.md.
- **Research:** separate reference generators, raw arrays, parameters, seeds, receipts and analysis. No model simulation in real-time audio callback unless bounded and benchmarked.

## Planned active layout

```text
index.html               static entry point (future)
css/                     themes and layout
src/tracker/             model, patterns, orders, input
src/audio/               transport, worklet, mixer
src/samples/             formats and raw PCM
src/instruments/         instruments and adapters
src/storage/             project and local recovery
forge/{raw,signal,quantum,lattice,chaos,photon,code,patch}/
native/                  optional C99/WASM and local bridges
research/                models, fixtures, evidence
tests/                   Bun, Python, browser, compatibility
scripts/                 local tooling
archive/music-native/    exact preserved former application
```

This is a proposed layout, not a description of existing modules. The first implementation may start smaller. Keep Apache-2.0 core independent from copyleft upstream code unless the owner approves a compatible architecture and distribution plan.

## SIGNAL candidate execution boundaries

`signal-worker.js` generates bounded PCM outside the UI/audio threads. `signal.js` holds validated instrument/effect descriptors and original scalar DSP. The engine preallocates voice slots and effect buffers; configuration happens outside `process()`, while live and offline rendering share the same mixer/effects/tail contract. `signal-ui.js` displays bounded AnalyserNode snapshots at a reduced refresh rate. AudioWorklet status retains one outstanding acknowledged record at intervals of at least 2048 frames; extra channel meters reuse typed storage. Rendering has no dependency on drawing.

## QUANTUM candidate execution boundaries

`generator-contract.js` validates descriptors without model computation. `quantum.js` supplies the original models and provenance generation to `generator-worker.js`; the worklet never imports it. `quantum-ui.js` manages one pending job and commits only an admitted sample into the current project. Stored PCM is the instrument playback asset. Optional model regeneration recovers visual state without replacing or adding a sample.

The existing acknowledged status record adds the most recently started audible voice's sample identity and source-frame position. A bounded scan runs only when reporting, never per sample; these fields drive state cursors with the same telemetry backpressure. Source-frame position also follows transposition and loops. Scrubbing when idle is explicitly labelled a visual preview. Drawing cannot advance or delay audio events.
