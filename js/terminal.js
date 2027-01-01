/*
  Terminal photo effect.

  The portrait is drawn on a canvas. A touch or hover starts a break
  at that point, and the hole spreads outward. Large glowing letters
  fall with gravity, drift, spin, bounce, and settle at the bottom.
  When the photo heals, the letters fly back to their places.

  Inside the hole you see the dark terminal, with a faint ASCII
  drawing of the same selfie underneath.

  If me.jpg fails to load, we draw the placeholder SVG instead.
*/

const CELL = 17;
const BRUSH = 78;
const MAX_PARTICLES = 240;
const HEAL_AFTER_MS = 2400;
const ASCII = " .:-=+*#%@";
const HOLE_BG = "#0d1a27";
const COLORS = ["#4ADE80", "#5AB0FF", "#F87171", "#FACC15", "#7FE3FF"];

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function loadImage(src, fallback) {
  return new Promise(function (resolve) {
    const img = new Image();
    img.onload = function () {
      resolve(img);
    };
    img.onerror = function () {
      if (fallback && img.getAttribute("data-tried-fallback") !== "1") {
        img.setAttribute("data-tried-fallback", "1");
        img.src = fallback;
      } else {
        resolve(null);
      }
    };
    img.src = src;
  });
}

function coverDraw(ctx, img, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  const dx = (w - dw) / 2;
  const dy = (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

export function initTerminal() {
  const stage = document.getElementById("photo-stage");
  const canvas = document.getElementById("photo-canvas");
  const fallbackImg = document.getElementById("photo-fallback");
  if (!stage || !canvas) return;

  const ctx = canvas.getContext("2d");
  const photoCanvas = document.createElement("canvas");
  // This canvas is read back with getImageData on every rebuild, so tell
  // Chrome to keep the pixels on the CPU for faster readback.
  const photoCtx = photoCanvas.getContext("2d", { willReadFrequently: true });
  const asciiCanvas = document.createElement("canvas");
  const asciiCtx = asciiCanvas.getContext("2d");
  const maskCanvas = document.createElement("canvas");
  const maskCtx = maskCanvas.getContext("2d");
  const adultCanvas = document.createElement("canvas");
  const adultCtx = adultCanvas.getContext("2d");

  let photo = null;
  let cells = [];
  let cols = 0;
  let particles = [];
  let impacts = [];
  let pile = [];
  let cssW = 0;
  let cssH = 0;
  let dpr = 1;
  let glyphPx = 24;
  let running = false;
  let lastPunch = 0;
  let healing = false;
  let maskDirty = false;
  let lastImpactX = -999;
  let lastImpactY = -999;
  const sprites = {};

  function watchFallback(img, placeholder) {
    if (!img) return;

    function swap() {
      if (img.getAttribute("data-tried-fallback") !== "1") {
        img.setAttribute("data-tried-fallback", "1");
        img.src = placeholder;
      }
    }

    img.addEventListener("error", swap);
    if (img.complete && img.naturalWidth === 0) swap();
  }

  watchFallback(fallbackImg, "images/placeholder-me.svg");

  function particleCap() {
    return window.innerWidth < 700 ? 150 : MAX_PARTICLES;
  }

  function currentGlyph() {
    return window.innerWidth < 700 ? 22 : 26;
  }

  function spriteFor(char, color) {
    const key = char + "@" + color + "@" + glyphPx;
    if (sprites[key]) return sprites[key];

    const pad = 12;
    const size = glyphPx + pad * 2;
    const sprite = document.createElement("canvas");
    sprite.width = Math.ceil(size * dpr);
    sprite.height = Math.ceil(size * dpr);
    const g = sprite.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.font = glyphPx + "px 'IBM Plex Mono', monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = color;
    g.shadowBlur = 10;
    g.fillStyle = color;
    g.fillText(char, size / 2, size / 2);
    g.shadowBlur = 0;
    g.fillText(char, size / 2, size / 2);

    sprites[key] = { canvas: sprite, size: size };
    return sprites[key];
  }

  function resize() {
    const box = stage.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) return;

    cssW = Math.max(1, Math.round(box.width));
    cssH = Math.max(1, Math.round(box.height));
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    glyphPx = currentGlyph();
    for (const key in sprites) delete sprites[key];

    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    photoCanvas.width = cssW;
    photoCanvas.height = cssH;
    asciiCanvas.width = cssW;
    asciiCanvas.height = cssH;
    maskCanvas.width = cssW;
    maskCanvas.height = cssH;
    adultCanvas.width = cssW;
    adultCanvas.height = cssH;

    if (photo) {
      photoCtx.clearRect(0, 0, cssW, cssH);
      coverDraw(photoCtx, photo, cssW, cssH);
    }

    resetMask();
    buildGrid();
    paintAscii();
    drawStatic();
  }

  function resetMask() {
    maskCtx.globalCompositeOperation = "source-over";
    maskCtx.fillStyle = "#fff";
    maskCtx.fillRect(0, 0, cssW, cssH);
    healing = false;
    maskDirty = false;
    pile = new Array(Math.max(1, cols)).fill(0);
  }

  function buildGrid() {
    cols = Math.ceil(cssW / CELL);
    const rows = Math.ceil(cssH / CELL);
    cells = [];
    pile = new Array(cols).fill(0);

    const sample = photo ? photoCtx.getImageData(0, 0, cssW, cssH).data : null;

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = col * CELL;
        const y = row * CELL;
        let brightness = 0.4;

        if (sample) {
          let sum = 0;
          let count = 0;
          for (let py = y; py < Math.min(cssH, y + CELL); py += 2) {
            for (let px = x; px < Math.min(cssW, x + CELL); px += 2) {
              const i = (py * cssW + px) * 4;
              sum += (0.2126 * sample[i] + 0.7152 * sample[i + 1] + 0.0722 * sample[i + 2]) / 255;
              count++;
            }
          }
          brightness = count ? sum / count : 0.4;
        }

        const index = Math.min(ASCII.length - 1, Math.floor(brightness * ASCII.length));
        cells.push({
          x: x,
          y: y,
          char: ASCII[index],
          goneAt: 0,
        });
      }
    }
  }

  function paintAscii() {
    asciiCtx.fillStyle = HOLE_BG;
    asciiCtx.fillRect(0, 0, cssW, cssH);
    asciiCtx.font = "12px 'IBM Plex Mono', monospace";
    asciiCtx.textAlign = "center";
    asciiCtx.textBaseline = "middle";
    asciiCtx.fillStyle = "rgba(127, 227, 255, 0.34)";

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      if (cell.char === " ") continue;
      asciiCtx.fillText(cell.char, cell.x + CELL / 2, cell.y + CELL / 2);
    }
  }

  function punch(x, y, radius) {
    const gradient = maskCtx.createRadialGradient(x, y, radius * 0.28, x, y, radius);
    gradient.addColorStop(0, "rgba(0, 0, 0, 1)");
    gradient.addColorStop(0.62, "rgba(0, 0, 0, 0.88)");
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    maskCtx.globalCompositeOperation = "destination-out";
    maskCtx.fillStyle = gradient;
    maskCtx.beginPath();
    maskCtx.arc(x, y, radius, 0, Math.PI * 2);
    maskCtx.fill();
    maskCtx.globalCompositeOperation = "source-over";
    maskDirty = true;
  }

  function makeParticle(cell, cx, cy, now) {
    const glyph = cell.char === " " ? "." : cell.char;
    return {
      char: glyph,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      homeX: cx,
      homeY: cy,
      x: cx + (Math.random() - 0.5) * 4,
      y: cy + (Math.random() - 0.5) * 4,
      vx: (Math.random() - 0.5) * 1.35,
      vy: 0.2 + Math.random() * 0.55,
      rot: (Math.random() - 0.5) * 0.4,
      vr: (Math.random() - 0.5) * 0.08,
      born: now,
      settled: false,
      settledAt: 0,
      returning: false,
    };
  }

  function knockRing(impact, now) {
    const cap = particleCap();
    const reach = impact.r;

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      if (cell.goneAt) continue;
      const cx = cell.x + CELL / 2;
      const cy = cell.y + CELL / 2;
      const dist = Math.hypot(cx - impact.x, cy - impact.y);
      if (dist > reach) continue;

      cell.goneAt = now;
      if (particles.length < cap) {
        particles.push(makeParticle(cell, cx, cy, now));
        if (particles.length < cap && Math.random() < 0.45) {
          particles.push(makeParticle(cell, cx, cy, now));
        }
      }
    }
  }

  function addImpact(x, y) {
    const now = performance.now();
    lastPunch = now;
    healing = false;
    impacts.push({
      x: x,
      y: y,
      r: 10,
      max: window.innerWidth < 700 ? 64 : BRUSH,
    });
    punch(x, y, 12);
    lastImpactX = x;
    lastImpactY = y;
  }

  function stepImpacts(now) {
    for (let i = 0; i < impacts.length; i++) {
      const impact = impacts[i];
      impact.r += 8;
      punch(impact.x, impact.y, Math.min(impact.r, impact.max));
      knockRing(impact, now);
    }
    impacts = impacts.filter(function (impact) {
      return impact.r < impact.max;
    });
  }

  function drawStatic() {
    ctx.clearRect(0, 0, cssW, cssH);
    if (photo) coverDraw(ctx, photo, cssW, cssH);
    else {
      ctx.fillStyle = HOLE_BG;
      ctx.fillRect(0, 0, cssW, cssH);
    }
  }

  function beginHeal() {
    healing = true;
    impacts = [];
    pile = new Array(Math.max(1, cols)).fill(0);
    for (let i = 0; i < particles.length; i++) {
      particles[i].returning = true;
      particles[i].settled = false;
    }
  }

  function drawFrame(now) {
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.drawImage(asciiCanvas, 0, 0);

    if (!healing) stepImpacts(now);

    if (!healing && lastPunch && now - lastPunch > HEAL_AFTER_MS && !impacts.length) {
      beginHeal();
    }

    if (healing) {
      maskCtx.globalCompositeOperation = "source-over";
      maskCtx.fillStyle = "rgba(255, 255, 255, 0.08)";
      maskCtx.fillRect(0, 0, cssW, cssH);
      maskDirty = true;
    }

    adultCtx.clearRect(0, 0, cssW, cssH);
    adultCtx.drawImage(photoCanvas, 0, 0);
    adultCtx.globalCompositeOperation = "destination-in";
    adultCtx.drawImage(maskCanvas, 0, 0);
    adultCtx.globalCompositeOperation = "source-over";
    ctx.drawImage(adultCanvas, 0, 0);

    const floorBase = cssH - glyphPx * 0.42;

    particles = particles.filter(function (p) {
      if (p.returning) {
        p.x += (p.homeX - p.x) * 0.14;
        p.y += (p.homeY - p.y) * 0.14;
        p.rot *= 0.86;
        const sprite = spriteFor(p.char, p.color);
        ctx.save();
        ctx.globalAlpha = 0.95;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.drawImage(sprite.canvas, -sprite.size / 2, -sprite.size / 2, sprite.size, sprite.size);
        ctx.restore();
        return Math.hypot(p.homeX - p.x, p.homeY - p.y) > 1.4;
      }

      if (!p.settled) {
        p.vy += 0.26;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.vx *= 0.995;

        const col = Math.max(0, Math.min(cols - 1, Math.floor(p.x / CELL)));
        const floor = floorBase - Math.min(pile[col] || 0, glyphPx * 2.1);

        if (p.y > floor) {
          p.y = floor;
          if (Math.abs(p.vy) > 1.1) {
            p.vy *= -0.32;
            p.vx *= 0.72;
            p.vr *= 0.6;
          } else {
            p.vy = 0;
            p.vx *= 0.45;
            p.settled = true;
            p.settledAt = now;
            pile[col] = (pile[col] || 0) + glyphPx * 0.22;
          }
        }

        if (p.x < 8) {
          p.x = 8;
          p.vx *= -0.4;
        } else if (p.x > cssW - 8) {
          p.x = cssW - 8;
          p.vx *= -0.4;
        }
      }

      let alpha = 1;
      if (p.settled) {
        const waited = now - p.settledAt;
        alpha = waited < 700 ? 1 : Math.max(0, 1 - (waited - 700) / 900);
      } else {
        alpha = Math.max(0.35, 1 - (now - p.born) / 4200);
      }
      if (alpha <= 0) return false;

      const sprite = spriteFor(p.char, p.color);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.drawImage(sprite.canvas, -sprite.size / 2, -sprite.size / 2, sprite.size, sprite.size);
      ctx.restore();
      return true;
    });

    if (healing && !particles.length) {
      resetMask();
      for (let i = 0; i < cells.length; i++) cells[i].goneAt = 0;
      running = false;
      drawStatic();
    }
  }

  let stageVisible = true;

  function stageOnScreen() {
    const box = stage.getBoundingClientRect();
    return box.bottom > 0 && box.top < window.innerHeight && box.width > 2;
  }

  function loop(now) {
    if (!running) return;
    if (document.hidden || !stageVisible || !stageOnScreen()) {
      running = false;
      return;
    }
    drawFrame(now);
    if (running) requestAnimationFrame(loop);
  }

  function startLoop() {
    if (running || prefersReducedMotion() || document.hidden || !stageOnScreen()) return;
    stageVisible = true;
    running = true;
    requestAnimationFrame(loop);
  }

  function resumeLoop() {
    if (document.hidden || !stageOnScreen()) return;
    stageVisible = true;
    if (particles.length || impacts.length) startLoop();
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      running = false;
      return;
    }
    resumeLoop();
  });

  if ("IntersectionObserver" in window) {
    const watch = new IntersectionObserver(function (entries) {
      stageVisible = entries.some(function (entry) { return entry.isIntersecting; });
      if (!stageVisible) running = false;
      else resumeLoop();
    }, { threshold: 0.01 });
    watch.observe(stage);
  }

  function pointerPos(event) {
    const box = stage.getBoundingClientRect();
    return {
      x: event.clientX - box.left,
      y: event.clientY - box.top,
    };
  }

  function onPointer(event) {
    if (prefersReducedMotion()) return;
    if (!cssW) resize();
    const pos = pointerPos(event);
    if (Math.hypot(pos.x - lastImpactX, pos.y - lastImpactY) < 14 && impacts.length) return;
    addImpact(pos.x, pos.y);
    startLoop();
  }

  stage.addEventListener("pointermove", onPointer);
  stage.addEventListener("pointerdown", onPointer);

  window.addEventListener("resize", resize);
  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(stage);
  }

  Promise.all([
    loadImage("images/me.jpg", "images/placeholder-me.svg"),
    document.fonts ? document.fonts.load("26px 'IBM Plex Mono'") : Promise.resolve(),
  ]).then(function (result) {
    photo = result[0];
    resize();
    stage.classList.add("is-ready");
  });
}
