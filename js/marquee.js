/*
  Skills marquee.
  The track holds two copies of the logo row, so the loop has no jump.
  Hover or touch pauses it. A tap also lights the logo in its brand color.
*/

export function initMarquee() {
  const marquee = document.getElementById("skill-marquee");
  if (!marquee) return;

  function pause() {
    marquee.classList.add("is-paused");
  }

  function resume() {
    marquee.classList.remove("is-paused");
  }

  let resumeTimer = 0;

  function clearHot() {
    marquee.querySelectorAll(".skill-logo.is-hot").forEach(function (logo) {
      logo.classList.remove("is-hot");
    });
  }

  marquee.addEventListener("pointerenter", pause);
  marquee.addEventListener("pointerleave", function (event) {
    // A tap ends with pointerleave. Keep the pause and brand color
    // until the short touch timer finishes.
    if (event.pointerType === "touch") return;
    resume();
    clearHot();
  });

  marquee.addEventListener("pointerdown", function (event) {
    window.clearTimeout(resumeTimer);
    pause();
    const logo = event.target.closest(".skill-logo");
    if (!logo) return;
    clearHot();
    logo.classList.add("is-hot");
  });

  marquee.addEventListener("pointerup", function () {
    // Keep the tapped logo in its brand color long enough to see it.
    window.clearTimeout(resumeTimer);
    resumeTimer = window.setTimeout(function () {
      if (!marquee.matches(":hover")) {
        resume();
        clearHot();
      }
    }, 900);
  });

  document.querySelectorAll(".project-card").forEach(function (card) {
    card.addEventListener("pointerdown", function () {
      card.classList.remove("is-swept");
      // Restart the sweep if the card is tapped again.
      void card.offsetWidth;
      card.classList.add("is-swept");
    });
    card.addEventListener("animationend", function () {
      card.classList.remove("is-swept");
    });
  });
}
