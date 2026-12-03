<p align="center"><img src="assets/banner.svg" alt="QUANTUM TRACKER III — The Art of Computation" width="960"></p>

# QUANTUM TRACKER III

**An independent experimental audiovisual workstation. Experimental art with insane mathematics.**

Classic tracker composition meets Keyjazz, arbitrary binary sample interpretation, programmable DSP, mathematical and quantum-inspired synthesis, live coding and generative visuals. Inspired by Impulse Tracker and Schism Tracker; not an official successor or affiliated product.

> Every file is a potential instrument. Every equation is a potential waveform. Every waveform is a potential geometry. Every algorithm is a potential composition.

## Status

**v0.5.0 candidate — QUANTUM FORGE.** The browser tracker supports WAV/raw PCM import, polyphonic keyboard audition, four-channel pattern editing, orders, playback, portable projects and WAV export. RAW FORGE adds explicit PCM reinterpretation, immutable-source edits, tuning, loops, undo/redo and analysis. MODULE HERITAGE admits a strict IT sample-mode subset with independent Schism validation. SIGNAL FORGE adds conventional instruments, ADSR, a mixer, bounded effects and spectral monitoring. QUANTUM FORGE renders TORUS, a simulated three-level state, a finite quantum walk and numeric trajectories into playable samples with reproducibility receipts. These are four stacked review candidates; no public release or deployed demo is claimed.

## Run locally

From the repository root, run `uv run --no-project python -m http.server 8000 --bind 127.0.0.1`, then open `http://127.0.0.1:8000/`. Click **Enable audio**. Select a sample and play Z/S/X/D/C... or Q/2/W/3/E...; toggle step entry to write notes. Use **New** for a blank arrangement or **Demo** for an original procedural sketch. Import arbitrary bytes via **Import RAW / any file**. Save a portable project and export a stereo WAV.

See [KEYJAZZ controls and limits](docs/KEYJAZZ.md).

## The instrument first

Load a sample, play it on the computer keyboard, discover a melody, record it into a pattern, arrange patterns into a song and export the result. Preserve the immediate workflow of a traditional tracker rather than forcing a piano roll or timeline.

| Forge | Capability / direction |
| --- | --- |
| TRACKER CORE / KEYJAZZ | Candidate: pattern and order editors, audition, step entry and sample-indexed transport; live capture planned |
| RAW FORGE | Candidate: signed/unsigned 8/16/24/32-bit and float32, endian/stride, waveform selection/edits, tuning, loops, analysis and provenance |
| SIGNAL FORGE | Candidate: nine synthesis models, ADSR, voice limits, channel mixing, bounded effects and spectral lab |
| QUANTUM FORGE | Candidate: TORUS, classical QUTRIT simulation, finite quantum walk, seven trajectory mappings, synchronized bounded state views |
| LATTICE / CHAOS FORGE | Future: lattice instruments, nonlinear systems and bytebeat; E8/codebook identities have preparation fixtures only |
| PHOTON FORGE | Synchronized generative visuals, spectral analysis, shaders and mathematical geometry |
| CODE / PATCH FORGE | Musical languages, expression editor, live coding and graphical routing |
| PLUGIN FORGE | QAP/QVP contracts, optional WAM/ISF adapters, native interoperability experiments |
| RESEARCH LAB / RENDER STUDIO | Reproducible model outputs, PCM, figures and audiovisual export |

## Technology

The core target is static HTML, CSS, JavaScript ES modules, Web Audio and AudioWorklet. Bun is the JavaScript test/tooling runtime; Python with uv provides independent numerical references and browser automation. Canvas, SVG and WebGL2 are the initial graphics path. Optional C99/WASM kernels, Faust, Csound, SuperCollider, Pure Data, Strudel, Hydra, GLSL and WGSL extend the creative environment only after admission tests. No mandatory Node.js, npm CLI, bundler, Docker, server, account or cloud service.

Native VST binaries cannot run directly in the browser. A local, opt-in native VST3 host bridge and source-to-WASM experiments are separate from the static application.

## Documentation

- [QUANTUM FORGE and independent numerical laboratory](docs/QUANTUM-FORGE.md)
- [SIGNAL FORGE](docs/SIGNAL-FORGE.md)
- [Instrument schema](docs/INSTRUMENT-SCHEMA.md)
- [Performance observatory](docs/PERFORMANCE-OBSERVATORY.md)
- [IT compatibility matrix](docs/IT-COMPATIBILITY.md)
- [MODULE HERITAGE](docs/MODULE-HERITAGE.md)
- [RAW FORGE workflow and conversion contract](docs/RAW-FORGE.md)
- [Research reference catalog](research/REFERENCE-CATALOG.md)
- [Agent instructions](AGENTS.md)
- [Roadmap](ROADMAP.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Development and verification](docs/DEVELOPMENT.md)
- [Language and plugin interoperability](docs/INTEROPERABILITY.md)
- [Experimental synthesis and visuals](docs/RESEARCH.md)
- [Acceptance criteria and claim boundaries](docs/VALIDATION.md)
- [Security and resource boundaries](SECURITY.md)
- [Third-party policy](THIRD_PARTY_NOTICES.md)
- [Native reference baseline](docs/SCHISM-BASELINE.md)
- [Historical MUSIC archive](archive/README.md)

## Preservation and licensing

The previous native MUSIC project is preserved at [archive/music-native](archive/music-native/README.md) as an exact pre-transition Git tree, including its C99/GTK implementation, tests, packaging, evidence and licences. It is not the active build.

The existing [Apache-2.0 licence](LICENSE) remains in place for original repository work. No Schism, musical language runtime or other upstream source is incorporated by this implementation. Future imports require component-level licence and compatibility review; no blanket relicensing is implied.

QSOL-IMC · Sound / Mathematics / Light / Code
