# Experimental art with insane mathematics

The objective is an expressive musical instrument and reproducible computational art. Quantum-inspired means classical computation of specified models or artistic mappings, not quantum hardware or a physical discovery. Ideas are proposals, not implemented findings.

| Instrument / visual | Model or mapping | Candidate output |
| --- | --- | --- |
| TORUS | Two phases f and irrational-ratio f; phase modulation | Inharmonic bells, toroidal geometry |
| QUTRIT | Normalized three-state vector or density matrix, explicitly specified Hamiltonian and optional Lindblad channels | Population-driven gains, filters, spatial or granular controls |
| E8 RESONATOR | Exact 240 roots; chosen projections and inner products | Partial frequencies, resonator topology, lattice visuals |
| TERNARY | Balanced ternary sequences and explicit codebooks | Rhythmic gates and symbol-to-note encoding |
| QEC GLITCH | Verified stabilizer/syndrome mapping, injected errors and recovery | Corrected versus corrupted pattern or grain transformations |
| CHAOS / AUTOMATA | Lorenz/Rossler, logistic, cellular rules and seeded states | Bounded evolving modulation, attractor graphics |
| CAVITATION | Bounded nonlinear resonator or bubble-model-inspired oscillator | Percussion and resonance, not gravity |
| QUANTUM WALK | Defined finite unitary walk with declared readout | Probability-driven textures and interference visuals |
| FOURIER / PRIME / FIBONACCI | Spectral decomposition or integer sequences | Additive synthesis and rhythmic geometry |
| RAW / BYTEBEAT | Inert byte interpretation or restricted integer expressions | Machine noise and glitch textures |
| PHOTON | Lissajous, reaction-diffusion, Chladni-inspired modes, spectrograms, fractals | Live visuals driven by the same state or audio clock |

## Exact reference targets

- E8 construction: 112 roots with two signed unit coordinates plus 128 half-coordinate roots with even sign parity. Verify uniqueness and squared norm 2. An artistic projection is not a physical E8 realization.
- Ternary note mapping: M(m,q)=14+33q+m, m=0..32, q=0..2 gives **99** combinations, contiguous MIDI numbers 14..112. Check bijection, inverse and rejection. Other informal counts in the originating research discussion are not adopted.
- A candidate five-qutrit distance-three stabilizer code needs explicit generators, logical operators, decoder and recovery. Five sites times eight nonidentity single-site Paulis gives 40 errors; the identity is additional. Do not assert correction without independent verification.
- Qutrit models must declare initial states, equations, cutoffs, integrator and tolerances; verify trace, positivity and convergence where relevant. Quasiperiodic phases are not two physical time dimensions.

## Audio and visual artifacts

Generate PCM with bounded finite outputs, explicit DC/clipping/RMS metrics, sample rate, duration, engine version, seed, parameters, source commit and SHA-256. Preserve rendered audio independently of a regeneration recipe. Graphics may share mathematical state but not control audio timing. Python/Matplotlib for independent plots; optional Manim/FFmpeg for offline audiovisual rendering.

No claim about gravity, cosmology, E8 matter, audible physical laws or perceptual decoding follows from an interesting WAV. A listening study, if commissioned, needs predeclared task, controls, consent, independent analysis and qualified conclusions. Creative enjoyment does not require a scientific study.

The uploaded feasibility assessment informed these design ideas; this repository does not redistribute the supplied report, WAV or private research artifacts. Their original numerical claims have not been independently reproduced here.
