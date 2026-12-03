import {test, expect} from "bun:test";
import reference from "./fixtures/raw-reference.json";
import {MAX_PCM, MAX_SOURCE as MAX_ASSET_SOURCE} from "../src/model.js";
import {rawPCM, transformBytes, editSample, analyzeSample, spectrum, pcmBytes, sha256, SampleHistory, rawDemos, MAX_SOURCE, MAX_EDITS} from "../src/raw-forge.js";

const sample = (values, channels = 1) => ({name: "original fixture", rate: 8000, channels, pcm: Int16Array.from(values)});
const bytes = encoded => Uint8Array.from(atob(encoded), x => x.charCodeAt(0));

for (const vector of reference.vectors) {
  test(`independent Python PCM/analysis/hash oracle: ${vector.name}`, async () => {
    const source = bytes(vector.bytes), result = rawPCM(source, vector.name, vector.options);
    expect([...result.pcm]).toEqual(vector.pcm);
    const analysis = analyzeSample(result);
    for (const key of ["frames", "channels", "rate", "clippedFrames"]) expect(analysis[key]).toBe(vector.analysis[key]);
    for (const key of ["duration", "peak", "rms", "dc"]) expect(Math.abs(analysis[key] - vector.analysis[key])).toBeLessThan(1e-14);
    expect(analysis.channelDC).toEqual(vector.analysis.channelDC);
    expect(await sha256(source)).toBe(vector.sourceSHA256);
    expect(await sha256(pcmBytes(result))).toBe(vector.pcmSHA256);
    if (vector.options.format === "f32") expect(result.interpretation.nonfinite).toBe(3);
  });
}

test("unaligned offset, interleaved stereo, padding stride and incomplete tail have explicit semantics", () => {
  const input = Uint8Array.of(77, 0, 128, 255, 127, 9, 8, 0, 64, 0, 192, 4, 3, 255);
  const s = rawPCM(input, "stereo", {format: "s16", channels: 2, offset: 1, stride: 6});
  expect([...s.pcm]).toEqual([-32768, 32767, 16384, -16384]);
  expect(s.interpretation.trailingBytes).toBe(3);
  expect(rawPCM(Uint8Array.of(0, 0, 42), "tail", {format: "s16"}).interpretation.trailingBytes).toBe(1);
  expect([...rawPCM(input.subarray(1, 5), "view", {format: "s16"}).pcm]).toEqual([-32768, 32767]);
});

test("RAW rejects invalid formats, empty and oversized inputs, offsets, strides and lengths before output", () => {
  for (const input of [new ArrayBuffer(0), new ArrayBuffer(MAX_SOURCE + 1), "data", null]) expect(() => rawPCM(input, "bad")).toThrow();
  const source = new Uint8Array(16);
  for (const options of [{format: "s12"}, {endian: "middle"}, {channels: 3}, {channels: 0}, {rate: NaN}, {rate: 7999}, {rate: 96001},
    {offset: -1}, {offset: 16}, {offset: .5}, {offset: NaN}, {format: "s32", offset: 13}, {format: "s32", stride: 3}, {stride: -1}, {stride: Infinity}, {stride: MAX_SOURCE + 1}])
    expect(() => rawPCM(source, "bad", options)).toThrow();
  expect(rawPCM(new Uint8Array(MAX_SOURCE), "maximum").pcm.byteLength).toBe(MAX_PCM);
});

test("24-bit sign extension is correct for every high byte and low boundary", () => {
  for (let high = 0; high < 256; high++) {
    for (const low of [0, 1, 255]) {
      const unsigned = high * 65536 + low, signed = unsigned >= 2**23 ? unsigned - 2**24 : unsigned;
      expect(rawPCM(Uint8Array.of(low, 0, high), "24", {format: "s24"}).pcm[0]).toBe(Math.floor(signed / 256));
      expect(rawPCM(Uint8Array.of(high, 0, low), "24", {format: "s24", endian: "be"}).pcm[0]).toBe(Math.floor(signed / 256));
    }
  }
});

