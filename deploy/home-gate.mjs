import http from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const users=['hoa','huong'];
const digest=s=>createHash('sha256').update(s,'utf8').digest();
const limit=110*1024*1024;
export function loadHashes(raw){
  const v=JSON.parse(raw);
  if(!v||Object.keys(v).sort().join(',')!=='hoa,huong'||users.some(u=>typeof v[u]!=='string'||!/^[a-f0-9]{64}$/.test(v[u]))||v.hoa===v.huong)throw Error('Invalid gate credentials');
  return Object.fromEntries(users.map(u=>[u,Buffer.from(v[u],'hex')]));
}
export function authorized(header,hashes){
  if(typeof header!=='string'||!/^Basic [A-Za-z0-9+/]+={0,2}$/i.test(header)||header.length>256)return false;
  const s=Buffer.from(header.slice(6),'base64').toString('utf8');
  const m=/^(hoa|huong):([a-f0-9]{64})$/.exec(s);
  return !!m&&timingSafeEqual(digest(m[2]),hashes[m[1]]);
}
const hop=new Set(['connection','keep-alive','proxy-authenticate','proxy-authorization','te','trailer','transfer-encoding','upgrade']);
function cleaned(h,request){
  const out={};const blocked=new Set([...hop,...String(h.connection||'').toLowerCase().split(',').map(s=>s.trim())]);
  for(const [k,v] of Object.entries(h)){
    if(blocked.has(k)||v===undefined)continue;
    if(request&&(k==='authorization'||k==='forwarded'||k==='x-real-ip'||k.startsWith('x-forwarded-')||k.startsWith('tailscale-')||k.startsWith('x-tailscale-')))continue;
    out[k]=v;
  }return out;
}
function reply(res,status,extra={}){res.writeHead(status,{'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','x-robots-tag':'noindex, nofollow',...extra});res.end();}
export function createGate(hashes,{host='web',port=80, allowVerifiedSession=()=>false}={}){
  const server=http.createServer({maxHeaderSize:16384,requestTimeout:180000,headersTimeout:10000,keepAliveTimeout:5000},(req,res)=>{
    if(!allowVerifiedSession(req)&&!(hashes&&authorized(req.headers.authorization,hashes))){
      const extra={'connection':'close'};
      if(hashes)extra['www-authenticate']='Basic realm="ProAni private access", charset="UTF-8"';
      reply(res,401,extra);return;
    }
    if(!['GET','HEAD','POST'].includes(req.method)){reply(res,405,{'allow':'GET, HEAD, POST'});return;}
    const h=req.headers.host||'';
    if(!/^(?:(?:localhost|127\.0\.0\.1)(?::\d{1,5})?|[a-z0-9-]+(?:\.[a-z0-9-]+)+\.ts\.net)$/i.test(h)){reply(res,400);return;}
    if(req.url==='/ProAni' || req.url==='/'){reply(res,302,{location:'/ProAni/'});return;}
    if(!req.url?.startsWith('/ProAni/')||req.url.includes('\\')||/[\x00-\x20]/.test(req.url)){reply(res,404);return;}
    const size=req.headers['content-length'];
    if(size!==undefined&&(!/^\d+$/.test(size)||Number(size)>limit)){reply(res,413);return;}
    const headers=cleaned(req.headers,true);headers.host=h;
    const upstream=http.request({host,port,path:req.url,method:req.method,headers,timeout:180000},up=>{
      const rh=cleaned(up.headers,false);
      if(req.url.startsWith('/ProAni/assets/')&&up.statusCode===200&&!rh['set-cookie']){
        rh['cache-control']='private, max-age=3600';
      }else rh['cache-control']='no-store';
      rh['referrer-policy']='no-referrer';rh['x-robots-tag']='noindex, nofollow';rh['x-content-type-options']='nosniff';
      res.writeHead(up.statusCode||502,rh);up.pipe(res);up.on('error',()=>res.destroy());
    });
    upstream.on('timeout',()=>upstream.destroy());upstream.on('error',()=>{if(!res.headersSent)reply(res,502);else res.destroy();});
    req.on('aborted',()=>upstream.destroy());res.on('close',()=>{if(!res.writableEnded)upstream.destroy();});
    let n=0;req.on('data',chunk=>{n+=chunk.length;if(n>limit){upstream.destroy();req.destroy();}});req.pipe(upstream);
  });
  server.maxConnections=32;
  server.on('upgrade',(_req,socket)=>socket.destroy());server.on('connect',(_req,socket)=>socket.destroy());
  return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const hashes=loadHashes(readFileSync('/run/proani/gate-hashes.json','utf8'));
  createGate(hashes).listen(8080,'0.0.0.0');
}
