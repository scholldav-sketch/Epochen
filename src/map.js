// Kartenerzeugung und Startplätze.
import { RES } from './data.js';
import { dist, nbrs, ringR } from './hex.js';
import { tY } from './rules/economy.js';
import { G } from './state.js';

export function mulberry(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function noise(rng, W, H, cell) {
  const gw = Math.ceil(W / cell) + 2,
    gh = Math.ceil(H / cell) + 2,
    g = [];
  for (let i = 0; i < gw * gh; i++) g.push(rng());
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / cell,
      fy = y / cell,
      x0 = Math.floor(fx),
      y0 = Math.floor(fy),
      u = s(fx - x0),
      v = s(fy - y0),
      a = g[y0 * gw + x0],
      b = g[y0 * gw + x0 + 1],
      c = g[(y0 + 1) * gw + x0],
      d = g[(y0 + 1) * gw + x0 + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
// Kartentypen: Kontinente (zwei Landmassen), Inseln (viele kleine), Pangäa (eine große)
export const MAPTYPE = {
  cont: { n: 'Kontinente', water: 0.45, cell: 5, d: 'Zwei große Landmassen, getrennt durch ein Meer.' },
  isl: { n: 'Inseln', water: 0.62, cell: 3, d: 'Viele Inseln – ohne Seefahrt kommt man nicht weit.' },
  pan: { n: 'Pangäa', water: 0.34, cell: 6, d: 'Ein einziger großer Kontinent, schnelle Begegnungen.' },
};
export const MAPSIZE = [
  { n: 'Klein', W: 14, H: 20 },
  { n: 'Mittel', W: 18, H: 24 },
  { n: 'Groß', W: 24, H: 32 },
];
// res: Ressourcenmenge 0 wenig, 1 normal, 2 viel
export function genMap(seed, type, res = 1) {
  const MT = MAPTYPE[type] || MAPTYPE.pan,
    rng = mulberry(seed),
    W = G.W,
    H = G.H,
    n1 = noise(rng, W, H, MT.cell),
    n2 = noise(rng, W, H, MT.cell / 2),
    m1 = noise(rng, W, H, 4),
    m2 = noise(rng, W, H, 2);
  const e = [],
    m = [],
    isles = [];
  if (type === 'isl') {
    // Inselkerne auf einem verrückten Raster
    const step = 5.5;
    for (let gy = step / 2 + 1; gy < H - 2; gy += step)
      for (let gx = step / 2 + 1; gx < W - 2; gx += step)
        isles.push([gx + (rng() - 0.5) * 2, gy + (rng() - 0.5) * 2, 2.6 + rng() * 1.4]);
  }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = (x / (W - 1)) * 2 - 1,
        dy = (y / (H - 1)) * 2 - 1,
        f0 = 1 - Math.pow(Math.max(Math.abs(dx), Math.abs(dy)), 3) * 0.8 - (dx * dx + dy * dy) * 0.2,
        // Kontinente: ein Meeresgürtel quer durch die Mitte; Inseln: kaum Randabfall
        split = type === 'cont' ? 1 - 0.85 * Math.exp(-Math.pow(dy / 0.16, 2)) : 1,
        f = (type === 'isl' ? 0.75 + f0 * 0.25 : f0) * split;
      let v = (n1(x, y) * 0.7 + n2(x, y) * 0.3) * f;
      // Inseln: Erhebung um verstreute Inselkerne, dazwischen offenes Meer
      if (type === 'isl') {
        let best = 0;
        for (const [cx, cy, rr] of isles) {
          const d = Math.hypot(x - cx, (y - cy) * 0.9);
          best = Math.max(best, 1 - d / rr);
        }
        v = best * 0.75 + n2(x, y) * 0.25;
      }
      e.push(v);
      m.push(m1(x, y) * 0.75 + m2(x, y) * 0.25);
    }
  const so = [...e].sort((a, b) => a - b),
    wl = so[Math.floor(e.length * MT.water)],
    lv = so.filter((v) => v > wl),
    mt = lv[Math.floor(lv.length * 0.93)],
    ht = lv[Math.floor(lv.length * 0.8)];
  G.tiles = e.map((v, i) => {
    const x = i % W,
      y = Math.floor(i / W);
    let t;
    if (v <= wl || x === 0 || y === 0 || x === W - 1 || y === H - 1) t = 'water';
    else if (v >= mt) t = 'mount';
    else if (v >= ht) t = 'hill';
    else {
      const q = m[i];
      t = q > 0.6 ? 'forest' : q < 0.33 ? 'desert' : q < 0.47 ? 'plains' : 'grass';
    }
    return { t, r: null, own: -1, oc: -1 };
  });
  // Flüsse: entspringen in Hügeln/Bergen und fließen bergab bis ins Meer (+1 Gold auf dem Feld)
  const srcs = G.tiles
    .map((T, i) => i)
    .filter((i) => ['hill', 'mount'].includes(G.tiles[i].t))
    .sort(() => rng() - 0.5)
    .slice(0, Math.max(2, Math.round((W * H) / 70)));
  for (const s0 of srcs) {
    let i = s0;
    const seen = new Set([i]);
    for (let step = 0; step < 14; step++) {
      const ns = nbrs(i).filter((n) => !seen.has(n));
      if (!ns.length) break;
      const wat = ns.find((n) => G.tiles[n].t === 'water');
      const nx = wat != null ? wat : ns.sort((a, b) => e[a] - e[b])[0];
      if (G.tiles[nx].t !== 'water' && e[nx] > e[i] + 0.04) break;
      if (G.tiles[i].t !== 'mount') G.tiles[i].rv = nx;
      if (G.tiles[nx].t === 'water' || G.tiles[nx].rv != null) break;
      seen.add(nx);
      i = nx;
    }
  }
  // Flüsse, die nicht im Meer oder in einem anderen Fluss enden, wieder entfernen
  for (let k = 0; k < 3; k++)
    G.tiles.forEach((T) => {
      if (T.rv == null) return;
      const N = G.tiles[T.rv];
      if (N.t !== 'water' && N.rv == null) delete T.rv;
    });
  G.tiles.forEach((T, i) => {
    if (T.t === 'water') {
      if (rng() < [0.06, 0.1, 0.16][res] && nbrs(i).some((j) => G.tiles[j].t !== 'water')) T.r = 'fish';
      return;
    }
    const o = Object.keys(RES).filter((k) => RES[k].on.includes(T.t));
    if (o.length && rng() < [0.09, 0.16, 0.26][res]) T.r = o[Math.floor(rng() * o.length)];
  });
  for (const k of ['coal', 'oil', 'horses']) {
    let n = G.tiles.filter((T) => T.r === k).length,
      g = 0;
    while (n < [3, 5, 8][res] && g++ < 400) {
      const i = Math.floor(rng() * G.tiles.length),
        T = G.tiles[i];
      if (!T.r && RES[k].on.includes(T.t) && T.t !== 'water') {
        T.r = k;
        n++;
      }
    }
  }
}
// alle Landmassen ab einer Mindestgröße (für Inselkarten)
export function landMasses(min) {
  const N = G.W * G.H,
    comp = new Int32Array(N).fill(-1),
    out = new Set();
  let c = 0;
  for (let i = 0; i < N; i++) {
    if (comp[i] >= 0 || G.tiles[i].t === 'water') continue;
    const st = [i],
      m = [];
    comp[i] = c;
    while (st.length) {
      const k = st.pop();
      m.push(k);
      for (const nb of nbrs(k))
        if (comp[nb] < 0 && G.tiles[nb].t !== 'water') {
          comp[nb] = c;
          st.push(nb);
        }
    }
    if (m.length >= min) for (const k of m) out.add(k);
    c++;
  }
  return out;
}
export function bigLand() {
  const N = G.W * G.H,
    comp = new Int32Array(N).fill(-1);
  let best = [],
    c = 0;
  for (let i = 0; i < N; i++) {
    if (comp[i] >= 0 || G.tiles[i].t === 'water') continue;
    const st = [i],
      m = [];
    comp[i] = c;
    while (st.length) {
      const k = st.pop();
      m.push(k);
      for (const n of nbrs(k))
        if (comp[n] < 0 && G.tiles[n].t !== 'water') {
          comp[n] = c;
          st.push(n);
        }
    }
    if (m.length > best.length) best = m;
    c++;
  }
  return new Set(best);
}
export function siteScore(i) {
  let s = 0;
  for (const j of ringR(i, 1)) {
    const y = tY(j);
    s += y.f * 1.4 + y.p + y.g * 0.5;
  }
  for (const j of ringR(i, 2)) {
    const r = G.tiles[j].r;
    if (r && RES[r].lux) s += 2;
  }
  return s;
}
export function pickStarts(n) {
  const L = landMasses(10);
  const land = [...L].filter(
    (i) =>
      ['grass', 'plains', 'hill'].includes(G.tiles[i].t) &&
      nbrs(i).filter((j) => !['water', 'mount'].includes(G.tiles[j].t)).length >= 4,
  );
  const sc = land.map((i) => [i, siteScore(i)]).sort((a, b) => b[1] - a[1]);
  const SS = new Map(sc);
  // Wert eines Startplatzes: Platz selbst + eigenes Hinterland (Land, das näher liegt als an anderen Starts)
  const values = (set) =>
    set.map((i, k) => {
      let n = 0;
      for (const j of L) {
        const T = G.tiles[j];
        if (T.t === 'mount') continue;
        const d = dist(i, j);
        if (d <= 6 && set.every((o, m) => m === k || dist(o, j) > d)) n++;
      }
      return SS.get(i) + n * 0.5;
    });
  // Viele Kandidaten-Sätze ausprobieren und den gerechtesten nehmen (bestes Minimum, kleine Spanne)
  const pool = sc.slice(0, Math.max(n * 12, 40));
  let best = null,
    bestQ = -1e9;
  for (let md = 9; md > 3 && !best; md--) {
    for (let tr = 0; tr < 220; tr++) {
      const order = tr === 0 ? pool : pool.slice().sort(() => Math.random() - 0.5);
      const out = [];
      for (const [i] of order) {
        if (out.every((o) => dist(o, i) >= md)) out.push(i);
        if (out.length === n) break;
      }
      if (out.length < n) continue;
      const v = values(out),
        q = Math.min(...v) * 2 - (Math.max(...v) - Math.min(...v));
      if (q > bestQ) {
        bestQ = q;
        best = out;
      }
    }
  }
  if (!best) {
    // Notfall: wie früher, ohne Fairness
    for (let md = 5; md > 2 && !best; md--) {
      const out = [];
      for (const [i] of sc) {
        if (out.every((o) => dist(o, i) >= md)) out.push(i);
        if (out.length === n) best = out;
      }
    }
  }
  // zufällige Zuteilung, damit niemand systematisch den besten Platz bekommt
  return (best || []).sort(() => Math.random() - 0.5);
}