test("byte transforms are immutable, invertible where specified and seeded", () => {
  const source = Uint8Array.of(1, 2, 128, 255, 7), before = source.slice();
  expect([...transformBytes(source, "invert")]).toEqual([254, 253, 127, 0, 248]);
  expect(transformBytes(transformBytes(source, "invert"), "invert")).toEqual(source);
  expect(transformBytes(transformBytes(source, "xor", {value: 123}), "xor", {value: 123})).toEqual(source);
  expect([...transformBytes(source, "mask", {value: 15})]).toEqual([1, 2, 0, 15, 7]);
  expect([...transformBytes(source, "rotate", {value: 1})]).toEqual([2, 4, 1, 255, 14]);
  expect(transformBytes(transformBytes(source, "rotate", {value: 3}), "rotate", {value: 5})).toEqual(source);
  expect([...transformBytes(source, "swap", {value: 2})]).toEqual([2, 1, 255, 128, 7]);
  expect(transformBytes(transformBytes(source, "swap", {value: 3}), "swap", {value: 3})).toEqual(source);
  expect(transformBytes(source, "corrupt", {seed: 0, probability: 0})).toEqual(source);
  // Independent LCG constants evaluated using Python integer arithmetic.
  expect([...transformBytes(new Uint8Array(5), "corrupt", {seed: 42, probability: 1})]).toEqual([22, 56, 6, 30, 254]);
  expect(source).toEqual(before);
  for (const [op, options] of [["unknown", {}], ["mask", {value: 256}], ["xor", {value: -1}], ["rotate", {value: 8}], ["swap", {value: 1}], ["corrupt", {seed: -1}], ["corrupt", {probability: NaN}]])
    expect(() => transformBytes(source, op, options)).toThrow();
});

test("frame edits preserve interleaved channels and satisfy reverse/crop identities", () => {
  const s = sample([1, 11, 2, 22, 3, 33, 4, 44], 2);
  expect([...editSample(s, "reverse", {start: 1, end: 3}).pcm]).toEqual([1, 11, 3, 33, 2, 22, 4, 44]);
  expect(editSample(editSample(s, "reverse"), "reverse").pcm).toEqual(s.pcm);
  expect(editSample(s, "crop").pcm).toEqual(s.pcm);
  const cropped = editSample(s, "crop", {start: 1, end: 3});
  expect([...cropped.pcm]).toEqual([2, 22, 3, 33]);
  expect(editSample(s, "trim", {start: 1, end: 3}).pcm).toEqual(cropped.pcm);
  expect(editSample(s, "slice", {start: 1, end: 3}).pcm).toEqual(cropped.pcm);
  expect(cropped.loop).toEqual({mode: "off", start: 0, end: 2});
  expect([...editSample(s, "decimate", {value: 3}).pcm]).toEqual([1, 11, 4, 44]);
  expect([...editSample(s, "repeat", {start: 1, end: 3, value: 2}).pcm]).toEqual([2, 22, 3, 33, 2, 22, 3, 33]);
  expect([...s.pcm]).toEqual([1, 11, 2, 22, 3, 33, 4, 44]);
});

test("gain, fades, normalization and DC removal have independently specified results", () => {
  const s = sample([10000, 10000, 10000]);
  expect([...editSample(s, "fade-in").pcm]).toEqual([0, 5000, 10000]);
  expect([...editSample(s, "fade-out").pcm]).toEqual([10000, 5000, 0]);
  expect([...editSample(sample([10000]), "fade-in").pcm]).toEqual([0]);
  expect([...editSample(sample([10000]), "fade-out").pcm]).toEqual([0]);
  expect([...editSample(sample([-30000, 0, 30000]), "gain", {value: 2}).pcm]).toEqual([-32768, 0, 32767]);
  expect([...editSample(sample([-10, 0, 10]), "normalize").pcm]).toEqual([-32767, 0, 32767]);
  expect([...editSample(sample([0, 0]), "normalize").pcm]).toEqual([0, 0]);
  expect([...editSample(sample([1, 10, 3, 20], 2), "dc").pcm]).toEqual([-1, -5, 1, 5]);
  expect(editSample(s, "gain", {value: 1}).pcm).toEqual(s.pcm);
});

