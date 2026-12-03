// Original Apache-2.0 tracker model. No native tracker source incorporated.
export const ROWS=32, CHANNELS=4, MAX_PATTERNS=16, MAX_ORDERS=16, MAX_SAMPLES=16;
export const MAX_PCM=2*1024*1024, MAX_BANK=8*1024*1024, MAX_PROJECT=16*1024*1024;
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
 return s;
}
export function validate(p){
 need(p&&typeof p.title==="string"&&p.title.length<=80&&integer(p.bpm,32,255)&&integer(p.speed,1,12),"Invalid song settings");
 need(Array.isArray(p.samples)&&p.samples.length<=MAX_SAMPLES,"Invalid sample bank");
 let bytes=0;for(const s of p.samples){checkSample(s);bytes+=s.pcm.byteLength;}need(bytes<=MAX_BANK,"Sample bank too large");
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
 return {events,rowFrames,length:frame(total)};
}
function encode(pcm){
 const bytes=new Uint8Array(pcm.length*2), v=new DataView(bytes.buffer);
 for(let i=0;i<pcm.length;i++)v.setInt16(i*2,pcm[i],true);
 let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(s);
}
function decode(s){
 need(typeof s==="string"&&s.length>0&&s.length<=4*Math.ceil(MAX_PCM/3)&&s.length%4===0&&/^[A-Za-z0-9+/]*={0,2}$/.test(s),"Invalid PCM encoding");
 const raw=atob(s);need(raw.length>0&&raw.length%2===0&&raw.length<=MAX_PCM&&btoa(raw)===s,"Invalid PCM length or noncanonical encoding");
 const pcm=new Int16Array(raw.length/2);
 for(let i=0;i<pcm.length;i++)pcm[i]=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8);
 return pcm;
}
export function serialize(p){
 validate(p);return JSON.stringify({schema:"qt.project.v1",title:p.title,bpm:p.bpm,speed:p.speed,patterns:p.patterns,orders:p.orders,
 samples:p.samples.map(s=>({name:s.name,rate:s.rate,channels:s.channels,pcm:encode(s.pcm)}))});
}
export function deserialize(text){
 need(typeof text==="string"&&text.length<=MAX_PROJECT,"Project too large");
 const raw=JSON.parse(text);need(raw&&raw.schema==="qt.project.v1"&&Array.isArray(raw.samples)&&raw.samples.length<=MAX_SAMPLES,"Unsupported project");
 let encoded=0;for(const s of raw.samples){need(s&&typeof s.pcm==="string","Invalid sample encoding");encoded+=s.pcm.length;}
 need(encoded<=4*Math.ceil(MAX_BANK/3)+MAX_SAMPLES*4,"Encoded sample bank too large");
 const samples=raw.samples.map(s=>({name:s.name,rate:s.rate,channels:s.channels,pcm:decode(s.pcm)}));
 return validate({title:raw.title,bpm:raw.bpm,speed:raw.speed,patterns:raw.patterns,orders:raw.orders,samples});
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
