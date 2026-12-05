import {test,expect} from 'bun:test';
import {GENERATOR_SCHEMA,validateGenerator,generateInstrument,qutritTrajectory,quantumWalk,normalizeTrajectory} from '../src/quantum.js';
import {blank,serialize,deserialize} from '../src/model.js';
import {editSample} from '../src/raw-forge.js';

const descriptor=(engine,parameters={})=>({schema:GENERATOR_SCHEMA,engine,version:1,rate:8000,duration:.02,parameters:{attack:0,release:0,...parameters}});
function inner(a,b){let re=0,im=0;for(let k=0;k<3;k++){re+=a[k][0]*b[k][0]+a[k][1]*b[k][1];im+=a[k][0]*b[k][1]-a[k][1]*b[k][0];}return [re,im];}
function energy(s,h){const product=h.map(row=>[row.reduce((v,x,k)=>v+x*s[k][0],0),row.reduce((v,x,k)=>v+x*s[k][1],0)]);return inner(s,product);}

test('Cayley propagation preserves complex inner products and Hamiltonian expectation at extreme coefficients',()=>{
 for(const p of [
  {g01:20,g12:-20,g02:20,d0:20,d1:-20,d2:20},
  {g01:-20,g12:20,g02:-20,d0:-20,d1:20,d2:-20},
  {g01:20,g12:20,g02:20,d0:20,d1:20,d2:20},
  {g01:.1,g12:-.7,g02:1.5,d0:-3,d1:2,d2:4}
 ]){
  const h=[[p.d0,p.g01,p.g02],[p.g01,p.d1,p.g12],[p.g02,p.g12,p.d2]];
  const columns=['zero','one','two'].map(initial=>qutritTrajectory({...p,initial},4,64,2).states.at(-1).amplitudes);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){const [re,im]=inner(columns[i],columns[j]);expect(Math.abs(re-(i===j?1:0))).toBeLessThan(2e-12);expect(Math.abs(im)).toBeLessThan(2e-12);}
  for(const initial of ['equal','phase']){
   const states=qutritTrajectory({...p,initial},4,256,17).states,e0=energy(states[0].amplitudes,h)[0];
   for(const s of states){const [re,im]=energy(s.amplitudes,h);expect(Math.abs(re-e0)).toBeLessThan(2e-10);expect(Math.abs(im)).toBeLessThan(2e-12);}
  }
 }
});

test('diagonal Hamiltonian follows its independently specified rational-step eigenphases',()=>{
 const d=[-20,.25,20],steps=1024,duration=4,dt=duration/steps;
 const p={g01:0,g12:0,g02:0,d0:d[0],d1:d[1],d2:d[2],initial:'phase'};
 const states=qutritTrajectory(p,duration,steps,2).states,initial=states[0].amplitudes,actual=states[1].amplitudes;
 for(let k=0;k<3;k++){
  // Scalar Cayley eigenvalue (1-iλdt/2)/(1+iλdt/2) has argument -2 atan(λdt/2).
  const angle=-2*steps*Math.atan(d[k]*dt/2),c=Math.cos(angle),s=Math.sin(angle);
  expect(Math.abs(actual[k][0]-(initial[k][0]*c-initial[k][1]*s))).toBeLessThan(2e-12);
  expect(Math.abs(actual[k][1]-(initial[k][0]*s+initial[k][1]*c))).toBeLessThan(2e-12);
 }
});

test('all admitted odd ring sizes preserve total probability at maximum walk depth and visual snapshots stay capped',()=>{
 for(let sites=3;sites<=63;sites+=2){
  const walk=quantumWalk({sites,steps:256,initialCoin:'balanced'});
  expect(Math.abs(walk.norm-1)).toBeLessThan(1e-12);expect(walk.amplitudes.length).toBe(sites*4);expect(walk.snapshots.length).toBeLessThanOrEqual(24);
  expect(walk.snapshots[0].step).toBe(0);expect(walk.snapshots.at(-1).step).toBe(256);
  for(const snapshot of walk.snapshots)expect(Math.abs(snapshot.probabilities.reduce((a,b)=>a+b,0)-1)).toBeLessThan(1e-12);
 }
 const twice=quantumWalk({sites:5,steps:2,initialCoin:'zero'});
 expect([...twice.probabilities].map(x=>Math.round(x*4))).toEqual([1,0,2,0,1]);
});

test('generator receipt hash independently matches canonical little-endian PCM and remains original after an edit',async()=>{
 const {sample,receipt}=await generateInstrument(descriptor('qutrit',{initial:'phase'}));
 const bytes=new Uint8Array(sample.pcm.length*2);
 for(let i=0;i<sample.pcm.length;i++){bytes[2*i]=sample.pcm[i]&255;bytes[2*i+1]=(sample.pcm[i]>>>8)&255;}
 const hash=new Bun.CryptoHasher('sha256').update(bytes).digest('hex');expect(receipt.pcmSHA256).toBe(hash);
 const source={...sample,original:sample.pcm.slice()},cropped=editSample(source,'crop',{start:20,end:80}),p=blank();p.samples=[cropped];
 const copy=deserialize(serialize(p)).samples[0];expect(copy.pcm).toEqual(cropped.pcm);expect(copy.original).toEqual(source.pcm);
 expect(copy.generator.receipt.pcmSHA256).toBe(hash);expect(copy.generator.receipt.frames).toBe(160);
});

test('maximum-length finite-double trajectory admits portable receipt before rendering and round-trips intact',async()=>{
 const series=Array.from({length:4096},(_,i)=>-1.2345678901234567e-300*(1+i/99991));
 const admitted=validateGenerator(descriptor('trajectory',{series}));expect(JSON.stringify(admitted).length).toBeGreaterThan(65536);
 const {sample}=await generateInstrument(admitted),p=blank();p.samples=[{...sample,original:sample.pcm.slice()}];
 const copy=deserialize(serialize(p));expect(copy.samples[0].generator.descriptor.parameters.series).toEqual(series);
 expect(copy.samples[0].pcm).toEqual(sample.pcm);expect(normalizeTrajectory(series).every(x=>Number.isFinite(x)&&x>=0&&x<=1)).toBe(true);
});

test('trajectory admission rejects non-numeric typed arrays, invalid view shapes and unknown executable fields',()=>{
 for(const series of [new DataView(new ArrayBuffer(8)),new BigInt64Array([1n,2n]),[0,'1'],[0,null],Array(3),[0,()=>1]])expect(()=>normalizeTrajectory(series)).toThrow();
 for(const patch of [{expression:'sin(t)'},{parameters:{attack:0,release:0,source:'eval'}},{rate:8000.5},{seed:2**32}])expect(()=>validateGenerator({...descriptor('torus'),...patch})).toThrow();
 for(const args of [[{},0,16,2],[{},1,0,2],[{},1,4,6],[{},1,65537,2],[{},1,256,258]])expect(()=>qutritTrajectory(...args)).toThrow();
});
