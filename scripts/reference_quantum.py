#!/usr/bin/env python3
"""Independent stdlib matrix-exponential, dense walk and exact lattice oracles.

Run with uv run --no-project python scripts/reference_quantum.py --check.
The fixture is deterministic; either mode can emit original WAV/CSV/SVG
research artifacts into a caller-selected --artifacts directory.
"""
import argparse
import cmath
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path
import struct
import sys
import wave

DEST = Path(__file__).resolve().parents[1] / "tests/fixtures/quantum-reference.json"


def matrix_product(a, b):
    return [[sum(x*y for x, y in zip(row, column)) for column in zip(*b)] for row in a]


def exponential(a):
    n = len(a)
    bound = max(sum(abs(x) for x in row) for row in a)
    scale = max(0, math.ceil(math.log2(bound))) if bound else 0
    scaled = [[x/2**scale for x in row] for row in a]
    result = [[complex(i == j) for j in range(n)] for i in range(n)]
    term = [row[:] for row in result]
    for k in range(1, 81):
        term = [[x/k for x in row] for row in matrix_product(term, scaled)]
        result = [[x+y for x, y in zip(r, t)] for r, t in zip(result, term)]
        if max(abs(x) for row in term for x in row) < 1e-18:
            break
    else:
        raise ArithmeticError("Matrix exponential did not converge")
    for _ in range(scale):
        result = matrix_product(result, result)
    return result


def apply(matrix, state):
    return [sum(x*y for x, y in zip(row, state)) for row in matrix]


