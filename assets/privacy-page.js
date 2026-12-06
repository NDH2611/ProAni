'use strict';
(() => {
const $=id=>document.getElementById(id);let csrf,version,busy=false;
async function api(path,data){const headers={'Accept':'application/json'};if(data!==undefined){headers['Content-Type']='application/json';headers['X-CSRF-Token']=csrf||'';}const r=await fetch('../api/v1/'+path,{method:data===undefined?'GET':'POST',headers,credentials:'same-origin',cache:'no-store',body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(20000)});const j=await r.json();if(!r.ok||!j.success)throw Error(j.message||'HTTP '+r.status);return j.data;}
function state(v){$('state').textContent=JSON.stringify(v,null,2);}
function render(n){const labels={version:'Phiên bản',purpose:'Mục đích',data:'Dữ liệu',sharing:'Chia sẻ',location:'Nơi lưu và truyền dữ liệu',retention:'Lưu giữ',rights:'Quyền dữ liệu'};for(const [key,label] of Object.entries(labels)){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=Array.isArray(n[key])?n[key].join('; '):String(n[key]??'');$('notice').append(dt,dd);}}
async function act(fn){if(busy)return;busy=true;const buttons=[...document.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);try{csrf=(await api('auth/csrf')).csrf;await fn();$('status').textContent='Đã xử lý yêu cầu.';}catch(e){$('status').textContent='Không thực hiện được: '+e.message;}finally{busy=false;buttons.forEach(b=>b.disabled=false);}}
$('accept').onclick=()=>act(async()=>state(await api('privacy/state',{action:'consent',version,accepted:true})));
$('withdraw').onclick=()=>act(async()=>state(await api('privacy/state',{action:'consent',version,accepted:false})));
$('request').onclick=()=>act(async()=>state(await api('privacy/state',{action:'request',type:$('type').value})));
$('export').onclick=()=>{if(!confirm('Xuất nội dung sách chung? Hãy bảo vệ file tải về.'))return;act(async()=>{const data=await api('privacy/export',{scope:'shared-books'});const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='proani-shared-books.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);});};
(async()=>{try{await api('auth/me');const n=await api('privacy/notice');version=n.version;render(n);state(await api('privacy/state'));$('controls').hidden=false;$('status').textContent='Đã đăng nhập.';}catch{$('status').textContent='Chưa đăng nhập hoặc không truy cập được API. Về ProAni và đăng nhập lại.';}})();
})();
