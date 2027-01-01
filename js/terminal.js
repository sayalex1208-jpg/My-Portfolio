/*
  Terminal photo effect.

  The portrait is drawn on a canvas. When the pointer moves over it,
  a soft round brush opens a hole. Large cyan ASCII letters fall out
  of that hole. Inside the hole you see the dark terminal, with a
  faint ASCII drawing of the same selfie underneath.

  The hole slowly heals, and the photo comes back.

  If me.jpg fails to load, we draw the placeholder SVG instead.
*/

const CELL = 17;
const BRUSH = 64;
const MAX_PARTICLES = 240;
const HEAL_AFTER_MS = 2400;
const HEAL_FADE_MS = 800;
const ASCII = " .:-=+*#%@";
const HOLE_BG = "#0d1a27";
const GLYPH_COLOR = "#7FE3FF";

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
  // Same idea as CSS object-fit: cover. The photo fills the stage.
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
  const photoCtx = photoCanvas.getContext("2d");
  // Faint ASCII of the same selfie, shown only where the photo has fallen away.
  const asciiCanvas = document.createElement("canvas");
  const asciiCtx = asciiCanvas.getContext("2d");
  // White mask: opaque keeps the photo, punched areas open the hole.
  const maskCanvas = document.createElement("canvas");
  const maskCtx = maskCanvas.getContext("2d");
  const adultCanvas = document.createElement("canvas");
  const adultCtx = adultCanvas.getContext("2d");

  let photo = null;
  let cells = [];
  let cols = 0;
  let rows = 0;
  let particles = [];
  let cssW = 0;
  let cssH = 0;
  let dpr = 1;
  let glyphPx = 24;
  let running = false;
  let lastPunch = 0;
  let healStart = 0;
  let maskDirty = false;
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

    if (img.complete && img.naturalWidth === 0) {
      swap();
    }
  }

  watchFallback(fallbackImg, "images/placeholder-me.svg");

  function particleCap() {
    return cssW < 420 ? 150 : MAX_PARTICLES;
  }

  function currentGlyph() {
    // First demo used 13px. Size against the viewport, not the terminal,
    // because the desktop portrait column is itself narrower than 420px.
    // 22px on a phone and 26px on desktop are about 1.7x to 2x that first size.
    return window.innerWidth < 700 ? 22 : 26;
  }

  function spriteFor(char) {
    const key = char + "@" + glyphPx;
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
    g.shadowColor = "rgba(127, 227, 255, 0.95)";
    g.shadowBlur = 10;
    g.fillStyle = GLYPH_COLOR;
    g.fillText(char, size / 2, size / 2);
    // A second pass keeps the letter core bright after the glow.
    g.shadowBlur = 0;
    g.fillText(char, size / 2, size / 2);

    sprites[key] = { canvas: sprite, size: size };
    return sprites[key];
  }

  function resize() {
    const box = stage.getBoundingClientRect();
    cssW = Math.max(1, Math.round(box.width));
    cssH = Math.max(1, Math.round(box.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    healStart = 0;
    maskDirty = false;
  }

  function buildGrid() {
    cols = Math.ceil(cssW / CELL);
    rows = Math.ceil(cssH / CELL);
    cells = [];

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

  function punch(x, y) {
    // Soft round brush: solid in the middle, fading out at the rim.
    const gradient = maskCtx.createRadialGradient(x, y, BRUSH * 0.28, x, y, BRUSH);
    gradient.addColorStop(0, "rgba(0, 0, 0, 1)");
    gradient.addColorStop(0.62, "rgba(0, 0, 0, 0.88)");
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    maskCtx.globalCompositeOperation = "destination-out";
    maskCtx.fillStyle = gradient;
    maskCtx.beginPath();
    maskCtx.arc(x, y, BRUSH, 0, Math.PI * 2);
    maskCtx.fill();
    maskCtx.globalCompositeOperation = "source-over";
    maskDirty = true;
  }

  function knockCells(x, y) {
    const now = performance.now();
    lastPunch = now;
    healStart = 0;
    punch(x, y);

    const cap = particleCap();

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      const cx = cell.x + CELL / 2;
      const cy = cell.y + CELL / 2;
      if (Math.hypot(cx - x, cy - y) > BRUSH * 0.78) continue;

      const wasAlive = !cell.goneAt;
      cell.goneAt = now;

      if (wasAlive && particles.length < cap) {
        particles.push(makeParticle(cell, cx, cy, now));
        // A second letter from some cells makes the fall read at a glance.
        if (particles.length < cap && Math.random() < 0.55) {
          particles.push(makeParticle(cell, cx, cy, now));
        }
      }
    }
  }

  function makeParticle(cell, cx, cy, now) {
    const glyph = cell.char === " " ? "." : cell.char;
    return {
      char: glyph,
      x: cx + (Math.random() - 0.5) * 6,
      y: cy + (Math.random() - 0.5) * 6,
      vx: (Math.random() - 0.5) * 1.15,
      vy: 0.35 + Math.random() * 0.7,
      rot: (Math.random() - 0.5) * 0.35,
      vr: (Math.random() - 0.5) * 0.06,
      born: now,
    };
  }

  function drawStatic() {
    ctx.clearRect(0, 0, cssW, cssH);
    if (photo) coverDraw(ctx, photo, cssW, cssH);
    else {
      ctx.fillStyle = HOLE_BG;
      ctx.fillRect(0, 0, cssW, cssH);
    }
  }

  function drawFrame(now) {
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.drawImage(asciiCanvas, 0, 0);

    // Heal the mask after a pause, by painting white back over it.
    if (lastPunch && now - lastPunch > HEAL_AFTER_MS) {
      if (!healStart) healStart = now;
      const t = Math.min(1, (now - healStart) / HEAL_FADE_MS);
      maskCtx.globalCompositeOperation = "source-over";
      maskCtx.fillStyle = "rgba(255, 255, 255, " + (0.08 + t * 0.18) + ")";
      maskCtx.fillRect(0, 0, cssW, cssH);
      maskDirty = true;
      if (t >= 1) {
        resetMask();
        for (let i = 0; i < cells.length; i++) cells[i].goneAt = 0;
      }
    }

    adultCtx.clearRect(0, 0, cssW, cssH);
    adultCtx.drawImage(photoCanvas, 0, 0);
    adultCtx.globalCompositeOperation = "destination-in";
    adultCtx.drawImage(maskCanvas, 0, 0);
    adultCtx.globalCompositeOperation = "source-over";
    ctx.drawImage(adultCanvas, 0, 0);

    particles = particles.filter(function (p) {
      p.vy += 0.11;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;

      const life = (now - p.born) / 2300;
      const fadeNearBottom = Math.max(0, 1 - Math.max(0, p.y - cssH * 0.82) / (cssH * 0.18));
      const alpha = Math.max(0, (1 - life) * fadeNearBottom);
      if (alpha <= 0 || p.y > cssH + 20) return false;

      const sprite = spriteFor(p.char);
      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha + 0.2);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.drawImage(sprite.canvas, -sprite.size / 2, -sprite.size / 2, sprite.size, sprite.size);
      ctx.restore();
      return true;
    });

    // Once the photo is whole again and the letters are gone, stop the loop.
    if (!particles.length && !maskDirty && lastPunch && now - lastPunch > HEAL_AFTER_MS + HEAL_FADE_MS) {
      running = false;
      drawStatic();
    }
  }

  function loop(now) {
    if (!running) return;
    drawFrame(now);
    if (running) requestAnimationFrame(loop);
  }

  function startLoop() {
    if (running || prefersReducedMotion()) return;
    running = true;
    requestAnimationFrame(loop);
  }

  function pointerPos(event) {
    const box = stage.getBoundingClientRect();
    return {
      x: event.clientX - box.left,
      y: event.clientY - box.top,
    };
  }

  stage.addEventListener("pointermove", function (event) {
    if (prefersReducedMotion()) return;
    const pos = pointerPos(event);
    knockCells(pos.x, pos.y);
    startLoop();
  });

  stage.addEventListener("pointerdown", function (event) {
    if (prefersReducedMotion()) return;
    const pos = pointerPos(event);
    knockCells(pos.x, pos.y);
    startLoop();
  });

  window.addEventListener("resize", function () {
    resize();
  });

  Promise.all([
    loadImage("images/me.jpg", "images/placeholder-me.svg"),
    document.fonts ? document.fonts.load("26px 'IBM Plex Mono'") : Promise.resolve(),
  ]).then(function (result) {
    photo = result[0];
    resize();
    stage.classList.add("is-ready");
  });
}
