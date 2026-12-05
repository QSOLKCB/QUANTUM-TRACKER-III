// Original Apache-2.0 bounded byte interpretation and sample editing.
// This module runs outside AudioWorklet.process(). Imported data is never executed.
import {MAX_PCM, MAX_SOURCE as MAX_ASSET_SOURCE, checkSample, integer} from "./model.js";

export const MAX_SOURCE = 1024 * 1024;
export const MAX_EDITS = 128;
export const RAW_FORMATS = Object.freeze(["u8", "s8", "u16", "s16", "u24", "s24", "u32", "s32", "f32"]);
const need = (condition, message) => { if (!condition) throw new Error(message); };
const finite = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const quantize = value => Math.max(-32768, Math.min(32767, Math.round(value)));

function bytesOf(input) {
  need(input instanceof ArrayBuffer || input instanceof Uint8Array, "Expected an ArrayBuffer or Uint8Array");
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  need(bytes.length > 0 && bytes.length <= MAX_SOURCE, "Source must contain 1 byte–1 MiB");
  return bytes;
}

export function rawPCM(buffer, name, options = {}) {
  const bytes = bytesOf(buffer);
  const {format = "u8", endian = "le", channels = 1, rate = 22050, offset = 0} = options;
  need(RAW_FORMATS.includes(format) && ["le", "be"].includes(endian), "Unsupported RAW format or byte order");
  need([1, 2].includes(channels) && integer(rate, 8000, 96000), "RAW requires mono/stereo and 8–96 kHz");
  const bits = Number(format.slice(1)), width = bits / 8, payload = width * channels;
  const stride = options.stride === undefined || options.stride === 0 ? payload : options.stride;
  need(integer(offset, 0, bytes.length - 1) && integer(stride, payload, MAX_SOURCE), "Invalid RAW offset or frame stride");
  const available = bytes.length - offset;
  need(available >= payload, "RAW input contains no complete frame");
  const frames = 1 + Math.floor((available - payload) / stride);
  need(frames * channels * 2 <= MAX_PCM, "Decoded RAW sample exceeds allocation limit");
  const trailingBytes = available - ((frames - 1) * stride + payload);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const pcm = new Int16Array(frames * channels), little = endian === "le";
  let nonfinite = 0;
  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < channels; channel++) {
      const at = offset + frame * stride + channel * width;
      let value;
      if (format === "f32") {
        value = view.getFloat32(at, little);
        if (!Number.isFinite(value)) { nonfinite++; value = 0; }
        value = quantize(value * 32768);
      } else {
        // Number arithmetic avoids signed bitwise overflow for 24/32-bit input.
        let unsigned = 0;
        for (let b = 0; b < width; b++) unsigned += view.getUint8(at + b) * 2 ** (8 * (little ? b : width - b - 1));
        const half = 2 ** (bits - 1);
        const centered = format[0] === "u" ? unsigned - half : unsigned >= half ? unsigned - 2 ** bits : unsigned;
        value = Math.floor(centered * 2 ** (16 - bits));
      }
      pcm[frame * channels + channel] = value;
    }
  }
  return checkSample({name: String(name).slice(0, 100), rate, channels, pcm,
    interpretation: {format, endian, channels, rate, offset, stride, frames, trailingBytes, nonfinite}});
}

export function transformBytes(input, operation, options = {}) {
  const inputBytes = bytesOf(input), value = options.value ?? 0;
  need(["invert", "mask", "xor", "rotate", "swap", "corrupt"].includes(operation), "Unknown byte operation");
  if (["mask", "xor"].includes(operation)) need(integer(value, 0, 255), "Byte mask must be 0–255");
  if (operation === "rotate") need(integer(value, 0, 7), "Bit rotation must be 0–7");
  if (operation === "swap") need(integer(value, 2, 4), "Byte swap group must contain 2–4 bytes");
  const probability = options.probability ?? 0.01;
  let seed = options.seed ?? 1;
  if (operation === "corrupt") need(integer(seed, 0, 0xffffffff) && finite(probability, 0, 1), "Invalid corruption seed or probability");
  const output = inputBytes.slice();
  if (operation === "swap") {
    for (let i = 0; i + value <= output.length; i += value)
      for (let j = 0; j < Math.floor(value / 2); j++) {
        const previous = output[i + j]; output[i + j] = output[i + value - j - 1]; output[i + value - j - 1] = previous;
      }
  } else {
    for (let i = 0; i < output.length; i++) {
      if (operation === "invert") output[i] ^= 255;
      if (operation === "mask") output[i] &= value;
      if (operation === "xor") output[i] ^= value;
      if (operation === "rotate") output[i] = ((output[i] << value) | (output[i] >>> (8 - value))) & 255;
      if (operation === "corrupt") {
        // Two fixed LCG draws per byte, including bytes that are not changed.
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const chosen = seed / 4294967296 < probability;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        if (chosen) output[i] ^= seed >>> 24;
      }
    }
  }
  return output;
}

