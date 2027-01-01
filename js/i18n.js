/*
  Language switching.
  - Reads and writes localStorage so the choice stays after a refresh.
  - Sets <html lang="en"> or <html lang="km">.
  - Copies strings from strings.js onto every element with data-i18n.
  - A user switch fades the text out, swaps it while invisible, then fades it in.
*/

import { STRINGS } from "./strings.js";

const STORAGE_KEY = "say-alex-lang";
const FADE_OUT_MS = 90;
const FADE_IN_MS = 110;

let switchToken = 0;
let switchActive = false;
let fadeOutTimer = 0;
let fadeInTimer = 0;
let nameHoldTimer = 0;
let lockedLines = [];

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

function loadFont(spec, text) {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  return document.fonts.load(spec, text).catch(function () {
    return [];
  });
}

export function loadSwitchFonts(lang) {
  if (lang === "km") {
    return Promise.all([
      loadFont('400 18px "Kantumruy Pro"', "កខគឃងចឆជឈញដឋឌឍណតថទធនបផពភមយរលវសហឡអ"),
      loadFont('700 28px "Kantumruy Pro"', "អេឡិច ចង់ដឹង"),
      loadFont('400 18px "Kantumruy Pro"', "CamTech GitHub AI"),
    ]);
  }
  return Promise.all([
    loadFont('400 18px "Inter"', "Usually found with an iced coffee"),
    loadFont('500 18px "Inter"', "Building Management"),
    loadFont('700 28px "Inter"', "Curious about everything."),
    loadFont('700 32px "Rubik"', "ALEX Want to build"),
    loadFont('400 16px "IBM Plex Mono"', "01 / about drag the A"),
  ]);
}

export function warmSwitchFonts() {
  return Promise.all([loadSwitchFonts("en"), loadSwitchFonts("km")]);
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
    el.classList.remove("is-lang-fading", "is-lang-hidden", "is-lang-showing");
  });
}

function unlockLines() {
  lockedLines.forEach(function (el) {
    el.style.minHeight = "";
    el.style.minWidth = "";
    el.style.display = "";
  });
  lockedLines = [];
}

function lockLines(lines) {
  unlockLines();
  lines.forEach(function (el) {
    const box = el.getBoundingClientRect();
    const display = window.getComputedStyle(el).display;
    // Inline labels ignore min-height. Inline-block lets the lock hold the line.
    if (display === "inline") el.style.display = "inline-block";
    el.style.minHeight = Math.ceil(box.height) + "px";
    el.style.minWidth = Math.ceil(box.width) + "px";
    lockedLines.push(el);
  });
}

function fadeLines(pack) {
  return Array.from(document.querySelectorAll("[data-i18n]")).filter(function (el) {
    const key = el.getAttribute("data-i18n");
    // The big name has its own morph.
    return Boolean(pack[key]) && !el.closest(".hero-name");
  });
}

function clearNameHold() {
  document.documentElement.classList.remove("name-hold-en", "name-hold-km");
}

function clearFadeTimers() {
  window.clearTimeout(fadeOutTimer);
  window.clearTimeout(fadeInTimer);
  window.clearTimeout(nameHoldTimer);
}

function startFade(lang, pack, deferName, token) {
  const lines = fadeLines(pack);

  // Hold the taller of the current and next line boxes so the swap
  // does not shift the page while the text is fading.
  lockLines(lines);
  const saved = lines.map(function (el) { return el.textContent; });
  const root = document.documentElement;
  const wasKm = root.classList.contains("lang-km");
  const wasLang = root.lang;
  const fromLang = wasKm ? "km" : "en";
  root.classList.add(fromLang === "km" ? "name-hold-km" : "name-hold-en");
  setChrome(lang, pack);
  lines.forEach(function (el) {
    const key = el.getAttribute("data-i18n");
    if (pack[key]) el.textContent = pack[key];
    const box = el.getBoundingClientRect();
    const locked = parseFloat(el.style.minHeight) || 0;
    if (box.height > locked) el.style.minHeight = Math.ceil(box.height) + "px";
  });
  root.lang = wasLang;
  root.classList.toggle("lang-km", wasKm);
  lines.forEach(function (el, index) {
    el.textContent = saved[index];
  });
  if (deferName <= 0) clearNameHold();

  lines.forEach(function (el) {
    el.classList.add("is-lang-fading");
  });
  void document.body.offsetWidth;
  lines.forEach(function (el) {
    el.classList.add("is-lang-hidden");
  });

  document.dispatchEvent(new CustomEvent("languageanimate", { detail: { lang: lang } }));
  saveLanguage(lang);

  fadeOutTimer = window.setTimeout(function () {
    if (token !== switchToken) return;

    // Swap the words and the font while the lines are invisible.
    setChrome(lang, pack);
    lines.forEach(function (el) {
      const key = el.getAttribute("data-i18n");
      if (pack[key]) el.textContent = pack[key];
      el.classList.remove("is-lang-hidden");
      el.classList.add("is-lang-showing");
    });

    if (deferName > 0) {
      nameHoldTimer = window.setTimeout(function () {
        if (token !== switchToken) return;
        clearNameHold();
        document.dispatchEvent(new CustomEvent("languagechange", { detail: { lang: lang } }));
      }, deferName);
    } else {
      document.dispatchEvent(new CustomEvent("languagechange", { detail: { lang: lang } }));
    }

    fadeInTimer = window.setTimeout(function () {
      if (token !== switchToken) return;
      writeStrings(pack);
      unlockLines();
      clearNameHold();
      switchActive = false;
      document.dispatchEvent(new CustomEvent("languagesettled", { detail: { lang: lang } }));
    }, FADE_IN_MS);
  }, FADE_OUT_MS);
}

export function isLanguageAnimating() {
  return switchActive;
}

export function applyLanguage(lang, options) {
  const pack = STRINGS[lang] || STRINGS.en;
  const animate = Boolean(options && options.animate) && !prefersReducedMotion();
  const deferName = options && options.deferName ? options.deferName : 0;

  switchToken += 1;
  switchActive = false;
  clearFadeTimers();
  clearNameHold();
  unlockLines();
  document.querySelectorAll(".is-lang-fading, .is-lang-hidden, .is-lang-showing").forEach(function (el) {
    el.classList.remove("is-lang-fading", "is-lang-hidden", "is-lang-showing");
  });

  if (!animate) {
    setChrome(lang, pack);
    writeStrings(pack);
    saveLanguage(lang);
    document.dispatchEvent(new CustomEvent("languagechange", { detail: { lang: lang } }));
    document.dispatchEvent(new CustomEvent("languagesettled", { detail: { lang: lang } }));
    return Promise.resolve();
  }

  const token = switchToken;
  switchActive = true;

  // Wait until the settle font is ready. After the warm-up this returns
  // immediately, and a late font never paints a fallback mid-switch.
  return loadSwitchFonts(lang).then(function () {
    if (token !== switchToken) return;
    startFade(lang, pack, deferName, token);
  });
}

export function syncStrings() {
  const lang = document.documentElement.lang === "km" ? "km" : "en";
  if (isLanguageAnimating()) return;
  writeStrings(STRINGS[lang] || STRINGS.en);
}

export function toggleLanguage(options) {
  const next = document.documentElement.lang === "km" ? "en" : "km";
  applyLanguage(next, options || { animate: true });
  return next;
}
