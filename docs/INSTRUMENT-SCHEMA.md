# Instrument and effect descriptors

`qt.instrument.v1` is a bounded internal descriptor attached to a sample as `sample.instrument`. Existing samples without it retain their legacy playback contract until explicitly assigned a descriptor. Future multisampling and tracker New Note Actions require a new admitted schema/contract; v1 supports one rendered PCM region per instrument and oldest-voice stealing.

```json
{
  "schema": "qt.instrument.v1",
  "engine": "sample",
  "root": 60,
  "fine": 0,
  "envelope": {"attack": 0.005, "decay": 0.08, "sustain": 0.8, "release": 0.12},
  "polyphony": 8,
  "steal": "oldest",
  "volume": 0.8,
  "pan": 0,
  "loop": {"mode": "off", "start": 0, "end": 0}
}
```

`validateInstrument(value, frames?)` rejects unknown versions and invalid fields and returns a canonical copy. `defaultInstrument(overrides)` supplies defaults, including partial envelope/loop overrides. Root is MIDI 0–119; fine is −100 to +100 cents; attack, decay and release are 0–5 seconds; sustain and volume 0–1; pan −1 to +1; polyphony 1–24. Runtime voice ownership must ensure a released/stolen voice cannot later be released by the old key owner. Oldest means earliest note-on, with stable slot index breaking equal timestamps. Note-off starts release; panic clears immediately.

Loops are half-open integer sample-frame intervals with mode `off`, `forward` or `pingpong`. Active loops need at least two frames and must fit the attached PCM. End zero is permitted only for an inactive loop/default metadata. The active sample playback engine defines interpolation/reflection at these bounds; descriptor assignment must synchronize root/fine/loop fields with the sample's existing RAW FORGE fields. Do not silently let contradictory duplicate tuning fields choose different live and offline paths.

`sample.generator` stores `qt.signal.v1` generation parameters and actual admitted frame/harmonic counts. PCM remains the playback asset, so future changes to a generator cannot change an already saved instrument's sound. User-provided Paula PCM is preserved in `sample.source` as canonical PCM16 little-endian bytes; generated output and original input are separate assets. Projects must explicitly retain descriptor, generator receipt and source within aggregate storage limits. Unknown future versions reject; no code/expression strings are evaluated.

`qt.effects.v1` is a separately validated stereo-chain configuration. Obtain complete defaults with `defaultEffects()`; construct overrides with `defaultEffects({bypass:false, delay:{mix:0.2}})`. `validateEffects(config, rate)` validates finite parameter bounds before state allocation. See [SIGNAL FORGE](SIGNAL-FORGE.md) for exact order, domains, reset, bypass, tail, alias and gain semantics.

The integrated model stores this descriptor; the renderer enforces voice stealing separately in the live bank (24 total slots) and arrangement bank (four monophonic channel slots). Integration tests cover stale-key release, exhaustion, reuse, envelope timing, stereo balance, mixer bypass and live/offline PCM windows. Full Impulse Tracker New Note Actions and multisampling remain deferred.

## Mathematical generator provenance

For QUANTUM engines, `sample.generator` is `{descriptor, receipt}`. The descriptor has schema `qt.generator.v1`; the receipt has schema `qt.generator.receipt.v1`. They identify engine/version, bounded numeric parameters, method, sample dimensions, limits and canonical original PCM hash. The shared validator lives in `src/generator-contract.js`; model algorithms live separately in `src/quantum.js`. See [QUANTUM FORGE](QUANTUM-FORGE.md) for domains and numerical contracts.

The generated original PCM and metadata remain portable under existing project asset limits. Editing current PCM preserves the original receipt; that receipt does not falsely describe an edited output. A saved standalone instrument is a normal one-sample `.qt.json` project, so the existing loader can play it without a worker or Python. Instrument ADSR/mixer settings can then be assigned through SIGNAL FORGE. Future generator versions reject explicitly rather than silently substituting a different algorithm.
