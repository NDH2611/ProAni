let passingThrough = false;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const flameImage = document.getElementById('flame-frames');
const torches = [...document.querySelectorAll('.torch-frame')].map(canvas => canvas.getContext('2d'));
const flameAnchors = [[39,94],[38,94],[36,94],[35,94],[40,90],[37,90],
  [35,90],[31,90],[37,86],[37,86],[36,86],[34,86]];
let flameTimer;
let flameFrames;

function alignFlameFrames() {
  const source = document.createElement('canvas');
  source.width = 78;
  source.height = 100;
  const brush = source.getContext('2d', {willReadFrequently: true});
  return flameAnchors.map(([anchorX, anchorY], cell) => {
    brush.clearRect(0,0,78,100);
    brush.drawImage(flameImage, cell % 4 * 90 + 6, Math.floor(cell / 4) * 120 + 6, 78,100,0,0,78,100);
    const frame = brush.getImageData(0,0,78,100);
    for (let i = 0; i < frame.data.length; i += 4) {
      const intensity = Math.max(frame.data[i], frame.data[i+1], frame.data[i+2]);
      const alpha = Math.max(0, Math.min(1, (intensity - 21) / 211));
      frame.data[i+3] = Math.round(alpha * 255);
      if (alpha > 0) {
        for (let c = 0; c < 3; c++) frame.data[i+c] = Math.min(255, (frame.data[i+c] - 12) / alpha);
      }
    }
    return {frame, left:39-anchorX, top:93-anchorY};
  });
}

function updateTorchMotion() {
  clearInterval(flameTimer);
  if (!flameImage.complete || !flameImage.naturalWidth) return;
  flameFrames ||= alignFlameFrames();
  function draw() {
    const frame = reducedMotion.matches ? 0 : Math.floor(performance.now() / 83) % flameFrames.length;
    for (const [index, ctx] of torches.entries()) {
      if (!ctx) continue;
      const {frame: pixels, left, top} = flameFrames[(frame + index * 5) % flameFrames.length];
      ctx.clearRect(0,0,78,100);
      ctx.putImageData(pixels,left,top);
    }
  }
  draw();
  if (!reducedMotion.matches) flameTimer = setInterval(draw, 83);
}
flameImage.addEventListener('load', updateTorchMotion);
reducedMotion.addEventListener('change', updateTorchMotion);
updateTorchMotion();

function untilAnimation(element, name, timeout) {
  return new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer);
      element.removeEventListener('animationend', end);
      resolve();
    };
    const end = event => {
      if (event.target === element && event.animationName === name) finish();
    };
    const timer = setTimeout(finish, timeout);
    element.addEventListener('animationend', end);
  });
}

function playFrames(duration, draw) {
  return new Promise(resolve => {
    const start = performance.now();
    function frame(stamp) {
      const progress = Math.min(1, (stamp - start) / duration);
      draw(progress);
      if (progress < 1) requestAnimationFrame(frame);
      else resolve();
    }
    requestAnimationFrame(frame);
  });
}

function prepareDust(scene) {
  const canvas = scene.querySelector('.spell-dust');
  const context = canvas.getContext('2d');
  if (!context) return null;
  const {width, height} = scene.getBoundingClientRect();
  const ratio = Math.min(devicePixelRatio, 1.5);
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  context.scale(ratio, ratio);
  const colors = getComputedStyle(scene);
  return {
    canvas, context, width, height,
    glow: colors.getPropertyValue('--glow').trim(),
    bright: colors.getPropertyValue('--beam').trim(),
  };
}

