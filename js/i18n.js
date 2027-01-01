/*
  Language switching.
  - Reads and writes localStorage so the choice stays after a refresh.
  - Sets <html lang="en"> or <html lang="km">.
  - Copies strings from strings.js onto every element with data-i18n.
  - A user switch scrambles each line, then settles on the new language.
*/

import { STRINGS } from "./strings.js";

const STORAGE_KEY = "say-alex-lang";
const SCRAMBLE_GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789កខគឃងចឆជឈញដឋឌឍណតថទធនបផពភមយរលវឝឞសហឡអឥឦឧឨឩឪឫឬឭឮឯឰឱឲឳ";
const TOTAL_MS = 500;
const LINE_MS = 220;

let scrambleToken = 0;
let scrambleActive = false;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function getSavedLanguage() {
  try {
    return localStorage.getItem(STORAGE_KEY) === "km" ? "km" : "en";
  } catch (err) {
    return "en";
  }
}

export function saveLanguage(lang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch (err) {
    /* Ignore: the site still works for this visit. */
  }
}

function setChrome(lang, pack) {
  const root = document.documentElement;
  root.lang = lang;
  root.classList.toggle("lang-km", lang === "km");

  document.querySelectorAll("[data-i18n-alt]").forEach(function (el) {
    const key = el.getAttribute("data-i18n-alt");
    if (pack[key]) el.setAttribute("alt", pack[key]);
  });

  document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
    const key = el.getAttribute("data-i18n-aria");
    if (pack[key]) el.setAttribute("aria-label", pack[key]);
  });

  const enButton = document.getElementById("name-letter-en");
  const kmButton = document.getElementById("name-letter-km");
  if (enButton) enButton.setAttribute("aria-label", pack.nameButtonEn);
  if (kmButton) kmButton.setAttribute("aria-label", pack.nameButtonKm);

  const toggle = document.getElementById("lang-toggle");
  if (toggle) {
    toggle.setAttribute("aria-pressed", lang === "km" ? "true" : "false");
    toggle.setAttribute(
      "aria-label",
      lang === "km" ? "Switch to English" : "Switch to Khmer"
    );
  }
}

function writeStrings(pack) {
  document.querySelectorAll("[data-i18n]").forEach(function (el) {
    const key = el.getAttribute("data-i18n");
    if (pack[key]) el.textContent = pack[key];
    el.classList.remove("is-scrambling");
  });
}

function scrambleLine(el, nextText, token) {
  const target = Array.from(nextText);
  const started = performance.now();
  el.classList.add("is-scrambling");

  function frame(now) {
    if (token !== scrambleToken) return;
    const t = Math.min(1, (now - started) / LINE_MS);
    if (t >= 1) {
      el.textContent = nextText;
      el.classList.remove("is-scrambling");
      return;
    }

    const settled = Math.floor(t * target.length);
    let out = "";
    for (let i = 0; i < target.length; i++) {
      if (target[i] === " " || i < settled) {
        out += target[i];
      } else {
        out += SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)];
      }
    }
    el.textContent = out;
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

function scrambleTo(pack) {
  const token = ++scrambleToken;
  const lines = Array.from(document.querySelectorAll("[data-i18n]")).filter(function (el) {
    const key = el.getAttribute("data-i18n");
    // The big name has its own morph. Scrambling it would swap in the mono font.
    return Boolean(pack[key]) && !el.closest(".hero-name");
  });

  lines.sort(function (a, b) {
    const boxA = a.getBoundingClientRect();
    const boxB = b.getBoundingClientRect();
    if (Math.abs(boxA.top - boxB.top) > 4) return boxA.top - boxB.top;
    return boxA.left - boxB.left;
  });

  const span = Math.max(0, TOTAL_MS - LINE_MS);
  lines.forEach(function (el, index) {
    const key = el.getAttribute("data-i18n");
    const delay = lines.length < 2 ? 0 : (span * index) / (lines.length - 1);
    // The first lines start now. Later lines wait their turn.
    if (delay < 8) {
      scrambleLine(el, pack[key], token);
      return;
    }
    window.setTimeout(function () {
      if (token !== scrambleToken) return;
      scrambleLine(el, pack[key], token);
    }, delay);
  });
}

export function isLanguageAnimating() {
  return scrambleActive;
}

export function applyLanguage(lang, options) {
  const pack = STRINGS[lang] || STRINGS.en;
  const animate = Boolean(options && options.animate) && !prefersReducedMotion();
  const deferName = options && options.deferName ? options.deferName : 0;

  scrambleToken += 1;
  scrambleActive = false;

  if (!animate) {
    setChrome(lang, pack);
    writeStrings(pack);
    saveLanguage(lang);
    document.dispatchEvent(new CustomEvent("languagechange", { detail: { lang: lang } }));
    document.dispatchEvent(new CustomEvent("languagesettled", { detail: { lang: lang } }));
    return;
  }

  // Text starts scrambling immediately. The big name can wait a beat
  // so the drag dissolve still plays on the letter that was dragged.
  scrambleActive = true;
  document.dispatchEvent(new CustomEvent("languageanimate", { detail: { lang: lang } }));
  scrambleTo(pack);
  saveLanguage(lang);

  window.setTimeout(function () {
    setChrome(lang, pack);
    document.dispatchEvent(new CustomEvent("languagechange", { detail: { lang: lang } }));
  }, deferName);

  window.setTimeout(function () {
    scrambleToken += 1;
    writeStrings(pack);
    scrambleActive = false;
    document.dispatchEvent(new CustomEvent("languagesettled", { detail: { lang: lang } }));
  }, TOTAL_MS + 40);
}

export function syncStrings() {
  const lang = document.documentElement.lang === "km" ? "km" : "en";
  if (document.querySelector(".is-scrambling")) return;
  writeStrings(STRINGS[lang] || STRINGS.en);
}

export function toggleLanguage(options) {
  const next = document.documentElement.lang === "km" ? "en" : "km";
  applyLanguage(next, options || { animate: true });
  return next;
}
