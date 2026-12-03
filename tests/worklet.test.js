import {test,expect} from "bun:test";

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
 }finally{
  for(const key of ["AudioWorkletProcessor","sampleRate","registerProcessor"]){
   if(saved[key])Object.defineProperty(globalThis,key,saved[key]);else delete globalThis[key];
  }
 }
});
