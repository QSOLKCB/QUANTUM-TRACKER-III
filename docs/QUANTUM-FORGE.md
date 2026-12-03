# QT-QUANTUM-001 — QUANTUM FORGE

QUANTUM FORGE is a classical computational-art instrument workbench. The generators produce bounded stereo PCM in an optional worker; the resulting samples play through the ordinary Keyjazz and tracker engine. Loading an existing instrument requires neither Python nor rerunning its model.

The workbench admits TORUS, a closed three-level QUTRIT simulation, a finite coined QUANTUM WALK and explicit trajectory mappings. It does not implement a quantum computer, a density-matrix dissipator, a physical field solver, an E8 synthesizer or quantum error correction.

## Generator and receipt contract

`src/generator-contract.js` validates descriptors without model computation. `src/quantum.js` exports `generateInstrument`, numerical preparation interfaces and re-exports the shared contract. The workbench permits one pending `src/generator-worker.js` job with a 20-second timeout. A descriptor contains:

```json
{
  "schema": "qt.generator.v1",
  "engine": "torus",
  "version": 1,
  "rate": 22050,
  "duration": 2,
  "seed": 42,
  "parameters": {"f": 220, "ratio": 1.4142135623730951, "depth": 2}
}
```

Validation resolves explicit defaults and rejects unknown fields, nonfinite numbers, unsupported versions and invalid domains before PCM allocation. Every engine accepts amplitude 0–0.8, attack/release 0–1 seconds with their sum at most duration, and base frequency 20 Hz through `min(4000,rate/4)`. Rate is integer 8–96 kHz; duration is 0.02–4 seconds; rounded stereo frames must fit the 2 MiB sample cap. Short durations require correspondingly short envelope values. Seed is an unsigned 32-bit integer retained in the descriptor; these initial deterministic engines contain no random draws.

The result is `{sample, receipt, visual}`. `sample.generator` retains the resolved descriptor and receipt. The receipt records engine/version, numerical method, frame count, rate, channels, normalization error where relevant, renderer contract, resource limits and SHA-256 of canonical little-endian int16 PCM. Source/candidate commit and toolchain observations belong in the external milestone evidence; a running static page cannot infer which Git commit served it. Visual state is bounded separately and need not be retained to play the sample. It never advances the musical clock.

Each generator starts phase/state from its descriptor on every render. The shared amplitude envelope has linear attack and release and fixed sustain at the selected amplitude. Samples quantize with nearest rounding (half ties toward positive infinity), saturating to signed int16; no hidden peak normalization is applied. Existing audio monitor gain and master gain still apply during audition.

## TORUS

The reference oscillator is:

`a(t)=2πft+phase1`, `b(t)=2πrft+phase2`, `x(t)=sin(a(t)+depth*sin(b(t)))`.

Ratio ranges from 0.125 to 8; depth from 0 to 8; initial phases from −2π to 2π. One through four oscillators use frequencies `f*(1+0.005*k)`, then average their outputs. Stereo optionally offsets the second phase by π/2 in the right channel. The presets include √2, φ and π; users can enter rational ratios as numeric values.

An exact irrational ratio has no common nonzero period for its two ideal phases. The implementation stores finite binary64 approximations and evaluates finite-duration waveforms using host `Math` functions; it does not claim infinite nonrepetition or cross-browser bit identity. Frequency limits bound computation and carrier ranges, but phase modulation has infinitely many theoretical sidebands. This initial direct oscillator is intentionally not a strict antialiased PM implementation; extreme ratio/depth can alias audibly. No hardware model or two independent physical time dimensions is claimed.

Visual samples carry torus coordinates `((2+cos b)cos a,(2+cos b)sin a,sin b)` and Lissajous coordinates `(sin a,sin b)` with their source audio times. The first oscillator supplies the geometry when multiple oscillators are used. This is an ARTISTIC MAPPING of two phases.

## QUTRIT

The state is a normalized three-component complex vector, represented explicitly by real/imaginary pairs. Initial choices are the three basis states, `(1,1,1)/√3` and `(1,i,−1)/√3`. The Hamiltonian, in inverse seconds with ℏ set to one, is:

```text
       [ d0   g01  g02 ]
H  =   [ g01  d1   g12 ]
       [ g02  g12  d2  ]
```

All six editable real coefficients lie in [−20,20]. This real symmetric subclass is Hermitian; arbitrary complex couplings are not admitted in version 1. The numerical step is the Cayley transform

`ψ(t+dt) = (I+iHdt/2)^−1 (I−iHdt/2) ψ(t)`.

