// SPDX-License-Identifier: Apache-2.0
// Original bounded SIGNAL FORGE implementation. Public DSP equations, no donor code.
const TAU = 2 * Math.PI;
export const SIGNAL_VERSION = 'qt.signal.v1';
export const SIGNAL_ENGINES = Object.freeze(['sine', 'triangle', 'saw', 'pulse', 'noise', 'subtractive', 'fm', 'additive', 'paula']);
export const SIGNAL_LIMITS = Object.freeze({frames:262144, harmonics:64, operations:8388608, voices:24});
const need = (ok, message) => { if (!ok) throw new RangeError(message); };
const finite = (x, lo, hi) => Number.isFinite(x) && x >= lo && x <= hi;
const integer = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

export function defaultInstrument(overrides = {}) {
  const d = {schema:'qt.instrument.v1',engine:'sample',root:60,fine:0,
    envelope:{attack:.005,decay:.08,sustain:.8,release:.12},polyphony:8,steal:'oldest',
    volume:.8,pan:0,loop:{mode:'off',start:0,end:0}};
  return validateInstrument({...d,...overrides,envelope:{...d.envelope,...overrides.envelope},loop:{...d.loop,...overrides.loop}});
}
export function validateInstrument(v, frames) {
  need(v && v.schema === 'qt.instrument.v1', 'Unsupported instrument schema');
  need(v.engine === 'sample' || SIGNAL_ENGINES.includes(v.engine), 'Unsupported instrument engine');
  need(integer(v.root,0,119) && finite(v.fine,-100,100), 'Invalid instrument tuning');
  const e = v.envelope;
  need(e && finite(e.attack,0,5) && finite(e.decay,0,5) && finite(e.sustain,0,1) && finite(e.release,0,5), 'Invalid ADSR envelope');
  need(integer(v.polyphony,1,SIGNAL_LIMITS.voices) && v.steal === 'oldest', 'Invalid voice policy');
  need(finite(v.volume,0,1) && finite(v.pan,-1,1), 'Invalid instrument gain or pan');
  const l = v.loop;
  need(l && ['off','forward','pingpong'].includes(l.mode) && integer(l.start,0,SIGNAL_LIMITS.frames * 4) && integer(l.end,l.start,SIGNAL_LIMITS.frames * 4), 'Invalid instrument loop');
  need(l.mode === 'off' || l.end - l.start >= 2, 'A loop needs at least two frames');
  if (frames !== undefined) need(integer(frames,1,SIGNAL_LIMITS.frames * 4) && l.end <= frames && (l.mode === 'off' || l.start < frames), 'Instrument loop exceeds PCM');
  return {schema:v.schema,engine:v.engine,root:v.root,fine:v.fine,
    envelope:{attack:e.attack,decay:e.decay,sustain:e.sustain,release:e.release},
    polyphony:v.polyphony,steal:v.steal,volume:v.volume,pan:v.pan,loop:{mode:l.mode,start:l.start,end:l.end}};
}
// age/releaseAge are output-frame counts. Caller validates descriptor before use.
export function envelopeAt(age, rate, e, releaseAge = -1, releaseLevel = 1) {
  if (releaseAge >= 0) {
    const release = Math.round(e.release * rate);
    return release === 0 || releaseAge >= release ? 0 : releaseLevel * (1 - releaseAge / release);
  }
  const attack = Math.round(e.attack * rate), decay = Math.round(e.decay * rate);
  if (age < attack) return age / attack;
  if (age < attack + decay) return 1 - (1 - e.sustain) * (age - attack) / decay;
  return e.sustain;
}
export class Envelope {
  constructor(rate, config = defaultInstrument().envelope) {
    need(integer(rate,8000,192000), 'Invalid envelope sample rate');
    this.config = defaultInstrument({envelope:config}).envelope;this.rate = rate;this.reset();
  }
  reset() { this.age = 0;this.releaseAge = -1;this.releaseLevel = 0;this.value = 0; }
  off() { if (this.releaseAge < 0) { this.releaseLevel = this.value;this.releaseAge = 0; } }
  tick() {
    this.value = envelopeAt(this.age++,this.rate,this.config,this.releaseAge,this.releaseLevel);
    if (this.releaseAge >= 0) this.releaseAge++;
    return this.value;
  }
}

