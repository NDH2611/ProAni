'use strict';
const Tet = (() => {
 const screen = document.getElementById('tet');
 const find = selector => screen.querySelector(selector);
 const status = find('.tet-status');
 const modes = find('.tet-modes');
 const play = find('.tet-play');
 const result = find('.tet-result');
 const grid = find('.tet-grid');
 const shuffle = find('.tet-shuffle');
 const retry = find('.tet-retry');
 const popup = find('.tet-popup');
 const canvas = find('.tet-sky');
 const money = new Intl.NumberFormat('vi-VN');
 const envelopes = [];
 let state, phase, busy, session = 0, stopSky = () => {};
 let flights = [];

 function paper() {
  const shell = document.createElement('span');
  shell.className = 'tet-paper';
  for (const name of ['note', 'pocket', 'flap', 'seal']) {
   const piece = document.createElement('span');
   piece.className = 'tet-' + name;
   if (name === 'seal') piece.textContent = '福';
   shell.append(piece);
  }
  return shell;
 }

 function fillGrid() {
  for (let slot = 0; slot < 9; slot++) {
   const button = document.createElement('button');
   button.type = 'button';
   button.className = 'tet-envelope';
   button.setAttribute('aria-label', 'Mở bao lì xì số ' + (slot + 1));
   const number = document.createElement('span');
   number.className = 'tet-number';
   number.textContent = String(slot + 1);
   button.append(paper(), number);
   button.onclick = () => run('draw', slot);
   envelopes.push(button);
   grid.append(button);
  }
 }
 fillGrid();
 find('.tet-reveal').append(paper());
 find('.tet-popup-reveal').append(paper());
 find('.tet-popup-close').onclick = () => popup.close();

 function setStatus(message = '') {
  status.textContent = message;
  status.hidden = !message;
 }

 function render() {
  modes.hidden = phase !== 'modes';
  play.hidden = phase !== 'play' && phase !== 'reveal';
  find('.tet-actions').hidden = phase === 'reveal';
  result.hidden = phase !== 'result';
  retry.hidden = phase !== 'error';
  const locked = busy || !state;
  modes.querySelectorAll('button').forEach(button => { button.disabled = locked; });
  envelopes.forEach(button => { button.disabled = locked; });
  find('.tet-modes-back').disabled = locked;
  shuffle.disabled = locked || state?.remaining === 0;
  shuffle.textContent = `Shuffle · ${state?.remaining ?? 9}/9`;
  find('.tet-secret').hidden = !state?.secret || phase !== 'play';
 }

 function switchTo(next) {
  phase = next;
  render();
 }

 async function animateShuffle() {
  if (!motionAllowed() || !grid.animate) return;
  const boxes = envelopes.map(button => button.getBoundingClientRect());
  const order = boxes.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i--) {
   const j = Math.floor(Math.random() * i);
   [order[i], order[j]] = [order[j], order[i]];
  }
  flights = envelopes.map((button, index) => {
   const from = boxes[index], to = boxes[order[index]];
   const dx = to.left - from.left, dy = to.top - from.top;
   const lift = index % 2 ? 24 : -24;
   return button.firstElementChild.animate([
    { transform:'translate3d(0,0,0) rotateY(0)' },
    { transform:`translate3d(${dx * .45}px,${dy * .45 + lift}px,70px) rotateY(155deg)`, offset:.52 },
    { transform:`translate3d(${dx}px,${dy}px,0) rotateY(360deg)`, offset:.94 },
    { transform:`translate3d(${dx}px,${dy}px,0) rotateY(360deg)` }
   ], { duration:850, fill:'both', easing:'cubic-bezier(.35,.06,.25,1)' });
  });
  const activeFlights = flights;
  await Promise.allSettled(activeFlights.map(animation => animation.finished));
  activeFlights.forEach(animation => animation.cancel());
 }

 async function revealOtherEnvelopes(values, slot) {
  switchTo('reveal');
  setStatus(`Tám bao còn lại đã mở. Đang mở bao số ${slot + 1} của bạn…`);
  envelopes.forEach((button, index) => {
   if (index === slot) {
    button.dataset.selected = 'true';
    return;
   }
   const label = money.format(values[index]) + ' ₫';
   button.querySelector('.tet-note').textContent = label;
   button.setAttribute('aria-label', `Bao số ${index + 1}, ${label}`);
   button.dataset.opened = 'true';
  });
  await new Promise(resolve => setTimeout(resolve, 2500));
 }

 async function run(action, slot) {
  if (busy) return;
  busy = true;
  const current = session;
  setStatus(action === 'enter' ? 'Đang chuẩn bị lì xì…' : action === 'shuffle' ? 'Đang tráo lì xì…' : '');
  render();
  try {
   const [response] = await Promise.all([
    ProAniAuth.tetAction({action, revision:state?.revision, slot}),
    action === 'shuffle' ? animateShuffle() : null
   ]);
   if (current !== session) return;
   if (response.claim) {
    state = response;
    if (response.openedOthers) {
     await revealOtherEnvelopes(response.openedOthers, slot);
     if (current !== session) return;
    }
    const amount = money.format(state.claim.amount) + ' ₫';
    find('.tet-amount').textContent = amount;
    setStatus();
    switchTo('result');
    find('.tet-amount').setAttribute('aria-live','polite');
    find('.tet-amount').tabIndex = -1;
    if (action !== 'enter' && response.applied) {
     find('.tet-popup-amount').textContent = amount;
     popup.dataset.opening = String(motionAllowed());
     popup.showModal();
    } else find('.tet-amount').focus({preventScroll:true});
    return;
   }
   state = response;
   setStatus(action === 'enter' ? '' : response.applied
    ? 'Đã tráo mệnh giá. Chọn một bao để mở.'
    : 'Bộ lì xì đã thay đổi hoặc đã hết lượt tráo. Hãy chọn lại.');
   switchTo(action === 'enter' ? 'modes' : 'play');
  } catch (error) {
   if (current !== session) return;
   setStatus(error.status === 401
    ? 'Phiên đã hết hạn. Quay lại và đăng nhập lại.'
    : 'Chưa kết nối được. Thử lại để kiểm tra lượt và kết quả.');
   switchTo('error');
  } finally {
   if (current === session) {
    busy = false;
    render();
    if (action === 'enter' && phase === 'modes') find('.tet-fixed').focus({preventScroll:true});
    if (action === 'shuffle' && phase === 'play') (shuffle.disabled ? envelopes[0] : shuffle).focus({preventScroll:true});
   }
  }
 }

 find('.tet-fixed').onclick = () => run('fixed');
 find('.tet-random').onclick = async () => {
  switchTo('play');
  setStatus('Chọn một bao để mở.');
  busy = true;
  const current = session;
  render();
  await animateShuffle();
  if (current !== session) return;
  busy = false;
  render();
  envelopes[0].focus({preventScroll:true});
 };
 find('.tet-modes-back').onclick = () => { setStatus(); switchTo('modes'); find('.tet-fixed').focus(); };
 shuffle.onclick = () => run('shuffle');
 retry.onclick = () => run('enter');

 return {
  enter() {
   ++session;
   state = null;
   phase = 'loading';
   envelopes.forEach((button, slot) => {
    delete button.dataset.selected;
    delete button.dataset.opened;
    button.querySelector('.tet-note').textContent = '';
    button.setAttribute('aria-label', 'Mở bao lì xì số ' + (slot + 1));
   });
   busy = false;
   stopSky = startTetSky(canvas, motionAllowed);
   run('enter');
  },
  leave() {
   ++session;
   flights.forEach(animation => animation.cancel());
   flights = [];
   stopSky();
   if (popup.open) popup.close();
   busy = false;
  }
 };
})();

