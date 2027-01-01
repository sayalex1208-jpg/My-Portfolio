/*
  Starry night behind the page.

  The whole field twinkles on a steady animation loop and drifts a
  little with the mouse and the scroll. A handful of brighter stars
  carry a soft cross-glare. Fireflies and shooting stars are small
  DOM nodes with CSS animations, spawned here on a timer.

  The coloured glows are pure CSS (see style.css). Grain stays in
  CSS too. Reduced motion paints one still sky and stops the loop.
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
  let cssW = 0;
  let cssH = 0;
  let dpr = 1;
  let mouseX = 0;
  let mouseY = 0;
  let targetX = 0;
  let targetY = 0;
  let scrollY = 0;
  let rafId = 0;

  function starCount() {
    return isPhone() ? 56 : 120;
  }

  function makeStars() {
    const count = starCount();
    const bright = isPhone() ? 3 : 7;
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
    ctx.fillStyle = "rgba(255, 255, 255, " + alpha.toFixed(3) + ")";
    ctx.arc(x, y, star.r, 0, Math.PI * 2);
    ctx.fill();

    if (!star.bright) return;

    // A short cross, drawn with strokes. No per-star gradient.
    const glare = 6 + star.r * 4;
    ctx.strokeStyle = "rgba(255, 255, 255, " + (0.42 * twinkle).toFixed(3) + ")";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - glare, y);
    ctx.lineTo(x + glare, y);
    ctx.moveTo(x, y - glare);
    ctx.lineTo(x, y + glare);
    ctx.stroke();
  }

  function draw(now) {
    // Ease the parallax toward the pointer so the sky feels heavy, not jittery.
    mouseX += (targetX - mouseX) * 0.045;
    mouseY += (targetY - mouseY) * 0.045;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (starLayer) ctx.drawImage(starLayer, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    for (let i = 0; i < stars.length; i++) {
      drawStar(stars[i], now);
    }
  }

  function loop(now) {
    draw(now);
    rafId = requestAnimationFrame(loop);
  }

  function placeFlies() {
    const host = canvas.parentElement;
    if (!host) return;
    host.querySelectorAll(".firefly").forEach(function (node) { node.remove(); });
    if (prefersReducedMotion()) return;
    const count = isPhone() ? 5 : 9;
    for (let i = 0; i < count; i++) {
      const fly = document.createElement("span");
      fly.className = "firefly";
      fly.style.left = Math.round(Math.random() * 92) + "%";
      fly.style.top = Math.round(8 + Math.random() * 78) + "%";
      fly.style.animationDelay = (-Math.random() * 8).toFixed(2) + "s";
      fly.style.setProperty("--dx", Math.round((Math.random() - 0.5) * 90) + "px");
      fly.style.setProperty("--dy", Math.round((Math.random() - 0.5) * 60) + "px");
      host.appendChild(fly);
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
    const wait = (isPhone() ? 2600 : 1800) + Math.random() * (isPhone() ? 1800 : 1400);
    window.clearTimeout(shotTimer);
    shotTimer = window.setTimeout(launchShot, wait);
  }

  function start() {
    draw(performance.now());
    if (prefersReducedMotion()) return;
    rafId = requestAnimationFrame(loop);
    window.clearTimeout(shotTimer);
    shotTimer = window.setTimeout(launchShot, isPhone() ? 1600 : 1200);
  }

  function stop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    window.clearTimeout(shotTimer);
  }

  // The pointer is normalised to -0.5..0.5 around the screen centre.
  window.addEventListener("pointermove", function (event) {
    targetX = event.clientX / cssW - 0.5;
    targetY = event.clientY / cssH - 0.5;
  }, { passive: true });

  window.addEventListener("scroll", function () {
    scrollY = window.scrollY;
  }, { passive: true });

  document.addEventListener("visibilitychange", function () {
    document.documentElement.classList.toggle("is-hidden", document.hidden);
    if (document.hidden) {
      stop();
    } else if (!prefersReducedMotion()) {
      start();
    }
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
