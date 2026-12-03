<p align="center"><img src="assets/banner.svg" alt="QUANTUM TRACKER III — The Art of Computation" width="960"></p>

# QUANTUM TRACKER III

**An independent experimental audiovisual workstation. Experimental art with insane mathematics.**

Classic tracker composition meets Keyjazz, arbitrary binary sample interpretation, programmable DSP, mathematical and quantum-inspired synthesis, live coding and generative visuals. Inspired by Impulse Tracker and Schism Tracker; not an official successor or affiliated product.

> Every file is a potential instrument. Every equation is a potential waveform. Every waveform is a potential geometry. Every algorithm is a potential composition.

## Status

**Foundation / pre-release.** This repository currently establishes the design, preservation and validation contracts. The browser application, plugin hosts, mathematical instruments and visual renderer are planned, not implemented. No live demo or release is claimed.

## The instrument first

Load a sample, play it on the computer keyboard, discover a melody, record it into a pattern, arrange patterns into a song and export the result. Preserve the immediate workflow of a traditional tracker rather than forcing a piano roll or timeline.

| Forge | Planned capability |
| --- | --- |
| TRACKER CORE / KEYJAZZ | Pattern and order editors, audition, step entry, live capture, sample-accurate transport |
| RAW FORGE | Headerless PCM, text and arbitrary binary data as instruments, waveform editing and loops |
| SIGNAL FORGE | Sample playback, envelopes, filters, mixing and conventional synthesis |
| QUANTUM / LATTICE / CHAOS FORGE | Simulated qutrits, quasiperiodic modulation, E8 roots, ternary, nonlinear systems, bytebeat |
| PHOTON FORGE | Synchronized generative visuals, spectral analysis, shaders and mathematical geometry |
| CODE / PATCH FORGE | Musical languages, expression editor, live coding and graphical routing |
| PLUGIN FORGE | QAP/QVP contracts, optional WAM/ISF adapters, native interoperability experiments |
| RESEARCH LAB / RENDER STUDIO | Reproducible model outputs, PCM, figures and audiovisual export |

## Technology

The core target is static HTML, CSS, JavaScript ES modules, Web Audio and AudioWorklet. Bun is the JavaScript test/tooling runtime; Python with uv provides independent numerical references and browser automation. Canvas, SVG and WebGL2 are the initial graphics path. Optional C99/WASM kernels, Faust, Csound, SuperCollider, Pure Data, Strudel, Hydra, GLSL and WGSL extend the creative environment only after admission tests. No mandatory Node.js, npm CLI, bundler, Docker, server, account or cloud service.

Native VST binaries cannot run directly in the browser. A local, opt-in native VST3 host bridge and source-to-WASM experiments are separate from the static application.

## Documentation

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

The existing [Apache-2.0 licence](LICENSE) remains in place for original repository work. No Schism, musical language runtime or other upstream source is incorporated by this foundation. Future imports require component-level licence and compatibility review; no blanket relicensing is implied.

QSOL-IMC · Sound / Mathematics / Light / Code
