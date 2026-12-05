// Original Apache-2.0 generator descriptor validation; no model computation.
const MAX_PCM=2*1024*1024;
const integer=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
export const GENERATOR_SCHEMA='qt.generator.v1';
export const MAX_GENERATOR_DESCRIPTOR=120*1024, MAX_GENERATOR_METADATA=128*1024;
const TAU=2*Math.PI;
const need=(ok,message)=>{if(!ok)throw Error(message);};
const range=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const TYPES=['torus','qutrit','walk','trajectory'];
const COMMON={amplitude:.5,attack:.01,release:.1,f:220};
const DEFAULTS={
 torus:{ratio:Math.SQRT2,depth:2,phase1:0,phase2:0,oscillators:1,stereo:true},
 qutrit:{g01:2,g12:3,g02:0,d0:0,d1:0,d2:0,initial:'zero',phaseMix:.5},
 walk:{sites:31,steps:64,initialCoin:'balanced'},
 trajectory:{series:[0,.4,1,.2,.6,0],target:'pitch',depth:.5}
};
const TARGETS=['pitch','amplitude','cutoff','pan','phase','grain','rhythm'];

export function validateGenerator(input){
 need(input&&typeof input==='object'&&!Array.isArray(input),'Invalid generator descriptor');
 for(const key of Object.keys(input))need(['schema','engine','version','rate','duration','seed','parameters'].includes(key),'Unknown generator field: '+key);
 need(input.schema===GENERATOR_SCHEMA&&input.version===1&&TYPES.includes(input.engine),'Unsupported generator version/engine');
 const {engine,rate=22050,duration=2,seed=42}=input;
 need(integer(rate,8000,96000)&&range(duration,.02,4)&&integer(seed,0,0xffffffff),'Generator rate/duration/seed outside bounds');
 const frames=Math.round(rate*duration);
 need(frames*4<=MAX_PCM,'Generated stereo PCM exceeds sample limit');
 const supplied=input.parameters??{};need(supplied&&typeof supplied==='object'&&!Array.isArray(supplied),'Invalid generator parameters');
 const p={...COMMON,...DEFAULTS[engine]};
 for(const key of Object.keys(supplied)){need(Object.hasOwn(p,key),'Unknown generator parameter: '+key);p[key]=supplied[key];}
 need(range(p.amplitude,0,.8)&&range(p.attack,0,1)&&range(p.release,0,1)&&p.attack+p.release<=duration&&range(p.f,20,Math.min(4000,rate/4)),'Invalid gain, envelope or frequency');
 if(engine==='torus')need(range(p.ratio,.125,8)&&range(p.depth,0,8)&&range(p.phase1,-TAU,TAU)&&range(p.phase2,-TAU,TAU)&&integer(p.oscillators,1,4)&&typeof p.stereo==='boolean','Invalid TORUS parameters');
 if(engine==='qutrit'){
  for(const k of ['g01','g12','g02','d0','d1','d2'])need(range(p[k],-20,20),'Invalid Hamiltonian coefficient');
  need(['zero','one','two','equal','phase'].includes(p.initial)&&range(p.phaseMix,0,1),'Invalid qutrit initial state or phase mapping');
 }
 if(engine==='walk')need(integer(p.sites,3,63)&&p.sites%2===1&&integer(p.steps,0,256)&&['zero','balanced'].includes(p.initialCoin),'Invalid finite quantum walk');
 if(engine==='trajectory'){
  normalizeTrajectory(p.series);p.series=[...p.series];
  need(TARGETS.includes(p.target)&&range(p.depth,0,1),'Invalid trajectory mapping');
 }
 const result={schema:GENERATOR_SCHEMA,engine,version:1,rate,duration,seed,parameters:p};need(JSON.stringify(result).length<=MAX_GENERATOR_DESCRIPTOR,"Generator descriptor exceeds byte budget");return result;
}

export const GENERATOR_PRESETS=[
 ['TORUS / √2 bell','torus',{ratio:Math.SQRT2}],
 ['TORUS / Golden phases','torus',{ratio:(1+Math.sqrt(5))/2,depth:3,oscillators:3}],
 ['TORUS / π metal','torus',{ratio:Math.PI,depth:1.5}],
 ['QUTRIT / Three-level transfer','qutrit',{}],
 ['QUTRIT / Complex initial phase','qutrit',{initial:'phase',g02:1,phaseMix:1}],
 ['WALK / Ring interference','walk',{}],
 ['TRAJECTORY / Authored contour','trajectory',{}]
].map(([name,engine,parameters])=>({name,descriptor:validateGenerator({schema:GENERATOR_SCHEMA,engine,version:1,parameters})}));

export function normalizeTrajectory(series){
 need((Array.isArray(series)||ArrayBuffer.isView(series))&&integer(series.length,2,4096),'Trajectory requires 2–4096 values');
 let lo=Infinity,hi=-Infinity;
 for(const x of series){need(range(x,-1e12,1e12),'Trajectory contains nonfinite or excessive value');lo=Math.min(lo,x);hi=Math.max(hi,x);}
 return Float64Array.from(series,x=>hi===lo?.5:(x-lo)/(hi-lo));
}

