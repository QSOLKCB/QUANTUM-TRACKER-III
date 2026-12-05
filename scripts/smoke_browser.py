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
                page.locator("#raw-rate").fill("8000")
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
                assert model["samples"][0]["originalInterpretation"]["kind"] == "wav"
                assert model["samples"][0]["originalInterpretation"]["rate"] == 48000
                assert model["samples"][1]["originalInterpretation"]["rate"] == 8000
                assert model["samples"][1]["originalInterpretation"]["channels"] == 1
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
                # RAW FORGE: the same selected source is reinterpreted without reopening.
                page.locator("#sample").select_option("1")
                page.locator("#raw-format").select_option("s16")
                page.locator("#raw-endian").select_option("be")
                page.locator("#raw-channels").select_option("2")
                page.locator("#raw-rate").fill("16000")
                page.locator("#raw-offset").fill("1")
                page.locator("#raw-stride").fill("6")
                page.locator("#reinterpret").click()
                page.wait_for_function("document.querySelector('#sample-info').textContent.includes('5461 frames')")
                page.locator("#selection-start").fill("10")
                page.locator("#selection-end").fill("110")
                page.locator("#root-note").fill("57")
                page.locator("#fine-tune").fill("25")
                page.locator("#loop-mode").select_option("pingpong")
                page.locator("#apply-loop").click()
                page.locator("#grid").focus()
                page.keyboard.down("z")
                page.wait_for_function("Number(document.querySelector('#audio-status').dataset.voices) === 1")
                page.wait_for_timeout(150)
                page.keyboard.up("z")
                page.wait_for_function("document.querySelector('#audio-status').dataset.voices === '0'")
                page.locator("#sample-operation").select_option("crop")
                page.locator("#apply-edit").click()
                assert "100 frames" in page.locator("#sample-info").inner_text()
                page.locator("#sample-undo").click()
                assert "5461 frames" in page.locator("#sample-info").inner_text()
                page.locator("#sample-redo").click()
                assert "100 frames" in page.locator("#sample-info").inner_text()
                page.locator("#selection-start").fill("101")
                page.locator("#apply-edit").click()
                assert page.locator("#status").inner_text().startswith("Error:")
                assert "100 frames" in page.locator("#sample-info").inner_text()
                with page.expect_download() as d:
                    page.locator("#save").click()
                edited = root / "edited.qt.json"
                d.value.save_as(edited)
                edited_model = json.loads(edited.read_text())
                assert edited_model["schema"] == "qt.project.v2"
                assert edited_model["samples"][1]["source"] == model["samples"][1]["source"]
                assert edited_model["samples"][1]["root"] == 57
                assert edited_model["samples"][1]["fine"] == 25
                assert edited_model["samples"][1]["rate"] == 16000
                assert edited_model["samples"][1]["channels"] == 2
                assert edited_model["samples"][1]["originalInterpretation"] == model["samples"][1]["originalInterpretation"]
                assert len(edited_model["samples"][1]["edits"]) == 3
                page.locator("#new").click()
                page.locator("#project-file").set_input_files(str(edited))
                page.wait_for_function("document.querySelector('#sample').options.length === 2")
                page.locator("#sample").select_option("1")
                assert "100 frames" in page.locator("#sample-info").inner_text()
                page.locator("#selection-start").fill("0")
                page.locator("#selection-end").fill("100")
                # MODULE HERITAGE: original strict-subset fixture, actual UI import and export.
                encoded_it = page.evaluate("""async () => {
                    const {blank} = await import('./src/model.js');
                    const {exportIT} = await import('./src/it.js');
                    const p=blank();p.title='Browser IT';p.playback='it-sample-v1';
                    p.samples=[{name:'IT sine',rate:22050,channels:1,pcm:Int16Array.from({length:22050},(_,i)=>Math.round(12000*Math.sin(2*Math.PI*220*i/22050)))}];
                    p.patterns[0][0][0]=[60,0];p.patterns[0][4][0]=[-1,0];
                    const bytes=new Uint8Array(exportIT(p).buffer);let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);
                }""")
                import base64
                module = root / "original.it"
                module.write_bytes(base64.b64decode(encoded_it))
                page.locator("#it-file").set_input_files(str(module))
                page.wait_for_function("document.querySelector('#title').value === 'Browser IT'")
                assert page.locator("td[data-row='4'][data-channel='0']").inner_text() == "OFF .."
                page.locator("#grid").focus()
                page.keyboard.down("z")
                page.wait_for_function("Number(document.querySelector('#audio-status').dataset.voices) === 1")
                page.keyboard.up("z")
                page.locator("#play").click()
                page.wait_for_function("document.querySelector('#audio-status').dataset.playing === 'true'")
                page.locator("#panic").click()
                with page.expect_download() as d:
                    page.locator("#it-export").click()
                exported_it = root / "roundtrip.it"
                d.value.save_as(exported_it)
                assert exported_it.read_bytes() == module.read_bytes()
                bad_it = root / "malformed.it"
                bad_it.write_bytes(module.read_bytes()[:-1])
                page.locator("#it-file").set_input_files(str(bad_it))
                page.wait_for_function("document.querySelector('#status').textContent.startsWith('Error:')")
                assert page.locator("#title").input_value() == "Browser IT"
                # SIGNAL FORGE: worker generation, voice ownership, mixer/effects and persistence.
                page.locator("#new").click()
                page.locator("#signal-engine").select_option("sine")
                page.locator("#signal-duration").fill("1")
                page.locator("#signal-render").click()
                page.wait_for_function("document.querySelector('#sample').options.length === 1 && document.querySelector('#sample-info').textContent.includes('22050 frames')")
                page.locator("#inst-polyphony").fill("1")
                page.locator("#inst-release").fill("0.05")
                page.locator("#instrument-apply").click()
                page.locator("#grid").focus()
                page.keyboard.down("z")
                page.wait_for_function("document.querySelector('#audio-status').dataset.voices === '1'")
                page.keyboard.down("x")
                page.wait_for_timeout(60)
                page.keyboard.up("z")
                page.wait_for_timeout(60)
                assert page.locator("#audio-status").get_attribute("data-voices") == "1"
                page.keyboard.up("x")
                page.wait_for_function("document.querySelector('#audio-status').dataset.voices === '0'")
                page.locator("#edit").click()
                page.keyboard.press("z")
                page.locator("#off").click()
                page.locator("#ch-volume-0").fill("0.75")
                page.locator("#ch-pan-0").fill("-0.5")
                page.locator("#mixer-apply").click()
                page.locator("#signal-workbench details").nth(1).locator("summary").click()
                page.locator("#effects-bypass").uncheck()
                page.locator("#fx-filter-type").select_option("lowpass")
                page.locator("#fx-delay-mix").fill("0.25")
                page.locator("#effects-apply").click()
                page.locator("#measure-response").click()
                assert "Measured 4096-frame" in page.locator("#status").inner_text()
                page.locator("#play").click()
                page.wait_for_function("document.querySelector('#audio-status').dataset.playing === 'true'")
                page.wait_for_timeout(100)
                page.locator("#panic").click()
                with page.expect_download() as d:
                    page.locator("#save").click()
                signal_project = root / "signal.qt.json"
                d.value.save_as(signal_project)
                signal_model = json.loads(signal_project.read_text())
                assert signal_model["samples"][0]["instrument"]["polyphony"] == 1
                assert signal_model["samples"][0]["generator"]["engine"] == "sine"
                assert signal_model["samples"][0]["original"] == signal_model["samples"][0]["pcm"]
                assert signal_model["mixer"]["channels"][0]["pan"] == -0.5
                assert signal_model["effects"]["delay"]["mix"] == 0.25
                page.locator("#new").click()
                page.locator("#project-file").set_input_files(str(signal_project))
                page.wait_for_function("document.querySelector('#sample').options.length === 1")
                assert page.locator("#inst-polyphony").input_value() == "1"
                assert page.locator("#fx-delay-mix").input_value() == "0.25"
                with page.expect_download(timeout=30000) as d:
                    page.locator("#export").click()
                signal_wav = root / "signal.wav"
                d.value.save_as(signal_wav)
                with wave.open(str(signal_wav), "rb") as f:
                    rendered = array("h", f.readframes(f.getnframes()))
                    assert max(rendered) > 0 and min(rendered) < 0
                    assert max(abs(x) for x in rendered) < 32767
                page.locator("#fx-filter-frequency").fill("99999")
                page.locator("#effects-apply").click()
                assert page.locator("#status").inner_text().startswith("Error:")
                page.locator("#fx-filter-frequency").fill("1200")
                # QUANTUM FORGE: four classical engines, state snapshots and standalone PCM portability.
                for preset, engine in [(0, "torus"), (3, "qutrit"), (5, "walk"), (6, "trajectory")]:
                    count = page.locator("#sample option").count()
                    page.locator("#quantum-preset").select_option(str(preset))
                    page.locator("#quantum-rate").fill("8000")
                    page.locator("#quantum-duration").fill("0.5")
                    page.locator("#quantum-render").click()
                    page.wait_for_function("count => document.querySelector('#sample').options.length === count + 1", arg=count)
                    page.wait_for_function("!document.querySelector('#quantum-render').disabled")
                    page.locator("#edit").evaluate("el => {if(el.getAttribute('aria-pressed') === 'true') el.click();}")
                    page.locator("#grid").focus()
                    page.keyboard.down("z")
                    page.wait_for_function("document.querySelector('#quantum-clock').dataset.mode === 'audio'")
                    assert int(page.locator("#quantum-clock").get_attribute("data-frame")) > 0
                    page.keyboard.up("z")
                    page.wait_for_function("document.querySelector('#audio-status').dataset.voices === '0'")
                    assert engine in page.locator("#quantum-receipt-preview").inner_text()
                count = page.locator("#sample option").count()
                page.locator("#quantum-param-series").fill("[0, 1e309]")
                page.locator("#quantum-render").click()
                assert page.locator("#status").inner_text().startswith("Error:")
                assert page.locator("#sample option").count() == count
                with page.expect_download() as d:
                    page.locator("#quantum-save").click()
                instrument_file = root / "instrument.qt.json"
                d.value.save_as(instrument_file)
                instrument_model = json.loads(instrument_file.read_text())
                assert len(instrument_model["samples"]) == 1
                instrument = instrument_model["samples"][0]
                assert instrument["generator"]["descriptor"]["engine"] == "trajectory"
                assert instrument["original"] == instrument["pcm"]
                assert hashlib.sha256(base64.b64decode(instrument["pcm"])).hexdigest() == instrument["generator"]["receipt"]["pcmSHA256"]
                with page.expect_download() as d:
                    page.locator("#quantum-receipt").click()
                receipt_file = root / "receipt.json"
                d.value.save_as(receipt_file)
                assert json.loads(receipt_file.read_text()) == instrument["generator"]
                page.once("dialog", lambda dialog: dialog.accept())
                page.locator("#new").click()
                page.locator("#project-file").set_input_files(str(instrument_file))
                page.wait_for_function("document.querySelector('#sample').options.length === 1")
                # Playback works from stored PCM before any model regeneration.
                page.locator("#grid").focus()
                page.keyboard.down("z")
                page.wait_for_function("document.querySelector('#audio-status').dataset.voices === '1'")
                page.keyboard.up("z")
                page.locator("#quantum-load-recipe").click()
                page.wait_for_function("document.querySelector('#status').textContent.startsWith('Loaded saved recipe')")
                assert page.locator("#sample option").count() == 1
                # Identical integer PCM with a different rate/channel layout must
                # not claim synchronization with the original model timeline.
                for field, value in [("rate", 16000), ("channels", 1)]:
                    changed = json.loads(instrument_file.read_text())
                    changed["samples"][0][field] = value
                    changed_file = root / ("changed-" + field + ".qt.json")
                    changed_file.write_text(json.dumps(changed))
                    page.locator("#project-file").set_input_files(str(changed_file))
                    page.wait_for_function("document.querySelector('#status').textContent === 'Project opened.'")
                    page.locator("#quantum-load-recipe").click()
                    page.wait_for_function("document.querySelector('#status').textContent.includes('rate/channel layout differs')")
                    page.locator("#grid").focus()
                    page.keyboard.down("z")
                    page.wait_for_function("document.querySelector('#audio-status').dataset.voices === '1'")
                    assert page.locator("#quantum-clock").get_attribute("data-mode") == "manual"
                    page.keyboard.up("z")
                    page.wait_for_function("document.querySelector('#audio-status').dataset.voices === '0'")
                    page.locator("#quantum-scrub").fill("1000")
                    assert page.locator("#quantum-clock").get_attribute("data-frame") == "3999"
                    assert "model frame 3999" in page.locator("#quantum-clock").inner_text()
                    assert "0.500 s" in page.locator("#quantum-clock").inner_text()
                page.locator("#quantum-preset").select_option("3")
                page.locator("#quantum-duration").fill("1")
                page.locator("#quantum-render").click()
                page.wait_for_function("document.querySelector('#sample').options.length === 2")
                page.wait_for_function("!document.querySelector('#quantum-render').disabled")
                page.locator("#quantum-workbench").scroll_into_view_if_needed()
                page.locator("#quantum-scrub").fill("500")
                if os.environ.get("QT_QUANTUM_SCREENSHOT"):
                    page.locator("#quantum-workbench").screenshot(path=os.environ["QT_QUANTUM_SCREENSHOT"])
                if os.environ.get("QT_SCREENSHOT"):
                    page.screenshot(path=os.environ["QT_SCREENSHOT"], full_page=True)
                assert not errors, errors
                print("Chromium", browser.version, "PCM SHA-256", hashlib.sha256(output.read_bytes()).hexdigest())
                print("PASS: subpath, actual worklet output, polyphonic audition/release, step edit, panic, raw/WAV import, failed import preservation, project roundtrip, WAV, raw reinterpret/loop/tune/crop/undo/redo/failed-edit/provenance, IT import/audition/play/export/rejection, SIGNAL generation/voices/mix/effects/roundtrip, QUANTUM engines/state/receipts/standalone PCM")
                browser.close()
        finally:
            server.shutdown()
            server.server_close()
            thread.join()


if __name__ == "__main__":
    main()
