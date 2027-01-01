/*
  The signature interaction: drag the blue letter to switch names.

  While dragging, the letter follows the pointer with a spring,
  a slight tilt, and a stretch. If the drag is long enough, the
  letter dissolves into sparkles and re-forms as the other name,
  with the still-water ripple. A short drag springs back.

  Keyboard: the letter is a real button. Enter or Space toggles.
*/

import { toggleLanguage } from "./i18n.js";

const DRAG_THRESHOLD = 28;
const CLICK_SLOP = 6;
let switching = false;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function visibleLetter() {
  const lang = document.documentElement.lang;
  return document.getElementById(lang === "km" ? "name-letter-km" : "name-letter-en");
}

function nextNameLang() {
  return document.documentElement.lang === "km" ? "en" : "km";
}

function nameFontSpec(lang) {
  return lang === "km"
    ? { font: '700 80px "Kantumruy Pro"', text: "អេឡិច" }
    : { font: '700 80px "Rubik"', text: "ALEX" };
}

function loadNameFont(lang) {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  const spec = nameFontSpec(lang);
  return document.fonts.load(spec.font, spec.text).catch(function () {
    return [];
  });
}

function warmNameFonts() {
  // Ask for both faces on load. The hidden name-font-warm markup
  // also paints the glyphs, so Safari has them before the first drag.
  return Promise.all([loadNameFont("en"), loadNameFont("km")]);
}

function letterCenter(el) {
  const box = el.getBoundingClientRect();
  return {
    x: box.left + box.width / 2,
    y: box.top + box.height / 2,
  };
}

function spawnRipple(x, y) {
  if (prefersReducedMotion()) return;

  [0, 140, 280].forEach(function (delay) {
    window.setTimeout(function () {
      const ring = document.createElement("span");
      ring.className = "ripple-ring";
      ring.style.left = x + "px";
      ring.style.top = y + "px";
      document.body.appendChild(ring);
      ring.addEventListener("animationend", function () {
        ring.remove();
      });
    }, delay);
  });
}

function spawnSpark(x, y, tx, ty) {
  const spark = document.createElement("span");
  spark.className = "name-bit";
  spark.style.left = x + "px";
  spark.style.top = y + "px";
  spark.style.setProperty("--dx", tx - x + "px");
  spark.style.setProperty("--dy", ty - y + "px");
  document.body.appendChild(spark);
  spark.addEventListener("animationend", function () {
    spark.remove();
  });
}

function dissolveAndReform(fromLetter) {
  if (switching) return;
  switching = true;

  const targetLang = nextNameLang();

  // Hold the morph until the next name font is ready. Safari will
  // otherwise paint អេឡិច or ALEX in a fallback face, then swap.
  loadNameFont(targetLang).then(function () {
    const start = letterCenter(fromLetter);
    fromLetter.classList.add("is-dissolving");

    if (!prefersReducedMotion()) {
      for (let i = 0; i < 16; i++) {
        const angle = (Math.PI * 2 * i) / 16;
        const dist = 18 + Math.random() * 22;
        spawnSpark(
          start.x,
          start.y,
          start.x + Math.cos(angle) * dist,
          start.y + Math.sin(angle) * dist
        );
      }
    }

    // Scramble the page text at once. The name itself waits until the
    // dragged letter has dissolved, then re-forms as the other language.
    toggleLanguage({ animate: true, deferName: prefersReducedMotion() ? 0 : 220 });

    window.setTimeout(function () {
      const next = visibleLetter();
      if (!next) {
        switching = false;
        return;
      }
      next.classList.add("is-forming");
      const end = letterCenter(next);

      if (!prefersReducedMotion()) {
        for (let i = 0; i < 16; i++) {
          const angle = (Math.PI * 2 * i) / 16;
          const dist = 16 + Math.random() * 20;
          spawnSpark(
            end.x + Math.cos(angle) * dist,
            end.y + Math.sin(angle) * dist,
            end.x,
            end.y
          );
        }
      }

      spawnRipple(end.x, end.y);
      window.setTimeout(function () {
        next.classList.remove("is-forming");
        fromLetter.classList.remove("is-dissolving");
        fromLetter.style.transform = "";
        switching = false;
      }, prefersReducedMotion() ? 0 : 420);
    }, prefersReducedMotion() ? 0 : 220);
  });
}

