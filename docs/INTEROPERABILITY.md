# Language and plugin interoperability — proposals

Each adapter is an independent feasibility task, not an installation requirement or current capability. Evaluate exact upstream source, licence, build, offline packaging, audio timing, state serialization and security before admitting it.

| Technology | Proposed use | Boundary |
| --- | --- | --- |
| Faust | Functional DSP, custom synths and effects | Compile admitted patches to JS/WASM ahead of time |
| Csound | Algorithmic synthesis, granular/spectral and physical models | Optional browser/WASM runtime or offline generator |
| SuperCollider | sclang composition and scsynth/supernova DSP | Initially optional local OSC bridge, or bounded offline rendering; browser port requires separate evidence |
| Pure Data | Graphical patches | Evaluate WebPd-supported subset or optional local bridge |
| Strudel / TidalCycles | Pattern algebra | Explicit event conversion to tracker patterns; licence review; Tidal external optional |
| Bytebeat | Integer expression synthesis | Restricted expression AST, fixed operations, bounded work; no eval |
| Hydra | Live-coded visuals | Optional trusted adapter, explicit execution |
| GLSL / WGSL | Visual and compute shaders | WebGL2 baseline; WebGPU feature detection and fallback |
| ISF | Metadata-driven visual shader compatibility | Document supported subset and resource bounds |
| WAM | Browser audio plugin compatibility | Explicit trust, pin versions, no auto-fetch |
| VST3 | Native instruments/effects | Optional separate local C++ host; no native binaries in browser |

Useful upstream references: [Faust](https://faustdoc.grame.fr/), [Csound](https://csound.com/), [SuperCollider](https://supercollider.github.io/), [Pure Data](https://puredata.info/), [Strudel](https://strudel.cc/), [Hydra](https://hydra.ojack.xyz/), [WAM](https://www.webaudiomodules.com/), [ISF](https://docs.isf.video/), [VST3 SDK](https://github.com/steinbergmedia/vst3sdk).

## QAP / QVP proposed contracts

QAP (Quantum Audio Processor): versioned descriptor, parameter IDs/ranges, event input with sample offsets, bounded buffer processing, state/preset serialization, deterministic seed, offline support and limits. QVP (Quantum Visual Processor): versioned descriptor, parameter/state snapshots, frame time derived from audio clock, declared buffers, render limits and optional offline frame export.

No arbitrary executable code is loaded from project files. External plugins require deliberate installation/trust and explicit failure isolation. WASM memory isolation alone does not bound execution time.

## Native bridge

VST2 is discontinued; VST3 remains a separate technology. Evaluate VST3 SDK 3.8+ MIT terms at the pinned revision, including trademark and third-party restrictions. A conventional DLL/SO/bundle cannot be loaded directly by a browser. A source-to-WASM experiment is plugin-specific, not binary compatibility.

SuperCollider/Pd/VST3 bridges may run as local processes only with owner opt-in. Design authenticated loopback transport, origin validation, bounded message/audio buffers, explicit device selection, no network exposure by default, crash recovery and measured latency. Native plugin binaries execute with native privileges; do not promise sandboxing that has not been implemented. No native bridge required for core playback.
