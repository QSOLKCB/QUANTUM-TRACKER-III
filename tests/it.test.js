import {test,expect} from "bun:test";
import {importIT,exportIT,MAX_IT_FILE,IT_PLAYBACK} from "../src/it.js";
import {blank,emptyPattern,compile,MAX_PCM} from "../src/model.js";

// Hand-authored independent layout fixture: does not call the exporter.
function fixture({bits=16,signed=true,channels=1,data=[-32768,0,32767],packed=null,rows=32}={}){
 packed??=[129,3,60,1,0,129,48,0,1,0,129,1,255,0,...Array(28).fill(0)];
 const header=202,pattern=282,pcmStart=pattern+8+packed.length;
 const frames=data.length/channels,width=bits/8;
 const b=new ArrayBuffer(pcmStart+frames*channels*width),v=new DataView(b),u=new Uint8Array(b);
 const str=(at,s)=>u.set([...s].map(c=>c.charCodeAt(0)),at),word=(at,n)=>v.setUint16(at,n,true),long=(at,n)=>v.setUint32(at,n,true);
 str(0,"IMPM");str(4,"Original fixture");word(32,2);word(36,1);word(38,1);word(40,0x0214);word(42,0x0214);word(44,9);
 u[48]=128;u[49]=48;u[50]=6;u[51]=125;u[52]=128;
 for(let c=0;c<64;c++){u[64+c]=c<4?32:160;u[128+c]=64;}
 u[192]=0;u[193]=255;long(194,header);long(198,pattern);
 str(header,"IMPS");str(header+20,"PCM fixture");u[header+17]=64;u[header+18]=1|(bits===16?2:0)|(channels===2?4:0);u[header+19]=64;
 u[header+46]=Number(signed);u[header+47]=32;long(header+48,frames);long(header+60,22050);long(header+72,pcmStart);
 word(pattern,packed.length);word(pattern+2,rows);u.set(packed,pattern+8);
 for(let c=0;c<channels;c++)for(let i=0;i<frames;i++){
  const value=data[i*channels+c],at=pcmStart+(c*frames+i)*width;
  if(bits===8)u[at]=signed?value&255:value+128;
  else if(signed)v.setInt16(at,value,true);else v.setUint16(at,value+32768,true);
 }
 return b;
}
function change(b,at,value,width=1){const out=b.slice(0),v=new DataView(out);if(width===1)v.setUint8(at,value);else if(width===2)v.setUint16(at,value,true);else v.setUint32(at,value,true);return out;}
function semantic(p){return {title:p.title,bpm:p.bpm,speed:p.speed,playback:p.playback,patterns:p.patterns,orders:p.orders,
 samples:p.samples.map(s=>({name:s.name,rate:s.rate,channels:s.channels,root:s.root,fine:s.fine,loop:s.loop,pcm:[...s.pcm]}))};}
