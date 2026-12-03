import {renderWav} from "./engine.js";
self.onmessage=({data})=>{try{const result=renderWav(data);self.postMessage(result,[result.buffer]);}catch(e){self.postMessage({error:String(e.message||e)});}};
