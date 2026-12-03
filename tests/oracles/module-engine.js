// Preserved scalar predecessor 1c5c3331cff24f373e82abc4183f0bdad86b8019; only import path changed.
import {CHANNELS,KEYS,MASTER,EXPORT_RATE,compile} from "../../src/model.js";
class Mixer{
 constructor(count,rate){this.rate=rate;this.voices=Array.from({length:count},()=>({sample:null,pos:0,step:0,age:0,release:-1}));this.left=0;this.right=0;this.active=0;}
 clear(){for(let i=0;i<this.voices.length;i++)this.voices[i].sample=null;this.active=0;}
 on(slot,sample,note){const v=this.voices[slot];if(!v||!sample)return;v.sample=sample;v.pos=0;v.step=sample.rate/this.rate*2**((note-(sample.root??60)+(sample.fine??0)/100)/12);v.age=0;v.release=-1;}
 off(slot){const v=this.voices[slot];if(v?.sample&&v.release<0)v.release=32;}
 tick(){
  let l=0,r=0,count=0;
  for(let slot=0;slot<this.voices.length;slot++){
   const v=this.voices[slot],s=v.sample;if(!s)continue;const frames=s.pcm.length/s.channels,loop=s.loop;
   let position=v.pos;
   if(loop&&loop.mode!=="off"&&position>=loop.start){
    const length=loop.end-loop.start;
    if(loop.mode==="forward")position=loop.start+(position-loop.start)%length;
    else{const period=2*(length-1),phase=(position-loop.start)%period;position=loop.start+(phase<=length-1?phase:period-phase);}
   }
   const i=Math.floor(position);
   if(i>=frames||v.release===0){v.sample=null;continue;}
   const j=loop?.mode==="forward"&&i===loop.end-1?loop.start:Math.min(i+1,loop&&loop.mode!=="off"?loop.end-1:frames-1),frac=position-i,a=i*s.channels,b=j*s.channels;
   let gain=Math.min(1,(v.age+1)/16)/32768;if(v.release>=0){gain*=v.release/32;v.release--;}
   l+=(s.pcm[a]+(s.pcm[b]-s.pcm[a])*frac)*gain;
   r+=(s.pcm[a+s.channels-1]+(s.pcm[b+s.channels-1]-s.pcm[a+s.channels-1])*frac)*gain;
   v.pos+=v.step;
   if(loop&&loop.mode!=="off"&&v.pos>=loop.end){const period=loop.mode==="forward"?loop.end-loop.start:2*(loop.end-loop.start-1);v.pos=loop.start+(v.pos-loop.start)%period;}
   v.age++;count++;
  }
  this.left=l;this.right=r;this.active=count;
 }
}
export class Engine{
 constructor(rate,live=true){this.song=new Mixer(CHANNELS,rate);this.live=new Mixer(live?KEYS.length:0,rate);this.bank=[];this.plan=null;this.pos=0;this.event=0;this.row=0;this.peak=0;this.audible=0;this.clipped=0;this.frames=0;}
 setBank(bank){this.panic();this.bank=bank;}
 start(plan){this.song.clear();this.plan=plan;this.pos=0;this.event=0;this.row=0;}
 stop(){this.song.clear();this.plan=null;}
 panic(){this.stop();this.live.clear();}
 on(slot,note,sample){this.live.on(slot,this.bank[sample],note);}
 off(slot){this.live.off(slot);}
 render(left,right){
  let peak=0;
  for(let i=0;i<left.length;i++){
   if(this.plan&&this.pos>=this.plan.length)this.stop();
   if(this.plan){
    const es=this.plan.events;
    while(this.event<es.length&&es[this.event].at===this.pos){const e=es[this.event++];if(e.note===-1){if(this.plan.playback!=="it-sample-v1")this.song.off(e.c);}else this.song.on(e.c,this.bank[e.sample],e.note);}
    if(this.row+1<this.plan.rowFrames.length&&this.pos===this.plan.rowFrames[this.row+1])this.row++;
    this.pos++;
   }
   this.song.tick();this.live.tick();
   let l=(this.song.left+this.live.left)*MASTER,r=(this.song.right+this.live.right)*MASTER;
   if(!Number.isFinite(l)||!Number.isFinite(r)){l=0;r=0;}
   if(Math.abs(l)>1||Math.abs(r)>1)this.clipped++;
   l=Math.max(-1,Math.min(1,l));r=Math.max(-1,Math.min(1,r));
   left[i]=l;right[i]=r;const a=Math.max(Math.abs(l),Math.abs(r));if(a>0)this.audible++;if(a>peak)peak=a;
  }
  if(this.plan&&this.pos>=this.plan.length)this.stop();
  this.peak=peak;this.frames+=left.length;
 }
}
export function pcm16(x){return Math.round(Math.max(-1,Math.min(1,x))*32767);}
export function renderWav(project){
 const plan=compile(project,EXPORT_RATE), engine=new Engine(EXPORT_RATE,false);engine.setBank(project.samples);engine.start(plan);
 const buffer=new ArrayBuffer(44+plan.length*4),v=new DataView(buffer);
 const tag=(at,s)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i));};
 tag(0,"RIFF");v.setUint32(4,buffer.byteLength-8,true);tag(8,"WAVE");tag(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,EXPORT_RATE,true);v.setUint32(28,EXPORT_RATE*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);tag(36,"data");v.setUint32(40,plan.length*4,true);
 const left=new Float32Array(1024),right=new Float32Array(1024);
 for(let pos=0;pos<plan.length;pos+=left.length){const n=Math.min(left.length,plan.length-pos);engine.render(left.subarray(0,n),right.subarray(0,n));for(let i=0;i<n;i++){v.setInt16(44+(pos+i)*4,pcm16(left[i]),true);v.setInt16(46+(pos+i)*4,pcm16(right[i]),true);}}
 return {buffer,clipped:engine.clipped,frames:plan.length};
}
