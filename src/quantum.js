// Original Apache-2.0 classical computational-art generators. No donor source.
import {MAX_PCM, checkSample, integer} from './model.js';
import {pcmBytes, sha256} from './raw-forge.js';

import {GENERATOR_SCHEMA,GENERATOR_PRESETS,validateGenerator,normalizeTrajectory} from './generator-contract.js';
export {GENERATOR_SCHEMA,GENERATOR_PRESETS,validateGenerator,normalizeTrajectory};
const TAU=2*Math.PI;
const need=(ok,message)=>{if(!ok)throw Error(message);};
const range=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const TARGETS=['pitch','amplitude','cutoff','pan','phase','grain','rhythm'];
const clamp=x=>Math.max(-32768,Math.min(32767,Math.round(x*32767)));

export function mapTrajectory(series,target,depth=.5,frequency=220,rate=22050){
 need(TARGETS.includes(target)&&range(depth,0,1)&&range(frequency,20,4000)&&integer(rate,8000,96000),'Invalid trajectory mapping domain');
 const normalized=normalizeTrajectory(series);
 return Float64Array.from(normalized,u=>{
  if(target==='pitch')return frequency*2**((u-.5)*2*depth);
  if(target==='amplitude')return 1-depth+depth*u;
  if(target==='cutoff')return 80*(Math.min(8000,rate*.4)/80)**u;
  if(target==='pan')return (2*u-1)*depth;
  if(target==='phase')return TAU*(u-.5)*depth;
  if(target==='grain')return .5+(u-.5)*depth;
  return 1+15*u*depth;
 });
}

function stateFor(name){
 const v=new Float64Array(6);
 if(name==='zero')v[0]=1;
 else if(name==='one')v[2]=1;
 else if(name==='two')v[4]=1;
 else if(name==='equal')v[0]=v[2]=v[4]=1/Math.sqrt(3);
 else if(name==='phase'){v[0]=1/Math.sqrt(3);v[3]=1/Math.sqrt(3);v[4]=-1/Math.sqrt(3);}
 else throw Error('Invalid qutrit state');
 return v;
}

function hamiltonian(p){return [[p.d0,p.g01,p.g02],[p.g01,p.d1,p.g12],[p.g02,p.g12,p.d2]];}
function multiply(a,b){return [a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]];}
function divide(a,b){const d=b[0]*b[0]+b[1]*b[1];need(d>1e-24,'Singular propagator');return [(a[0]*b[0]+a[1]*b[1])/d,(a[1]*b[0]-a[0]*b[1])/d];}

// Solve (I+iHdt/2) U = I-iHdt/2. A Hermitian H makes this
// Cayley transform unitary in exact arithmetic. No state renormalization hides drift.
function cayley(h,dt){
 const a=h.map((row,i)=>[...row.map((x,j)=>[i===j?1:0,x*dt/2]),...row.map((x,j)=>[i===j?1:0,-x*dt/2])]);
 for(let c=0;c<3;c++){
  let pivot=c;for(let r=c+1;r<3;r++)if(Math.hypot(...a[r][c])>Math.hypot(...a[pivot][c]))pivot=r;
  [a[c],a[pivot]]=[a[pivot],a[c]];
  const d=a[c][c];for(let j=0;j<6;j++)a[c][j]=divide(a[c][j],d);
  for(let r=0;r<3;r++)if(r!==c){const factor=a[r][c];for(let j=0;j<6;j++){const v=multiply(factor,a[c][j]);a[r][j]=[a[r][j][0]-v[0],a[r][j][1]-v[1]];}}
 }
 const u=new Float64Array(18);
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){u[2*(i*3+j)]=a[i][3+j][0];u[2*(i*3+j)+1]=a[i][3+j][1];}
 return u;
}

function advance(state,next,u){
 for(let i=0;i<3;i++){let re=0,im=0;for(let j=0;j<3;j++){const at=2*(i*3+j),r=state[2*j],s=state[2*j+1];re+=u[at]*r-u[at+1]*s;im+=u[at]*s+u[at+1]*r;}next[2*i]=re;next[2*i+1]=im;}
 state.set(next);
}

function snapshot(state,time){
 const amplitudes=Array.from({length:3},(_,i)=>[state[2*i],state[2*i+1]]);
 const populations=amplitudes.map(([re,im])=>re*re+im*im);
 return {time,amplitudes,populations,norm:populations.reduce((a,b)=>a+b,0)};
}