export function editSample(sample, operation, options = {}) {
  checkSample(sample);
  const frames = sample.pcm.length / sample.channels, channels = sample.channels;
  const start = options.start ?? 0, end = options.end ?? frames, value = options.value ?? 1;
  need(integer(start, 0, frames - 1) && integer(end, start + 1, frames), "Selection must be a nonempty half-open frame interval");
  need(["crop", "trim", "slice", "reverse", "fade-in", "fade-out", "normalize", "dc", "gain", "decimate", "repeat"].includes(operation), "Unknown sample edit");
  need(Array.isArray(sample.edits ?? []) && (sample.edits ?? []).length < MAX_EDITS, "Sample edit history is full");
  const count = end - start;
  if (operation === "gain") need(finite(value, 0, 16), "Gain must be finite and within 0–16");
  if (operation === "normalize") need(finite(value, 0, 1), "Normalization target must be within 0–1");
  if (["decimate", "repeat"].includes(operation)) need(integer(value, 1, 64), "Decimation/repetition factor must be 1–64");
  const changesLength = ["crop", "trim", "slice", "decimate", "repeat"].includes(operation);
  let outputFrames = frames;
  if (["crop", "trim", "slice"].includes(operation)) outputFrames = count;
  if (operation === "decimate") outputFrames = Math.ceil(count / value);
  if (operation === "repeat") outputFrames = count * value;
  need(outputFrames * channels * 2 <= MAX_PCM, "Edited sample exceeds allocation limit");
  const pcm = changesLength ? new Int16Array(outputFrames * channels) : sample.pcm.slice();
  if (changesLength) {
    for (let f = 0; f < outputFrames; f++) {
      const sourceFrame = operation === "decimate" ? start + f * value : start + f % count;
      for (let c = 0; c < channels; c++) pcm[f * channels + c] = sample.pcm[sourceFrame * channels + c];
    }
  } else if (operation === "reverse") {
    for (let f = 0; f < count; f++)
      for (let c = 0; c < channels; c++) pcm[(start + f) * channels + c] = sample.pcm[(end - f - 1) * channels + c];
  } else {
    const means = new Float64Array(channels);
    let peak = 0;
    if (operation === "normalize" || operation === "dc") {
      for (let f = start; f < end; f++) for (let c = 0; c < channels; c++) {
        const x = sample.pcm[f * channels + c]; means[c] += x; peak = Math.max(peak, Math.abs(x));
      }
      for (let c = 0; c < channels; c++) means[c] /= count;
    }
    const normalizedGain = peak === 0 ? 1 : value * 32767 / peak;
    for (let f = start; f < end; f++) {
      const fraction = count === 1 ? 0 : (f - start) / (count - 1);
      for (let c = 0; c < channels; c++) {
        let x = sample.pcm[f * channels + c];
        if (operation === "gain") x *= value;
        if (operation === "normalize") x *= normalizedGain;
        if (operation === "dc") x -= means[c];
        if (operation === "fade-in") x *= fraction;
        if (operation === "fade-out") x *= count === 1 ? 0 : 1 - fraction;
        pcm[f * channels + c] = quantize(x);
      }
    }
  }
  const record = {op: operation, start, end};
  if (["gain", "normalize", "decimate", "repeat"].includes(operation)) record.value = value;
  const result = {...sample, pcm, edits: [...(sample.edits ?? []), record]};
  if (changesLength) {result.loop = {mode: "off", start: 0, end: outputFrames};if(result.instrument)result.instrument={...result.instrument,loop:result.loop};}
  return checkSample(result);
}

export function analyzeSample(sample) {
  checkSample(sample);
  const {pcm, channels, rate} = sample, frames = pcm.length / channels;
  let sum = 0, squares = 0, peak = 0, clippedFrames = 0;
  const channelDC = new Array(channels).fill(0);
  for (let f = 0; f < frames; f++) {
    let clipped = false;
    for (let c = 0; c < channels; c++) {
      const integerValue = pcm[f * channels + c], value = integerValue / 32768;
      sum += value; channelDC[c] += value; squares += value * value; peak = Math.max(peak, Math.abs(value));
      clipped ||= integerValue === -32768 || integerValue === 32767;
    }
    if (clipped) clippedFrames++;
  }
  return {frames, duration: frames / rate, rate, channels, peak, rms: Math.sqrt(squares / pcm.length), dc: sum / pcm.length,
    channelDC: channelDC.map(x => x / frames), clippedFrames};
}

