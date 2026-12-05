import {generateSignal} from './signal.js';
self.onmessage=({data})=>{try{const sample=generateSignal(data);self.postMessage({sample},[sample.pcm.buffer]);}catch(error){self.postMessage({error:String(error.message||error)});}};
