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
 const particles = [], rockets = [];
 const colors = ['#ff9c35','#ff477f','#c771ff','#4ae9ff','#ffe76c','#72ffbd'];
 let width, height, raf, last, tick = 0, cycle = 0, meteorAt = 2200;
 let meteor;
 const textCanvas = document.createElement('canvas');
 textCanvas.width = 500;
 textCanvas.height = 100;
 const textCtx = textCanvas.getContext('2d');
 textCtx.font = 'bold 61px "Times New Roman", serif';
 textCtx.textAlign = 'center';
 textCtx.fillText('Happy New Year', 250, 68);
 const mask = textCtx.getImageData(0,0,500,100).data;
 const letters = [];
 for (let y=10;y<82;y+=4) for(let x=20;x<480;x+=4)
  if(mask[(y*500+x)*4+3]>140) letters.push([(x-250)/500,(y-48)/500]);

 function resize() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width*scale);
  canvas.height = Math.round(height*scale);
  ctx.setTransform(scale,0,0,scale,0,0);
 }

 function burst(rocket) {
  const {x,y,kind,color} = rocket;
  const count=kind==='heart'?172:72;
  const size=Math.min(width*.155,193);
  const dots=kind==='text' ? letters.map(([a,b])=>[a*Math.min(width*.84,675),b*Math.min(width*.84,675)])
   : Array.from({length:count}, (_,i)=>{
    const angle=i/count*Math.PI*2, radius=.55+Math.random()*.65;
    return kind==='heart'
     ? [16*Math.sin(angle)**3*size/19,-(13*Math.cos(angle)-5*Math.cos(2*angle)-2*Math.cos(3*angle)-Math.cos(4*angle))*size/19]
     : [Math.cos(angle)*Math.min(width*.12,66)*radius,Math.sin(angle)*Math.min(width*.12,66)*radius];
   });
  for(const [index,[dx,dy]] of dots.entries()) {
   const tint = index % 5 < 2 ? color : colors[Math.floor(Math.random()*colors.length)];
   particles.push({x,y,dx,dy,color:tint,age:0,life:kind==='text'?3250:2450+Math.random()*550,kind});
  }
 }

 function launch() {
  for(const [i,fx] of [.24,.5,.76].entries()){
   const y = i===1 ? Math.min(70, height*.087) : height*(width<700?.19:.30);
   rockets.push({x:width*fx,y,from:height*.97,kind:i===1?'text':'heart',color:colors[i],age:-i*150,duration:900+i*160});
  }
  for(const [i,[fx,fy]] of [[.10,.14],[.90,.14],[.10,.71],[.90,.71]].entries())
   rockets.push({x:width*fx,y:height*fy,from:Math.min(height,fy*height+height*.25),kind:'small',color:colors[(i+2)%colors.length],age:-i*190,duration:500});
 }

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
   if(tick>=cycle){launch();cycle=tick+5600;}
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
   for(let i=rockets.length-1;i>=0;i--){
    const rocket=rockets[i];rocket.age+=delta;
    if(rocket.age<0)continue;
    const progress=Math.min(1,rocket.age/rocket.duration);
    const y=rocket.from+(rocket.y-rocket.from)*(1-(1-progress)**1.55);
    ctx.fillStyle=rocket.color;ctx.fillRect(rocket.x-1,y,2,14*(1-progress)+2);
    if(progress===1){burst(rocket);rockets.splice(i,1);}
   }
   ctx.globalCompositeOperation='lighter';
   for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];p.age+=delta;
    const t=p.age/p.life;
    if(t>=1){particles.splice(i,1);continue;}
    const scale=1-Math.exp(-p.age/170);
    const alpha=Math.min(1,(1-t)*1.7)*(.83+.17*Math.cos(p.age/55+i));
    const x=p.x+p.dx*scale, y=p.y+p.dy*scale+t*t*(p.kind==='text'?8:32);
    const size=p.kind==='text'?2.7:3.5;
    ctx.fillStyle=p.color;
    ctx.globalAlpha=alpha*.17;
    ctx.fillRect(x-2,y-2,size+4,size+4);
    ctx.globalAlpha=alpha;
    ctx.fillRect(x,y,size,size);
   }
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