for(const bits of [8,16])for(const signed of [false,true])for(const channels of [1,2])test(`IT ${signed?"signed":"unsigned"} ${bits}-bit ${channels} channel split-plane PCM`,()=>{
 const data=bits===8?[-128,-1,0,127]:[-32768,-1,0,32767];
 const {project}=importIT(fixture({bits,signed,channels,data}));
 expect([...project.samples[0].pcm]).toEqual(data.map(x=>bits===8?x*256:x));
 expect(project.samples[0].channels).toBe(channels);
 expect(semantic(importIT(exportIT(project).buffer).project)).toEqual(semantic(project));
});
test("packed masks, field reuse, note-off and direct C5Speed pitch mapping",()=>{
 const {project,report}=importIT(fixture());
 expect(project.patterns[0].slice(0,4).map(r=>r[0])).toEqual([[60,0],[60,0],[60,0],[-1,0]]);
 expect(project.samples[0].rate).toBe(22050);expect(project.samples[0].root).toBe(60);
 expect(project.playback).toBe(IT_PLAYBACK);expect(report.fields[3].note).toBe(255);
 expect(report.nativePCMEquivalence).toBe(false);
 expect(compile(project,48000).events.map(e=>e.at)).toEqual([0,5760,11520,17280]);
});
test("stable export, multiple patterns/orders, explicit empty 32-row patterns",()=>{
 const p=importIT(fixture()).project;p.patterns.push(emptyPattern());p.orders=[0,1,0];
 const a=exportIT(p).buffer,b=exportIT(p).buffer;
 expect(new Uint8Array(a)).toEqual(new Uint8Array(b));
 expect(semantic(importIT(a).project)).toEqual(semantic(p));
 const empty=blank();empty.title="Empty";expect(importIT(exportIT(empty).buffer).project.samples).toHaveLength(0);
});
test("forward and ping-pong half-open loop pointers survive",()=>{
 const p=importIT(fixture({data:[0,1,2,3,4,5]})).project;
 for(const mode of ["forward","pingpong"]){p.samples[0].loop={mode,start:1,end:5};expect(importIT(exportIT(p).buffer).project.samples[0].loop).toEqual(p.samples[0].loop);}
});
test("root transposition folds only representable C5Speed, fine tuning rejects rounding",()=>{
 const p=importIT(fixture()).project;p.samples[0].root=48;
 expect(importIT(exportIT(p).buffer).project.samples[0].rate).toBe(44100);
 p.samples[0].fine=1;expect(()=>exportIT(p)).toThrow(/integer.*C5Speed/);
});
test("QT release, long/unencodable titles and unknown musical extensions are never discarded",()=>{
 const p=importIT(fixture()).project;delete p.playback;expect(()=>exportIT(p)).toThrow(/release notes/);
 p.playback=IT_PLAYBACK;p.title="x".repeat(26);expect(()=>exportIT(p)).toThrow(/25/);
 p.title="music ♫";expect(()=>exportIT(p)).toThrow(/ASCII/);
 p.title="Music";p.effects=[];expect(()=>exportIT(p)).toThrow(/not representable/);delete p.effects;
 p.samples[0].instrument={};expect(()=>exportIT(p)).toThrow(/not representable/);
});
test("volume and effect field representation accepts only explicit redundant defaults",()=>{
 const packed=[129,15,60,1,64,0,0,0,129,240,0,...Array(30).fill(0)];
 const {project,report}=importIT(fixture({packed}));
 expect(project.patterns[0][1][0]).toEqual([60,0]);expect(report.fields[1].volume).toBe(64);expect(report.fields[1].effect).toEqual([0,0]);
 expect(()=>importIT(fixture({packed:[129,7,60,1,63,0,...Array(31).fill(0)]}))).toThrow(/volume/);
 expect(()=>importIT(fixture({packed:[129,11,60,1,1,6,0,...Array(31).fill(0)]}))).toThrow(/effect commands/);
 expect(()=>importIT(fixture({packed:[129,11,60,1,20,125,0,...Array(31).fill(0)]}))).toThrow(/effect commands/);
});
test("unsupported note semantics and implicit sample memory fail explicitly",()=>{
 for(const note of [120,246,253,254])expect(()=>importIT(fixture({packed:[129,1,note,0,...Array(31).fill(0)]}))).toThrow(/special notes/);
 expect(()=>importIT(fixture({packed:[129,1,60,0,...Array(31).fill(0)]}))).toThrow(/explicit valid sample/);
 expect(()=>importIT(fixture({packed:[129,2,1,0,...Array(31).fill(0)]}))).toThrow(/sample-memory/);
});
test("packed malformed masks, duplicates, truncation, extra rows and channel overflow",()=>{
 const bad=[
  [129,16,0,...Array(31).fill(0)], // reuse before definition
  [129,17,60,0,...Array(31).fill(0)], // literal + reuse
  [1,0,...Array(31).fill(0)], // mask memory undefined
  [193,3,60,1,0,...Array(31).fill(0)], // channel alias, not canonical 1..64
  [133,3,60,1,0,...Array(31).fill(0)], // fifth channel
  [129,3,60,1,129,3,61,1,0,...Array(31).fill(0)], // duplicate cell
  [...Array(31).fill(0),129], // truncated mask
  [...Array(33).fill(0)] // extra row
 ];
 for(const packed of bad)expect(()=>importIT(fixture({packed}))).toThrow(/IT:/);
 expect(()=>importIT(fixture({rows:64}))).toThrow(/never truncated/);
 expect(()=>importIT(change(fixture(),198,0,4))).toThrow(/implicit empty 64-row/);
});
test("header flags, modes, volume/pan, compressed and unsupported sample fields reject",()=>{
 const cases=[[34,1,2],[44,13,2],[44,0,2],[44,17,2],[46,1,2],[48,127],[49,64],[52,64],[64,0],[128,32],
  [202+18,11],[202+18,35],[202+46,4],[202+47,128],[202+19,32],[202+17,32],[202+76,1],[202+60,7999,4],[40,0x0200,2]];
 for(const [at,value,width] of cases){const b=fixture({channels:2,data:[0,0,1,1]});expect(()=>importIT(change(b,at,value,width??1))).toThrow(/IT:/);}
});
test("all proper file prefixes are rejected without touching source bytes",()=>{
 const b=fixture(),before=new Uint8Array(b.slice(0));
 for(let n=0;n<b.byteLength;n++)expect(()=>importIT(b.slice(0,n))).toThrow();
 expect(new Uint8Array(b)).toEqual(before);
});
test("overlapping regions, wild pointers, unknown extensions and resource counts fail",()=>{
 const b=fixture();
 for(const [at,n] of [[194,0],[194,0xffffffff],[198,202],[202+72,202],[202+72,0xffffffff]])expect(()=>importIT(change(b,at,n,4))).toThrow();
 expect(()=>importIT(change(b,32,65535,2))).toThrow(/count/);
 expect(()=>importIT(change(b,36,17,2))).toThrow(/count/);
 expect(()=>importIT(change(b,202+48,MAX_PCM,4))).toThrow(/decoded size/);
 expect(()=>importIT(new ArrayBuffer(MAX_IT_FILE+1))).toThrow(/size/);
 const tail=new Uint8Array(b.byteLength+4);tail.set(new Uint8Array(b));tail.set([77,80,84,88],b.byteLength);
 expect(()=>importIT(tail.buffer)).toThrow(/trailing extension/);
});
test("bad loops, bad order list and bank rejection preserve caller project",()=>{
 const b=fixture(),p=importIT(b).project,before=semantic(p);
 let bad=change(b,202+18,19);bad=change(bad,202+52,1,4);bad=change(bad,202+56,2,4);
 expect(()=>importIT(bad)).toThrow(/loop bounds/);
 for(const value of [1,254,255])expect(()=>importIT(change(b,192,value))).toThrow(/order/);
 expect(()=>importIT(change(b,193,0))).toThrow(/terminator/);
 expect(semantic(p)).toEqual(before);
});
test("full-bank export succeeds at bounds and oversized aggregate rejects before output",()=>{
 const p=blank();p.samples=Array.from({length:4},(_,i)=>({name:`S${i}`,rate:48000,channels:1,pcm:new Int16Array(MAX_PCM/2)}));
 const b=exportIT(p).buffer;expect(importIT(b).project.samples).toHaveLength(4);
 p.samples.push({name:"extra",rate:48000,channels:1,pcm:Int16Array.of(0)});expect(()=>exportIT(p)).toThrow(/bank/);
});

