# QT-RAW-001 — RAW FORGE

RAW FORGE interprets inert local bytes and edits the resulting sample. It does not run imported programs or infer whether a file is music. WAV import remains a separate strict parser: a malformed WAV is never automatically reinterpreted as RAW.

## Musical workflow

1. Enable audio, set a conservative monitor gain, and import any small local file through **Import RAW / any file**.
2. Select its numeric format, byte order, mono/stereo layout, source rate, byte offset and frame stride. Reinterpret the retained source without selecting the file again.
3. Zoom into the waveform and navigate horizontally. Set the exact selection `[start, end)` in sample frames. Crop/trim keeps that interval; slice creates the same bounded PCM region for use as another instrument where the UI offers it.
4. Reverse, fade, normalize, remove DC or change gain. Decimate and repeat turn the selection into a new sample. Undo/redo restores sample PCM and tuning/loop metadata from the retained bounded history.
5. Set root note, fine tuning and loop markers. Click the tracker grid to return keyboard focus, then play the two Keyjazz keyboard rows. Form inputs retain normal typing behavior.
6. Save the portable `.qt.json` project. It retains admitted source bytes and original PCM without requiring access to the external file.

The independent decoder/editor is `src/raw-forge.js`. Interpretation, analysis, hashes and transformations execute outside the audio render callback. The application validates candidate samples and aggregate project limits before committing them.

## Byte interpretation contract

Source input is 1 byte–1 MiB; rendered PCM is at most 2 MiB per sample. Rate is an integer from 8,000 through 96,000 Hz. Mono or stereo samples use canonical signed int16 interleaved PCM internally. Larger integer formats and float32 are explicitly quantized; this candidate does not retain their precision in the rendered PCM.

| Format | Conversion to int16 |
| --- | --- |
| Signed 8/16/24/32 | Read the unsigned word `u`; if `u >= 2^(b-1)`, subtract `2^b`. Emit `floor(s * 2^(16-b))`. |
| Unsigned 8/16/24/32 | Subtract `2^(b-1)` from the unsigned word; emit `floor(centered * 2^(16-b))`. |
| IEEE float32 | NaN and either infinity become zero and increment `nonfinite`. Finite values emit `clamp(round(x*32768), -32768, 32767)`. Half ties round toward positive infinity. |

Integer minimum maps to −32768. Signed zero and unsigned midpoint map to zero. Integer maxima map to 32512 for 8-bit and 32767 for 16/24/32-bit. Float −1 maps to −32768, +1 to 32767. Integer conversion above 16 bits discards low bits by floor division; it does not dither. 24-bit sign extension is arithmetic and never relies on an unavailable 24-bit typed array.

Multibyte formats explicitly select little or big endian. Eight-bit byte order has no effect. A frame consists of adjacent channel values (`L,R` for stereo), then optional padding up to the next frame stride. Stride zero means packed frames. Other strides must be integer byte counts at least `channels * bytesPerValue`, at most 1 MiB. Offset can be any integer byte address; alignment is not required because reads use `DataView`.

The decoder accepts every complete frame payload beginning at `offset + frame*stride`. Incomplete final channel values/frames are ignored, never zero-filled or partially emitted. `interpretation.trailingBytes` reports every byte after the last complete payload, including final padding. An input containing no complete payload is rejected. This rule permits a final frame whose channel payload is complete even when its optional stride padding is absent.

## Editing contract

Selections are nonempty half-open frame intervals `[start,end)`. Stereo edits preserve channel pairing. Source bytes and original PCM are never changed by an edit. Each edit allocates a validated new PCM buffer and appends a canonical recipe; at most 128 recipe records are admitted.

| Operation | Meaning |
| --- | --- |
| Crop / trim / slice | Keep selected frames. These names share the exact PCM transformation. |
| Reverse | Reverse selected frames, preserving each stereo pair. |
| Fade in / out | Linear endpoint-inclusive amplitude ramp. A one-frame fade emits zero. |
| Normalize | Scale the selection's joint-channel absolute peak to `target*32767`, target 0–1. Silence stays silent. No automatic normalization occurs. |
| DC removal | Subtract each channel's selection mean independently. |
| Gain | Multiply selected frames by a finite gain 0–16. |
| Decimate | Keep every Nth selected frame, N=1–64; source rate stays unchanged. This is an intentional aliasing transformation, not a resampler. |
| Repeat | Concatenate the selection N times, N=1–64, subject to output-size limits. |

Amplitude operations round to nearest with half ties toward positive infinity, then saturate to signed int16. DC removal can clip after subtracting a mean, so inspect the resulting peak/rail count. Length-changing operations reset loops to off and markers to the new full sample. Other edits retain the existing frame-indexed markers. This explicitly includes reverse: markers are not reflected automatically.

Session undo defaults to 32 states and an 8 MiB accounting budget for PCM, retained source, original PCM and recipe text. Oldest states are evicted when needed; a single candidate larger than the budget is rejected. Large samples may retain only one state and have no undo capacity. New edits after undo discard the redo branch. Failed edits do not change history. The current UI keeps history only for the continuous editing session of the selected sample; selecting another sample resets that session. The portable project retains admitted source/original PCM and the recipe, while session undo states are not a portable full-project version history.

Loop ranges are half-open, with at least two frames for active loops. Playback uses linear interpolation and root-note/fine-tuning pitch scaling. Consult the engine's loop tests for exact forward wrap and ping-pong reflection behavior; discontinuous imported data may click at loop boundaries. No automatic crossfade is implied.

## Byte transformations

Each operation returns a separate byte array and leaves its input unchanged. Invert complements all eight bits. AND mask and XOR mask accept integer masks 0–255. Rotation is an 8-bit circular left rotation by 0–7 bits. Byte swapping reverses complete groups of 2–4 bytes; an incomplete final group stays unchanged.

