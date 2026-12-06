import assert from 'node:assert/strict';
import http from 'node:http';
import {createHash,randomBytes} from 'node:crypto';
import {once} from 'node:events';
import {createGate,loadHashes,authorized} from './home-gate.mjs';
const tokens={hoa:randomBytes(32).toString('hex'),huong:randomBytes(32).toString('hex')};
const hex=s=>createHash('sha256').update(s).digest('hex');
const raw=JSON.stringify({hoa:hex(tokens.hoa),huong:hex(tokens.huong)});
const hashes=loadHashes(raw);
const auth=(u,t=tokens[u])=>'Basic '+Buffer.from(u+':'+t).toString('base64');
let pass=0;function ok(name,fn){fn();console.log('PASS '+name);pass++;}
ok('invalid credential file rejected',()=>assert.throws(()=>loadHashes('{}')));
ok('duplicate credential rejected',()=>assert.throws(()=>loadHashes(JSON.stringify({hoa:hex(tokens.hoa),huong:hex(tokens.hoa)}))));
ok('both independent credentials accepted',()=>{assert(authorized(auth('hoa'),hashes));assert(authorized(auth('huong'),hashes));});
ok('wrong account token rejected',()=>assert(!authorized(auth('hoa',tokens.huong),hashes)));
ok('malformed credentials rejected',()=>assert(!authorized('Basic !!!',hashes)));
let seen=[];const origin=http.createServer((q,s)=>{let body=[];q.on('data',b=>body.push(b));q.on('end',()=>{seen.push({headers:q.headers,url:q.url,body:Buffer.concat(body).toString()});s.writeHead(200,{'cache-control':'public, max-age=3600','set-cookie':'PROANI_SESSION=fixture; Secure; HttpOnly; SameSite=Strict'});s.end('origin');});});
origin.listen(0,'127.0.0.1');await once(origin,'listening');
const gate=createGate(hashes,{host:'127.0.0.1',port:origin.address().port});gate.listen(0,'127.0.0.1');await once(gate,'listening');
const base='http://127.0.0.1:'+gate.address().port;
async function req(path,options={}){return fetch(base+path,{redirect:'manual',...options});}
try{
 let r=await req('/ProAni/');ok('guest rejected before origin',()=>{assert.equal(r.status,401);assert.equal(seen.length,0);assert.match(r.headers.get('www-authenticate'),/^Basic/);});
 r=await req('/ProAni/api/v1/books/diary',{headers:{authorization:auth('hoa','0'.repeat(64))}});ok('wrong token blocks API',()=>{assert.equal(r.status,401);assert.equal(seen.length,0);});
 r=await req('/ProAni/',{headers:{authorization:auth('hoa'),'x-forwarded-proto':'http','x-real-ip':'1.2.3.4','tailscale-user-login':'fake'}});await r.text();ok('authenticated request reaches fixed origin and strips identity headers',()=>{assert.equal(r.status,200);assert(!seen[0].headers.authorization);assert(!seen[0].headers['x-forwarded-proto']);assert(!seen[0].headers['x-real-ip']);assert(!seen[0].headers['tailscale-user-login']);});
 ok('session cookie preserved and response not cached',()=>{assert.match(r.headers.get('set-cookie'),/Secure/);assert.equal(r.headers.get('cache-control'),'no-store');});
 r=await req('/ProAni/api/v1/auth/login',{method:'POST',headers:{authorization:auth('huong'),'content-type':'application/json','x-csrf-token':'fixture'},body:'{"test":true}'});await r.text();ok('POST streamed and CSRF header preserved',()=>{assert.equal(r.status,200);assert.equal(seen[1].body,'{"test":true}');assert.equal(seen[1].headers['x-csrf-token'],'fixture');});
 r=await req('/other',{headers:{authorization:auth('hoa')}});ok('unrelated path denied',()=>{assert.equal(r.status,404);assert.equal(seen.length,2);});
 r=await req('/ProAni/',{method:'PUT',headers:{authorization:auth('hoa')}});ok('unsupported method denied',()=>assert.equal(r.status,405));
 r=await req('/ProAni',{headers:{authorization:auth('hoa')}});ok('relative redirect',()=>{assert.equal(r.status,302);assert.equal(r.headers.get('location'),'/ProAni/');});
 console.log(`Gate unit/loopback: ${pass}/${pass} PASS`);
}finally{gate.closeAllConnections();origin.closeAllConnections();await Promise.all([new Promise(r=>gate.close(r)),new Promise(r=>origin.close(r))]);}
