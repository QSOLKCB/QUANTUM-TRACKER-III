import {test,expect} from 'bun:test';
import {Engine,renderWav} from '../src/engine.js';
import {Engine as PreviousEngine} from './oracles/module-engine.js';
import {blank,compile,validate,validateMixer,serialize,deserialize,MASTER} from '../src/model.js';
import {defaultInstrument,defaultEffects,generateSignal} from '../src/signal.js';
import {editSample,SampleHistory} from '../src/raw-forge.js';

function constant(overrides={}) {
 const loop={mode:'forward',start:0,end:32};
 return {name:'independent constant fixture',rate:8000,channels:1,pcm:new Int16Array(32).fill(16384),root:60,fine:0,loop,
  instrument:defaultInstrument({loop,envelope:{attack:0,decay:0,sustain:1,release:0},volume:1,...overrides})};
}
function block(e,length) {const l=new Float32Array(length),r=new Float32Array(length);e.render(l,r);return {l,r};}
function setup(sample,rate=8000) {const e=new Engine(rate);e.setBank([sample]);return e;}
function voiceCount(e) {return e.live.voices.filter(v=>v.sample!==null).length;}

test('default SIGNAL mixer preserves predecessor scalar PCM for legacy mono/stereo, loops and releases',()=>{
 const p=blank();p.speed=1;p.bpm=173;
 p.samples=[
  {name:'forward',rate:11025,channels:1,pcm:Int16Array.from({length:35},(_,i)=>i*1741-29000),root:48,fine:31,loop:{mode:'forward',start:3,end:29}},
  {name:'pingpong stereo',rate:22050,channels:2,pcm:Int16Array.from({length:92},(_,i)=>Math.round(Math.sin(i*.31)*28000)),loop:{mode:'pingpong',start:4,end:40}}
 ];
 p.patterns[0][0][0]=[60,0];p.patterns[0][0][3]=[67,1];p.patterns[0][1][0]=[-1,0];p.patterns[0][2][2]=[44,1];
 for(const rate of [8000,44100,48000]) {
  const a=new Engine(rate),b=new PreviousEngine(rate);a.setBank(p.samples);b.setBank(p.samples);a.configure();
  const plan=compile(p,rate);a.start(plan);b.start(plan);a.on(0,57,1);b.on(0,57,1);
  for(const length of [1,127,333,2048,4096]) {const x=block(a,length),y=block(b,length);expect(x.l).toEqual(y.l);expect(x.r).toEqual(y.r);a.off(0);b.off(0);}
 }
});

test('integrated ADSR uses declared sample boundaries and captures the last emitted level on release',()=>{
 const e=setup(constant({envelope:{attack:4/8000,decay:4/8000,sustain:.5,release:4/8000}}));e.on(0,60,0);
 const expected=[0,.25,.5,.75,1,.875,.75,.625].map(x=>Math.fround(.5*MASTER*x));
 expect(block(e,8).l).toEqual(Float32Array.from(expected));e.off(0);
 expect(block(e,2).l).toEqual(Float32Array.from([.625,.46875].map(x=>.5*MASTER*x)));
 e.off(0); // Repeated key-up must not restart or lengthen release.
 expect(block(e,4).l).toEqual(Float32Array.from([.3125,.15625,0,0].map(x=>.5*MASTER*x)));
 expect(voiceCount(e)).toBe(0);
});

test('oldest-voice stealing leaves stale key-up harmless and reused slots reset their envelopes',()=>{
 const e=setup(constant({polyphony:2,envelope:{attack:2/8000,decay:0,sustain:1,release:8/8000}}));
 e.on(0,60,0);block(e,4);e.on(1,62,0);block(e,4);e.on(2,64,0);
 expect(e.live.voices[0].sample).toBeNull();expect(voiceCount(e)).toBe(2);
 e.off(0);block(e,4);expect(voiceCount(e)).toBe(2);expect(e.live.voices[1].release).toBe(-1);expect(e.live.voices[2].release).toBe(-1);
 e.off(1);block(e,2);e.on(1,67,0);expect(e.live.voices[1].age).toBe(0);expect(e.live.voices[1].release).toBe(-1);
 e.panic();expect(block(e,32).l.every(x=>x===0)).toBe(true);expect(voiceCount(e)).toBe(0);
});