test("edit validation preserves input/history on every rejected proposal", () => {
  const s = sample([1, 2, 3, 4]), before = s.pcm.slice();
  const history = new SampleHistory(s);
  for (const [op, options] of [["reverse", {start: -1}], ["crop", {start: 2, end: 2}], ["slice", {end: 5}], ["gain", {value: NaN}],
    ["gain", {value: Infinity}], ["normalize", {value: 2}], ["repeat", {value: 65}], ["decimate", {value: 0}], ["invalid", {}]])
    expect(() => history.commit(editSample(s, op, options))).toThrow();
  expect(s.pcm).toEqual(before); expect(history.current()).toBe(s); expect(history.canUndo).toBe(false);
  expect(() => editSample(sample(new Int16Array(MAX_PCM / 2)), "repeat", {value: 2})).toThrow();
  expect(() => editSample({...s, edits: Array(MAX_EDITS).fill({op: "reverse"})}, "reverse")).toThrow();
});

test("undo/redo restores PCM and metadata, invalidates redo and obeys aggregate history capacity", () => {
  const original = {...sample([1, 2, 3, 4]), root: 64, fine: -12, source: Uint8Array.of(0, 1), original: Int16Array.of(1, 2, 3, 4)};
  const history = new SampleHistory(original);
  const edited = editSample(original, "reverse"); history.commit(edited);
  expect(history.canUndo).toBe(true); expect(history.undo()).toBe(original); expect(history.canRedo).toBe(true);
  expect(history.redo()).toBe(edited); expect(history.current().root).toBe(64);
  history.undo(); history.commit(editSample(original, "gain", {value: 2})); expect(history.canRedo).toBe(false);
  const bounded = new SampleHistory(sample([1]), {maxBytes: 20, maxStates: 2});
  bounded.commit(sample([2])); bounded.commit(sample([3]));
  expect(bounded.states.length).toBe(2); expect(bounded.undo().pcm[0]).toBe(2); expect(bounded.canUndo).toBe(false);
  const previous = bounded.current(); expect(() => bounded.commit(sample(new Int16Array(11)))).toThrow(); expect(bounded.current()).toBe(previous);
});

test("spectrum matches an independent complex DFT and finite bounds", () => {
  const expected = reference.spectrum, result = spectrum(sample(expected.pcm), expected.size);
  expect(result.binHz).toBe(250);
  for (let i = 0; i < result.magnitudes.length; i++) expect(Math.abs(result.magnitudes[i] - expected.magnitudes[i])).toBeLessThan(1e-14);
  expect([...spectrum(sample([0]), 16).magnitudes].every(x => x === 0)).toBe(true);
  for (const size of [0, 15, 17, 2048, Infinity, NaN]) expect(() => spectrum(sample([0]), size)).toThrow();
});

test("original RAW demonstrations are bounded, deterministic and portable source instruments", () => {
  const demos = rawDemos();
  expect(demos).toHaveLength(3);
  expect(demos.map(s => s.source)).toEqual(rawDemos().map(s => s.source));
  expect(demos.reduce((sum, s) => sum + s.pcm.byteLength, 0)).toBeLessThan(2048);
  for (const demo of demos) {
    expect(demo.original).toEqual(demo.pcm);
    expect(demo.original).not.toBe(demo.pcm);
    expect(rawPCM(demo.source, demo.name, demo.interpretation).pcm).toEqual(demo.pcm);
    expect(demo.loop.end).toBe(demo.pcm.length);
  }
});

test("SHA-256 accepts maximum retained WAV source and rejects oversized inputs", async () => {
  const maximum = new Uint8Array(MAX_ASSET_SOURCE);
  expect((await sha256(maximum)).length).toBe(64);
  await expect(sha256(new Uint8Array(MAX_ASSET_SOURCE + 1))).rejects.toThrow();
});
