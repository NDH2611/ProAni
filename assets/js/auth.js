'use strict';
const ProAniAuth = (() => {
    let csrf=null, pendingCsrf=null;
    async function call(path,method='GET',data) {
        const started=performance.now();
        try {
            const headers={'Accept':'application/json'};
            if(method!=='GET'){headers['Content-Type']='application/json';headers['X-CSRF-Token']=csrf||'';}
            const response=await fetch('api/v1/'+((path.startsWith('books/')||path.startsWith('music/')||path==='tet/action')?path:'auth/'+path),{method,headers,credentials:'same-origin',cache:'no-store',body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(15000)});
            let result;try{result=await response.json();}catch{throw new Error('Invalid server response');}
            if(!response.ok||!result.success){const error=new Error(result.message||'Request failed');error.status=response.status;error.retryAfter=Number(response.headers.get('Retry-After'))||0;throw error;}
            if(result.data?.csrf)csrf=result.data.csrf;
            return result.data;
        } finally {
            // Only operation name and duration, never credentials.
            const name='ProAni auth '+path;performance.clearMeasures(name);performance.measure(name,{start:started,end:performance.now()});
        }
    }
    function prepare(){
        if(csrf)return Promise.resolve();
        if(!pendingCsrf)pendingCsrf=call('csrf').finally(()=>{pendingCsrf=null;});
        return pendingCsrf;
    }
    async function post(path,data){
        await prepare();
        try{return await call(path,'POST',data);}
        catch(error){
            // A stale session can occur after another tab logs out. Only retry
            // an explicitly rejected CSRF request, never an uncertain login.
            if(error.status!==403||error.message!=='Invalid CSRF token')throw error;
            csrf=null;await prepare();return call(path,'POST',data);
        }
    }
    async function uploadMedia(blob){
        await prepare();
        const quota=await fetch('api/v1/media/quota?size='+blob.size,{credentials:'same-origin',cache:'no-store'});
        const q=await quota.json();if(!quota.ok||!q.success)throw Object.assign(new Error('Quota unavailable'),{status:quota.status});
        if(!q.data.allowed)throw Object.assign(new Error('Quota reached'),{status:507});
        const form=new FormData();form.append('file',blob,'media');
        const r=await fetch('api/v1/media/upload',{method:'POST',credentials:'same-origin',headers:{'X-CSRF-Token':csrf||''},body:form,signal:AbortSignal.timeout(180000)});
        const j=await r.json();if(!r.ok||!j.success)throw Object.assign(new Error(j.message),{status:r.status});return j.data.url;
    }
    async function uploadMusic(file){
        await prepare();
        const form=new FormData();form.append('file',file);
        const response=await fetch('api/v1/music/upload',{method:'POST',credentials:'same-origin',
            headers:{'X-CSRF-Token':csrf||''},body:form,signal:AbortSignal.timeout(180000)});
        const result=await response.json();
        if(!response.ok||!result.success)throw new Error(result.message||'Không tải được bài hát.');
        return result.data.url;
    }
    return {prepare,uploadMedia,uploadMusic,getMusic(){return call('music/playlist');},saveMusic(data){return post('music/playlist',data);},tetAction(data){return post('tet/action',data);},getBook(id){return call('books/'+id);},saveBook(id,data){return post('books/'+id,data);},verifyDate(date){return post('date',{date});},login(username,password){return post('login',{username,password});},async logout(){await post('logout',{});csrf=null;},me(){return call('me');}};
})();
