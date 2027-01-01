/*
  Soft white sparkles around the hero name.

  The name is drawn offscreen so we can find the glyph edges.
  Small gray-white specks sit on those edges and twinkle.
  After ALEX becomes អេឡិច, the edges are measured again.
*/

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function visibleName() {
  return document.documentElement.lang === "km"
    ? document.querySelector(".name-km")
    : document.querySelector(".name-en");
}

export function initNameSparkle() {
  const wrap = document.querySelector(".name-wrap");
  const name = document.querySelector(".hero-name");
  const canvas = document.getElementById("name-sparkle");
  if (!wrap || !name || !canvas) return;

  const ctx = canvas.getContext("2d");
  let sparks = [];
  let cssW = 0;
  let cssH = 0;
  let dpr = 1;
  let running = false;
  const pad = 22;

  function fitHeroName() {
    const copy = document.querySelector(".hero-copy");
    name.style.fontSize = "";
    if (!copy || window.innerWidth > 860) return;

    const max = copy.clientWidth - 2;
    let size = parseFloat(window.getComputedStyle(name).fontSize);
    const block = visibleName();
    if (!block || !max) return;

    // Grow the phone name until it nearly fills the copy column.
    for (let i = 0; i < 8; i++) {
      const width = block.getBoundingClientRect().width;
      if (width < 8) break;
      const next = size * (max / width);
      if (Math.abs(next - size) < 0.4) break;
      size = next;
      name.style.fontSize = size + "px";
    }

    // Pull back if the fitted name still spills past the column.
    while (block.getBoundingClientRect().width > max && size > 24) {
      size -= 0.5;
      name.style.fontSize = size + "px";
    }
  }

  function rebuild() {
    fitHeroName();
    const box = name.getBoundingClientRect();
    cssW = Math.max(1, Math.round(box.width + pad * 2));
    cssH = Math.max(1, Math.round(box.height + pad * 2));
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";
    canvas.style.left = -pad + "px";
    canvas.style.top = -pad + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const edges = sampleEdges();
    const count = window.innerWidth < 700 ? 16 : 34;
    sparks = [];
    for (let i = 0; i < count && edges.length; i++) {
      const edge = edges[Math.floor(Math.random() * edges.length)];
      sparks.push({
        x: edge.x,
        y: edge.y,
        r: 1.05 + Math.random() * 1.15,
        phase: Math.random() * Math.PI * 2,
        speed: 1.1 + Math.random() * 1.6,
        gray: Math.random() > 0.45,
      });
    }

    draw(performance.now());
  }

  function sampleEdges() {
    const block = visibleName();
    if (!block) return [];

    const mask = document.createElement("canvas");
    mask.width = Math.round(cssW * dpr);
    mask.height = Math.round(cssH * dpr);
    const g = mask.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const style = window.getComputedStyle(name);
    g.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
    g.textBaseline = "alphabetic";
    g.fillStyle = "#fff";
    if ("letterSpacing" in g) {
      g.letterSpacing = style.letterSpacing;
    }

    // Draw the whole visible name once, using the real glyph bounds.
    // The button and the rest of the word do not share one DOM box,
    // so painting them separately put the sparkles in the wrong place.
    const text = block.textContent.replace(/\s+/g, "");
    const metrics = g.measureText(text);
    const ascent = metrics.actualBoundingBoxAscent || parseFloat(style.fontSize) * 0.74;
    const descent = metrics.actualBoundingBoxDescent || parseFloat(style.fontSize) * 0.18;
    const nameBox = name.getBoundingClientRect();
    const baseline = pad + (nameBox.height - (ascent + descent)) / 2 + ascent;
    g.fillText(text, pad, baseline);

    const pixels = g.getImageData(0, 0, mask.width, mask.height).data;
    const edges = [];
    const step = Math.max(2, Math.round((window.innerWidth < 700 ? 4 : 3) * dpr));

    for (let y = step; y < mask.height - step; y += step) {
      for (let x = step; x < mask.width - step; x += step) {
        const i = (y * mask.width + x) * 4 + 3;
        if (pixels[i] < 80) continue;
        const left = pixels[i - step * 4];
        const right = pixels[i + step * 4];
        const up = pixels[i - step * mask.width * 4];
        const down = pixels[i + step * mask.width * 4];
        if (left < 40 || right < 40 || up < 40 || down < 40) {
          edges.push({ x: x / dpr, y: y / dpr });
        }
      }
    }

    return edges;
  }

  function draw(now) {
    ctx.clearRect(0, 0, cssW, cssH);

    for (let i = 0; i < sparks.length; i++) {
      const spark = sparks[i];
      const wave = prefersReducedMotion()
        ? 0.45
        : 0.18 + 0.82 * (0.5 + 0.5 * Math.sin(now * 0.001 * spark.speed + spark.phase));
      const alpha = (spark.gray ? 0.62 : 0.92) * wave;

      ctx.beginPath();
      ctx.fillStyle = spark.gray
        ? "rgba(214, 220, 228, " + alpha + ")"
        : "rgba(255, 255, 255, " + alpha + ")";
      ctx.arc(spark.x, spark.y, spark.r, 0, Math.PI * 2);
      ctx.fill();

      if (spark.r > 1.35 && wave > 0.7) {
        ctx.strokeStyle = "rgba(236, 240, 244, " + (0.28 * wave) + ")";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(spark.x - 3.2, spark.y);
        ctx.lineTo(spark.x + 3.2, spark.y);
        ctx.moveTo(spark.x, spark.y - 3.2);
        ctx.lineTo(spark.x, spark.y + 3.2);
        ctx.stroke();
      }
    }
  }

  let onScreen = true;
  let lastSpark = 0;

  function loop() {
    running = false;
  }

  function start() {
    // Draw the edge sparkles once. A continuous canvas loop was
    // dropping WebKit well below a smooth frame rate.
    draw(performance.now());
    running = false;
  }

  function syncLoop() {
    if (document.hidden || !onScreen) {
      running = false;
      return;
    }
    start();
  }

  document.addEventListener("visibilitychange", syncLoop);
  if ("IntersectionObserver" in window) {
    const watch = new IntersectionObserver(function (entries) {
      onScreen = entries.some(function (entry) { return entry.isIntersecting; });
      syncLoop();
    }, { threshold: 0.01 });
    watch.observe(wrap);
  }

  function refresh() {
    rebuild();
    start();
  }

  window.addEventListener("resize", refresh);
  document.addEventListener("languagechange", refresh);

  const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  ready.then(refresh);
}
