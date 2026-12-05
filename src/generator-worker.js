import {generateInstrument} from './quantum.js';
let busy=false;
self.onmessage=async({data})=>{
 if(busy){self.postMessage({error:'Generator worker already has a pending render'});return;}
 busy=true;
 try{const result=await generateInstrument(data);self.postMessage(result,[result.sample.pcm.buffer]);}
 catch(error){self.postMessage({error:String(error.message||error)});}
 finally{busy=false;}
};
