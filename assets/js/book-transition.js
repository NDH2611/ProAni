'use strict';
// A single reversible cover animation shared by every book renderer.
async function animateBookCover(direction, title) {
 const section=document.getElementById('book'), wrap=section.querySelector('.book-wrap');
 const tools=section.querySelector('.book-tools');
 const rect=wrap.getBoundingClientRect();
 if(rect.width<1||rect.height<1||!Element.prototype.animate)return;
 const stage=document.createElement('div');
 stage.className='cover-transition';stage.setAttribute('aria-hidden','true');
 Object.assign(stage.style,{left:`${rect.left}px`,top:`${rect.top}px`,width:`${rect.width}px`,height:`${rect.height}px`});
 stage.innerHTML='<div class="cover-volume"><div class="cover-paper cover-paper-left"></div><div class="cover-paper cover-paper-right"></div><div class="cover-hinged"><div class="cover-front"><div class="cover-ornament"><span class="cover-kicker">ProAni</span><img src="assets/media/ui/owl-sticker-cut-opt.webp" alt=""><strong class="cover-title"></strong><span class="cover-footer">Những kỷ niệm của chúng ta</span></div></div><div class="cover-inside"></div></div></div>';
 stage.querySelector('.cover-title').textContent=title;
 document.body.append(stage);section.classList.add('cover-in-progress');section.inert=true;
 const duration=1050,reverse=direction==='close';
 const opts={duration,fill:'both',direction:reverse?'reverse':'normal',easing:'linear'};
 const animations=[];
 const play=(selector,frames)=>animations.push(stage.querySelector(selector).animate(frames,opts));
 play('.cover-volume',[{transform:'translateX(-25%)',offset:0},{transform:'translateX(-25%)',offset:.2},{transform:'translateX(0)',offset:.86},{transform:'translateX(0)',offset:1}]);
 play('.cover-hinged',[{transform:'rotateY(0deg)',offset:0},{transform:'rotateY(0deg)',offset:.2},{transform:'rotateY(-180deg)',offset:.86},{transform:'rotateY(-180deg)',offset:1}]);
 play('.cover-paper-left',[{opacity:0,offset:0},{opacity:0,offset:.35},{opacity:1,offset:.7},{opacity:1,offset:1}]);
 // Fade the blank paper into the actual content only after the cover opens.
 const reveal=wrap.animate([{opacity:0,offset:0},{opacity:0,offset:.86},{opacity:1,offset:1}],opts);
 animations.push(reveal);
 animations.push(stage.animate([{opacity:1,offset:0},{opacity:1,offset:.86},{opacity:0,offset:1}],opts));
 try{await Promise.all(animations.map(a=>a.finished));}catch{}finally{
   animations.forEach(a=>a.cancel());stage.remove();section.classList.remove('cover-in-progress');section.inert=false;
 }
}
