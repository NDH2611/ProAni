import {readFileSync} from 'node:fs';
import {createGate,loadHashes} from './home-gate.mjs';
import {readState,saveState,installPasskey} from './policy.mjs';
const mode=process.env.PROANI_GATE_MODE;
const verifiedRequests=new WeakSet();
let hashes=null;
if(mode==='legacy-fixture'){
 if(!/^proanigatefixture[a-f0-9]+$/.test(process.env.PROANI_GATE_PROJECT||''))throw Error('Fixture mode refused');
 hashes=loadHashes(readFileSync('/run/proani/gate-hashes.json','utf8'));
}else if(mode!=='passkey')throw Error('Unknown mode');
const server=createGate(hashes,{allowVerifiedSession:req=>verifiedRequests.has(req)});
if(mode==='passkey'){
 const path='/state/state.json';const state=readState(path);
 const lib=await import('@simplewebauthn/server');
 installPasskey(server,{markVerified:req=>verifiedRequests.add(req),state,save:s=>saveState(path,s),lib,html:readFileSync(new URL('./index.html',import.meta.url)),js:readFileSync(new URL('./browser.mjs',import.meta.url)),quick:{html:readFileSync(new URL('./quick.html',import.meta.url)),js:readFileSync(new URL('./quick-browser.mjs',import.meta.url))}});
}
server.listen(8080,'0.0.0.0');