For Hermitian H this operator is unitary in exact arithmetic. It is a second-order approximation to `exp(−iHdt)`, not an assertion of exact continuous evolution. A pivoted complex three-by-three solve constructs the step once per render; audio generation uses `dt=1/rate`. No automatic renormalization conceals drift. Rendering rejects measured normalization error ≥1e−8. The testing interface admits at most 65,536 steps and 257 snapshots for convergence experiments outside the audio callback.

Populations `|ψk|²` weight three sine carriers at `f,2f,3f`; the components map from left to right. The argument of each complex amplitude contributes the selected phaseMix fraction to its carrier phase. Carriers at or above 0.45×rate are omitted. The phase branch cut can create audible jumps when phaseMix is fractional; this artistic phase mapping is separate from smooth state evolution. Snapshots report all complex amplitudes, populations, time and norm. A three-level state is not fully represented by a qubit Bloch sphere.

The Python oracle independently evaluates the complex matrix exponential using scaling, Taylor expansion and squaring. Its nontrivial Hamiltonian includes all three couplings, three diagonal energies and a complex initial state. A refinement test requires approximately fourfold error reduction on doubling steps. In the inspected local run, maximum amplitude errors were `2.6070e−5`, `6.5179e−6`, `1.6295e−6`, and `6.3651e−9` for 64, 128, 256 and 4096 steps over one second. The retained 384,000-frame, 96 kHz, four-second extreme-coefficient render observed maximum norm error `6.9091e−11`. These values describe that executed numerical environment, not a universal error bound over all parameter combinations.

This engine is a NUMERICAL SIMULATION of a specified closed model, followed by ARTISTIC MAPPING. No density-matrix dissipation or entanglement result is admitted; density-matrix positivity and convergence gates remain future work.

## QUANTUM WALK

The finite state space is position on an odd periodic ring of 3–63 sites times a two-state coin. Start at the central position with coin `|0>` or `(1,i)/√2`. Each of 0–256 steps applies the Hadamard matrix `[[1,1],[1,−1]]/√2`, then shifts coin 0 one site left and coin 1 one site right, wrapping at the boundary. Complex amplitudes remain explicit.

Readout is the sum of the squared magnitudes of the two coin amplitudes at each position. It is an exact probability calculation on the simulated state, not sampled physical measurement. The final distribution weights semitone-spaced carriers; the combined coin phase controls carrier phase and position controls equal-power pan. Frequencies ≥0.45×rate are omitted. A zero sum of coin amplitudes uses JavaScript's zero-angle convention. The visual walk history shows the simulation steps; the rendered sound uses the final distribution for its whole envelope, so step animation is not a claim that the audio reruns the walk in real time.

The independent Python oracle builds a dense complex walk matrix and applies it to the whole state. Tests compare every complex amplitude and probability for nine small-system states, verify one-step identities and check maximum ring/step normalization. This walk is unrelated to classical graph walks, Tanner graph traversal or a QEC decoder.

## Bounded trajectory adapters

Supply 2–4096 explicit numbers, each finite and within ±1e12. Min-max normalization produces [0,1]; constant series map to 0.5. Values are linearly interpolated across the rendered duration. No expression parser, source execution or automatic import of a research repository is involved.

| Target | Defined artistic mapping |
| --- | --- |
| Pitch | `f*2^((2u−1)*depth)`; synthesis caps instantaneous frequency at 0.45×rate. |
| Amplitude | `1−depth+depth*u`. |
| Filter cutoff | Exponential 80 Hz to `min(8000,0.4*rate)`; one-pole low-pass. |
| Stereo position | Pan `(2u−1)*depth` with equal-power channel gains. |
| Oscillator phase | Additional `2π*(u−0.5)*depth`. |
| Grain position | Position `.5+(u−.5)*depth` in an original analytic Hann-windowed single-cycle grain. This is not a general granular engine. |
| Rhythmic density | 1–16 events/second according to depth; a 12%-duty sine-shaped gate. |

These adapters deliberately admit numerical series rather than importing physical interpretations. NS/NS-SIM fluid diagnostics, field projections, bounded geometric paths and other cataloged model outputs remain candidate external sources. The built-in contour is an original authored six-value series, not a claimed physical dataset.

## E8 and QEC preparation only

`e8Roots()` independently constructs 112 roots with two signed unit coordinates and 128 half-coordinate roots with an even number of negative signs. Tests compare a separately enumerated Python Cartesian-product fixture, verify 240 unique roots and exact squared norm 2. No lattice synthesis engine is added.

`ternaryForward(m,q)=14+33q+m` and its inverse are exhaustively tested for `m=0…32`, `q=0…2`: exactly 99 distinct MIDI values 14…112. Invalid/fractional/nonfinite values are rejected. These 99 states are distinct from 240 roots and QEC's separate 101-check/303-address conventions.

QEC v177.2, BLOCH, E8 and the theoretical repositories are cataloged as read-only references. Their source implementations and data are not copied into the Apache core. QEC finite-field correction and syndrome tables do not supply this engine's continuous Hamiltonian dynamics. No correction claim is made by a byte-corruption instrument.

