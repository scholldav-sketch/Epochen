// Kleine Helfer für Text und DOM.

export function $(s) {
  return document.querySelector(s);
}
export function fmt(n) {
  return Math.round(n);
}
export function mpf(m) {
  return String(Math.round(m * 10) / 10).replace('.', ',');
}
export function esc(t) {
  return String(t).replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
}
