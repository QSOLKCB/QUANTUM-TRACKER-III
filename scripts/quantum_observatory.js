// Run: bun scripts/quantum_observatory.js /tmp/qt-quantum-extreme.json
// Observations only; no performance thresholds or optimization claims.
import {writeFileSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import os from 'node:os';
const root=fileURLToPath(new URL('../',import.meta.url));
const paths=['src/quantum.js','src/generator-contract.js','src/model.js','src/raw-forge.js'];
const hashes=()=>Object.fromEntries(paths.map(path=>[path,new Bun.CryptoHasher('sha256').update(readFileSync(root+'/'+path)).digest('hex')]));
const sourceSHA256=hashes();
const {generateInstrument}=await import(root+'/src/quantum.js');
const cases=[
 {engine:'torus',parameters:{f:4000,ratio:8,depth:8,oscillators:4,phase1:-2*Math.PI,phase2:2*Math.PI}},
 {engine:'qutrit',parameters:{g01:20,g12:-20,g02:20,d0:20,d1:-20,d2:20,initial:'phase',phaseMix:1}},
 {engine:'walk',parameters:{sites:63,steps:256,f:4000}},
 {engine:'trajectory',parameters:{series:Array.from({length:4096},(_,i)=>i%2?1e12:-1e12),target:'cutoff',depth:1,f:4000}}
];
const results=[];
for(const spec of cases){
 const descriptor={schema:'qt.generator.v1',version:1,rate:96000,duration:4,seed:42,...spec};
 const start=performance.now(),r=await generateInstrument(descriptor),elapsedMs=performance.now()-start;
 const observations={engine:spec.engine,descriptor:r.sample.generator.descriptor,elapsedMs,frames:r.receipt.frames,pcmBytes:r.sample.pcm.byteLength,pcmSHA256:r.receipt.pcmSHA256,maxNormError:r.receipt.maxNormError,visualPoints:r.visual.points.length,walkSnapshots:r.visual.walk?.snapshots.length??0,walkSites:r.visual.walk?.sites??0,rssAfterBytes:process.memoryUsage().rss,receipt:r.receipt};
 results.push(observations);console.log(JSON.stringify({engine:spec.engine,elapsedMs,pcmSHA256:r.receipt.pcmSHA256,maxNormError:r.receipt.maxNormError}));
}
const result={schema:'qt.quantum.extreme-review.v1',claimClass:'SOFTWARE PROPERTY / NUMERICAL SIMULATION',environment:{bun:Bun.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0]?.model},method:'One sequential cold generator execution per admitted extreme case; wall time includes generation, PCM hashing and receipt validation. Not a latency distribution, browser benchmark or peak-memory measurement.',sourceSHA256,sourceStableDuringRun:JSON.stringify(sourceSHA256)===JSON.stringify(hashes()),results};
writeFileSync(process.argv[2]??'/tmp/qt-quantum-extreme.json',JSON.stringify(result,null,2)+'\n');