function textParticles(targets, region) {
  const sprite = document.createElement('canvas');
  sprite.width = Math.ceil(region.width);
  sprite.height = Math.ceil(region.height);
  const brush = sprite.getContext('2d', {willReadFrequently: true});
  if (!brush || region.height === 0) return [];
  const segmenter = new Intl.Segmenter('vi', {granularity: 'grapheme'});
  const range = document.createRange();

  for (const target of targets) {
    const walk = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const node = walk.currentNode;
      if (!node.textContent.trim()) continue;
      const style = getComputedStyle(node.parentElement);
      if (style.visibility === 'hidden') continue;
      brush.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      brush.textBaseline = 'middle';
      for (const {segment, index} of segmenter.segment(node.textContent)) {
        if (!segment.trim()) continue;
        range.setStart(node, index);
        range.setEnd(node, index + segment.length);
        const letter = range.getBoundingClientRect();
        if (!letter.width || !letter.height) continue;
        brush.fillText(segment, letter.left - region.left, letter.top - region.top + letter.height * .49);
      }
    }
  }
  const w = sprite.width, h = sprite.height;
  const pixels = brush.getImageData(0, 0, w, h).data;
  const particles = [];
  const sample = Math.max(3, Math.round(Math.sqrt(w * h) / 190));
  for (let y = 0; y < h; y += sample) {
    for (let x = 0; x < w; x += sample) {
      if (pixels[(y * w + x) * 4 + 3] < 115 || Math.random() < .19) continue;
      particles.push({
        x, y, drift: (Math.random() - .5) * 56,
        fall: 18 + Math.random() * 66,
        size: .55 + Math.random() * 1.55,
      });
    }
  }
  return particles;
}

async function dissolveWard(scene, dust) {
  const seal = scene.querySelector('.seal');
  const panel = document.querySelector('main');
  const layout = scene.closest('.layout');
  const targets = [seal, panel];
  scene.classList.add('unsealing');
  layout.classList.add('erasing');
  if (!dust) {
    scene.classList.add('unsealing-fallback');
    layout.classList.add('erase-fallback');
    await untilAnimation(panel, 'wardBreak', 1250);
  } else {
    const {context, canvas, width, height, glow, bright} = dust;
    const region = canvas.getBoundingClientRect();
    const bounds = targets.map(element => ({element, rect: element.getBoundingClientRect()}));
    const first = bounds[0].rect.top - region.top;
    const last = bounds[1].rect.bottom - region.top;
    const distance = Math.max(1, last - first);
    const particles = textParticles(targets, region);
    for (const p of particles) p.release = Math.max(0, (p.y - first) / distance) * .76;

    context.fillStyle = bright;
    context.shadowColor = glow;
    context.shadowBlur = 5;
    await playFrames(1440, progress => {
      const sweep = region.top + first + distance * Math.min(1.15, progress / .77);
      for (const {element, rect} of bounds) {
        const percent = Math.max(0, Math.min(110, (sweep - rect.top) / rect.height * 100));
        element.style.setProperty('--dissolve', `${percent}%`);
      }
      context.clearRect(0, 0, width, height);
      for (const p of particles) {
        const age = (progress - p.release) / .24;
        if (age < 0 || age >= 1) continue;
        context.globalAlpha = (1 - age) * .97;
        context.fillRect(p.x + p.drift * age, p.y + p.fall * age * age, p.size, p.size);
      }
    });
    context.clearRect(0, 0, width, height);
    context.globalAlpha = 1;
  }
  for (const element of targets) element.style.visibility = 'hidden';
}

async function guideKey(scene, dust) {
  const key = scene.querySelector('.key');
  const lock = scene.querySelector('.lock');
  const inserted = untilAnimation(key, 'insertKey', 1410);
  scene.classList.add('keying');

  if (dust) {
    const {context, canvas, width, height, glow, bright} = dust;
    const sparks = [];
    context.shadowColor = glow;
    context.shadowBlur = 9;
    await playFrames(1240, progress => {
      const region = canvas.getBoundingClientRect();
      const moving = key.getBoundingClientRect();
      const plate = lock.getBoundingClientRect();
      const lockX = plate.left - region.left + plate.width * .5;
      const lockY = plate.top - region.top + plate.height * .545;
      const x = Math.min(lockX - 5, moving.left - region.left);
      const y = moving.top - region.top + moving.height * .5;
      if (progress > .10 && progress < .85) sparks.push({x, y, time: progress});
      while (sparks.length && sparks[0].time + .27 < progress) sparks.shift();
      context.clearRect(0, 0, width, height);
      context.lineCap = 'round';
      for (let i = 1; i < sparks.length; i++) {
        const prior = sparks[i - 1], spark = sparks[i];
        context.globalAlpha = Math.max(0, 1 - (progress - spark.time) / .27) * .7;
        context.strokeStyle = i % 3 === 0 ? bright : glow;
        context.lineWidth = 1 + i / sparks.length * 3;
        context.beginPath();
        context.moveTo(prior.x, prior.y);
        context.lineTo(spark.x, spark.y);
        context.stroke();
      }
      for (let i = 0; i < sparks.length; i += 2) {
        const spark = sparks[i], age = progress - spark.time;
        context.globalAlpha = Math.max(0, 1 - age / .27);
        context.fillStyle = bright;
        context.fillRect(spark.x - age * 24, spark.y + Math.sin(i * 1.7) * age * 48, 2, 2);
      }
      const burst = Math.max(0, 1 - Math.abs(progress - .78) / .21);
      if (burst > 0) {
        context.globalAlpha = burst * .85;
        context.fillStyle = bright;
        for (let i = 0; i < 12; i++) {
          const angle = i * Math.PI / 6 - progress * 3.4;
          const radius = 8 + (progress - .57) * (50 + (i % 3) * 20);
          context.fillRect(lockX + Math.cos(angle) * radius, lockY + Math.sin(angle) * radius, 2, 2);
        }
      }
    });
    context.globalAlpha = 1;
    context.clearRect(0, 0, width, height);
  }
  await inserted;
}

