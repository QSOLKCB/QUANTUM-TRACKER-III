import {validateGenerator,MAX_GENERATOR_METADATA} from "./generator-contract.js";
import {validateInstrument,validateEffects} from "./signal.js";
// Original Apache-2.0 tracker model. No native tracker source incorporated.
export const ROWS=32, CHANNELS=4, MAX_PATTERNS=16, MAX_ORDERS=16, MAX_SAMPLES=16;
export const MAX_PCM=2*1024*1024, MAX_BANK=8*1024*1024, MAX_PROJECT=40*1024*1024;
export const MAX_ASSETS=24*1024*1024, MAX_SOURCE=MAX_PCM+65536;
export const MAX_SECONDS=120, EXPORT_RATE=48000, MASTER=0.12;
export const KEYS=["KeyZ","KeyS","KeyX","KeyD","KeyC","KeyV","KeyG","KeyB","KeyH","KeyN","KeyJ","KeyM",
 "KeyQ","Digit2","KeyW","Digit3","KeyE","KeyR","Digit5","KeyT","Digit6","KeyY","Digit7","KeyU"];
export function integer(x,min,max){return Number.isInteger(x)&&x>=min&&x<=max;}
function need(ok,msg){if(!ok)throw new Error(msg);}
export function emptyPattern(){return Array.from({length:ROWS},()=>Array(CHANNELS).fill(null));}
export function blank(){return {title:"Untitled",bpm:125,speed:6,samples:[],patterns:[emptyPattern()],orders:[0]};}
export function noteName(n){return n===-1?"OFF":["C-","C#","D-","D#","E-","F-","F#","G-","G#","A-","A#","B-"][n%12]+(Math.floor(n/12)-1);}
export function keyNote(code,octave){const i=KEYS.indexOf(code);return i<0||!integer(octave,0,7)?null:12*(octave+1)+i;}
export function checkSample(s){
 need(s&&typeof s.name==="string"&&s.name.length<=100&&integer(s.rate,8000,96000)&&[1,2].includes(s.channels)&&s.pcm instanceof Int16Array&&s.pcm.byteLength>0&&s.pcm.byteLength<=MAX_PCM&&s.pcm.length%s.channels===0,"Invalid sample");
 const frames=s.pcm.length/s.channels;
 need(s.root===undefined||integer(s.root,0,119),"Invalid root note");
 need(s.fine===undefined||(Number.isFinite(s.fine)&&Math.abs(s.fine)<=100),"Invalid fine tuning");
 if(s.loop!==undefined){const l=s.loop;need(l&&["off","forward","pingpong"].includes(l.mode)&&integer(l.start,0,frames-1)&&integer(l.end,l.start+1,frames)&&(l.mode==="off"||l.end-l.start>=2),"Invalid loop");}
 if(s.source!==undefined)need(s.source instanceof Uint8Array&&s.source.byteLength>0&&s.source.byteLength<=MAX_SOURCE,"Invalid source bytes");
 if(s.original!==undefined)need(s.original instanceof Int16Array&&s.original.byteLength>0&&s.original.byteLength<=MAX_PCM,"Invalid original PCM");
 if(s.edits!==undefined)need(Array.isArray(s.edits)&&s.edits.length<=128&&JSON.stringify(s.edits).length<=32768,"Edit history exceeds bounds");
 if(s.interpretation!==undefined)need(s.interpretation&&typeof s.interpretation==="object"&&JSON.stringify(s.interpretation).length<=2048,"Invalid interpretation receipt");
 if(s.originalInterpretation!==undefined){
  const r=s.originalInterpretation;
  need(r&&r.schema==="qt.source-decoding.v1"&&["raw","wav"].includes(r.kind)&&JSON.stringify(r).length<=2048,"Invalid original decoding receipt");
  need(s.original instanceof Int16Array&&s.source instanceof Uint8Array,"Original decoding receipt requires retained source and PCM");
  need(["u8","s8","u16","s16","u24","s24","u32","s32","f32"].includes(r.format)&&["le","be"].includes(r.endian),"Invalid original PCM format");
  need(integer(r.rate,8000,96000)&&[1,2].includes(r.channels)&&integer(r.frames,1,MAX_PCM/2)&&r.frames*r.channels===s.original.length,"Original decoding dimensions disagree with PCM");
  const payload=Number(r.format.slice(1))/8*r.channels;
  need(integer(r.offset,0,s.source.length-1)&&integer(r.stride,payload,MAX_SOURCE)&&r.offset+(r.frames-1)*r.stride+payload<=s.source.length,"Original decoding range exceeds source");
  need(integer(r.trailingBytes,0,s.source.length)&&integer(r.nonfinite,0,r.frames*r.channels),"Invalid original decoding counters");
  need(r.kind!=="wav"||(["u8","s16"].includes(r.format)&&r.endian==="le"&&r.nonfinite===0),"Unsupported original WAV decoding receipt");
 }
 if(s.instrument!==undefined){const i=validateInstrument(s.instrument,frames);need(i.root===(s.root??60)&&i.fine===(s.fine??0),"Instrument tuning disagrees with sample");const l=s.loop??{mode:"off"};need(i.loop.mode===l.mode&&(l.mode==="off"||(i.loop.start===l.start&&i.loop.end===l.end)),"Instrument loop disagrees with sample");}
 if(s.generator!==undefined){const g=s.generator;need(g&&typeof g==="object"&&JSON.stringify(g).length<=MAX_GENERATOR_METADATA,"Generator receipt exceeds bounds");
  if(g.schema!=="qt.signal.v1"){
   need(g.schema===undefined&&Object.keys(g).every(k=>["descriptor","receipt"].includes(k)),"Unsupported mathematical generator metadata");
   const d=validateGenerator(g.descriptor),r=g.receipt;need(r&&r.schema==="qt.generator.receipt.v1"&&r.engine===d.engine&&r.version===d.version&&r.channels===2&&r.rate===d.rate&&r.frames===Math.round(d.rate*d.duration)&&typeof r.pcmSHA256==="string"&&/^[a-f0-9]{64}$/.test(r.pcmSHA256)&&Number.isFinite(r.maxNormError)&&r.maxNormError>=0&&r.maxNormError<1e-8,"Invalid mathematical generator receipt");
   need(s.original===undefined||s.original.length===r.frames*r.channels,"Original generated PCM dimensions disagree with receipt");
  }
 }
 return s;
}
export function validateMixer(value){
 if(value===undefined)return {schema:"qt.mixer.v1",master:1,channels:Array.from({length:CHANNELS},()=>({volume:1,pan:0,mute:false,solo:false}))};
 need(value&&value.schema==="qt.mixer.v1"&&Number.isFinite(value.master)&&value.master>=0&&value.master<=2&&Array.isArray(value.channels)&&value.channels.length===CHANNELS,"Invalid mixer");
 for(const c of value.channels)need(c&&Number.isFinite(c.volume)&&c.volume>=0&&c.volume<=1&&Number.isFinite(c.pan)&&Math.abs(c.pan)<=1&&typeof c.mute==="boolean"&&typeof c.solo==="boolean","Invalid mixer channel");return value;
}
export function validate(p){
 validateMixer(p?.mixer);if(p?.effects!==undefined)validateEffects(p.effects,48000);
 need(p?.playback===undefined||p.playback==="it-sample-v1","Unsupported playback contract");
 need(p&&typeof p.title==="string"&&p.title.length<=80&&integer(p.bpm,32,255)&&integer(p.speed,1,12),"Invalid song settings");
 need(Array.isArray(p.samples)&&p.samples.length<=MAX_SAMPLES,"Invalid sample bank");
 let bytes=0,assets=0;for(const s of p.samples){checkSample(s);bytes+=s.pcm.byteLength;assets+=s.pcm.byteLength+(s.source?.byteLength||0)+(s.original?.byteLength||0);}need(bytes<=MAX_BANK,"Sample bank too large");need(assets<=MAX_ASSETS,"Aggregate sample assets too large");
 need(Array.isArray(p.patterns)&&integer(p.patterns.length,1,MAX_PATTERNS),"Invalid patterns");
 for(const pat of p.patterns){need(Array.isArray(pat)&&pat.length===ROWS,"Invalid rows");
  for(const row of pat){need(Array.isArray(row)&&row.length===CHANNELS,"Invalid channels");
   for(const cell of row)need(cell===null||(Array.isArray(cell)&&cell.length===2&&((cell[0]===-1&&cell[1]===0)||(integer(cell[0],0,119)&&integer(cell[1],0,p.samples.length-1)))),"Invalid note or sample reference");
  }}
 need(Array.isArray(p.orders)&&integer(p.orders.length,1,MAX_ORDERS)&&p.orders.every(x=>integer(x,0,p.patterns.length-1)),"Invalid order list");
 need(p.orders.length*ROWS*p.speed*2.5/p.bpm<=MAX_SECONDS,"Song exceeds 120 seconds");
 return p;
}
export function appendSample(p,s){checkSample(s);const candidate={...p,samples:[...p.samples,s]};validate(candidate);return candidate;}
export function compile(p,rate){
 validate(p);need(integer(rate,8000,192000),"Unsupported render rate");
 const events=[], rowFrames=[], total=p.orders.length*ROWS, frame=r=>Math.floor(r*rate*p.speed*5/(2*p.bpm));
 for(let r=0;r<total;r++){const at=frame(r);rowFrames.push(at);
  const row=p.patterns[p.orders[Math.floor(r/ROWS)]][r%ROWS];
  for(let c=0;c<CHANNELS;c++){const cell=row[c];if(cell!==null)events.push({at,c,note:cell[0],sample:cell[1]});}}
 const contentLength=frame(total),tailFrames=p.effects&&!p.effects.bypass?2*rate:0;
 return {events,rowFrames,contentLength,length:contentLength+tailFrames,...(p.playback?{playback:p.playback}:{})};
}
function encodeBytes(bytes){
 let text="";for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);
}
function encodePCM(pcm){const bytes=new Uint8Array(pcm.byteLength),v=new DataView(bytes.buffer);for(let i=0;i<pcm.length;i++)v.setInt16(i*2,pcm[i],true);return encodeBytes(bytes);}
function encodedLength(s,max){
 need(typeof s==="string"&&s.length>0&&s.length<=4*Math.ceil(max/3)&&s.length%4===0&&/^[A-Za-z0-9+/]*={0,2}$/.test(s),"Invalid asset encoding");
 const size=s.length/4*3-(s.endsWith("==")?2:s.endsWith("=")?1:0);need(size>0&&size<=max,"Invalid asset length");return size;
}
function decodeBytes(text,max){encodedLength(text,max);const raw=atob(text);need(btoa(raw)===text,"Noncanonical asset encoding");const out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;}
function decodePCM(text){const size=encodedLength(text,MAX_PCM);need(size%2===0,"Invalid PCM length");const bytes=decodeBytes(text,MAX_PCM),v=new DataView(bytes.buffer),pcm=new Int16Array(size/2);for(let i=0;i<pcm.length;i++)pcm[i]=v.getInt16(i*2,true);return pcm;}
function sampleMetadata(s){return {...(s.instrument?{instrument:s.instrument}:{}),...(s.generator?{generator:s.generator}:{}),root:s.root??60,fine:s.fine??0,loop:s.loop??{mode:"off",start:0,end:s.pcm.length/s.channels},edits:s.edits??[],...(s.interpretation?{interpretation:s.interpretation}:{}),...(s.originalInterpretation?{originalInterpretation:s.originalInterpretation}:{})};}
export function serialize(p){
 validate(p);const text=JSON.stringify({schema:"qt.project.v2",...(p.mixer?{mixer:p.mixer}:{}),...(p.effects?{effects:p.effects}:{}),...(p.playback?{playback:p.playback}:{}),title:p.title,bpm:p.bpm,speed:p.speed,patterns:p.patterns,orders:p.orders,
 samples:p.samples.map(s=>({name:s.name,rate:s.rate,channels:s.channels,...sampleMetadata(s),pcm:encodePCM(s.pcm),...(s.original?{original:encodePCM(s.original)}:{}),...(s.source?{source:encodeBytes(s.source)}:{})}))});need(text.length<=MAX_PROJECT,"Project too large");return text;
}
export function deserialize(text){
 need(typeof text==="string"&&text.length<=MAX_PROJECT,"Project too large");
 const raw=JSON.parse(text);need(raw&&["qt.project.v1","qt.project.v2"].includes(raw.schema)&&Array.isArray(raw.samples)&&raw.samples.length<=MAX_SAMPLES,"Unsupported project version");
 let pcmTotal=0,assetTotal=0;
 for(const s of raw.samples){need(s&&typeof s==="object","Invalid sample");const n=encodedLength(s.pcm,MAX_PCM);need(n%2===0,"Invalid PCM length");pcmTotal+=n;assetTotal+=n;
  if(raw.schema==="qt.project.v2"){if(s.source!==undefined)assetTotal+=encodedLength(s.source,MAX_SOURCE);if(s.original!==undefined){const k=encodedLength(s.original,MAX_PCM);need(k%2===0,"Invalid original PCM");assetTotal+=k;}}
 }
 need(pcmTotal<=MAX_BANK&&assetTotal<=MAX_ASSETS,"Aggregate sample assets too large");
 const samples=raw.samples.map(s=>{const out={name:s.name,rate:s.rate,channels:s.channels,pcm:decodePCM(s.pcm)};
  if(raw.schema==="qt.project.v2"){for(const key of ["root","fine","loop","edits","interpretation","originalInterpretation","instrument","generator"])if(s[key]!==undefined)out[key]=s[key];if(s.source!==undefined)out.source=decodeBytes(s.source,MAX_SOURCE);if(s.original!==undefined)out.original=decodePCM(s.original);}
  return out;
 });
 return validate({...(raw.mixer!==undefined?{mixer:raw.mixer}:{}),...(raw.effects!==undefined?{effects:raw.effects}:{}),...(raw.playback!==undefined?{playback:raw.playback}:{}),title:raw.title,bpm:raw.bpm,speed:raw.speed,patterns:raw.patterns,orders:raw.orders,samples});
}
export function demo(){
 const p=blank();p.title="Machine sketch";const rate=22050, tone=new Int16Array(rate), drum=new Int16Array(4400);
 for(let i=0;i<tone.length;i++){const phase=(i*220%rate)/rate;tone[i]=Math.round((1-4*Math.abs(phase-.5))*18000*(1-i/tone.length));}
 let seed=42;for(let i=0;i<drum.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;drum[i]=Math.round(((seed>>>16)-32768)*.65*(1-i/drum.length)**3);}
 p.samples=[{name:"Triangle 220 Hz (root C-4)",rate,channels:1,pcm:tone},{name:"Machine noise",rate,channels:1,pcm:drum}];
 for(let r=0;r<ROWS;r+=4){p.patterns[0][r][0]=[60,1];p.patterns[0][r][1]=[[48,55,51,58][Math.floor(r/8)],0];}
 for(let r=2;r<ROWS;r+=8)p.patterns[0][r][2]=[72+(r%3),0];
 return validate(p);
}
