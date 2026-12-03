#!/usr/bin/env python3
"""Verify the committed historical snapshot, including all paths and modes."""
import subprocess
import sys
from pathlib import Path

EXPECTED = "612a9a671c36ec7e04a6e5149741ad53bc405e68"
ROOT = Path(__file__).resolve().parent.parent


def main():
    result = subprocess.run(
        ["git", "rev-parse", "--verify", "HEAD:archive/music-native"],
        cwd=ROOT, capture_output=True, text=True, check=False,
    )
    actual = result.stdout.strip()
    if result.returncode or actual != EXPECTED:
        print(f"Archive mismatch: expected {EXPECTED}, got {actual or result.stderr.strip()}",
              file=sys.stderr)
        return 1
    kind = subprocess.check_output(["git", "cat-file", "-t", actual], cwd=ROOT, text=True).strip()
    if kind != "tree":
        print(f"Expected a tree, got {kind}", file=sys.stderr)
        return 1
    print(f"Archive tree verified: {actual}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
