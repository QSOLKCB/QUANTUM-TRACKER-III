import {Engine} from "./engine.js";
class TrackerProcessor extends AudioWorkletProcessor{
 constructor(){super();this.engine=new Engine(sampleRate);this.reportAt=0;this.port.onmessage=({data:m})=>{
  const e=this.engine;switch(m.type){case "bank":e.setBank(m.samples);break;case "start":e.start(m.plan);break;case "stop":e.stop();break;case "panic":e.panic();break;case "on":e.on(m.slot,m.note,m.sample);break;case "off":e.off(m.slot);break;}
 };}
 process(inputs,outputs){
  const out=outputs[0];if(!out||out.length!==2)return true;
  const e=this.engine;e.render(out[0],out[1]);
  if(e.frames>=this.reportAt){this.reportAt=e.frames+2048;this.port.postMessage({frames:e.frames,audible:e.audible,peak:e.peak,clipped:e.clipped,voices:e.live.active+e.song.active,playing:!!e.plan,row:e.row});}
  return true;
 }
}
registerProcessor("qt-tracker",TrackerProcessor);
