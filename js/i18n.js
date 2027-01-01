/*
  Language switching.
  - Reads and writes localStorage so the choice stays after a refresh.
  - Sets <html lang="en"> or <html lang="km">.
  - Copies strings from strings.js onto every element with data-i18n.
*/

import { STRINGS } from "./strings.js";

const STORAGE_KEY = "say-alex-lang";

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

export function applyLanguage(lang) {
  const pack = STRINGS[lang] || STRINGS.en;
  const root = document.documentElement;

  root.lang = lang;
  root.classList.toggle("lang-km", lang === "km");

  document.querySelectorAll("[data-i18n]").forEach(function (el) {
    const key = el.getAttribute("data-i18n");
    if (pack[key]) {
      el.textContent = pack[key];
    }
  });

  document.querySelectorAll("[data-i18n-alt]").forEach(function (el) {
    const key = el.getAttribute("data-i18n-alt");
    if (pack[key]) {
      el.setAttribute("alt", pack[key]);
    }
  });

  document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
    const key = el.getAttribute("data-i18n-aria");
    if (pack[key]) {
      el.setAttribute("aria-label", pack[key]);
    }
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

  saveLanguage(lang);
  document.dispatchEvent(new CustomEvent("languagechange", { detail: { lang: lang } }));
}

export function toggleLanguage() {
  const next = document.documentElement.lang === "km" ? "en" : "km";
  applyLanguage(next);
  return next;
}