Seeded corruption uses a 32-bit LCG, `s = (1664525*s + 1013904223) mod 2^32`, with two draws per byte. The first draw selects a byte when `s/2^32 < probability`; the second draw's high byte supplies an XOR mask. Probability is finite in 0–1 and seed is an unsigned 32-bit integer, including zero. Every byte consumes two draws even when unselected. This is reproducible data manipulation, not cryptographic randomness or error correction.

## Analysis and independent checks

Duration, channel count, rate, peak, RMS and DC derive from signed PCM values divided by 32768. RMS and aggregate DC include all channels; `channelDC` additionally reports each channel's mean. `clippedFrames` counts frames with at least one endpoint value (−32768 or 32767). It is a rail count and cannot prove which source values were previously clipped. SHA-256 hashes cover exact retained source bytes and explicitly encoded little-endian int16 rendered PCM, without host-endian assumptions.

The basic spectrum is a direct DFT of the first 256 frames by default (allowed powers of two 16–1024), channel-averaged, rectangular-windowed, zero-padded when shorter, and scaled by `1/N`. It includes DC and Nyquist; displayed bins are not doubled. It is a bounded preview, not calibrated power-spectral-density measurement. Stereo phase cancellation can reduce the mono-average spectrum.

Run the independent standard-library oracle with:

```sh
uv run --no-project python scripts/reference_raw.py --check
bun test tests/raw-forge.test.js
```

The Python fixture uses `int.from_bytes`, `struct`, `math.fsum` and complex exponentials, not application functions. It supplies 18 format/byte-order cases with extrema, 24-bit sign extension, float nonfinite values, analysis, canonical hashes and a DFT comparison. Numerical DFT/analysis comparisons use absolute tolerance `1e-14`; PCM and SHA-256 comparisons are exact. These are SOFTWARE PROPERTY results. No hardware listening or physical latency claim follows from them.

## Original demonstration instruments

`rawDemos()` provides three small original instruments; all source bytes and rendered PCM together fit comfortably below 4 KiB:

| Instrument | Source and musical experiment |
| --- | --- |
| Computational alphabet | The original text “THE ART OF COMPUTATION. EVERY FILE IS A POTENTIAL INSTRUMENT. ” interpreted as unsigned 8-bit, 8 kHz, forward loop. Explore short subphrase loops and XOR masks. |
| Counter ramp | The integer byte sequence 0–255, unsigned 8-bit, 8 kHz, forward loop. Try decimation, pitch transposition and ping-pong. |
| Seeded counter fracture | The same counter with seed 42 and corruption probability 0.125. Compare it with the counter and use masks to change its harmonic texture. |

These are ARTISTIC MAPPING examples. They contain no copied recording, executable, confidential file or research dataset. Application code, Python reference and fixture data were written for this project under its Apache-2.0 license; no third-party implementation is incorporated.

## Workbench and portable project contract

Use Import RAW with any inert file, select explicit format/rate/endian/channels/offset/stride and press Reinterpret source. No new file selection is needed. Drag the waveform or enter exact selection bounds; zoom and navigate with the view controls. Apply edits, set root MIDI/fine cents and the loop from selection, then focus the tracker to audition. Slice creates a new sample. Binary transforms always start from retained source bytes; each operation records its parameters. The original rendered PCM remains retained. Undo/redo covers the active sample session and is reset on sample switching/project open; the portable edit log remains saved.

Project schema qt.project.v2 stores current PCM, optional original PCM, optional source bytes, root/fine, loop and bounded edit receipts. V1 migrates deterministically with root 60, fine 0 and no loop; unsupported schema versions reject. Rendered PCM is authoritative; recipes do not automatically execute on load. Save/load needs no external file. Original/raw sources are SHA-256 displayed; canonical generated PCM hash covers little-endian signed int16 interleaved samples.

Loop intervals are [start,end), at least two frames. Forward interpolation at end−1 uses start as its next point. Ping-pong reflects at frame centers start and end−1 without duplicate endpoints; linear interpolation follows that reflected coordinate. Overshoot is reduced modulo period. Initial playback includes the prefix before loop start. Key release still uses the existing 32-frame release. Root MIDI 60 reproduces legacy playback; fine cents changes playback ratio by 2^(cents/1200).

The portable asset limits are 2 MiB PCM/sample, 8 MiB active PCM bank, 24 MiB total current/original/source storage, 40 MiB serialized JSON, 16 samples. Histories count their retained source/original bytes conservatively. No full precision float/high-depth master is claimed: all input is explicitly quantized to the existing int16 renderer; source bytes permit reinterpretation.

### Original decoding receipt

New RAW and WAV imports additionally retain `originalInterpretation`, schema `qt.source-decoding.v1`, alongside the immutable source and original PCM. It records `kind`, numeric format/byte order, original rate/channel count/frame count, source offset/stride, incomplete trailing-byte count and nonfinite-value count. For WAV, offset points at the data payload, stride is block alignment, and trailingBytes is zero because the admitted WAV PCM payload consists of complete frames; RIFF metadata after that payload is not raw trailing audio. Reinterpretation changes the current `interpretation` only. Editing, undo/redo and project save/load preserve the original receipt.

The optional receipt is at most 2 KiB of JSON, requires retained source/original PCM, and validates its dimensions against those assets. Existing v1/v2 projects without it remain supported. Their original decoding rate/channel/options are **unknown where not otherwise recorded**; migration does not invent a receipt from the current interpretation. Current rendered PCM and current playback rate remain authoritative. This additive optional v2 metadata does not change PCM or loop rendering.
