import {CHANNELS,KEYS,MASTER,EXPORT_RATE,compile,validateMixer} from "./model.js";
import {envelopeAt,StereoEffects,defaultEffects} from "./signal.js";

class Mixer {
 constructor(count,rate){
  this.rate=rate;this.serial=0;this.voices=Array.from({length:count},()=>({sample:null,pos:0,step:0,age:0,release:-1,releaseLevel:1,env:0,serial:0}));
  this.left=0;this.right=0;this.active=0;this.gainL=new Float64Array(count).fill(1);this.gainR=new Float64Array(count).fill(1);this.peaks=new Float64Array(count);
 }
 clear(){for(let i=0;i<this.voices.length;i++)this.voices[i].sample=null;this.active=0;this.peaks.fill(0);}
 on(slot,sample,note){
  const v=this.voices[slot];if(!v||!sample)return;
  const descriptor=sample.instrument;
  if(descriptor){let count=0,oldest=-1,serial=Infinity;for(let i=0;i<this.voices.length;i++){const other=this.voices[i];if(i!==slot&&other.sample===sample){count++;if(other.serial<serial){oldest=i;serial=other.serial;}}}if(count>=descriptor.polyphony&&oldest>=0)this.voices[oldest].sample=null;}
  v.sample=sample;v.pos=0;v.step=sample.rate/this.rate*2**((note-(sample.root??60)+(sample.fine??0)/100)/12);v.age=0;v.release=-1;v.releaseLevel=1;v.env=0;v.serial=++this.serial;
 }
 off(slot){const v=this.voices[slot];if(v?.sample&&v.release<0){v.release=v.sample.instrument?0:32;v.releaseLevel=v.env;}}
 tick(){
  let l=0,r=0,count=0;
  for(let slot=0;slot<this.voices.length;slot++){
   const v=this.voices[slot],s=v.sample;if(!s)continue;const frames=s.pcm.length/s.channels,loop=s.loop,descriptor=s.instrument;
   let position=v.pos;
   if(loop&&loop.mode!=="off"&&position>=loop.start){const length=loop.end-loop.start;if(loop.mode==="forward")position=loop.start+(position-loop.start)%length;else{const period=2*(length-1),phase=(position-loop.start)%period;position=loop.start+(phase<=length-1?phase:period-phase);}}
   const i=Math.floor(position);
   if(i>=frames||(!descriptor&&v.release===0)||(descriptor&&v.release>=Math.round(descriptor.envelope.release*this.rate)&&v.release>=0)){v.sample=null;continue;}
   const j=loop?.mode==="forward"&&i===loop.end-1?loop.start:Math.min(i+1,loop&&loop.mode!=="off"?loop.end-1:frames-1),frac=position-i,a=i*s.channels,b=j*s.channels;
   let gain;
   if(descriptor){v.env=envelopeAt(v.age,this.rate,descriptor.envelope,v.release,v.releaseLevel);if(v.release>=0)v.release++;gain=v.env*descriptor.volume/32768;}
   else{gain=Math.min(1,(v.age+1)/16)/32768;if(v.release>=0){gain*=v.release/32;v.release--;}}
   let vl=(s.pcm[a]+(s.pcm[b]-s.pcm[a])*frac)*gain,vr=(s.pcm[a+s.channels-1]+(s.pcm[b+s.channels-1]-s.pcm[a+s.channels-1])*frac)*gain;
   const pan=descriptor?.pan??0;vl*=pan>0?1-pan:1;vr*=pan<0?1+pan:1;
   vl*=this.gainL[slot];vr*=this.gainR[slot];l+=vl;r+=vr;this.peaks[slot]=Math.max(this.peaks[slot],Math.abs(vl)*MASTER,Math.abs(vr)*MASTER);
   v.pos+=v.step;if(loop&&loop.mode!=="off"&&v.pos>=loop.end){const period=loop.mode==="forward"?loop.end-loop.start:2*(loop.end-loop.start-1);v.pos=loop.start+(v.pos-loop.start)%period;}
   v.age++;count++;
  }
  this.left=l;this.right=r;this.active=count;
 }
}
export class Engine {
 constructor(rate,live=true){this.rate=rate;this.song=new Mixer(CHANNELS,rate);this.live=new Mixer(live?KEYS.length:0,rate);this.bank=[];this.plan=null;this.pos=0;this.event=0;this.row=0;this.peak=0;this.audible=0;this.clipped=0;this.frames=0;this.master=1;this.tailCut=true;this.idleFrames=0;this.tailFrames=0;this.effects=new StereoEffects(rate,defaultEffects());}
 configure({mixer,effects}={}){
  const m=validateMixer(mixer);const fx=new StereoEffects(this.rate,effects??defaultEffects());this.panic();this.master=m.master;this.effects=fx;this.tailFrames=fx.config.bypass?0:2*this.rate;
  const anySolo=m.channels.some(c=>c.solo);
  for(let i=0;i<CHANNELS;i++){const c=m.channels[i],gain=c.mute||(anySolo&&!c.solo)?0:c.volume;this.song.gainL[i]=gain*(c.pan>0?1-c.pan:1);this.song.gainR[i]=gain*(c.pan<0?1+c.pan:1);}
 }
 setBank(bank){this.panic();this.bank=bank;}
 start(plan){this.song.clear();this.effects.reset();this.tailCut=false;this.idleFrames=0;this.plan=plan;this.pos=0;this.event=0;this.row=0;}
 stop(){this.song.clear();this.plan=null;let sounding=false;for(let i=0;i<this.live.voices.length;i++)if(this.live.voices[i].sample){sounding=true;break;}if(!sounding)this.tailCut=true;}
 panic(){this.stop();this.live.clear();this.effects.reset();this.tailCut=true;this.idleFrames=0;}
 on(slot,note,sample){if(this.tailCut){this.effects.reset();this.tailCut=false;}this.idleFrames=0;this.live.on(slot,this.bank[sample],note);}
 off(slot){this.live.off(slot);}
 render(left,right){
  let peak=0;this.song.peaks.fill(0);this.live.peaks.fill(0);
  for(let i=0;i<left.length;i++){
   if(this.plan&&this.pos>=this.plan.length)this.stop();
   if(this.plan){if(this.pos===this.plan.contentLength)this.song.clear();const es=this.plan.events;while(this.event<es.length&&es[this.event].at===this.pos){const e=es[this.event++];if(e.note===-1){if(this.plan.playback!=="it-sample-v1"||this.song.voices[e.c]?.sample?.instrument)this.song.off(e.c);}else this.song.on(e.c,this.bank[e.sample],e.note);}if(this.row+1<this.plan.rowFrames.length&&this.pos===this.plan.rowFrames[this.row+1])this.row++;this.pos++;}
   this.song.tick();this.live.tick();
   let l=(this.song.left+this.live.left)*MASTER*this.master,r=(this.song.right+this.live.right)*MASTER*this.master;
   if(!this.plan&&this.song.active+this.live.active===0){this.idleFrames++;if(this.idleFrames>this.tailFrames)this.tailCut=true;}else this.idleFrames=0;
   if(this.tailCut){l=0;r=0;}else{this.effects.process(l,r);l=this.effects.left;r=this.effects.right;}
   if(!Number.isFinite(l)||!Number.isFinite(r)){l=0;r=0;}
   if(Math.abs(l)>1||Math.abs(r)>1)this.clipped++;
   l=Math.max(-1,Math.min(1,l));r=Math.max(-1,Math.min(1,r));left[i]=l;right[i]=r;const a=Math.max(Math.abs(l),Math.abs(r));if(a>0)this.audible++;if(a>peak)peak=a;
  }
  if(this.plan&&this.pos>=this.plan.length)this.stop();this.peak=peak;this.frames+=left.length;
 }
}
export function pcm16(x){return Math.round(Math.max(-1,Math.min(1,x))*32767);}
export function renderWav(project){
 const plan=compile(project,EXPORT_RATE), engine=new Engine(EXPORT_RATE,false);engine.setBank(project.samples);engine.configure({mixer:project.mixer,effects:project.effects});engine.start(plan);
 const buffer=new ArrayBuffer(44+plan.length*4),v=new DataView(buffer);
 const tag=(at,s)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i));};
 tag(0,"RIFF");v.setUint32(4,buffer.byteLength-8,true);tag(8,"WAVE");tag(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,EXPORT_RATE,true);v.setUint32(28,EXPORT_RATE*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);tag(36,"data");v.setUint32(40,plan.length*4,true);
 const left=new Float32Array(1024),right=new Float32Array(1024);
 for(let pos=0;pos<plan.length;pos+=left.length){const n=Math.min(left.length,plan.length-pos);engine.render(left.subarray(0,n),right.subarray(0,n));for(let i=0;i<n;i++){v.setInt16(44+(pos+i)*4,pcm16(left[i]),true);v.setInt16(46+(pos+i)*4,pcm16(right[i]),true);}}
 return {buffer,clipped:engine.clipped,frames:plan.length};
}
