/*
  Starry night behind the page.

  Stars twinkle in a few sizes. A handful of brighter ones carry a
  soft cross-glare. The field drifts a little with the mouse and
  the scroll. A shooting star crosses every few seconds, and a few
  firefly sparkles drift slowly across the screen.

  Grain stays in CSS. Reduced motion keeps the stars still.
*/

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isPhone() {
  return window.innerWidth < 700;
}

export function initBackground() {
  const canvas = document.getElementById("starfield");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  let stars = [];
  let flies = [];
  let shooting = null;
  let nextShot = 0;
  let cssW = 0;
  let cssH = 0;
  let dpr = 1;
  let mouseX = 0;
  let mouseY = 0;
  let targetX = 0;
  let targetY = 0;
  let scrollY = 0;
  let running = false;
  let last = 0;

  function starCount() {
    return isPhone() ? 72 : 128;
  }

  function makeFlies() {
    const count = isPhone() ? 6 : 9;
    flies = [];
    for (let i = 0; i < count; i++) {
      flies.push({
        x: Math.random() * cssW,
        y: Math.random() * cssH,
        vx: (Math.random() - 0.5) * 0.18,
        vy: (Math.random() - 0.5) * 0.12,
        r: 1.3 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 1.1,
      });
    }
  }

  function makeStars() {
    const count = starCount();
    const bright = isPhone() ? 4 : 7;
    stars = [];
    makeFlies();

    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      const size = roll > 0.92 ? 1.7 + Math.random() * 0.8 : roll > 0.7 ? 1.15 : 0.7;
      stars.push({
        x: Math.random(),
        y: Math.random(),
        r: size,
        depth: 0.25 + Math.random() * 0.75,
        phase: Math.random() * Math.PI * 2,
        speed: 0.7 + Math.random() * 1.4,
        bright: i < bright,
      });
    }
  }

  function resize() {
    cssW = window.innerWidth;
    cssH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, isPhone() ? 1.5 : 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    makeStars();
    draw(performance.now());
  }

  function drawStar(star, now) {
    const twinkle = prefersReducedMotion()
      ? 0.72
      : 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(now * 0.001 * star.speed + star.phase));
    const px = star.x * cssW + mouseX * star.depth * 18;
    const py = star.y * cssH + mouseY * star.depth * 12 + scrollY * star.depth * 0.04;
    const x = ((px % cssW) + cssW) % cssW;
    const y = ((py % cssH) + cssH) % cssH;
    const alpha = (star.bright ? 0.92 : 0.55) * twinkle;

    ctx.beginPath();
    ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")";
    ctx.arc(x, y, star.r, 0, Math.PI * 2);
    ctx.fill();

    if (!star.bright) return;

    // Soft cross-glare on the few bigger stars.
    const glare = 7 + star.r * 5;
    ctx.strokeStyle = "rgba(226, 232, 240, " + (0.22 * twinkle) + ")";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - glare, y);
    ctx.lineTo(x + glare, y);
    ctx.moveTo(x, y - glare);
    ctx.lineTo(x, y + glare);
    ctx.stroke();

    const glow = ctx.createRadialGradient(x, y, 0, x, y, glare * 0.7);
    glow.addColorStop(0, "rgba(255, 255, 255, " + (0.18 * twinkle) + ")");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, glare * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  function spawnShot(now) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 8.5 + Math.random() * 4;
    shooting = {
      x: cssW * (0.12 + Math.random() * 0.76),
      y: cssH * (0.08 + Math.random() * 0.42),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
    };
    nextShot = now + 2800 + Math.random() * 2600;
  }

  function drawShot() {
    if (!shooting) return;
    shooting.x += shooting.vx;
    shooting.y += shooting.vy;
    shooting.life -= 0.022;
    if (
      shooting.life <= 0 ||
      shooting.y < -50 ||
      shooting.y > cssH + 50 ||
      shooting.x < -50 ||
      shooting.x > cssW + 50
    ) {
      shooting = null;
      return;
    }

    const tail = 62;
    const mag = Math.hypot(shooting.vx, shooting.vy) || 1;
    const tx = shooting.x - (shooting.vx / mag) * tail;
    const ty = shooting.y - (shooting.vy / mag) * tail;
    const grad = ctx.createLinearGradient(shooting.x, shooting.y, tx, ty);
    grad.addColorStop(0, "rgba(255, 255, 255, " + (0.95 * shooting.life) + ")");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(shooting.x, shooting.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    ctx.beginPath();
    ctx.fillStyle = "rgba(255, 255, 255, " + (0.95 * shooting.life) + ")";
    ctx.arc(shooting.x, shooting.y, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFlies(now) {
    for (let i = 0; i < flies.length; i++) {
      const fly = flies[i];
      fly.x += fly.vx;
      fly.y += fly.vy;
      if (fly.x < -8) fly.x = cssW + 8;
      if (fly.x > cssW + 8) fly.x = -8;
      if (fly.y < -8) fly.y = cssH + 8;
      if (fly.y > cssH + 8) fly.y = -8;

      const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 0.001 * fly.speed + fly.phase));
      const glow = ctx.createRadialGradient(fly.x, fly.y, 0, fly.x, fly.y, 8);
      glow.addColorStop(0, "rgba(255, 248, 230, " + (0.55 * twinkle) + ")");
      glow.addColorStop(1, "rgba(255, 248, 230, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(fly.x, fly.y, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.fillStyle = "rgba(255, 252, 245, " + (0.9 * twinkle) + ")";
      ctx.arc(fly.x, fly.y, fly.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw(now) {
    ctx.clearRect(0, 0, cssW, cssH);
    mouseX += (targetX - mouseX) * 0.04;
    mouseY += (targetY - mouseY) * 0.04;

    for (let i = 0; i < stars.length; i++) {
      drawStar(stars[i], now);
    }

    if (!prefersReducedMotion()) {
      drawFlies(now);
      if (!shooting && now > nextShot) spawnShot(now);
      drawShot();
    }
  }

  function loop(now) {
    if (!running) return;
    // Stars do not need a full 60fps redraw. Skipping a frame keeps phones light.
    if (now - last > 32) {
      draw(now);
      last = now;
    }
    requestAnimationFrame(loop);
  }

  function start() {
    if (running || prefersReducedMotion()) {
      draw(performance.now());
      return;
    }
    running = true;
    nextShot = performance.now() + 1400 + Math.random() * 1600;
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);

  window.addEventListener("pointermove", function (event) {
    if (prefersReducedMotion() || isPhone()) return;
    targetX = (event.clientX / window.innerWidth - 0.5) * 2;
    targetY = (event.clientY / window.innerHeight - 0.5) * 2;
  });

  window.addEventListener("scroll", function () {
    if (prefersReducedMotion()) return;
    scrollY = window.scrollY || 0;
  }, { passive: true });

  resize();
  start();
}
