#!/usr/bin/env python3
"""Original IT fixture/reference generator and optional native Schism observatory.

Only original tiny fixtures are rendered. No imported module is executed. The
verified executable is copied to a temporary portable configuration directory;
the reference checkout and the user's Schism preferences are never written.
Python stdlib only. This command is optional and is never launched by the app.
"""
from __future__ import annotations
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import shutil
import struct
import subprocess
import tempfile
import wave

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "tests/fixtures/it"
EXPECTED_BINARY = "658f33e7b0376bd8ef51c854f23e67d9a73a56f263165690cf8c219349dcf499"
EXPECTED_COMMIT = "5c96862b2796f7ec950404412fa384a19f27859b"
EXPECTED_TREE = "80b579fb9d70f1f5541284af6a8978dd6355a5b9"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def create_fixture(channels=1, bits=16, signed=True, empty=False, pingpong=False, multiple=False):
    """Literal ITTECH offsets, independent of the JS writer; 441/882 Hz sine PCM."""
    samples = 0 if empty else 1
    rows = bytearray()
    for row in range(32):
        if not empty:
            if row == 0:
                rows += bytes((129, 3, 60, 1))
            elif row == 4:
                rows += bytes((129, 48))  # Both previous fields reused.
            elif row == 8:
                rows += bytes((129, 33, 72))  # New note, previous sample.
            elif row == 16:
                rows += bytes((129, 1, 255))  # Note-off: no-op in plain sample mode.
        rows.append(0)
    patterns = [rows] + ([bytearray(32)] if multiple else [])
    order = bytes((0, 1, 255)) if multiple else bytes((0, 255))
    top = 192 + len(order) + 4 * (samples + len(patterns))
    sample_at = top if samples else 0
    cursor = top + 80 * samples
    pattern_offsets = []
    for packed in patterns:
        pattern_offsets.append(cursor)
        cursor += 8 + len(packed)
    pcm_at = cursor
    frames, rate = 1000, 22050
    output = bytearray(pcm_at + (frames * channels * (bits // 8) if samples else 0))
    def u16(at, value): struct.pack_into("<H", output, at, value)
    def u32(at, value): struct.pack_into("<I", output, at, value)
    output[:4] = b"IMPM"
    title = "Original QT empty" if empty else f"QT {channels}ch {bits}bit {'signed' if signed else 'unsigned'}"
    output[4:4+len(title)] = title.encode("ascii")
    u16(32, len(order)); u16(36, samples); u16(38, len(patterns))
    u16(40, 0x0214); u16(42, 0x0214); u16(44, 9)
    output[48:53] = bytes((128, 48, 6, 125, 128))
    output[64:128] = bytes([32] * 4 + [160] * 60)
    output[128:192] = bytes([64] * 64)
    output[192:192+len(order)] = order
    pointer_at = 192 + len(order)
    if samples:
        u32(pointer_at, sample_at); pointer_at += 4
    for at, packed in zip(pattern_offsets, patterns):
        u32(pointer_at, at); pointer_at += 4
        u16(at, len(packed)); u16(at+2, 32)
        output[at+8:at+8+len(packed)] = packed
    if samples:
        at = sample_at
        output[at:at+4] = b"IMPS"
        output[at+17:at+20] = bytes((64, 1 | (2 if bits == 16 else 0) | (4 if channels == 2 else 0) | 16 | (64 if pingpong else 0), 64))
        output[at+20:at+28] = b"QT sine "
        output[at+46:at+48] = bytes((int(signed), 32))
        u32(at+48, frames); u32(at+56, frames); u32(at+60, rate); u32(at+72, pcm_at)
        for c in range(channels):
            for i in range(frames):
                value = round(math.sin(2*math.pi*(441*(c+1))*i/rate) * (12000 if bits == 16 else 46))
                pos = pcm_at + (c*frames+i)*(bits//8)
                if bits == 16: struct.pack_into("<h" if signed else "<H", output, pos, value if signed else value+32768)
                else: output[pos] = (value & 255) if signed else value+128
    return bytes(output)


def inspect_it(data):
    """Independent structural and canonical event/PCM view of this declared subset."""
    require(data[:4] == b"IMPM", "IMPM missing")
    u16 = lambda at: struct.unpack_from("<H", data, at)[0]
    u32 = lambda at: struct.unpack_from("<I", data, at)[0]
    orders, instruments, sample_count, pattern_count = struct.unpack_from("<4H", data, 32)
    require(instruments == 0 and 1 <= pattern_count <= 16 and 2 <= orders <= 17, "counts")
    table = 192+orders
    result = {"title": data[4:30].split(b"\0",1)[0].decode("ascii"), "speed":data[50], "tempo":data[51],
              "orders":list(data[192:192+orders-1]), "patterns":[], "samples":[]}
    for index in range(sample_count):
        at = u32(table+4*index)
        require(data[at:at+4] == b"IMPS", "IMPS missing")
        flags, cvt = data[at+18], data[at+46]
        channels, width = (2 if flags&4 else 1), (2 if flags&2 else 1)
        frames, loop_start, loop_end, rate = struct.unpack_from("<4I",data,at+48)
        start = u32(at+72)
        require(start+frames*channels*width<=len(data), "truncated PCM")
        pcm = []
        for frame in range(frames):
            for c in range(channels):
                p = start+(c*frames+frame)*width
                if width==1:
                    value=data[p]-(256 if cvt&1 and data[p]>=128 else 0) if cvt&1 else data[p]-128
                    value*=256
                else: value=struct.unpack_from("<h" if cvt&1 else "<H",data,p)[0]-(0 if cvt&1 else 32768)
                pcm.append(value)
        raw=struct.pack(f"<{len(pcm)}h",*pcm)
        result["samples"].append({"frames":frames,"channels":channels,"c5Speed":rate,"loop":
          {"mode":"pingpong" if flags&64 else "forward","start":loop_start,"end":loop_end} if flags&16 else {"mode":"off","start":0,"end":frames},
          "pcm16leSha256":digest(raw)})
    for index in range(pattern_count):
        at=u32(table+4*sample_count+4*index)
        length,rows=struct.unpack_from("<HH",data,at)
        require(rows==32,"rows")
        cursor,row=at+8,0
        masks=[0]*64; previous=[[None]*4 for _ in range(64)]; events=[]
        while row<rows:
            marker=data[cursor];cursor+=1
            if not marker: row+=1;continue
            c=(marker-1)&63
            if marker&128:masks[c]=data[cursor];cursor+=1
            mask=masks[c];fields=[None]*4
            for k in range(4):
                if mask&(1<<k):
                    fields[k]=list(data[cursor:cursor+2]) if k==3 else data[cursor]
                    cursor+=2 if k==3 else 1;previous[c][k]=fields[k]
                if mask&(16<<k):fields[k]=previous[c][k]
            note,sample,volume,effect=fields
            require(volume in (None,64) and effect in (None,[0,0]),"unadmitted event")
            if note is not None:events.append([row,c,note,sample if note!=255 else None])
        require(cursor==at+8+length,"packed length")
        result["patterns"].append(events)
    return result


def generate():
    FIXTURES.mkdir(parents=True,exist_ok=True)
    cases={"empty32.it":{"empty":True}, "mono-mask-reuse.it":{}, "mono-signed8.it":{"bits":8},
           "stereo-signed16.it":{"channels":2}, "stereo-unsigned8.it":{"channels":2,"bits":8,"signed":False},
           "multiple-orders.it":{"multiple":True}, "pingpong.it":{"pingpong":True}}
    manifest={"schema":"qt.it.fixture-reference.v1","generator":"scripts/verify_it_native.py", "licence":"Apache-2.0; original synthetic samples and patterns", "cases":{}}
    for name,params in cases.items():
        data=create_fixture(**params)
        (FIXTURES/name).write_bytes(data)
        manifest["cases"][name]={"sha256":digest(data),"parameters":params,"expected":inspect_it(data)}
    baseline=create_fixture()
    mutations={"truncated.it":baseline[:-1],"unsupported-instrument-mode.it":baseline[:44]+bytes((13,))+baseline[45:]}
    bad=bytearray(baseline);struct.pack_into("<I",bad,194,0xfffffff0);mutations["malformed-offset.it"]=bytes(bad)
    bad=bytearray(baseline);packed=struct.unpack_from("<I",bad,198)[0];bad[packed+8:packed+12]=bytes((129,8,20,150));mutations["unsupported-tempo-effect.it"]=bytes(bad)
    for name,data in mutations.items():
        (FIXTURES/name).write_bytes(data);manifest["cases"][name]={"sha256":digest(data),"reject":True}
    (FIXTURES/"reference.json").write_text(json.dumps(manifest,indent=2,sort_keys=True)+"\n")
    return manifest


def wav_metrics(path):
    with wave.open(str(path),"rb") as w:
        rate,channels,width,frames=w.getframerate(),w.getnchannels(),w.getsampwidth(),w.getnframes()
        require(width in (1,2,4) and frames<=rate*30,"unexpected native WAV bounds")
        raw=w.readframes(frames)
    if width==1: pcm=[x-128 for x in raw]
    else: pcm=[v[0] for v in struct.iter_unpack("<h" if width==2 else "<i",raw)]
    scale=float(2**(width*8-1));peak=max((abs(x)/scale for x in pcm),default=0)
    def frequency(start,end,channel):
        left=int(start*rate);right=min(frames,int(end*rate))
        crossings=[]
        for i in range(left+1,right):
            a,b=pcm[(i-1)*channels+channel],pcm[i*channels+channel]
            if a<=0<b:crossings.append(i-1-a/(b-a))
        return (len(crossings)-1)*rate/(crossings[-1]-crossings[0]) if len(crossings)>=3 else None
    return {"rate":rate,"channels":channels,"sampleWidth":width,"frames":frames,"seconds":frames/rate,
            "peak":peak,"nonzero":sum(x!=0 for x in pcm),"wavSha256":digest(path.read_bytes()),
            "frequencyHz":[[frequency(a,b,c) for c in range(channels)] for a,b in [(0.10,0.30),(1.10,1.30),(2.10,2.30)]]}


def native(binary,manifest):
    binary=Path(binary).resolve();require(binary.is_file(),"native Schism executable unavailable")
    require(digest(binary.read_bytes())==EXPECTED_BINARY,"native executable hash differs from declared oracle")
    checkout=binary.parent.parent
    git=lambda *args:subprocess.run(["git","-C",str(checkout),*args],capture_output=True,text=True,check=True).stdout.strip()
    require(git("rev-parse","HEAD")==EXPECTED_COMMIT and git("rev-parse","HEAD^{tree}")==EXPECTED_TREE,"native source identity mismatch")
    before=git("status","--short")
    receipt={"schema":"qt.it.native-observatory.v1","source":{"commit":EXPECTED_COMMIT,"tree":EXPECTED_TREE,"binarySha256":EXPECTED_BINARY},
             "environment":{"python":platform.python_version(),"platform":platform.platform(),"bun":subprocess.run(["bun","--version"],capture_output=True,text=True,check=True).stdout.strip()},
             "classification":"SOFTWARE PROPERTY / NUMERICAL OBSERVATION", "nativePCMEquivalence":False,
             "command":"python3 scripts/verify_it_native.py --schism <reference>/build/schismtracker --evidence evidence/qt-module-001/native-observatory.json",
             "frequencyToleranceHz":2,"sourceFilesSha256":{name:digest((ROOT/name).read_bytes()) for name in ["src/it.js","scripts/verify_it_native.py"]},"cases":{}}
    with tempfile.TemporaryDirectory(prefix="qt-it-native-") as directory:
        stage=Path(directory);runner=stage/"schismtracker";shutil.copy2(binary,runner);(stage/"portable.txt").write_text("QT isolated oracle\n")
        script=stage/"roundtrip.mjs"
        script.write_text("import {importIT,exportIT} from "+json.dumps((ROOT/"src/it.js").as_uri())+";\nconst bytes=await Bun.file(process.argv[2]).arrayBuffer();\nawait Bun.write(process.argv[3],exportIT(importIT(bytes).project).buffer);\n")
        for name,case in manifest["cases"].items():
            source=FIXTURES/name;require(digest(source.read_bytes())==case["sha256"],"fixture digest mismatch")
            if case.get("reject"):continue
            target=stage/name
            subprocess.run(["bun",str(script),str(source),str(target)],check=True,capture_output=True,text=True,timeout=10)
            actual=inspect_it(target.read_bytes());require(actual==case["expected"],f"independent event/sample roundtrip failed: {name}")
            results={"fixtureSha256":case["sha256"],"exportSha256":digest(target.read_bytes()),"independentSemanticRoundTrip":True}
            for label,input_path in [("original",source),("qtExport",target)]:
                wav=stage/(label+"-"+name+".wav")
                command=[str(runner),"--headless","--diskwrite="+str(wav),str(input_path)]
                run=subprocess.run(command,cwd=stage,capture_output=True,text=True,errors="replace",timeout=30,env={**os.environ,"SDL_AUDIODRIVER":"dummy"})
                require(run.returncode==0,f"native render failed: {name}: {run.stderr}")
                metrics=wav_metrics(wav)
                require(metrics["peak"]<1,"native fixture clipped")
                require(metrics["nonzero"]==0 if name=="empty32.it" else metrics["nonzero"]>0,"unexpected native silence")
                if name not in ("empty32.it","pingpong.it"):
                    expected=[441,882] if case["parameters"].get("channels",1)==2 else [441,441]
                    for window,multiplier in enumerate([1,2,2]):
                        for c,observed in enumerate(metrics["frequencyHz"][window]):
                            require(observed is not None and abs(observed-expected[c]*multiplier)<2,f"pitch/stereo/note-off check failed: {name} window={window} channel={c} actual={observed}")
                results[label]={**metrics,"exit":run.returncode,"stdout":run.stdout.replace(str(stage),"<temporary-portable-directory>").replace(str(ROOT),"<checkout>"),"stderr":run.stderr.replace(str(stage),"<temporary-portable-directory>")}
            results["nativeOriginalVsExportExactPCM"]=results["original"]["wavSha256"]==results["qtExport"]["wavSha256"]
            receipt["cases"][name]=results
    require(git("status","--short")==before,"native reference working state changed")
    receipt["referenceWorkingStateUnchanged"]=True
    receipt["limitations"]=["Native agreement between original and QT-exported IT does not establish equivalence with QT's audio renderer.","No physical audio, listening or latency measurement.","WAVs are regenerated in a temporary directory; exact digests and numerical observations retained here."]
    return receipt


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--generate-fixtures",action="store_true")
    parser.add_argument("--schism",type=Path)
    parser.add_argument("--evidence",type=Path)
    args=parser.parse_args()
    manifest=generate() if args.generate_fixtures else json.loads((FIXTURES/"reference.json").read_text())
    if args.schism:
        receipt=native(args.schism,manifest)
        text=json.dumps(receipt,indent=2,sort_keys=True)+"\n"
        if args.evidence:args.evidence.parent.mkdir(parents=True,exist_ok=True);args.evidence.write_text(text)
        else:print(text,end="")
        print(f"PASS: {len(receipt['cases'])} fixtures; independent round trips and native renders; no QT/native audio equivalence claim")
    else:print(f"{len(manifest['cases'])} original fixtures available; native renderer NOT RUN")

if __name__=="__main__":main()