// RBJ bilinear-transform equations; independently authored from W3C Audio EQ Cookbook.
export function biquadCoefficients(type, rate, frequency, q = Math.SQRT1_2, gainDb = 0) {
  need(integer(rate,8000,192000) && finite(frequency,10,rate * .45) && finite(q,.1,12) && finite(gainDb,-18,18), 'Invalid biquad parameters');
  need(['off','lowpass','highpass','bandpass','peak'].includes(type), 'Unknown filter type');
  if (type === 'off') return {b0:1,b1:0,b2:0,a1:0,a2:0};
  const w = TAU * frequency / rate, cs = Math.cos(w), alpha = Math.sin(w) / (2 * q), a = 10 ** (gainDb / 40);
  let b0, b1, b2, a0 = 1 + alpha, a1 = -2 * cs, a2 = 1 - alpha;
  if (type === 'lowpass') { b0 = b2 = (1-cs)/2;b1 = 1-cs; }
  else if (type === 'highpass') { b0 = b2 = (1+cs)/2;b1 = -(1+cs); }
  else if (type === 'bandpass') { b0 = alpha;b1 = 0;b2 = -alpha; }
  else { b0 = 1+alpha*a;b1 = -2*cs;b2 = 1-alpha*a;a0 = 1+alpha/a;a2 = 1-alpha/a; }
  return {b0:b0/a0,b1:b1/a0,b2:b2/a0,a1:a1/a0,a2:a2/a0};
}
export class Biquad {
  constructor(coefficients) { this.c = coefficients;this.z1 = new Float64Array(2);this.z2 = new Float64Array(2); }
  reset() { this.z1.fill(0);this.z2.fill(0); }
  process(x, channel = 0) {
    const c = this.c, y = c.b0*x + this.z1[channel];
    this.z1[channel] = c.b1*x - c.a1*y + this.z2[channel];
    this.z2[channel] = c.b2*x - c.a2*y;
    return y;
  }
}
export function filterResponse(c, rate, frequency) {
  need(integer(rate,8000,192000) && finite(frequency,0,rate/2), 'Invalid response frequency');
  const w = TAU * frequency/rate, c1 = Math.cos(w), s1 = -Math.sin(w), c2 = Math.cos(2*w), s2 = -Math.sin(2*w);
  const nr = c.b0 + c.b1*c1 + c.b2*c2, ni = c.b1*s1+c.b2*s2, dr = 1+c.a1*c1+c.a2*c2, di = c.a1*s1+c.a2*s2;
  return Math.hypot(nr,ni)/Math.hypot(dr,di);
}

