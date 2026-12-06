import assert from 'node:assert/strict';import http from 'node:http';import {once} from 'node:events';import {randomBytes,createHash} from 'node:crypto';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {newAccount,newTotp,base32,totpAt,saveState,readState,installPasskey} from './policy.mjs';import {createGate,loadHashes,authorized} from '../home-gate.mjs';
let n=0;function check(name,fn){fn();console.log('PASS '+name);n++;}
check('RFC 6238 SHA1 vector, six-digit truncation',()=>assert.equal(totpAt(Buffer.from('12345678901234567890').toString('hex'),1),'287082'));
check('base32 RFC 4648 vector',()=>assert.equal(base32(Buffer.from('foobar')),'MZXW6YTBOI'));
const dir=mkdtempSync(join(tmpdir(),'proani-totp-')),file=join(dir,'state.json'),origin='https://test.example.ts.net',host='test.example.ts.net';let t=1700000010000;const a=newTotp(),b=newTotp();const state={version:1,origin,accounts:{hoa:{...newAccount().record,totp:a.record},huong:{...newAccount().record,totp:b.record}}};saveState(file,state);
const tokens={hoa:randomBytes(32).toString('hex'),huong:randomBytes(32).toString('hex')};const hashes=loadHashes(JSON.stringify(Object.fromEntries(Object.entries(tokens).map(([u,v])=>[u,createHash('sha256').update(v).digest('hex')]))));const auth=u=>'Basic '+Buffer.from(u+':'+tokens[u]).toString('base64');
const gate=createGate(hashes);installPasskey(gate,{state:readState(file),save:s=>saveState(file,s),lib:{},authorized,hashes,html:'test',js:'test',now:()=>t});gate.listen(0,'127.0.0.1');await once(gate,'listening');const prefix='/ProAni/_passkey/';
function request(path,{u='hoa',cookie,body,orig=origin}={}){return new Promise((resolve,reject)=>{const headers={host};if(u)headers.authorization=auth(u);if(cookie)headers.cookie=cookie;if(body!==undefined)Object.assign(headers,{'content-type':'application/json',origin:orig,'x-proani-passkey':'1'});const q=http.request({host:'127.0.0.1',port:gate.address().port,path,method:body===undefined?'GET':'POST',headers},r=>{const chunks=[];r.on('data',c=>chunks.push(c));r.on('end',()=>{let j;try{j=JSON.parse(Buffer.concat(chunks))}catch{}resolve({status:r.statusCode,j,cookie:r.headers['set-cookie']?.[0]?.split(';')[0]});});});q.on('error',reject);q.end(body===undefined?undefined:JSON.stringify(body));});}
try{
 const c=(await request(prefix)).cookie,d=(await request(prefix,{u:'huong'})).cookie;const code=totpAt(a.record.secret,Math.floor(t/30000));const wrong=String((Number(code)+1)%1000000).padStart(6,'0');
 let r=await request(prefix+'status',{cookie:c,body:{}});check('TOTP available without passkey',()=>assert.equal(r.j.totp,true));
 r=await request(prefix+'totp/verify',{u:null,cookie:c,body:{code}});check('Basic required',()=>assert.equal(r.status,401));
 r=await request(prefix+'totp/verify',{cookie:c,body:{code},orig:'https://evil.example'});check('Origin enforced',()=>assert.equal(r.status,403));
 r=await request(prefix+'totp/verify',{u:'huong',cookie:c,body:{code}});check('session identity enforced',()=>assert.equal(r.status,403));
 r=await request(prefix+'totp/verify',{cookie:c,body:{code:wrong}});check('incorrect TOTP denied',()=>assert.equal(r.status,400));
 r=await request(prefix+'totp/verify',{cookie:c,body:{code}});const nc=r.cookie;check('valid TOTP rotates session',()=>{assert.equal(r.status,200);assert.notEqual(nc,c);assert.equal(readState(file).accounts.hoa.totp.lastStep,Math.floor(t/30000));});
 r=await request(prefix+'status',{cookie:nc,body:{}});check('session authenticated',()=>assert.equal(r.j.authenticated,true));
 r=await request(prefix+'totp/verify',{cookie:nc,body:{code}});check('TOTP replay denied',()=>assert.equal(r.status,400));
 r=await request(prefix+'totp/verify',{u:'huong',cookie:d,body:{code:a.codes[0]}});check('other account recovery denied',()=>assert.equal(r.status,400));
 r=await request(prefix+'totp/verify',{cookie:nc,body:{code:a.codes[0]}});const rc=r.cookie;check('recovery consumed persistently',()=>{assert.equal(r.status,200);assert.equal(readState(file).accounts.hoa.totp.recovery.length,7);});
 r=await request(prefix+'totp/verify',{cookie:rc,body:{code:a.codes[0]}});check('recovery replay denied',()=>assert.equal(r.status,400));
 for(let i=0;i<4;i++)await request(prefix+'totp/verify',{cookie:rc,body:{code:a.codes[0]}});
 r=await request(prefix+'totp/verify',{cookie:rc,body:{code:a.codes[1]}});check('persistent account rate limit',()=>{assert.equal(r.status,429);assert.equal(readState(file).accounts.hoa.totp.attempts.length,5);});
 r=await request(prefix+'totp/verify',{u:'huong',cookie:d,body:{code:totpAt(b.record.secret,Math.floor(t/30000))}});check('other account unaffected',()=>assert.equal(r.status,200));
 t+=300001;const fresh=(await request(prefix)).cookie;r=await request(prefix+'totp/verify',{cookie:fresh,body:{code:a.codes[1]}});check('rate limit expires',()=>assert.equal(r.status,200));
 console.log(`TOTAL: ${n}/${n} PASS`);
}finally{gate.closeAllConnections();await new Promise(r=>gate.close(r));rmSync(dir,{recursive:true,force:true});}