test('per-channel volume, linear pan, mute, solo and master have independent analytical amplitudes',()=>{
 const p=blank();p.samples=[constant()];for(let c=0;c<4;c++)p.patterns[0][0][c]=[60,0];
 const mixer=validateMixer();mixer.master=.5;
 Object.assign(mixer.channels[0],{pan:-1});Object.assign(mixer.channels[1],{volume:.5,pan:1});
 Object.assign(mixer.channels[2],{volume:.25});mixer.channels[3].mute=true;
 const e=setup(p.samples[0]);e.configure({mixer});e.start(compile(p,8000));let out=block(e,1);
 expect(out.l[0]).toBe(Math.fround(.5*MASTER*.5*1.25));expect(out.r[0]).toBe(Math.fround(.5*MASTER*.5*.75));
 mixer.channels[1].solo=true;e.configure({mixer});e.start(compile(p,8000));out=block(e,1);
 expect(out.l[0]).toBe(0);expect(out.r[0]).toBe(Math.fround(.5*MASTER*.5*.5));
 // Audition has its own voice bank; arrangement channel mute/solo does not hide a played key.
 e.stop();e.on(0,60,0);out=block(e,1);expect(out.l[0]).toBe(Math.fround(.5*MASTER*.5));expect(out.r[0]).toBe(out.l[0]);
});

test('instrument pan/volume applies equally to song and live voices',()=>{
 const sample=constant({volume:.25,pan:-.4}),p=blank();p.samples=[sample];p.patterns[0][0][0]=[60,0];
 const live=setup(sample),song=setup(sample);live.on(0,60,0);song.start(compile(p,8000));
 const a=block(live,32),b=block(song,32);expect(a).toEqual(b);
 expect(a.l[0]).toBe(Math.fround(.5*MASTER*.25));expect(a.r[0]).toBe(Math.fround(.5*MASTER*.25*.6));
});

test('configured effects and mixer give byte-identical WAV-window PCM under different render block sizes',()=>{
 const p=blank();p.bpm=255;p.speed=1;p.samples=[constant({envelope:{attack:.001,decay:.002,sustain:.7,release:.003}})];
 p.patterns[0][0][0]=[60,0];p.patterns[0][2][0]=[-1,0];p.patterns[0][3][2]=[67,0];p.patterns[0][8][2]=[-1,0];
 p.mixer=validateMixer();p.mixer.channels[2].pan=.4;p.mixer.master=.7;
 p.effects=defaultEffects({bypass:false,filter:{type:'lowpass',frequency:900,q:.8},delay:{seconds:.005,feedback:.4,mix:.35},reverb:{mix:.2,feedback:.5}});
 const wav=renderWav(p),e=setup(p.samples[0],48000);e.configure(p);e.start(compile(p,48000));
 const expected=new Int16Array(wav.frames*2),l=new Float32Array(127),r=new Float32Array(127);
 for(let at=0;at<wav.frames;at+=127){const n=Math.min(127,wav.frames-at);e.render(l.subarray(0,n),r.subarray(0,n));for(let i=0;i<n;i++){expected[(at+i)*2]=Math.round(Math.max(-1,Math.min(1,l[i]))*32767);expected[(at+i)*2+1]=Math.round(Math.max(-1,Math.min(1,r[i]))*32767);}}
 const view=new DataView(wav.buffer),actual=Int16Array.from({length:expected.length},(_,i)=>view.getInt16(44+i*2,true));
 expect(actual).toEqual(expected);expect(wav.clipped).toBe(e.clipped);
});

test('failed mixer/effect configuration preserves active voice, output and admitted effect instance',()=>{
 const e=setup(constant());e.on(0,60,0);block(e,8);const original=e.effects;
 const invalidEffects=defaultEffects();invalidEffects.delay.seconds=3;
 expect(()=>e.configure({effects:invalidEffects})).toThrow();
 expect(()=>e.configure({mixer:{...validateMixer(),master:NaN}})).toThrow();
 expect(e.effects).toBe(original);expect(voiceCount(e)).toBe(1);expect(block(e,1).l[0]).toBe(Math.fround(.5*MASTER));
});