export function spectrum(sample, size = 256) {
  checkSample(sample);
  need(integer(size, 16, 1024) && (size & (size - 1)) === 0, "Spectrum size must be a power of two from 16–1024");
  const frames = sample.pcm.length / sample.channels, count = Math.min(size, frames), bins = new Float64Array(size / 2 + 1);
  // A deliberately small direct DFT: the first size frames, mono average, zero pad.
  // Rectangular window and 1/N amplitude scale are explicit, including DC/Nyquist.
  for (let k = 0; k < bins.length; k++) {
    let real = 0, imaginary = 0;
    for (let n = 0; n < count; n++) {
      let value = 0;
      for (let c = 0; c < sample.channels; c++) value += sample.pcm[n * sample.channels + c] / (32768 * sample.channels);
      const phase = 2 * Math.PI * k * n / size;
      real += value * Math.cos(phase); imaginary -= value * Math.sin(phase);
    }
    bins[k] = Math.hypot(real, imaginary) / size;
  }
  return {size, binHz: sample.rate / size, magnitudes: bins};
}

export function pcmBytes(sample) {
  checkSample(sample);
  const output = new Uint8Array(sample.pcm.byteLength), view = new DataView(output.buffer);
  for (let i = 0; i < sample.pcm.length; i++) view.setInt16(i * 2, sample.pcm[i], true);
  return output;
}

export async function sha256(input) {
  need(input instanceof ArrayBuffer || ArrayBuffer.isView(input), "Expected bytes for SHA-256");
  const bytes = input instanceof ArrayBuffer ? new Uint8Array(input) : new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  need(bytes.byteLength <= Math.max(MAX_PCM, MAX_ASSET_SOURCE), "SHA-256 input exceeds source/sample limit");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, x => x.toString(16).padStart(2, "0")).join("");
}

function storedBytes(sample) {
  let total = sample.pcm.byteLength;
  if (sample.source instanceof Uint8Array) total += sample.source.byteLength;
  if (sample.original instanceof Int16Array) total += sample.original.byteLength;
  total += JSON.stringify(sample.edits ?? []).length * 2;
  return total;
}

export class SampleHistory {
  constructor(initial, {maxBytes = 8 * 1024 * 1024, maxStates = 32} = {}) {
    need(integer(maxBytes, 1, 64 * 1024 * 1024) && integer(maxStates, 1, 128), "Invalid history limits");
    checkSample(initial);
    need(storedBytes(initial) <= maxBytes, "Sample exceeds history capacity");
    this.maxBytes = maxBytes; this.maxStates = maxStates; this.states = [initial]; this.index = 0;
  }
  current() { return this.states[this.index]; }
  get canUndo() { return this.index > 0; }
  get canRedo() { return this.index + 1 < this.states.length; }
  commit(candidate) {
    checkSample(candidate);
    need(storedBytes(candidate) <= this.maxBytes, "Sample exceeds history capacity");
    const states = [...this.states.slice(0, this.index + 1), candidate];
    let total = states.reduce((sum, sample) => sum + storedBytes(sample), 0);
    while (states.length > this.maxStates || total > this.maxBytes) total -= storedBytes(states.shift());
    this.states = states; this.index = states.length - 1;
    return candidate;
  }
  undo() { if (this.canUndo) this.index--; return this.current(); }
  redo() { if (this.canRedo) this.index++; return this.current(); }
}

export function rawDemos() {
  const phrase = new TextEncoder().encode("THE ART OF COMPUTATION. EVERY FILE IS A POTENTIAL INSTRUMENT. ");
  const ramp = Uint8Array.from({length: 256}, (_, i) => i);
  const texture = transformBytes(ramp, "corrupt", {seed: 42, probability: 0.125});
  return [["RAW / Computational alphabet", phrase], ["RAW / Counter ramp", ramp], ["RAW / Seeded counter fracture", texture]].map(([name, source]) => {
    const decoded = rawPCM(source, name, {format: "u8", rate: 8000});
    return checkSample({...decoded, source, original: decoded.pcm.slice(), originalInterpretation: {schema: "qt.source-decoding.v1", kind: "raw", ...decoded.interpretation}, edits: [], root: 60, fine: 0,
      loop: {mode: "forward", start: 0, end: decoded.pcm.length}});
  });
}
