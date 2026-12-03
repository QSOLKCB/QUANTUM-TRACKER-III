// Original bounded benchmark. Run with Bun; no optimization is selected by this script.
import {Engine,renderWav} from '../src/engine.js';
import {blank,compile} from '../src/model.js';
import {defaultEffects} from '../src/signal.js';
import {cpus,platform,release} from 'node:os'; // Bun built-in compatibility, no Node runtime dependency.
const percentile=(xs,p)=>xs[Math.min(xs.length-1,Math.ceil(xs.length*p)-1)];
function stats(xs){const sorted=xs.slice().sort((a,b)=>a-b);return {n:xs.length,median:percentile(sorted,.5),p95:percentile(sorted,.95),p99:percentile(sorted,.99),worst:sorted.at(-1)};}
const rate=48000,block=128,rounds=8,blocks=512;
const sample={name:'performance sine',rate,channels:1,pcm:Int16Array.from({length:1024},(_,i)=>Math.round(16000*Math.sin(2*Math.PI*i/128))),loop:{mode:'forward',start:0,end:1024}};
const configs=[['bypass',defaultEffects()],['filter-delay',defaultEffects({bypass:false,filter:{type:'lowpass'},delay:{mix:.25}})],['full-chain',defaultEffects({bypass:false,filter:{type:'lowpass'},eq:{gainDb:3},delay:{mix:.2},distortion:{mix:.3,drive:3},compressor:{ratio:4},reverb:{mix:.2}})]];
const cases=[];let peakHeap=process.memoryUsage().heapUsed,peakRSS=process.memoryUsage().rss;
for(const voices of [1,8,24]){
 const runs=new Map(configs.map(([name])=>[name,[]]));let bytes=0;
 for(let trial=0;trial<rounds;trial++)for(const [name,fx] of trial%2?configs.slice().reverse():configs){
  const e=new Engine(rate);e.setBank([sample]);e.configure({effects:fx});bytes=Math.max(bytes,e.effects?.stateBytes??0);
  for(let k=0;k<voices;k++)e.on(k,48+k,0);
  const l=new Float32Array(block),r=new Float32Array(block);for(let i=0;i<128;i++)e.render(l,r);
  const timings=runs.get(name);for(let i=0;i<blocks;i++){const start=performance.now();e.render(l,r);timings.push(performance.now()-start);}
  const mem=process.memoryUsage();peakHeap=Math.max(peakHeap,mem.heapUsed);peakRSS=Math.max(peakRSS,mem.rss);
 }
 for(const [name,timings] of runs)cases.push({voices,effects:name,blockMs:stats(timings),overDeadline:timings.filter(x=>x>block/rate*1000).length,allocatedEffectBufferBytes:bytes});
}
const p=blank();p.samples=[sample];for(let r=0;r<32;r+=4)p.patterns[0][r][0]=[60+r%12,0];
const duration=compile(p,rate).length/rate,offline=[];for(let i=0;i<8;i++){const start=performance.now();renderWav(p);offline.push(performance.now()-start);}
const result={schema:'qt.performance.v1',classification:'SOFTWARE PROPERTY / OBSERVED PERFORMANCE',environment:{bun:Bun.version,platform:platform(),release:release(),cpu:cpus()[0].model,logicalCPUs:cpus().length},method:{sampleRate:rate,blockFrames:block,deadlineMs:block/rate*1000,rounds,blocksPerRound:blocks,order:'alternate forward/reverse effects order each round; identical looping fixture; 128 warmup blocks each',optimizationAdopted:false},cases,offline:{seconds:duration,milliseconds:stats(offline),medianTimesRealtime:duration/(stats(offline).median/1000)},memory:{observedPeakJSHeap:peakHeap,observedPeakProcessRSS:peakRSS,note:'Sampled process values; not a hard peak or browser AudioWorklet allocation profile'},limitations:['Microbenchmark host scheduling is not a hardware underrun or latency measurement','Callback source reviewed for preventable allocations; browser internal cloning/GC separate','No parallel renderer or optimization adopted; previous scalar contract retained as oracle']};
console.log(JSON.stringify(result,null,2));
