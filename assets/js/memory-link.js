'use strict';

async function playMemoryLink(advance, motionAllowed) {
  if (!motionAllowed() || document.hidden || !Element.prototype.animate) return advance();

  const overlay = document.createElement('div');
  overlay.className = 'memory-link';
  overlay.setAttribute('aria-hidden', 'true');

  const canvas = document.createElement('canvas');
  overlay.append(canvas);

  let stopTunnel = () => {};
  let advanced = false;
  const motionChanged = matchMedia('(prefers-reduced-motion: reduce)');
  const dismiss = new AbortController();
  const skip = () => dismiss.abort();
  document.addEventListener('visibilitychange', skip, { signal: dismiss.signal });
  motionChanged.addEventListener('change', skip, { signal: dismiss.signal });

  function waitFor(animation) {
    const cancel = () => animation.cancel();
    if (dismiss.signal.aborted) cancel();
    else dismiss.signal.addEventListener('abort', cancel, { once: true });
    return animation.finished.finally(() => dismiss.signal.removeEventListener('abort', cancel));
  }

  try {
    document.body.append(overlay);
    const context = canvas.getContext('2d', { alpha: true });
    if (context) {
      const { width, height } = overlay.getBoundingClientRect();
      const pixelRatio = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.scale(pixelRatio, pixelRatio);
      stopTunnel = drawMemoryTunnel(context, width, height);
    }

    await waitFor(overlay.animate([
      { opacity: 0 },
      { opacity: 1, offset: .16 },
      { opacity: 1 }
    ], { duration: 1900, fill: 'forwards' }));

    advanced = true;
    advance();
    await waitFor(overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 420,
      easing: 'ease-out',
      fill: 'forwards'
    }));
  } catch {
    // A skipped or unavailable effect must still open the occasion picker.
  } finally {
    dismiss.abort();
    stopTunnel();
    overlay.remove();
  }

  if (!advanced) advance();
}

function drawMemoryTunnel(context, width, height) {
  const colors = ['#ff97bf', '#ffc6a2', '#ddd0ff', '#fff0db'];
  const radius = Math.hypot(width, height) * .56;
  const center = Math.min(width, height) * .13;
  const particles = Array.from({ length: width < 600 ? 72 : 112 }, (_, index) => {
    const angle = Math.random() * Math.PI * 2;
    return {
      x: Math.cos(angle), y: Math.sin(angle),
      phase: Math.random(), speed: .39 + Math.random() * .35,
      width: .6 + Math.random() * 1.35, color: colors[index % colors.length]
    };
  });

  const started = performance.now();
  let frame;
  function draw(now) {
    const seconds = (now - started) / 1000;
    context.clearRect(0, 0, width, height);
    context.save();
    context.translate(width / 2, height / 2);
    context.rotate(seconds * .16);
    context.lineCap = 'round';

    const speed = Math.min(1, seconds / .85);
    for (const [index, star] of particles.entries()) {
      const depth = (star.phase + seconds * star.speed * (.72 + speed * .28)) % 1;
      const head = center + radius * depth ** 2;
      const tail = Math.max(center, head - (8 + 125 * speed) * depth ** 2);
      const opacity = Math.min(1, depth * 4, (1 - depth) * 7);
      if (index % 8 === 0) {
        const end = head + radius * .3 * depth;
        const spread = (2 + 18 * depth) * speed;
        context.globalAlpha = opacity * .19;
        context.fillStyle = star.color;
        context.beginPath();
        context.moveTo(star.x * tail, star.y * tail);
        context.lineTo(star.x * end - star.y * spread, star.y * end + star.x * spread);
        context.lineTo(star.x * end + star.y * spread, star.y * end - star.x * spread);
        context.fill();
      }
      context.globalAlpha = opacity * .8;
      context.strokeStyle = star.color;
      context.lineWidth = star.width * (.35 + depth);
      context.beginPath();
      context.moveTo(star.x * tail, star.y * tail);
      context.lineTo(star.x * head, star.y * head);
      context.stroke();
    }

    for (let index = 0; index < 3; index++) {
      const progress = (seconds * .56 + index / 3) % 1;
      context.strokeStyle = colors[index];
      context.globalAlpha = Math.sin(progress * Math.PI) * .27;
      context.lineWidth = 1.3;
      context.beginPath();
      const ring = center * .6 + radius * .6 * progress ** 2;
      context.ellipse(0, 0, ring, ring * .78, index * .17, 0, Math.PI * 2);
      context.stroke();
    }
    context.restore();
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}
