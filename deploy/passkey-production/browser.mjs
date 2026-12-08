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
  if (!reducedMotion.matches && !passingThrough) flameTimer = setInterval(draw, 83);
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
  return new Promise((resolve, reject) => {
    const start = performance.now();
    function frame(stamp) {
      const progress = Math.min(1, (stamp - start) / duration);
      try { draw(progress); } catch (error) { reject(error); return; }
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
  const sample = Math.max(2, Math.round(Math.sqrt(w * h) / 360));
  for (let y = 0; y < h; y += sample) {
    for (let x = 0; x < w; x += sample) {
      if (pixels[(y * w + x) * 4 + 3] < 98 || Math.random() < .20) continue;
      particles.push({
        x, y, drift: (Math.random() - .5) * 56,
        fall: 18 + Math.random() * 66,
        size: .75 + Math.random() * 1.8,
      });
    }
  }
  return particles;
}

async function dissolveForm(scene, dust) {
  const panel = document.querySelector('main');
  const layout = scene.closest('.layout');
  const targets = [panel];
  layout.classList.add('erasing');
  if (!dust) {
    layout.classList.add('erase-fallback');
    await untilAnimation(panel, 'wardBreak', 1250);
  } else {
    const {context, canvas, width, height, glow, bright} = dust;
    const region = canvas.getBoundingClientRect();
    const bounds = targets.map(element => ({element, rect: element.getBoundingClientRect()}));
    const first = bounds[0].rect.top - region.top;
    const last = bounds.at(-1).rect.bottom - region.top;
    const distance = Math.max(1, last - first);
    const particles = textParticles(targets, region);
    for (const p of particles) p.release = Math.max(0, (p.y - first) / distance) * .65;

    context.fillStyle = bright;
    context.shadowColor = glow;
    context.shadowBlur = 5;
    await playFrames(1180, progress => {
      const sweep = region.top + first + distance * Math.min(1.15, progress / .65);
      for (const {element, rect} of bounds) {
        const percent = Math.max(0, Math.min(110, (sweep - rect.top) / rect.height * 100));
        element.style.setProperty('--dissolve', `${percent}%`);
      }
      context.clearRect(0, 0, width, height);
      for (const p of particles) {
        const age = (progress - p.release) / .34;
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

const chainCanvas = document.querySelector('.lock-chains');
const chainContext = chainCanvas.getContext('2d');
const lockPlate = document.querySelector('.lock');
const wardCanvas = document.querySelector('.magic-ward');
const wardContext = wardCanvas.getContext('2d');
const keyArtwork = document.getElementById('key-artwork');
const keyFlight = keyArtwork.closest('.key-flight');
let chainLinks = [];
let bindingsReleased = false;

function configureChains() {
  if (!chainContext || bindingsReleased) return;
  const frame = chainCanvas.getBoundingClientRect();
  const plate = lockPlate.getBoundingClientRect();
  const door = lockPlate.closest('.portal').getBoundingClientRect();
  if (!frame.width || !frame.height) return;
  const ratio = Math.min(devicePixelRatio, 1.5);
  chainCanvas.width = Math.ceil(frame.width * ratio);
  chainCanvas.height = Math.ceil(frame.height * ratio);
  chainContext.setTransform(ratio, 0, 0, ratio, 0, 0);
  const center = plate.left + plate.width / 2 - frame.left;
  const lockY = plate.top - frame.top + plate.height * .49;
  const size = Math.min(25, Math.max(13, door.width * .05));
  chainLinks = [];
  for (const side of [-1, 1]) {
    const wallGap = side < 0 ? door.left - frame.left : frame.right - door.right;
    const wallX = side < 0 ? door.left - frame.left : door.right - frame.left;
    const bracketX = wallX + side * Math.min(27, Math.max(7, wallGap * .56));
    for (const row of [-1, 1]) {
      const anchor = {x: bracketX, y: lockY + row * plate.height * .54};
      const end = {x: center + side * plate.width * (row < 0 ? .34 : .19), y: lockY + row * plate.height * .19};
      const count = Math.max(1, Math.round(Math.hypot(end.x - anchor.x, end.y - anchor.y) / (size * .66)));
      chainLinks.push({x: anchor.x, y: anchor.y, size, anchor: true});
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const sag = plate.height * .19;
        chainLinks.push({
          x: anchor.x + (end.x - anchor.x) * t,
          y: anchor.y + (end.y - anchor.y) * t + sag * t * (1 - t),
          angle: Math.atan2(end.y - anchor.y + sag * (1 - 2 * t), end.x - anchor.x),
          size, edge: i % 2 !== 0
        });
      }
    }
  }
  drawChains();
}

function drawChains() {
  const ctx = chainContext;
  if (!ctx) return;
  ctx.clearRect(0, 0, chainCanvas.clientWidth, chainCanvas.clientHeight);
  for (const link of chainLinks) {
    const {x, y, size, edge} = link;
    ctx.save();
    ctx.translate(x, y);
    if (link.anchor) {
      const stone = ctx.createLinearGradient(-size * .48, 0, size * .48, 0);
      stone.addColorStop(0, '#25180f');
      stone.addColorStop(.4, '#86572d');
      stone.addColorStop(.75, '#412619');
      stone.addColorStop(1, '#b48451');
      ctx.beginPath();
      ctx.roundRect(-size * .42, -size * .72, size * .84, size * 1.44, 3);
      ctx.fillStyle = stone;
      ctx.shadowColor = '#050203';
      ctx.shadowBlur = 6;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#d6ab74';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(0, side * size * .51, size * .085, 0, Math.PI * 2);
        ctx.fill();
      }
      const bolt = ctx.createRadialGradient(-2, -3, 1, 0, 0, size * .44);
      bolt.addColorStop(0, '#fff0b7');
      bolt.addColorStop(.42, '#bd873e');
      bolt.addColorStop(.8, '#63401f');
      bolt.addColorStop(1, '#ffe2a2');
      ctx.fillStyle = bolt;
      ctx.beginPath();
      ctx.ellipse(0, 0, size * .34, size * .45, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.rotate(link.angle);
      const h = size * (edge ? .24 : .47);
      const metal = ctx.createLinearGradient(0, -h / 2 - 2, 0, h / 2 + 2);
      metal.addColorStop(0, '#673710');
      metal.addColorStop(.19, '#f4b650');
      metal.addColorStop(.36, '#fff1bc');
      metal.addColorStop(.50, '#a9601f');
      metal.addColorStop(.77, '#efac4d');
      metal.addColorStop(1, '#6b3913');
      ctx.beginPath();
      ctx.roundRect(-size / 2, -h / 2, size, h, h / 2);
      ctx.lineWidth = size * .205;
      ctx.strokeStyle = '#301a12';
      ctx.shadowColor = '#080401';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.lineWidth = size * .145;
      ctx.strokeStyle = metal;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawMagicCircle() {
  if (!wardContext || bindingsReleased) return;
  const size = wardCanvas.clientWidth;
  if (!size) return;
  const ratio = Math.min(devicePixelRatio, 2);
  wardCanvas.width = wardCanvas.height = Math.ceil(size * ratio);
  const ctx = wardContext;
  ctx.setTransform(wardCanvas.width / 240, 0, 0, wardCanvas.height / 240,
    wardCanvas.width / 2, wardCanvas.height / 2);
  ctx.shadowColor = '#6bccff';
  ctx.shadowBlur = 9;
  ctx.strokeStyle = '#a6e5ff';
  ctx.fillStyle = '#e4f8ff';
  const full = Math.PI * 2;
  const point = (radius, angle) => [radius * Math.cos(angle), radius * Math.sin(angle)];
  for (const [radius, lineWidth] of [[106, 1.7], [89, 1.2], [83, 1.6], [61, .8]]) {
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, full);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const position = point(i % 2 ? 37 : 79, -Math.PI / 2 + i * full / 12);
    if (!i) ctx.moveTo(...position);
    else ctx.lineTo(...position);
  }
  ctx.stroke();

  ctx.font = '600 13px "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 6; i++) {
    const angle = -Math.PI / 2 + i * full / 6;
    ctx.save();
    ctx.rotate(angle);
    ctx.translate(106, 0);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(...point(83, angle), 6, 0, full);
    ctx.stroke();
    const labelAngle = angle + full / 12;
    const top = Math.sin(labelAngle) < 0;
    for (const [index, letter] of [...'ProAni'].entries()) {
      const next = labelAngle + (index - 2.5) * (top ? .089 : -.089);
      ctx.save();
      ctx.translate(...point(97, next));
      ctx.rotate(next + (top ? Math.PI / 2 : -Math.PI / 2));
      ctx.fillText(letter, 0, 0);
      ctx.restore();
    }
  }
}

function bindingParticles(layers, region) {
  const particles = [];
  for (const [canvas, ctx, color] of layers) {
    if (!ctx || !canvas.width) continue;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    const ratio = canvas.width / rect.width;
    const step = Math.max(2, Math.ceil(ratio * 3.1));
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let y = 0; y < canvas.height; y += step) {
      for (let x = 0; x < canvas.width; x += step) {
        const offset = (y * canvas.width + x) * 4;
        if (pixels[offset + 3] < 110 || Math.max(pixels[offset], pixels[offset + 1], pixels[offset + 2]) < 125) continue;
        const screenY = y / ratio;
        particles.push({
          x: rect.left - region.left + x / ratio,
          y: rect.top - region.top + screenY,
          release: (screenY / rect.height) * .52,
          vx: (Math.random() - .5) * 90,
          vy: -13 - Math.random() * 57,
          size: .78 + Math.random() * 1.52,
          phase: Math.random() * Math.PI * 2, color
        });
      }
    }
  }
  return particles;
}

async function dissolveBindings(dust) {
  bindingsReleased = true;
  const layers = [[chainCanvas, chainContext, '#ffe3a2'], [wardCanvas, wardContext, '#c8f1ff']];
  if (dust) {
    const {context: ctx, canvas, width, height} = dust;
    const particles = bindingParticles(layers, canvas.getBoundingClientRect());
    await playFrames(1470, progress => {
      for (const [layer] of layers) layer.style.setProperty('--dissolve', `${Math.min(108, progress / .52 * 108)}%`);
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      for (const color of ['#ffe3a2', '#c8f1ff']) {
        ctx.strokeStyle = ctx.fillStyle = ctx.shadowColor = color;
        ctx.shadowBlur = 4;
        for (const p of particles) {
          if (p.color !== color) continue;
          const age = (progress - p.release) / .48;
          if (age < 0 || age >= 1) continue;
          const shine = .43 + .57 * Math.sin(p.phase + age * 13) ** 2;
          ctx.globalAlpha = (1 - age) * shine;
          const x = p.x + p.vx * age;
          const y = p.y + p.vy * age + age * age * 32;
          const size = p.size * (1 - age);
          if (p.size < 1.6) ctx.fillRect(x, y, size, size);
          else {
            ctx.beginPath();
            ctx.moveTo(x - size * 2, y);
            ctx.lineTo(x + size * 2, y);
            ctx.moveTo(x, y - size * 2);
            ctx.lineTo(x, y + size * 2);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    });
    ctx.clearRect(0, 0, width, height);
  }
  for (const [layer] of layers) layer.hidden = true;
}

const bindingResize = new ResizeObserver(() => {
  configureChains();
  drawMagicCircle();
});
bindingResize.observe(chainCanvas);
bindingResize.observe(wardCanvas);
configureChains();
drawMagicCircle();

// Outer contour and the three openings in the 350×350 key artwork.
const keyContours = [
  [[200,45],[229,49],[249,62],[269,59],[283,65],[288,74],[284,83],[306,93],[320,111],[322,131],
    [315,150],[294,167],[273,173],[245,175],[193,169],[191,180],[183,187],[177,190],[166,189],
    [99,246],[123,267],[124,277],[112,286],[97,276],[104,286],[105,294],[93,304],[61,280],
    [47,289],[32,285],[24,270],[29,257],[43,251],[146,165],[148,155],[155,146],[174,142],
    [159,100],[160,77],[174,55]],
  [[277,104],[279,121],[265,137],[245,144],[212,145],[258,150],[289,143],[301,132],[302,123],[293,112]],
  [[204,65],[187,71],[179,85],[181,104],[191,128],[189,102],[197,82],[214,71],[233,74],[221,67]],
  [[258,67],[257,74],[261,79],[273,81],[278,77],[272,68]]
];

function addKeyDepth(size) {
  const model = keyArtwork.parentElement;
  const scale = size / 350;
  const pieces = document.createDocumentFragment();
  const back = keyArtwork.cloneNode();
  back.removeAttribute('id');
  back.classList.add('back');
  pieces.append(back);
  for (const contour of keyContours) {
    for (const [i, [x, y]] of contour.entries()) {
      const [nextX, nextY] = contour[(i + 1) % contour.length];
      const dx = nextX - x;
      const dy = nextY - y;
      const direction = Math.atan2(dy, dx);
      const wall = document.createElement('span');
      wall.className = 'key-side';
      wall.style.width = `${Math.hypot(dx, dy) * scale + .26}px`;
      wall.style.transform = `translate3d(${x * scale}px,${y * scale}px,0) rotateZ(${direction}rad) rotateX(90deg) translateY(-50%)`;
      pieces.append(wall);
    }
  }
  model.append(pieces);
}

async function guideKey(dust) {
  if (!dust) return;
  const {context: ctx, canvas, width, height} = dust;
  const region = canvas.getBoundingClientRect();
  const hole = lockPlate.querySelector('.plate-slot').getBoundingClientRect();
  const slot = {x: hole.left + hole.width / 2 - region.left, y: hole.top + hole.height * .27 - region.top};
  const size = Math.min(124, Math.max(76, width * .24));
  const startX = -size * .17;
  const sparks = [];
  const spine = [];
  const smooth = value => value * value * (3 - 2 * value);
  const phase = (progress, start, end) => Math.min(1, Math.max(0, (progress - start) / (end - start)));
  let lastSample = -1;
  if (!keyArtwork.complete) await keyArtwork.decode().catch(() => {});
  keyFlight.style.setProperty('--key-size', `${size}px`);
  keyFlight.style.setProperty('--key-y', `${slot.y}px`);
  addKeyDepth(size);
  keyFlight.hidden = false;
  await playFrames(2300, progress => {
    ctx.clearRect(0, 0, width, height);
    const flight = phase(progress, 0, .49);
    const align = smooth(phase(progress, .49, .70));
    const insertion = smooth(phase(progress, .70, .81));
    const turn = smooth(phase(progress, .81, .95));
    const approachX = slot.x - size * .10;
    const x = startX + (approachX - startX) * (1 - (1 - flight) ** 1.7) + (slot.x - approachX) * align;
    const tail = x - size * .78 * Math.cos(align * Math.PI / 2);
    keyFlight.style.setProperty('--key-x', `${x}px`);
    keyFlight.style.setProperty('--key-yaw', `${align * 90}deg`);
    keyFlight.style.setProperty('--key-roll', `${align * 28 + turn * 65}deg`);
    keyFlight.style.setProperty('--key-depth', `${-insertion * size * .22}px`);
    keyFlight.style.setProperty('--key-opacity', Math.min(1, (1 - progress) / .065).toString());
    const sample = Math.floor(progress * 125);
    if (sample !== lastSample && flight < 1 && tail > -20) {
      spine.push({x: tail, time: progress});
      for (let i = 0; i < 4; i++) {
        sparks.push({
          x: tail - Math.random() * 12,
          y: slot.y + (Math.random() - .5) * 13,
          dy: (Math.random() - .5) * 100,
          size: .8 + Math.random() * 1.65,
          time: progress
        });
      }
      lastSample = sample;
    }
    while (spine.length && spine[0].time < progress - .17) spine.shift();
    while (sparks.length && sparks[0].time < progress - .24) sparks.shift();
    ctx.save();
    ctx.shadowColor = '#ffab76';
    ctx.shadowBlur = 7;
    for (let i = 1; i < spine.length; i++) {
      const a = spine[i - 1];
      const b = spine[i];
      const age = (progress - b.time) / .17;
      ctx.strokeStyle = '#ffe8ab';
      ctx.globalAlpha = (1 - age) ** 1.4 * .76;
      ctx.lineWidth = 1 + (1 - age) * 3;
      ctx.beginPath();
      ctx.moveTo(a.x, slot.y);
      ctx.lineTo(b.x, slot.y);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff1c4';
    for (const spark of sparks) {
      const age = (progress - spark.time) / .24;
      ctx.globalAlpha = (1 - age) ** 1.6;
      const radius = Math.max(.35, spark.size * (1 - age * .67));
      ctx.beginPath();
      ctx.arc(spark.x - age * 48, spark.y + spark.dy * age, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (turn > 0) {
      ctx.save();
      ctx.globalAlpha = (1 - turn) * .86;
      ctx.fillStyle = '#ffe5b7';
      for (let i = 0; i < 18; i++) {
        const angle = i * 2.399 - turn * 3;
        const radius = 5 + turn * (28 + i % 4 * 8);
        ctx.fillRect(slot.x + Math.cos(angle) * radius, slot.y + Math.sin(angle) * radius, 2, 2);
      }
      ctx.restore();
    }
  });
  keyFlight.hidden = true;
  ctx.clearRect(0, 0, width, height);
}

function createRefractionField(rect, center, scale) {
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = 110;
  mapCanvas.height = Math.max(48, Math.min(150, Math.round(110 * rect.height / rect.width)));
  const ctx = mapCanvas.getContext('2d');
  const {width, height} = mapCanvas;
  const pixels = ctx.createImageData(width, height);
  const radius = Math.hypot(rect.width, rect.height) * .64;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x / (width - 1) * rect.width - center.x;
      const dy = y / (height - 1) * rect.height - center.y;
      const distance = Math.hypot(dx, dy);
      const influence = Math.max(0, 1 - distance / radius);
      const spin = Math.atan2(dy, dx) + 4.9 * influence ** 1.54;
      const stretch = distance * (1 + 1.30 * influence + .44 * influence ** 2);
      const offset = (y * width + x) * 4;
      pixels.data[offset] = 127.5 + (Math.cos(spin) * stretch - dx) * 255 / (scale * rect.width);
      pixels.data[offset + 1] = 127.5 + (Math.sin(spin) * stretch - dy) * 255 / (scale * rect.height);
      pixels.data[offset + 2] = 128;
      pixels.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return mapCanvas.toDataURL('image/png');
}

function prepareVortexSky(scene) {
  const sky = scene.querySelector('.vortex-sky');
  const bounds = scene.getBoundingClientRect();
  const ratio = Math.min(1, 940 / bounds.width, 920 / bounds.height);
  sky.width = Math.max(1, Math.ceil(bounds.width * ratio));
  sky.height = Math.max(1, Math.ceil(bounds.height * ratio));
  const ctx = sky.getContext('2d');
  if (!ctx) return;

  const count = bounds.width > 700 ? 445 : 275;
  for (let i = 0; i < count; i++) {
    const x = Math.random() * sky.width;
    const y = Math.random() * sky.height;
    const radius = .4 + Math.random() ** 4 * 1.6;
    ctx.globalAlpha = .23 + Math.random() ** 1.8 * .66;
    ctx.fillStyle = i % 4 ? '#fff1ff' : i % 8 ? '#f4a7d9' : '#b4c5ff';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    if (i % 29 === 0) {
      ctx.globalAlpha *= .57;
      ctx.fillRect(x - 3, y - .45, 6, .9);
      ctx.fillRect(x - .45, y - 3, .9, 6);
    }
  }
  ctx.globalAlpha = 1;
}

function paintVortexStreams(dust, center, progress) {
  if (!dust) return;
  const {context: ctx, width, height} = dust;
  ctx.clearRect(0, 0, width, height);
  const extent = Math.hypot(width, height) * .66;
  const throat = Math.max(19, Math.min(width, height) * .065);
  const count = width > 700 ? 75 : 53;
  const visibility = Math.min(1, progress * 4.3) * (1 - progress * .25);
  const colors = ['255, 149, 203', '255, 207, 231', '225, 77, 155', '255, 241, 245'];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.shadowBlur = 0;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const phase = (i * .61803399 + progress * (.73 + (i % 5) * .05)) % 1;
    const end = throat + extent * (1 - phase) ** 1.58;
    const tail = Math.min(extent * 1.3, end + extent * (.13 + (i % 9) * .034));
    const sweep = i * 2.399963 - progress * 1.37;
    const pitch = 1.18 + .36 * Math.sin(i * 1.9);
    const angleAt = r => sweep + Math.log(r / extent) * pitch;
    const tailAngle = angleAt(tail);
    const endAngle = angleAt(end);
    const color = colors[i % colors.length];
    const gradient = ctx.createLinearGradient(
      center.x + Math.cos(tailAngle) * tail, center.y + Math.sin(tailAngle) * tail,
      center.x + Math.cos(endAngle) * end, center.y + Math.sin(endAngle) * end
    );
    const opacity = visibility * Math.min(1, phase * 8, (1 - phase) * 10);
    gradient.addColorStop(0, `rgba(${color},0)`);
    gradient.addColorStop(.63, `rgba(${color},${opacity * .35})`);
    gradient.addColorStop(1, `rgba(${color},${opacity * .85})`);
    ctx.strokeStyle = gradient;
    ctx.lineWidth = (i % 7 === 0 ? 1.7 : .62) * (1.23 - phase * .3);
    ctx.beginPath();
    for (let point = 0; point <= 13; point++) {
      const radius = tail + (end - tail) * point / 13;
      const angle = angleAt(radius);
      const x = center.x + Math.cos(angle) * radius;
      const y = center.y + Math.sin(angle) * radius;
      if (point === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

async function bendSpace(scene, dust) {
  const warp = document.getElementById('warp-strength');
  const map = document.getElementById('refraction-map');
  const duration = 1820;
  const door = scene.querySelector('.portal').getBoundingClientRect();
  const rect = scene.getBoundingClientRect();
  const center = {x: door.left + door.width / 2 - rect.left, y: door.top + door.height * .46 - rect.top};
  const scale = 2.4;
  const field = createRefractionField(rect, center, scale);
  const vortex = scene.querySelector('.vortex-core');
  vortex.style.setProperty('--vortex-x', `${center.x}px`);
  vortex.style.setProperty('--vortex-y', `${center.y}px`);
  scene.style.setProperty('--vortex-time', `${duration}ms`);
  map.setAttribute('href', field);
  warp.setAttribute('scale', '0');
  if (dust) {
    const ratio = Math.min(1, 1260 / dust.width, 960 / dust.height);
    dust.canvas.width = Math.ceil(dust.width * ratio);
    dust.canvas.height = Math.ceil(dust.height * ratio);
    dust.context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  let lastFrame = -1;
  scene.classList.add('warping');
  await playFrames(duration, progress => {
    const frame = Math.floor(progress * 68);
    if (frame === lastFrame) return;
    lastFrame = frame;
    paintVortexStreams(dust, center, progress);
    const strength = progress * progress * (3 - 2 * progress);
    warp.setAttribute('scale', String(scale * strength));
  });

  const flash = document.querySelector('.portal-flash');
  flash.style.setProperty('--flash-x', String(rect.left + center.x) + 'px');
  flash.style.setProperty('--flash-y', String(rect.top + center.y) + 'px');
  const flashed = untilAnimation(flash, 'finalFlash', 600);
  document.body.classList.add('portal-passing');
  await flashed;
  scene.hidden = true;
}

window.addEventListener('pageswap', event => {
  if (!document.body.classList.contains('portal-passing')) event.viewTransition?.skipTransition();
});

const appPath = '/ProAni/';
const privacyPath = '/ProAni/assets/privacy.html';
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
    document.getElementById('status').textContent = 'Xác thực cổng đăng nhập để mở trang Quyền riêng tư.';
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
    document.getElementById('status').textContent = 'Đã xác thực. Đang mở khóa…';
    document.querySelector('main').inert = true;
    if (matchMedia('(max-width: 760px)').matches) {
      scene.scrollIntoView({block: 'start', behavior: 'instant'});
    }
    try {
      const dust = prepareDust(scene);
      await dissolveForm(scene, dust);
      await guideKey(dust);
      await dissolveBindings(dust);
      const opened = untilAnimation(scene.querySelector('.leaf.right'), 'swingRight', 940);
      clearInterval(flameTimer);
      scene.classList.add('opening');
      prepareVortexSky(scene);
      await opened;
      await bendSpace(scene, dust);
    } catch {
      // Keep navigation available when an optional animation API fails.
    }
  }
  location.replace(destination);
}

if (document.body.dataset.theme === 'full') {
  const $=id=>document.getElementById(id);const base='/ProAni/_passkey/';
  async function post(path,data={}){const r=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json','x-proani-passkey':'1'},body:JSON.stringify(data),cache:'no-store',credentials:'same-origin'});if(!r.ok){const error=Error('HTTP '+r.status);error.status=r.status;throw error;}return r.json();}
  const otp=$('otp');
  const verify=$('verifyOtp');
  async function refresh(){
    const s=await post('status');
    updatePrivacyLink(s.authenticated);
    for(const id of ['gateway-account-label','totp']) $(id).hidden=s.authenticated;
    for(const id of ['enter','logout']) $(id).hidden=!s.authenticated;
    $('status').textContent=s.authenticated?'Đã xác thực. Có thể vào ProAni.':'';
    if(wantsPrivacy()&&!s.authenticated) $('status').textContent='Xác thực để mở trang Quyền riêng tư.';
  }
  async function run(button,action){
    button.disabled=true;
    try{await action();}
    catch(error){$('status').textContent=error.message;}
    finally{button.disabled=false;}
  }
  verify.onclick=()=>run(verify,async()=>{
    const code=otp.value.trim();
    if(!/^\d{6}$/.test(code))throw Error('Nhập đủ 6 số trong Google Authenticator.');
    try{
      await post('totp/verify',{code,account:$('gateway-account').value});
    }catch(error){
      const messages={
        400:'Mã không đúng, đã hết hạn hoặc đã dùng. Thử mã mới trong Google Authenticator.',
        403:'Phiên xác thực đã hết. Tải lại trang rồi thử lại.',
        409:'Tài khoản chưa được thiết lập Google Authenticator trên Home Server.',
        429:'Đã thử sai nhiều lần. Chờ 5 phút rồi thử lại.',
        503:'Gateway chưa lưu được phiên xác thực. Thử lại sau.'
      };
      throw Error(messages[error.status]??'Chưa kết nối được Gateway. Thử lại sau.');
    }
    otp.value='';
    await openDoor(doorDestination());
  });
  otp.addEventListener('keydown',event=>{if(event.key==='Enter')verify.click();});
  $('logout').onclick=()=>run($('logout'),async()=>{await post('logout');location.reload();});
  refresh().catch(()=>$('status').textContent='Chưa kết nối được Gateway. Tải lại trang rồi thử lại.');
  $('enter').onclick=event=>{event.preventDefault();void openDoor(doorDestination());};
}
