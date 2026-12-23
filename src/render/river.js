// Flüsse: Verlauf berechnen und zeichnen. Breite wächst mit dem Zufluss, der Lauf schwingt,
// an der Mündung entsteht ein Delta. Darüber wandert ein leises Glitzern flussabwärts.
import { R, hxy } from '../hex.js';

const rnd = (i, k) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
// Stützpunkt eines Feldes: leicht aus der Mitte gerückt, für alle Abschnitte derselbe
const node = (i) => {
  const [x, y] = hxy(i);
  return [x + (rnd(i, 7) - 0.5) * 9, y + (rnd(i, 8) - 0.5) * 9];
};
export const riverWidth = (flow) => Math.min(9, 1.2 + 1.8 * Math.sqrt(flow));

// flow: Zahl der Flussfelder oberhalb (einschließlich des Feldes selbst); up: stärkster Zufluss
export function riverFlow(tiles) {
  const flow = new Map(),
    up = new Map();
  tiles.forEach((T, i) => {
    if (T.rv == null) return;
    const seen = new Set();
    for (let j = i; j != null && tiles[j] && tiles[j].rv != null && !seen.has(j); j = tiles[j].rv) {
      seen.add(j);
      flow.set(j, (flow.get(j) || 0) + 1);
    }
  });
  tiles.forEach((T, i) => {
    const j = T.rv;
    if (j != null && (!up.has(j) || flow.get(up.get(j)) < flow.get(i))) up.set(j, i);
  });
  return { flow, up };
}

const bez = (a, b, c, d, t) => {
  const u = 1 - t;
  return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
};

// Ein Abschnitt je Flussfeld: Punkte von der Quelle zur Mündung mit Breite an jedem Punkt
export function riverSegments(tiles) {
  const { flow, up } = riverFlow(tiles),
    out = [];
  tiles.forEach((T, i) => {
    const j = T.rv;
    if (j == null) return;
    const mouth = tiles[j].t === 'water',
      p0 = node(i),
      p1 = mouth ? hxy(j) : node(j),
      prev = up.has(i) ? node(up.get(i)) : p0,
      k = tiles[j].rv,
      next = !mouth && k != null ? (tiles[k].t === 'water' ? hxy(k) : node(k)) : p1,
      dx = p1[0] - p0[0],
      dy = p1[1] - p0[1],
      len = Math.hypot(dx, dy) || 1,
      amp = (rnd(i, 9) < 0.5 ? -1 : 1) * (5 + rnd(i, 10) * 4),
      nx = (-dy / len) * amp,
      ny = (dx / len) * amp,
      c1 = [p0[0] + (p1[0] - prev[0]) / 6 + nx, p0[1] + (p1[1] - prev[1]) / 6 + ny],
      c2 = [p1[0] - (next[0] - p0[0]) / 6 - nx, p1[1] - (next[1] - p0[1]) / 6 - ny],
      w0 = up.has(i) ? riverWidth(flow.get(i) - 0.5) : 1.4,
      w1 = riverWidth(flow.get(i) + (mouth ? 1.5 : 0.5)),
      end = mouth ? 0.56 : 1,
      pts = [];
    for (let s = 0; s <= 10; s++) {
      const t = (s / 10) * end;
      pts.push([...bez(p0, c1, c2, p1, t), w0 + (w1 - w0) * (s / 10)]);
    }
    out.push({ i, j, mouth, pts });
  });
  return out;
}

function stroke(cx, segs, color, wid) {
  cx.strokeStyle = color;
  for (const { pts } of segs)
    for (let s = 1; s < pts.length; s++) {
      cx.lineWidth = wid(pts[s][2]);
      cx.beginPath();
      cx.moveTo(pts[s - 1][0], pts[s - 1][1]);
      cx.lineTo(pts[s][0], pts[s][1]);
      cx.stroke();
    }
}

// Delta: gerundete Schwemmfläche, durch die sich der Fluss in feine Arme teilt
function delta(cx, { pts }) {
  const a = pts[5],
    b = pts[pts.length - 1],
    ang = Math.atan2(b[1] - a[1], b[0] - a[0]),
    len = Math.hypot(b[0] - a[0], b[1] - a[1]) + R * 0.34,
    w = a[2],
    tip = (d, l) => [a[0] + Math.cos(ang + d) * l, a[1] + Math.sin(ang + d) * l];
  // Schwemmland: drei runde Lappen
  cx.fillStyle = '#d6cf8c';
  cx.beginPath();
  cx.moveTo(...a);
  cx.quadraticCurveTo(...tip(-0.95, len * 0.55), ...tip(-0.72, len * 0.92));
  cx.quadraticCurveTo(...tip(-0.5, len * 1.16), ...tip(-0.24, len));
  cx.quadraticCurveTo(...tip(0, len * 1.22), ...tip(0.24, len));
  cx.quadraticCurveTo(...tip(0.5, len * 1.16), ...tip(0.72, len * 0.92));
  cx.quadraticCurveTo(...tip(0.95, len * 0.55), ...a);
  cx.fill();
  // Arme laufen am Rand stumpf ins Meer aus
  cx.lineCap = 'butt';
  cx.strokeStyle = '#55aadb';
  for (const [d, bend, l, f] of [
    [-0.5, -0.05, 1.08, 0.36],
    [0.46, 0.5, 1.07, 0.34],
    [0.02, -0.22, 1.12, 0.55],
  ]) {
    cx.lineWidth = Math.max(1.6, w * f);
    cx.beginPath();
    cx.moveTo(...a);
    cx.quadraticCurveTo(...tip(bend, len * 0.55), ...tip(d, len * l));
    cx.stroke();
  }
  cx.lineCap = 'round';
  cx.fillStyle = '#55aadb';
  cx.beginPath();
  cx.arc(a[0], a[1], w / 2, 0, 7);
  cx.fill();
}

export function drawRivers(cx, segs) {
  cx.lineCap = 'round';
  stroke(cx, segs, '#6f9e45', (w) => w + 7); // grüner Ufersaum
  stroke(cx, segs, '#2c6f9c', (w) => w + 2.4);
  stroke(cx, segs, '#55aadb', (w) => w);
  stroke(cx, segs, '#93d0ee', (w) => w * 0.36);
  for (const s of segs) if (s.mouth) delta(cx, s);
}

// Glitzern: kurze helle Striche, die mit der Strömung wandern (t in Sekunden)
export function drawShimmer(cx, segs, t) {
  cx.lineCap = 'round';
  cx.strokeStyle = 'rgba(255,255,255,.6)';
  for (const { pts, i, mouth } of segs) {
    cx.lineWidth = Math.max(1, pts[5][2] * 0.28);
    cx.setLineDash([3, 19]);
    cx.lineDashOffset = -((t * 9 + rnd(i, 11) * 22) % 22);
    cx.beginPath();
    cx.moveTo(pts[0][0], pts[0][1]);
    for (const p of mouth ? pts.slice(0, 6) : pts) cx.lineTo(p[0], p[1]);
    cx.stroke();
  }
  cx.setLineDash([]);
}