function switchWithRipple(letter) {
  if (switching) return;
  switching = true;
  const point = letterCenter(letter);
  spawnRipple(point.x, point.y);
  loadNameFont(nextNameLang()).then(function () {
    toggleLanguage({ animate: true });
    window.setTimeout(function () {
      switching = false;
    }, prefersReducedMotion() ? 0 : 540);
  });
}

function bindLetter(letter) {
  let dragging = false;
  let pointerId = null;
  let startX = 0;
  let startY = 0;
  let targetX = 0;
  let targetY = 0;
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  let moved = 0;
  let frame = 0;
  let settling = false;

  function paint() {
    const tilt = Math.max(-14, Math.min(14, x * 0.08 + vx * 0.4));
    const stretch = 1 + Math.min(Math.hypot(x, y) / 240, 0.2);
    const squash = 1 - Math.min(Math.hypot(x, y) / 460, 0.1);
    letter.style.transform =
      "translate(" + x + "px, " + y + "px) rotate(" + tilt + "deg) scale(" + stretch + ", " + squash + ")";
  }

  function tick() {
    const goalX = dragging ? targetX : 0;
    const goalY = dragging ? targetY : 0;
    vx += (goalX - x) * 0.18;
    vy += (goalY - y) * 0.18;
    vx *= 0.72;
    vy *= 0.72;
    x += vx;
    y += vy;
    paint();

    const stillMoving = Math.hypot(goalX - x, goalY - y) > 0.4 || Math.hypot(vx, vy) > 0.3;
    if (dragging || (settling && stillMoving)) {
      frame = requestAnimationFrame(tick);
    } else {
      frame = 0;
      settling = false;
      letter.style.transform = "";
    }
  }

  function startSpring() {
    if (prefersReducedMotion() || frame) return;
    frame = requestAnimationFrame(tick);
  }

  letter.addEventListener("pointerdown", function (event) {
    if (event.button !== undefined && event.button !== 0) return;

    dragging = true;
    settling = false;
    moved = 0;
    startX = event.clientX;
    startY = event.clientY;
    targetX = 0;
    targetY = 0;
    pointerId = event.pointerId;
    letter.classList.add("is-dragging");
    letter.setPointerCapture(event.pointerId);
    startSpring();
  });

  letter.addEventListener("pointermove", function (event) {
    if (!dragging || event.pointerId !== pointerId) return;

    targetX = event.clientX - startX;
    targetY = event.clientY - startY;
    moved = Math.hypot(targetX, targetY);

    if (prefersReducedMotion()) {
      x = targetX;
      y = targetY;
      letter.style.transform = "translate(" + x + "px, " + y + "px)";
    }
  });

  function endDrag(event) {
    if (!dragging || (event && event.pointerId !== pointerId)) return;
    dragging = false;
    letter.classList.remove("is-dragging");

    if (moved >= DRAG_THRESHOLD) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      dissolveAndReform(letter);
      return;
    }

    if (moved <= CLICK_SLOP) {
      letter.style.transform = "";
      x = 0;
      y = 0;
      vx = 0;
      vy = 0;
      switchWithRipple(letter);
      return;
    }

    // Released too early: spring home and keep the current name.
    settling = true;
    targetX = 0;
    targetY = 0;
    if (prefersReducedMotion()) {
      letter.style.transform = "";
      settling = false;
    } else {
      startSpring();
    }
  }

  letter.addEventListener("pointerup", endDrag);
  letter.addEventListener("pointercancel", endDrag);

  letter.addEventListener("keydown", function (event) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      switchWithRipple(letter);
    }
  });
}

export function initNameSwitch() {
  warmNameFonts();

  const en = document.getElementById("name-letter-en");
  const km = document.getElementById("name-letter-km");
  if (en) bindLetter(en);
  if (km) bindLetter(km);

  const toggle = document.getElementById("lang-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      const letter = visibleLetter();
      if (letter) switchWithRipple(letter);
      else toggleLanguage({ animate: true });
    });
  }
}
