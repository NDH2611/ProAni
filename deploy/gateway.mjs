// Manual redirect only. Not an authentication or failover authority.
export function destination(env) {
  if (!['primary','standby'].includes(env.ACTIVE_ORIGIN)) return null;
  const raw = env.ACTIVE_ORIGIN === 'primary' ? env.PRIMARY_URL : env.STANDBY_URL;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || !u.hostname.endsWith('.ts.net') || u.username || u.password || u.port || u.search || u.hash || u.pathname !== '/ProAni/') return null;
    return u.href;
  } catch { return null; }
}
export default {fetch(request,env) {
  const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'};
  if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405,headers});
  const u = destination(env);
  if (!u) return new Response('ProAni maintenance',{status:503,headers});
  return new Response(null,{status:302,headers:{...headers,Location:u}});
}};
