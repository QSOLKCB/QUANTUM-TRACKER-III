import {Engine} from "./engine.js";

const REPORT_INTERVAL=2048;
class TrackerProcessor extends AudioWorkletProcessor{
 constructor(){
  super();this.engine=new Engine(sampleRate);this.reportAt=0;this.reportPending=false;
  // postMessage clones this record; reuse our own storage on the audio thread.
  this.status={frames:0,audible:0,peak:0,clipped:0,voices:0,playing:false,row:0,peaks:new Float64Array(4),limited:0};
  this.port.onmessage=({data:m})=>{
   const e=this.engine;
   switch(m.type){
    case "bank":e.setBank(m.samples);break;
    case "configure":e.configure(m.settings);break;
    case "start":e.start(m.plan);break;
    case "stop":e.stop();break;
    case "panic":e.panic();break;
    case "on":e.on(m.slot,m.note,m.sample);break;
    case "off":e.off(m.slot);break;
    case "status-ack":
     if(this.reportPending&&m.frames===this.status.frames)this.reportPending=false;
     break;
   }
  };
 }
 process(inputs,outputs){
  const out=outputs[0];if(!out||out.length!==2)return true;
  const e=this.engine;e.render(out[0],out[1]);
  // One outstanding status at most, with no catch-up burst after UI stalls.
  if(!this.reportPending&&e.frames>=this.reportAt){
   this.reportAt=e.frames+REPORT_INTERVAL;
   const s=this.status,voices=e.live.active+e.song.active,playing=!!e.plan;
   // Initial report, active playback, and changed state/counters only.
   // Stable silence has no reason to keep serializing status messages.
   if(s.frames===0||playing||voices!==0||s.voices!==voices||s.playing!==playing||
      s.audible!==e.audible||s.clipped!==e.clipped||s.limited!==e.effects.clipped||s.peak!==e.peak||s.row!==e.row){
    s.frames=e.frames;s.audible=e.audible;s.peak=e.peak;s.clipped=e.clipped;
    s.voices=voices;s.playing=playing;s.row=e.row;s.limited=e.effects.clipped;for(let i=0;i<4;i++)s.peaks[i]=e.song.peaks[i];
    this.reportPending=true;this.port.postMessage(s);
   }
  }
  return true;
 }
}
registerProcessor("qt-tracker",TrackerProcessor);
