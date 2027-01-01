/*
  Terminal photo effect.

  The portrait is drawn on a canvas as a grid of small cells.
  When the pointer (mouse or finger) moves over the photo, nearby
  cells leave the picture and become cyan ASCII characters.
  Those characters fall with gravity, drift, spin, and fade.

  The hole slowly heals. Under the photo sits a baby picture, so
  empty cells show "alex v0.1" for a moment when a lot of the
  portrait has fallen away.

  If the real photos fail to load, we draw the placeholder SVGs.
*/

const CELL = 9;
const RADIUS = 36;
const MAX_PARTICLES = 180;
const HEAL_AFTER_MS = 2400;
const HEAL_FADE_MS = 700;
const ASCII = " .:-=+*#%@";
const BABY_SHARE = 0.22;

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
  // Same idea as CSS object-fit: cover.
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
  const babyImg = document.getElementById("baby-photo");
  const fallbackImg = document.getElementById("photo-fallback");
  const label = document.getElementById("baby-label");
  if (!stage || !canvas) return;

  const ctx = canvas.getContext("2d");
  const photoCanvas = document.createElement("canvas");
  const photoCtx = photoCanvas.getContext("2d");
  const babyCanvas = document.createElement("canvas");
  const babyCtx = babyCanvas.getContext("2d");

  let photo = null;
  let baby = null;
  let cells = [];
  let cols = 0;
  let rows = 0;
  let particles = [];
  let cssW = 0;
  let cssH = 0;
  let dpr = 1;
  let running = false;
  let labelTimer = 0;
  let pointer = { x: -999, y: -999, inside: false };

  // If the HTML <img> fails, swap in the placeholder so alt text still has a picture.
  function watchFallback(img, placeholder) {
    if (!img) return;

    function swap() {
      if (img.getAttribute("data-tried-fallback") !== "1") {
        img.setAttribute("data-tried-fallback", "1");
        img.src = placeholder;
      }
    }

    img.addEventListener("error", swap);

    // A missing file can fail before this script starts listening.
    if (img.complete && img.naturalWidth === 0) {
      swap();
    }
  }

  watchFallback(babyImg, "images/placeholder-baby.svg");
  watchFallback(fallbackImg, "images/placeholder-me.svg");

  function resize() {
    const box = stage.getBoundingClientRect();
    cssW = Math.max(1, Math.round(box.width));
    cssH = Math.max(1, Math.round(box.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    photoCanvas.width = cssW;
    photoCanvas.height = cssH;
    babyCanvas.width = cssW;
    babyCanvas.height = cssH;

    if (photo) {
      photoCtx.clearRect(0, 0, cssW, cssH);
      coverDraw(photoCtx, photo, cssW, cssH);
    }
    if (baby) {
      babyCtx.clearRect(0, 0, cssW, cssH);
      coverDraw(babyCtx, baby, cssW, cssH);
    }

    buildGrid();
    drawStatic();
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
              // Perceived brightness, 0 to 1.
              sum += (0.2126 * sample[i] + 0.7152 * sample[i + 1] + 0.0722 * sample[i + 2]) / 255;
              count++;
            }
          }
          brightness = count ? sum / count : 0.4;
        }

        // Light pixels get denser characters, because the page is dark
        // and the letters themselves are light cyan.
        const index = Math.min(ASCII.length - 1, Math.floor(brightness * ASCII.length));

        cells.push({
          col: col,
          row: row,
          x: x,
          y: y,
          char: ASCII[index],
          goneAt: 0,
          healStart: 0,
        });
      }
    }
  }

  function cellAt(x, y) {
    const col = Math.floor(x / CELL);
    const row = Math.floor(y / CELL);
    if (col < 0 || row < 0 || col >= cols || row >= rows) return null;
    return cells[row * cols + col];
  }

  function knockCells(x, y) {
    const now = performance.now();
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      const cx = cell.x + CELL / 2;
      const cy = cell.y + CELL / 2;
      if (Math.hypot(cx - x, cy - y) > RADIUS) continue;

      // Only spawn a letter the first time this cell falls out.
      const wasAlive = !cell.goneAt;

      // Refresh the timer while the pointer stays nearby, so the hole
      // does not heal under the finger.
      cell.goneAt = now;
      cell.healStart = 0;

      if (wasAlive && particles.length < MAX_PARTICLES) {
        particles.push({
          char: cell.char === " " ? "." : cell.char,
          x: cx,
          y: cy,
          vx: (Math.random() - 0.5) * 0.9,
          vy: 0.35 + Math.random() * 0.7,
          rot: (Math.random() - 0.5) * 0.4,
          vr: (Math.random() - 0.5) * 0.08,
          born: now,
        });
      }
    }
    maybeShowLabel(now);
  }

  function maybeShowLabel(now) {
    let gone = 0;
    for (let i = 0; i < cells.length; i++) {
      if (cells[i].goneAt) gone++;
    }
    if (gone / cells.length >= BABY_SHARE && label) {
      label.hidden = false;
      label.classList.add("is-on");
      window.clearTimeout(labelTimer);
      labelTimer = window.setTimeout(function () {
        label.classList.remove("is-on");
      }, 1600);
    }
  }

  function drawStatic() {
    ctx.clearRect(0, 0, cssW, cssH);
    if (baby) coverDraw(ctx, baby, cssW, cssH);
    if (photo) coverDraw(ctx, photo, cssW, cssH);
  }

  function drawFrame(now) {
    ctx.clearRect(0, 0, cssW, cssH);

    // Baby photo is the bottom layer. Empty cells reveal it.
    if (baby) {
      ctx.drawImage(babyCanvas, 0, 0);
    } else {
      ctx.fillStyle = "#132333";
      ctx.fillRect(0, 0, cssW, cssH);
    }

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      let alpha = 1;

      if (cell.goneAt) {
        const age = now - cell.goneAt;
        if (age < HEAL_AFTER_MS) {
          alpha = 0;
        } else {
          if (!cell.healStart) cell.healStart = now;
          const t = Math.min(1, (now - cell.healStart) / HEAL_FADE_MS);
          alpha = t;
          if (t >= 1) {
            cell.goneAt = 0;
            cell.healStart = 0;
            alpha = 1;
          }
        }
      }

      if (alpha <= 0) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.rect(cell.x, cell.y, CELL + 0.5, CELL + 0.5);
      ctx.clip();
      ctx.drawImage(photoCanvas, 0, 0);
      ctx.restore();
    }

    // Falling ASCII
    ctx.font = "13px 'IBM Plex Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    particles = particles.filter(function (p) {
      p.vy += 0.12;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;

      const life = (now - p.born) / 1800;
      const fadeNearBottom = Math.max(0, 1 - Math.max(0, p.y - cssH * 0.72) / (cssH * 0.28));
      const alpha = Math.max(0, (1 - life) * fadeNearBottom);
      if (alpha <= 0 || p.y > cssH + 12) return false;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#7FE3FF";
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillText(p.char, 0, 0);
      ctx.restore();
      return true;
    });
  }

  function loop(now) {
    if (!running) return;
    drawFrame(now);
    requestAnimationFrame(loop);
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

  stage.addEventListener("pointerenter", function () {
    pointer.inside = true;
  });

  stage.addEventListener("pointerleave", function () {
    pointer.inside = false;
    pointer.x = -999;
    pointer.y = -999;
  });

  stage.addEventListener("pointermove", function (event) {
    if (prefersReducedMotion()) return;
    const pos = pointerPos(event);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.inside = true;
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
    loadImage("images/baby.jpg", "images/placeholder-baby.svg"),
    document.fonts ? document.fonts.load("11px 'IBM Plex Mono'") : Promise.resolve(),
  ]).then(function (result) {
    photo = result[0];
    baby = result[1];
    resize();
    if (!prefersReducedMotion()) {
      // Keep a light loop running so holes can heal even after the pointer leaves.
      startLoop();
    }
  });
}