export function defaultEffects(overrides = {}) {
  const d = {schema:'qt.effects.v1',bypass:true,
    filter:{type:'off',frequency:1200,q:Math.SQRT1_2},eq:{frequency:1000,q:1,gainDb:0},
    delay:{seconds:.25,feedback:.25,mix:0},distortion:{drive:1,mix:0},
    compressor:{threshold:.5,ratio:1,attack:.01,release:.15},
    reverb:{mix:0,feedback:.65},limiter:{ceiling:.95}};
  const result = {...d,...overrides};
  for (const key of ['filter','eq','delay','distortion','compressor','reverb','limiter']) result[key] = {...d[key],...overrides[key]};
  return result;
}
export function validateEffects(value, rate = 48000) {
  need(integer(rate,8000,192000), 'Invalid effect sample rate');
  need(value && value.schema === 'qt.effects.v1' && typeof value.bypass === 'boolean', 'Unsupported effects configuration');
  const f = value.filter, e = value.eq, d = value.delay, w = value.distortion, c = value.compressor, r = value.reverb, l = value.limiter;
  need(f && ['off','lowpass','highpass','bandpass'].includes(f.type) && finite(f.frequency,10,rate*.45) && finite(f.q,.1,12), 'Invalid filter');
  need(e && finite(e.frequency,10,rate*.45) && finite(e.q,.1,12) && finite(e.gainDb,-18,18), 'Invalid parametric EQ');
  need(d && finite(d.seconds,1/rate,2) && finite(d.feedback,-.85,.85) && finite(d.mix,0,1), 'Invalid delay');
  need(w && finite(w.drive,1,16) && finite(w.mix,0,1), 'Invalid distortion');
  need(c && finite(c.threshold,.01,1) && finite(c.ratio,1,20) && finite(c.attack,.0001,.2) && finite(c.release,.001,2), 'Invalid compressor');
  need(r && finite(r.mix,0,1) && finite(r.feedback,0,.85), 'Invalid reverb');
  need(l && finite(l.ceiling,.1,1), 'Invalid limiter');
  return {schema:value.schema,bypass:value.bypass,filter:{...f},eq:{...e},delay:{...d},distortion:{...w},compressor:{...c},reverb:{...r},limiter:{...l}};
}
export class StereoEffects {
  constructor(rate, config = defaultEffects()) {
    this.config = validateEffects(config,rate);this.rate = rate;
    const c = this.config;
    this.filter = new Biquad(biquadCoefficients(c.filter.type,rate,c.filter.frequency,c.filter.q));
    this.eq = new Biquad(biquadCoefficients('peak',rate,c.eq.frequency,c.eq.q,c.eq.gainDb));
    this.delayL = new Float64Array(Math.max(1,Math.round(rate*c.delay.seconds)));
    this.delayR = new Float64Array(this.delayL.length);
    this.combsL = [.0297,.0371,.0411,.0437].map(t => new Float64Array(Math.max(1,Math.round(rate*t))));
    this.combsR = [.0307,.0383,.0421,.0451].map(t => new Float64Array(Math.max(1,Math.round(rate*t))));
    this.combPosL = new Uint32Array(4);this.combPosR = new Uint32Array(4);
    this.attack = Math.exp(-1/(c.compressor.attack*rate));this.release = Math.exp(-1/(c.compressor.release*rate));
    this.shapeScale = 1/Math.tanh(c.distortion.drive);
    this.stateBytes = this.delayL.byteLength+this.delayR.byteLength+this.combPosL.byteLength+this.combPosR.byteLength+64;
    for (let i=0;i<4;i++) this.stateBytes += this.combsL[i].byteLength+this.combsR[i].byteLength;
    this.reset();
  }
  reset() {
    this.filter.reset();this.eq.reset();this.delayL.fill(0);this.delayR.fill(0);
    for (let i=0;i<4;i++) { this.combsL[i].fill(0);this.combsR[i].fill(0); }
    this.combPosL.fill(0);this.combPosR.fill(0);this.delayPos = 0;this.env = 0;this.left = 0;this.right = 0;this.clipped = 0;this.nonfinite = 0;
  }
  // Called with scalars, writes reusable scalar outputs. No allocation, IO or locks.
  process(left, right) {
    const c = this.config;
    if (!Number.isFinite(left) || !Number.isFinite(right)) { left = 0;right = 0;this.nonfinite++; }
    if (c.bypass) { this.left = left;this.right = right;return; }
    let l = clamp(left,-32,32), r = clamp(right,-32,32);
    l = this.filter.process(l,0);r = this.filter.process(r,1);
    l = this.eq.process(l,0);r = this.eq.process(r,1);
    if (c.distortion.mix > 0) {
      l = l*(1-c.distortion.mix)+Math.tanh(l*c.distortion.drive)*this.shapeScale*c.distortion.mix;
      r = r*(1-c.distortion.mix)+Math.tanh(r*c.distortion.drive)*this.shapeScale*c.distortion.mix;
    }
    if (c.compressor.ratio > 1) {
      const level = Math.max(Math.abs(l),Math.abs(r)), coeff = level > this.env ? this.attack : this.release;
      this.env = coeff*this.env+(1-coeff)*level;
      const gain = this.env > c.compressor.threshold ? (c.compressor.threshold/this.env)**(1-1/c.compressor.ratio) : 1;
      l *= gain;r *= gain;
    }
    if (c.delay.mix > 0) {
      const dl = this.delayL[this.delayPos], dr = this.delayR[this.delayPos];
      this.delayL[this.delayPos] = clamp(l+c.delay.feedback*dl,-32,32);
      this.delayR[this.delayPos] = clamp(r+c.delay.feedback*dr,-32,32);
      this.delayPos++;if (this.delayPos === this.delayL.length) this.delayPos = 0;
      l = l*(1-c.delay.mix)+dl*c.delay.mix;r = r*(1-c.delay.mix)+dr*c.delay.mix;
    }
    if (c.reverb.mix > 0) {
      let wetL = 0, wetR = 0;
      for (let i=0;i<4;i++) {
        const bl = this.combsL[i],br = this.combsR[i],pl = this.combPosL[i],pr = this.combPosR[i],vl = bl[pl],vr = br[pr];
        bl[pl] = clamp(l+c.reverb.feedback*vl,-32,32);br[pr] = clamp(r+c.reverb.feedback*vr,-32,32);
        this.combPosL[i] = pl+1 === bl.length ? 0 : pl+1;this.combPosR[i] = pr+1 === br.length ? 0 : pr+1;
        wetL += vl;wetR += vr;
      }
      l = l*(1-c.reverb.mix)+wetL*.25*c.reverb.mix;r = r*(1-c.reverb.mix)+wetR*.25*c.reverb.mix;
    }
    if (Math.abs(l)>c.limiter.ceiling || Math.abs(r)>c.limiter.ceiling) this.clipped++;
    this.left = clamp(l,-c.limiter.ceiling,c.limiter.ceiling);this.right = clamp(r,-c.limiter.ceiling,c.limiter.ceiling);
  }
}

