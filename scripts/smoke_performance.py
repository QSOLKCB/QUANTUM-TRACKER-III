"""Bounded Chromium observatory; frame timing and status delivery are not hardware latency.

uv run --no-project --with playwright==1.56.0 python scripts/smoke_performance.py \
    --output evidence/qt-signal-001/browser-performance.json
Only index.html, css/ and src/ are staged on a temporary loopback HTTP server.
"""
import argparse
import hashlib
import importlib.metadata
import json
import math
import platform
import shutil
import struct
import subprocess
import tempfile
import threading
import wave
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent

# Observers run on the UI thread. No instrumentation is inserted into process().
# Recording is bounded even if a regression unexpectedly floods the port.
OBSERVE = r"""(() => {
 const p = window.qtPerformance = {
  reports: [], acknowledgments: 0, droppedRecords: 0, outstanding: 0,
  maxOutstanding: 0, violations: [], last: null, sampleRate: null,
  armKey: false, pendingKey: null, keyTrials: [], holdNext: false,
  holding: false, heldAck: null, heldReports: 0, releaseAck: null
 };
 const NativeNode = window.AudioWorkletNode;
 window.AudioWorkletNode = class extends NativeNode {
  constructor(context, name, options) {
   super(context, name, options);
   if (name !== 'qt-tracker') return;
   p.sampleRate = context.sampleRate;
   const port = this.port, send = port.postMessage.bind(port);
   port.postMessage = (message, ...rest) => {
    if (message?.type === 'status-ack') {
     if (p.holding) { p.heldAck = message; return; }
     if (p.last?.frames !== message.frames && p.violations.length < 32)
      p.violations.push('Acknowledgment does not match latest observed frame');
     p.acknowledgments++; p.outstanding--;
    }
    return send(message, ...rest);
   };
   p.releaseAck = () => {
    const ack = p.heldAck; p.holding = false; p.heldAck = null;
    if (ack) port.postMessage(ack);
   };
   port.addEventListener('message', ({data: m}) => {
    const now = performance.now();
    if (!Number.isFinite(m.frames)) return;
    const record = {atMs: now, frames: m.frames, voices: m.voices,
     audible: m.audible, peak: m.peak, clipped: m.clipped, playing: m.playing};
    p.outstanding++; p.maxOutstanding = Math.max(p.maxOutstanding, p.outstanding);
    if (p.last && m.frames - p.last.frames < 2048 && p.violations.length < 32)
     p.violations.push('Status interval below 2048 rendered frames');
    p.last = record;
    if (p.reports.length < 4096) p.reports.push(record); else p.droppedRecords++;
    if (p.holdNext) { p.holdNext = false; p.holding = true; }
    if (p.holding) p.heldReports++;
    if (p.pendingKey !== null && m.voices > 0) {
     if (p.keyTrials.length < 32) p.keyTrials.push({keydownAtMs:p.pendingKey,
      statusAtMs:now, observedMs:now-p.pendingKey, statusFrames:m.frames});
     p.pendingKey = null;
    }
   });
   port.start();
  }
 };
 document.addEventListener('keydown', event => {
  if (p.armKey && event.code === 'KeyZ' && !event.repeat) {
   p.armKey = false; p.pendingKey = performance.now();
  }
 }, true);
})();"""

FRAME_TRIAL = r"""async ({enabled, count}) => {
 const toggle = document.querySelector('#visual-enable');
 toggle.checked = enabled;
 // The control is directly read by the application animation callback.
 // Warm-up keeps toggling and one-time drawing outside the measured interval.
 const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
 for (let i = 0; i < 12; i++) await frame();
 const start = performance.now(), before = {...qtPerformance.last};
 const intervals = []; let prior = await frame();
 for (let i = 0; i < count; i++) {
  const now = await frame(); intervals.push(now-prior); prior = now;
 }
 const m = performance.memory;
 return {visualization:enabled, intervalsMs:intervals, durationMs:performance.now()-start,
  firstStatus:before, lastStatus:{...qtPerformance.last},
  heap:m ? {usedBytes:m.usedJSHeapSize,totalBytes:m.totalJSHeapSize,limitBytes:m.jsHeapSizeLimit}:null};
}"""


def summary(values):
    ordered = sorted(values)
    def percentile(p):
        location = (len(ordered) - 1) * p
        a, b = math.floor(location), math.ceil(location)
        return ordered[a] + (ordered[b] - ordered[a]) * (location - a)
    return {"count": len(values), "medianMs": percentile(.5), "p95Ms": percentile(.95),
            "p99Ms": percentile(.99), "worstMs": max(values),
            "percentileMethod": "linear interpolation on sorted samples (n-1)*p"}