function enterTet() { Tet.enter(); }
function leaveTet() { Tet.leave(); }

function startTetSky(canvas, allowMotion) {
 const ctx = canvas.getContext('2d');
 const stars = Array.from({length:126}, () => [Math.random(), Math.random(), Math.random()]);
 const particles = [], rockets = [], flashes = [];
 const palettes = [
  ['#fff2bc','#ffcc79','#ee8b52'],
  ['#ffe1dd','#ff9ba9','#e85675'],
  ['#f4e5ff','#cdb0f4','#9c79de'],
  ['#dbfaff','#93ccef','#7195db']
 ];
 const shells = ['peony','chrysanthemum','willow','ring','heart'];
 const pick = list => list[Math.floor(Math.random()*list.length)];
 const between = (min,max) => min + Math.random()*(max-min);
 let width, height, raf, last, tick = 0, nextShow = 0, nextLow = 1050, meteorAt = 2200;
 let meteor, greeting;
 const textCanvas = document.createElement('canvas');
 textCanvas.width = 600;
 textCanvas.height = 100;
 const textCtx = textCanvas.getContext('2d');
 textCtx.font = 'bold 73px "Times New Roman", serif';
 textCtx.textAlign = 'center';
 textCtx.fillText('Happy New Year', 300, 72);
 const mask = textCtx.getImageData(0,0,600,100).data;
 const letters = [];
 for (let y=10;y<89;y+=4) for(let x=10;x<590;x+=4)
  if(mask[(y*600+x)*4+3]>140) letters.push([(x-300)/600,(y-56)/600]);

 function resize() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width*scale);
  canvas.height = Math.round(height*scale);
  ctx.setTransform(scale,0,0,scale,0,0);
 }

 function burst({x,y,kind,palette,size}) {
  flashes.push({x,y,color:palette[1],size,age:0});
  if(kind==='text')greeting={x,y,size,age:0};
  const count = kind==='willow' ? 115 : kind==='ring' ? 105 : 150;
  const lift = Math.random()*Math.PI*2;
  const dots = kind==='text' ? letters.map(([a,b])=>[a*size,b*size]) : Array.from({length:count},(_,i)=>{
   const angle=i/count*Math.PI*2+lift;
   if(kind==='heart'){
    return [16*Math.sin(angle)**3*size/19,-(13*Math.cos(angle)-5*Math.cos(2*angle)-2*Math.cos(3*angle)-Math.cos(4*angle))*size/19];
   }
   const radius=kind==='ring' ? between(.92,1.05) : kind==='peony'
    ? Math.sqrt(between(.06,1)) : kind==='chrysanthemum' ? between(.63,1.14) : between(.48,1);
   const h=kind==='willow' ? .72 : kind==='ring' ? .76 : 1;
   return [Math.cos(angle)*size*radius,Math.sin(angle)*size*radius*h];
  });
  for (const [dx,dy] of dots) {
   const color = kind==='text' ? palette[0] : pick(palette);
   const life = kind==='text' ? between(2200,3100) : kind==='willow' ? between(2600,3400) : between(1500,2350);
   particles.push({x,y,dx,dy,color,life,age:0,kind,phase:between(0,Math.PI*2)});
  }
 }

 function launch(kind,fx,fy,size,delay=0,palette=pick(palettes)) {
  const x=width*fx, y=height*fy;
  rockets.push({x,y,fromX:x+between(-.045,.045)*width,fromY:height*1.02,size,kind,palette,age:-delay,duration:between(700,1100)});
 }

 function launchShow() {
  const size=Math.min(width*.17,245);
  for(const fx of [.22,.78])launch(pick(shells),fx,between(.23,.37),size,between(0,320));
  launch('text',.5,Math.max(58, Math.min(110,height*.13))/height,Math.min(width*.91,760),160,palettes[0]);
  for(const [fx,fy] of [[.09,.18],[.91,.18],[.11,.72],[.89,.72]])
   launch(pick(shells),fx,fy,size*.46,between(180,700));
 }

 function sparkPosition(p, age) {
  const t=Math.max(0, age);
  const expansion=1-Math.exp(-t/(p.kind==='text'?154:740));
  const fall=p.kind==='text'?9:p.kind==='willow'?205:75;
  return [p.x+p.dx*expansion,p.y+p.dy*expansion+(t/p.life)**2*fall];
 }

 function paintGreeting(delta) {
  if(!greeting)return;
  greeting.age+=delta;
  const {x,y,size,age}=greeting;
  if(age>3350){greeting=null;return;}
  const alpha=Math.min(1,Math.max(0,(age-260)/360), (3350-age)/1030);
  if(!alpha)return;
  const span=size*.155;
  ctx.globalAlpha=alpha*.48;
  ctx.shadowColor='#ff9b36';
  ctx.shadowBlur=36;
  ctx.drawImage(greetingLight,x-size/2,y-span*.56,size,span);
  ctx.shadowBlur=0;
  ctx.globalAlpha=1;
  // Reuse the glyph mask as a colored light stamp.
  ctx.globalAlpha=alpha*.76;
  ctx.drawImage(greetingLight,x-size/2,y-span*.56,size,span);
 }

 const greetingLight=document.createElement('canvas');
 greetingLight.width=600;
 greetingLight.height=100;
 const lightCtx=greetingLight.getContext('2d');
 lightCtx.drawImage(textCanvas,0,0);
 lightCtx.globalCompositeOperation='source-in';
 const gold=lightCtx.createLinearGradient(0,21,0,77);
 gold.addColorStop(0,'#fffceb');
 gold.addColorStop(.55,'#ffe6ad');
 gold.addColorStop(1,'#ffac4d');
 lightCtx.fillStyle=gold;
 lightCtx.fillRect(0,0,600,100);

 function draw(now) {
  const delta=Math.min(40, now-(last ?? now));
  last=now;
  ctx.clearRect(0,0,width,height);
  const enabled = allowMotion();
  if (enabled) tick+=delta;
  for(const [x,y,z] of stars){
   ctx.globalAlpha=.35+z*.4+(enabled?Math.sin(tick/850+z*24)*.17:0);
   ctx.fillStyle=z>.82?'#ffdeaa':'#b9caff';
   ctx.beginPath();ctx.arc(x*width,y*height,.55+z*1.05,0,Math.PI*2);ctx.fill();
  }
  ctx.globalAlpha=1;
  if(enabled) {
   if(tick>=nextShow){launchShow();nextShow=tick+between(5600,6800);}
   if(tick>=nextLow){
    launch(pick(shells),between(.20,.80),between(.67,.85),Math.min(width*.16,185));
    nextLow=tick+between(850,1550);
   }
   if(tick>=meteorAt){
    meteor={x:width*(.5+Math.random()*.4),y:height*(.07+Math.random()*.13),age:0};
    meteorAt=tick+5400+Math.random()*4100;
   }
   if(meteor){
    meteor.age+=delta;
    const p=Math.min(1,meteor.age/680), x=meteor.x-p*Math.min(width*.39,280), y=meteor.y+p*Math.min(height*.23,125);
    if(p<1){
     const tail=ctx.createLinearGradient(x,y,x+74,y-34);
     tail.addColorStop(0,'#fffde8');tail.addColorStop(1,'#fff0');
     ctx.strokeStyle=tail;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+74,y-34);ctx.stroke();
    }else{
     const fade=Math.max(0,1-(meteor.age-680)/350), glow=ctx.createRadialGradient(x,y,0,x,y,18);
     glow.addColorStop(0,`rgba(255,236,191,${fade})`);glow.addColorStop(1,'#fff0');
     ctx.fillStyle=glow;ctx.fillRect(x-18,y-18,36,36);
     if(fade===0)meteor=null;
    }
   }
   ctx.globalCompositeOperation='lighter';
   for(let i=rockets.length-1;i>=0;i--){
    const rocket=rockets[i];rocket.age+=delta;
    if(rocket.age<0)continue;
    const progress=Math.min(1,rocket.age/rocket.duration);
    const x=rocket.fromX+(rocket.x-rocket.fromX)*progress;
    const y=rocket.fromY+(rocket.y-rocket.fromY)*(1-(1-progress)**1.55);
    const trail=ctx.createLinearGradient(x,y,x,y+38);
    trail.addColorStop(0,rocket.palette[0]);trail.addColorStop(1,'#fff0');
    ctx.globalAlpha=.91;ctx.fillStyle=trail;ctx.fillRect(x-1.3,y-1,2.6,38);
    if(progress===1){burst(rocket);rockets.splice(i,1);}
   }
   for(let i=flashes.length-1;i>=0;i--){
    const f=flashes[i];f.age+=delta;
    if(f.age>500){flashes.splice(i,1);continue;}
    const radius=Math.min(95,f.size*.55),glow=ctx.createRadialGradient(f.x,f.y,0,f.x,f.y,radius);
    glow.addColorStop(0,'#fff5d7');glow.addColorStop(.16,f.color);glow.addColorStop(1,'#fff0');
    ctx.globalAlpha=.52*(1-f.age/500)**2;
    ctx.fillStyle=glow;ctx.fillRect(f.x-radius,f.y-radius,radius*2,radius*2);
   }
   for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];p.age+=delta;
    const t=p.age/p.life;
    if(t>=1){particles.splice(i,1);continue;}
    const [x,y]=sparkPosition(p,p.age);
    const [tx,ty]=sparkPosition(p,p.age-(p.kind==='willow'?510:p.kind==='chrysanthemum'?345:p.kind==='text'?28:245));
    const alpha=Math.min(1,(1-t)*1.8)*(.78+.22*Math.cos(p.age/70+p.phase));
    ctx.strokeStyle=p.color;
    ctx.lineCap='round';
    ctx.globalAlpha=alpha*.22;
    ctx.lineWidth=p.kind==='text'?3.6:3.2;
    ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(x,y);ctx.stroke();
    ctx.globalAlpha=alpha*.82;
    ctx.lineWidth=p.kind==='text'?1.5:1.1;
    ctx.stroke();
    ctx.fillStyle=t<.57?'#fff0d1':p.color;
    ctx.globalAlpha=alpha;
    const point=p.kind==='text'?1.8:2.1;
    ctx.fillRect(x-point/2,y-point/2,point,point);
   }
   paintGreeting(delta);
   ctx.globalAlpha=1;
   ctx.globalCompositeOperation='source-over';
  }
  raf=requestAnimationFrame(draw);
 }
 resize();
 window.addEventListener('resize',resize);
 raf=requestAnimationFrame(draw);
 return ()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',resize);};
}