function createRefractionField(rect, center, scale) {
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = 96;
  mapCanvas.height = Math.max(48, Math.min(126, Math.round(96 * rect.height / rect.width)));
  const ctx = mapCanvas.getContext('2d');
  const {width, height} = mapCanvas;
  const pixels = ctx.createImageData(width, height);
  const radius = Math.hypot(rect.width, rect.height) * .51;
  const points = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x / (width - 1) * rect.width - center.x;
      const dy = y / (height - 1) * rect.height - center.y;
      const distance = Math.hypot(dx,dy);
      points.push({dx, dy, distance, angle:Math.atan2(dy,dx),
        influence:Math.max(0, 1 - distance / radius)});
    }
  }
  return (progress) => {
    const phase = Math.sin(progress * Math.PI * .78);
    for (let i = 0; i < points.length; i++) {
      const {dx, dy, distance, angle, influence} = points[i];
      const spin = angle - phase * (2.9 * influence ** 1.65 + .18 * influence);
      const stretch = distance * (1 + phase * (.72 * influence + .25 * influence ** 2));
      const sampledX = Math.cos(spin) * stretch;
      const sampledY = Math.sin(spin) * stretch;
      pixels.data[i*4] = 127.5 + (sampledX - dx) * 255 / scale;
      pixels.data[i*4+1] = 127.5 + (sampledY - dy) * 255 / scale;
      pixels.data[i*4+2] = 128;
      pixels.data[i*4+3] = 255;
    }
    ctx.putImageData(pixels,0,0);
    return mapCanvas.toDataURL('image/png');
  };
}

async function bendSpace(scene) {
  const room = scene.querySelector('.environment');
  const warp = document.getElementById('warp-strength');
  const map = document.getElementById('refraction-map');
  const duration = 1340;
  const door = scene.querySelector('.portal').getBoundingClientRect();
  const rect = scene.getBoundingClientRect();
  const center = {x:door.left + door.width / 2 - rect.left, y:door.top + door.height * .46 - rect.top};
  const scale = Math.max(rect.width,rect.height) * 1.55;
  const render = createRefractionField(rect,center,scale);
  const distorted = untilAnimation(room, 'refractionFade', duration + 180);
  let previousFrame = -1;
  scene.classList.add('warping');
  await Promise.all([distorted, playFrames(duration, progress => {
    const frame = Math.floor(progress * 30);
    if (frame === previousFrame) return;
    previousFrame = frame;
    map.setAttribute('href', render(progress));
    warp.setAttribute('scale', String(scale));
  })]);

  const flash = document.querySelector('.portal-flash');
  flash.style.setProperty('--flash-x', String(rect.left + center.x) + 'px');
  flash.style.setProperty('--flash-y', String(rect.top + center.y) + 'px');
  const flashed = untilAnimation(flash, 'finalFlash', 600);
  document.body.classList.add('portal-passing');
  await flashed;
}

const appPath = '/ProAni/';
const privacyPath = '/ProAni/assets/privacy.html';
const quickPath = '/ProAni/quick';
let privacyRequested = new URLSearchParams(location.search).get('next') === 'privacy';
let gateAuthenticated = false;