test("independent Python fixture expectations and malformed fixture corpus",async()=>{
 const path=new URL("./fixtures/it/reference.json",import.meta.url),manifest=await Bun.file(path).json();
 for(const [name,reference] of Object.entries(manifest.cases)){
  const bytes=await Bun.file(new URL(`./fixtures/it/${name}`,import.meta.url)).arrayBuffer();
  const sha=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  expect(sha).toBe(reference.sha256);
  if(reference.reject){expect(()=>importIT(bytes)).toThrow();continue;}
  const p=importIT(bytes).project,e=reference.expected;
  expect(p.title).toBe(e.title);expect(p.speed).toBe(e.speed);expect(p.bpm).toBe(e.tempo);expect(p.orders).toEqual(e.orders);
  expect(p.patterns.map(pattern=>pattern.flatMap((row,r)=>row.flatMap((cell,c)=>cell===null?[]:[[r,c,cell[0]===-1?255:cell[0],cell[0]===-1?null:cell[1]+1]])))).toEqual(e.patterns);
  for(let i=0;i<p.samples.length;i++){
   const s=p.samples[i],expected=e.samples[i],pcm=new Uint8Array(s.pcm.byteLength),view=new DataView(pcm.buffer);
   for(let j=0;j<s.pcm.length;j++)view.setInt16(2*j,s.pcm[j],true);
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",pcm)),x=>x.toString(16).padStart(2,"0")).join("");
   expect(hash).toBe(expected.pcm16leSha256);expect(s.loop).toEqual(expected.loop);expect(s.rate).toBe(expected.c5Speed);expect(s.channels).toBe(expected.channels);
  }
  expect(semantic(importIT(exportIT(p).buffer).project)).toEqual(semantic(p));
 }
});
