/*
  macOS-style terminal buttons.

  Red closes the window. A small pill brings it back.
  Yellow folds it into the title bar. Click the bar to restore.
  Green zooms it over a dimmed page. Green again, the backdrop,
  or Escape returns it.

  The buttons are real controls, so keyboard and touch both work.
*/

import { STRINGS } from "./strings.js";

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function pack() {
  const lang = document.documentElement.lang === "km" ? "km" : "en";
  return STRINGS[lang];
}

export function initTerminalWindow() {
  const shell = document.getElementById("hero-terminal");
  const terminal = document.getElementById("terminal-window");
  const bar = document.getElementById("terminal-bar");
  const backdrop = document.getElementById("terminal-backdrop");
  const closeBtn = document.getElementById("term-close");
  const minBtn = document.getElementById("term-min");
  const zoomBtn = document.getElementById("term-zoom");
  const reopen = document.getElementById("terminal-reopen");
  if (!shell || !terminal || !closeBtn || !minBtn || !zoomBtn || !reopen) return;

  let state = "open";
  let busy = false;

  function setZoomLabel() {
    const labels = pack();
    zoomBtn.setAttribute("aria-label", state === "zoom" ? labels.termRestore : labels.termZoom);
    zoomBtn.setAttribute("aria-pressed", state === "zoom" ? "true" : "false");
    minBtn.setAttribute("aria-label", state === "min" ? labels.termRestore : labels.termMin);
  }

  function clearMotion() {
    terminal.classList.remove("is-closing", "is-genie", "is-opening");
  }

  function openWindow() {
    clearMotion();
    state = "open";
    shell.classList.remove("is-closed", "is-min", "is-zoom");
    terminal.hidden = false;
    reopen.hidden = true;
    backdrop.hidden = true;
    document.body.classList.remove("terminal-zoomed");
    bar.removeAttribute("role");
    bar.removeAttribute("tabindex");
    bar.removeAttribute("aria-label");
    setZoomLabel();
    window.dispatchEvent(new Event("resize"));
  }

  function after(ms, fn) {
    if (prefersReducedMotion()) {
      fn();
      return;
    }
    window.setTimeout(fn, ms);
  }

  function closeWindow() {
    if (busy || state === "closed") return;
    busy = true;
    if (state === "zoom") {
      document.body.classList.remove("terminal-zoomed");
      backdrop.hidden = true;
      shell.classList.remove("is-zoom");
    }
    shell.classList.remove("is-min");
    terminal.classList.add("is-closing");
    after(360, function () {
      state = "closed";
      shell.classList.add("is-closed");
      shell.classList.remove("is-min", "is-zoom");
      terminal.hidden = true;
      terminal.classList.remove("is-closing");
      reopen.hidden = false;
      busy = false;
      reopen.focus();
    });
  }

  function minimizeWindow() {
    if (busy) return;
    if (state === "min") {
      openWindow();
      return;
    }
    busy = true;
    if (state === "zoom") {
      document.body.classList.remove("terminal-zoomed");
      backdrop.hidden = true;
      shell.classList.remove("is-zoom");
    }
    terminal.classList.add("is-genie");
    after(420, function () {
      state = "min";
      shell.classList.add("is-min");
      shell.classList.remove("is-zoom", "is-closed");
      terminal.hidden = false;
      terminal.classList.remove("is-genie");
      reopen.hidden = true;
      bar.setAttribute("role", "button");
      bar.setAttribute("tabindex", "0");
      bar.setAttribute("aria-label", pack().termRestore);
      setZoomLabel();
      busy = false;
    });
  }

  function zoomWindow() {
    if (busy) return;
    if (state === "zoom") {
      openWindow();
      zoomBtn.focus();
      return;
    }
    if (state === "min" || state === "closed") {
      openWindow();
    }
    state = "zoom";
    shell.classList.add("is-zoom");
    shell.classList.remove("is-min", "is-closed");
    terminal.hidden = false;
    reopen.hidden = true;
    backdrop.hidden = false;
    document.body.classList.add("terminal-zoomed");
    setZoomLabel();
    window.dispatchEvent(new Event("resize"));
  }

  closeBtn.addEventListener("click", function (event) {
    event.stopPropagation();
    closeWindow();
  });

  minBtn.addEventListener("click", function (event) {
    event.stopPropagation();
    minimizeWindow();
  });

  zoomBtn.addEventListener("click", function (event) {
    event.stopPropagation();
    zoomWindow();
  });

  reopen.addEventListener("click", function () {
    openWindow();
    closeBtn.focus();
  });

  backdrop.addEventListener("click", function () {
    if (state === "zoom") openWindow();
  });

  bar.addEventListener("click", function (event) {
    if (state !== "min") return;
    if (event.target.closest(".tl")) return;
    openWindow();
  });

  bar.addEventListener("keydown", function (event) {
    if (state !== "min") return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openWindow();
    }
  });

  window.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && state === "zoom") {
      openWindow();
      zoomBtn.focus();
    }
  });

  document.addEventListener("languagechange", setZoomLabel);
  setZoomLabel();
}
