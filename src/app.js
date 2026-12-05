import {mountQuantumForge} from "./quantum-ui.js";
import {validateEffects} from "./signal.js";
import {mountSignalForge} from "./signal-ui.js";
import {importIT,exportIT,MAX_IT_FILE} from "./it.js";
import {rawPCM} from "./raw-forge.js";
import {mountRawForge} from "./raw-ui.js";
import {blank,demo,validate,appendSample,emptyPattern,compile,serialize,deserialize,noteName,keyNote,KEYS,ROWS,CHANNELS,MAX_PATTERNS,MAX_PROJECT} from "./model.js";
import {wav,MAX_FILE,MAX_RAW} from "./samples.js";
const $=id=>document.getElementById(id);
let project=demo(),pattern=0,row=0,channel=0,sample=0,octave=4,editing=false,dirty=false,busy=false,ctx=null,node=null,monitor=null,initializing=false,worker=null;
const held=new Set();
let rawLab=null,signalLab=null,analyser=null,quantumLab=null;
const audioPreview={sample:-1,position:0};
function status(s){$("status").textContent=s;}
function fail(e){status("Error: "+(e.message||e));}
function send(m){if(node)node.port.postMessage(m);}
function mark(value=true){dirty=value;$("dirty").textContent=dirty?"Unsaved changes":"";}
function ready(){return node&&ctx?.state==="running";}
function bank(){panic();send({type:"bank",samples:project.samples.map(({name,rate,channels,pcm,root,fine,loop,instrument})=>({name,rate,channels,pcm,root,fine,loop,instrument}))});send({type:"configure",settings:{mixer:project.mixer,effects:project.effects}});}
function clearHeld(){held.clear();renderKeys();}
function panic(){audioPreview.sample=-1;send({type:"panic"});clearHeld();$("position").textContent="Stopped";}
function replace(p){validate(p);if(p.effects)validateEffects(p.effects,ctx?.sampleRate??48000);project=p;pattern=row=channel=sample=0;setEdit(false);bank();sync();mark(false);}
function safeReplace(p){if(dirty&&!confirm("Discard unsaved project changes?"))return false;replace(p);return true;}
function options(el,values,selected){el.replaceChildren();for(let i=0;i<values.length;i++){const o=document.createElement("option");o.value=String(i);o.textContent=values[i];el.append(o);}el.value=String(selected);}
function sync(){
 $("title").value=project.title;$("bpm").value=project.bpm;$("speed").value=project.speed;$("orders").value=project.orders.join(",");
 options($("pattern"),project.patterns.map((_,i)=>String(i).padStart(2,"0")),pattern);
 options($("sample"),project.samples.map((s,i)=>String(i+1).padStart(2,"0")+" "+s.name),sample);
 $("add-pattern").disabled=project.patterns.length>=MAX_PATTERNS;renderGrid();renderSample();renderKeys();
}
function renderGrid(scroll=false){
 const g=$("grid"),old=g.scrollTop,t=document.createElement("table"),head=t.createTHead().insertRow();
 for(const s of ["ROW",...Array.from({length:CHANNELS},(_,i)=>"CH "+(i+1))]){const th=document.createElement("th");th.textContent=s;head.append(th);}
 const body=t.createTBody();
 for(let r=0;r<ROWS;r++){const tr=body.insertRow();tr.insertCell().textContent=String(r).padStart(2,"0");
  for(let c=0;c<CHANNELS;c++){const cell=project.patterns[pattern][r][c],td=tr.insertCell();td.dataset.row=r;td.dataset.channel=c;td.textContent=cell===null?"... ..":cell[0]===-1?"OFF ..":noteName(cell[0])+" "+String(cell[1]+1).padStart(2,"0");td.className=(cell===null?"empty ":"")+(r===row&&c===channel?"selected":"");if(r===row&&c===channel)td.setAttribute("aria-current","true");}}
 g.replaceChildren(t);g.scrollTop=old;if(scroll)g.querySelector(".selected")?.scrollIntoView({block:"nearest",inline:"nearest"});
}
function renderSample(){
 const s=project.samples[sample],cv=$("wave"),c=cv.getContext("2d"),w=cv.width,h=cv.height;c.clearRect(0,0,w,h);c.fillStyle="#0b151c";c.fillRect(0,0,w,h);c.strokeStyle="#43636b";c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();
 if(!s){$("sample-info").textContent="No sample selected";rawLab?.refresh();signalLab?.refresh();return;}
 const frames=s.pcm.length/s.channels;c.strokeStyle="#8cd7c6";c.beginPath();
 for(let x=0;x<w;x++){const start=Math.floor(x*frames/w),end=Math.min(frames,Math.max(start+1,Math.floor((x+1)*frames/w)));let lo=32767,hi=-32768;for(let i=start*s.channels;i<end*s.channels;i++){lo=Math.min(lo,s.pcm[i]);hi=Math.max(hi,s.pcm[i]);}c.moveTo(x,h/2-hi*h/65536);c.lineTo(x,h/2-lo*h/65536);}c.stroke();
 $("sample-info").textContent=s.rate+" Hz / "+s.channels+" channel(s) / "+frames+" frames / "+(frames/s.rate).toFixed(3)+" s";
 rawLab?.refresh();signalLab?.refresh();
}
function renderKeys(){
 $("octave").value=octave;$("oct-down").disabled=octave===0;$("oct-up").disabled=octave===7;
 const el=$("keys");el.replaceChildren();for(const code of KEYS){const k=document.createElement("div");k.className="key"+(held.has(code)?" held":"");k.textContent=code.replace("Key","").replace("Digit","");const n=document.createElement("small");n.textContent=noteName(keyNote(code,octave));k.append(n);el.append(k);}
}
function setEdit(v){editing=v;$("edit").textContent=v?"Step entry ON":"Audition mode";$("edit").setAttribute("aria-pressed",String(v));}
function write(cell,advance=false){project.patterns[pattern][row][channel]=cell;mark();if(advance)row=(row+Number($("step").value))%ROWS;renderGrid(true);}
async function enable(){
 if(initializing)return;initializing=true;$("enable").disabled=true;
 try{
  if(!ctx){ctx=new AudioContext();await ctx.resume();await ctx.audioWorklet.addModule(new URL("./worklet.js",import.meta.url));
   if(project.effects)validateEffects(project.effects,ctx.sampleRate);
   node=new AudioWorkletNode(ctx,"qt-tracker",{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]});monitor=ctx.createGain();monitor.gain.value=Number($("volume").value);analyser=ctx.createAnalyser();node.connect(analyser).connect(monitor).connect(ctx.destination);signalLab?.attach(analyser);
   const audioNode=node;
   audioNode.port.onmessage=({data:m})=>{if(node!==audioNode)return;try{const a=$("audio-status");signalLab?.meters(m);audioPreview.sample=m.previewSample??-1;audioPreview.position=m.previewPosition??0;a.dataset.frames=String(m.frames);a.dataset.limited=String(m.limited??0);a.dataset.audible=String(m.audible);a.dataset.voices=String(m.voices);a.dataset.playing=String(m.playing);a.textContent=ctx.sampleRate+" Hz | "+m.voices+" voices | peak "+m.peak.toFixed(3)+" | clips "+m.clipped+" | limited "+(m.limited??0);$("meter-fill").style.width=(m.peak*100)+"%";$("position").textContent=m.playing?"Playing order "+Math.floor(m.row/ROWS)+" / row "+(m.row%ROWS):"Stopped";}finally{audioNode.port.postMessage({type:"status-ack",frames:m.frames});}};
   node.onprocessorerror=()=>{panic();node.disconnect();node=null;monitor=null;const old=ctx;ctx=null;old?.close().catch(()=>{});$("enable").disabled=false;status("Audio processor failed. Enable audio to restart.");};
   ctx.onstatechange=()=>{if(ctx?.state!=="running"){panic();$("enable").disabled=false;}};
   bank();
  }else await ctx.resume();
  if(ctx.state!=="running")throw new Error("Audio context not running");
  $("enable").textContent="Audio enabled";status("Audio enabled. Play the selected sample with your keyboard.");$("grid").focus();
 }catch(e){const old=ctx;ctx=null;node=null;monitor=null;if(old)await old.close().catch(()=>{});fail(e);}
 finally{initializing=false;$("enable").disabled=!!ready();}
}
$("it-open").onclick=()=>{if(!busy)$("it-file").click();};
$("it-file").onchange=async e=>{const input=e.target,file=input.files[0];input.value="";if(!file||busy)return;busy=true;
 try{if(file.size>MAX_IT_FILE||file.size<192)throw Error("IT file exceeds supported bounds");const {project:p,report}=importIT(await file.arrayBuffer());if(safeReplace(p)){status("IT opened. "+report.warnings.join(" "));$("module-report").textContent=report.preserved+". "+report.warnings.join(" ");}}
 catch(error){fail(error);}finally{busy=false;}};
