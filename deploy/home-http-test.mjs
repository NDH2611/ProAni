import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
const tokens=JSON.parse(readFileSync(process.argv[2],'utf8'));const base='http://127.0.0.1:18081/ProAni/';let passed=0;
const ok=(name,fn)=>{fn();console.log('PASS '+name);passed++;};
const auth=(u,p=tokens[u])=>'Basic '+Buffer.from(u+':'+p).toString('base64');
const call=(path,options={})=>fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(30000),...options});
let r=await call('');ok('guest blocked at edge',()=>assert.equal(r.status,401));
r=await call('api/v1/health',{headers:{authorization:auth('hoa','0'.repeat(64))}});ok('wrong edge password rejected',()=>assert.equal(r.status,401));
r=await call('',{headers:{authorization:auth('hoa')}});ok('first gate account opens HTML',()=>assert.equal(r.status,200));
r=await call('api/v1/health/database',{headers:{authorization:auth('huong')}});ok('second gate account reaches database health',()=>assert.equal(r.status,200));
for(const path of ['api/config/database.local.php','api/core/media.php']){r=await call(path,{headers:{authorization:auth('hoa')}});ok('private file denied '+path,()=>assert.equal(r.status,403));}
r=await call('api/v1/books/diary',{headers:{authorization:auth('hoa')}});ok('edge alone does not authorize books',()=>assert.equal(r.status,401));
async function login(u,pin){let cookie='',csrf='';const request=async(path,body,extra={})=>{const headers={authorization:auth(u),...extra};if(cookie)headers.cookie=cookie;if(body!==undefined){headers['content-type']='application/json';headers['x-csrf-token']=csrf;}const x=await call('api/v1/'+path,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)});const set=x.headers.get('set-cookie');if(set)cookie=set.split(';')[0];return x;};let x=await request('auth/csrf');assert.equal(x.status,200);assert.match(x.headers.get('set-cookie')||'',/;\s*secure(?:;|$)/i);assert.match(x.headers.get('set-cookie')||'',/HttpOnly/i);assert.match(x.headers.get('set-cookie')||'',/SameSite=Strict/i);csrf=(await x.json()).data.csrf;assert.equal(csrf.length,64);x=await request('auth/date',{date:'01012000'});assert.equal(x.status,200);x=await request('auth/login',{username:u,password:pin});assert.equal(x.status,200);const j=await x.json();assert.equal(j.data.username,u);csrf=j.data.csrf;return {request,headers:()=>({authorization:auth(u),cookie,'x-csrf-token':csrf})};}
const a=await login('hoa','123456'),b=await login('huong','654321');ok('both inner logins and Secure HttpOnly Strict cookies',()=>{});
r=await a.request('books/diary');ok('no consent blocks book',()=>assert.equal(r.status,403));
const notice=await a.request('privacy/notice');assert.equal(notice.status,200);const version=(await notice.json()).data.version;
const consent=accepted=>({action:'consent',version,accepted});
r=await a.request('privacy/state',consent(true));assert.equal(r.status,200);const firstState=await r.json();ok('first consent alone remains blocked',()=>assert.equal(firstState.data.sharedAccessAllowed,false));
r=await b.request('privacy/state',consent(true));ok('second consent enables shared access',()=>assert.equal(r.status,200));assert.equal((await r.json()).data.sharedAccessAllowed,true);
for(const book of ['art','diary','album','voice']){const x=await a.request('books/'+book),y=await b.request('books/'+book);const xj=await x.json(),yj=await y.json();ok('shared '+book,()=>{assert.equal(x.status,200);assert.equal(y.status,200);assert.deepEqual(xj.data,yj.data);});}
r=await a.request('privacy/state');ok('privacy available to authenticated user',()=>assert.equal(r.status,200));
r=await a.request('media/quota?size=128');ok('media quota available',()=>assert.equal(r.status,200));
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aIu8AAAAASUVORK5CYII=','base64');const hash=createHash('sha256').update(png).digest('hex');
const form=()=>{const f=new FormData();f.append('file',new Blob([png],{type:'image/png'}),'fixture.png');return f;};
r=await call('api/v1/media/upload',{method:'POST',headers:{...a.headers(),'x-csrf-token':''},body:form()});ok('missing CSRF blocked',()=>assert.equal(r.status,403));
r=await call('api/v1/media/upload',{method:'POST',headers:a.headers(),body:form()});const j=await r.json();ok('original upload through gate',()=>{assert.equal(r.status,200);assert.equal(j.data.url,'api/v1/media/file?id='+hash);});
r=await call(j.data.url,{headers:b.headers()});const bytes=Buffer.from(await r.arrayBuffer());ok('second account receives exact original',()=>{assert.equal(r.status,200);assert.deepEqual(bytes,png);assert.equal(r.headers.get('cache-control'),'no-store');});
r=await call(j.data.url,{headers:{authorization:auth('hoa')}});ok('media requires inner session',()=>assert.equal(r.status,401));
r=await b.request('privacy/state',consent(false));assert.equal(r.status,200);const wa=await a.request('books/diary'),wb=await b.request('books/diary');ok('withdrawal blocks both users',()=>{assert.equal(wa.status,403);assert.equal(wb.status,403)});
r=await call(j.data.url,{headers:a.headers()});ok('withdrawal blocks media',()=>assert.equal(r.status,403));
r=await a.request('privacy/export',{scope:'shared-books'});ok('withdrawal blocks shared export',()=>assert.equal(r.status,403));
r=await b.request('privacy/state',consent(true));assert.equal(r.status,200);r=await a.request('privacy/export',{scope:'shared-books'});ok('explicit renewed consent enables export',()=>assert.equal(r.status,200));
assert.equal(passed,25);console.log(`TOTAL: ${passed}/25 authenticated fixture HTTP checks PASS`);
