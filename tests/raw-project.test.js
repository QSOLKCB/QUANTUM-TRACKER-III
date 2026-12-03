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
