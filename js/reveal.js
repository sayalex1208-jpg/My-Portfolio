/*
  Fade sections in as they scroll into view.
  IntersectionObserver tells us when an element enters the screen,
  so we do not have to listen to every scroll event.
*/

export function initReveal() {
  const items = document.querySelectorAll(".reveal");
  if (!items.length) return;

  // If IntersectionObserver is missing, just show everything.
  if (!("IntersectionObserver" in window)) {
    items.forEach(function (el) {
      el.classList.add("is-visible");
    });
    return;
  }

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    items.forEach(function (el) {
      el.classList.add("is-visible");
    });
    return;
  }

  const observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.16, rootMargin: "0px 0px -8% 0px" }
  );

  items.forEach(function (el) {
    observer.observe(el);
  });
}
