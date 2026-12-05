// SPDX-License-Identifier: Apache-2.0
// Original bounded IT subset, from ITTECH's data layout. No tracker source copied.
import {ROWS,CHANNELS,MAX_SAMPLES,MAX_PATTERNS,MAX_ORDERS,MAX_PCM,MAX_BANK,
  blank,emptyPattern,integer,validate,MAX_SECONDS} from "./model.js";

export const MAX_IT_FILE=MAX_BANK+65536;
export const IT_PLAYBACK="it-sample-v1";
const HEADER=192,SAMPLE_HEADER=80,MAX_PACKED=ROWS*(CHANNELS*7+1);
const WARNING="IT event/sample interchange only: QT and native IT use different interpolation, gain, attack ramps and tick rounding; native PCM equivalence is not claimed.";
function need(ok,message){if(!ok)throw new Error(`IT: ${message}`);}
function ascii(view,at,length,label){
 let result="",ended=false;
 for(let i=0;i<length;i++){
  const b=view.getUint8(at+i);
  if(!b){ended=true;continue;}
  if(ended)continue; // Bytes beyond the specified NUL terminator are padding.
  need(b>=32&&b<=126,`${label} requires printable ASCII; CP437 text is outside this subset`);
  result+=String.fromCharCode(b);
 }
 need(result.length<length,`${label} must have a NUL terminator`);
 return result;
}
function asciiOut(value,label){
 need(typeof value==="string"&&value.length<=25&&/^[\x20-\x7e]*$/.test(value),`${label} must be at most 25 printable ASCII characters; retain the .qt.json project`);
 return value;
}
function report(){return {schema:"qt.it.subset.v1",playback:IT_PLAYBACK,warnings:[WARNING],
 preserved:"sample PCM, note/sample/off events, order sequence, initial speed/tempo, admitted loop and tuning parameters",
 notPreserved:["source bytes, original PCM, edit history and generator receipts","editor highlights, DOS filenames and tracker creator metadata"],
 nativePCMEquivalence:false};}