def command(*args):
    result = subprocess.run(args, cwd=ROOT, text=True, capture_output=True, check=True)
    return result.stdout.strip()


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def observe(receipt, pairs, frames):
    with tempfile.TemporaryDirectory(prefix="qt-browser-performance-") as tmp:
        root = Path(tmp)
        web = root / "web"
        site = web / "tracker"
        site.mkdir(parents=True)
        shutil.copy2(ROOT / "index.html", site)
        for name in ("css", "src"):
            shutil.copytree(ROOT / name, site / name)
        receipt["stagedSourceSHA256"] = {
            str(path.relative_to(site)): hashlib.sha256(path.read_bytes()).hexdigest()
            for path in sorted(site.rglob("*")) if path.is_file()
        }
        # Original exact-period 400 Hz, 1/4 full-scale, little-endian mono fixture.
        fixture = root / "original-loop.wav"
        pcm = b"".join(struct.pack("<h", round(8192 * math.sin(2 * math.pi * i / 120)))
                       for i in range(4800))
        with wave.open(str(fixture), "wb") as stream:
            stream.setparams((1, 2, 48000, 0, "NONE", "not compressed"))
            stream.writeframes(pcm)
        receipt["fixture"] = {"origin": "Original standard-library sine generation",
                              "rate": 48000, "frames": 4800, "channels": 1,
                              "frequencyHz": 400, "amplitudeInt16": 8192,
                              "loop": {"mode": "forward", "start": 0, "end": 4800},
                              "wavSHA256": hashlib.sha256(fixture.read_bytes()).hexdigest(),
                              "pcmSHA256": hashlib.sha256(pcm).hexdigest()}
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=web))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(headless=True, args=["--enable-precise-memory-info"])
                try:
                    page = browser.new_page(viewport={"width": 1440, "height": 1000})
                    errors = receipt["pageErrors"] = []
                    blocked = receipt["nonlocalRequestsBlocked"] = []
                    def request(route):
                        address = urlsplit(route.request.url)
                        if address.scheme == "http" and address.hostname == "127.0.0.1" and address.port == server.server_port:
                            route.continue_()
                        else:
                            if len(blocked) < 32:
                                blocked.append(address.scheme + "://" + (address.hostname or ""))
                            route.abort()
                    page.route("**/*", request)
                    page.on("pageerror", lambda error: errors.append(str(error)[:1000]) if len(errors) < 32 else None)
                    page.add_init_script(OBSERVE)
                    page.goto(f"http://127.0.0.1:{server.server_port}/tracker/")
                    page.locator("#new").click()
                    page.locator("#wav-file").set_input_files(str(fixture))
                    page.wait_for_function("document.querySelector('#sample-info').textContent.includes('4800 frames')")
                    page.locator("#selection-start").fill("0")
                    page.locator("#selection-end").fill("4800")
                    page.locator("#loop-mode").select_option("forward")
                    page.locator("#apply-loop").click()
                    page.locator("#enable").click()
                    page.wait_for_function("document.querySelector('#enable').textContent === 'Audio enabled'")
                    page.locator("#grid").focus()
                    receipt["browser"] = {"engine": "Chromium", "version": browser.version,
                        **page.evaluate("({userAgent:navigator.userAgent,hardwareConcurrency:navigator.hardwareConcurrency,deviceMemoryGiB:navigator.deviceMemory??null,devicePixelRatio,visibility:document.visibilityState,sampleRate:qtPerformance.sampleRate,crossOriginIsolated,performanceTimeOrigin:performance.timeOrigin})")}
                    # Each latency sample begins after a confirmed zero-voice report.
                    for index in range(6):
                        page.wait_for_function("qtPerformance.last?.voices === 0")
                        page.evaluate("qtPerformance.armKey = true")
                        page.keyboard.down("z")
                        page.wait_for_function("count => qtPerformance.keyTrials.length === count", arg=index + 1)
                        page.keyboard.up("z")
                    page.wait_for_function("qtPerformance.last?.voices === 0")
                    key_trials = page.evaluate("qtPerformance.keyTrials")
                    receipt["keydownToVoicedStatus"] = {
                        "definition": "DOM keydown capture to first delivered worklet status reporting an active voice",
                        "limits": "Includes report interval, dispatch and UI observation; not sample onset, scheduling deadline or hardware latency.",
                        "trials": key_trials, "summary": summary([x["observedMs"] for x in key_trials])}
                    page.keyboard.down("z")
                    page.wait_for_function("qtPerformance.last?.voices === 1 && qtPerformance.last?.peak > 0")
                    trials = receipt["frameTrials"] = []
                    # Alternating pair order controls simple order/warm-up bias.
                    for pair in range(pairs):
                        for enabled in ([False, True] if pair % 2 == 0 else [True, False]):
                            trial = page.evaluate(FRAME_TRIAL, {"enabled": enabled, "count": frames})
                            trial["pair"] = pair
                            trial["summary"] = summary(trial["intervalsMs"])
                            trials.append(trial)
                    receipt["frameSummary"] = {
                        "visualizationEnabled" if enabled else "visualizationDisabled": summary([
                            value for trial in trials if trial["visualization"] == enabled
                            for value in trial["intervalsMs"]]) for enabled in (False, True)}
                    receipt["pairedMedianDifferenceMs"] = [
                        next(t["summary"]["medianMs"] for t in trials if t["pair"] == pair and t["visualization"])
                        - next(t["summary"]["medianMs"] for t in trials if t["pair"] == pair and not t["visualization"])
                        for pair in range(pairs)]
                    # Withhold one ack, busy the actual UI thread, then leave the ack
                    # withheld briefly after recovery to expose any queued-message burst.
                    page.evaluate("qtPerformance.holdNext = true")
                    page.wait_for_function("qtPerformance.heldAck !== null")
                    before = page.evaluate("({...qtPerformance.last,heldReports:qtPerformance.heldReports})")
                    stall = page.evaluate("""() => { const start = performance.now();
                        while (performance.now() - start < 200) {}
                        return {requestedMs:200,observedMs:performance.now()-start}; }""")
                    page.wait_for_timeout(120)
                    held = page.evaluate("({heldReports:qtPerformance.heldReports,outstanding:qtPerformance.outstanding,frames:qtPerformance.last.frames})")
                    page.evaluate("qtPerformance.releaseAck()")
                    page.wait_for_function("frames => qtPerformance.last.frames > frames", arg=before["frames"])
                    after = page.evaluate("({...qtPerformance.last})")
                    receipt["mainThreadStall"] = {**stall, "postStallAckHoldMs": 120,
                        "before": before, "whileAckHeld": held, "afterAck": after,
                        "renderedFrameAdvance": after["frames"] - before["frames"],
                        "renderedSecondsAdvance": (after["frames"] - before["frames"]) / receipt["browser"]["sampleRate"],
                        "limits": "Status frame counter advances across the stall. This does not prove absence of hardware underruns or uninterrupted audible delivery."}
                    assert held["heldReports"] == 1, "Multiple reports observed while acknowledgment was held"
                    assert held["outstanding"] == 1, "Held status did not remain singly outstanding"
                    assert after["frames"] - before["frames"] >= 4096, "Insufficient rendered progress across UI stall"
                    assert after["audible"] > before["audible"], "No further audible frames reported across UI stall"
                    page.keyboard.up("z")
                    page.wait_for_function("qtPerformance.last?.voices === 0")
                    page.wait_for_timeout(250)  # allow the final changed counter report
                    idle_start = page.evaluate("qtPerformance.reports.length")
                    page.wait_for_timeout(250)
                    observed = page.evaluate("({reports:qtPerformance.reports,acknowledgments:qtPerformance.acknowledgments,maxOutstanding:qtPerformance.maxOutstanding,outstanding:qtPerformance.outstanding,droppedRecords:qtPerformance.droppedRecords,violations:qtPerformance.violations})")
                    receipt["telemetry"] = {**observed, "idleAdditionalReports": len(observed["reports"]) - idle_start,
                        "limits": "Main-thread port observer with deliberately delayed ack; no callback allocation instrumentation."}
                    assert observed["maxOutstanding"] == 1
                    assert observed["outstanding"] == 0
                    assert observed["droppedRecords"] == 0
                    assert not observed["violations"], observed["violations"]
                    assert receipt["telemetry"]["idleAdditionalReports"] == 0
                    assert not errors, errors
                    assert not blocked, blocked
                    receipt["status"] = "PASS"
                finally:
                    browser.close()
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "evidence/qt-signal-001/browser-performance.json")
    parser.add_argument("--pairs", type=int, choices=range(2, 6), default=3)
    parser.add_argument("--frames", type=int, choices=range(30, 181), default=90)
    args = parser.parse_args()
    receipt = {"schema": "qt.browser-performance.v1", "status": "FAIL",
        "resultClass": "SOFTWARE PROPERTY", "createdUTC": datetime.now(timezone.utc).isoformat(),
        "baselineCommit": command("git", "rev-parse", "HEAD"),
        "baselineTree": command("git", "rev-parse", "HEAD^{tree}"),
        "workingTreeStatus": command("git", "status", "--short").splitlines(),
        "scriptSHA256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "environment": {"platform": platform.platform(), "machine": platform.machine(),
            "python": platform.python_version(), "playwright": importlib.metadata.version("playwright")},
        "design": {"pairs": args.pairs, "framesPerTrial": args.frames,
            "warmupFramesPerTrial": 12, "order": "AB, BA, AB, ...; A=disabled, B=enabled",
            "voiceCount": 1, "effects": "project defaults (bypass)",
            "heap": "Chromium performance.memory with --enable-precise-memory-info; UI heap snapshots only, not process peak memory",
            "limitations": ["Headless rAF intervals are UI frame pacing, not audio callback duration or deadline measurements.",
                "Both conditions retain animation scheduling and status observers; disabled skips visual drawing.",
                "Fixed periodic waveform is phase-continuous across trials; trial phase is not reset.",
                "Port wrappers and report records add bounded main-thread overhead in every condition.",
                "No optimization adopted; observations do not establish equivalence or improvement."]}}
    try:
        observe(receipt, args.pairs, args.frames)
    except Exception as error:
        receipt["error"] = f"{type(error).__name__}: {error}"[:4000]
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(receipt, indent=2) + "\n")
    print(json.dumps({"status": receipt["status"], "output": str(args.output),
                      "frameSummary": receipt.get("frameSummary"), "error": receipt.get("error")}))
    return 0 if receipt["status"] == "PASS" else 1


if __name__ == "__main__":
    raise SystemExit(main())
