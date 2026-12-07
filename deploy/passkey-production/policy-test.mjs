import assert from 'node:assert/strict';import http from 'node:http';import {once} from 'node:events';import {randomBytes,createHash} from 'node:crypto';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {newTotp,totpAt,saveState,readState,installTotp} from './policy.mjs';import {createGate,loadHashes,authorized} from '../home-gate.mjs';
const a=newTotp(),b=newTotp(),origin='https://test.example.ts.net',host='test.example.ts.net';let t=100000;let saved={version:1,origin,accounts:{hoa:{credential:{id:'legacy'},totp:a.record},huong:{totp:b.record}}};const dir=mkdtempSync(join(tmpdir(),'proani-pk-test-')),file=join(dir,'state.json');saveState(file,saved);
const tokens={hoa:randomBytes(32).toString('hex'),huong:randomBytes(32).toString('hex')};const hashes=loadHashes(JSON.stringify(Object.fromEntries(Object.entries(tokens).map(([u,v])=>[u,createHash('sha256').update(v).digest('hex')]))));
const auth=u=>'Basic '+Buffer.from(u+':'+tokens[u]).toString('base64');let n=0,seen=0,upCookie='';const ok=(name,f)=>{f();n++;console.log('PASS '+name);};
const upstream=http.createServer((q,r)=>{seen++;upCookie=q.headers.cookie||'';r.end('upstream');});upstream.listen(0,'127.0.0.1');await once(upstream,'listening');
const verified=new WeakSet();const gate=createGate(null,{host:'127.0.0.1',port:upstream.address().port,allowVerifiedSession:r=>verified.has(r)});installTotp(gate,{markVerified:r=>verified.add(r),state:readState(file),save:s=>{saveState(file,s);saved=readState(file);},authorized,hashes,html:'test page',js:'test script',now:()=>t});gate.listen(0,'127.0.0.1');await once(gate,'listening');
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
 r=await request(prefix);const c=r.cookie;ok('secure independent session cookie',()=>assert.match(r.headers['set-cookie'][0],/Secure; HttpOnly; SameSite=Strict/));
 for(const action of ['register/options','register/verify','auth/options','auth/verify','trust']){
  r=await request(prefix+action,{cookie:c,body:{}});
  ok('Retired endpoint '+action,()=>assert.equal(r.status,404));
 }
 const proof={account:'hoa',code:totpAt(a.record.secret,Math.floor(t/30000))};
 r=await request(prefix+'totp/verify',{cookie:c,body:proof,orig:'https://evil.example'});
 ok('wrong Origin denied',()=>assert.equal(r.status,403));
 r=await request(prefix+'totp/verify',{cookie:c,body:proof});const next=r.cookie;
 ok('TOTP creates a new authenticated session with no trust cookie',()=>{assert.equal(r.status,200);assert.notEqual(next,c);assert.equal(saved.accounts.hoa.totp.lastStep,Math.floor(t/30000));});
 r=await request('/ProAni/',{cookie:next+'; __Host-proani-trust=legacy; PHPSESSION=fixture'});
 ok('Only authenticated requests forward, gateway cookies stay private',()=>{assert.equal(r.status,200);assert.equal(seen,1);assert.equal(upCookie,'PHPSESSION=fixture');});
 r=await request(prefix+'totp/verify',{cookie:c,body:proof});
 ok('Previous session ID is rejected',()=>assert.equal(r.status,403));
 await request(prefix+'logout',{cookie:next,body:{}});
 r=await request('/ProAni/',{cookie:next});
 ok('logged out session no longer forwards',()=>assert.equal(r.status,302));
 console.log(`TOTAL: ${n}/${n} PASS`);
}finally{gate.closeAllConnections();upstream.closeAllConnections();await Promise.all([new Promise(r=>gate.close(r)),new Promise(r=>upstream.close(r))]);rmSync(dir,{recursive:true,force:true});}
