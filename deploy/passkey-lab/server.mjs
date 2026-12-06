// Local-only, in-memory WebAuthn experiment. Never forwards to ProAni.
import http from 'node:http';
import {readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {generateRegistrationOptions,verifyRegistrationResponse,generateAuthenticationOptions,verifyAuthenticationResponse} from '@simplewebauthn/server';
const origin='http://localhost:18783',rpID='localhost';
const userID=randomBytes(32);let pending=null,credential=null,busy=false;
const html=readFileSync(new URL('./index.html',import.meta.url));
const js=readFileSync(new URL('./browser.mjs',import.meta.url));
const headers={'cache-control':'no-store','x-content-type-options':'nosniff','x-frame-options':'DENY','content-security-policy':"default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",'referrer-policy':'no-referrer'};
function send(res,status,body,type='application/json'){res.writeHead(status,{...headers,'content-type':type});res.end(type==='application/json'?JSON.stringify(body):body);}
async function body(req){let n=0,parts=[];for await(const c of req){n+=c.length;if(n>65536)throw Error('Too large');parts.push(c);}return JSON.parse(Buffer.concat(parts).toString('utf8')||'{}');}
function consume(kind){const p=pending;pending=null;if(!p||p.kind!==kind||Date.now()>p.expires)throw Error('Challenge invalid');return p.challenge;}
const server=http.createServer({requestTimeout:15000,headersTimeout:5000,maxHeaderSize:8192},async(req,res)=>{
 if(req.headers.host!=='localhost:18783')return send(res,400,{ok:false});
 if(req.method==='GET'&&req.url==='/')return send(res,200,html,'text/html; charset=utf-8');
 if(req.method==='GET'&&req.url==='/browser.mjs')return send(res,200,js,'text/javascript; charset=utf-8');
 if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-proani-lab']!=='1'||req.headers['content-type']!=='application/json')return send(res,403,{ok:false});
 if(busy)return send(res,409,{ok:false});busy=true;
 try{
 const input=await body(req);let options,result;
 switch(req.url){
 case '/register/options':
  if(credential)throw Error('Already enrolled');
  options=await generateRegistrationOptions({rpName:'ProAni isolated test',rpID,userID,userName:'fixture',attestationType:'none',authenticatorSelection:{residentKey:'required',userVerification:'required'}});
  pending={kind:'reg',challenge:options.challenge,expires:Date.now()+120000};return send(res,200,options);
 case '/register/verify':
  if(credential)throw Error('Already enrolled');
  result=await verifyRegistrationResponse({response:input,expectedChallenge:consume('reg'),expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true});
  if(!result.verified||!result.registrationInfo?.credential)throw Error('Not verified');credential=result.registrationInfo.credential;return send(res,200,{ok:true});
 case '/auth/options':
  if(!credential)throw Error('Not enrolled');options=await generateAuthenticationOptions({rpID,allowCredentials:[{id:credential.id,transports:credential.transports}],userVerification:'required'});
  pending={kind:'auth',challenge:options.challenge,expires:Date.now()+120000};return send(res,200,options);
 case '/auth/verify':
  if(!credential||input.id!==credential.id)throw Error('Unknown credential');
  result=await verifyAuthenticationResponse({response:input,expectedChallenge:consume('auth'),expectedOrigin:origin,expectedRPID:rpID,credential,requireUserVerification:true});
  if(!result.verified)throw Error('Not verified');credential.counter=result.authenticationInfo.newCounter;return send(res,200,{ok:true});
 default:return send(res,404,{ok:false});
 }
 }catch{pending=null;return send(res,400,{ok:false});}finally{busy=false;}
});
server.maxConnections=8;server.listen(18783,'127.0.0.1',()=>console.log('Passkey lab: http://localhost:18783/ (Ctrl+C stops, no production data)'));
