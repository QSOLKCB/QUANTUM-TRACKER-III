# Security and safety boundaries

Report suspected defects privately to the repository maintainer through an available private reporting channel. Do not attach confidential songs, samples, credentials or exploit payloads to public issues. No supported production release exists yet.

File importers treat data as inert: bounded bytes, frames, duration, channel count, nesting, decompression, allocations and integer arithmetic; validate before committing changes. Never execute imported binary files, shell commands, expression text or embedded project scripts. Use an explicit allowlisted AST for mathematical expressions. Treat filenames and metadata as untrusted text.

Audio starts only after a gesture, at conservative gain; bounded output, finite checks, all-notes-off, safe failure and explicit recording consent. Raw-data audition can be harsh; provide gain and peak controls. Audio callback must not block or perform unbounded work.

Optional executable plugins, live-code runtimes and shader programs require explicit trust, resource caps and independent failure handling. Native bridges require local-only authenticated connections and explicit process/device authorization. No remote plugin fetching by default. Preserve user projects on import/save failure. No telemetry or cloud requirements.

Archive is historical: not an active supported build, not a deployment input. Never serve the repository root as a production Pages artifact once the app exists; package an explicit active-file allowlist excluding archive, tests, research, local secrets and development tooling.

RAW FORGE caps raw source at 1 MiB, PCM at 2 MiB/sample and 8 MiB/bank, retained PCM/source/original assets at 24 MiB, serialized projects at 40 MiB, and active sample undo snapshots at 8 MiB/32 states. Edit recipes cap at 128 entries/32 KiB per sample. Byte transforms never execute input. Invalid edits are validated before replacing project state. UI spectrum uses a bounded DFT outside audio processing.

IT input is capped at 8 MiB + 64 KiB and preflights header, tables, pointers, non-overlapping regions, sample bank, packed lengths and event fields. Unsupported semantic content rejects atomically. Compressed samples and external/embedded extensions are never executed or decompressed. Native Schism verification is a deliberate local development command using a hash-pinned binary copied into temporary portable mode; the browser never starts it.

SIGNAL generation is worker-isolated and capped at 262144 frames/8388608 oscillator operations. Instrument voices remain preallocated (24 live plus 4 arrangement), per-instrument limits apply within each bank. Effect parameters validate before buffer construction; delay/reverb feedback is bounded. No custom expressions, plugins or optional native runtimes execute. Render callback uses preallocated voices, scalar DSP and bounded event arrays. Active effects add a bounded two-second tail; 120-second content produces at most 122-second WAV. Browser/internal allocation and scheduling are not hard-real-time guarantees.
