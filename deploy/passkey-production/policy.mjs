import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
const accounts=['hoa','huong'];
const hex=/^[a-f0-9]{64}$/;
const token=()=>randomBytes(32).toString('hex');
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(bytes){let out='',v=0,b=0;for(const x of bytes){v=(v<<8)|x;b+=8;while(b>=5){out+=alphabet[(v>>>(b-=5))&31];}}if(b)out+=alphabet[(v<<(5-b))&31];return out;}
export function totpAt(secret,step){const buf=Buffer.alloc(8);buf.writeBigUInt64BE(BigInt(step));const h=createHmac('sha1',Buffer.from(secret,'hex')).update(buf).digest();const offset=h[19]&15;return String((h.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');}
export function newTotp(){
 const secret=randomBytes(20);
 return {secret:base32(secret),record:{secret:secret.toString('hex'),lastStep:-1,attempts:[]}};
}
function validTotp(t){return t&&/^[a-f0-9]{40}$/.test(t.secret)&&Number.isSafeInteger(t.lastStep)&&t.lastStep>=-1&&Array.isArray(t.attempts)&&t.attempts.length<=5&&t.attempts.every(x=>Number.isSafeInteger(x)&&x>=0);}
export function validateState(s){
 if(!s||s.version!==1||typeof s.origin!=='string'||!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.ts\.net$/.test(s.origin)||Object.keys(s.accounts||{}).sort().join(',')!=='hoa,huong')throw Error('Invalid gateway state');
 for(const u of accounts){
  const a=s.accounts[u];
  if(!a||typeof a!=='object'||Array.isArray(a))throw Error('Invalid account');
  if(a.totp!==undefined&&!validTotp(a.totp))throw Error('Invalid TOTP state');
 }
 return s;
}
export function readState(path){return validateState(JSON.parse(readFileSync(path,'utf8')));}
export function saveState(path,state){validateState(state);const temp=path+'.'+token()+'.tmp';try{writeFileSync(temp,JSON.stringify(state),{mode:0o600,flag:'wx'});renameSync(temp,path);}finally{try{unlinkSync(temp)}catch{}}}
const prefix='/ProAni/_passkey/';
const cname='__Host-proani-pk';
const h={'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-frame-options':'DENY','x-robots-tag':'noindex, nofollow','content-security-policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'sha256-e8NpfleOuoFpF2yWqPHrhbVoW/i3+JFw4qsOhkZ08l8='; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
function send(res,status,data,type='application/json',extra={}){res.writeHead(status,{...h,'content-type':type,...extra});res.end(type==='application/json'?JSON.stringify(data):data);}
function cookie(req,cname){const vals=String(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(cname+'='));return vals.length===1&&hex.test(vals[0].slice(cname.length+1))?vals[0].slice(cname.length+1):null;}
const setCookie=(name,id,age='')=>`${name}=${id}; Path=/; Secure; HttpOnly; SameSite=Strict${age}`;
const clearCookie=name=>setCookie(name,'','; Max-Age=0');
async function body(req){let len=0;const chunks=[];for await(const c of req){len+=c.length;if(len>65536)throw Error('Too large');chunks.push(c);}return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');}
export function installTotp(server,{state,save,html,js,markVerified,now=Date.now}){
 validateState(state);
 const origin=state.origin,rpID=new URL(origin).hostname;
 const original=server.listeners('request')[0];
 server.removeAllListeners('request');
 const sessions=new Map();

 function active(id){
  const session=sessions.get(id);
  return session&&session.expires>now()?session:null;
 }
 function make(u,authenticated=false){
  let count=0;
  for(const [id,session] of sessions){
   if(session.expires<=now())sessions.delete(id);
   else if(session.authenticated===authenticated)count++;
  }
  if(count>=64)throw Error('Session limit');
  const id=token(), session={id,u,expires:now()+300000,authenticated};
  sessions.set(id,session);
  return session;
 }
 function grant(s,u,res){
  const n=make(u,true);
  sessions.delete(s.id);
  n.expires=now()+12*3600000;
  return send(res,200,{ok:true,approved:true},'application/json',{'set-cookie':setCookie(cname,n.id)});
 }
 function verifyTotp(session,account,code,res){
  const configured=accounts.includes(account)&&state.accounts[account].totp;
  if(!configured)return send(res,409,{ok:false});
  if(typeof code!=='string'||!/^\d{6}$/.test(code))return send(res,400,{ok:false});

  const next=structuredClone(state);
  const totp=next.accounts[account].totp;
  const stamp=now();
  totp.attempts=totp.attempts.filter(attempt=>attempt>stamp-300000);
  if(totp.attempts.length>=5)return send(res,429,{ok:false});

  const step=Math.floor(stamp/30000);
  const submitted=Buffer.from(code);
  const accepted=[step,step-1,step+1].find(candidate=>
   candidate>=0&&candidate>totp.lastStep&&timingSafeEqual(Buffer.from(totpAt(totp.secret,candidate)),submitted));
  if(accepted===undefined){
   totp.attempts.push(stamp);
  }else{
   totp.lastStep=accepted;
   totp.attempts=[];
  }
  save(next);
  state=next;
  if(accepted===undefined)return send(res,400,{ok:false});
  return grant(session,account,res);
 }
 server.on('request',async(req,res)=>{
  if(req.headers.host!==rpID)return send(res,401,{ok:false});
  let url;try{if(!req.url.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\'))throw Error();url=new URL(req.url,origin);if(url.origin!==origin)throw Error();}catch{return send(res,400,{ok:false});}
  const session=active(cookie(req,cname));
  const route=url.pathname;
  if(/^\/ProAni\/quick(?:-approve)?\/?$/.test(route)){
   if(!['GET','HEAD'].includes(req.method))return send(res,405,{ok:false},'application/json',{allow:'GET, HEAD'});
   return send(res,302,'','text/plain',{location:prefix});
  }
  if(route.startsWith(prefix+'quick/')||route===prefix+'quick')return send(res,404,{ok:false});
  if(req.method==='GET'&&route===prefix+'browser.mjs')return send(res,200,js,'text/javascript; charset=utf-8');

  if(!route.startsWith(prefix)){
   if(!session?.authenticated||!markVerified){
    if(!route.startsWith('/ProAni/api/')&&['GET','HEAD'].includes(req.method))return send(res,302,'','text/plain',{location:prefix});
    return send(res,401,{ok:false});
   }
   markVerified(req);
   if(req.headers.cookie){
    const privateNames=[cname,'__Host-proani-trust','__Host-proani-quick'];
    req.headers.cookie=req.headers.cookie.split(';').map(x=>x.trim()).filter(x=>!privateNames.some(name=>x.startsWith(name+'='))).join('; ');
   }
   return original(req,res);
  }

  if(req.method==='GET'&&route===prefix){
   try{
    const s=session||make(null);
    return send(res,200,html,'text/html; charset=utf-8',{'set-cookie':setCookie(cname,s.id)});
   }catch{return send(res,429,{ok:false});}
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-proani-passkey']!=='1'||req.headers['content-type']!=='application/json')return send(res,403,{ok:false});
  const s=session;
  if(!s)return send(res,403,{ok:false});
  let input;
  try{input=await body(req);}catch{return send(res,400,{ok:false});}
  if(!input||typeof input!=='object'||Array.isArray(input))return send(res,400,{ok:false});
  if(active(s.id)!==s)return send(res,403,{ok:false});
  const action=route.slice(prefix.length);
  try{
   switch(action){
   case 'status':
    return send(res,200,{ok:true,authenticated:s.authenticated});
   case 'logout':
    sessions.delete(s.id);
    return send(res,200,{ok:true},'application/json',{'set-cookie':clearCookie(cname)});
   case 'totp/verify':
    if(s.authenticated)return send(res,403,{ok:false});
    return verifyTotp(s,input.account,input.code,res);
   default:
    return send(res,404,{ok:false});
   }
  }catch{return send(res,503,{ok:false});}
 });return server;
}
