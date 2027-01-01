/*
  Quiet background glitter.
  A handful of tiny specks and a few thin crosses, each twinkling
  on its own delay. Grain and drifting glows are CSS only.
*/

const SPECK_COUNT = 58;
const CROSS_COUNT = 8;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function place(el) {
  el.style.left = Math.random() * 100 + "%";
  el.style.top = Math.random() * 100 + "%";
  el.style.setProperty("--delay", (Math.random() * 6).toFixed(2) + "s");
  el.style.setProperty("--dur", (3.4 + Math.random() * 4.2).toFixed(2) + "s");
}

export function initBackground() {
  const layer = document.getElementById("glitter");
  if (!layer) return;

  for (let i = 0; i < SPECK_COUNT; i++) {
    const speck = document.createElement("span");
    speck.className = "speck";
    place(speck);
    layer.appendChild(speck);
  }

  for (let i = 0; i < CROSS_COUNT; i++) {
    const cross = document.createElement("span");
    cross.className = "cross";
    place(cross);
    layer.appendChild(cross);
  }

  if (prefersReducedMotion()) {
    layer.querySelectorAll(".speck, .cross").forEach(function (el) {
      el.style.animation = "none";
      el.style.opacity = "0.2";
    });
  }
}
