/*
  Section labels type themselves in like a terminal command.
  After a label finishes, that section's content slides up in a stagger.

  The education timeline line is drawn separately, from scroll position.
*/

import { isLanguageAnimating, syncStrings } from "./i18n.js";

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function showAll() {
  document.querySelectorAll(".reveal").forEach(function (el) {
    el.classList.add("is-visible");
  });
  document.querySelectorAll(".section-label").forEach(function (label) {
    label.classList.add("is-typed");
  });
}

function revealSection(section) {
  const items = section.querySelectorAll(".reveal");
  items.forEach(function (el, index) {
    el.style.setProperty("--reveal-delay", index * 80 + "ms");
    el.classList.add("is-visible");
  });
}

function typeLabel(label, done) {
  const text = label.querySelector(".label-text");
  if (!text) {
    done();
    return;
  }

  // A language scramble rewrites these spans. Wait until it settles,
  // otherwise the typed label can freeze on random characters.
  if (isLanguageAnimating()) {
    document.addEventListener("languagesettled", function () {
      typeLabel(label, done);
    }, { once: true });
    return;
  }

  syncStrings();
  const saved = text.innerHTML;
  const full = text.textContent;
  const chars = Array.from(full);
  let index = 0;
  let stopped = false;
  label.classList.add("is-typing");
  text.textContent = "";

  const step = Math.max(18, Math.floor(420 / Math.max(chars.length, 1)));

  function finish() {
    if (stopped) return;
    stopped = true;
    // Put the original spans back so a later language switch can still find them.
    text.innerHTML = saved;
    syncStrings();
    label.classList.remove("is-typing");
    label.classList.add("is-typed");
    done();
  }

  function onSwitch() {
    if (stopped) return;
    stopped = true;
    text.innerHTML = saved;
    label.classList.remove("is-typing");
    document.addEventListener("languagesettled", function () {
      label.classList.remove("is-typed");
      typeLabel(label, done);
    }, { once: true });
  }

  document.addEventListener("languageanimate", onSwitch, { once: true });

  function tick() {
    if (stopped) return;
    index += 1;
    text.textContent = chars.slice(0, index).join("");
    if (index < chars.length) {
      window.setTimeout(tick, step);
      return;
    }
    document.removeEventListener("languageanimate", onSwitch);
    finish();
  }

  tick();
}

export function initReveal() {
  const sections = document.querySelectorAll("main .section");
  if (!sections.length) return;

  if (!("IntersectionObserver" in window) || prefersReducedMotion()) {
    showAll();
    return;
  }

  const observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        const section = entry.target;
        observer.unobserve(section);
        const label = section.querySelector(".section-label");
        if (!label) {
          revealSection(section);
          return;
        }
        typeLabel(label, function () {
          revealSection(section);
        });
      });
    },
    { threshold: 0.16, rootMargin: "0px 0px -8% 0px" }
  );

  sections.forEach(function (section) {
    observer.observe(section);
  });
}

export function initTimeline() {
  const timeline = document.querySelector(".timeline");
  if (!timeline) return;

  const dots = timeline.querySelectorAll(".timeline-dot");

  function paint() {
    if (prefersReducedMotion()) {
      timeline.style.setProperty("--draw", "1");
      timeline.querySelectorAll("li").forEach(function (item) {
        item.classList.add("is-lit");
      });
      return;
    }

    const box = timeline.getBoundingClientRect();
    const start = window.innerHeight * 0.82;
    const drawn = Math.max(0, Math.min(box.height, start - box.top));
    const progress = box.height ? drawn / box.height : 0;
    timeline.style.setProperty("--draw", progress.toFixed(3));

    dots.forEach(function (dot) {
      const item = dot.closest("li");
      const mid = dot.getBoundingClientRect().top + dot.getBoundingClientRect().height / 2;
      item.classList.toggle("is-lit", mid <= box.top + drawn + 2);
    });
  }

  paint();
  window.addEventListener("scroll", paint, { passive: true });
  window.addEventListener("resize", paint);
}
