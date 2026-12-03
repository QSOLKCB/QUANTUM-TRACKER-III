import {test,expect} from "bun:test";
import {blank,demo,appendSample,validate,compile,serialize,deserialize,keyNote,emptyPattern,KEYS,ROWS,MAX_PCM} from "../src/model.js";
import {raw8,wav} from "../src/samples.js";
import {Engine,renderWav} from "../src/engine.js";
test("physical key mapping spans exactly two octaves and bounds",()=>{
 expect(KEYS.map(k=>keyNote(k,4))).toEqual(Array.from({length:24},(_,i)=>60+i));
 expect(keyNote("KeyU",7)).toBe(119);expect(keyNote("KeyA",4)).toBeNull();expect(keyNote("KeyZ",8)).toBeNull();
});
test("raw interpretation, arbitrary text and bounds",()=>{
 const b=Uint8Array.of(0,127,128,255).buffer;
 expect([...raw8(b,"test").pcm]).toEqual([-32768,-256,0,32512]);
 expect([...raw8(b,"test",true).pcm]).toEqual([0,32512,-32768,-256]);
 expect(()=>raw8(new ArrayBuffer(0),"x")).toThrow();expect(()=>raw8(new ArrayBuffer(MAX_PCM/2+1),"x")).toThrow();
 expect(()=>raw8(b,"x",false,0)).toThrow();
});
function toneProject(){const p=blank();p.samples=[{name:"fixture",rate:48000,channels:1,pcm:new Int16Array(10000).fill(16384)}];p.patterns[0][0][0]=[60,0];p.patterns[0][1][0]=[-1,0];return p;}
test("project roundtrip preserves PCM and cells; reject malformed references",()=>{
 const p=demo(),s=serialize(p);expect(serialize(deserialize(s))).toBe(s);
 const bad=JSON.parse(s);bad.patterns[0][0][0]=[60,99];expect(()=>deserialize(JSON.stringify(bad))).toThrow();
 bad.patterns[0][0][0]=null;bad.samples[0].pcm="AB==";expect(()=>deserialize(JSON.stringify(bad))).toThrow();
 expect(()=>deserialize('{"schema":"other"}')).toThrow();
 expect(()=>appendSample(blank(),{name:"bad",rate:1,channels:1,pcm:new Int16Array(1)})).toThrow();
});
test("order sequence, rational row positions and stable channel ordering",()=>{
 const p=toneProject();p.patterns.push(emptyPattern());p.patterns[1][0][3]=[62,0];p.orders=[1,0,1];p.bpm=127;
 const plan=compile(p,48000);expect(plan.events.map(e=>[e.at,e.c,e.note])).toEqual([[0,3,62],[Math.floor(32*48000*6*5/254),0,60],[Math.floor(33*48000*6*5/254),0,-1],[Math.floor(64*48000*6*5/254),3,62]]);
 expect(plan.length).toBe(Math.floor(96*48000*6*5/254));p.orders=Array(16).fill(0);p.bpm=32;p.speed=12;expect(()=>validate(p)).toThrow();
});
test("live polyphony, note release and panic",()=>{
 const e=new Engine(48000),p=toneProject(),l=new Float32Array(128),r=new Float32Array(128);e.setBank(p.samples);e.on(0,60,0);e.on(1,67,0);e.render(l,r);
 expect(e.live.active).toBe(2);expect(l[100]).toBeCloseTo(.12,5);
 e.off(0);e.render(l,r);expect(e.live.active).toBe(1);expect(l[100]).toBeCloseTo(.06,5);
 e.panic();e.render(l,r);expect(l.every(x=>x===0)).toBe(true);
});
test("live and offline use same engine; WAV header and samples",()=>{
 const p=toneProject(),a=renderWav(p),b=renderWav(p);expect(new Uint8Array(a.buffer)).toEqual(new Uint8Array(b.buffer));
 const v=new DataView(a.buffer);expect(v.getUint32(24,true)).toBe(48000);expect(v.getUint32(40,true)).toBe(a.frames*4);
 expect(v.getInt16(44+100*4,true)).toBe(1966);expect(v.getInt16(44+(5760+100)*4,true)).toBe(0);
 const e=new Engine(48000);e.setBank(p.samples);e.start(compile(p,48000));const l=new Float32Array(128),r=new Float32Array(128);e.render(l,r);expect(Math.round(l[100]*32767)).toBe(v.getInt16(44+400,true));
 expect(a.clipped).toBe(0);
});
test("WAV PCM parsing and truncation",()=>{
 const p=toneProject();p.bpm=255;p.speed=1;const b=renderWav(p).buffer,s=wav(b,"render");
 expect(s.channels).toBe(2);expect(s.rate).toBe(48000);expect(s.pcm[200]).toBe(1966);
 expect(()=>wav(b.slice(0,b.byteLength-1),"bad")).toThrow();const copy=b.slice(0);new DataView(copy).setUint16(20,3,true);expect(()=>wav(copy,"float")).toThrow();
});

test("stereo PCM 8-bit, odd chunk padding, invalid align",()=>{
 const b=new ArrayBuffer(58),v=new DataView(b);const tag=(at,s)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i));};
 tag(0,"RIFF");v.setUint32(4,50,true);tag(8,"WAVE");tag(12,"JUNK");v.setUint32(16,1,true);tag(22,"fmt ");v.setUint32(26,16,true);v.setUint16(30,1,true);v.setUint16(32,2,true);v.setUint32(34,8000,true);v.setUint32(38,16000,true);v.setUint16(42,2,true);v.setUint16(44,8,true);tag(46,"data");v.setUint32(50,4,true);new Uint8Array(b).set([0,128,255,64],54);
 expect([...wav(b,"stereo").pcm]).toEqual([-32768,0,32512,-16384]);v.setUint16(42,1,true);expect(()=>wav(b,"bad")).toThrow();
});
test("sample bank bound and sample references",()=>{
 const p=blank();p.samples=Array.from({length:4},(_,i)=>({name:String(i),rate:48000,channels:1,pcm:new Int16Array(MAX_PCM/2)}));
 expect(validate(p)).toBe(p);expect(()=>appendSample(p,{name:"too much",rate:48000,channels:1,pcm:new Int16Array(1)})).toThrow();
});
