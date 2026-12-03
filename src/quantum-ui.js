import {GENERATOR_SCHEMA,GENERATOR_PRESETS,validateGenerator} from './generator-contract.js';
import {spectrum,pcmBytes,sha256} from './raw-forge.js';

// Display consumes bounded generator snapshots and audio telemetry. It never
// schedules a note or advances an engine clock.
export function mountQuantumForge({getProject,getSample,getSampleIndex,addSample,saveInstrument,download,fail,status,focus,getAudioPreview}){
 const host=document.getElementById('quantum-workbench'),$=id=>document.getElementById(id);
 host.innerHTML=`<h2>QUANTUM FORGE / COMPUTATIONAL INSTRUMENTS</h2>
 <div class="strip"><label>Preset <select id="quantum-preset"></select></label><label>Engine <select id="quantum-engine"></select></label><button id="quantum-load-recipe">Load selected recipe / visuals</button></div>
 <p id="quantum-description" class="hint"></p>
 <div class="strip"><label>Rate Hz <input id="quantum-rate" type="number" min="8000" max="96000" step="1" value="22050"></label><label>Seconds <input id="quantum-duration" type="number" min="0.02" max="4" step="0.01" value="2"></label><label>Seed <input id="quantum-seed" type="number" min="0" max="4294967295" step="1" value="42"></label></div>
 <div id="quantum-parameters" class="strip"></div>
 <div class="strip"><button id="quantum-render">Render to playable sample</button><button id="quantum-save">Save selected instrument</button><button id="quantum-receipt">Download selected receipt</button><label><input id="quantum-visual-enable" type="checkbox" checked>Geometry / state display</label></div>
 <p class="hint">Rendering uses a bounded worker. The new sample becomes selected: play Z/S/X/D/C… or Q/2/W/3/E… on the tracker. No Python is needed for playback. Keep the saved PCM with its recipe. Seed is reserved in these deterministic engines.</p>
 <canvas id="quantum-wave" width="640" height="110" aria-label="Generated sample waveform"></canvas><canvas id="quantum-spectrum" width="640" height="100" aria-label="Generated sample spectrum"></canvas>
 <div class="strip"><label>Manual preview <input id="quantum-scrub" type="range" min="0" max="1000" step="1" value="0"></label><output id="quantum-clock">Manual preview — render or load an instrument.</output></div>
 <canvas id="quantum-state" width="640" height="220" aria-label="Mathematical geometry or state visualization"></canvas>
 <pre id="quantum-receipt-preview" class="hint" style="white-space:pre-wrap;overflow-wrap:anywhere"></pre>`;
 const descriptions={
  torus:'ARTISTIC MAPPING · x(t)=sin(2πft+phase1+depth·sin(2π·ratio·f·t+phase2)). Two phases map to a torus and Lissajous curve. Irrational presets are finite binary64 approximations; high modulation can alias.',
  qutrit:'NUMERICAL SIMULATION + ARTISTIC MAPPING · ψ is a normalized complex 3-vector. H=[[d0,g01,g02],[g01,d1,g12],[g02,g12,d2]] is Hermitian. Unitary Cayley steps approximate exp(−iHt); populations and relative phase control three carriers. This is classical computation.',
  walk:'NUMERICAL SIMULATION + ARTISTIC MAPPING · A Hadamard coin and conditional left/right shift act on an odd periodic ring. Final Born probabilities and complex phase control sound. Manual history is simulation-step preview; playback uses the final distribution.',
  trajectory:'ARTISTIC MAPPING · Explicit finite numeric series are min-max normalized and linearly interpolated. Constant series map to 0.5. The target controls a bounded musical parameter; no expression execution or physical theory is implied.'
 };
 const ranges={f:[20,4000,.01],amplitude:[0,.8,.01],attack:[0,1,.001],release:[0,1,.001],ratio:[.125,8,.001],depth:[0,8,.01],phase1:[-2*Math.PI,2*Math.PI,.01],phase2:[-2*Math.PI,2*Math.PI,.01],oscillators:[1,4,1],g01:[-20,20,.1],g12:[-20,20,.1],g02:[-20,20,.1],d0:[-20,20,.1],d1:[-20,20,.1],d2:[-20,20,.1],phaseMix:[0,1,.01],sites:[3,63,2],steps:[0,256,1]};
 const labels={f:'Base Hz',amplitude:'Amplitude',attack:'Attack s',release:'Release s',ratio:'Ratio',depth:'Depth',phase1:'Initial phase 1',phase2:'Initial phase 2',oscillators:'Oscillators',stereo:'Stereo phase offset',g01:'Coupling 0↔1',g12:'Coupling 1↔2',g02:'Coupling 0↔2',d0:'Energy 0',d1:'Energy 1',d2:'Energy 2',initial:'Initial state',phaseMix:'Phase mapping',sites:'Ring sites (odd)',steps:'Walk steps',initialCoin:'Initial coin',series:'Numeric series (JSON array)',target:'Modulation target'};
 const choices={initial:['zero','one','two','equal','phase'],initialCoin:['zero','balanced'],target:['pitch','amplitude','cutoff','pan','phase','grain','rhythm']};
 const option=(select,value,label)=>{const el=document.createElement('option');el.value=String(value);el.textContent=label;select.append(el);};
 GENERATOR_PRESETS.forEach((preset,i)=>option($('quantum-preset'),i,preset.name));
 for(const engine of ['torus','qutrit','walk','trajectory'])option($('quantum-engine'),engine,engine.toUpperCase());
 let descriptor=GENERATOR_PRESETS[0].descriptor,worker=null,timer=null,previewSample=null,visual=null,installedIndex=-1,synchronizable=false,lastFrame=-1,lastLive=false,lastPaint=0,disposed=false;
 const waveCache=document.createElement('canvas');waveCache.width=640;waveCache.height=110;
 const guard=fn=>()=>{try{fn();}catch(error){fail(error);}};
 const number=id=>{const field=$(id);if(field.value.trim()==='')throw Error('Enter a number for '+id);return Number(field.value);};
 function fillDescriptor(input){
  const candidate=validateGenerator(input);descriptor=candidate;
  $('quantum-engine').value=candidate.engine;$('quantum-rate').value=candidate.rate;$('quantum-duration').value=candidate.duration;$('quantum-seed').value=candidate.seed;
  $('quantum-description').textContent=descriptions[candidate.engine];
  const fields=$('quantum-parameters');fields.replaceChildren();
  for(const [key,value] of Object.entries(candidate.parameters)){
   const label=document.createElement('label');label.textContent=(labels[key]??key)+' ';
   let field;
   if(key==='series'){field=document.createElement('textarea');field.rows=3;field.cols=48;field.maxLength=120*1024;field.value=JSON.stringify(value);}
   else if(choices[key]){field=document.createElement('select');for(const choice of choices[key])option(field,choice,choice);field.value=value;}
   else{field=document.createElement('input');field.type=typeof value==='boolean'?'checkbox':'number';if(field.type==='checkbox')field.checked=value;else{field.value=value;const limit=ranges[key];if(limit){[field.min,field.max,field.step]=limit.map(String);}if(key==='depth'&&candidate.engine==='trajectory')field.max='1';}}
   field.id='quantum-param-'+key;label.append(field);fields.append(label);
  }
 }
 function readDescriptor(){
  const parameters={};
  for(const [key,value] of Object.entries(descriptor.parameters)){
   const field=$('quantum-param-'+key);
   if(key==='series'){if(field.value.length>120*1024)throw Error('Trajectory text exceeds 120 KiB');parameters[key]=JSON.parse(field.value);}
   else parameters[key]=typeof value==='boolean'?field.checked:typeof value==='string'?field.value:number(field.id);
  }
  return validateGenerator({schema:GENERATOR_SCHEMA,engine:$('quantum-engine').value,version:1,rate:number('quantum-rate'),duration:number('quantum-duration'),seed:number('quantum-seed'),parameters});
 }
 function selectedGenerator(){const sample=getSample();if(!sample?.generator?.descriptor)throw Error('Select a QUANTUM FORGE instrument');return sample;}
 function busy(value){for(const el of host.querySelectorAll('button,input,select,textarea'))el.disabled=value;$('quantum-render').textContent=value?'Rendering…':'Render to playable sample';}
 function finish(active){if(worker!==active)return;clearTimeout(timer);timer=null;worker.terminate();worker=null;busy(false);}
 function cachePCM(sample){
  const c=waveCache.getContext('2d'),frames=sample.pcm.length/sample.channels,w=waveCache.width,h=waveCache.height;
  c.fillStyle='#0b151c';c.fillRect(0,0,w,h);c.strokeStyle='#8cd7c6';c.beginPath();
  for(let x=0;x<w;x++){
   const first=Math.floor(x*frames/w),last=Math.min(frames,Math.max(first+1,Math.floor((x+1)*frames/w)));let lo=32767,hi=-32768;
   for(let f=first;f<last;f++)for(let channel=0;channel<sample.channels;channel++){const value=sample.pcm[f*sample.channels+channel];lo=Math.min(lo,value);hi=Math.max(hi,value);}
   c.moveTo(x,h/2-hi*h/65536);c.lineTo(x,h/2-lo*h/65536);
  }c.stroke();
  const result=spectrum(sample),cv=$('quantum-spectrum'),ctx=cv.getContext('2d');ctx.fillStyle='#0b151c';ctx.fillRect(0,0,cv.width,cv.height);ctx.fillStyle='#d8b777';
  for(let i=0;i<result.magnitudes.length;i++){const db=20*Math.log10(Math.max(1e-6,result.magnitudes[i])),height=Math.max(0,Math.min(1,(db+80)/80))*cv.height;ctx.fillRect(i*cv.width/result.magnitudes.length,cv.height-height,Math.max(1,cv.width/result.magnitudes.length),height);}
  ctx.fillStyle='#91a9ad';ctx.font='12px monospace';ctx.fillText('First 256 frames / mono DFT / −80…0 dB amplitude',8,14);
 }
 function setPreview(sample,states,canSync){
  previewSample=sample;visual=states;installedIndex=getSampleIndex();synchronizable=canSync;lastFrame=-1;
  $('quantum-scrub').value='0';cachePCM(sample);
  $('quantum-receipt-preview').textContent=JSON.stringify(sample.generator.receipt,null,2);
  paint(0,false);
 }
 function run(input,mode,selected=null){
  if(worker)return;
  const before=getProject(),request=validateGenerator(input),active=new Worker(new URL('./generator-worker.js',import.meta.url),{type:'module'});
  worker=active;busy(true);status(mode==='render'?'Rendering mathematical instrument in worker…':'Reconstructing optional visual snapshots from selected recipe…');
  timer=setTimeout(()=>{if(worker===active){finish(active);fail(Error('Generator exceeded 20-second workbench deadline; project preserved'));}},20000);
  active.onmessage=async({data})=>{
   if(worker!==active)return;
   try{
    if(data.error)throw Error(data.error);
    if(getProject()!==before)throw Error('Project changed during generation; render again');
    if(mode==='render'){
     const candidate={...data.sample,original:data.sample.pcm.slice()};addSample(candidate);
     setPreview(getSample(),data.visual,true);status('Generated '+candidate.name+'. Keyboard audition and pattern entry are ready.');focus();
    }else{
     const hash=await sha256(pcmBytes(selected));
     if(worker!==active)return;
     if(getProject()!==before||getSample()!==selected)throw Error('Selection/project changed while loading recipe; try again');
     const same=hash===data.receipt.pcmSHA256&&selected.rate===data.receipt.rate&&selected.channels===data.receipt.channels;
     setPreview(selected,data.visual,same);
     status(same?'Loaded saved recipe and matching PCM visual state. Ready for Keyjazz.':'Loaded recipe. Stored PCM or its rate/channel layout differs from regeneration; visuals remain manual recipe previews.');
    }
   }catch(error){fail(error);}finally{finish(active);}
  };
  active.onerror=error=>{if(worker===active){fail(Error(error.message||'Generator worker failed'));finish(active);}};
  try{active.postMessage(request);}catch(error){finish(active);throw error;}
 }
 $('quantum-preset').onchange=guard(()=>fillDescriptor(GENERATOR_PRESETS[Number($('quantum-preset').value)].descriptor));
 $('quantum-engine').onchange=guard(()=>{const index=GENERATOR_PRESETS.findIndex(p=>p.descriptor.engine===$('quantum-engine').value);$('quantum-preset').value=index;fillDescriptor(GENERATOR_PRESETS[index].descriptor);});
 $('quantum-render').onclick=guard(()=>run(readDescriptor(),'render'));
 $('quantum-load-recipe').onclick=guard(()=>{const sample=selectedGenerator();fillDescriptor(sample.generator.descriptor);$('quantum-preset').value='';run(descriptor,'preview',sample);});
 $('quantum-save').onclick=guard(()=>saveInstrument(selectedGenerator()));
 $('quantum-receipt').onclick=guard(()=>{const sample=selectedGenerator();download(JSON.stringify(sample.generator,null,2),'application/json','quantum-instrument-receipt.json');status('Selected instrument recipe/receipt download requested. Keep its PCM project too.');});
 $('quantum-scrub').oninput=()=>{lastFrame=-1;paint(Number($('quantum-scrub').value)/1000,false);};
 $('quantum-visual-enable').onchange=()=>{lastFrame=-1;};

 function nearest(points,time){let result=0;for(let i=1;i<points.length;i++){if(Math.abs(points[i].time-time)<Math.abs(points[result].time-time))result=i;}return result;}
 function path(c,points,map,color){c.strokeStyle=color;c.beginPath();for(let i=0;i<points.length;i++){const [x,y]=map(points[i]);i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();}
 function dot(c,x,y,color='#e6c279'){c.fillStyle=color;c.beginPath();c.arc(x,y,5,0,2*Math.PI);c.fill();}
 function paint(fraction,live){
  if(!previewSample||!visual)return;
  const frames=previewSample.pcm.length/previewSample.channels,position=Math.max(0,Math.min(frames-1,Math.round(fraction*(frames-1))));
  const receipt=previewSample.generator.receipt,modelPosition=Math.round(fraction*(receipt.frames-1)),duration=receipt.frames/receipt.rate,time=modelPosition/receipt.rate;
  const wave=$('quantum-wave'),wc=wave.getContext('2d');wc.drawImage(waveCache,0,0);wc.strokeStyle='#e6c279';wc.beginPath();wc.moveTo(position/frames*wave.width,0);wc.lineTo(position/frames*wave.width,wave.height);wc.stroke();
  $('quantum-clock').dataset.mode=live?'audio':'manual';$('quantum-clock').dataset.frame=modelPosition;
  $('quantum-clock').textContent=(live?'Audio frame snapshot':'Manual recipe preview')+' · '+(live?'frame ':'model frame ')+modelPosition+' · '+time.toFixed(3)+' s'+(!synchronizable?' · PCM or layout differs':'');
  if(live)$('quantum-scrub').value=Math.round(fraction*1000);
  const cv=$('quantum-state'),c=cv.getContext('2d'),w=cv.width,h=cv.height;c.fillStyle='#0b151c';c.fillRect(0,0,w,h);c.font='12px monospace';c.lineWidth=1.5;
  if(!$('quantum-visual-enable').checked){c.fillStyle='#91a9ad';c.fillText('Geometry disabled; audio scheduling is unchanged.',12,24);return;}
  const points=visual.points??[],index=points.length?nearest(points,time):0,state=points[index];
  if(visual.engine==='torus'&&state){
   const projection=p=>[w*.28+p.x*45+p.z*15,h*.48+p.y*25-p.z*25];
   path(c,points,projection,'#436b67');const [x,y]=projection(state);dot(c,x,y);
   const lissajous=p=>[w*.77+p.lissajous[0]*65,h*.48+p.lissajous[1]*65];path(c,points,lissajous,'#5d8d9f');dot(c,...lissajous(state),'#b8d8e6');
   c.fillStyle='#c0d5ce';c.fillText('TORUS / first oscillator',12,h-15);c.fillText('LISSAJOUS',w*.67,h-15);
  }else if(visual.engine==='qutrit'&&state){
   const colors=['#8cd7c6','#e6c279','#a9b8ff'];
   for(let k=0;k<3;k++){
    path(c,points,p=>[16+p.time/duration*(w*.55-32),h-42-p.populations[k]*(h-64)],colors[k]);
    const x=w*.62+k*75;c.fillStyle=colors[k];c.fillRect(x,h-42-state.populations[k]*(h-64),42,state.populations[k]*(h-64));
    c.fillText('|'+k+'⟩ '+state.populations[k].toFixed(3),x-10,h-25);
    const [re,im]=state.amplitudes[k];c.font='10px monospace';c.fillText(re.toFixed(2)+(im<0?'':'+')+im.toFixed(2)+'i',x-12,h-7);c.font='12px monospace';
   }
   c.fillStyle='#c0d5ce';c.fillText('Population trajectories / norm '+state.norm.toFixed(12),12,16);
  }else if(visual.engine==='walk'&&visual.walk){
   const walk=visual.walk,history=walk.snapshots??[],step=history.length?history[Math.min(history.length-1,Math.round(fraction*(history.length-1)))]:null;
   const values=live?walk.probabilities:step?.probabilities??walk.probabilities,peak=Math.max(.01,...values);
   c.fillStyle='#8cd7c6';for(let i=0;i<values.length;i++){const bar=values[i]/peak*(h-65);c.fillRect(12+i*(w-24)/values.length,h-30-bar,Math.max(1,(w-24)/values.length-2),bar);}
   c.fillStyle='#c0d5ce';c.fillText(live?'Final distribution used by the audible instrument':'Manual simulation history: step '+(step?.step??walk.steps)+' / '+walk.steps,12,18);
   c.fillText('Periodic ring · '+walk.sites+' sites · probability scale 0…'+peak.toFixed(3),12,h-9);
  }else if(visual.engine==='trajectory'&&state){
   let lo=Infinity,hi=-Infinity;for(const point of points){lo=Math.min(lo,point.value);hi=Math.max(hi,point.value);}
   const map=p=>[16+p.time/duration*(w-32),h-36-(hi===lo?.5:(p.value-lo)/(hi-lo))*(h-64)];path(c,points,map,'#8cd7c6');dot(c,...map(state));
   c.fillStyle='#c0d5ce';c.fillText('Explicit trajectory → '+state.target+' · '+state.value.toPrecision(5),12,18);
  }else{c.fillStyle='#91a9ad';c.fillText('No visual snapshot available.',12,24);}
 }
 function animate(now){
  if(disposed)return;requestAnimationFrame(animate);if(document.hidden||!previewSample||now-lastPaint<50)return;lastPaint=now;
  const active=getAudioPreview?.(),installed=getProject().samples?.[installedIndex]===previewSample;
  const live=Boolean(synchronizable&&installed&&active&&active.sample===installedIndex&&Number.isFinite(active.position)&&active.position>=0);
  const frames=previewSample.pcm.length/previewSample.channels,fraction=live?Math.max(0,Math.min(1,active.position/Math.max(1,frames-1))):Number($('quantum-scrub').value)/1000;
  const frame=Math.round(fraction*Math.max(1,frames-1));
  if(frame!==lastFrame||live!==lastLive){lastFrame=frame;lastLive=live;paint(fraction,live);}
 }
 fillDescriptor(descriptor);requestAnimationFrame(animate);
 return {refresh(){lastFrame=-1;},dispose(){disposed=true;if(worker)finish(worker);}};
}