def build():
    h = [[.2, .7, -.2], [.7, -.3, 1.1], [-.2, 1.1, .6]]
    initial = [1/math.sqrt(3), 1j/math.sqrt(3), -1/math.sqrt(3)]
    states = []
    for n in range(9):
        t = n/8
        psi = apply(exponential([[-1j*x*t for x in row] for row in h]), initial)
        states.append({"time": t, "amplitudes": [[x.real, x.imag] for x in psi], "populations": [abs(x)**2 for x in psi]})
    # A dense unitary matrix is independent of the browser's shift-array procedure.
    sites = 7
    operator = [[0j] * (sites*2) for _ in range(sites*2)]
    for position in range(sites):
        for source_coin in range(2):
            operator[2*((position-1) % sites)][2*position+source_coin] = 1/math.sqrt(2)
            operator[2*((position+1) % sites)+1][2*position+source_coin] = (1 if source_coin == 0 else -1)/math.sqrt(2)
    state = [0j]*(sites*2)
    state[2*(sites//2)] = 1/math.sqrt(2)
    state[2*(sites//2)+1] = 1j/math.sqrt(2)
    walk = []
    for step in range(9):
        walk.append({"step": step, "amplitudes": [[x.real, x.imag] for x in state], "probabilities": [abs(state[2*i])**2 + abs(state[2*i+1])**2 for i in range(sites)]})
        state = apply(operator, state)
    integer_roots = [list(root) for root in itertools.product((-1, 0, 1), repeat=8) if sum(x*x for x in root) == 2]
    half_roots = [list(root) for root in itertools.product((-.5, .5), repeat=8) if sum(x < 0 for x in root) % 2 == 0]
    roots = sorted(integer_roots + half_roots)
    assert len(integer_roots) == 112 and len(half_roots) == 128 and len(roots) == 240
    return {"schema": "qt.quantum.reference.v1", "qutrit": {"parameters": {"g01": .7, "g12": 1.1, "g02": -.2, "d0": .2, "d1": -.3, "d2": .6, "initial": "phase"}, "states": states},
            "walk": {"sites": sites, "initialCoin": "balanced", "states": walk}, "e8": roots,
            "ternary": [{"m": m, "q": q, "note": 14+33*q+m} for q in range(3) for m in range(33)]}


def compare(actual, saved):
    if isinstance(actual, dict):
        assert actual.keys() == saved.keys()
        for key in actual:
            compare(actual[key], saved[key])
    elif isinstance(actual, list):
        assert len(actual) == len(saved)
        for a, b in zip(actual, saved):
            compare(a, b)
    elif isinstance(actual, float):
        assert abs(actual-saved) < 1e-13
    else:
        assert actual == saved


def artifacts(destination, fixture):
    destination.mkdir(parents=True, exist_ok=True)
    with (destination/"qutrit.csv").open("w", newline="") as stream:
        output = csv.writer(stream)
        output.writerow(["time", "population0", "population1", "population2"])
        for state in fixture["qutrit"]["states"]:
            output.writerow([state["time"], *state["populations"]])
    rate, duration, frequency, ratio, depth = 8000, 1, 220, math.sqrt(2), 2
    pcm = []
    for n in range(rate*duration):
        t = n/rate
        envelope = min(1, n/80, (rate-1-n)/800)
        sample = math.sin(2*math.pi*frequency*t + depth*math.sin(2*math.pi*ratio*frequency*t))*.5*envelope
        pcm.append(max(-32768, min(32767, math.floor(sample*32767+.5))))
    with wave.open(str(destination/"torus-original.wav"), "wb") as stream:
        stream.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        stream.writeframes(struct.pack("<"+"h"*len(pcm), *pcm))
    # Independent rectangular-window complex DFT, 1024 frames and 1/N scale.
    size = 1024
    with (destination/"torus-spectrum.csv").open("w", newline="") as stream:
        output = csv.writer(stream)
        output.writerow(["frequency_hz", "magnitude"])
        for k in range(size//2+1):
            magnitude = abs(sum(pcm[n]/32768*cmath.exp(-2j*math.pi*k*n/size) for n in range(size)))/size
            output.writerow([k*rate/size, magnitude])
    (destination/"numerical-arrays.json").write_text(json.dumps({"qutrit": fixture["qutrit"], "walk": fixture["walk"], "torusFirst128PCM": pcm[:128]}, indent=2)+"\n")
    paths = []
    for index, color in enumerate(("#9cdac7", "#e8bf72", "#a9b8ff")):
        points = " ".join(f"{20+state['time']*460:.3f},{180-state['populations'][index]*160:.3f}" for state in fixture["qutrit"]["states"])
        paths.append(f'<polyline points="{points}" fill="none" stroke="{color}" stroke-width="2"/>')
    (destination/"qutrit-populations.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg" width="500" height="220" viewBox="0 0 500 220"><rect width="500" height="220" fill="#14202b"/><text x="20" y="205" fill="white">Independent matrix exponential: populations vs time (0–1 s)</text>'+"".join(paths)+'</svg>\n')
    root = Path(__file__).resolve().parents[1]
    sources = {name: hashlib.sha256((root/name).read_bytes()).hexdigest() for name in
               ("scripts/reference_quantum.py", "src/quantum.js", "src/generator-contract.js")}
    manifest = {
        "schema": "qt.quantum.research-artifacts.v1",
        "qutrit": fixture["qutrit"]["parameters"],
        "qutritMethod": {"propagator": "complex matrix exponential; scaling, Taylor series and squaring",
                         "hbar": 1, "hamiltonianUnits": "inverse seconds",
                         "sampleTimesSeconds": [state["time"] for state in fixture["qutrit"]["states"]],
                         "taylorTermTolerance": 1e-18, "maximumTaylorTerms": 80},
        "walk": {"sites": fixture["walk"]["sites"], "initialCoin": fixture["walk"]["initialCoin"],
                 "steps": [state["step"] for state in fixture["walk"]["states"]],
                 "method": "dense complex Hadamard-coin/periodic-shift matrix"},
        "torus": {"rate": rate, "duration": duration, "frequency": frequency,
                  "ratio": ratio, "depth": depth, "phase1": 0, "phase2": 0, "oscillators": 1,
                  "amplitude": .5, "attackSeconds": .01, "releaseSeconds": .1,
                  "channels": 1, "frames": len(pcm), "pcmEncoding": "signed int16 little-endian",
                  "quantization": "floor(x*32767+0.5), then saturate to [-32768,32767]",
                  "normalization": "none"},
        "spectrum": {"source": "torus-original.wav", "startFrame": 0, "frames": size,
                     "window": "rectangular", "pcmScale": "1/32768", "dftScale": "1/N",
                     "bins": size//2+1, "binSpacingHz": rate/size, "method": "direct complex DFT"},
        "pythonVersion": sys.version.split()[0], "sourceSHA256": sources,
        "fixtureSHA256": hashlib.sha256(DEST.read_bytes()).hexdigest(),
        "claimClass": ["NUMERICAL SIMULATION", "ARTISTIC MAPPING"],
    }
    (destination/"parameters.json").write_text(json.dumps(manifest, indent=2, allow_nan=False)+"\n")
    names = ["qutrit.csv", "torus-original.wav", "torus-spectrum.csv", "numerical-arrays.json", "qutrit-populations.svg", "parameters.json"]
    (destination/"SHA256SUMS").write_text("".join(f"{hashlib.sha256((destination/name).read_bytes()).hexdigest()}  {name}\n" for name in names))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true")
    mode.add_argument("--write", action="store_true")
    parser.add_argument("--artifacts", type=Path)
    args = parser.parse_args()
    fixture = build()
    if args.write:
        DEST.parent.mkdir(parents=True, exist_ok=True)
        DEST.write_text(json.dumps(fixture, indent=2, allow_nan=False)+"\n")
    else:
        compare(fixture, json.loads(DEST.read_text()))
    if args.artifacts:
        artifacts(args.artifacts, fixture)
    print("PASS: independent matrix exponential, 9 dense-walk states, 240 E8 roots, 99 ternary pairs")
    print("Fixture SHA-256", hashlib.sha256(DEST.read_bytes()).hexdigest())


if __name__ == "__main__":
    main()