export function qutritTrajectory(parameters={},duration=1,steps=4096,snapshots=17){
 need(range(duration,.001,4)&&integer(steps,1,65536)&&integer(snapshots,2,257)&&snapshots<=steps+1,'Invalid qutrit trajectory bounds');
 const p=validateGenerator({schema:GENERATOR_SCHEMA,engine:'qutrit',version:1,duration:Math.max(.02,duration),parameters:{...parameters,attack:0,release:0}}).parameters;
 const state=stateFor(p.initial),next=new Float64Array(6),u=cayley(hamiltonian(p),duration/steps),result=[];
 let cursor=0;
 for(let step=0;step<=steps;step++){
  if(step===Math.round(cursor*steps/(snapshots-1))){result.push(snapshot(state,step*duration/steps));cursor++;}
  if(step<steps)advance(state,next,u);
 }
 return {method:'Cayley (I+iHdt/2)^-1 (I-iHdt/2)',dt:duration/steps,hamiltonian:hamiltonian(p),states:result};
}

export function quantumWalk(options={}){
 const {sites=31,steps=64,initialCoin='balanced'}=options;
 need(integer(sites,3,63)&&sites%2===1&&integer(steps,0,256)&&['zero','balanced'].includes(initialCoin),'Invalid finite quantum walk');
 let state=new Float64Array(sites*4),next=new Float64Array(sites*4);const center=Math.floor(sites/2);
 state[center*4]=initialCoin==='zero'?1:Math.SQRT1_2;if(initialCoin==='balanced')state[center*4+3]=Math.SQRT1_2;
 const snapshots=[],interval=Math.max(1,Math.ceil(steps/23));
 const probabilities=()=>Float64Array.from({length:sites},(_,i)=>state[i*4]**2+state[i*4+1]**2+state[i*4+2]**2+state[i*4+3]**2);
 for(let step=0;step<=steps;step++){
  if(step%interval===0||step===steps)snapshots.push({step,probabilities:Array.from(probabilities())});
  if(step===steps)break;
  next.fill(0);
  for(let x=0;x<sites;x++){
   const left=(x+sites-1)%sites,right=(x+1)%sites;
   for(let component=0;component<2;component++){
    const a=state[4*x+component],b=state[4*x+2+component];
    next[4*left+component]=(a+b)*Math.SQRT1_2;
    next[4*right+2+component]=(a-b)*Math.SQRT1_2;
   }
  }
  [state,next]=[next,state];
 }
 const probability=probabilities();
 return {sites,steps,initialCoin,amplitudes:state,probabilities:probability,norm:probability.reduce((a,b)=>a+b,0),snapshots};
}

function envelope(n,frames,p,rate){
 const attack=Math.round(p.attack*rate),release=Math.round(p.release*rate);
 return p.amplitude*Math.min(attack===0?1:n/attack,release===0?1:(frames-1-n)/release,1);
}

