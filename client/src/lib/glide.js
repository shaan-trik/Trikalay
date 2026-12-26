// Moves the page to a part of itself. Browsers jump instead of gliding when a device has animations turned off,
// so the glide is ours. A touch or the wheel stops it.
const PAD = 12;
let stop = () => {};

export function glide(to) {
  stop();
  const from = scrollY;
  const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || PAD;
  const far = to.getBoundingClientRect().top - pad;
  const ms = Math.min(1100, 450 + Math.abs(far) * 0.25);
  const start = performance.now();
  let id = 0;
  const step = (now) => {
    const k = Math.min(1, Math.max(0, (now - start) / ms));
    const e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
    scrollTo({ top: from + far * e, behavior: 'instant' });
    if (k < 1) id = requestAnimationFrame(step);
    else stop();
  };
  const ends = ['wheel', 'touchstart', 'keydown'];
  stop = () => {
    cancelAnimationFrame(id);
    ends.forEach((x) => removeEventListener(x, stop));
    stop = () => {};
  };
  ends.forEach((x) => addEventListener(x, stop, { passive: true }));
  id = requestAnimationFrame(step);
}

// For a click on a link to a part of the same page. The keyboard keeps the browser's own way, which also moves the focus.
export function glideLink(e) {
  const link = e.target.closest('a[href^="#"]');
  const to = link && document.getElementById(link.hash.slice(1));
  if (!to || !e.detail || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  glide(to);
}