$("it-export").onclick=()=>{try{const {buffer,report}=exportIT(project);download(buffer,"application/octet-stream","song.it");status("IT download requested. Keep .qt.json to preserve source bytes, edit history and receipts. "+report.warnings.join(" "));}catch(error){fail(error);}};
$("enable").onclick=enable;
$("volume").oninput=()=>{if(monitor)monitor.gain.setTargetAtTime(Number($("volume").value),ctx.currentTime,.01);};
$("play").onclick=()=>{if(!ready())return status("Enable audio first.");try{send({type:"start",plan:compile(project,ctx.sampleRate)});status("Playing a snapshot of the current arrangement.");}catch(e){fail(e);}};
$("stop").onclick=()=>{send({type:"stop"});$("position").textContent="Stopped";};
$("panic").onclick=()=>{panic();status("All voices stopped.");};
$("new").onclick=()=>{if(safeReplace(blank()))status("New project.");};
$("demo").onclick=()=>{if(safeReplace(demo()))status("Original machine sketch loaded.");};
$("title").onchange=()=>{project.title=$("title").value;mark();};
for(const id of ["bpm","speed"]){$(id).onchange=()=>{const old=project[id];try{const value=Number($(id).value);validate({...project,[id]:value});project[id]=value;mark();}catch(e){$(id).value=old;fail(e);}};}
$("pattern").onchange=()=>{pattern=Number($("pattern").value);row=channel=0;renderGrid();$("grid").focus();};
$("add-pattern").onclick=()=>{if(project.patterns.length<MAX_PATTERNS){project.patterns.push(emptyPattern());pattern=project.patterns.length-1;row=channel=0;sync();mark();}};
$("apply-orders").onclick=()=>{try{const raw=$("orders").value.trim();if(!/^\d+(?:\s*,\s*\d+)*$/.test(raw)||raw.length>128)throw new Error("Use comma-separated pattern numbers");const orders=raw.split(",").map(Number);validate({...project,orders});project.orders=orders;mark();status("Order list applied.");}catch(e){$("orders").value=project.orders.join(",");fail(e);}};
$("sample").onchange=()=>{sample=Number($("sample").value);renderSample();$("grid").focus();};
$("edit").onclick=()=>{setEdit(!editing);$("grid").focus();};$("off").onclick=()=>write([-1,0],true);$("clear").onclick=()=>write(null);
$("wipe").onclick=()=>{if(confirm("Clear this pattern?")){project.patterns[pattern]=emptyPattern();mark();renderGrid();}};
$("oct-down").onclick=()=>{octave=Math.max(0,octave-1);renderKeys();};$("oct-up").onclick=()=>{octave=Math.min(7,octave+1);renderKeys();};
$("grid").onclick=e=>{const td=e.target.closest("td[data-row]");if(td){row=Number(td.dataset.row);channel=Number(td.dataset.channel);renderGrid();$("grid").focus();}};
window.addEventListener("keydown",e=>{
 if(e.ctrlKey||e.metaKey||e.altKey||e.target?.matches("input,select,textarea,[contenteditable=true]"))return;
 if(document.activeElement===$("grid")){
  const moves={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]};
  if(moves[e.code]){e.preventDefault();const [dr,dc]=moves[e.code];row=(row+dr+ROWS)%ROWS;channel=(channel+dc+CHANNELS)%CHANNELS;renderGrid(true);return;}
  if(e.code==="Space"){e.preventDefault();if(!e.repeat)setEdit(!editing);return;}
  if(e.code==="Delete"){e.preventDefault();if(!e.repeat)write(null);return;}
 }
 const note=keyNote(e.code,octave);if(note===null)return;e.preventDefault();if(e.repeat||held.has(e.code)||!project.samples[sample])return;
 held.add(e.code);if(ready())send({type:"on",slot:KEYS.indexOf(e.code),note,sample});if(editing)write([note,sample],true);renderKeys();
});
window.addEventListener("keyup",e=>{if(held.delete(e.code)){e.preventDefault();send({type:"off",slot:KEYS.indexOf(e.code)});renderKeys();}});
window.addEventListener("blur",panic);document.addEventListener("visibilitychange",()=>{if(document.hidden)panic();});
window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue="";}});
for(const [button,input] of [["wav","wav-file"],["raw","raw-file"],["open","project-file"]])$(button).onclick=()=>{if(!busy)$(input).click();};
async function readFile(e,kind){
 const input=e.target,file=input.files[0];input.value="";if(!file||busy)return;busy=true;
 try{
  if(file.size===0||file.size>(kind==="project"?MAX_PROJECT:kind==="raw"?MAX_RAW:MAX_FILE))throw new Error("File exceeds supported size or is empty");
  if(kind==="project"){const p=deserialize(await file.text());if(safeReplace(p))status("Project opened.");}
  else{const bytes=await file.arrayBuffer();const decoded=kind==="raw"?rawPCM(bytes,file.name,rawLab.options()):wav(bytes,file.name);const s={...decoded,source:new Uint8Array(bytes),original:decoded.pcm.slice(),originalInterpretation:{schema:"qt.source-decoding.v1",kind,...decoded.interpretation},edits:[]};project=appendSample(project,s);sample=project.samples.length-1;bank();sync();mark();status("Imported "+s.name+" — ready for Keyjazz.");}
 }catch(e){fail(e);}finally{busy=false;}
}
$("wav-file").onchange=e=>readFile(e,"wav");$("raw-file").onchange=e=>readFile(e,"raw");$("project-file").onchange=e=>readFile(e,"project");
function download(data,type,name){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
$("save").onclick=()=>{try{download(serialize(project),"application/json","song.qt.json");mark(false);status("Project download requested. Keep the exported file.");}catch(e){fail(e);}};
$("export").onclick=()=>{
 if(worker)return;
 try{validate(project);worker=new Worker(new URL("./export-worker.js",import.meta.url),{type:"module"});$("export").disabled=true;status("Rendering WAV from current snapshot...");
  const done=()=>{worker?.terminate();worker=null;$("export").disabled=false;};
  worker.onmessage=({data:m})=>{try{if(m.error)throw new Error(m.error);download(m.buffer,"audio/wav","song.wav");status("WAV rendered: "+m.frames+" frames, "+m.clipped+" clipped frames.");}catch(e){fail(e);}finally{done();}};
  worker.onerror=e=>{fail(new Error(e.message||"Render worker failed"));done();};worker.postMessage(project);
 }catch(e){worker?.terminate();worker=null;$("export").disabled=false;fail(e);}
};
quantumLab=mountQuantumForge({getProject:()=>project,getSample:()=>project.samples[sample],getSampleIndex:()=>sample,getAudioPreview:()=>audioPreview,
 addSample:s=>{project=appendSample(project,s);sample=project.samples.length-1;bank();sync();mark();},
 saveInstrument:s=>{const p=blank();p.title=s.name.slice(0,80);p.samples=[s];download(serialize(p),"application/json","instrument.qt.json");status("Portable instrument download requested; PCM and reproducibility receipt included.");},download,fail,status,focus:()=>$("grid").focus({preventScroll:true})});
signalLab=mountSignalForge({getSample:()=>project.samples[sample],getProject:()=>project,
 replaceSample:s=>{const candidate={...project,samples:project.samples.map((old,i)=>i===sample?s:old)};validate(candidate);project=candidate;bank();sync();mark();},
 addSample:s=>{project=appendSample(project,{...s,original:s.pcm.slice()});sample=project.samples.length-1;bank();sync();mark();},
 configure:settings=>{const candidate={...project,...settings};validate(candidate);if(candidate.effects)validateEffects(candidate.effects,ctx?.sampleRate??48000);project=candidate;bank();mark();status("Mixer/effects applied; playback state reset.");},fail,status,focus:()=>$("grid").focus({preventScroll:true})});
rawLab=mountRawForge({getSample:()=>project.samples[sample],
 validateCandidate:s=>validate({...project,samples:project.samples.map((old,i)=>i===sample?s:old)}),
 replaceSample:s=>{const candidate={...project,samples:project.samples.map((old,i)=>i===sample?s:old)};validate(candidate);project=candidate;bank();mark();},
 addSample:s=>{const candidate={...project,samples:[...project.samples,...(Array.isArray(s)?s:[s])]};validate(candidate);project=candidate;sample=project.samples.length-1;bank();sync();mark();},fail,status,focus:()=>$("grid").focus({preventScroll:true})});
sync();mark(false);