export async function generateInstrument(input){
 const descriptor=validateGenerator(input),{engine,rate,parameters:p}=descriptor,frames=Math.round(descriptor.duration*rate);
 const pcm=new Int16Array(frames*2),visual={engine,points:[]},interval=Math.max(1,Math.ceil(frames/128));
 let state,next,u,walk,trajectory,phase=0,rhythmPhase=0,filterL=0,filterR=0,maxNormError=0;
 if(engine==='qutrit'){state=stateFor(p.initial);next=new Float64Array(6);u=cayley(hamiltonian(p),1/rate);}
 if(engine==='walk'){walk=quantumWalk(p);visual.walk={sites:walk.sites,steps:walk.steps,probabilities:Array.from(walk.probabilities),snapshots:walk.snapshots};maxNormError=Math.abs(walk.norm-1);}
 if(engine==='trajectory')trajectory=mapTrajectory(p.series,p.target,p.depth,p.f,rate);
 for(let n=0;n<frames;n++){
  const t=n/rate,gain=envelope(n,frames,p,rate);let left=0,right=0;
  if(engine==='torus'){
   for(let k=0;k<p.oscillators;k++){
    const frequency=p.f*(1+.005*k),a=(TAU*frequency*t+p.phase1)%TAU,b=(TAU*p.ratio*frequency*t+p.phase2)%TAU;
    left+=Math.sin(a+p.depth*Math.sin(b))/p.oscillators;
    right+=Math.sin(a+p.depth*Math.sin(b+(p.stereo?Math.PI/2:0)))/p.oscillators;
   }
   if(n%interval===0){const a=(TAU*p.f*t+p.phase1)%TAU,b=(TAU*p.ratio*p.f*t+p.phase2)%TAU;visual.points.push({time:t,x:(2+Math.cos(b))*Math.cos(a),y:(2+Math.cos(b))*Math.sin(a),z:Math.sin(b),lissajous:[Math.sin(a),Math.sin(b)]});}
  }else if(engine==='qutrit'){
   let norm=0;
   for(let k=0;k<3;k++){
    const population=state[2*k]**2+state[2*k+1]**2,angle=Math.atan2(state[2*k+1],state[2*k]);norm+=population;
    const tone=p.f*(k+1)>=rate*.45?0:population*Math.sin(TAU*p.f*(k+1)*t+p.phaseMix*angle);
    left+=tone*(1-k/2);right+=tone*k/2;
   }
   maxNormError=Math.max(maxNormError,Math.abs(norm-1));
   if(n%interval===0)visual.points.push(snapshot(state,t));
   advance(state,next,u);
  }else if(engine==='walk'){
   for(let x=0;x<walk.sites;x++){
    const frequency=p.f*2**((x-Math.floor(walk.sites/2))/12),probability=walk.probabilities[x];
    if(frequency>=rate*.45)continue;
    const angle=Math.atan2(walk.amplitudes[x*4+1]+walk.amplitudes[x*4+3],walk.amplitudes[x*4]+walk.amplitudes[x*4+2]);
    const tone=probability*Math.sin(TAU*frequency*t+angle),pan=x/(walk.sites-1);
    left+=tone*Math.cos(pan*Math.PI/2);right+=tone*Math.sin(pan*Math.PI/2);
   }
  }else{
   const position=n*(trajectory.length-1)/(frames-1),a=Math.floor(position),b=Math.min(a+1,trajectory.length-1),value=trajectory[a]+(trajectory[b]-trajectory[a])*(position-a);
   const frequency=p.target==='pitch'?Math.min(rate*.45,value):p.f;
   phase=(phase+TAU*frequency/rate)%TAU;
   let tone=Math.sin(phase+(p.target==='phase'?value:0));
   if(p.target==='amplitude')tone*=value;
   if(p.target==='grain'){const at=(phase/TAU+value)%1;tone=Math.sin(TAU*at)*(.5-.5*Math.cos(TAU*at));}
   if(p.target==='rhythm'){rhythmPhase=(rhythmPhase+value/rate)%1;tone*=rhythmPhase<.12?Math.sin(Math.PI*rhythmPhase/.12):0;}
   const pan=p.target==='pan'?value:0;left=tone*Math.cos((pan+1)*Math.PI/4);right=tone*Math.sin((pan+1)*Math.PI/4);
   if(p.target==='cutoff'){const coefficient=1-Math.exp(-TAU*value/rate);filterL+=coefficient*(left-filterL);filterR+=coefficient*(right-filterR);left=filterL;right=filterR;}
   if(n%interval===0)visual.points.push({time:t,value,target:p.target});
  }
  need(Number.isFinite(left)&&Number.isFinite(right),'Nonfinite generator output');
  pcm[n*2]=clamp(left*gain);pcm[n*2+1]=clamp(right*gain);
 }
 need(maxNormError<1e-8,'Quantum state normalization failed');
 const sample={name:engine.toUpperCase()+' / computational instrument',rate,channels:2,pcm,root:60,fine:0,loop:{mode:'off',start:0,end:frames}};
 const receipt={schema:'qt.generator.receipt.v1',engine,version:1,claimClass:engine==='torus'||engine==='trajectory'?'ARTISTIC MAPPING':'NUMERICAL SIMULATION',
  method:engine==='qutrit'?'unitary Cayley, dt=1/rate':engine==='walk'?'Hadamard coin; periodic conditional shift; Born probabilities':engine==='torus'?'direct quasiperiodic phase modulation':'linear interpolation of finite min-max normalized trajectory',
  frames,channels:2,rate,maxNormError,pcmSHA256:await sha256(pcmBytes(sample)),renderer:'qt.scalar.generator.v1; binary64 arithmetic; host Math functions; signed int16 quantization',determinism:'Independent numerical-reference tests (D1); repeated local PCM tested; cross-environment D2 unverified',
  work:{sampleFrames:frames,oscillatorTerms:frames*(engine==='torus'?p.oscillators:engine==='walk'?p.sites:engine==='qutrit'?3:1),coinSiteSteps:engine==='walk'?p.sites*p.steps:0},
  limits:{maxSeconds:4,maxFrames:384000,maxPCMBytes:MAX_PCM,maxVisualPoints:2048,maxOscillatorTerms:24192000,maxCoinSiteSteps:16128},seedUse:'reserved; these engine versions contain no random draws'};
 sample.generator={descriptor,receipt};
 return {sample:checkSample(sample),receipt,visual};
}

// Preparation fixtures only: no lattice synthesizer or error-correction claim.
export function e8Roots(){
 const roots=[];
 for(let i=0;i<8;i++)for(let j=i+1;j<8;j++)for(const a of [-1,1])for(const b of [-1,1]){const root=Array(8).fill(0);root[i]=a;root[j]=b;roots.push(root);}
 for(let mask=0;mask<256;mask++){let negatives=0;for(let b=0;b<8;b++)negatives+=(mask>>>b)&1;if(negatives%2===0)roots.push(Array.from({length:8},(_,b)=>mask&(1<<b)?-.5:.5));}
 return roots;
}
export function ternaryForward(m,q){need(integer(m,0,32)&&integer(q,0,2),'Invalid ternary codebook domain');return 14+33*q+m;}
export function ternaryInverse(note){need(integer(note,14,112),'Invalid ternary codebook note');return {m:(note-14)%33,q:Math.floor((note-14)/33)};}