/** Parse without mutating an existing project. Every data range is preflighted before PCM allocation. */
export function importIT(buffer){
 need(buffer instanceof ArrayBuffer&&buffer.byteLength>=HEADER&&buffer.byteLength<=MAX_IT_FILE,"file size must be 192 bytes through the bounded IT file limit");
 const v=new DataView(buffer),bytes=new Uint8Array(buffer),ranges=[];
 const u8=i=>v.getUint8(i),u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
 const tag=(at,text)=>[...text].every((c,i)=>u8(at+i)===c.charCodeAt(0));
 function range(start,length,label){
  need(integer(start,0,buffer.byteLength)&&integer(length,1,buffer.byteLength)&&length<=buffer.byteLength-start,`${label}: truncated or invalid pointer/length`);
  ranges.push({start,end:start+length,label});
 }
 need(tag(0,"IMPM"),"missing IMPM signature");
 const orderCount=u16(32),instrumentCount=u16(34),sampleCount=u16(36),patternCount=u16(38);
 need(instrumentCount===0&&!(u16(44)&4),"instrument mode / instrument headers are unsupported");
 need(integer(orderCount,2,MAX_ORDERS+1)&&integer(sampleCount,0,MAX_SAMPLES)&&integer(patternCount,1,MAX_PATTERNS),"order/sample/pattern count exceeds subset (16 each)");
 need(u16(42)>=0x0200&&u16(42)<=0x0214,"unsupported compatible-tracker version");
 need((u16(44)&1)!==0&&(u16(44)&~0x0b)===0,"unsupported song flags (stereo sample mode required; effects flags are not admitted)");
 need(u16(46)===0&&u16(54)===0&&u32(56)===0&&u8(53)===0,"messages, history, MIDI and special sections are unsupported");
 need(u8(48)===128&&u8(49)===48&&u8(52)===128,"only global volume 128, mix volume 48 and separation 128 are admitted");
 for(let c=0;c<64;c++){
  const pan=u8(64+c),volume=u8(128+c);
  need(volume===64&&(c<CHANNELS?pan===32:[32,160].includes(pan)),`channel ${c+1}: only full-volume centred channels (unused channels optionally disabled) are admitted`);
 }
 const tableEnd=HEADER+orderCount+4*(sampleCount+patternCount);
 range(0,tableEnd,"header and pointer tables");
 const project=blank();project.playback=IT_PLAYBACK;
 project.title=ascii(v,4,26,"song title");project.speed=u8(50);project.bpm=u8(51);
 need(integer(project.speed,1,12)&&integer(project.bpm,32,255),"initial speed must be 1–12 and tempo 32–255");
 need(u8(HEADER+orderCount-1)===255,"order list must end in an explicit 255 terminator");
 project.orders=[];
 for(let i=0;i<orderCount-1;i++){
  const order=u8(HEADER+i);
  need(order<patternCount,`order ${i}: skip/end markers or unavailable patterns are unsupported`);
  project.orders.push(order);
 }
 need(project.orders.length*ROWS*project.speed*2.5/project.bpm<=MAX_SECONDS,"arrangement exceeds 120 seconds");
 const samplePlans=[];let totalPCM=0;
 for(let index=0;index<sampleCount;index++){
  const at=u32(HEADER+orderCount+index*4),label=`sample ${index+1}`;
  range(at,SAMPLE_HEADER,`${label} header`);
  need(tag(at,"IMPS"),`${label}: missing IMPS signature`);
  const flags=u8(at+18),conversion=u8(at+46),pan=u8(at+47),frames=u32(at+48),rate=u32(at+60);
  need((flags&1)!==0&&(flags&0xa8)===0,`${label}: empty, compressed or sustain-loop samples are unsupported`);
  need(!(flags&64)||(flags&16),`${label}: ping-pong flag requires a loop`);
  need(conversion===0||conversion===1,`${label}: delta, big-endian, ADPCM and external sample encodings are unsupported`);
  need(u8(at+17)===64&&u8(at+19)===64,`${label}: only default/global sample volume 64 is admitted`);
  need((pan&127)<=64&&(!(pan&128)||(pan&127)===32),`${label}: sample panning must be disabled or centred`);
  need(u32(at+64)===0&&u32(at+68)===0&&u32(at+76)===0,`${label}: sustain loops and sample vibrato are unsupported`);
  const channels=flags&4?2:1,width=flags&2?2:1;
  need(channels===1||u16(40)>=0x0214,`${label}: stereo with an old creator version is ambiguous`);
  need(integer(frames,1,MAX_PCM/(2*channels))&&integer(rate,8000,96000),`${label}: decoded size or C5Speed exceeds the admitted 8–96 kHz domain`);
  totalPCM+=frames*channels*2;need(totalPCM<=MAX_BANK,"aggregate decoded sample allocation exceeds 8 MiB");
  const loopStart=u32(at+52),loopEnd=u32(at+56),looping=Boolean(flags&16);
  need(loopStart<=loopEnd&&loopEnd<=frames&&(!looping||loopEnd-loopStart>=2),`${label}: invalid half-open loop bounds`);
  const pointer=u32(at+72);range(pointer,frames*channels*width,`${label} PCM`);
  samplePlans.push({name:ascii(v,at+20,26,`${label} name`),rate,channels,width,frames,pointer,signed:conversion===1,
   loop:looping?{mode:flags&64?"pingpong":"forward",start:loopStart,end:loopEnd}:{mode:"off",start:0,end:frames}});
 }
 const patternPlans=[];
 for(let index=0;index<patternCount;index++){
  const at=u32(HEADER+orderCount+sampleCount*4+index*4);
  need(at!==0,`pattern ${index}: implicit empty 64-row patterns do not fit the 32-row subset`);
  range(at,8,`pattern ${index} header`);
  const packed=u16(at),rows=u16(at+2);
  need(rows===ROWS,`pattern ${index}: ${rows} rows cannot be represented; exactly 32 required (never truncated)`);
  need(integer(packed,ROWS,MAX_PACKED)&&u32(at+4)===0,`pattern ${index}: invalid packed size or reserved extension`);
  range(at+8,packed,`pattern ${index} packed data`);
  patternPlans.push({start:at+8,end:at+8+packed});
 }
 ranges.sort((a,b)=>a.start-b.start);
 let previous=0;
 for(const r of ranges){
  need(r.start>=previous,`${r.label}: overlapping file regions are ambiguous`);
  for(let i=previous;i<r.start;i++)need(bytes[i]===0,"unrecognized nonzero extension or unreferenced data");
  previous=r.end;
 }
 for(let i=previous;i<bytes.length;i++)need(bytes[i]===0,"unrecognized trailing extension or unreferenced data");
 // Decode packed fields into a separate, fixed-size candidate before allocating sample buffers.
 const fields=[];
 project.patterns=patternPlans.map((p,index)=>{
  const pattern=emptyPattern(),masks=new Uint8Array(64),last=Array.from({length:64},()=>Array(4).fill(null));
  let pos=p.start,row=0;
  const read=()=>{need(pos<p.end,`pattern ${index}: truncated packed field`);return u8(pos++);};
  let seen=0;
  while(row<ROWS){
   const marker=read();if(marker===0){row++;seen=0;continue;}
   const encodedChannel=marker&127;
   need(encodedChannel>=1&&encodedChannel<=64,`pattern ${index}: invalid channel marker`);
   const c=encodedChannel-1;
   need(c<CHANNELS,`pattern ${index}, row ${row}: channel ${c+1} exceeds the four-channel subset`);
   need(!(seen&(1<<c)),`pattern ${index}, row ${row}: duplicate channel event is ambiguous`);seen|=1<<c;
   const mask=marker&128?read():masks[c];masks[c]=mask;
   need(mask!==0,`pattern ${index}: uninitialized or empty mask`);
   const values=Array(4).fill(null);
   for(let k=0;k<4;k++){
    const literal=mask&(1<<k),reuse=mask&(16<<k);
    need(!(literal&&reuse),`pattern ${index}: conflicting literal/reuse mask`);
    if(literal){values[k]=k===3?[read(),read()]:read();last[c][k]=values[k];}
    if(reuse){need(last[c][k]!==null,`pattern ${index}: field reuse precedes its definition`);values[k]=last[c][k];}
   }
   const [note,sample,volume,effect]=values,where=`pattern ${index}, row ${row}, channel ${c+1}`;
   fields.push({pattern:index,row,channel:c,note,sample,volume,effect});
   need(effect===null||(effect[0]===0&&effect[1]===0),`${where}: effect commands (including tempo/speed changes) are unsupported`);
   if(note===null){need(sample===null&&volume===null,`${where}: sample-memory or volume-only events are unsupported`);continue;}
   if(note===255){
    need((sample===null||sample===0)&&volume===null,`${where}: sample/volume changes with note-off are unsupported`);
    pattern[row][c]=[-1,0];continue;
   }
   need(note<=119,`${where}: note-cut, note-fade and ambiguous special notes are unsupported`);
   need(integer(sample,1,sampleCount),`${where}: every pitched note needs an explicit valid sample (mask reuse is supported)`);
   need(volume===null||volume===64,`${where}: only default-volume 64 with a pitched note is admitted`);
   pattern[row][c]=[note,sample-1];
  }
  need(pos===p.end,`pattern ${index}: data remains after the final row`);
  return pattern;
 });
 project.samples=samplePlans.map(s=>{
  const pcm=new Int16Array(s.frames*s.channels);
  for(let c=0;c<s.channels;c++)for(let frame=0;frame<s.frames;frame++){
   const at=s.pointer+(c*s.frames+frame)*s.width; // IT stereo is split-plane, not interleaved.
   pcm[frame*s.channels+c]=s.width===1?(s.signed?v.getInt8(at):u8(at)-128)*256:
    s.signed?v.getInt16(at,true):u16(at)-32768;
  }
  return {name:s.name,rate:s.rate,channels:s.channels,root:60,fine:0,loop:s.loop,pcm,
   interpretation:{kind:"it-pcm-v1",bits:s.width*8,signed:s.signed,c5Speed:s.rate}};
 });
 validate(project);
 return {project,report:{...report(),fields,createdWith:u16(40),compatibleWith:u16(42)}};
}

