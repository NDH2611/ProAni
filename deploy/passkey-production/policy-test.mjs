import assert from 'node:assert/strict';import http from 'node:http';import {once} from 'node:events';import {randomBytes,createHash} from 'node:crypto';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {newAccount,newTotp,saveState,readState,installPasskey} from './policy.mjs';import {createGate,loadHashes,authorized} from '../home-gate.mjs';
// Fake verifier deliberately tests integration policy, not WebAuthn cryptography.
const a=newTotp(),b=newTotp(),origin='https://test.example.ts.net',host='test.example.ts.net';let t=100000;let saved={version:1,origin,accounts:{hoa:{...newAccount().record,enrollment:'a'.repeat(64),totp:a.record},huong:{...newAccount().record,totp:b.record}}};const dir=mkdtempSync(join(tmpdir(),'proani-pk-test-')),file=join(dir,'state.json');saveState(file,saved);
const tokens={hoa:randomBytes(32).toString('hex'),huong:randomBytes(32).toString('hex')};const hashes=loadHashes(JSON.stringify(Object.fromEntries(Object.entries(tokens).map(([u,v])=>[u,createHash('sha256').update(v).digest('hex')]))));
const auth=u=>'Basic '+Buffer.from(u+':'+tokens[u]).toString('base64');let n=0,seen=0,upCookie='';const ok=(name,f)=>{f();n++;console.log('PASS '+name);};
const lib={generateRegistrationOptions:async o=>({challenge:randomBytes(32).toString('hex'),rpID:o.rpID}),generateAuthenticationOptions:async o=>({challenge:randomBytes(32).toString('hex'),rpID:o.rpID}),verifyRegistrationResponse:async o=>{assert.equal(o.expectedOrigin,origin);assert.equal(o.expectedRPID,host);assert.equal(o.requireUserVerification,true);return {verified:o.response.challenge===o.expectedChallenge,registrationInfo:{credential:{id:o.response.id,publicKey:new Uint8Array([1,2,3]),counter:0}}};},verifyAuthenticationResponse:async o=>{assert.equal(o.expectedOrigin,origin);assert.equal(o.expectedRPID,host);assert.equal(o.requireUserVerification,true);return {verified:o.response.challenge===o.expectedChallenge&&o.response.id===o.credential.id,authenticationInfo:{newCounter:o.credential.counter+1}};}};
const upstream=http.createServer((q,r)=>{seen++;upCookie=q.headers.cookie||'';r.end('upstream');});upstream.listen(0,'127.0.0.1');await once(upstream,'listening');
const verified=new WeakSet();const gate=createGate(null,{host:'127.0.0.1',port:upstream.address().port,allowVerifiedSession:r=>verified.has(r)});installPasskey(gate,{markVerified:r=>verified.add(r),state:readState(file),save:s=>{saveState(file,s);saved=readState(file);},lib,authorized,hashes,html:'test page',js:'test script',now:()=>t});gate.listen(0,'127.0.0.1');await once(gate,'listening');
const prefix='/ProAni/_passkey/';
function request(path,{u=null,cookie,body,method=body===undefined?'GET':'POST',orig=origin,hostname=host}={}){return new Promise((resolve,reject)=>{const headers={host:hostname};if(u)headers.authorization=auth(u);if(cookie)headers.cookie=cookie;if(body!==undefined)Object.assign(headers,{'content-type':'application/json','origin':orig,'x-proani-passkey':'1'});const q=http.request({host:'127.0.0.1',port:gate.address().port,path,method,headers},r=>{const data=[];r.on('data',c=>data.push(c));r.on('end',()=>{const text=Buffer.concat(data).toString();let j;try{j=JSON.parse(text)}catch{}resolve({status:r.statusCode,headers:r.headers,j,cookie:r.headers['set-cookie']?.[0]?.split(';')[0]});});});q.on('error',reject);q.end(body===undefined?undefined:JSON.stringify(body));});}
try{
 let r=await request('/ProAni/',{u:null});ok('guest redirected without a Basic challenge',()=>{assert.equal(r.status,302);assert.equal(r.headers['www-authenticate'],undefined);});
 r=await request('/ProAni/',{u:'hoa'});ok('Basic alone redirects before backend',()=>{assert.equal(r.status,302);assert.equal(seen,0);});
 r=await request('/ProAni/api/v1/books/diary',{u:'hoa'});ok('Basic alone cannot access API',()=>assert.equal(r.status,401));
 r=await request('/ProAni/',{hostname:'other.example.ts.net'});ok('wrong Host denied',()=>assert.equal(r.status,401));
 for(const path of ['/ProAni/quick','/ProAni/quick/','/ProAni/quick-approve?ticket=old']){
  const legacy=await request(path);
  ok('Legacy link goes to the sign-in door '+path,()=>{assert.equal(legacy.status,302);assert.equal(legacy.headers.location,prefix);});
 }
 r=await request(prefix+'quick/approve',{body:{}});ok('Quick approval endpoint retired',()=>assert.equal(r.status,404));
 r=await request(prefix);let c=r.cookie;ok('secure independent session cookie',()=>assert.match(r.headers['set-cookie'][0],/Secure; HttpOnly; SameSite=Strict/));
 r=await request(prefix+'register/options',{cookie:c,body:{account:'hoa',code:'a'.repeat(64)}});ok('Signed-out session cannot enroll',()=>assert.equal(r.status,403));
 const signIn=(account,code)=>request(prefix+'totp/verify',{cookie:c,body:{account,code}});
 const hoaSession=(await signIn('hoa',a.codes[0])).cookie;
 c=(await request(prefix)).cookie;
 const huongSession=(await signIn('huong',b.codes[0])).cookie;
 r=await request(prefix+'register/options',{cookie:hoaSession,body:{},orig:'https://evil.example'});ok('wrong Origin denied',()=>assert.equal(r.status,403));
 r=await request(prefix+'register/options',{cookie:hoaSession,body:{account:'huong'}});const challenge=r.j.challenge;
 r=await request(prefix+'register/verify',{cookie:huongSession,body:{challenge,id:'credentialA'}});ok('registration challenge cannot cross authenticated sessions',()=>assert.equal(r.status,400));
 r=await request(prefix+'register/verify',{cookie:hoaSession,body:{challenge,id:'credentialA'}});ok('registration persists only for the signed-in account',()=>{assert.equal(r.status,200);assert.equal(saved.accounts.hoa.enrollment,null);assert.equal(saved.accounts.hoa.credential.id,'credentialA');assert.equal(saved.accounts.huong.credential,null);});
 r=await request(prefix+'register/options',{cookie:hoaSession,body:{}});ok('existing Passkey cannot be replaced online',()=>assert.equal(r.status,403));
 await request(prefix+'logout',{cookie:hoaSession,body:{}});
 c=(await request(prefix)).cookie;
 r=await request(prefix+'auth/options',{cookie:c,body:{account:'hoa'}});const expired=r.j.challenge;t+=120001;r=await request(prefix+'auth/verify',{cookie:c,body:{challenge:expired,id:'credentialA'}});ok('expired challenge denied',()=>assert.equal(r.status,400));
 r=await request(prefix+'auth/options',{cookie:c,body:{account:'hoa'}});const proof={challenge:r.j.challenge,id:'credentialA'};r=await request(prefix+'auth/verify',{cookie:c,body:proof});const next=r.cookie;ok('assertion rotates session and stores counter',()=>{assert.equal(r.status,200);assert.notEqual(next,c);assert.equal(saved.accounts.hoa.credential.counter,1);});
 r=await request(prefix+'auth/verify',{cookie:c,body:proof});ok('replay of prior session rejected',()=>assert.equal(r.status,403));
 r=await request(prefix+'auth/verify',{cookie:next,body:proof});ok('replay of assertion in new session rejected',()=>assert.equal(r.status,400));
 r=await request('/ProAni/',{cookie:next+'; PHPSESSION=fixture'});ok('authenticated request forwarded without passkey cookie',()=>{assert.equal(r.status,200);assert.equal(seen,1);assert.equal(upCookie,'PHPSESSION=fixture');});
 r=await request(prefix+'auth/options',{cookie:next,body:{account:'huong'}});ok('authenticated session cannot switch accounts',()=>assert.equal(r.status,400));
 r=await request(prefix+'logout',{cookie:next,body:{}});ok('logout clears session',()=>assert.equal(r.status,200));r=await request('/ProAni/',{cookie:next});ok('logged out session no longer forwards',()=>assert.equal(r.status,302));
 console.log(`TOTAL: ${n}/${n} PASS (mock verifier policy, not real WebAuthn)`);
}finally{gate.closeAllConnections();upstream.closeAllConnections();await Promise.all([new Promise(r=>gate.close(r)),new Promise(r=>upstream.close(r))]);rmSync(dir,{recursive:true,force:true});}