export function updatePrivacyLink(authenticated) {
  gateAuthenticated = authenticated;
  const link = document.getElementById('privacy-link');
  if (link) link.href = authenticated ? privacyPath : '?next=privacy';
}

export function doorDestination() {
  return privacyRequested ? privacyPath : appPath;
}

export function wantsPrivacy() {
  return privacyRequested;
}

const doorMain = document.querySelector('main');
doorMain.addEventListener('click', event => {
  const control = event.target.closest('button, a[href]');
  if (!control || control.disabled || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  if (!reducedMotion.matches) {
    control.classList.remove('text-activated');
    void control.offsetWidth;
    control.classList.add('text-activated');
    setTimeout(() => control.classList.remove('text-activated'), 650);
  }
  if (!(control instanceof HTMLAnchorElement) || event.defaultPrevented) return;
  if (control.id === 'privacy-link' && !gateAuthenticated) {
    event.preventDefault();
    privacyRequested = true;
    history.replaceState(history.state,'','?next=privacy');
    document.getElementById('status').textContent = document.body.dataset.theme === 'quick'
      ? 'Xác thực bằng Google Authenticator hoặc QR để mở trang Quyền riêng tư.'
      : 'Xác thực cổng đăng nhập để mở trang Quyền riêng tư.';
    const active = [...doorMain.querySelectorAll('button,input')].find(element =>
      !element.disabled && element.getClientRects().length);
    active?.focus();
    return;
  }
  if (control.origin !== location.origin || control.target || reducedMotion.matches) return;
  event.preventDefault();
  setTimeout(() => location.assign(control.href), 185);
});

export async function openDoor(destination = appPath) {
  if (passingThrough) return;
  passingThrough = true;
  const scene = document.querySelector('.scene');
  if (scene && !reducedMotion.matches) {
    document.getElementById('status').textContent = 'Đã xác thực. Phong ấn đang tan…';
    document.querySelector('main').inert = true;
    if (matchMedia('(max-width: 760px)').matches) {
      scene.scrollIntoView({block: 'start', behavior: 'instant'});
    }
    try {
      const dust = prepareDust(scene);
      await dissolveWard(scene, dust);
      await guideKey(scene, dust);
      const opened = untilAnimation(scene.querySelector('.leaf.right'), 'swingRight', 940);
      scene.classList.remove('keying');
      scene.classList.add('opening');
      await opened;
      await bendSpace(scene);
    } catch {
      // Keep navigation available when an optional animation API fails.
    }
  }
  location.replace(destination);
}

if (document.body.dataset.theme === 'full') {
  const $=id=>document.getElementById(id);const base='/ProAni/_passkey/';
  async function post(path,data={}){const r=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json','x-proani-passkey':'1'},body:JSON.stringify(data),cache:'no-store',credentials:'same-origin'});if(!r.ok){const error=Error('HTTP '+r.status);error.status=r.status;throw error;}return r.json();}
  const enableQuick = new URLSearchParams(location.search).get('next') === 'quick-totp';
  async function proceed() {
    if (enableQuick) {
      await post('trust');
      await openDoor(quickPath);
    } else {
      await openDoor(doorDestination());
    }
  }
  let browserTrusted = false;
  const account = () => $('gateway-account').value;
  function configureOtp(recovery) {
    const field=$('otp');
    field.value='';
    field.type=recovery?'password':'text';
    field.inputMode=recovery?'text':'numeric';
    field.maxLength=recovery?64:6;
    field.autocomplete=recovery?'off':'one-time-code';
    $('otp-label').textContent=recovery?'Mã khôi phục dùng một lần':'Mã Authenticator 6 số';
    $('otp-hint').textContent=recovery
      ? 'Dùng mã khôi phục gồm 32 ký tự từ 0–9 và a–f. Nếu đã lưu Passkey cho tài khoản này, bấm Xác thực Passkey.'
      : 'Nhập 6 số đang hiển thị trong Google Authenticator.';
    $('mode-otp').textContent=recovery?'Dùng mã Authenticator':'Dùng mã khôi phục';
    $('mode-otp').setAttribute('aria-pressed',String(recovery));
  }
  async function refresh(){
    const s=await post('status');
    browserTrusted=s.trusted&&s.totp;
    configureOtp(!browserTrusted);
    updatePrivacyLink(s.authenticated);
    $('enter').hidden=!s.authenticated;
    for (const id of ['gateway-account-label','totp','enroll','auth']) $(id).hidden=s.authenticated;
    $('mode-otp').hidden=!browserTrusted;
    $('logout').hidden=!s.authenticated;
    $('trust').hidden=!s.authenticated||!s.totp;
    $('status').textContent=s.authenticated?'Đã xác thực. Có thể vào ProAni.':
      browserTrusted?'Dùng Passkey, Authenticator hoặc mã khôi phục.':'Dùng Passkey hoặc mã khôi phục. Authenticator 6 số chỉ dùng trên trình duyệt đã tin cậy.';
    if (enableQuick) $('status').textContent=s.authenticated
      ? 'Bấm Bật Authenticator cho trình duyệt này để quay lại Truy cập nhanh.'
      : 'Xác thực một lần để bật Google Authenticator trên trình duyệt này.';
    if (wantsPrivacy()&&!s.authenticated) $('status').textContent='Xác thực cổng đăng nhập để mở trang Quyền riêng tư.';
  }
  async function run(fn){const buttons=[...document.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);try{await fn();}catch(e){$('status').textContent='Không thực hiện được: '+e.message;}finally{buttons.forEach(b=>b.disabled=false);}}
  $('register').onclick=()=>run(async()=>{if(!globalThis.PublicKeyCredential?.parseCreationOptionsFromJSON)throw Error('Trình duyệt không hỗ trợ Passkey này. Hãy dùng mã khôi phục hoặc thiết bị khác.');const code=$('code').value.trim();$('code').value='';const o=await post('register/options',{code,account:account()});const c=await navigator.credentials.create({publicKey:PublicKeyCredential.parseCreationOptionsFromJSON(o)});await post('register/verify',c.toJSON());await refresh();});
  $('auth').onclick=()=>run(async()=>{if(!globalThis.PublicKeyCredential?.parseRequestOptionsFromJSON)throw Error('Trình duyệt không hỗ trợ Passkey này. Hãy dùng mã khôi phục hoặc thiết bị khác.');const o=await post('auth/options',{account:account()});const c=await navigator.credentials.get({publicKey:PublicKeyCredential.parseRequestOptionsFromJSON(o)});if((await post('auth/verify',c.toJSON())).ok!==true)throw Error('Xác thực không thành công');await proceed();});
  $('verifyOtp').onclick=()=>run(async()=>{
    const field=$('otp'), recovery=field.type==='password';
    const raw=field.value.trim();
    const code=recovery?raw.toLowerCase():raw;
    if(recovery&&!/^[a-f0-9]{32}$/.test(code))throw Error(
      /^\d{6}$/.test(code)
        ? 'Đây là mã Authenticator 6 số. Trình duyệt này cần được tin cậy trước. Hãy dùng Passkey hoặc mã khôi phục 32 ký tự để đăng nhập.'
        : 'Hãy nhập mã khôi phục một lần gồm 32 ký tự từ 0–9 và a–f.');
    if(!recovery&&!/^\d{6}$/.test(code))throw Error('Hãy nhập đủ 6 số trong Google Authenticator.');
    try{
      await post('totp/verify',{code,account:account()});
    }catch(error){
      if(error.status===403)throw Error('Phiên đăng nhập hoặc quyền sử dụng mã đã hết. Hãy tải lại trang rồi thử lại.');
      if(error.status===400)throw Error(recovery?'Mã khôi phục sai tài khoản hoặc đã được dùng.':'Mã không đúng, đã hết hạn hoặc đã dùng.');
      if(error.status===429)throw Error('Đã nhập sai nhiều lần. Hãy chờ rồi thử lại.');
      throw error;
    }
    field.value='';
    await proceed();
  });
  $('trust').onclick=()=>run(async()=>{await post('trust');location.assign('/ProAni/quick');});
  $('mode-otp').onclick=()=>{
    if(!browserTrusted)return;
    configureOtp($('otp').type==='text');
    $('otp').focus();
  };
  $('otp').addEventListener('keydown',event=>{if(event.key==='Enter')$('verifyOtp').click();});
  $('logout').onclick=()=>run(async()=>{await post('logout');location.reload();});
  refresh().catch(e=>$('status').textContent='Không thể kiểm tra: '+e.message);
  $('enter').onclick=event=>{event.preventDefault();void openDoor();};
}
