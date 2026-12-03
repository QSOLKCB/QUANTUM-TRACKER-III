# QT-KEYJAZZ-001 — v0.1.0 candidate

Original browser tracker implementation, no upstream engine code. Load via local HTTP or HTTPS (AudioWorklet secure context). Click Enable audio; monitor gain defaults to 0.6 after a fixed 0.12 engine master. No audio is started automatically. The demo contains original procedural PCM.

## Workflow
- New or Demo; import PCM WAV or any file as signed/unsigned 8-bit raw. Choose raw rate explicitly. Select a sample; waveform shows min/max across its channels.
- Keyboard lower row Z S X D C V G B H N J M and upper Q 2 W 3 E R 5 T 6 Y 7 U. Base octave 0–7, C-4 = original playback rate (MIDI 60, not pitch detection). Held physical keys identify independent voices; repeats ignored; focus loss/panic clears voices and stops song. Keyboard focus in form fields is reserved for editing.
- Audition mode never writes notes. Enable step entry, click a cell, play a note; cursor advances by the chosen row step. Arrows move; Delete clears; Note off writes OFF. Four channels, 32 rows per pattern, 16 patterns/orders. Orders are zero-based comma-separated pattern numbers. Each channel is monophonic in song playback; live audition has up to 24 independent voices.
- Play snapshots the current pattern/order event stream. Editing notes during playback affects future starts, not the active plan. Import/open resets playback. Stop stops song only; Panic stops everything.
- Save/Open portable .qt.json with canonical little-endian int16 PCM encoded as base64. Explicit download; the dirty flag clears when a download is requested, not when the browser confirms a disk write. Verify the saved file before discarding work. No autosave. Export WAV runs in a separate worker, stereo 48 kHz signed 16-bit, same scalar engine as worklet; monitor gain applies only to listening.
- Source constraints: WAV RIFF PCM mono/stereo 8/16-bit, 8–96 kHz; raw 1 MiB max; decoded sample 2 MiB max, bank 8 MiB max, 16 samples, project file 16 MiB max. No automatic fallback from malformed WAV to raw. Song duration <=120 s. No sample loops, tuning beyond rate and note, live record, effects, MIDI, IT modules or plugins in this release.

## Timing / rendering
Tracker row r begins at floor(r * sampleRate * speed * 5 / (2 * BPM)); equal-frame events follow channel order. Events compile before playback. Each render frame mixes independent live and song banks of fixed voice slots; linear interpolation, 16-frame attack, 32-frame note-off fade, natural sample completion, immediate same-channel replacement and hard stop at exact song length. Master is fixed, finite output clamped; clipping counted per stereo frame. No automatic normalization. Web Audio output and device conversion are outside renderer equivalence. The message port is browser-managed; no claim of bounded browser-internal queue or hard real-time deadlines.

D0 deterministic event schedule; same-implementation PCM repeatability tested, not cross-browser D2. Physical latency, owner musical acceptance, Firefox/WebKit, actual native playback comparison and sustained worst-case timing remain unverified. The browser smoke observes nonzero rendered worklet output and exported PCM, not physical sound.
