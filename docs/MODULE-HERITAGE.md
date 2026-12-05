# MODULE HERITAGE — QT-MODULE-001

This candidate adds original, bounded Impulse Tracker sample-mode interchange.
It deliberately admits a narrow four-channel, 32-row subset. A valid IT module
outside that subset is rejected with a diagnostic; no patterns are truncated to
make it fit. See [the compatibility matrix](IT-COMPATIBILITY.md) before importing.

Use **Open IT subset** to load a supported local module, inspect/edit its notes
and orders, select a sample and audition with Keyjazz, then play the arrangement.
**Export IT subset** writes an uncompressed, compatible module. Keep **Save
project** (`.qt.json`) for immutable source bytes, original PCM, edits and other
QT features: IT export cannot preserve that provenance. The UI reports that
native IT and QT do not promise matching audio renderer output.

The included original fixtures are small synthetic instruments, not licensed
commercial music: `tests/fixtures/it/mono-mask-reuse.it` plays a looped 441 Hz
sine at the sample root, then one octave higher. `stereo-signed16.it` puts 441 Hz
on the left and 882 Hz on the right. `mono-signed8.it` and
`stereo-unsigned8.it` exercise low-resolution PCM. `multiple-orders.it` adds an
empty second pattern while the loop continues; `empty32.it` is silent;
`pingpong.it` reverses the loop. Four explicitly named rejection fixtures cover
truncation, malformed offsets, instrument mode and an unsupported tempo effect.
Do not treat these rejection fixtures as playable instruments.

## Semantics

IT note byte 60 plays a sample at its C5Speed; QT note 60 does the same at root
60. IT calls that note C-5 and QT's MIDI-style display calls it C-4. The note
number is preserved; there is no octave shift. Integral effective C5Speed can
encode an admitted root/fine adjustment. If folding tuning produces a fractional
rate or a rate outside 8–96 kHz, export fails rather than rounding the pitch.

Imported projects carry the persisted `playback: "it-sample-v1"` contract. In
this subset, IT note-off (255) has no envelope or sustain loop to release, so it
does not stop an ordinary sample or normal loop. The pattern retains its OFF
event, and the song renderer preserves that no-op behavior. Live keyboard key-up
continues to release audition voices. Ordinary QT release events cannot be
exported as if they were equivalent IT sample-mode OFF events; export rejects
that mismatch. This distinction was confirmed against native Schism source and
actual native renders, including audio after the OFF row.

Loops use half-open frame intervals; sample stereo data is split left-plane then
right-plane in IT and interleaved in QT. Empty patterns are explicitly stored as
32 row terminators. An IT zero pattern pointer means an empty **64-row** pattern,
so this candidate rejects it. Initial speed/tempo are admitted; per-row changes
are rejected. Channel/sample/global gain and pan are constrained to the matrix.

## Architecture and bounds

`src/it.js` exports `importIT(buffer) -> {project, report}` and
`exportIT(project) -> {buffer, report}`. Import never mutates a caller's project.
All header counts, sample frame counts, data ranges and aggregate PCM sizes are
preflighted before sample allocation. Overlapping structures, truncated packed
fields, undefined field reuse, duplicate cells and nonzero unrecognized
extensions fail closed. The importer allocates only bounded pattern/state and
PCM arrays; no parser runs inside the AudioWorklet.

Maximums: 16 samples, 16 patterns, 16 playable orders, four channels, exactly 32
rows per pattern, 2 MiB decoded PCM per sample, 8 MiB decoded bank, 120 seconds
per arrangement, 8 MiB + 64 KiB input/output file. Text is limited to printable
ASCII and 25 characters for IT titles/sample names. Other QT sample provenance
is retained only in portable projects. Unknown project/sample musical extension
fields cause export rejection, protecting later instruments/mixers from silent
loss.

## Verification and independent oracle

```sh
bun test tests/it.test.js
python3 scripts/verify_it_native.py --generate-fixtures
python3 scripts/verify_it_native.py --schism "$HOME/schismtracker/build/schismtracker" --evidence evidence/qt-module-001/native-observatory.json
```

The Python standard-library generator writes the original fixtures and an
independent structural/event/PCM reference manifest. The Bun tests compare to
that manifest, test import/export/import, every admitted signedness/depth/stereo
combination, boundaries and adversarial input. The optional native command
requires the exact reference executable SHA-256. It copies that executable into
a temporary directory with `portable.txt`, whose behavior was inspected in
`schism/config.c`. It invokes the existing documented native
`--headless --diskwrite=<output.wav> <input.it>` path. It never modifies the
reference checkout or launches from the browser.

The retained native receipt records seven fixture cases and fourteen successful
native renders (original and QT-exported). Independent Python semantic views
agree, all seven native original/export WAV hashes agree in this environment,
and periodic pitch/stereo windows match 441/882/1764 Hz within the declared 2 Hz
tolerance. Native peak amplitudes stayed below 0.104. These compare **two IT files
through the same pinned native renderer**, not QT audio against native audio.
See `evidence/qt-module-001/native-observatory.json`; an initial diagnostic-text
decoding failure and its correction remain in `negative-results.json`.

The native environment was Python 3.14.4, Bun 1.4.5, Linux
7.0.0-44-generic/glibc 2.43. The oracle commit/tree and executable SHA-256 matched
[the recorded Schism baseline](SCHISM-BASELINE.md). Chromium flow evidence and
full milestone counts are recorded by the milestone receipt. Hardware listening,
physical latency, broader IT songs and cross-browser/native audio parity are
not established by these checks.

## Separate Schism WASM feasibility

The bounded experiment reached source/toolchain inspection only; **no WASM port
was built**. `emcc` was absent. Native GCC 15.2.0, SDL2 2.32.10 and libutf8proc
3.1.0 were available. Commands actually used included `command -v emcc`,
`pkg-config --modversion sdl2 libutf8proc`, source searches and reads of
`configure.ac`, `schism/main.c`, `schism/config.c`, `sys/sdl2/init.c`,
`sys/sdl2/audio.c`, `sys/sdl2/mt.c` and `sys/sdl2/dmoz.c`. No dependency was installed.

Inspection found these concrete porting boundaries:

- The native event loop is an endless poll/render loop in `schism/main.c`; a
  browser build needs an event-loop handoff rather than blocking the main thread.
- SDL2 can be dynamically loaded; `configure.ac` offers static linking via
  `--enable-sdl2-linking`. Browser linkage requires a separate validated build.
- Audio opens SDL devices and uses callbacks/locks; browser user activation,
  callback scheduling and no-blocking behavior require explicit adaptation.
- SDL thread creation/join and synchronization are abstracted in `sys/sdl2/mt.c`;
  a browser build must establish threading support or a single-thread path.
- Native path browsing, rename/delete and disk export use filesystem facilities.
  Browser local-file upload/download and virtual filesystem persistence need
  explicit user-mediated integration.
- `configure.ac` makes libutf8proc mandatory and fails when missing. A native
  installed library is not a WASM library; cross-compilation remains unresolved.
- Schism's GPL component obligations remain separate from this Apache core.
  Its AGENTS policy also forbids AI-generated upstream contributions; no upstream
  contribution or source modification was made.

The missing Emscripten toolchain is the build blocker. No speculative configure
command, successful link, browser runtime or port performance is claimed. The
original IT parser and writer are independent of this feasibility experiment.
