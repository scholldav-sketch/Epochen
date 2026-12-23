// Eigene Symbole (24er-Raster, gefüllte Flächen): Erträge in der Stadt und Ressourcen auf der Karte.
// Werden als SVG (Oberfläche) und als Path2D (Karte) gezeichnet.

// Erträge: Nahrung (Ähre), Produktion (Hammer), Gold (Goldsack), Wissen (Gehirn), Kultur (Theatermasken)
export const YICON = {
  f: {
    c: '#b6d96a',
    n: 'Nahrung',
    d: 'M11.2 8.5h1.6V22h-1.6z M12 9c-3.6-.8-5-3.6-5-6.8 3 .6 5 2.8 5 6.8z M12 9c3.6-.8 5-3.6 5-6.8-3 .6-5 2.8-5 6.8z M12 14c-3.6-.8-5-3.6-5-6.8 3 .6 5 2.8 5 6.8z M12 14c3.6-.8 5-3.6 5-6.8-3 .6-5 2.8-5 6.8z M12 19c-3.6-.8-5-3.6-5-6.8 3 .6 5 2.8 5 6.8z M12 19c3.6-.8 5-3.6 5-6.8-3 .6-5 2.8-5 6.8z',
  },
  p: {
    c: '#e8975a',
    n: 'Produktion',
    d: 'M3 7.5l8.5-5 2.5 4.3-8.5 5z M7.5 7.8l2-1.2 7.6 12.9-2 1.2z',
  },
  g: {
    c: '#ffcf3a',
    n: 'Gold',
    d: 'M9 3h6l-1.6 3.2h-2.8z M10 7h4c4.5 2.5 7 6.5 7 10 0 3-2.5 4.5-9 4.5S3 20 3 17c0-3.5 2.5-7.5 7-10z M11 10.5v1.2c-1.6.3-2.4 1.2-2.4 2.3 0 2.6 4.8 1.7 4.8 3 0 .5-.6.9-1.5.9-.9 0-1.6-.4-1.8-1.1l-1.5.4c.3 1 1.2 1.8 2.4 2v1.2h1.4v-1.2c1.6-.3 2.5-1.2 2.5-2.4 0-2.7-4.8-1.8-4.8-3 0-.5.5-.8 1.3-.8s1.4.3 1.6 1l1.4-.4c-.3-.9-1-1.6-2.1-1.8v-1.2z',
  },
  s: {
    c: '#6fc3ff',
    n: 'Wissen',
    d: 'M11.2 4.2C10.4 3.4 9.3 3 8.2 3 6 3 4.4 4.7 4.4 6.6c-1.3.6-2.2 1.9-2.2 3.5 0 1 .4 1.9 1 2.6-.6.7-1 1.6-1 2.6 0 1.9 1.4 3.4 3.2 3.7.4 1.7 2 3 3.8 3 1 0 1.9-.3 2.6-.9V4.4z M12.8 4.2c.8-.8 1.9-1.2 3-1.2 2.2 0 3.8 1.7 3.8 3.6 1.3.6 2.2 1.9 2.2 3.5 0 1-.4 1.9-1 2.6.6.7 1 1.6 1 2.6 0 1.9-1.4 3.4-3.2 3.7-.4 1.7-2 3-3.8 3-1 0-1.9-.3-2.6-.9V4.4z',
  },
  k: {
    c: '#e07ae0',
    n: 'Kultur',
    d: 'M2 4c3 1.3 6 1.3 9 0v6c0 3.6-2 6.5-4.5 6.5S2 13.6 2 10z M13 9c3 1.3 6 1.3 9 0v6c0 3.6-2 6.5-4.5 6.5S13 18.6 13 15z',
  },
};
// Augen und Münder der Masken (in Hintergrundfarbe ausgespart)
const MASK_CUT =
  'M3.6 8.6a1.3 .9 0 1 0 2.6 0a1.3 .9 0 1 0 -2.6 0z M6.8 8.6a1.3 .9 0 1 0 2.6 0a1.3 .9 0 1 0 -2.6 0z M4.5 12.5c1.2 1 2.8 1 4 0-.4 1.4-1.2 2-2 2s-1.6-.6-2-2z M14.6 13.4a1.3 .9 0 1 0 2.6 0a1.3 .9 0 1 0 -2.6 0z M17.8 13.4a1.3 .9 0 1 0 2.6 0a1.3 .9 0 1 0 -2.6 0z M15.5 18.6c.4-1.4 1.2-2 2-2s1.6.6 2 2c-1.2-1-2.8-1-4 0z';

// SVG für die Oberfläche: Symbol in Farbe, Name für Bildschirmleser
export function ySvg(k, size = 22) {
  const y = YICON[k];
  if (!y) return '';
  const cut = k === 'k' ? `<path d="${MASK_CUT}" fill="var(--pan2,#1e3036)"/>` : '';
  return `<svg class="yico" width="${size}" height="${size}" viewBox="0 0 24 24" role="img" aria-label="${y.n}"><title>${y.n}</title><path d="${y.d}" fill="${y.c}" fill-rule="evenodd"/>${cut}</svg>`;
}

// Ressourcen auf der Karte
export const RICON = {
  wheat: YICON.f.d,
  iron: 'M3 18.5l3.2-6.5h11.6l3.2 6.5z M7 10.5l2-4h6l2 4z',
  gold: 'M3.5 15.5a4.2 3.6 0 1 0 8.4 0a4.2 3.6 0 1 0 -8.4 0z M12.1 15.5a4.2 3.6 0 1 0 8.4 0a4.2 3.6 0 1 0 -8.4 0z M7.8 9a4.2 3.6 0 1 0 8.4 0a4.2 3.6 0 1 0 -8.4 0z',
  fish: 'M2.5 12c3.2-5.2 10.4-6.2 14.5 0-4.1 6.2-11.3 5.2-14.5 0z M16.4 12l5.6-4.6v9.2z',
  wine: 'M11.3 2.5h1.4v4h-1.4z M12.7 4.5c1.5-1.8 3.6-2.2 5.5-1.5-.8 1.8-2.7 2.8-5.5 1.5z M6 9.2a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z M9.5 9.2a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z M13 9.2a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z M7.7 13.3a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z M11.3 13.3a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z M9.5 17.4a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0z',
  silk: 'M5 3.5h14v3H5z M5 17.5h14v3H5z M8 6.5h8v11H8z',
  spice: 'M5 19.5c6.5 1.2 11.6-4 12.6-11.2l2.6-1.4-1.1-2-2.6 1.3c-2.2 0-3.4 2-3.6 4.2-.8 4-3.8 7-7.9 9.1z',
  gems: 'M7 4h10l4.5 5.2L12 21 2.5 9.2z',
  horses: 'M8.5 21.5v-6.2L5 14.4l.6-3.8 5-5.6 2-2.3 1.1 3 3.2 2 2.4 4.6-2.2 1.3-3.2-2-1.2 3.4 2.2 6.5z',
  coal: 'M3.5 17.5l3-6.2 5-1.3 3.2 3 5 .9 1 3.4-4 3.2H6z',
  oil: 'M12 2.5c4.2 6 6.4 9.2 6.4 12.4a6.4 6.4 0 0 1-12.8 0c0-3.2 2.2-6.4 6.4-12.4z',
};
const P2D = {};
export function riconPath(k) {
  if (!RICON[k] || typeof Path2D === 'undefined') return null;
  return (P2D[k] = P2D[k] || new Path2D(RICON[k]));
}
