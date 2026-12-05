import {test,expect} from 'bun:test';
import {readFileSync} from 'node:fs';
import {SIGNAL_ENGINES,SIGNAL_LIMITS,defaultInstrument,validateInstrument,envelopeAt,Envelope,
  biquadCoefficients,Biquad,filterResponse,defaultEffects,validateEffects,StereoEffects,generateSignal,impulseResponse} from '../src/signal.js';
const oracle = JSON.parse(readFileSync(new URL('./fixtures/signal-reference.json',import.meta.url),'utf8'));

test('versioned instrument validates complete tuning/envelope/voice/loop descriptor',()=>{
 const d = defaultInstrument();expect(validateInstrument(d)).toEqual(d);
 const p = defaultInstrument({engine:'sample',root:69,fine:-50,pan:1,polyphony:2,loop:{mode:'pingpong',start:3,end:8}});
 expect(validateInstrument(p,8)).toEqual(p);
 for(const bad of [{schema:'qt.instrument.v2'},{root:120},{fine:Infinity},{polyphony:25},{steal:'random'},{volume:2},{pan:NaN},{engine:'code'},{envelope:{release:-1}},{loop:{mode:'forward',start:0,end:1}}]) expect(()=>defaultInstrument(bad)).toThrow();
 expect(()=>validateInstrument(p,7)).toThrow();
});
test('ADSR frame boundaries and release agree with independent Python reference',()=>{
 const e = oracle.envelope;
 for(const row of e.gate) expect(Math.abs(envelopeAt(row.age,e.rate,e.config)-row.value)).toBeLessThan(1e-12);
 for(const row of e.release) expect(Math.abs(envelopeAt(500,e.rate,e.config,row.releaseAge,e.releaseLevel)-row.value)).toBeLessThan(1e-12);
 const a = new Envelope(e.rate,e.config);for(let i=0;i<300;i++) a.tick();
 expect(a.value).toBeCloseTo(.35,12);a.off();expect(a.tick()).toBeCloseTo(.35,12);
 for(let i=0;i<240;i++)a.tick();expect(a.value).toBe(0);a.reset();expect(a.tick()).toBe(0);
 const zero = new Envelope(8000,{attack:0,decay:0,sustain:1,release:0});expect(zero.tick()).toBe(1);zero.off();expect(zero.tick()).toBe(0);
});
for(const vector of oracle.filters) test(`${vector.parameters.type}: independent impulse and complex frequency response`,()=>{
 const p=vector.parameters,c=biquadCoefficients(p.type,p.rate,p.frequency,p.q,p.gainDb),filter=new Biquad(c);
 for(let i=0;i<vector.impulse.length;i++)expect(Math.abs(filter.process(i===0?1:0)-vector.impulse[i])).toBeLessThan(oracle.absoluteTolerance);
 for(const f of vector.frequencyResponse)expect(Math.abs(filterResponse(c,p.rate,f.frequency)-f.magnitude)).toBeLessThan(oracle.absoluteTolerance);
 filter.reset();expect(filter.process(0)).toBe(0);
});
test('biquad response special values, invalid finite domains and channel isolation',()=>{
 const low=biquadCoefficients('lowpass',48000,1000),high=biquadCoefficients('highpass',48000,1000),band=biquadCoefficients('bandpass',48000,1000);
 expect(filterResponse(low,48000,0)).toBeCloseTo(1,10);expect(filterResponse(high,48000,0)).toBe(0);expect(filterResponse(band,48000,1000)).toBeCloseTo(1,10);
 const f=new Biquad(low);f.process(1,0);expect(f.process(0,1)).toBe(0);
 for(const args of [['lowpass',0,10,1],['highpass',48000,NaN,1],['bandpass',48000,1000,0],['peak',48000,1000,1,99],['alien',48000,1000,1]])expect(()=>biquadCoefficients(...args)).toThrow();
});
for(const engine of SIGNAL_ENGINES) test(`${engine}: bounded playable deterministic original sample`,()=>{
 const config={engine,rate:8000,duration:.1,frequency:110,seed:123,harmonics:12,cutoff:1200};
 const a=generateSignal(config),b=generateSignal(config);expect(a.pcm).toEqual(b.pcm);expect(a.pcm.length).toBe(800);
 expect(a.pcm[0]).toBe(0);expect(a.pcm.at(-1)).toBe(0);expect(a.pcm.some(x=>x!==0)).toBe(true);expect(a.pcm.every(Number.isFinite)).toBe(true);
 expect(a.instrument.engine).toBe(engine);expect(a.generator.schema).toBe('qt.signal.v1');
});
test('sine frequency, phase and stationary RMS agree with analytical Python fixture',()=>{
 const o=oracle.oscillator,s=generateSignal({engine:'sine',rate:o.rate,frequency:o.frequency,duration:.1});
 for(let i=0;i<o.indices.length;i++)expect(Math.abs(s.pcm[o.indices[i]]/32767-o.values[i])).toBeLessThan(1/32767);
 let squares=0,up=0;for(let i=480;i<4320;i++){squares+=(s.pcm[i]/32767)**2;if(i>480&&s.pcm[i-1]<=0&&s.pcm[i]>0)up++;}
 expect(Math.sqrt(squares/3840)).toBeCloseTo(o.idealRms,4);expect(up).toBe(80);
});
test('Fourier synth truncates harmonics below 0.45 rate and is sample-clock dependent',()=>{
 const a=generateSignal({engine:'saw',rate:8000,frequency:1000,harmonics:64,duration:.1});expect(a.generator.harmonics).toBe(3);
 const b=generateSignal({engine:'saw',rate:16000,frequency:1000,harmonics:64,duration:.1});expect(b.generator.harmonics).toBe(7);
 const c=generateSignal({engine:'noise',rate:8000,duration:.1,seed:124});expect(c.pcm).not.toEqual(generateSignal({engine:'noise',rate:8000,duration:.1,seed:123}).pcm);
});
test('synthesis rejects excessive allocations and work before rendering',()=>{
 for(const bad of [{engine:'eval'},{rate:1},{duration:Infinity},{rate:96000,duration:8},{seed:-1},{seed:2**32},{harmonics:65},{frequency:NaN},{phase:Infinity},{duty:0},{cutoff:99999},{q:0},{fmRatio:0},{sourceRate:0},{engine:'fm',frequency:4000,fmRatio:8,fmDepth:8},{engine:'saw',rate:48000,duration:5,frequency:10,harmonics:64},{source:new Int16Array(10)}]) expect(()=>generateSignal(bad)).toThrow();
 expect(SIGNAL_LIMITS.frames).toBe(262144);
});
test('Paula-inspired external PCM is quantized with zero-order hold and source immutability',()=>{
 const source=Int16Array.of(32767,-32768),copy=source.slice(),s=generateSignal({engine:'paula',rate:8000,sourceRate:1000,source,duration:.1});
 expect(source).toEqual(copy);expect([...s.source]).toEqual([255,127,0,128]);source[0]=0;expect(s.source[0]).toBe(255);expect(s.pcm[32]).toBe(s.pcm[39]);expect(s.pcm[40]).toBeLessThan(0);
 expect(()=>generateSignal({engine:'paula',source:new Int16Array(65537)})).toThrow();
});
test('effect bypass is transparent and reset removes delayed state',()=>{
 const fx=new StereoEffects(8000);fx.process(.2,-.3);expect(fx.left).toBe(.2);expect(fx.right).toBe(-.3);
 const on=new StereoEffects(8000,defaultEffects({bypass:false,delay:{seconds:.001,mix:1,feedback:.5}}));
 on.process(1,0);on.reset();for(let i=0;i<30;i++){on.process(0,0);expect(on.left).toBe(0);expect(on.right).toBe(0);}
});
test('feedback delay timing and decay independently match sparse Python fixture',()=>{
 const d=oracle.delay,fx=new StereoEffects(d.rate,defaultEffects({bypass:false,delay:{seconds:d.frames/d.rate,feedback:d.feedback,mix:1}}));
 const expected=new Map(d.nonzero.map(x=>[x.frame,x.value]));
 for(let i=0;i<=56;i++){fx.process(i===0?d.inputAmplitude:0,0);expect(Math.abs(fx.left-(expected.get(i)||0))).toBeLessThan(1e-12);expect(fx.right).toBe(0);}
});
test('compressor is stereo-linked, attenuates sustained peaks, limiter bounds output',()=>{
 const fx=new StereoEffects(8000,defaultEffects({bypass:false,compressor:{threshold:.1,ratio:4,attack:.001,release:.02}}));
 for(let i=0;i<1000;i++)fx.process(.8,.4);
 expect(fx.left).toBeLessThan(.2);expect(fx.left/fx.right).toBeCloseTo(2,12);
 const limit=new StereoEffects(8000,defaultEffects({bypass:false,limiter:{ceiling:.5}}));limit.process(5,-5);expect(limit.left).toBe(.5);expect(limit.right).toBe(-.5);expect(limit.clipped).toBe(1);
 limit.process(NaN,Infinity);expect(limit.left).toBe(0);expect(limit.nonfinite).toBe(1);
});
test('all effect state remains finite and feedback tails decay at maximum admitted feedback',()=>{
 const fx=new StereoEffects(8000,defaultEffects({bypass:false,filter:{type:'lowpass',frequency:1600,q:2},eq:{frequency:800,gainDb:12},distortion:{drive:4,mix:.4},delay:{seconds:.005,feedback:.85,mix:.3},reverb:{mix:.5,feedback:.85},compressor:{ratio:2}}));
 let early=0,late=0;
 for(let i=0;i<40000;i++){fx.process(i===0?.5:0,i===0?-.5:0);expect(Number.isFinite(fx.left)&&Number.isFinite(fx.right)).toBe(true);expect(Math.abs(fx.left)).toBeLessThanOrEqual(.95);if(i<4000)early+=fx.left**2;if(i>36000)late+=fx.left**2;}
 expect(early).toBeGreaterThan(0);expect(late).toBeLessThan(early*1e-8);
});
test('invalid effect parameters reject, configuration is copied, measurement is bounded',()=>{
 const d=defaultEffects();expect(validateEffects(d,8000)).toEqual(d);
 for(const change of [{bypass:0},{schema:'bad'},{filter:{q:NaN}},{eq:{gainDb:Infinity}},{delay:{feedback:1}},{delay:{seconds:0}},{distortion:{drive:100}},{compressor:{attack:0}},{reverb:{feedback:1}},{limiter:{ceiling:0}}])expect(()=>new StereoEffects(8000,defaultEffects(change))).toThrow();
 const f=new StereoEffects(8000,d);d.delay.feedback=.8;expect(f.config.delay.feedback).toBe(.25);
 const response=impulseResponse(8000,defaultEffects({bypass:false,filter:{type:'lowpass',frequency:1000}}),128);expect(response.left.length).toBe(128);expect(response.left).toEqual(response.right);
 expect(()=>impulseResponse(8000,d,32769)).toThrow();
});
