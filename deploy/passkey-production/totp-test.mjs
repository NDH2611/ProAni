import assert from 'node:assert/strict';import http from 'node:http';import {once} from 'node:events';import {randomBytes,createHash} from 'node:crypto';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {newAccount,newTotp,base32,totpAt,saveState,readState,installPasskey} from './policy.mjs';import {createGate,loadHashes,authorized} from '../home-gate.mjs';
let n=0;function check(name,fn){fn();console.log('PASS '+name);n++;}
check('RFC 6238 SHA1 vector, six-digit truncation',()=>assert.equal(totpAt(Buffer.from('12345678901234567890').toString('hex'),1),'287082'));
check('base32 RFC 4648 vector',()=>assert.equal(base32(Buffer.from('foobar')),'MZXW6YTBOI'));
const dir=mkdtempSync(join(tmpdir(),'proani-totp-')),file=join(dir,'state.json'),origin='https://test.example.ts.net',host='test.example.ts.net';let t=1700000010000;const a=newTotp(),b=newTotp();const state={version:1,origin,accounts:{hoa:{...newAccount().record,totp:a.record},huong:{...newAccount().record,totp:b.record}}};saveState(file,state);
const tokens={hoa:randomBytes(32).toString('hex'),huong:randomBytes(32).toString('hex')};const hashes=loadHashes(JSON.stringify(Object.fromEntries(Object.entries(tokens).map(([u,v])=>[u,createHash('sha256').update(v).digest('hex')]))));const auth=u=>'Basic '+Buffer.from(u+':'+tokens[u]).toString('base64');
const gate=createGate(null);installPasskey(gate,{state:readState(file),save:s=>saveState(file,s),lib:{},authorized,hashes,html:'test',js:'test',now:()=>t});gate.listen(0,'127.0.0.1');await once(gate,'listening');const prefix='/ProAni/_passkey/';
function request(path,{u='hoa',cookie,body,orig=origin}={}){return new Promise((resolve,reject)=>{const headers={host};if(u)headers.authorization=auth(u);if(cookie)headers.cookie=cookie;if(body!==undefined)Object.assign(headers,{'content-type':'application/json',origin:orig,'x-proani-passkey':'1'});const q=http.request({host:'127.0.0.1',port:gate.address().port,path,method:body===undefined?'GET':'POST',headers},r=>{const chunks=[];r.on('data',c=>chunks.push(c));r.on('end',()=>{let j;try{j=JSON.parse(Buffer.concat(chunks))}catch{}resolve({status:r.statusCode,j,cookie:r.headers['set-cookie']?.[0]?.split(';')[0]});});});q.on('error',reject);q.end(body===undefined?undefined:JSON.stringify(body));});}
try{
 const code=()=>totpAt(a.record.secret,Math.floor(t/30000));
 const entry=async()=> (await request(prefix,{u:null})).cookie;
 const verify=(cookie,body)=>request(prefix+'totp/verify',{u:null,cookie,body});
 const before=await entry();
 let r=await verify(before,{account:'hoa',code:code()});check('Untrusted browser cannot use six-digit code',()=>assert.equal(r.status,403));
 r=await request(prefix+'totp/verify',{u:null,cookie:before,body:{account:'hoa',code:a.codes[0]},orig:'https://evil.example'});
 check('Origin enforced',()=>assert.equal(r.status,403));
 r=await verify(before,{account:'huong',code:a.codes[0]});check('Recovery bound to account',()=>assert.equal(r.status,400));
 r=await verify(before,{account:'hoa',code:a.codes[0]});const recovery=r.cookie;
 check('Recovery consumed persistently without Basic',()=>{assert.equal(r.status,200);assert.equal(readState(file).accounts.hoa.totp.recovery.length,7);});
 r=await verify(await entry(),{account:'hoa',code:a.codes[0]});check('Recovery replay denied',()=>assert.equal(r.status,400));
 const trust=(await request(prefix+'trust',{u:null,cookie:recovery,body:{}})).cookie;
 const current=(await entry())+'; '+trust;
 r=await request(prefix+'status',{u:null,cookie:current,body:{}});check('Trust identifies the authorized account',()=>assert.equal(r.j.trustedAccount,'hoa'));
 r=await verify(current,{account:'huong',code:code()});check('Trusted browser still requires the matching account',()=>assert.equal(r.status,403));
 r=await verify(current,{account:'hoa',code:code()});const session=r.cookie;
 check('Valid TOTP uses trusted account and rotates session',()=>{assert.equal(r.status,200);assert.equal(readState(file).accounts.hoa.totp.lastStep,Math.floor(t/30000));assert.equal(readState(file).accounts.huong.totp.lastStep,-1);});
 r=await verify((await entry())+'; '+trust,{account:'hoa',code:code()});check('TOTP replay denied',()=>assert.equal(r.status,400));
 const status=await request(prefix+'status',{u:null,cookie:session,body:{}});check('Session authenticated',()=>assert.equal(status.j.authenticated,true));
 const locked=(await entry())+'; '+trust;
 const invalid=String((Number(code())+1)%1000000).padStart(6,'0');
 for(let i=0;i<4;i++)assert.equal((await verify(locked,{account:'hoa',code:invalid})).status,400);
 r=await verify(locked,{account:'hoa',code:code()});check('Persistent rate limit',()=>{assert.equal(r.status,429);assert.equal(readState(file).accounts.hoa.totp.attempts.length,5);});
 r=await verify(await entry(),{account:'hoa',code:a.codes[1]});check('Recovery remains usable when TOTP limited',()=>assert.equal(r.status,200));
 r=await verify(await entry(),{account:'huong',code:b.codes[0]});check('Other account unaffected',()=>assert.equal(r.status,200));
 console.log(`TOTAL: ${n}/${n} PASS`);
}finally{gate.closeAllConnections();await new Promise(r=>gate.close(r));rmSync(dir,{recursive:true,force:true});}
