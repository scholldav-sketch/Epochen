// Hex-Geometrie (Nachbarn, Abstände, Pixelumrechnung).
import { G, X, Y, idx } from './state.js';

export const R = 30;
export const SQ = Math.sqrt(3);
export const OX = (R * SQ) / 2 + 8;
export const OY = R + 8;
export const NE = [
  [
    [1, 0],
    [0, -1],
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, 1],
  ],
  [
    [1, 0],
    [1, -1],
    [0, -1],
    [-1, 0],
    [0, 1],
    [1, 1],
  ],
];
export function dirN(i, k) {
  const x = X(i),
    y = Y(i),
    d = NE[y & 1][k],
    nx = x + d[0],
    ny = y + d[1];
  return nx < 0 || ny < 0 || nx >= G.W || ny >= G.H ? -1 : idx(nx, ny);
}
export function nbrs(i) {
  const o = [];
  for (let k = 0; k < 6; k++) {
    const j = dirN(i, k);
    if (j >= 0) o.push(j);
  }
  return o;
}
export function cube(i) {
  const x = X(i),
    y = Y(i);
  return [x - (y - (y & 1)) / 2, y];
}
export function dist(a, b) {
  const [q1, r1] = cube(a),
    [q2, r2] = cube(b),
    dq = q1 - q2,
    dr = r1 - r2;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}
export function ringR(i, r) {
  const o = [],
    x0 = X(i),
    y0 = Y(i);
  for (let y = Math.max(0, y0 - r); y <= Math.min(G.H - 1, y0 + r); y++)
    for (let x = Math.max(0, x0 - r - 1); x <= Math.min(G.W - 1, x0 + r + 1); x++) {
      const j = idx(x, y);
      if (dist(i, j) <= r) o.push(j);
    }
  return o;
}
export function hxy(i) {
  const x = X(i),
    y = Y(i);
  return [OX + R * SQ * (x + 0.5 * (y & 1)), OY + R * 1.5 * y];
}
export function pick(wx, wy) {
  const px = wx - OX,
    py = wy - OY;
  const q = ((SQ / 3) * px - py / 3) / R,
    r = ((2 / 3) * py) / R,
    s = -q - r;
  let rq = Math.round(q),
    rr = Math.round(r);
  const rs = Math.round(s);
  const dq = Math.abs(rq - q),
    dr = Math.abs(rr - r),
    ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  const y = rr,
    x = rq + (y - (y & 1)) / 2;
  if (x < 0 || y < 0 || x >= G.W || y >= G.H) return -1;
  return idx(x, y);
}

// kleine Prioritätswarteschlange (Binärheap) für die Wegsuche: push(prio, wert), pop() → wert
export class Heap {
  constructor() {
    this.p = [];
    this.v = [];
  }
  get size() {
    return this.v.length;
  }
  push(pr, val) {
    const p = this.p,
      v = this.v;
    let i = v.length;
    p.push(pr);
    v.push(val);
    while (i > 0) {
      const j = (i - 1) >> 1;
      if (p[j] <= pr) break;
      p[i] = p[j];
      v[i] = v[j];
      i = j;
    }
    p[i] = pr;
    v[i] = val;
  }
  pop() {
    const p = this.p,
      v = this.v,
      top = v[0],
      lp = p.pop(),
      lv = v.pop(),
      n = v.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && p[c + 1] < p[c]) c++;
        if (p[c] >= lp) break;
        p[i] = p[c];
        v[i] = v[c];
        i = c;
      }
      p[i] = lp;
      v[i] = lv;
    }
    return top;
  }
}
