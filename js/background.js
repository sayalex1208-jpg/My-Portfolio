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
  let starLayer = null;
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
    return isPhone() ? 56 : 120;
  }

  function makeFlies() {
    const count = isPhone() ? 3 : 5;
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
    const bright = isPhone() ? 3 : 7;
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
    // Stars are small dots. A lower backing store keeps the full-screen canvas cheap.
    dpr = 1;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    makeStars();
    paintStarLayer();
    draw(performance.now());
  }

  function paintStarLayer() {
    starLayer = document.createElement("canvas");
    starLayer.width = canvas.width;
    starLayer.height = canvas.height;
    const g = starLayer.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      if (star.bright) continue;
      g.beginPath();
      g.fillStyle = "rgba(255, 255, 255, 0.84)";
      g.arc(star.x * cssW, star.y * cssH, star.r, 0, Math.PI * 2);
      g.fill();
    }
  }

  function drawStar(star, now) {
    const twinkle = prefersReducedMotion()
      ? 0.72
      : 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(now * 0.001 * star.speed + star.phase));
    const px = star.x * cssW + mouseX * star.depth * 18;
    const py = star.y * cssH + mouseY * star.depth * 12 + scrollY * star.depth * 0.04;
    const x = ((px % cssW) + cssW) % cssW;
    const y = ((py % cssH) + cssH) % cssH;
    const alpha = (star.bright ? 1 : 0.78) * twinkle;

    ctx.beginPath();
    ctx.fillStyle = "rgba(255, 255, 255, " + alpha + ")";
    ctx.arc(x, y, star.r, 0, Math.PI * 2);
    ctx.fill();

    if (!star.bright) return;

    // A short cross, drawn with strokes. No per-star gradient.
    const glare = 6 + star.r * 4;
    ctx.strokeStyle = "rgba(255, 255, 255, " + (0.42 * twinkle) + ")";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - glare, y);
    ctx.lineTo(x + glare, y);
    ctx.moveTo(x, y - glare);
    ctx.lineTo(x, y + glare);
    ctx.stroke();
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
    nextShot = now + (isPhone() ? 9000 : 5200) + Math.random() * (isPhone() ? 5000 : 3200);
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
      ctx.beginPath();
      ctx.fillStyle = "rgba(255, 248, 230, " + (0.16 * twinkle) + ")";
      ctx.arc(fly.x, fly.y, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.fillStyle = "rgba(255, 252, 245, " + (0.9 * twinkle) + ")";
      ctx.arc(fly.x, fly.y, fly.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw(now) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (starLayer) ctx.drawImage(starLayer, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    for (let i = 0; i < stars.length; i++) {
      if (stars[i].bright) drawStar(stars[i], now);
    }

  }

  function placeFlies() {
    const host = canvas.parentElement;
    if (!host) return;
    host.querySelectorAll(".firefly").forEach(function (node) { node.remove(); });
    flies = [];
    if (prefersReducedMotion()) return;
    const count = isPhone() ? 4 : 7;
    for (let i = 0; i < count; i++) {
      const fly = document.createElement("span");
      fly.className = "firefly";
      fly.style.left = Math.round(Math.random() * 92) + "%";
      fly.style.top = Math.round(8 + Math.random() * 78) + "%";
      fly.style.animationDelay = (-Math.random() * 8).toFixed(2) + "s";
      fly.style.setProperty("--dx", Math.round((Math.random() - 0.5) * 70) + "px");
      fly.style.setProperty("--dy", Math.round((Math.random() - 0.5) * 46) + "px");
      host.appendChild(fly);
      flies.push(fly);
    }
  }

  let shotTimer = 0;

  function launchShot() {
    if (prefersReducedMotion()) return;
    if (!document.hidden) {
      const host = canvas.parentElement;
      if (host) {
        const shot = document.createElement("span");
        const angle = -28 + Math.random() * 56;
        shot.className = "shooting-star";
        shot.style.left = Math.round(8 + Math.random() * 70) + "%";
        shot.style.top = Math.round(6 + Math.random() * 36) + "%";
        shot.style.setProperty("--shot-angle", angle.toFixed(1) + "deg");
        shot.style.setProperty("--shot-x", Math.round(220 + Math.random() * 180) + "px");
        shot.style.setProperty("--shot-y", Math.round(90 + Math.random() * 140) + "px");
        host.appendChild(shot);
        shot.addEventListener("animationend", function () { shot.remove(); });
      }
    }
    const wait = (isPhone() ? 3200 : 2400) + Math.random() * (isPhone() ? 2200 : 1800);
    window.clearTimeout(shotTimer);
    shotTimer = window.setTimeout(launchShot, wait);
  }

  function start() {
    draw(performance.now());
    if (prefersReducedMotion()) return;
    window.clearTimeout(shotTimer);
    shotTimer = window.setTimeout(launchShot, isPhone() ? 1600 : 1200);
  }

  document.addEventListener("visibilitychange", function () {
    document.documentElement.classList.toggle("is-hidden", document.hidden);
  });

  window.addEventListener("resize", function () {
    resize();
    placeFlies();
    draw(performance.now());
  });

  resize();
  placeFlies();
  start();
}
