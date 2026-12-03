import {test,expect} from "bun:test";
import {defaultEffects,defaultInstrument} from "../src/signal.js";

// Model the real MessagePort clone boundary while retaining sender identity.
test("worklet reuses status, bounds outstanding reports and coalesces stalled UI",async()=>{
 const saved=Object.getOwnPropertyDescriptors(globalThis);
 let Processor;
 class MockProcessor{
  constructor(){
   this.sent=[];this.records=[];
   this.port={onmessage:null,postMessage:m=>{this.records.push(m);this.sent.push(structuredClone(m));}};
  }
 }
 try{
  globalThis.AudioWorkletProcessor=MockProcessor;
  globalThis.sampleRate=48000;
  globalThis.registerProcessor=(name,ctor)=>{expect(name).toBe("qt-tracker");Processor=ctor;};
  await import("../src/worklet.js");
  const p=new Processor(),left=new Float32Array(128),right=new Float32Array(128),outputs=[[left,right]];
  const render=n=>{for(let i=0;i<n;i++)expect(p.process([],outputs)).toBe(true);};
  const send=m=>p.port.onmessage({data:m});
  const ack=()=>send({type:"status-ack",frames:p.sent.at(-1).frames});
  const sample={name:"tone",rate:48000,channels:1,pcm:new Int16Array(48000).fill(16384)};
  render(1);expect(p.sent).toHaveLength(1);expect(p.sent[0].voices).toBe(0);
  const record=p.records[0],initial=p.sent[0].frames;
  render(100);expect(p.sent).toHaveLength(1);
  ack();render(100);expect(p.sent).toHaveLength(1); // stable silence
  send({type:"bank",samples:[sample]});send({type:"on",slot:0,note:60,sample:0});
  render(16);expect(p.sent).toHaveLength(2);expect(p.sent[1].voices).toBe(1);
  expect(p.sent[1].audible).toBeGreaterThan(0);expect(left[100]).toBeCloseTo(.06,5);
  expect(p.records[1]).toBe(record);expect(p.sent[0].frames).toBe(initial);
  // Stale ACK must not free the current in-flight report.
  send({type:"status-ack",frames:initial});
  render(64);expect(p.sent).toHaveLength(2);expect(left[100]).toBeCloseTo(.06,5);
  send({type:"panic"});render(16);expect(p.sent).toHaveLength(2);
  expect(left.every(x=>x===0)).toBe(true);
  ack();render(1);expect(p.sent).toHaveLength(3);
  expect(p.sent[2].voices).toBe(0);expect(p.sent[2].playing).toBe(false);
  expect(p.sent[2].peak).toBe(0);expect(p.sent[2].audible).toBeGreaterThan(p.sent[1].audible);
  expect(p.records[2]).toBe(record);
  ack();send({type:"on",slot:0,note:60,sample:0});
  render(15);expect(p.sent).toHaveLength(3);
  render(1);expect(p.sent).toHaveLength(4);expect(p.sent[3].frames-p.sent[2].frames).toBe(2048);
  expect(p.records[3]).toBe(record);
  ack();send({type:"off",slot:0});render(16);expect(p.sent).toHaveLength(5);
  expect(p.sent[4].voices).toBe(0);expect(p.sent[4].peak).toBe(0);
  ack();render(100);expect(p.sent).toHaveLength(5);

  // Limiter counters can change during otherwise stable silence. Both Panic
  // and replacement configuration must deliver that reset through the same
  // single-outstanding-report gate, then suppress subsequent quiet reports.
  for(const reset of ["panic","configure"]){
   const q=new Processor(),qsend=m=>q.port.onmessage({data:m});
   const qrender=n=>{for(let i=0;i<n;i++)expect(q.process([],outputs)).toBe(true);};
   const qack=()=>qsend({type:"status-ack",frames:q.sent.at(-1).frames});
   const loop={mode:"forward",start:0,end:32};
   const instrument=defaultInstrument({loop,volume:1,envelope:{attack:0,decay:0,sustain:1,release:0}});
   const settings={effects:defaultEffects({bypass:false,limiter:{ceiling:.1}})};
   qsend({type:"bank",samples:[{name:"original limiter reset fixture",rate:48000,channels:1,pcm:new Int16Array(32).fill(32767),root:60,fine:0,loop,instrument}]});
   qsend({type:"configure",settings});qsend({type:"on",slot:0,note:60,sample:0});
   qrender(16);expect(q.sent).toHaveLength(1);expect(q.sent[0].limited).toBeGreaterThan(0);
   qsend({type:"off",slot:0});qrender(16);expect(q.sent).toHaveLength(1);
   qack();qrender(1);expect(q.sent).toHaveLength(2);
   const quiet=q.sent[1];expect(quiet.voices).toBe(0);expect(quiet.peak).toBe(0);expect(quiet.limited).toBeGreaterThan(0);
   qsend(reset==="panic"?{type:"panic"}:{type:"configure",settings});
   expect(q.engine.effects.clipped).toBe(0);
   qrender(32);expect(q.sent).toHaveLength(2); // unacknowledged quiet report
   qsend({type:"status-ack",frames:q.sent[0].frames});
   qrender(16);expect(q.sent).toHaveLength(2); // stale acknowledgment
   qack();qrender(1);expect(q.sent).toHaveLength(3);
   const cleared=q.sent[2];expect(cleared.limited).toBe(0);expect(cleared.voices).toBe(0);
   expect(cleared.peak).toBe(0);expect(cleared.audible).toBe(quiet.audible);
   expect(cleared.clipped).toBe(quiet.clipped);expect(cleared.frames-quiet.frames).toBeGreaterThanOrEqual(2048);
   expect(q.records[2]).toBe(q.records[0]);expect(quiet.limited).toBeGreaterThan(0); // previous clone is immutable
   qrender(64);expect(q.sent).toHaveLength(3); // at most one outstanding reset
   qack();qrender(64);expect(q.sent).toHaveLength(3); // stable idle resumes
   expect(left.every(x=>x===0)&&right.every(x=>x===0)).toBe(true);
  }

  // A ping-pong voice stores an unfolded phase. Visual telemetry must report
  // the reflected fractional source position, using the selected bank index.
  {
   const q=new Processor(),qsend=m=>q.port.onmessage({data:m});
   const qrender=n=>{for(let i=0;i<n;i++)expect(q.process([],outputs)).toBe(true);};
   const qack=()=>qsend({type:"status-ack",frames:q.sent.at(-1).frames});
   const source={name:"original fractional preview fixture",rate:8000,channels:1,pcm:Int16Array.from({length:16},(_,i)=>i*1000),root:60,fine:0,loop:{mode:"pingpong",start:1,end:6}};
   qsend({type:"bank",samples:[sample,source]});qsend({type:"on",slot:3,note:60,sample:1});
   qrender(1);expect(q.sent).toHaveLength(1);
   const first=q.sent[0];expect(first.previewSample).toBe(1);
   // 128*(8000/48000)=21+1/3; phase relative to start is 4+1/3
   // modulo eight, hence the reflected position is 1+(8-(4+1/3)).
   expect(first.previewPosition).toBeCloseTo(14/3,10);
   expect(q.engine.live.voices[3].pos).toBeCloseTo(16/3,10);
   qrender(64);expect(q.sent).toHaveLength(1);expect(first.previewPosition).toBeCloseTo(14/3,10);
   qack();qrender(1);expect(q.sent).toHaveLength(2);expect(q.sent[1].previewSample).toBe(1);
   expect(q.sent[1].previewPosition).toBeGreaterThanOrEqual(1);expect(q.sent[1].previewPosition).toBeLessThanOrEqual(5);
   expect(q.sent[1].frames-first.frames).toBeGreaterThanOrEqual(2048);expect(q.records[1]).toBe(q.records[0]);
   qsend({type:"panic"});qrender(16);expect(q.sent).toHaveLength(2); // preserve pending report
   qack();qrender(1);expect(q.sent).toHaveLength(3);
   expect(q.sent[2].previewSample).toBe(-1);expect(q.sent[2].previewPosition).toBe(0);expect(q.sent[2].voices).toBe(0);
   qrender(64);expect(q.sent).toHaveLength(3);qack();qrender(64);expect(q.sent).toHaveLength(3);
  }
 }finally{
  for(const key of ["AudioWorkletProcessor","sampleRate","registerProcessor"]){
   if(saved[key])Object.defineProperty(globalThis,key,saved[key]);else delete globalThis[key];
  }
 }
});
