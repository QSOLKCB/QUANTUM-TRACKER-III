import {test,expect} from 'bun:test';
import reference from './fixtures/quantum-reference.json';
import {GENERATOR_SCHEMA,GENERATOR_PRESETS,validateGenerator,generateInstrument,qutritTrajectory,quantumWalk,normalizeTrajectory,mapTrajectory,e8Roots,ternaryForward,ternaryInverse} from '../src/quantum.js';
const descriptor=(engine,parameters={})=>({schema:GENERATOR_SCHEMA,engine,version:1,rate:8000,duration:.25,parameters});

test('qutrit Cayley evolution converges to independent matrix exponential without normalization',()=>{
 const p=reference.qutrit.parameters;
 const errors=[];
 for(const steps of [64,128,256,4096]){
  const actual=qutritTrajectory(p,1,steps,9).states;
  let error=0;
  for(let i=0;i<actual.length;i++){
   expect(Math.abs(actual[i].norm-1)).toBeLessThan(2e-12);
   for(let k=0;k<3;k++)for(let c=0;c<2;c++)error=Math.max(error,Math.abs(actual[i].amplitudes[k][c]-reference.qutrit.states[i].amplitudes[k][c]));
  }
  errors.push(error);
 }
 expect(errors[0]/errors[1]).toBeGreaterThan(3.9);expect(errors[1]/errors[2]).toBeGreaterThan(3.9);expect(errors.at(-1)).toBeLessThan(2e-8);
});

test('zero Hamiltonian holds every admitted normalized initial state and preserves relative phase',()=>{
 for(const initial of ['zero','one','two','equal','phase']){
  const states=qutritTrajectory({initial,g01:0,g12:0,g02:0,d0:0,d1:0,d2:0},1,16,3).states;
  expect(states[2].amplitudes).toEqual(states[0].amplitudes);expect(states[2].norm).toBeCloseTo(1,14);
 }
 const transfer=qutritTrajectory({g01:1,g12:0,g02:0,initial:'zero'},Math.PI/2,8192,2).states[1];
 expect(transfer.populations[1]).toBeCloseTo(1,10);expect(Math.abs(transfer.amplitudes[1][1]+1)).toBeLessThan(1e-10);
});

test('coined periodic walk matches independent dense complex matrix at every small step',()=>{
 for(const state of reference.walk.states){
  const actual=quantumWalk({sites:7,steps:state.step,initialCoin:'balanced'});
  expect(Math.abs(actual.norm-1)).toBeLessThan(1e-13);
  for(let i=0;i<actual.probabilities.length;i++)expect(Math.abs(actual.probabilities[i]-state.probabilities[i])).toBeLessThan(1e-13);
  for(let i=0;i<state.amplitudes.length;i++)for(let c=0;c<2;c++)expect(Math.abs(actual.amplitudes[2*i+c]-state.amplitudes[i][c])).toBeLessThan(1e-13);
 }
 const one=quantumWalk({sites:3,steps:1,initialCoin:'zero'});
 expect([...one.probabilities]).toEqual([.5000000000000001,0,.5000000000000001]);
 expect(Math.abs(quantumWalk({sites:63,steps:256}).norm-1)).toBeLessThan(1e-12);
});

test('generator admission rejects malformed/nonfinite/resource excessive descriptors',()=>{
 for(const patch of [{schema:'future'},{version:2},{engine:'eval'},{rate:Infinity},{rate:7999},{duration:5},{duration:0},{seed:-1},{parameters:{f:NaN}},{parameters:{amplitude:1}},{parameters:{unknown:1}}])
  expect(()=>validateGenerator({...descriptor('torus'),...patch})).toThrow();
 for(const p of [{ratio:0},{oscillators:5},{phase1:Infinity},{depth:-1}])expect(()=>validateGenerator(descriptor('torus',p))).toThrow();
 expect(()=>validateGenerator(descriptor('qutrit',{g01:21}))).toThrow();
 for(const p of [{sites:64},{sites:4},{steps:257},{initialCoin:'random'}])expect(()=>quantumWalk(p)).toThrow();
 for(const series of [[],[1],[0,NaN],[0,Infinity],[0,1e13],Array(4097).fill(0)])expect(()=>normalizeTrajectory(series)).toThrow();
 expect(()=>qutritTrajectory({},1,65537)).toThrow();
});

