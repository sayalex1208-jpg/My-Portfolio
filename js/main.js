/*
  Starts the page.
  Each interactive piece lives in its own file, so this one stays short.
*/

import { applyLanguage, getSavedLanguage, warmSwitchFonts } from "./i18n.js";
import { initNameSwitch } from "./name-switch.js";
import { initNameSparkle } from "./name-sparkle.js";
import { initTerminal } from "./terminal.js";
import { initTerminalWindow } from "./terminal-window.js";
import { initBackground } from "./background.js";
import { initReveal, initTimeline } from "./reveal.js";
import { initMarquee } from "./marquee.js";

function usePlaceholderIfMissing(img, placeholder) {
  if (!img) return;

  function swap() {
    if (img.getAttribute("data-tried-fallback") !== "1") {
      img.setAttribute("data-tried-fallback", "1");
      img.src = placeholder;
    }
  }

  img.addEventListener("error", swap);

  // The photo can fail before this script runs. If it already did,
  // the error event is gone, so check the image now.
  if (img.complete && img.naturalWidth === 0) {
    swap();
  }
}

function initPhotoFallbacks() {
  usePlaceholderIfMissing(document.querySelector(".about-photo img"), "images/placeholder-studying.svg");
  usePlaceholderIfMissing(document.querySelector(".coffee-note img"), "images/placeholder-coffee.svg");
  usePlaceholderIfMissing(document.querySelector(".edu-photo img"), "images/placeholder-highschool.svg");
}

function initSchoolChips() {
  document.querySelectorAll(".school-chip").forEach(function (chip) {
    chip.addEventListener("pointerdown", function () {
      chip.classList.add("is-tapped");
    });
    chip.addEventListener("pointerup", function () {
      window.setTimeout(function () {
        chip.classList.remove("is-tapped");
      }, 420);
    });
    chip.addEventListener("pointerleave", function () {
      chip.classList.remove("is-tapped");
    });
  });
}

applyLanguage(getSavedLanguage());
warmSwitchFonts();
initPhotoFallbacks();
initBackground();
initNameSparkle();
initNameSwitch();
initTerminalWindow();
initTerminal();
initReveal();
initTimeline();
initMarquee();
initSchoolChips();