test('generated instrument, mixer/effects and RAW crop loop reset survive project roundtrip and undo',()=>{
 const p=blank(),s=generateSignal({engine:'triangle',rate:8000,duration:.05,frequency:100});
 s.loop={mode:'pingpong',start:4,end:300};s.instrument={...s.instrument,loop:{...s.loop}};p.samples=[s];
 p.mixer=validateMixer();p.mixer.channels[2].mute=true;p.effects=defaultEffects({bypass:false});
 const history=new SampleHistory(s),cropped=editSample(s,'crop',{start:20,end:80});history.commit(cropped);
 expect(cropped.loop).toEqual({mode:'off',start:0,end:60});expect(cropped.instrument.loop).toEqual(cropped.loop);expect(s.loop.mode).toBe('pingpong');
 p.samples=[cropped];validate(p);const copy=deserialize(serialize(p));
 expect(copy.samples[0].instrument).toEqual(cropped.instrument);expect(copy.samples[0].generator).toEqual(s.generator);
 expect(copy.samples[0].pcm).toEqual(cropped.pcm);expect(copy.mixer).toEqual(p.mixer);expect(copy.effects).toEqual(p.effects);
 expect(history.undo().instrument.loop).toEqual(s.loop);expect(history.redo().instrument.loop).toEqual(cropped.loop);
 expect(()=>validate({...p,samples:[{...cropped,instrument:{...cropped.instrument,root:61}}]})).toThrow('Instrument tuning');
 expect(()=>validate({...p,samples:[{...cropped,instrument:{...cropped.instrument,loop:{mode:'forward',start:0,end:60}}}]})).toThrow('Instrument loop');
});

test('song effect tail has the declared duration, ends in exact silence and resets before audition',()=>{
 const p=blank();p.bpm=255;p.speed=1;p.samples=[constant()];p.patterns[0][0][0]=[60,0];
 p.effects=defaultEffects({bypass:false,delay:{seconds:.1,feedback:.85,mix:1}});
 const rate=8000,e=setup(p.samples[0],rate),plan=compile(p,rate);e.configure(p);e.start(plan);
 expect(plan.length-plan.contentLength).toBe(2*rate);
 block(e,plan.contentLength);const tail=block(e,plan.length-plan.contentLength);
 expect(tail.l[0]).toBeGreaterThan(0);expect(tail.l[tail.l.length-1]).toBeGreaterThan(0);
 expect(e.plan).toBeNull();expect(block(e,257).l.every(x=>x===0)).toBe(true);
 e.on(0,60,0);expect(block(e,800).l.every(x=>x===0)).toBe(true);expect(block(e,1).l[0]).toBeGreaterThan(0);
});

test('transport stop cannot silence a newly admitted live key before its first audio frame',()=>{
 const e=setup(constant());e.on(0,60,0);e.stop();
 expect(block(e,1).l[0]).toBe(Math.fround(.5*MASTER));expect(e.live.active).toBe(1);
 e.off(0);expect(block(e,1).l[0]).toBe(0);
});

test('IT sample-mode OFF remains a legacy no-op while newly attached instruments release explicitly',()=>{
 const p=blank();p.playback='it-sample-v1';p.speed=1;p.bpm=125;
 const legacy=constant();delete legacy.instrument;
 p.samples=[legacy,constant({envelope:{attack:0,decay:0,sustain:1,release:8/8000}})];
 p.patterns[0][0][0]=[60,0];p.patterns[0][0][1]=[60,1];
 p.patterns[0][1][0]=[-1,0];p.patterns[0][1][1]=[-1,0];
 const e=new Engine(8000);e.setBank(p.samples);const plan=compile(p,8000);e.start(plan);block(e,plan.rowFrames[1]);
 const out=block(e,12);
 expect(out.l).toEqual(Float32Array.from({length:12},(_,i)=>.5*MASTER*(1+Math.max(0,1-i/8))));
 expect(e.song.voices[0].sample).toBe(legacy);expect(e.song.voices[0].release).toBe(-1);expect(e.song.voices[1].sample).toBeNull();
});

test('maximum live and song voice load stays finite with separate limiter and hard-clip counters',()=>{
 const p=blank();p.samples=[constant({polyphony:24})];p.samples[0].pcm.fill(32767);
 for(let c=0;c<4;c++)p.patterns[0][0][c]=[60,0];
 const mixer=validateMixer();mixer.master=2;const e=setup(p.samples[0]);
 const run=bypass=>{e.configure({mixer,effects:defaultEffects({bypass,limiter:{ceiling:.25}})});e.start(compile(p,8000));for(let i=0;i<24;i++)e.on(i,60+i,0);return block(e,64);};
 let out=run(false);expect(e.song.active).toBe(4);expect(e.live.active).toBe(24);
 expect(out.l.every(x=>x===.25&&Number.isFinite(x))).toBe(true);expect(out.r).toEqual(out.l);expect(e.effects.clipped).toBe(64);expect(e.clipped).toBe(0);
 out=run(true);expect(out.l.every(x=>x===1&&Number.isFinite(x))).toBe(true);expect(e.effects.clipped).toBe(0);expect(e.clipped).toBe(64);
});
