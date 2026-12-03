"""Browser acceptance on a staged static subpath; no native audio hardware claim."""
import hashlib
import json
import os
import shutil
import tempfile
import threading
import wave
from array import array
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def main():
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        site = root / "tracker"
        site.mkdir()
        shutil.copy2(ROOT / "index.html", site)
        for part in ("css", "src"):
            shutil.copytree(ROOT / part, site / part)
        handler = partial(SimpleHTTPRequestHandler, directory=root)
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(headless=True)
                page = browser.new_page(accept_downloads=True)
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/tracker/")
                page.locator("#new").click()
                fixture = root / "tone.wav"
                with wave.open(str(fixture), "wb") as f:
                    f.setparams((1, 2, 48000, 0, "NONE", "not compressed"))
                    f.writeframes(array("h", [16384] * 48000).tobytes())
                page.locator("#wav-file").set_input_files(str(fixture))
                page.wait_for_function("document.querySelector('#sample-info').textContent.includes('48000 frames')")
                page.locator("#enable").click()
                page.wait_for_function("document.querySelector('#enable').textContent === 'Audio enabled'")
                page.locator("#grid").focus()
                page.keyboard.down("z")
                page.keyboard.down("x")
                page.wait_for_function("Number(document.querySelector('#audio-status').dataset.voices) === 2 && Number(document.querySelector('#audio-status').dataset.audible) > 0")
                page.keyboard.up("z")
                page.keyboard.up("x")
                page.wait_for_function("document.querySelector('#audio-status').dataset.voices === '0'")
                assert page.locator("td[data-row='0'][data-channel='0']").inner_text() == "... .."
                page.locator("#edit").click()
                page.keyboard.press("z")
                assert page.locator("td[data-row='0'][data-channel='0']").inner_text() == "C-4 01"
                page.locator("#off").click()
                assert page.locator("td[data-row='1'][data-channel='0']").inner_text() == "OFF .."
                page.locator("#play").click()
                page.wait_for_function("document.querySelector('#audio-status').dataset.playing === 'true'")
                page.locator("#panic").click()
                page.wait_for_function("document.querySelector('#audio-status').dataset.playing === 'false' && document.querySelector('#audio-status').dataset.voices === '0'")
                raw = root / "machine.txt"
                raw.write_bytes(bytes(range(256)) * 128)
                page.locator("#raw-file").set_input_files(str(raw))
                page.wait_for_function("document.querySelector('#sample-info').textContent.includes('32768 frames')")
                page.locator("#grid").focus()
                page.locator("#edit").click()  # return to audition
                page.keyboard.down("q")
                page.wait_for_function("Number(document.querySelector('#audio-status').dataset.voices) === 1")
                page.keyboard.up("q")
                page.wait_for_function("document.querySelector('#audio-status').dataset.voices === '0'")
                bad = root / "broken.wav"
                bad.write_bytes(b"not a wave")
                page.locator("#wav-file").set_input_files(str(bad))
                page.wait_for_function("document.querySelector('#status').textContent.startsWith('Error:')")
                assert page.locator("#sample option").count() == 2
                with page.expect_download() as d:
                    page.locator("#save").click()
                saved = root / "saved.qt.json"
                d.value.save_as(saved)
                model = json.loads(saved.read_text())
                assert model["patterns"][0][0][0] == [60, 0]
                assert len(model["samples"]) == 2
                page.locator("#new").click()
                page.locator("#project-file").set_input_files(str(saved))
                page.wait_for_function("document.querySelector('#sample').options.length === 2")
                assert page.locator("td[data-row='0'][data-channel='0']").inner_text() == "C-4 01"
                with page.expect_download(timeout=30000) as d:
                    page.locator("#export").click()
                output = root / "mix.wav"
                d.value.save_as(output)
                with wave.open(str(output), "rb") as f:
                    assert (f.getnchannels(), f.getsampwidth(), f.getframerate(), f.getnframes()) == (2, 2, 48000, 184320)
                    pcm = array("h", f.readframes(f.getnframes()))
                    assert pcm[200] == 1966 and pcm[200] == pcm[201]
                    assert pcm[(5760 + 100) * 2] == 0 and max(pcm) == 1966
                assert not errors, errors
                print("Chromium", browser.version, "PCM SHA-256", hashlib.sha256(output.read_bytes()).hexdigest())
                print("PASS: subpath, actual worklet output, polyphonic audition/release, step edit, panic, raw/WAV import, failed import preservation, project roundtrip, WAV")
                browser.close()
        finally:
            server.shutdown()
            server.server_close()
            thread.join()


if __name__ == "__main__":
    main()
