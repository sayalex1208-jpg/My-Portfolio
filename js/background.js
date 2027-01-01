/*
  Starry night behind the page.

  Stars twinkle in a few sizes. A handful of brighter ones carry a
  soft cross-glare. The field drifts a little with the mouse and
  the scroll. A shooting star crosses now and then.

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

  function makeStars() {
    const count = starCount();
    const bright = isPhone() ? 4 : 7;
    stars = [];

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
    const fromLeft = Math.random() > 0.5;
    shooting = {
      x: fromLeft ? -20 : cssW + 20,
      y: cssH * (0.08 + Math.random() * 0.28),
      vx: (fromLeft ? 1 : -1) * (7.5 + Math.random() * 3),
      vy: 2.2 + Math.random() * 1.4,
      life: 1,
    };
    nextShot = now + 9000 + Math.random() * 8000;
  }

  function drawShot() {
    if (!shooting) return;
    shooting.x += shooting.vx;
    shooting.y += shooting.vy;
    shooting.life -= 0.018;
    if (shooting.life <= 0 || shooting.y > cssH || shooting.x < -40 || shooting.x > cssW + 40) {
      shooting = null;
      return;
    }

    const tail = 46;
    const grad = ctx.createLinearGradient(
      shooting.x,
      shooting.y,
      shooting.x - shooting.vx * 4,
      shooting.y - shooting.vy * 4
    );
    grad.addColorStop(0, "rgba(255, 255, 255, " + (0.85 * shooting.life) + ")");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(shooting.x, shooting.y);
    ctx.lineTo(shooting.x - Math.sign(shooting.vx) * tail, shooting.y - tail * 0.28);
    ctx.stroke();
  }

  function draw(now) {
    ctx.clearRect(0, 0, cssW, cssH);
    mouseX += (targetX - mouseX) * 0.04;
    mouseY += (targetY - mouseY) * 0.04;

    for (let i = 0; i < stars.length; i++) {
      drawStar(stars[i], now);
    }

    if (!prefersReducedMotion()) {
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
    nextShot = performance.now() + 6000 + Math.random() * 5000;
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
