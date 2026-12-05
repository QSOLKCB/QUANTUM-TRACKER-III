"""Observe bounded worker generation beside real browser Keyjazz.

uv run --no-project --with playwright==1.56.0 python scripts/smoke_quantum_performance.py \
    --output /tmp/qt-quantum-browser-performance.json

Only the active static app is served. Timing is observational, without performance
pass thresholds. Audio status counters are software evidence, not hardware audio.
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

OBSERVE = r"""(() => {
 const p = window.qtQuantumPerformance = {last:null,reports:[],dropped:0,
  workers:[],activeWorker:null,sampleRate:null};
 const NativeNode = window.AudioWorkletNode;
 window.AudioWorkletNode = class extends NativeNode {
  constructor(context,name,options) {
   super(context,name,options); if(name!=='qt-tracker')return;
   p.sampleRate=context.sampleRate;
   this.port.addEventListener('message',({data:m})=>{
    if(!Number.isFinite(m.frames))return;
    p.last={atMs:performance.now(),frames:m.frames,audible:m.audible,
     voices:m.voices,peak:m.peak,clipped:m.clipped,
     previewSample:m.previewSample,previewPosition:m.previewPosition};
    if(p.reports.length<4096)p.reports.push(p.last);else p.dropped++;
   });this.port.start();
  }
 };
 const NativeWorker=window.Worker;
 window.Worker=class extends NativeWorker {
  constructor(url,options) {
   super(url,options); if(!String(url).endsWith('/generator-worker.js'))return;
   const send=this.postMessage.bind(this);let record=null;
   this.postMessage=(data,...rest)=>{
    record={descriptor:data,startMs:performance.now(),firstStatus:{...p.last},
     firstReport:p.reports.length,rafIntervalsMs:[]};
    p.workers.push(record);p.activeWorker=record;let prior=null;
    const frame=now=>{
     if(p.activeWorker!==record)return;
     if(prior!==null&&record.rafIntervalsMs.length<4096)record.rafIntervalsMs.push(now-prior);
     prior=now;requestAnimationFrame(frame);
    };requestAnimationFrame(frame);
    return send(data,...rest);
   };
   // Registered before the UI result handler: snapshot ends before sample adoption
   // deliberately resets the worklet bank and its voices.
   this.addEventListener('message',({data})=>{
    if(!record)return;
    record.endMs=performance.now();record.lastStatus={...p.last};
    record.lastReport=p.reports.length;record.receipt=data.receipt??null;
    record.error=data.error??null;record.pcmWords=data.sample?.pcm?.length??null;
    record.elapsedMs=record.endMs-record.startMs;p.activeWorker=null;
   });
  }
 };
})();"""

FRAME_TRIAL = r"""async ({enabled,count}) => {
 const toggle=document.querySelector('#quantum-visual-enable');
 toggle.checked=enabled;toggle.dispatchEvent(new Event('change'));
 const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 for(let i=0;i<8;i++)await next();
 const before={...qtQuantumPerformance.last},start=performance.now();
 const intervals=[];let prior=await next();
 for(let i=0;i<count;i++){const now=await next();intervals.push(now-prior);prior=now;}
 const m=performance.memory;
 return {geometry:enabled,intervalsMs:intervals,durationMs:performance.now()-start,
  firstStatus:before,lastStatus:{...qtQuantumPerformance.last},
  visualClockMode:document.querySelector('#quantum-clock').dataset.mode,
  heap:m?{usedBytes:m.usedJSHeapSize,totalBytes:m.totalJSHeapSize,limitBytes:m.jsHeapSizeLimit}:null};
}"""


def summary(values):
    if not values:
        return {"count": 0}
    ordered = sorted(values)

    def percentile(p):
        location = (len(ordered) - 1) * p
        a, b = math.floor(location), math.ceil(location)
        return ordered[a] + (ordered[b] - ordered[a]) * (location - a)

    return {"count": len(values), "medianMs": percentile(.5), "p95Ms": percentile(.95),
            "p99Ms": percentile(.99), "worstMs": max(values),
            "percentileMethod": "linear interpolation on sorted samples (n-1)*p"}


def command(*args):
    return subprocess.run(args, cwd=ROOT, text=True, capture_output=True,
                          check=True).stdout.strip()


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def observe(receipt, pairs, frames):
    with tempfile.TemporaryDirectory(prefix="qt-quantum-performance-") as tmp:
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
        # Authored integer-period sine: 400 Hz, 100 ms, conservative 1/4 amplitude.
        fixture = root / "original-loop.wav"
        pcm = b"".join(struct.pack("<h", round(8192 * math.sin(2 * math.pi * i / 120)))
                       for i in range(4800))
        with wave.open(str(fixture), "wb") as stream:
            stream.setparams((1, 2, 48000, 0, "NONE", "not compressed"))
            stream.writeframes(pcm)
        receipt["auditionFixture"] = {"origin": "Original stdlib sine; no reference audio copied",
            "rate": 48000, "frames": 4800, "channels": 1, "frequencyHz": 400,
            "amplitudeInt16": 8192, "loop": {"mode": "forward", "start": 0, "end": 4800},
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
                        if (address.scheme == "http" and address.hostname == "127.0.0.1"
                                and address.port == server.server_port):
                            route.continue_()
                        else:
                            if len(blocked) < 32:
                                blocked.append(address.scheme + "://" + (address.hostname or ""))
                            route.abort()

                    page.route("**/*", request)
                    page.on("pageerror", lambda error: errors.append(str(error)[:1000])
                            if len(errors) < 32 else None)
                    page.add_init_script(OBSERVE)
                    page.goto(f"http://127.0.0.1:{server.server_port}/tracker/")
                    page.locator("#new").click()
                    page.locator("#wav-file").set_input_files(str(fixture))
                    page.wait_for_function("document.querySelector('#sample-info').textContent.includes('4800 frames')")
                    page.locator("#selection-start").fill("0")
                    page.locator("#selection-end").fill("4800")
                    page.locator("#loop-mode").select_option("forward")
                    page.locator("#apply-loop").click()
                    page.locator("#quantum-engine").select_option("walk")
                    page.locator("#quantum-rate").fill("96000")
                    page.locator("#quantum-duration").fill("4")
                    page.locator("#quantum-param-sites").fill("63")
                    page.locator("#quantum-param-steps").fill("256")
                    page.locator("#enable").click()
                    page.wait_for_function("document.querySelector('#enable').textContent === 'Audio enabled'")
                    page.locator("#grid").focus()
                    page.keyboard.down("z")
                    page.wait_for_function("qtQuantumPerformance.last?.voices===1 && qtQuantumPerformance.last?.peak>0")
                    receipt["browser"] = {"engine": "Chromium", "version": browser.version,
                        **page.evaluate("({userAgent:navigator.userAgent,hardwareConcurrency:navigator.hardwareConcurrency,deviceMemoryGiB:navigator.deviceMemory??null,devicePixelRatio,visibility:document.visibilityState,sampleRate:qtQuantumPerformance.sampleRate,crossOriginIsolated})")}
                    page.locator("#quantum-render").click()
                    page.wait_for_function("qtQuantumPerformance.workers[0]?.endMs !== undefined", timeout=30000)
                    page.wait_for_function("document.querySelector('#sample').options.length===2 && !document.querySelector('#quantum-render').disabled")
                    page.keyboard.up("z")
                    worker = page.evaluate("qtQuantumPerformance.workers[0]")
                    reports = page.evaluate("qtQuantumPerformance.reports")[worker["firstReport"]:worker["lastReport"]]
                    worker["reportsDuringWorker"] = reports
                    worker["frameAdvance"] = worker["lastStatus"]["frames"] - worker["firstStatus"]["frames"]
                    worker["audibleFrameAdvance"] = worker["lastStatus"]["audible"] - worker["firstStatus"]["audible"]
                    worker["rafSummary"] = summary(worker["rafIntervalsMs"])
                    receipt["maximumWalkWhileKeyjazz"] = worker
                    assert worker["error"] is None, worker["error"]
                    assert worker["receipt"]["frames"] == 384000 and worker["pcmWords"] == 768000
                    assert worker["frameAdvance"] > 0 and worker["audibleFrameAdvance"] > 0, "No observed audio progress while worker ran"
                    assert reports and all(r["voices"] == 1 and r["peak"] > 0 for r in reports), "Loop voice missing from worker-interval reports"

                    # The installed maximum-domain generated sample is now looped.
                    # Reloading its unchanged PCM recipe reattaches visual snapshots
                    # after RAW editing creates a replacement sample object.
                    page.locator("#selection-start").fill("0")
                    page.locator("#selection-end").fill("384000")
                    page.locator("#loop-mode").select_option("forward")
                    page.locator("#apply-loop").click()
                    page.locator("#quantum-load-recipe").click()
                    page.wait_for_function("qtQuantumPerformance.workers[1]?.endMs !== undefined", timeout=30000)
                    page.wait_for_function("!document.querySelector('#quantum-render').disabled")
                    # Isolate the quantum geometry switch; retain identical waveform
                    # cursor, telemetry, rAF observer and audio in both conditions.
                    page.locator("#visual-enable").uncheck()
                    page.locator("#grid").focus()
                    page.keyboard.down("z")
                    page.wait_for_function("document.querySelector('#quantum-clock').dataset.mode==='audio' && qtQuantumPerformance.last?.voices===1")
                    trials = receipt["geometryTrials"] = []
                    for pair in range(pairs):
                        for enabled in ([False, True] if pair % 2 == 0 else [True, False]):
                            trial = page.evaluate(FRAME_TRIAL, {"enabled": enabled, "count": frames})
                            trial["pair"] = pair
                            trial["summary"] = summary(trial["intervalsMs"])
                            trials.append(trial)
                            assert trial["visualClockMode"] == "audio"
                            assert trial["lastStatus"]["frames"] > trial["firstStatus"]["frames"]
                            assert trial["lastStatus"]["voices"] == 1
                    page.keyboard.up("z")
                    page.wait_for_function("qtQuantumPerformance.last?.voices===0")
                    receipt["geometrySummary"] = {
                        "enabled" if enabled else "disabled": summary([
                            value for trial in trials if trial["geometry"] == enabled
                            for value in trial["intervalsMs"]]) for enabled in (False, True)}
                    receipt["pairedMedianDifferenceMs"] = [
                        next(t["summary"]["medianMs"] for t in trials if t["pair"] == pair and t["geometry"])
                        - next(t["summary"]["medianMs"] for t in trials if t["pair"] == pair and not t["geometry"])
                        for pair in range(pairs)]
                    receipt["droppedStatusRecords"] = page.evaluate("qtQuantumPerformance.dropped")
                    assert receipt["droppedStatusRecords"] == 0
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
    parser.add_argument("--output", type=Path, default=Path("/tmp/qt-quantum-browser-performance.json"))
    parser.add_argument("--pairs", type=int, choices=range(2, 5), default=2)
    parser.add_argument("--frames", type=int, choices=range(30, 121), default=60)
    args = parser.parse_args()
    receipt = {"schema": "qt.quantum.browser-performance.v1", "status": "FAIL",
        "resultClass": "SOFTWARE PROPERTY", "createdUTC": datetime.now(timezone.utc).isoformat(),
        "baselineCommit": command("git", "rev-parse", "HEAD"),
        "baselineTree": command("git", "rev-parse", "HEAD^{tree}"),
        "workingTreeStatus": command("git", "status", "--short").splitlines(),
        "scriptSHA256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
        "environment": {"platform": platform.platform(), "machine": platform.machine(),
            "python": platform.python_version(), "playwright": importlib.metadata.version("playwright")},
        "design": {"pairs": args.pairs, "framesPerTrial": args.frames,
            "warmupFramesPerTrial": 8, "order": "AB, BA, ...; A=disabled, B=enabled",
            "effects": "project defaults (bypass)", "voiceCount": 1,
            "limitations": [
                "Worker post-to-result includes startup, module loading, model computation, hashing and transfer; no internal CPU profiler.",
                "Worker observation ends before result adoption, which intentionally resets the worklet bank and voice.",
                "Audio frame and audible counters prove observed software progress, not uninterrupted hardware output or absence of underruns.",
                "Status dispatch and main-thread observers add overhead. No worklet callback instrumentation is inserted.",
                "Headless rAF distributions describe main-thread pacing, not audio deadlines or physical key latency.",
                "Both visual conditions retain waveform cursor and scheduling; disabled skips the mathematical geometry drawing.",
                "performance.memory is a UI heap snapshot, not peak process or worker memory.",
                "No performance pass threshold or optimization claim is made."]}}
    try:
        observe(receipt, args.pairs, args.frames)
    except Exception as error:
        receipt["error"] = f"{type(error).__name__}: {error}"[:4000]
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(receipt, indent=2) + "\n")
    worker = receipt.get("maximumWalkWhileKeyjazz", {})
    print(json.dumps({"status": receipt["status"], "output": str(args.output),
        "workerElapsedMs": worker.get("elapsedMs"), "audioFrameAdvance": worker.get("frameAdvance"),
        "geometrySummary": receipt.get("geometrySummary"), "error": receipt.get("error")}))
    return 0 if receipt["status"] == "PASS" else 1


if __name__ == "__main__":
    raise SystemExit(main())
