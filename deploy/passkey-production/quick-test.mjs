import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {createServer,request} from 'node:http';
import {createGate,loadHashes,authorized} from '../home-gate.mjs';
import {installPasskey,newAccount,newTotp,totpAt} from './policy.mjs';

const host='quick.test.ts.net', origin='https://'+host;
const prefix='/ProAni/_passkey/', quick=prefix+'quick/';
const raw=randomBytes(32).toString('hex');
const hash=v=>createHash('sha256').update(v).digest('hex');
const hashes=loadHashes(JSON.stringify({hoa:hash(raw),huong:hash(randomBytes(32))}));
const basic='Basic '+Buffer.from('hoa:'+raw).toString('base64');
const totp=newTotp();
const hoa={...newAccount().record,totp:totp.record};
const state={version:1,origin,accounts:{hoa,huong:newAccount().record}};
let now=1_750_000_012_000, saved=state, seen=0;
const upstream=createServer((req,res)=>{
  assert.doesNotMatch(req.headers.cookie||'',/__Host-proani-/);
  assert.equal(req.headers.authorization,undefined);
  seen++;
  res.end('fixture');
});
const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
await listen(upstream);
const verified=new WeakSet();
const gate=createGate(null,{host:'127.0.0.1',port:upstream.address().port,allowVerifiedSession:req=>verified.has(req)});
installPasskey(gate,{state,save:s=>{saved=s;},authorized,hashes,lib:{},markVerified:req=>verified.add(req),
  html:'full',js:'js',quick:{html:'quick',js:'quick-js'},now:()=>now});
await listen(gate);

function call(path,{auth,cookies,body,at=origin}={}){
  const headers={host};
  if(auth)headers.authorization=auth;
  if(cookies)headers.cookie=cookies;
  if(body!==undefined)Object.assign(headers,{origin:at,'content-type':'application/json','x-proani-passkey':'1'});
  return new Promise((resolve,reject)=>{
    const req=request({hostname:'127.0.0.1',port:gate.address().port,path,headers,method:body===undefined?'GET':'POST'},res=>{
      res.resume();
      res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,cookie:res.headers['set-cookie']?.[0]?.split(';')[0]}));
    });
    req.on('error',reject);
    req.end(body===undefined?undefined:JSON.stringify(body));
  });
}
const code=()=>totpAt(totp.record.secret,Math.floor(now/30000));

try {
  const page=await call('/ProAni/quick');
  assert.equal(page.status,200);
  assert.equal(page.headers['www-authenticate'],undefined);
  assert.equal((await call(prefix)).status,200);
  assert.equal((await call('/ProAni/api/v1/books/diary')).status,401);
  assert.equal((await call(quick+'bootstrap',{body:{},at:'https://other.example'})).status,403);
  const pending=(await call(quick+'bootstrap',{body:{}})).cookie;
  assert.equal((await call(quick+'totp',{cookies:pending,body:{code:code()}})).status,403);
  assert.equal((await call(quick+'approve',{cookies:pending,body:{}})).status,403);
  assert.equal((await call('/ProAni/',{cookies:pending})).status,302);
  assert.equal(seen,0);
  console.log('PASS Quick public page is separate from Full Security and private upstream');

  const fullPending=(await call(prefix,{auth:basic})).cookie;
  const full=(await call(prefix+'totp/verify',{auth:basic,cookies:fullPending,body:{account:'hoa',code:totp.codes[0]}})).cookie;
  assert.ok(full);
  const trust=(await call(prefix+'trust',{auth:basic,cookies:full,body:{}})).cookie;
  assert.ok(trust);
  now+=30000;
  assert.equal((await call(quick+'totp',{cookies:pending+'; '+trust,body:{code:totp.codes[0]}})).status,403);
  const fast=(await call(quick+'totp',{cookies:pending+'; '+trust,body:{code:code()}})).cookie;
  assert.match(fast,/^__Host-proani-quick=/);
  assert.notEqual(fast,pending);
  assert.equal(saved.accounts.hoa.totp.lastStep,Math.floor(now/30000));
  assert.equal((await call('/ProAni/',{cookies:fast+'; '+trust})).status,200);
  assert.equal((await call(prefix+'status',{cookies:fast,body:{}})).status,403);
  assert.equal((await call(quick+'approve',{cookies:fast,body:{}})).status,403);
  assert.equal((await call(quick+'logout',{cookies:fast,body:{}})).status,200);
  assert.equal((await call('/ProAni/',{cookies:fast})).status,302);
  const second=(await call(quick+'bootstrap',{body:{}})).cookie;
  assert.equal((await call(quick+'totp',{cookies:second+'; '+trust,body:{code:code()}})).status,400);
  assert.equal((await call(quick+'forget',{cookies:second+'; '+trust,body:{}})).status,200);
  const third=(await call(quick+'bootstrap',{body:{}})).cookie;
  assert.equal((await call(quick+'totp',{cookies:third+'; '+trust,body:{code:code()}})).status,403);
  console.log('PASS Quick trust, session rotation, separate Full policy, replay rejection, logout and trust revocation');
} finally {
  for(const server of [gate,upstream]){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
