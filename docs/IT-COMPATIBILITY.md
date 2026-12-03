# IT compatibility — declared candidate subset

This is a bounded interchange implementation, not complete Impulse Tracker
playback compatibility. A supported structure can still sound different through
QT's scalar engine: native mix gain, click ramps, interpolation, ping-pong edge
behavior and tick rounding have independent renderer contracts.

| Surface | Admitted | Rejection / limitation |
| --- | --- | --- |
| Header | IMPM, compatible version 2.00–2.14, stereo sample mode | Instruments, mono mix, old-effects/MIDI flags, unknown flags |
| Counts | 0–16 samples, 1–16 patterns, 1–16 orders plus end marker | Larger valid modules rejected, never truncated |
| Patterns | Exactly 32 rows, channels 1–4 | 64/other rows, implicit empty 64-row pointers, higher channel events |
| Orders | Explicit pattern indices, final 255 | Skip markers, early terminators, unavailable patterns |
| Notes | 0–119 with explicit sample; mask reuse supported | Note-only sample memory, instrument-only changes |
| Special notes | 255 OFF retained under `it-sample-v1` | Cut 254, fade 120–253, ambiguous no-note encoding |
| OFF rendering | No-op for ordinary sample/normal loop; live key-up still releases | QT's 32-frame release cannot be exported as equivalent sample-mode OFF |
| Packed fields | Literal and remembered masks/fields | Undefined reuse, conflicting literal/reuse, duplicate cell events |
| Volume column | Absent or redundant 64 accompanying pitched note | All other volumes, volume-only and volume effects |
| Effect column | Absent or explicit 0/0 | All actual effects, including Axx/Txx speed/tempo changes |
| Timing | Initial tempo 32–255, speed 1–12 | QT rational row scheduling is not native tick-rounding identity |
| Channel settings | Full volume 64, centred 32; unused channels optionally muted centre 160 | Other volume, pan, surround or active-channel mute |
| Song gain | Global volume 128, mix volume 48, stereo separation 128 | Other settings cannot be represented faithfully |
| PCM | Signed/unsigned 8/16-bit little-endian, mono/stereo split-plane | Compression, delta, big-endian conversion, ADPCM, external samples, zero-length slots |
| Sample settings | Default/global volume 64; pan disabled or centre; C5Speed 8–96 kHz | Vibrato, sustain, sample pan away from centre, unsupported rate |
| Loops | Forward/ping-pong half-open frame markers, at least two frames | Invalid/out-of-range bounds; no native PCM-edge equivalence claim |
| QT tuning export | Folded C5Speed integral within 1e-9 absolute Hz of computation | Fractional or out-of-range C5Speed rejected; no silent pitch rounding |
| Text | NUL-terminated printable ASCII, at most 25 characters | CP437/non-ASCII and longer names rejected |
| Metadata | Names preserved; creator/display padding excluded | Messages/history/MIDI sections rejected; QT source/edit/generator provenance requires `.qt.json` |
| Unknown extensions | Only zero padding outside declared structures | Nonzero unreferenced/trailing data rejected |
| Future musical state | Unknown project/sample fields rejected on export | No silent instrument, mixer, synth or effect loss |

The raw parsed note/sample/volume/effect fields are available in the import
report for inspection. Canonical QT patterns store supported note/sample/off
semantics. Redundant default volume/no-op effects and packing choices are not
retained byte-for-byte; semantic round trips normalize them explicitly.

| Evidence class | Actual result / boundary |
| --- | --- |
| Parsed structural equivalence | Independent Python offsets/PCM decoder checks original fixture versus QT export; no requirement of identical binary layout |
| D0 canonical event equivalence | Same admitted pattern/order/note/sample/off events and initial timing parameters; original pattern compression need not match |
| Native numerical observation | 14 real renders, finite nonclipped WAV, pitch/stereo checks; note-off sample-mode continuation confirmed |
| Native exact file identity | For seven cases, the pinned native renderer emitted identical WAV hashes from original and QT-exported files; scoped to that renderer/environment |
| QT/native numerical audio equivalence | **Not claimed**; no tolerance-defined cross-renderer acceptance gate passed |
| QT/native exact PCM identity | **Not claimed** |
| Physical listening / latency | Owner hardware acceptance remains separate |

The parser/writer are original Apache-2.0 code. Format facts were checked against
Jeffrey Lim's [ITTECH specification preserved by Schism](https://github.com/schismtracker/schismtracker/wiki/ITTECH.TXT),
with extension/identity ambiguities checked in the
[OpenMPT developer format notes](https://wiki.openmpt.org/Development:_Formats/IT).
The local pinned Schism `fmt/it.c`, `fmt/its.c` and `player/effects.c` were read as
behavioral references; no GPL implementation was copied. The independent Python
fixtures contain only original generated sine PCM and original patterns.

Review/merge order: QT-RAW-001 → QT-MODULE-001 → QT-SIGNAL-001 → QT-QUANTUM-001.
MODULE HERITAGE targets the RAW branch until the owner authorizes and completes
its merge, after which the next exact candidate needs revalidation before
retargeting. This document is not a merge, tag or release authorization.
