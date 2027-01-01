/*
  The signature interaction: drag the blue letter to switch names.

  English: A is blue, the rest of ALEX is cream.
  Khmer:   អេ is blue (អ and the vowel េ are one cluster), then ឡិច.

  While dragging, the letter follows the pointer with a little
  stretch and tilt. On release it springs home, a still-water
  ripple spreads out, and the whole site changes language.

  Keyboard: the letter is a real button. Enter or Space toggles.
*/

import { toggleLanguage } from "./i18n.js";

const DRAG_THRESHOLD = 18;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function visibleLetter() {
  const lang = document.documentElement.lang;
  return document.getElementById(lang === "km" ? "name-letter-km" : "name-letter-en");
}

function spawnRipple(x, y) {
  if (prefersReducedMotion()) return;

  // Three rings, a little apart, feel more like water than one circle.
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

function letterCenter(el) {
  const box = el.getBoundingClientRect();
  return {
    x: box.left + box.width / 2,
    y: box.top + box.height / 2,
  };
}

function switchWithRipple(letter) {
  const point = letterCenter(letter);
  spawnRipple(point.x, point.y);
  toggleLanguage();
}

function bindLetter(letter) {
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let moved = 0;
  let pointerId = null;

  letter.addEventListener("pointerdown", function (event) {
    // Only the main button / touch / pen.
    if (event.button !== undefined && event.button !== 0) return;

    dragging = true;
    moved = 0;
    startX = event.clientX;
    startY = event.clientY;
    pointerId = event.pointerId;
    letter.classList.add("is-dragging");
    letter.classList.remove("is-springing");
    letter.setPointerCapture(event.pointerId);
  });

  letter.addEventListener("pointermove", function (event) {
    if (!dragging || event.pointerId !== pointerId) return;

    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    moved = Math.hypot(dx, dy);

    if (prefersReducedMotion()) {
      letter.style.transform = "translate(" + dx + "px, " + dy + "px)";
      return;
    }

    // Rubber-band: farther drag = more stretch and a small tilt.
    const stretch = 1 + Math.min(moved / 220, 0.22);
    const squash = 1 - Math.min(moved / 420, 0.12);
    const tilt = Math.max(-14, Math.min(14, dx * 0.08));
    letter.style.transform =
      "translate(" + dx + "px, " + dy + "px) rotate(" + tilt + "deg) scale(" + stretch + ", " + squash + ")";
  });

  function endDrag(event) {
    if (!dragging || (event && event.pointerId !== pointerId)) return;
    dragging = false;
    letter.classList.remove("is-dragging");

    const shouldSwitch = moved >= DRAG_THRESHOLD || moved < 4;

    letter.classList.add("is-springing");
    letter.style.transform = "translate(0, 0) rotate(0deg) scale(1, 1)";

    const finish = function () {
      letter.classList.remove("is-springing");
      letter.style.transform = "";
      if (shouldSwitch) {
        switchWithRipple(visibleLetter() || letter);
      }
    };

    if (prefersReducedMotion()) {
      finish();
    } else {
      window.setTimeout(finish, 280);
    }
  }

  letter.addEventListener("pointerup", endDrag);
  letter.addEventListener("pointercancel", endDrag);

  // Enter / Space: a keyboard alternative to dragging.
  letter.addEventListener("keydown", function (event) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      switchWithRipple(letter);
    }
  });
}

export function initNameSwitch() {
  const en = document.getElementById("name-letter-en");
  const km = document.getElementById("name-letter-km");
  if (en) bindLetter(en);
  if (km) bindLetter(km);

  const toggle = document.getElementById("lang-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      const letter = visibleLetter();
      if (letter) {
        switchWithRipple(letter);
      } else {
        toggleLanguage();
      }
    });
  }
}