export function generateSignal(options = {}) {
  const o = {engine:'sine',rate:22050,duration:1,frequency:261.6255653005986,phase:0,duty:.5,seed:1,harmonics:24,
    cutoff:1600,q:Math.SQRT1_2,fmRatio:2,fmDepth:1,sourceRate:8287,...options};
  need(SIGNAL_ENGINES.includes(o.engine), 'Unsupported signal engine');
  need(integer(o.rate,8000,96000) && finite(o.duration,.001,8) && finite(o.frequency,1,o.rate*.2), 'Invalid oscillator rate, duration or frequency');
  need(finite(o.phase,-TAU,TAU) && finite(o.duty,.05,.95) && integer(o.seed,0,0xffffffff) && integer(o.harmonics,1,SIGNAL_LIMITS.harmonics), 'Invalid oscillator parameters');
  need(finite(o.cutoff,10,o.rate*.45) && finite(o.q,.1,12) && finite(o.fmRatio,.125,8) && finite(o.fmDepth,0,8) && integer(o.sourceRate,1000,96000), 'Invalid synthesis parameters');
  if (o.engine === 'fm') need(o.frequency*(1+o.fmRatio*(o.fmDepth+1)) <= o.rate*.4, 'FM sideband budget exceeded; lower frequency, ratio or depth');
  const frames = Math.round(o.rate*o.duration);
  need(integer(frames,1,SIGNAL_LIMITS.frames), 'Generated PCM exceeds frame limit');
  const harmonic = ['triangle','saw','pulse','subtractive','additive'].includes(o.engine);
  const count = harmonic ? Math.min(o.harmonics,Math.max(1,Math.ceil(o.rate*.45/o.frequency)-1)) : 1;
  need(frames*(harmonic ? count : o.engine === 'fm' ? 4 : 1) <= SIGNAL_LIMITS.operations, 'Synthesis work budget exceeded');
  if (o.source !== undefined) need(o.engine === 'paula' && o.source instanceof Int16Array && integer(o.source.length,2,65536), 'Invalid Paula-inspired source');
  // Validate the descriptor before allocating the rendered PCM.
  const instrument = defaultInstrument({...o.instrument,engine:o.engine,root:o.root??o.instrument?.root??60,
    fine:o.fine??o.instrument?.fine??0,loop:{mode:'off',start:0,end:frames}});
  const pcm = new Int16Array(frames), coeff = new Float64Array(count), offsets = new Float64Array(count);
  let total = 0;
  for (let k=1;k<=count;k++) {
    let a = 0;
    if (o.engine === 'triangle') a = k%2 ? (k%4===1?1:-1)/(k*k) : 0;
    else if (o.engine === 'pulse') { a = Math.sin(Math.PI*k*o.duty)/k;offsets[k-1] = Math.PI/2-Math.PI*k*o.duty; }
    else if (o.engine === 'additive') a = 1/(k*k);
    else a = (k%2?1:-1)/k;
    coeff[k-1] = a;total += Math.abs(a);
  }
  const filter = o.engine === 'subtractive' ? new Biquad(biquadCoefficients('lowpass',o.rate,o.cutoff,o.q)) : null;
  let seed = o.seed, clipped = 0;
  for (let i=0;i<frames;i++) {
    const phase = TAU*o.frequency*i/o.rate+o.phase;
    let x = 0;
    if (harmonic) {
      for (let k=1;k<=count;k++) x += coeff[k-1]*Math.sin(k*phase+offsets[k-1]);
      x /= total || 1;
      if (filter) x = filter.process(x);
    } else if (o.engine === 'noise') { seed = (Math.imul(seed,1664525)+1013904223)>>>0;x = seed/2147483648-1; }
    else if (o.engine === 'fm') {
      for (let sub=0;sub<4;sub++) {
        const t = (i+sub/4)/o.rate, carrier = TAU*o.frequency*t+o.phase;
        x += Math.sin(carrier+o.fmDepth*Math.sin(TAU*o.frequency*o.fmRatio*t));
      }
      x /= 4;
    } else if (o.engine === 'paula') {
      const held = Math.floor(i*o.sourceRate/o.rate);
      x = o.source ? o.source[held%o.source.length]/32768 : Math.sin(TAU*o.frequency*held/o.sourceRate+o.phase);
      x = Math.round(clamp(x,-1,127/128)*128)/128;
    } else x = Math.sin(phase);
    // Baked sample endpoints are independently bounded; live ADSR remains a descriptor.
    const edge = Math.min(1,i/Math.max(1,Math.round(o.rate*.003)),(frames-1-i)/Math.max(1,Math.round(o.rate*.003)));
    const value = x*.6*Math.max(0,edge);
    if (Math.abs(value)>1) clipped++;
    pcm[i] = Math.round(clamp(value,-1,1)*32767);
  }
  let source;
  if (o.source) {
    source = new Uint8Array(o.source.byteLength);const view = new DataView(source.buffer);
    for (let i=0;i<o.source.length;i++) view.setInt16(i*2,o.source[i],true);
  }
  return {...(source?{source}:{}),name:`${o.engine.toUpperCase()} ${o.frequency.toFixed(2)} Hz`,rate:o.rate,channels:1,pcm,root:instrument.root,fine:instrument.fine,
    loop:{...instrument.loop},instrument,
    generator:{schema:SIGNAL_VERSION,engine:o.engine,version:1,rate:o.rate,duration:o.duration,frames,frequency:o.frequency,phase:o.phase,duty:o.duty,seed:o.seed,
      harmonics:count,cutoff:o.cutoff,q:o.q,fmRatio:o.fmRatio,fmDepth:o.fmDepth,sourceRate:o.sourceRate,
      source:o.source?'sample.source: signed PCM16 little-endian mono':'original procedural source',clipped,
      method:o.engine==='paula'?'8-bit quantized zero-order hold':o.engine==='fm'?'phase modulation, 4x box average':harmonic?'finite Fourier sum below 0.45 sample rate':'sampled elementary oscillator',
      claim:'ARTISTIC MAPPING'}};
}

export function impulseResponse(rate, config, frames = 4096) {
  need(integer(frames,1,32768), 'Impulse measurement exceeds bound');
  const fx = new StereoEffects(rate,config),left = new Float32Array(frames),right = new Float32Array(frames);
  for (let i=0;i<frames;i++) { fx.process(i===0?.25:0,i===0?.25:0);left[i]=fx.left;right[i]=fx.right; }
  return {left,right,rate,inputAmplitude:.25};
}