test('all engines produce finite playable stereo samples with deterministic receipts and bounded visual state',async()=>{
 for(const preset of GENERATOR_PRESETS){
  const d={...preset.descriptor,rate:8000,duration:.25};
  const a=await generateInstrument(d),b=await generateInstrument(d);
  expect(a.sample.pcm).toEqual(b.sample.pcm);expect(a.receipt.pcmSHA256).toBe(b.receipt.pcmSHA256);
  expect(a.sample.pcm.length).toBe(4000);expect(a.sample.pcm.some(x=>x!==0)).toBe(true);
  expect(a.sample.pcm[0]).toBe(0);expect(a.sample.pcm.at(-1)).toBe(0);
  expect(a.visual.points.length).toBeLessThanOrEqual(129);expect(a.receipt.maxNormError).toBeLessThan(1e-8);
  expect(a.sample.generator.descriptor.schema).toBe(GENERATOR_SCHEMA);
 }
});

test('TORUS zero depth has independently specified sine values and stereo-off identity',async()=>{
 const {sample}=await generateInstrument(descriptor('torus',{f:100,ratio:Math.PI,depth:0,stereo:false,attack:0,release:0,amplitude:.5}));
 for(let n=0;n<100;n++){
  const expected=Math.round(Math.sin(2*Math.PI*100*n/8000)*.5*32767);
  expect(Math.abs(sample.pcm[n*2]-expected)).toBeLessThanOrEqual(1);expect(sample.pcm[n*2+1]).toBe(sample.pcm[n*2]);
 }
});

test('trajectory normalization, constant policy and all bounded musical target mappings',async()=>{
 expect([...normalizeTrajectory([-2,0,2])]).toEqual([0,.5,1]);expect([...normalizeTrajectory([9,9])]).toEqual([.5,.5]);
 expect([...mapTrajectory([0,1],'pitch',1,220)]).toEqual([110,440]);
 expect([...mapTrajectory([0,1],'pan',1)]).toEqual([-1,1]);
 for(const target of ['pitch','amplitude','cutoff','pan','phase','grain','rhythm']){
  const rendered=await generateInstrument(descriptor('trajectory',{target,depth:1,series:[0,1,.5,0]}));
  expect(rendered.sample.pcm.some(x=>x!==0)).toBe(true);expect(rendered.visual.points.every(p=>Number.isFinite(p.value))).toBe(true);
 }
});

test('E8 preparation matches independent product enumeration and exact root identities',()=>{
 const roots=e8Roots(),sorted=roots.map(x=>JSON.stringify(x)).sort(),expected=reference.e8.map(x=>JSON.stringify(x)).sort();
 expect(sorted).toEqual(expected);expect(roots).toHaveLength(240);expect(new Set(sorted).size).toBe(240);
 expect(roots.filter(r=>r.some(x=>Math.abs(x)===1))).toHaveLength(112);
 for(const root of roots)expect(root.reduce((sum,x)=>sum+x*x,0)).toBe(2);
});

test('ternary preparation exhaustively proves 99-entry bijection and rejects invalid domains',()=>{
 const seen=new Set();for(const {m,q,note} of reference.ternary){expect(ternaryForward(m,q)).toBe(note);expect(ternaryInverse(note)).toEqual({m,q});seen.add(note);}
 expect(seen.size).toBe(99);expect(Math.min(...seen)).toBe(14);expect(Math.max(...seen)).toBe(112);
 for(const [m,q] of [[-1,0],[33,0],[0,-1],[0,3],[.5,0],[NaN,0]])expect(()=>ternaryForward(m,q)).toThrow();
 for(const n of [13,113,14.5,Infinity,NaN])expect(()=>ternaryInverse(n)).toThrow();
});