## Independent Python laboratory

The optional laboratory uses Python's standard library through uv. It introduces no runtime or scientific-package dependency and therefore needs no new dependency lockfile. From the repository root:

```sh
uv run --no-project python scripts/reference_quantum.py --check
uv run --no-project python scripts/reference_quantum.py --check --artifacts /tmp/qt-quantum-research
bun test tests/quantum.test.js
bun scripts/quantum_observatory.js /tmp/qt-quantum-extreme.json
uv run --no-project --with playwright==1.56.0 python scripts/smoke_quantum_performance.py --output /tmp/qt-quantum-browser-performance.json
```

`--write` deliberately regenerates the checked-in reference fixture; normal checks never overwrite it. The artifact directory contains full qutrit/walk arrays, trajectory CSV, an original TORUS WAV, independent 1024-frame spectrum CSV, an SVG population plot, parameter/source-hash manifest and `SHA256SUMS`. The SVG is scientific state plotting; it is not a required browser rendering dependency. `parameters.json` records Python version and hashes of the exact oracle/generator source bytes. Artifacts are local outputs unless explicitly admitted to evidence.

The independent reference fixture SHA-256 is `ce1e778b9614befc0d7af5ca4d3807d8b29914d755d73414e747303a7fc4edf1`. D1 tolerances are declared by tests; repeated PCM equality is tested only within the executing renderer. Hardware listening, physical key-to-speaker latency and cross-browser D2 identity remain separate acceptance work.

The observatory records one cold maximum-domain execution per engine, including parameters, PCM/source hashes, work counts and observed RSS. These single timings are not distributions or peak-memory measurements. The browser observatory holds a real looped Keyjazz voice while the maximum walk runs, then alternates geometry enabled/disabled on identical audio. Status frame progress is measured through the existing acknowledged channel; adopting the finished sample intentionally resets the bank and held voices. Reports separate worker completion time, main-thread frame pacing and audio counters from hardware continuity.

## Claim boundaries

E8 root identities and the ternary bijection are FORMAL PROPERTY checks by exhaustive finite computation. Input rejection, bounds, serialization and repeated rendering are SOFTWARE PROPERTY evidence. Qutrit/walk trajectories are NUMERICAL SIMULATION. All parameter-to-sound and geometry choices are ARTISTIC MAPPING. No PERCEPTUAL RESULT is claimed without a listening study, and no PHYSICAL HYPOTHESIS is established by these artifacts. Negative numerical checks fail explicitly; no automatic state repair turns a failed simulation into success.

Resource receipts additionally declare actual oscillator terms/coin-site steps and caps: at most 384000 stereo frames, 24192000 oscillator-site terms and 16128 coin-site steps. The descriptor byte budget is 120 KiB and descriptor-plus-receipt budget 128 KiB, admitting 4096 full-precision finite trajectory numbers. These limits are checked before PCM allocation; worker wall-clock timeout remains a separate UI bound.

## Workbench and musical acceptance

1. Enable audio, choose a QUANTUM preset, edit parameters and select **Render to playable sample**. The resulting sample becomes selected and keyboard focus returns to the tracker. Play Z/S/X/D/C… or Q/2/W/3/E…; use step entry to put it into a pattern.
2. The waveform and spectrum describe the generated PCM. During audition or arrangement playback, the state cursor follows source-frame telemetry for the most recently started live voice, otherwise an arrangement voice. It follows tuning and forward/ping-pong loops. This is a bounded, delayed display snapshot, not sample-accurate video synchronization. Manual scrubbing is labelled separately.
3. Use RAW FORGE to select, crop, reverse, tune or loop the sample, and SIGNAL FORGE to assign ADSR, polyphony and mix settings. Edits preserve the generator's original receipt. **Load selected recipe / visuals** reconstructs optional state; audio synchronization is enabled only when PCM hash, sample rate and channel layout match regeneration. An edited mismatch remains a manual recipe preview. Manual scrubbing spans the complete original model duration and labels its model frame; the current PCM waveform cursor shows the same relative fraction without claiming time alignment.
4. **Save selected instrument** downloads a self-contained one-sample project. Reopen it using **Open project** and play immediately; no model regeneration, Python or network is needed. Download the receipt separately for inspection and keep the PCM project too. Normal project saving retains compositions and all admitted instruments.
5. Compare the presets by listening at conservative gain, check chord release/panic and focus loss, and compose a short pattern. Hardware listening and physical latency remain owner acceptance; headless tests establish software behavior only.

All four core generators, seven trajectory targets, saved PCM and source-frame display are candidate functionality. Full lattice, chaos, photon and plugin milestones remain deferred.
