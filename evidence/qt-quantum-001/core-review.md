# Independent QUANTUM FORGE core review

Review scope: `src/quantum.js`, pure `src/generator-contract.js`, `src/generator-worker.js`, the generated-sample checks in `src/model.js`, `tests/quantum.test.js`, `scripts/reference_quantum.py` and `docs/QUANTUM-FORGE.md`. UI/browser acceptance is owned by the integrating parent and is not implied by this review. No reference repositories or shared source files were modified by this reviewer. The only repository file added by this review is `tests/quantum-boundaries.test.js`.

Working-tree predecessor commit: `bbeb6edafd3c7ee91db8221e2bf021294d80ed37`; tree: `0136607d97d5cd104b53d475de6b2cb14a2360ac`. D sources were uncommitted during this review, so this is a source-hash review, not exact-candidate approval.

## Findings and resolution

1. **Fixed admission defect:** a legal 4096-value trajectory (`Math.PI + i/99991`) passed descriptor validation with 75997 JSON characters, then failed *after rendering* because generator metadata had a 65536-character cap. Observed rejection: `Generator receipt exceeds bounds`. The integrating parent added a 120 KiB resolved-descriptor admission budget and a shared 128 KiB metadata budget. The new regression uses 4096 longer scientific-notation binary64 values, successfully renders, saves and loads the full recipe and PCM.

2. **Resolved evidence gap:** finite parameter domains already bounded the work, but the original receipt did not identify its worst computational case. Receipts now record sample frames, oscillator-site terms and coin-site steps, with caps of 384000, 24192000 and 16128 respectively. The 63-site/256-step walk is the slowest measured candidate. These term counts are algorithmic upper bounds, not CPU instruction counts.

No unresolved blocking core finding was found after those corrections. Imported receipt text and hashes are provenance claims, not cryptographic authentication; reconstructed PCM comparison and independent numerical tests supply separate evidence.

## Numerical review

- The real-symmetric three-level Hamiltonian is Hermitian. The implementation solves `(I+iHdt/2)U=I-iHdt/2` by pivoted complex elimination once, then applies the fixed operator. The solve does not normalize state afterward. Pivot divisor references remain valid despite row replacement. The Cayley approximation is unitary in exact arithmetic and second order relative to continuous evolution; documentation keeps these distinct.
- Added complex Gram-matrix tests reconstruct the three columns of the evolution operator from basis-state trajectories at four signed/extreme Hamiltonians. All inner products agree with the identity within 2e-12. Independent Hamiltonian expectation checks on complex/equal initial states stay within 2e-10 across 17 snapshots. Diagonal Hamiltonians match scalar rational-step eigenphases within 2e-12.
- The walk applies Hadamard coin then a bijective periodic conditional shift. Every odd ring size 3–63 at 256 steps preserves norm within 1e-12, and at most24 bounded history snapshots are retained. The two-step basis-state probability identity is checked independently.
- Python uses scaling/Taylor/squaring for the matrix exponential, not the browser Cayley integrator. Its dense complex walk matrix is independent of the browser shift-array implementation. The existing reference comparisons cover nine trajectories and complex amplitudes, not only norms or successful output. The independent exact E8 enumeration and all99 ternary pairs remain separate finite identities.
- TORUS sideband aliasing, phase-branch-cut artifacts, omitted near-Nyquist carriers, finite precision and classical-art claim boundaries are explicit. No dissipator, density-matrix positivity, entanglement, physical discovery or hardware claim is made.

## Executed checks

```sh
bun test tests/quantum.test.js tests/quantum-boundaries.test.js
uv run --no-project python scripts/reference_quantum.py --check
bun /tmp/qt-quantum-extreme.mjs
```

Combined numerical/boundary tests: **15 passed, zero failed, 2384 assertions**. The six new tests contribute1243 assertions. Python reference check passed; fixture SHA-256: `ce1e778b9614befc0d7af5ca4d3807d8b29914d755d73414e747303a7fc4edf1`. Toolchain: Bun1.4.5, uv0.13.9, Python3.14.4, Linux x64, AMD Ryzen9 5950X. These checks do not substitute for the required complete regression/browser/archive gates.

## Extreme-domain observations

Each observation is one sequential execution at96kHz for4seconds (384000 stereo frames,1536000 PCM bytes). Time includes generation, canonical-PCM hashing and receipt validation. It is not a latency distribution, browser benchmark or peak-memory measurement. The script additionally records RSS observed after each render, which must not be called peak memory. Exact resolved parameter manifests, PCM hashes, work counts and source hashes are in `/tmp/qt-quantum-extreme.json`.

| Engine | Elapsed ms | Maximum norm error | Oscillator-site terms | Coin-site steps |
| --- | ---: | ---: | ---: | ---: |
| torus | 172.101 | 0 | 1536000 | 0 |
| qutrit | 75.043 | 6.9090733e-11 | 1152000 | 0 |
| walk | 2746.985 | 3.4861003e-14 | 24192000 | 16128 |
| trajectory | 129.601 | 0 | 384000 | 0 |

TORUS/qutrit/trajectory each emitted128 visual snapshots at the largest frame count. The maximum-depth walk emitted23 snapshots of63 probabilities. Added tests cover all odd ring sizes and bound histories at24. Generated PCM SHA-256 was independently checked using directly encoded little-endian sample bytes; receipt identity remains attached to the original rendered asset after RAW crop and portable save/load.

Source hashes for the measured executions (verified unchanged during each measured run):

- `src/quantum.js`: `6f061444246f60a9955f982dc95f7b1d87cf2192e2ae2e9b6fa7cdd313a67f63`
- `src/generator-contract.js`: `69ae3628f4121a040f7c91fb0acc835d1cc77a72ddf6618cd9f80f1882e8f306`
- `src/model.js`: `a921b19c62c1f755bb6401f56e4bb4456c95f34254fe477cb1fdff39f3e2f1e5`
- `src/raw-forge.js`: `c2dcecc67cfd283f90099a28369af420f5a57419b0500943f63f390c0596ef97`

An earlier observation before work/metadata receipt revisions measured TORUS172.302ms, QUTRIT76.976ms, WALK2784.784ms and trajectory130.498ms, with the same four PCM hashes and normalization errors. This earlier timing is retained as an observation only, not a source-identity acceptance record or an A/B optimization result.

## Remaining acceptance boundaries

The integrating parent must complete exact-candidate identity, the full regression suite, real browser Keyjazz/worker responsiveness, archive integrity, licensing/documentation receipts and external CI/review. Hardware listening and physical latency remain owner acceptance. Current checks establish finite software behavior and numerical properties of the explicitly defined models. They do not establish physical hypotheses or cross-environment D2 equality.
