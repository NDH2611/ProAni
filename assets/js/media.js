'use strict';
const ProAniMedia=(()=>{
 const ref=/^api\/v1\/media\/file\?id=[a-f0-9]{64}$/;
 function isRef(s){return typeof s==='string'&&ref.test(s);}
 function warning(e){return e.status===507?'Kho lưu trữ đã đạt hạn mức miễn phí hoặc thiếu chỗ trống. Không tải lên, không phát sinh phí.':e.status===413?'File vượt giới hạn tải lên của hệ thống.':e.status===415?'Định dạng file không được hỗ trợ.':e.status===503?'Máy chủ chưa lưu được file vào kho riêng. Dữ liệu cũ vẫn được giữ.':'Không thể tải file. Dữ liệu cũ vẫn được giữ.';}
 async function upload(blob){
  if(!(blob instanceof Blob)||!blob.size)throw new Error('Empty file');
  const limit=blob.type.startsWith('image/')?50:100;if(blob.size>limit*1048576)throw Object.assign(new Error('File too large'),{status:413});
  return ProAniAuth.uploadMedia(blob);
 }
 // A single moving emitter; particles stay behind and fade like a mouse trail.
 function startSparkleTrail(border){
  const count=64,pool=[];let cursor=0,raf=0,last=0,elapsed=0,credit=0,w=0,h=0,particleScale=1,stopped=false;
  const palette=['#fff7e9','#ffe1ed','#fff0cb','#f8bcd8'];
  for(let i=0;i<count;i++){const el=document.createElement('span');el.className='media-trail-particle';border.append(el);pool.push({el,age:2,life:1});}
  function measure(){w=border.clientWidth;h=border.clientHeight;particleScale=Math.max(1.15,Math.min(1.65,Math.sqrt(Math.min(w,h)/280)));}
  measure();const ro=new ResizeObserver(measure);ro.observe(border);
  function point(distance){const perimeter=2*(w+h);let d=((distance%perimeter)+perimeter)%perimeter;if(d<w)return [d,0];d-=w;if(d<h)return [w,d];d-=h;if(d<w)return [w-d,h];return [0,h-(d-w)];}
  function tick(t){raf=0;if(stopped)return;if(document.hidden||document.body.classList.contains('still')||matchMedia('(prefers-reduced-motion: reduce)').matches){last=0;for(const p of pool){p.age=2;p.el.style.opacity='0';}return;}
   if(last&&t-last<28){raf=requestAnimationFrame(tick);return;}
   const dt=last?Math.min((t-last)/1000,.075):0;last=t;elapsed+=dt;
   if(w>0&&h>0){const speed=Math.min(125,2*(w+h)/10);const rate=42;credit+=dt*rate;
    while(credit>=1){credit--;const p=pool[cursor++%count];const [x,y]=point(elapsed*speed-credit*speed/rate);p.x=x+(Math.random()-.5)*13*particleScale;p.y=y+(Math.random()-.5)*13*particleScale;p.vx=(Math.random()-.5)*12;p.vy=(Math.random()-.5)*12;p.age=0;p.life=.85+Math.random()*.55;p.size=(4.5+Math.random()*7.5)*particleScale;p.angle=Math.random()*360;p.el.style.color=palette[Math.floor(Math.random()*palette.length)];}
    for(const p of pool){p.age+=dt;if(p.age>=p.life){p.el.style.opacity='0';continue;}const f=1-p.age/p.life;p.el.style.opacity=String(.8*f);p.el.style.transform=`translate3d(${p.x+p.vx*p.age}px,${p.y+p.vy*p.age}px,0) translate(-50%,-50%) rotate(${p.angle+p.age*35}deg) scale(${p.size/10*(.4+.6*f)})`;}
   }raf=requestAnimationFrame(tick);
  }
  function resume(){if(!stopped&&!raf&&!document.hidden){last=0;raf=requestAnimationFrame(tick);}}
  document.addEventListener('visibilitychange',resume);const observer=new MutationObserver(resume);observer.observe(document.body,{attributes:true,attributeFilter:['class']});const mq=matchMedia('(prefers-reduced-motion: reduce)');mq.addEventListener('change',resume);resume();
  return ()=>{stopped=true;cancelAnimationFrame(raf);ro.disconnect();observer.disconnect();mq.removeEventListener('change',resume);document.removeEventListener('visibilitychange',resume);border.replaceChildren();};
 }
 let viewer=null;
 function open(img){
  if(viewer||!img.naturalWidth)return;
  const start=img.getBoundingClientRect(),focus=document.activeElement,app=document.getElementById('app');
  const overlay=document.createElement('div');overlay.className='media-viewer';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Xem ảnh gốc');
  const frame=document.createElement('div');frame.className='media-frame';
  const placeholder=document.createComment('photo viewer');img.replaceWith(placeholder);const large=img;
  const close=document.createElement('button');close.type='button';close.textContent='×';close.className='media-close';close.setAttribute('aria-label','Đóng ảnh');
  const border=document.createElement('div');border.className='media-sparkle-border';border.setAttribute('aria-hidden','true');

  frame.append(large,border);overlay.append(frame,close);document.body.append(overlay);viewer=overlay;
  const previousInert=app?.inert;if(app)app.inert=true;
  // Explicit dimensions avoid a layout jump while the already-loaded image is decoded.
  const scale=Math.min(innerWidth*.92/img.naturalWidth,innerHeight*.88/img.naturalHeight,1);frame.style.width=`${img.naturalWidth*scale}px`;frame.style.height=`${img.naturalHeight*scale}px`;
  const target=frame.getBoundingClientRect();const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches||document.body.classList.contains('still');let anim;
  let stopTrail=()=>{};
  const reveal=()=>{if(viewer===overlay){frame.classList.add('sparkles-ready');if(!reduced)stopTrail=startSparkleTrail(border);}};
  if(!reduced&&target.width&&target.height&&start.width&&start.height){const dx=start.left+start.width/2-target.left-target.width/2,dy=start.top+start.height/2-target.top-target.height/2;anim=frame.animate([{transform:`translate(${dx}px,${dy}px) scale(${start.width/target.width},${start.height/target.height})`},{transform:'none'}],{duration:650,easing:'cubic-bezier(.2,.8,.2,1)'});anim.onfinish=reveal;}else reveal();
  function dismiss(){if(viewer!==overlay)return;anim?.cancel();stopTrail();placeholder.replaceWith(large);overlay.remove();viewer=null;if(app)app.inert=previousInert;document.removeEventListener('keydown',key,true);focus?.focus?.();}
  function key(e){e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();dismiss();}else if(e.key==='Tab'){e.preventDefault();close.focus();}}
  close.onclick=dismiss;overlay.onclick=e=>{if(e.target===overlay)dismiss();};document.addEventListener('keydown',key,true);close.focus();
 }
 return {isRef,upload,warning,open};
})();