/** Export only representable musical content. Source/edit receipts always need the .qt.json project. */
export function exportIT(project){
 need(project?.effects===undefined&&project?.mixer===undefined,"effects/mixer not representable; retain .qt.json");
 if(Array.isArray(project?.samples)&&project.samples.length<=MAX_SAMPLES)for(const s of project.samples)need(s?.instrument===undefined,"instrument not representable; retain .qt.json");
 validate(project);asciiOut(project.title,"song title");
 need(project.playback===undefined||project.playback===IT_PLAYBACK,"unsupported playback contract");
 for(const key of Object.keys(project))need(["title","bpm","speed","samples","patterns","orders","playback"].includes(key),`project feature ${key} is not representable; retain .qt.json`);
 const plans=project.samples.map((s,i)=>{
  asciiOut(s.name,`sample ${i+1} name`);
  for(const key of Object.keys(s))need(["name","rate","channels","pcm","root","fine","loop","source","original","edits","interpretation","originalInterpretation"].includes(key),`sample ${i+1}: feature ${key} is not representable; retain .qt.json`);
  const exact=s.rate*2**((60-(s.root??60)+(s.fine??0)/100)/12),rate=Math.round(exact);
  need(integer(rate,8000,96000)&&Math.abs(exact-rate)<=1e-9,`sample ${i+1}: tuning is not an integer 8–96 kHz C5Speed; retain .qt.json`);
  const loop=s.loop??{mode:"off",start:0,end:s.pcm.length/s.channels};
  return {sample:s,rate,loop};
 });
 const packed=project.patterns.map((pattern,index)=>{
  const output=[],masks=new Uint8Array(CHANNELS),lastNote=Array(CHANNELS).fill(null),lastSample=Array(CHANNELS).fill(null);
  for(const row of pattern){for(let c=0;c<CHANNELS;c++){
   const cell=row[c];if(cell===null)continue;
   need(cell[0]!==-1||project.playback===IT_PLAYBACK,`pattern ${index}: QT release notes cannot become IT sample-mode note-off; retain .qt.json`);
   const note=cell[0]===-1?255:cell[0],sample=cell[0]===-1?null:cell[1]+1;
   let mask=lastNote[c]===note?16:1;const data=[];
   if(mask===1)data.push(note);
   if(sample!==null){mask|=lastSample[c]===sample?32:2;if(lastSample[c]!==sample)data.push(sample);}
   if(mask===masks[c])output.push(c+1);else{output.push(128+c+1,mask);masks[c]=mask;}
   output.push(...data);lastNote[c]=note;if(sample!==null)lastSample[c]=sample;
  }output.push(0);}
  return Uint8Array.from(output);
 });
 const orders=project.orders.length+1,tableEnd=HEADER+orders+4*(plans.length+packed.length);
 const size=tableEnd+plans.length*SAMPLE_HEADER+packed.reduce((n,p)=>n+8+p.length,0)+plans.reduce((n,s)=>n+s.sample.pcm.byteLength,0);
 need(size<=MAX_IT_FILE,"export exceeds bounded file size");
 const buffer=new ArrayBuffer(size),v=new DataView(buffer),bytes=new Uint8Array(buffer);
 const str=(at,s)=>{for(let i=0;i<s.length;i++)bytes[at+i]=s.charCodeAt(i);};
 const word=(at,n)=>v.setUint16(at,n,true),long=(at,n)=>v.setUint32(at,n,true);
 str(0,"IMPM");str(4,project.title);word(32,orders);word(36,plans.length);word(38,packed.length);
 word(40,0xf003);word(42,0x0214);word(44,9);bytes[48]=128;bytes[49]=48;
 bytes[50]=project.speed;bytes[51]=project.bpm;bytes[52]=128;
 for(let c=0;c<64;c++){bytes[64+c]=c<CHANNELS?32:160;bytes[128+c]=64;}
 bytes.set(project.orders,HEADER);bytes[HEADER+orders-1]=255;
 let cursor=tableEnd;
 const sampleHeaders=[];
 for(let i=0;i<plans.length;i++){long(HEADER+orders+i*4,cursor);sampleHeaders.push(cursor);cursor+=SAMPLE_HEADER;}
 for(let i=0;i<packed.length;i++){
  long(HEADER+orders+plans.length*4+i*4,cursor);word(cursor,packed[i].length);word(cursor+2,ROWS);
  bytes.set(packed[i],cursor+8);cursor+=8+packed[i].length;
 }
 for(let i=0;i<plans.length;i++){
  const {sample:s,rate,loop}=plans[i],at=sampleHeaders[i],frames=s.pcm.length/s.channels;
  str(at,"IMPS");bytes[at+17]=64;bytes[at+18]=3|(s.channels===2?4:0)|(loop.mode!=="off"?16:0)|(loop.mode==="pingpong"?64:0);
  bytes[at+19]=64;str(at+20,s.name);bytes[at+46]=1;bytes[at+47]=32;
  long(at+48,frames);if(loop.mode!=="off"){long(at+52,loop.start);long(at+56,loop.end);}
  long(at+60,rate);long(at+72,cursor);
  for(let c=0;c<s.channels;c++)for(let frame=0;frame<frames;frame++){
   v.setInt16(cursor,s.pcm[frame*s.channels+c],true);cursor+=2;
  }
 }
 return {buffer,report:report()};
}
