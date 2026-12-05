#!/usr/bin/env python3
"""Independent standard-library RAW conversion and analysis fixture oracle.

No application implementation imports. Python integer decoding and complex DFT
serve as independent references for the JavaScript byte decoder and analyzer.
Run: uv run --no-project python scripts/reference_raw.py --check
"""
import argparse
import base64
import cmath
import hashlib
import json
import math
from pathlib import Path
import struct

DESTINATION = Path(__file__).resolve().parents[1] / "tests/fixtures/raw-reference.json"


def analysis(pcm, rate, channels):
    floats = [x / 32768 for x in pcm]
    return {
        "frames": len(pcm) // channels,
        "duration": len(pcm) / channels / rate,
        "rate": rate,
        "channels": channels,
        "peak": max(map(abs, floats)),
        "rms": math.sqrt(math.fsum(x*x for x in floats) / len(floats)),
        "dc": math.fsum(floats) / len(floats),
        "channelDC": [math.fsum(floats[c::channels]) / (len(pcm) // channels) for c in range(channels)],
        "clippedFrames": sum(any(x in (-32768, 32767) for x in pcm[i:i+channels]) for i in range(0, len(pcm), channels)),
    }


def pcm_hash(pcm):
    return hashlib.sha256(struct.pack("<" + "h" * len(pcm), *pcm)).hexdigest()


def build():
    vectors = []
    for bits in (8, 16, 24, 32):
        for signed in (False, True):
            half = 2**(bits - 1)
            integers = [-half, -half + 1, -1, 0, 1, half - 2, half - 1] if signed else [0, 1, half - 1, half, half + 1, 2**bits - 2, 2**bits - 1]
            for endian in ("le", "be"):
                order = "little" if endian == "le" else "big"
                raw = b"".join(x.to_bytes(bits // 8, order, signed=signed) for x in integers)
                decoded = [int.from_bytes(raw[i:i+bits//8], order, signed=signed) for i in range(0, len(raw), bits//8)]
                centered = decoded if signed else [x-half for x in decoded]
                pcm = [x * (2**(16-bits)) if bits <= 16 else x // (2**(bits-16)) for x in centered]
                vectors.append({"name": ("s" if signed else "u") + str(bits) + "-" + endian,
                                "bytes": base64.b64encode(raw).decode(),
                                "options": {"format": ("s" if signed else "u") + str(bits), "endian": endian, "rate": 22050, "channels": 1},
                                "pcm": pcm, "analysis": analysis(pcm, 22050, 1), "pcmSHA256": pcm_hash(pcm),
                                "sourceSHA256": hashlib.sha256(raw).hexdigest()})
    for endian in ("le", "be"):
        values = [-math.inf, math.nan, math.inf, -2, -1, -0.5, -1/65536, 0, 1/65536, 0.5, 1, 2]
        fmt = "<f" if endian == "le" else ">f"
        raw = b"".join(struct.pack(fmt, x) for x in values)
        pcm = [0 if not math.isfinite(x) else max(-32768, min(32767, math.floor(x * 32768 + .5))) for x in values]
        vectors.append({"name": "f32-" + endian, "bytes": base64.b64encode(raw).decode(),
                        "options": {"format": "f32", "endian": endian, "rate": 48000, "channels": 2},
                        "pcm": pcm, "analysis": analysis(pcm, 48000, 2), "pcmSHA256": pcm_hash(pcm),
                        "sourceSHA256": hashlib.sha256(raw).hexdigest()})
    waveform = [math.floor(math.sin(2 * math.pi * 4 * n / 32) * 16000 + 0.5) for n in range(32)]
    spectrum = [abs(sum(x / 32768 * cmath.exp(-2j * math.pi * k * n / 32) for n, x in enumerate(waveform))) / 32 for k in range(17)]
    return {"schema": "qt.raw.reference.v1", "claimClass": "SOFTWARE PROPERTY", "oracle": "Python standard library int.from_bytes / struct / cmath",
            "vectors": vectors, "spectrum": {"pcm": waveform, "size": 32, "magnitudes": spectrum}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group(required=True)
    action.add_argument("--check", action="store_true")
    action.add_argument("--write", action="store_true")
    args = parser.parse_args()
    result = build()
    rendered = json.dumps(result, indent=2, allow_nan=False) + "\n"
    if args.write:
        DESTINATION.parent.mkdir(parents=True, exist_ok=True)
        DESTINATION.write_text(rendered)
    else:
        saved = json.loads(DESTINATION.read_text())
        # Conversion / hashes are exact. libm spectral differences get D1 tolerance.
        expected_spectrum = saved.pop("spectrum")
        actual_spectrum = result.pop("spectrum")
        assert saved == result, "RAW conversion or analysis reference mismatch"
        assert expected_spectrum["pcm"] == actual_spectrum["pcm"]
        assert all(abs(a-b) < 1e-14 for a, b in zip(expected_spectrum["magnitudes"], actual_spectrum["magnitudes"]))
    print(f"PASS: {len(build()['vectors'])} independent PCM vectors; DFT tolerance 1e-14")
    print("Fixture SHA-256", hashlib.sha256(DESTINATION.read_bytes()).hexdigest())


if __name__ == "__main__":
    main()
