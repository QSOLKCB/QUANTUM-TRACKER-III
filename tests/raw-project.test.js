import {test,expect} from 'bun:test';
import {blank,serialize,deserialize,validate,MAX_BANK} from '../src/model.js';
import {Engine} from '../src/engine.js';
const fixture=()=>({name:'loop',rate:48000,channels:1,pcm:Int16Array.from([0,4096,8192,12288]),root:60,fine:0});
test('v1 migration preserves PCM, deterministic v2 roundtrip retains bytes and provenance',()=>{
 const legacy={schema:'qt.project.v1',title:'legacy',bpm:125,speed:6,orders:[0],patterns:blank().patterns,samples:[{name:'x',rate:8000,channels:1,pcm:'AID/fw=='}]};
 const p=deserialize(JSON.stringify(legacy));expect([...p.samples[0].pcm]).toEqual([-32768,32767]);
 p.samples[0]={...p.samples[0],source:Uint8Array.of(0,127,255),original:p.samples[0].pcm.slice(),loop:{mode:'forward',start:0,end:2},root:42,fine:-25,edits:[{op:'reverse',start:0,end:2}]};
 const a=serialize(p);expect(serialize(deserialize(a))).toBe(a);expect([...deserialize(a).samples[0].source]).toEqual([0,127,255]);
 for(const schema of ['qt.project.v0','qt.project.v3',null])expect(()=>deserialize(JSON.stringify({...legacy,schema}))).toThrow();
});
test('project rejects aggregate assets and invalid loop/tuning without changing input',()=>{
 const p=blank();p.samples=[fixture()];const before=serialize(p);
 for(const patch of [{root:120},{fine:NaN},{loop:{mode:'forward',start:2,end:3}},{loop:{mode:'pingpong',start:0,end:5}}])expect(()=>validate({...p,samples:[{...fixture(),...patch}]})).toThrow();
 expect(serialize(p)).toBe(before);
 const encoded=JSON.parse(before);encoded.samples=Array(16).fill({...encoded.samples[0],pcm:'AAAA'.repeat(MAX_BANK/4)});expect(()=>deserialize(JSON.stringify(encoded))).toThrow();
});
function render(sample,note=60){const e=new Engine(48000),l=new Float32Array(32),r=new Float32Array(32);e.setBank([sample]);e.on(0,note,0);e.render(l,r);return {e,l,r};}
test('forward loop halfopen endpoint, seam interpolation, large overshoot and noteoff',()=>{
 const s={...fixture(),loop:{mode:'forward',start:1,end:4}};const {e,l}=render(s);
 for(let i=16;i<32;i++)expect(l[i]).toBeCloseTo([4096,8192,12288][(i-1)%3]/32768*.12,7);
 const half=render({...s,rate:24000}).l;expect(half[19]).toBeCloseTo((12288+4096)/2/32768*.12,7);
 const fast=render({...s,rate:96000},119).l;expect(fast.every(Number.isFinite)).toBe(true);
 e.off(0);e.render(new Float32Array(64),new Float32Array(64));expect(e.live.active).toBe(0);
});
test('pingpong reflects at frame centers without repeated endpoints',()=>{
 const {l}=render({...fixture(),loop:{mode:'pingpong',start:1,end:4}});
 for(let i=16;i<32;i++)expect(l[i]).toBeCloseTo([4096,8192,12288,8192][(i-1)%4]/32768*.12,7);
 const tuned=render({...fixture(),root:72,loop:{mode:'forward',start:0,end:4}},72).l;
 const normal=render({...fixture(),loop:{mode:'forward',start:0,end:4}}).l;expect(tuned).toEqual(normal);
});

test('original RAW decoding receipt survives reinterpretation, edits and portable roundtrip',async()=>{
 const {rawPCM,editSample}=await import('../src/raw-forge.js');
 const source=Uint8Array.of(0,64,128,255,1,2,3,4);
 const first=rawPCM(source,'original',{format:'u8',rate:8000,channels:1});
 const receipt={schema:'qt.source-decoding.v1',kind:'raw',...first.interpretation};
 const initial={...first,source,original:first.pcm.slice(),originalInterpretation:receipt,edits:[]};
 const options={format:'s16',endian:'be',rate:16000,channels:2};
 const revised=rawPCM(source,'original',options);
 const edited=editSample({...initial,...revised,edits:[{op:'reinterpret',options}]},'reverse');
 const p=blank();p.samples=[edited];const saved=serialize(p),loaded=deserialize(saved).samples[0];
 expect(loaded.rate).toBe(16000);expect(loaded.channels).toBe(2);
 expect(loaded.originalInterpretation).toEqual(receipt);expect(loaded.originalInterpretation.rate).toBe(8000);expect(loaded.originalInterpretation.channels).toBe(1);
 expect(loaded.original).toEqual(initial.original);expect(initial.originalInterpretation).toEqual(receipt);
 expect(serialize(deserialize(saved))).toBe(saved);
});
test('WAV import records its original PCM layout and legacy v2 receipt absence remains explicit',async()=>{
 const {wav}=await import('../src/samples.js');
 const b=new ArrayBuffer(48),v=new DataView(b);const tag=(at,s)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i));};
 tag(0,'RIFF');v.setUint32(4,40,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,4,true);v.setInt16(44,-32768,true);v.setInt16(46,32767,true);
 const decoded=wav(b,'wav'),p=blank();p.samples=[{...decoded,source:new Uint8Array(b),original:decoded.pcm.slice(),originalInterpretation:{schema:'qt.source-decoding.v1',kind:'wav',...decoded.interpretation}}];
 const saved=JSON.parse(serialize(p)),receipt=saved.samples[0].originalInterpretation;
 expect(receipt).toEqual({schema:'qt.source-decoding.v1',kind:'wav',format:'s16',endian:'le',rate:16000,channels:1,offset:44,stride:2,frames:2,trailingBytes:0,nonfinite:0});
 expect(deserialize(JSON.stringify(saved)).samples[0].originalInterpretation).toEqual(receipt);
 delete saved.samples[0].originalInterpretation;
 const legacy=deserialize(JSON.stringify(saved));expect(legacy.samples[0].originalInterpretation).toBeUndefined();
 expect(JSON.parse(serialize(legacy)).samples[0].originalInterpretation).toBeUndefined();
});
test('original decoding receipt is bounded and rejects invalid dimensions, versions and source ranges',async()=>{
 const {rawDemos}=await import('../src/raw-forge.js');const s=rawDemos()[0],p=blank();p.samples=[s];const before=serialize(p);
 for(const patch of [{schema:'qt.source-decoding.v2'},{kind:'python'},{rate:0},{channels:3},{frames:1},{format:'f64'},{offset:-1},{stride:0},{offset:s.source.length},{nonfinite:-1},{extra:'x'.repeat(2048)}]){
  expect(()=>validate({...p,samples:[{...s,originalInterpretation:{...s.originalInterpretation,...patch}}]})).toThrow();
 }
 expect(()=>validate({...p,samples:[{...s,original:undefined}]})).toThrow();
 expect(()=>validate({...p,samples:[{...s,source:undefined}]})).toThrow();
 expect(serialize(p)).toBe(before);
});
