import {MAX_PCM,checkSample,integer} from "./model.js";
export const MAX_FILE=MAX_PCM+65536, MAX_RAW=MAX_PCM/2;
function require(ok,msg){if(!ok)throw new Error(msg);}
function label(name){return String(name).slice(0,100);}
export function raw8(buffer,name,signed=false,rate=22050){
 require(buffer instanceof ArrayBuffer&&buffer.byteLength>0&&buffer.byteLength<=MAX_RAW&&integer(rate,8000,96000),"Raw input must be 1 byte–1 MiB and 8–96 kHz");
 const input=new Uint8Array(buffer),pcm=new Int16Array(input.length);
 for(let i=0;i<input.length;i++)pcm[i]=(signed?(input[i]<128?input[i]:input[i]-256):input[i]-128)*256;
 return checkSample({name:label(name),rate,channels:1,pcm});
}
export function wav(buffer,name){
 require(buffer instanceof ArrayBuffer&&buffer.byteLength>=44&&buffer.byteLength<=MAX_FILE,"Invalid WAV size");
 const v=new DataView(buffer),tag=i=>String.fromCharCode(v.getUint8(i),v.getUint8(i+1),v.getUint8(i+2),v.getUint8(i+3));
 require(tag(0)==="RIFF"&&tag(8)==="WAVE"&&v.getUint32(4,true)+8===buffer.byteLength,"Invalid RIFF/WAVE length");
 let fmt=null,data=null,at=12,chunks=0;
 while(at<buffer.byteLength){
  require(++chunks<=4096&&at+8<=buffer.byteLength,"Invalid WAV chunks");
  const id=tag(at),size=v.getUint32(at+4,true),start=at+8,end=start+size,next=end+(size&1);
  require(next<=buffer.byteLength,"Truncated WAV chunk");
  if(id==="fmt "){require(!fmt&&size>=16,"Invalid WAV format");fmt={type:v.getUint16(start,true),channels:v.getUint16(start+2,true),rate:v.getUint32(start+4,true),byteRate:v.getUint32(start+8,true),align:v.getUint16(start+12,true),bits:v.getUint16(start+14,true)};}
  if(id==="data"){require(!data,"Duplicate WAV data");data={start,size};}
  at=next;
 }
 require(fmt&&data&&fmt.type===1&&[1,2].includes(fmt.channels)&&[8,16].includes(fmt.bits)&&integer(fmt.rate,8000,96000),"Only mono/stereo 8/16-bit PCM WAV, 8–96 kHz supported");
 const stride=fmt.bits/8;require(fmt.align===fmt.channels*stride&&fmt.byteRate===fmt.rate*fmt.align&&data.size>0&&data.size%fmt.align===0&&data.size/stride*2<=MAX_PCM,"Invalid or oversized PCM data");
 const pcm=new Int16Array(data.size/stride);
 for(let i=0;i<pcm.length;i++)pcm[i]=stride===1?(v.getUint8(data.start+i)-128)*256:v.getInt16(data.start+i*2,true);
 return checkSample({name:label(name),rate:fmt.rate,channels:fmt.channels,pcm,
  interpretation:{format:fmt.bits===8?"u8":"s16",endian:"le",channels:fmt.channels,rate:fmt.rate,offset:data.start,stride:fmt.align,frames:pcm.length/fmt.channels,trailingBytes:0,nonfinite:0}});
}
