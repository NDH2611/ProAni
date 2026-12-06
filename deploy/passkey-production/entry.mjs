import {readFileSync} from 'node:fs';
import {createGate,loadHashes,authorized} from './home-gate.mjs';
import {readState,saveState,installPasskey} from './policy.mjs';
const hashes=loadHashes(readFileSync('/run/proani/gate-hashes.json','utf8'));
const server=createGate(hashes);
if(process.env.PROANI_GATE_MODE==='legacy-fixture'){
 if(!/^proanigatefixture[a-f0-9]+$/.test(process.env.PROANI_GATE_PROJECT||''))throw Error('Fixture mode refused');
}else{
 if(process.env.PROANI_GATE_MODE!=='passkey')throw Error('Unknown mode');
 const path='/state/state.json';const state=readState(path);
 const lib=await import('@simplewebauthn/server');
 installPasskey(server,{state,save:s=>saveState(path,s),lib,authorized,hashes,html:readFileSync(new URL('./index.html',import.meta.url)),js:readFileSync(new URL('./browser.mjs',import.meta.url))});
}
server.listen(8080,'0.0.0.0');
