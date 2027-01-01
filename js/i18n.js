/*
  Language switching.
  - Reads and writes localStorage so the choice stays after a refresh.
  - Sets <html lang="en"> or <html lang="km">.
  - Copies strings from strings.js onto every element with data-i18n.
  - A user switch scrambles each line in the font it will settle in.
*/

import { STRINGS } from "./strings.js";

const STORAGE_KEY = "say-alex-lang";
const LATIN_GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const KHMER_GLYPHS = "កខគឃងចឆជឈញដឋឌឍណតថទធនបផពភមយរលវឝឞសហឡអឥឦឧឨឩឪឫឬឭឮឯឰឱឲឳ";

let scrambleToken = 0;
let scrambleActive = false;
let scrambleFrame = 0;
let nameHoldTimer = 0;
let lockedLines = [];

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isPhone() {
  return window.innerWidth < 700;
}

function scrambleBudget() {
  // Phone stays short. Desktop is a little longer, still one pass.
  return isPhone() ? 300 : 400;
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
    el.classList.remove("is-scrambling");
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

function scrambleLines(pack) {
  return Array.from(document.querySelectorAll("[data-i18n]")).filter(function (el) {
    const key = el.getAttribute("data-i18n");
    // The big name has its own morph.
    return Boolean(pack[key]) && !el.closest(".hero-name");
  });
}

function scrambledText(target, settled, glyphs) {
  let out = "";
  for (let i = 0; i < target.length; i++) {
    const ch = target[i];
    if (ch === " " || i < settled || !/[A-Za-z0-9\u1780-\u17FF]/.test(ch)) {
      out += ch;
    } else {
      out += glyphs[Math.floor(Math.random() * glyphs.length)];
    }
  }
  return out;
}

function clearNameHold() {
  document.documentElement.classList.remove("name-hold-en", "name-hold-km");
}

function startScramble(lang, pack, deferName, token) {
  let lines = scrambleLines(pack);
  const glyphs = lang === "km" ? KHMER_GLYPHS : LATIN_GLYPHS;
  const total = scrambleBudget();
  const lineMs = Math.round(total * 0.7);
  const span = Math.max(0, total - lineMs);

  const tops = lines.map(function (el) {
    const box = el.getBoundingClientRect();
    return { el: el, top: box.top, left: box.left };
  });
  tops.sort(function (a, b) {
    if (Math.abs(a.top - b.top) > 4) return a.top - b.top;
    return a.left - b.left;
  });
  lines = tops.map(function (item) { return item.el; });

  const jobs = lines.map(function (el, index) {
    const key = el.getAttribute("data-i18n");
    return {
      el: el,
      chars: Array.from(pack[key]),
      text: pack[key],
      delay: lines.length < 2 ? 0 : (span * index) / (lines.length - 1),
    };
  });

  // Measure the current lines, then the settled lines, and hold the
  // taller box for the whole scramble so wrapping cannot jump the page.
  lockLines(lines);

  const fromLang = document.documentElement.lang === "km" ? "km" : "en";
  if (deferName > 0) {
    document.documentElement.classList.add(fromLang === "km" ? "name-hold-km" : "name-hold-en");
  }

  // Fonts and line-height move to the language the lines will settle in
  // before any scrambled glyph is painted.
  setChrome(lang, pack);
  jobs.forEach(function (job) {
    const el = job.el;
    const current = el.textContent;
    el.textContent = job.text;
    const targetBox = el.getBoundingClientRect();
    el.textContent = current;
    const locked = parseFloat(el.style.minHeight) || 0;
    const height = Math.ceil(Math.max(locked, targetBox.height));
    el.style.minHeight = height + "px";
    el.classList.add("is-scrambling");
  });

  document.dispatchEvent(new CustomEvent("languageanimate", { detail: { lang: lang } }));
  saveLanguage(lang);

  window.clearTimeout(nameHoldTimer);
  if (deferName > 0) {
    nameHoldTimer = window.setTimeout(function () {
      if (token !== scrambleToken) return;
      clearNameHold();
      document.dispatchEvent(new CustomEvent("languagechange", { detail: { lang: lang } }));
    }, deferName);
  } else {
    document.dispatchEvent(new CustomEvent("languagechange", { detail: { lang: lang } }));
  }

  const started = performance.now();

  function frame(now) {
    if (token !== scrambleToken) return;
    const elapsed = now - started;
    let done = true;

    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i];
      const local = elapsed - job.delay;
      if (local < 0) {
        done = false;
        continue;
      }
      const t = Math.min(1, local / lineMs);
      if (t >= 1) {
        if (job.el.textContent !== job.text) job.el.textContent = job.text;
        job.el.classList.remove("is-scrambling");
        continue;
      }
      done = false;
      const settled = Math.floor(t * job.chars.length);
      job.el.textContent = scrambledText(job.chars, settled, glyphs);
    }

    if (!done) {
      scrambleFrame = requestAnimationFrame(frame);
      return;
    }

    scrambleFrame = 0;
    writeStrings(pack);
    unlockLines();
    clearNameHold();
    scrambleActive = false;
    document.dispatchEvent(new CustomEvent("languagesettled", { detail: { lang: lang } }));
  }

  if (scrambleFrame) cancelAnimationFrame(scrambleFrame);
  scrambleFrame = requestAnimationFrame(frame);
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
  if (scrambleFrame) cancelAnimationFrame(scrambleFrame);
  scrambleFrame = 0;
  window.clearTimeout(nameHoldTimer);
  clearNameHold();
  unlockLines();

  if (!animate) {
    setChrome(lang, pack);
    writeStrings(pack);
    saveLanguage(lang);
    document.dispatchEvent(new CustomEvent("languagechange", { detail: { lang: lang } }));
    document.dispatchEvent(new CustomEvent("languagesettled", { detail: { lang: lang } }));
    return Promise.resolve();
  }

  const token = scrambleToken;
  scrambleActive = true;

  // Wait until the settle font is ready. After the warm-up this returns
  // immediately, and a late font never paints a fallback mid-switch.
  return loadSwitchFonts(lang).then(function () {
    if (token !== scrambleToken) return;
    startScramble(lang, pack, deferName, token);
  });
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
