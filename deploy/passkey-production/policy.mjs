import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
const accounts=['hoa','huong'];
const hex=/^[a-f0-9]{64}$/;
const b64=/^[A-Za-z0-9_-]+$/;
const token=()=>randomBytes(32).toString('hex');
const sha=v=>createHash('sha256').update(v).digest('hex');
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(bytes){let out='',v=0,b=0;for(const x of bytes){v=(v<<8)|x;b+=8;while(b>=5){out+=alphabet[(v>>>(b-=5))&31];}}if(b)out+=alphabet[(v<<(5-b))&31];return out;}
export function totpAt(secret,step){const buf=Buffer.alloc(8);buf.writeBigUInt64BE(BigInt(step));const h=createHmac('sha1',Buffer.from(secret,'hex')).update(buf).digest();const offset=h[19]&15;return String((h.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');}
export function newTotp(){const secret=randomBytes(20);const codes=Array.from({length:8},()=>randomBytes(16).toString('hex'));return {secret:base32(secret),codes,record:{secret:secret.toString('hex'),lastStep:-1,recovery:codes.map(sha),attempts:[]}};}
function validTotp(t){return t&&/^[a-f0-9]{40}$/.test(t.secret)&&Number.isSafeInteger(t.lastStep)&&t.lastStep>=-1&&Array.isArray(t.recovery)&&t.recovery.length<=8&&t.recovery.every(x=>hex.test(x))&&Array.isArray(t.attempts)&&t.attempts.length<=5&&t.attempts.every(x=>Number.isSafeInteger(x)&&x>=0);}
export const newAccount=()=>{const code=token();return {code,record:{userID:randomBytes(32).toString('base64url'),enrollment:sha(code),credential:null}}};
export function validateState(s){
 if(!s||s.version!==1||typeof s.origin!=='string'||!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.ts\.net$/.test(s.origin)||Object.keys(s.accounts||{}).sort().join(',')!=='hoa,huong')throw Error('Invalid passkey state');
 for(const u of accounts){const a=s.accounts[u];if(!a||typeof a.userID!=='string'||!b64.test(a.userID)||Buffer.from(a.userID,'base64url').length!==32)throw Error('Invalid account');
 if(a.totp!==undefined&&!validTotp(a.totp))throw Error('Invalid TOTP state');
 if(a.credential===null){if(typeof a.enrollment!=='string'||!hex.test(a.enrollment))throw Error('Missing enrollment');}
 else{const c=a.credential;if(a.enrollment!==null||!c||typeof c.id!=='string'||!b64.test(c.id)||c.id.length>2048||typeof c.publicKey!=='string'||!b64.test(c.publicKey)||c.publicKey.length>8192||!Number.isSafeInteger(c.counter)||c.counter<0)throw Error('Invalid credential');}}
 if(s.accounts.hoa.userID===s.accounts.huong.userID||s.accounts.hoa.credential?.id&&s.accounts.hoa.credential.id===s.accounts.huong.credential?.id)throw Error('Duplicate account credential');return s;
}
export function readState(path){return validateState(JSON.parse(readFileSync(path,'utf8')));}
export function saveState(path,state){validateState(state);const temp=path+'.'+token()+'.tmp';try{writeFileSync(temp,JSON.stringify(state),{mode:0o600,flag:'wx'});renameSync(temp,path);}finally{try{unlinkSync(temp)}catch{}}}
const prefix='/ProAni/_passkey/';
const cname='__Host-proani-pk';
const h={'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-frame-options':'DENY','x-robots-tag':'noindex, nofollow','content-security-policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'sha256-MF8DVHholvTsRzvH/cZYBu2IbYk49vUqKhA+oUI1fRc='; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
function send(res,status,data,type='application/json',extra={}){res.writeHead(status,{...h,'content-type':type,...extra});res.end(type==='application/json'?JSON.stringify(data):data);}
function cookie(req){const vals=String(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(cname+'='));return vals.length===1&&hex.test(vals[0].slice(cname.length+1))?vals[0].slice(cname.length+1):null;}
const setCookie=id=>`${cname}=${id}; Path=/; Secure; HttpOnly; SameSite=Strict`;
async function body(req){let len=0;const chunks=[];for await(const c of req){len+=c.length;if(len>65536)throw Error('Too large');chunks.push(c);}return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');}
export function installPasskey(server,{state,save,lib,authorized,hashes,html,js,now=Date.now}){
 validateState(state);const origin=state.origin,rpID=new URL(origin).hostname;const original=server.listeners('request')[0];server.removeAllListeners('request');const sessions=new Map();let busy=false;
 function make(u){for(const [k,v] of sessions)if(v.expires<=now())sessions.delete(k);if(sessions.size>=64)throw Error('Session limit');const id=token();const s={id,u,expires:now()+300000,authenticated:false,pending:null};sessions.set(id,s);return s;}
 function take(s,kind){const p=s.pending;s.pending=null;if(!p||p.kind!==kind||p.expires<=now())throw Error('Challenge invalid');return p.challenge;}
 server.on('request',async(req,res)=>{
  if(!authorized(req.headers.authorization,hashes))return original(req,res);
  const u=Buffer.from(req.headers.authorization.slice(6),'base64').toString('utf8').split(':')[0];
  if(req.headers.host!==rpID){if(['localhost:18081','127.0.0.1:18081'].includes(req.headers.host)&&['GET','HEAD'].includes(req.method))return send(res,302,'','text/plain',{location:origin+prefix});return send(res,403,{ok:false});}
  let url;try{if(!req.url.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\'))throw Error();url=new URL(req.url,origin);if(url.origin!==origin)throw Error();}catch{return send(res,400,{ok:false});}
  const id=cookie(req);let s=id?sessions.get(id):null;if(s&&(s.u!==u||s.expires<=now()))s=null;
  const route=url.pathname;
  if(!route.startsWith(prefix)){
   if(!s?.authenticated){if(['GET','HEAD'].includes(req.method)&&!route.startsWith('/ProAni/api/'))return send(res,302,'','text/plain',{location:prefix});return send(res,403,{ok:false});}
   // Do not forward the independent passkey session token to PHP.
   if(req.headers.cookie)req.headers.cookie=req.headers.cookie.split(';').map(x=>x.trim()).filter(x=>!x.startsWith(cname+'=')).join('; ');
   return original(req,res);
  }
  if(req.method==='GET'&&route===prefix+'browser.mjs')return send(res,200,js,'text/javascript; charset=utf-8');
  if(req.method==='GET'&&route===prefix){try{if(!s)s=make(u);return send(res,200,html,'text/html; charset=utf-8',{'set-cookie':setCookie(s.id)});}catch{return send(res,429,{ok:false});}}
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-proani-passkey']!=='1'||req.headers['content-type']!=='application/json'||!s)return send(res,403,{ok:false});
  if(busy)return send(res,429,{ok:false});busy=true;
  try{const a=state.accounts[u];const input=await body(req);let options,r;
   switch(route.slice(prefix.length)){
   case 'status':return send(res,200,{ok:true,enrolled:!!a.credential,authenticated:s.authenticated,totp:!!a.totp});
   case 'logout':sessions.delete(s.id);return send(res,200,{ok:true},'application/json',{'set-cookie':`${cname}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0`});
   case 'totp/verify': {
    if(!a.totp||typeof input.code!=='string'||!/^([0-9]{6}|[a-f0-9]{32})$/.test(input.code))throw Error('Invalid factor');
    const next=structuredClone(state),t=next.accounts[u].totp,stamp=now();t.attempts=t.attempts.filter(x=>x>stamp-300000);
    if(t.attempts.length>=5)return send(res,429,{ok:false});
    t.attempts.push(stamp);let valid=false;
    if(input.code.length===6){const step=Math.floor(stamp/30000);for(const k of [step,step-1,step+1])if(k>=0&&k>t.lastStep&&timingSafeEqual(Buffer.from(totpAt(t.secret,k)),Buffer.from(input.code))){t.lastStep=k;valid=true;break;}}
    else{const hash=sha(input.code),i=t.recovery.findIndex(x=>timingSafeEqual(Buffer.from(x,'hex'),Buffer.from(hash,'hex')));if(i>=0){t.recovery.splice(i,1);valid=true;}}
    if(valid)t.attempts=[];save(next);state=next;if(!valid)throw Error('Factor denied');
    sessions.delete(s.id);const n=make(u);n.authenticated=true;n.expires=now()+12*3600000;return send(res,200,{ok:true},'application/json',{'set-cookie':setCookie(n.id)});
   }
   case 'register/options':
    if(a.credential||typeof input.code!=='string'||!hex.test(input.code)||!timingSafeEqual(Buffer.from(sha(input.code),'hex'),Buffer.from(a.enrollment,'hex')))throw Error('Enrollment denied');
    options=await lib.generateRegistrationOptions({rpName:'ProAni',rpID,userID:Buffer.from(a.userID,'base64url'),userName:u,attestationType:'none',authenticatorSelection:{residentKey:'required',userVerification:'required'}});
    s.pending={kind:'reg',challenge:options.challenge,expires:now()+120000};return send(res,200,options);
   case 'register/verify':
    if(a.credential)throw Error('Already enrolled');r=await lib.verifyRegistrationResponse({response:input,expectedChallenge:take(s,'reg'),expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true});
    if(!r.verified||!r.registrationInfo?.credential)throw Error('Registration denied');const c=r.registrationInfo.credential;
    {const next=structuredClone(state);next.accounts[u].credential={id:c.id,publicKey:Buffer.from(c.publicKey).toString('base64url'),counter:c.counter};next.accounts[u].enrollment=null;save(next);state=next;}
    return send(res,200,{ok:true}); // separate assertion required before entering app
   case 'auth/options':
    if(!a.credential)throw Error('Not enrolled');options=await lib.generateAuthenticationOptions({rpID,allowCredentials:[{id:a.credential.id}],userVerification:'required'});s.pending={kind:'auth',challenge:options.challenge,expires:now()+120000};return send(res,200,options);
   case 'auth/verify':
    if(!a.credential||input.id!==a.credential.id)throw Error('Credential mismatch');r=await lib.verifyAuthenticationResponse({response:input,expectedChallenge:take(s,'auth'),expectedOrigin:origin,expectedRPID:rpID,credential:{...a.credential,publicKey:Buffer.from(a.credential.publicKey,'base64url')},requireUserVerification:true});
    if(!r.verified)throw Error('Assertion denied');{const next=structuredClone(state);next.accounts[u].credential.counter=r.authenticationInfo.newCounter;save(next);state=next;}
    // Rotate session ID after authentication; a replay with old ID is rejected.
    sessions.delete(s.id);const n=make(u);n.authenticated=true;n.expires=now()+12*3600000;return send(res,200,{ok:true},'application/json',{'set-cookie':setCookie(n.id)});
   default:return send(res,404,{ok:false});
   }
  }catch{s.pending=null;return send(res,400,{ok:false});}finally{busy=false;}
 });return server;
}
