'use strict';
const Tet = (() => {
 const screen = document.getElementById('tet');
 const find = selector => screen.querySelector(selector);
 const panel = find('.tet-panel');
 const status = find('.tet-status');
 const modes = find('.tet-modes');
 const play = find('.tet-play');
 const result = find('.tet-result');
 const rewardPaper = find('.tet-reveal');
 const grid = find('.tet-grid');
 const shuffle = find('.tet-shuffle');
 const warning = find('.tet-secret-warning');
 const retry = find('.tet-retry');
 const countdown = find('.tet-countdown');
 const clock = find('.tet-time');
 const collect = find('.tet-collect');
 const claimClock = find('.tet-claim-clock');
 const nextYear = find('.tet-next-year');
 const historyDialog = find('.tet-history');
 const historyRows = find('.tet-history-rows');
 const historyStatus = find('.tet-history-status');
 const canvas = find('.tet-sky');
 const starsCanvas = find('.tet-stars');
 const letterCanvas = find('.tet-letter-sky');
 const sealSentence = find('.tet-seal-sentence');
 const money = new Intl.NumberFormat('vi-VN');
 const sealWords = ['Trường','Sinh','Bất','Lão','Vạn','Sự','Tất','Thành','Công'];
 const envelopes = [];
 let state, phase, busy, timer, session = 0, sky, viewingNextYear = false;
 let awards = [];
 let pendingCountdown = false;
 let flights = [];
 let confetti = [];

 function makeSeal(label) {
  const seal = document.createElement('span');
  seal.className = 'tet-seal';
  seal.setAttribute('aria-hidden','true');
  const word = document.createElement('span');
  word.className = 'tet-seal-word';
  word.textContent = label;
  seal.append(word);
  return seal;
 }

 function paper(label) {
  const shell = document.createElement('span');
  shell.className = 'tet-paper';
  const gradient = `tet-pocket-ink-${envelopes.length}`;
  shell.innerHTML = `<span class="tet-note"></span>
   <svg class="tet-pocket" viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="${gradient}" x2="90%" y2="100%">
     <stop class="tet-pocket-light"/>
     <stop class="tet-pocket-middle" offset=".53"/>
     <stop class="tet-pocket-dark" offset="1"/>
    </linearGradient></defs>
    <path fill="url(#${gradient})" d="M1 1 L80 46 L159 1 V94 Q159 99 154 99 H6 Q1 99 1 94Z"/>
   </svg>
   <span class="tet-flap"></span>`;
  if(label)shell.append(makeSeal(label));
  return shell;
 }

 function fillGrid() {
  for (let slot = 0; slot < 9; slot++) {
   const button = document.createElement('button');
   button.type = 'button';
   button.className = 'tet-envelope';
   button.setAttribute('aria-label', 'Mở bao lì xì số ' + (slot + 1));
   button.append(paper(sealWords[slot]));
   button.onclick = () => run('draw', slot);
   envelopes.push(button);
   grid.append(button);
  }
 }
 fillGrid();
 const gridSeals = envelopes.map(button=>button.querySelector('.tet-seal'));
 rewardPaper.append(paper());
 function setStatus(message = '') {
  status.textContent = message;
  status.hidden = !message && phase !== 'play';
 }

 function render() {
  panel.dataset.phase = phase;
  countdown.hidden = phase !== 'countdown';
  collect.hidden = phase !== 'ready';
  claimClock.hidden = !['ready','modes','play'].includes(phase);
  if (phase === 'play' && claimClock.parentElement !== play) play.append(claimClock);
  if ((phase === 'ready' || phase === 'modes') && claimClock.parentElement !== panel) modes.before(claimClock);
  status.hidden = !status.textContent && phase !== 'play';
  modes.hidden = phase !== 'modes';
  play.hidden = phase !== 'play' && phase !== 'reveal';
  result.hidden = phase !== 'result' && phase !== 'center';
  result.dataset.centered = String(phase === 'center');
  retry.hidden = phase !== 'error';
  const locked = busy || !state;
  modes.querySelectorAll('button').forEach(button => { button.disabled = locked; });
  envelopes.forEach(button => { button.disabled = locked; });
  find('.tet-modes-back').disabled = locked;
  shuffle.disabled = locked || state?.remaining === 0;
  shuffle.textContent = `Lượt tráo còn ${state?.remaining ?? 9}/9`;
  if (phase !== 'reveal') find('.tet-secret').hidden = !state?.secret || phase !== 'play';
 }

 function switchTo(next) {
  phase = next;
  render();
 }

 function showAward(claim, animate = false) {
  clearTimeout(timer);
  const amount = find('.tet-amount');
  const label = money.format(claim.amount) + ' vnđ';
  amount.textContent = label;
  rewardPaper.querySelector('.tet-note').textContent = label;
  result.dataset.golden = String(claim.amount === 599000);
  amount.setAttribute('aria-live','polite');
  amount.tabIndex = -1;
  result.dataset.opening = String(animate);
  setStatus();
  switchTo('result');
  amount.focus({preventScroll:true});
 }

 function watchClaimWindow(window, serverNow) {
  clearTimeout(timer);
  const current = session;
  const wallStart = Date.now();
  const monotonicStart = performance.now();
  function tick() {
   if (current !== session) return;
   const elapsed = Math.max(Date.now()-wallStart, performance.now()-monotonicStart);
   const remaining = Math.max(0, window.endsAt-serverNow-elapsed);
   const seconds = Math.ceil(remaining/1000);
   const time = [Math.floor(seconds/3600), Math.floor(seconds/60)%60, seconds%60]
    .map(value=>String(value).padStart(2,'0')).join(':');
   claimClock.textContent = (window.phase==='ready'?'Hạn bấm nhận · ':'Hạn chọn lì xì · ') + time;
   if (remaining > 0 || busy) {
    timer = setTimeout(tick, remaining > 0 ? remaining%1000 || 1000 : 100);
    return;
   }
   if (warning.open) warning.close('cancel');
   schedule(true);
  }
  tick();
 }

 async function schedule(next = false) {
  clearTimeout(timer);
  viewingNextYear = next;
  const current = session;
  setStatus('Đang tải đồng hồ…');
  switchTo('loading');
  try {
   const {countdownStartsAt, opensAt, nextCountdownStartsAt, nextOpensAt, serverNow, claim, history, countdownOnly, window, selection} =
    await ProAniAuth.tetAction({action:pendingCountdown?'countdown':'schedule'});
   if (current !== session || viewingNextYear !== next) return;
   pendingCountdown = false;
   next = viewingNextYear = next || countdownOnly || (!claim && window.phase === 'expired');
   setStatus();
   awards = history;
   if (claim) state = {claim};
   if (claim && !next) {
    if (claim.mode === 'draw') placeSealSentence();
    showAward(claim);
    return;
   }
   if (!next && window.phase === 'select') {
    state = selection;
    switchTo('modes');
    watchClaimWindow(window, serverNow);
    find('.tet-fixed').focus({preventScroll:true});
    return;
   }
   if (!next && window.phase === 'ready') {
    switchTo('ready');
    watchClaimWindow(window, serverNow);
    collect.focus({preventScroll:true});
    return;
   }
   const deadline = next ? nextOpensAt : opensAt;
   const sandDuration = deadline - (next ? nextCountdownStartsAt : countdownStartsAt);
   const wallStart = Date.now();
   const monotonicStart = performance.now();
   switchTo('countdown');
   function update() {
    if (current !== session) return;
    const elapsed = Math.max(Date.now() - wallStart, performance.now() - monotonicStart);
    const remaining = Math.max(0, deadline - serverNow - elapsed);
    const seconds = Math.ceil(remaining / 1000);
    const days = Math.floor(seconds / 86400);
    const digits = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
    clock.textContent = (days ? `${days} ngày ` : '') + digits.map(value=>String(value).padStart(2,'0')).join(':');
    const pour = Math.max(0, 1 - remaining / sandDuration);
    countdown.style.setProperty('--tet-sand-level', pour);
    if (remaining > 0) {
     timer = setTimeout(update, remaining % 1000 || 1000);
     return;
    }
    if (next) {
     schedule(true);
     return;
    }
    switchTo('finale');
    const finish = () => {
     if (current !== session) return;
     schedule();
    };
    if (motionAllowed()) sky.finale(finish);
    else finish();
   }
   update();
  } catch (error) {
   if (current !== session || viewingNextYear !== next) return;
   setStatus(error.status === 401
    ? 'Phiên đã hết hạn. Quay lại và đăng nhập lại.'
    : 'Chưa tải được đồng hồ. Hãy thử lại.');
   switchTo('error');
  }
 }

 async function animateShuffle() {
  if (!motionAllowed() || !grid.animate) return;
  const current = session;
  screen.dataset.shuffling = 'true';
  const papers = envelopes.map(button => button.firstElementChild);
  const seals = papers.map(paper => paper.querySelector('.tet-seal'));
  const boxes = papers.map(paper => paper.getBoundingClientRect());
  const sealBoxes = seals.map(seal => seal.getBoundingClientRect());
  const bounds = grid.getBoundingClientRect();
  const order = boxes.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i--) {
   const j = Math.floor(Math.random() * i);
   [order[i], order[j]] = [order[j], order[i]];
  }
  const orbit = document.createElement('div');
  orbit.className = 'tet-seal-orbit';
  orbit.setAttribute('aria-hidden','true');
  grid.append(orbit);

  const duration = 1550;
  const centerX = bounds.left + bounds.width/2, centerY = bounds.top + bounds.height/2;
  const radiusX = Math.min(bounds.width*.57,window.innerWidth*.45);
  const radiusY = bounds.height*.55;
  const paperFlights = papers.map((paper, index) => {
   const from = boxes[index], to = boxes[order[index]];
   const x = from.left + from.width/2, y = from.top + from.height/2;
   const targetX = to.left + to.width/2, targetY = to.top + to.height/2;
   const pack = (destX,destY,angle=0) =>
    `translate(${centerX+(destX-centerX)*.44-x}px,${centerY+(destY-centerY)*.44-y}px) rotate(${angle}deg) scale(.53)`;
   return paper.animate([
    { transform:'none' },
    { transform:pack(x,y),offset:.16 },
    { transform:pack((x+targetX)/2,(y+targetY)/2,index%2?21:-21),offset:.43 },
    { transform:pack(targetX,targetY),offset:.63 },
    { transform:pack(targetX,targetY),offset:.76 },
    { transform:`translate(${targetX-x}px,${targetY-y}px)`,offset:.90 },
    { transform:`translate(${targetX-x}px,${targetY-y}px)` }
   ], {duration,fill:'both',easing:'linear'});
  });
  const sealFlights = seals.map((seal,index)=>{
   const box = sealBoxes[index];
   const x = box.left + box.width/2 - bounds.left;
   const y = box.top + box.height/2 - bounds.top;
   seal.style.left = `${x}px`;
   seal.style.top = `${y}px`;
   seal.style.width = `${box.width}px`;
   orbit.append(seal);
   const startAngle = index/seals.length*Math.PI*2-Math.PI/2;
   const arc = Array.from({length:19},(_,step)=>{
    const progress=step/18, angle=startAngle+progress*Math.PI*2;
    const dx=bounds.width/2+Math.cos(angle)*radiusX-x;
    const dy=bounds.height/2+Math.sin(angle)*radiusY-y;
    return {offset:.18+progress*.56,transform:`translate3d(${dx}px,${dy}px,0) scale(.87)`};
   });
   return seal.animate([
    {transform:'none'}, ...arc,
    {transform:'none',offset:.96},
    {transform:'scale(1.06)',offset:.985},
    {transform:'none'}
   ],{duration,fill:'both'});
  });
  const activeFlights = [...paperFlights,...sealFlights];
  flights = activeFlights;
  await Promise.allSettled(activeFlights.map(animation => animation.finished));
  if (current === session) {
   papers.forEach((paper,index)=>envelopes[order[index]].append(paper));
  }
  seals.forEach((seal,index)=>{
   seal.style.removeProperty('left');
   seal.style.removeProperty('top');
   seal.style.removeProperty('width');
   envelopes[index].firstElementChild.append(seal);
  });
  activeFlights.forEach(animation=>animation.cancel());
  orbit.remove();
  if (current === session) delete screen.dataset.shuffling;
 }

 function celebrateSecret() {
  if (!motionAllowed() || !screen.animate) return;
  const colors = ['#ffd36d','#fff2c2','#e35369','#f6a6ad'];
  const spread = Math.min(window.innerWidth * .5, 420);
  const lift = Math.min(window.innerHeight * .75, 550);
  confetti.forEach(animation => animation.cancel());
  confetti = Array.from({length:34}, (_, index) => {
   const piece = document.createElement('span');
   piece.className = 'tet-confetti';
   piece.setAttribute('aria-hidden','true');
   piece.style.backgroundColor = colors[index % colors.length];
   screen.append(piece);
   const side = index % 2 ? -1 : 1;
   const x = side * (35 + Math.random() * spread);
   const y = lift * (.48 + Math.random() * .52);
   const turn = side * (140 + Math.random() * 480);
   const apex = .45 + Math.random() * .08;
   const frames = Array.from({length:25}, (_, step) => {
    const offset = step / 24;
    const time = offset / apex;
    // The derivative of this parabola is zero at its apex.
    const vertical = -y * (2*time-time*time);
    const horizontal = side*18 + x*(1-Math.exp(-2.2*offset));
    return {offset, transform:`translate3d(${horizontal}px,${vertical}px,0) rotate(${turn*offset}deg)`,
     opacity:Math.min(1,(1-offset)/.22)};
   });
   const animation = piece.animate(frames,{duration:1800+Math.random()*460,delay:index%7*24,fill:'both'});
   animation.finished.then(()=>piece.remove(),()=>piece.remove());
   return animation;
  });
 }

 function placeSealSentence() {
  sealSentence.append(...gridSeals);
  sealSentence.hidden = false;
 }

 async function liftSeals() {
  if (!motionAllowed() || !sealSentence.animate) {
   placeSealSentence();
   return;
  }
  const origins = gridSeals.map(seal=>seal.getBoundingClientRect());
  placeSealSentence();
  const destinations = gridSeals.map(seal=>seal.getBoundingClientRect());
  const lifts = gridSeals.map((seal,index)=>{
   const from = origins[index], to = destinations[index];
   const x = from.left + (from.width - to.width)/2 - to.left;
   const y = from.top + (from.height - to.height)/2 - to.top;
   return seal.animate([
    {transform:`translate(${x}px,${y}px) scale(${from.width/to.width})`},
    {transform:`translate(${x*.32}px,${y*.2-12}px) scale(1.08)`,offset:.66},
    {transform:'none'}
   ],{duration:760,delay:Math.floor(index/3)*75,fill:'both',easing:'cubic-bezier(.25,.65,.25,1)'});
  });
  flights = lifts;
  await Promise.allSettled(lifts.map(animation=>animation.finished));
  lifts.forEach(animation=>animation.cancel());
 }

 async function revealOtherEnvelopes(values, slot, current) {
  switchTo('reveal');
  envelopes[slot].dataset.selected = 'true';
  await liftSeals();
  if (current !== session) return;
  for (const [index, button] of envelopes.entries()) {
   if (index === slot) continue;
   await new Promise(resolve => setTimeout(resolve, 1040));
   if (current !== session) return;
   const label = money.format(values[index]) + ' vnđ';
   button.querySelector('.tet-note').textContent = label;
   button.setAttribute('aria-label', `Bao số ${index + 1}, ${label}`);
   button.dataset.opened = 'true';
  }
  await new Promise(resolve => setTimeout(resolve, 1950));
 }

 async function centerChosenEnvelope(slot, jackpot, current) {
  const from = envelopes[slot].firstElementChild.getBoundingClientRect();
  const paper = rewardPaper.firstElementChild;
  result.dataset.opening = 'false';
  result.dataset.golden = 'false';
  switchTo('center');
  setStatus('');
  if (motionAllowed() && paper.animate) {
   const to = paper.getBoundingClientRect();
   const x = from.left + from.width/2 - to.left - to.width/2;
   const y = from.top + from.height/2 - to.top - to.height/2;
   const move = paper.animate([
    {transform:`translate3d(${x}px,${y}px,0) scale(${from.width/to.width})`},
    {transform:'none'}
   ],{duration:540,easing:'cubic-bezier(.23,.72,.26,1)'});
   flights = [move];
   await move.finished.catch(()=>{});
   if (current !== session) return;
   for (let step=1;step<=4;step++) {
    const distance = step*(jackpot?3.8:2.7);
    const duration = 460+step*62;
    const glow = jackpot?'#ffd56b':'#fff4de';
    const pulse = paper.animate([
     {transform:'none',filter:'brightness(1)',offset:0},
     {transform:`translateX(-${distance}px) rotate(-${step*1.4}deg)`,filter:'brightness(1.24)',offset:.18},
     {transform:`translateX(${distance}px) rotate(${step*1.4}deg)`,filter:`brightness(${1.22+step*.14}) drop-shadow(0 0 ${step*4}px ${glow})`,offset:.38},
     {transform:`translateX(-${distance*.76}px) rotate(-${step}deg)`,filter:'brightness(1.22)',offset:.56},
     {transform:`translateX(${distance*.58}px)`,filter:'brightness(1.1)',offset:.74},
     {transform:`translateX(-${distance*.25}px)`,filter:'brightness(1)',offset:.88},
     {transform:'none',filter:'brightness(1)',offset:1}
    ],{duration});
    flights = [pulse];
    if (jackpot) {
     await new Promise(resolve => setTimeout(resolve, duration*.16));
     if (current !== session) return;
     result.dataset.golden = 'true';
     await new Promise(resolve => setTimeout(resolve, duration*.58));
     if (current !== session) return;
     result.dataset.golden = 'false';
    }
    await pulse.finished.catch(()=>{});
    if (current !== session) return;
   }
  } else {
   await new Promise(resolve => setTimeout(resolve, 300));
  }
 }

 async function run(action, slot) {
  if (busy) return;
  busy = true;
  const current = session;
  if (action !== 'draw') setStatus(action === 'enter' ? 'Đang chuẩn bị lì xì…' : '');
  render();
  try {
   const [response] = await Promise.all([
    ProAniAuth.tetAction({action, revision:state?.revision, slot}),
    action === 'shuffle' ? animateShuffle() : null
   ]);
   if (current !== session) return;
   if (response.windowUnavailable) {
    await schedule();
    return;
   }
   if (response.claim) {
    clearTimeout(timer);
    state = response;
    if (!response.applied) {
     await schedule();
     return;
    }
    const jackpot = state.claim.amount === 599000;
    if (response.openedOthers) {
     await revealOtherEnvelopes(response.openedOthers, slot, current);
     if (current !== session) return;
     await centerChosenEnvelope(slot, jackpot, current);
     if (current !== session) return;
    }
    showAward(state.claim, action !== 'enter' && response.applied && motionAllowed());
    return;
   }
   state = response;
   setStatus(action === 'enter' ? '' : response.applied
    ? 'Đã tráo mệnh giá. Chọn một bao để mở.'
    : 'Bộ lì xì đã thay đổi hoặc đã hết lượt tráo. Hãy chọn lại.');
   switchTo(action === 'enter' ? 'modes' : 'play');
   if(action === 'enter') watchClaimWindow(response.window, response.serverNow);
   if (action === 'shuffle' && response.applied && response.secret) celebrateSecret();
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
 collect.onclick = () => { switchTo('loading'); run('enter'); };
 nextYear.onclick = () => {
  sealSentence.hidden = true;
  pendingCountdown = true;
  schedule(true);
 };
 function renderHistory() {
  historyRows.replaceChildren();
  for (const {year, name, amount} of awards) {
   const row = historyRows.insertRow();
   row.insertCell().textContent = year;
   const icon = document.createElement('span');
   icon.className = 'tet-history-envelope';
   icon.dataset.golden = String(amount === 599000);
   icon.setAttribute('role','img');
   icon.setAttribute('aria-label', amount === 599000 ? 'Lì xì vàng' : 'Lì xì đỏ');
   const recipient = document.createElement('span');
   recipient.className = 'tet-history-name';
   recipient.textContent = name;
   row.insertCell().append(icon, recipient);
   row.insertCell().textContent = money.format(amount) + ' vnđ';
  }
  if (!awards.length) {
   const empty = historyRows.insertRow().insertCell();
   empty.colSpan = 3;
   empty.textContent = 'Chưa nhận lì xì.';
  }
 }
 find('.tet-history-open').onclick = async () => {
  const current = session;
  historyStatus.hidden = true;
  renderHistory();
  historyDialog.showModal();
  try {
   const {history} = await ProAniAuth.tetAction({action:'history'});
   if (current !== session) return;
   awards = history;
   renderHistory();
  } catch (error) {
   if (current === session && historyDialog.open) historyStatus.hidden = false;
  }
 };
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
 shuffle.onclick = () => {
  if (!state?.secret) { run('shuffle'); return; }
  warning.returnValue = 'cancel';
  warning.showModal();
 };
 warning.addEventListener('close', () => {
  if (warning.returnValue === 'confirm' && phase === 'play') run('shuffle');
 });
 retry.onclick = () => schedule(viewingNextYear);

 return {
  enter() {
   ++session;
   state = null;
   awards = [];
   pendingCountdown = false;
   phase = 'loading';
   sealSentence.hidden = true;
   envelopes.forEach((button, slot) => {
    button.firstElementChild.append(gridSeals[slot]);
    delete button.dataset.selected;
    delete button.dataset.opened;
    delete button.dataset.golden;
    button.querySelector('.tet-note').textContent = '';
    button.setAttribute('aria-label', 'Mở bao lì xì số ' + (slot + 1));
   });
   busy = false;
   sky = startTetSky(canvas, starsCanvas, letterCanvas, motionAllowed, ()=>phase==='reveal'||phase==='center', ()=>!sealSentence.hidden);
   refreshTetConstellations();
   schedule();
  },
  leave() {
   ++session;
   flights.forEach(animation => animation.cancel());
   flights = [];
   confetti.forEach(animation => animation.cancel());
   confetti = [];
   clearTimeout(timer);
   sky?.stop();
   phase = null;
   delete screen.dataset.shuffling;
   if (warning.open) warning.close('cancel');
   if (historyDialog.open) historyDialog.close();
   busy = false;
  }
 };
})();

function enterTet() { Tet.enter(); }
function leaveTet() { Tet.leave(); }

function startTetSky(canvas, starsCanvas, letterCanvas, allowMotion, isRevealing, hasSealSentence) {
 const ctx = canvas.getContext('2d');
 const starsCtx = starsCanvas.getContext('2d');
 const lettersCtx = letterCanvas.getContext('2d');
 const stars = Array.from({length:90}, () => [Math.random(), Math.random(), Math.random()]);
 const bursts = [], rockets = [];
 const palettes = [
  ['#fff2bc','#ffcc79','#ee8b52'],
  ['#ffe1dd','#ff9ba9','#e85675'],
  ['#f4e5ff','#cdb0f4','#9c79de'],
  ['#dbfaff','#93ccef','#7195db']
 ];
 const shells = ['circle','heart'];
 const atlas = new Image();
 atlas.src = 'assets/media/tet/tet-shells.png';
 const shellTile = 192;
 const shellFall = 48;
 const pick = list => list[Math.floor(Math.random()*list.length)];
 const between = (min,max) => min + Math.random()*(max-min);
 const sprites = new Map();
 const reserved = {main:0, left:0, right:0, finale:0};
 let greeting = null, finale = null;
 const upperCorners = [
  {lane:'left', x:.12, next:0},
  {lane:'right', x:.88, next:0}
 ];
 let lastSample, frameInterval = 16.7, hadLetters = false;
 let lowResolution = false;
 let width, height, letterHeight, greetingY, greetingWidth, raf, last, wasMoving = false, tick = 0, nextShow = 0, nextLow = 1050, nextSide = 750, side = 0, meteorAt = 2200;
 let meteor;

 function dot(color) {
  if (sprites.has(color)) return sprites.get(color);
  const sprite=document.createElement('canvas');
  sprite.width=sprite.height=32;
  const paint=sprite.getContext('2d');
  const glow=paint.createRadialGradient(16,16,0,16,16,16);
  glow.addColorStop(0,'#fff8e6');
  glow.addColorStop(.13,'#fff4d8');
  glow.addColorStop(.28,color);
  glow.addColorStop(.54,color+'78');
  glow.addColorStop(1,color+'00');
  paint.fillStyle=glow;
  paint.fillRect(0,0,32,32);
  sprites.set(color,sprite);
  return sprite;
 }
 for(const color of palettes.flat())dot(color);
 const white=dot('#fff2bc');

 // Sample the letters once. Only individual points are drawn into the live sky.
 const stencil=document.createElement('canvas');
 stencil.width=600;
 stencil.height=100;
 const text=stencil.getContext('2d');
 text.font='bold 73px "Times New Roman", serif';
 text.textAlign='center';
 text.fillText('Happy New Year',300,72);
 const mask=text.getImageData(0,0,600,100).data;
 const letters=[];
 // Center each spark on actual ink and leave the counters inside letters untouched.
 for(let y=8;y<92;y+=4)for(let x=0;x<600;x+=4){
  let count=0, sumX=0, sumY=0;
  for(let dy=0;dy<4;dy++)for(let dx=0;dx<4;dx++){
   if(mask[((y+dy)*600+x+dx)*4+3]<160)continue;
   ++count;
   sumX+=x+dx;
   sumY+=y+dy;
  }
  if(count>=4)letters.push([sumX/count,sumY/count]);
 }

 // Prepaint the separated sparks once. A single scaled draw animates the whole greeting.
 const letterSheet=document.createElement('canvas');
 letterSheet.width=600;
 letterSheet.height=100;
 const letterInk=letterSheet.getContext('2d');
 for(const [index,[x,y]] of letters.entries()){
  const size=index%5===0?5.4:4.6;
  letterInk.globalAlpha=index%6===0?.73:1;
  letterInk.drawImage(dot(palettes[0][index%3]),x-size/2,y-size/2,size,size);
 }

 function sizeFireworkCanvas(pixelBudget) {
  const scale=Math.min(1,Math.sqrt(pixelBudget/Math.max(1,width*height)));
  canvas.width=Math.round(width*scale);
  canvas.height=Math.round(height*scale);
  ctx.setTransform(scale,0,0,scale,0,0);
 }

 function resize() {
  width=canvas.clientWidth;
  height=canvas.clientHeight;
  letterHeight=letterCanvas.clientHeight;
  greetingY=Math.max(58,Math.min(110,window.innerHeight*.13));
  greetingWidth=Math.min(width*.91,760);
  letterCanvas.parentElement.style.setProperty('--tet-seal-row-top', `${greetingY+greetingWidth*.08+10}px`);
  bursts.length=0;
  greeting=null;
  hadLetters=false;
  rockets.length=0;
  for(const lane of Object.keys(reserved))reserved[lane]=0;
  upperCorners.forEach((corner,i)=>{corner.next=tick+240+i*380;});
  nextShow=tick;
  nextLow=tick+1050;
  nextSide=tick+750;
  if (finale) finale.start = null;
  const scale=Math.min(1,Math.sqrt(430000/Math.max(1,width*height)));
  for(const layer of [starsCanvas,letterCanvas]){
   layer.width=Math.round(width*scale);
   layer.height=Math.round(layer.clientHeight*scale);
  }
  sizeFireworkCanvas(lowResolution?405000:640000);
  starsCtx.setTransform(scale,0,0,scale,0,0);
  lettersCtx.setTransform(scale,0,0,scale,0,0);
  for(const [x,y,z] of stars){
   starsCtx.globalAlpha=.35+z*.54;
   const size=2+z*6;
   starsCtx.drawImage(white,x*width-size/2,y*height-size/2,size,size);
  }
 }

 function burst({x,y,kind,palette,size,layers,lane}) {
  paintDot(dot(palette[1]),x,y,Math.min(size*.62,66),.8);
  if(kind==='text'){
   greeting={x,y,size,age:0};
   return;
  }
  const column=layers.length-2;
  const row=shells.indexOf(kind)*palettes.length+palettes.indexOf(palette);
  const count=layers.reduce((total,[amount])=>total+amount,0);
  bursts.push({x,y,size,age:0,life:between(1500,1950),lane,count,column,row});
 }

 function launch(kind,fx,fy,size,delay=0,palette=pick(palettes),lane='main',layerCount=Math.floor(between(2,6))){
  let x=width*fx, y=height*fy;
  const layers=Array.from({length:layerCount},(_,i)=>{
   const radius=.24+.76*(i+1)/layerCount;
   return [Math.round((size<100?33:58)*radius),radius];
  });
  if(kind!=='text'){
   // Reserve enough particles before liftoff so a rocket always bursts on arrival.
   const count=layers.reduce((total,[amount])=>total+amount,0);
   const limit=lane==='finale'?1240:lane==='main'?(frameInterval>21?225:350):118;
   if(reserved[lane]+count>limit)return false;
   reserved[lane]+=count;
   size=Math.min(size,(width-24)/2,(height-shellFall-24)/2);
   const margin=size+12;
   x=Math.max(margin,Math.min(width-margin,x));
   y=Math.max(margin,Math.min(height-margin-shellFall,y));
  }
  rockets.push({x,y,fromX:x+between(-.045,.045)*width,
   fromY:height*1.02,size,kind,palette,layers,lane,age:-delay,duration:between(770,1060),sprite:dot(palette[0])});
  return true;
 }

 function launchShow(){
  const size=Math.min(width*.175,255);
  for(const [i,fx] of [.36,.64,.50].entries()){
   launch(pick(shells),fx,between(.29,.52),size*(i===2?.92:1),i*245);
  }
  if(!hasSealSentence())launch('text',.5,greetingY/height,greetingWidth,160,palettes[0]);
 }

 function launchFinale(){
  const size=Math.min(width*.16,height*.235,240);
  const positions=[[.5,.39],[.21,.32],[.79,.32],[.33,.58],[.67,.58],[.5,.49]];
  for(const [index,[x,y]] of positions.entries()){
   launch(index%3===1?'heart':'circle',x,y,size*(index===0?1.18:.83),
    index*145,palettes[index%3===1?1:0],'finale',index%2===0?5:4);
  }
  launch('text',.5,greetingY/height,greetingWidth,260,palettes[0]);
 }

 function paintDot(sprite,x,y,size,alpha){
  ctx.globalAlpha=alpha;
  ctx.drawImage(sprite,x-size/2,y-size/2,size,size);
 }

 function paintGreeting(x,y,size,alpha){
  lettersCtx.globalAlpha=alpha;
  lettersCtx.drawImage(letterSheet,x-size/2,y-size*.09,size,size/6);
  hadLetters=true;
 }

 function draw(now){
  raf=requestAnimationFrame(draw);
  if(lastSample!==undefined) frameInterval=.86*frameInterval+.14*Math.min(60,now-lastSample);
  lastSample=now;
  const revealing=isRevealing();
  const lightMode=revealing||frameInterval>22;
  if(now-(last??-Infinity)<(lightMode?53:32))return;
  const delta=Math.min(80,now-(last??now));
  last=now;
  if(!allowMotion()){
   if(wasMoving)ctx.clearRect(0,0,width,height);
   if(hadLetters&&(wasMoving||!hasSealSentence())){
    lettersCtx.clearRect(0,0,width,letterHeight);
    hadLetters=false;
   }
   wasMoving=false;
   if(hasSealSentence()&&!hadLetters)paintGreeting(width/2,greetingY,greetingWidth,1);
   if(finale){
    const finish=finale.finish;
    finale=null;
    finish();
   }
   return;
  }
  wasMoving=true;
  tick+=delta;
  if(!lowResolution&&!finale&&tick>900&&frameInterval>23){
   lowResolution=true;
   sizeFireworkCanvas(405000);
  }
  // Clear the sky without blending a translucent rectangle over the whole canvas.
  ctx.clearRect(0,0,width,height);
  if(hadLetters)lettersCtx.clearRect(0,0,width,letterHeight);
  hadLetters=false;

  if(finale){
   if(finale.start===null){
    finale.start=tick;
    launchFinale();
    nextShow=tick+5000;
   }
   if(tick-finale.start>=3900){
    const finish=finale.finish;
    finale=null;
    finish();
   }
  }
  for(const corner of upperCorners){
   if(revealing||finale||tick<corner.next)continue;
   const fired=launch(pick(shells),corner.x,between(.12,.21),Math.min(width*.082,95),0,pick(palettes),corner.lane);
   corner.next=tick+(fired?between(1750,2450):160);
  }
  if(!revealing&&!finale&&tick>=nextShow){launchShow();nextShow=tick+between(6100,7200);}
  if(!lightMode&&!finale&&tick>=nextLow){
   const fired=launch(pick(shells),between(.35,.65),between(.65,.79),Math.min(width*.155,190));
   nextLow=tick+(fired?between(690,1090):180);
  }
  if(!lightMode&&!finale&&tick>=nextSide){
   const fx=side%2===0?between(.10,.19):between(.81,.90);
   const fired=launch(pick(shells),fx,between(.39,.79),Math.min(width*.085,110));
   if(fired)side++;
   nextSide=tick+(fired?between(880,1420):200);
  }
  if(tick>=meteorAt){
   meteor={x:width*between(.5,.9),y:height*between(.07,.20),age:0};
   meteorAt=tick+between(5400,9000);
  }
  if(meteor){
   meteor.age+=delta;
   const p=Math.min(1,meteor.age/680), x=meteor.x-p*Math.min(width*.39,280), y=meteor.y+p*Math.min(height*.23,125);
   if(p<1){
    for(let i=4;i>0;i--)paintDot(white,x+i*8,y-i*4,9-i,.48/i);
   }
   paintDot(white,x,y,p<1?13:38,p<1?1:Math.max(0,1-(meteor.age-680)/390));
   if(meteor.age>=1070)meteor=null;
  }
  for(let i=rockets.length-1;i>=0;i--){
   const rocket=rockets[i];rocket.age+=delta;
   if(rocket.age<0)continue;
   const p=Math.min(1,rocket.age/rocket.duration);
   for(let trail=3;trail>=0;trail--){
    const step=Math.max(0,p-trail*.023);
    paintDot(rocket.sprite,rocket.fromX+(rocket.x-rocket.fromX)*step,
     rocket.fromY+(rocket.y-rocket.fromY)*(1-(1-step)**1.55),11-trail*1.7,.95/(trail+1));
   }
   if(p===1){burst(rocket);rockets.splice(i,1);}
  }
  for(let i=bursts.length-1;i>=0;i--){
   const group=bursts[i];
   group.age+=delta;
   const t=group.age/group.life;
   if(t>=1){
    reserved[group.lane]-=group.count;
    bursts.splice(i,1);
    continue;
   }
   if(!atlas.naturalWidth)continue;
   const {x,y,age,size,column,row}=group;
   const fade=Math.min(1,(1-t)*2.6);
   for(let trail=2;trail>=0;trail--){
    const at=age-trail*108;
    if(at<=0)continue;
    const radius=size*(1-Math.exp(-at/660));
    const span=radius*shellTile/84;
    if(span<1)continue;
    const centerY=y+(at/group.life)**2*shellFall;
    ctx.globalAlpha=trail?fade*(trail===1?.34:.17)*Math.min(1,t*4):fade;
    ctx.drawImage(atlas,column*shellTile,row*shellTile,shellTile,shellTile,x-span/2,centerY-span/2,span,span);
   }
  }
  if(hasSealSentence()){
   greeting=null;
   paintGreeting(width/2,greetingY,greetingWidth,.94+.06*Math.sin(tick/135));
  }else if(greeting){
   greeting.age+=delta;
   const {x,y,size,age}=greeting;
   if(age>=3100)greeting=null;
   else {
    const widthNow=size*(1-Math.exp(-age/166));
    paintGreeting(x,y,widthNow,Math.min(1,(1-age/3100)*3.2)*(.92+.08*Math.sin(age/135)));
   }
  }
  ctx.globalAlpha=1;
  ctx.globalCompositeOperation='source-over';
 }
 resize();
 window.addEventListener('resize',resize);
 raf=requestAnimationFrame(draw);
 return {
  finale(finish){finale={start:null,finish};},
  stop(){cancelAnimationFrame(raf);window.removeEventListener('resize',resize);}
 };
}

function refreshTetConstellations() {
 const views = [
  ['sagittarius',
   [[48,24],[80,49],[96,51],[111,32],[115,91],[145,96],[171,85],[192,25],[188,116],
    [217,127],[216,105],[250,91],[181,153],[203,165],[110,136],[85,111],[44,97],[18,126],
    [17,145],[38,193],[70,225],[101,205],[111,231]],
   [[0,1,2,3],[2,4,5,6,7],[6,8,9,10,11],[8,12,13],[5,14,15,4],[15,16,17,18,19,20,21],[20,22]]],
  ['libra',
   [[126,28],[178,65],[169,137],[127,170],[127,185],[109,74],[93,86],[74,101]],
   [[0,1,2,0,5,6,7],[2,3,4]]]
 ];
 const ns = 'http://www.w3.org/2000/svg';
 const sky = document.querySelector('.tet-constellations');
 for (const [sign, points, links] of views) {
  const view = sky.querySelector('.tet-' + sign);
  if (!view.hasChildNodes()) {
   for (const link of links) {
    const path = document.createElementNS(ns,'polyline');
    path.setAttribute('points',link.map(index=>points[index].join(',')).join(' '));
    path.setAttribute('pathLength','1');
    view.append(path);
   }
   const rays = Array.from({length:16},(_,i)=>{
    const angle=i*Math.PI/8;
    const radius=i%2===1?1.9:i%4===0?10:6.5;
    return `${Math.cos(angle)*radius},${Math.sin(angle)*radius}`;
   }).join(' ');
   for (const [x,y] of points) {
    const anchor = document.createElementNS(ns,'g');
    anchor.setAttribute('transform',`translate(${x} ${y})`);
    const star = document.createElementNS(ns,'g');
    star.classList.add('tet-star');
    const halo = document.createElementNS(ns,'circle');
    halo.setAttribute('r','5');
    halo.classList.add('tet-star-halo');
    const raysShape = document.createElementNS(ns,'polygon');
    raysShape.setAttribute('points',rays);
    raysShape.classList.add('tet-star-core');
    const point = document.createElementNS(ns,'circle');
    point.setAttribute('r','1.8');
    point.classList.add('tet-star-point');
    star.append(halo,raysShape);
    anchor.append(star,point);
    view.append(anchor);
   }
  }
 }
}
