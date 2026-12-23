// Zeichnen der Karte.
import { riconPath } from './icons.js';
import { BU, ICON, RES, TER, UN } from '../data.js';
import { OX, OY, R, SQ, dirN, hxy, nbrs } from '../hex.js';
import { RM, animLoop, animRun, anims, drawAnims } from './effects.js';
import { drawRivers, drawShimmer, riverSegments } from './river.js';
import { UICON } from './unitIcons.js';
import { resVis } from '../rules/economy.js';
import { defender, isRoad, path, visible } from '../rules/units.js';
import { G, cityAt, civ } from '../state.js';
import { hl, sel, sheet } from '../ui/uistate.js';
import { $ } from '../util.js';

export const P2 = {};
export const P2F = {};
const IP = {};
function iconPath(k) {
  if (!UICON[k]) return null;
  return IP[k] || (IP[k] = new Path2D(UICON[k]));
}
export const view = { x: 0, y: 0, z: 1 };
export const cv = $('#map');
export const cx = cv.getContext('2d');
export let dpr = 1;
export let cw = 0;
export let ch = 0;
export function resize() {
  const r = cv.getBoundingClientRect();
  dpr = window.devicePixelRatio || 1;
  const mx = view.x + cw / 2 / view.z,
    my = view.y + ch / 2 / view.z,
    had = cw > 0;
  cw = r.width;
  ch = r.height;
  if (had && G) {
    view.x = mx - cw / 2 / view.z;
    view.y = my - ch / 2 / view.z;
  }
  cv.width = Math.round(cw * dpr);
  cv.height = Math.round(ch * dpr);
  if (G) draw();
}
export function worldW() {
  return OX * 2 + R * SQ * (G.W - 0.5);
}
export function worldH() {
  return OY * 2 + R * 1.5 * (G.H - 1);
}
export function clampView() {
  if (!isFinite(view.z) || view.z <= 0) view.z = 1;
  if (!isFinite(view.x)) view.x = 0;
  if (!isFinite(view.y)) view.y = 0;
  const ww = worldW(),
    wh = worldH(),
    vw = cw / view.z,
    vh = ch / view.z;
  view.x = vw >= ww ? (ww - vw) / 2 : Math.min(Math.max(view.x, -40), ww - vw + 40);
  view.y = vh >= wh ? (wh - vh) / 2 : Math.min(Math.max(view.y, -40), wh - vh + 40);
}
export function fitView() {
  view.z = Math.max(0.6, Math.min(1.6, cw / (R * SQ * 9.5)));
}
export function center(i) {
  const [x, y] = hxy(i);
  view.x = x - cw / 2 / view.z;
  view.y = y - ch / 2 / view.z;
  clampView();
}
// sanft zu einem Feld gleiten
let panId = 0;
export function panTo(i) {
  const [x, y] = hxy(i),
    fx = view.x,
    fy = view.y;
  view.x = x - cw / 2 / view.z;
  view.y = y - ch / 2 / view.z;
  clampView();
  const tx = view.x,
    ty = view.y;
  view.x = fx;
  view.y = fy;
  const id = ++panId,
    t0 = performance.now();
  const step = (t) => {
    if (id !== panId) return;
    const k = Math.min(1, (t - t0) / 300),
      e = 1 - Math.pow(1 - k, 3);
    view.x = fx + (tx - fx) * e;
    view.y = fy + (ty - fy) * e;
    draw();
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// Feld in die Mitte holen, wenn es außerhalb des inneren Bereichs liegt (m = Randanteil)
export function focusOn(i, m = 0.25) {
  if (!cw || i == null || i < 0) return;
  const [x, y] = hxy(i),
    sx = (x - view.x) * view.z,
    sy = (y - view.y) * view.z;
  if (sx < cw * m || sx > cw * (1 - m) || sy < ch * m || sy > ch * (1 - m)) panTo(i);
}
// pulsierender Leuchtring über der Auswahl (HTML-Element, damit die Karte nicht ständig neu gezeichnet wird)
function placeGlow() {
  const el = $('#selGlow');
  if (!el) return;
  let i = -1,
    r = 0,
    ox = 0,
    oy = 0;
  if (sel && sel.civ === 0) {
    i = sel.i;
    const sm = !!cityAt(i) && sel.in == null;
    r = (sm ? R * 0.36 : R * 0.5) + 5;
    ox = sm ? R * 0.44 : 0;
    oy = sm ? -R * 0.42 : 0;
    if (sel.in != null) r = R * 0.85;
  } else if (sheet && sheet.k === 'city') {
    const ct = G.cities.find((c) => c.id === sheet.id);
    if (ct) {
      i = ct.i;
      r = R * 0.85;
    }
  }
  if (i < 0) {
    el.hidden = true;
    return;
  }
  const [px, py] = hxy(i),
    sx = (px + ox - view.x) * view.z,
    sy = (py + oy - view.y) * view.z,
    d = 2 * r * view.z;
  el.hidden = false;
  el.style.width = el.style.height = d + 'px';
  el.style.transform = `translate(${sx - d / 2}px, ${sy - d / 2}px)`;
  el.style.setProperty('--gc', civ(0).color);
}
export function hexPath(px, py, r) {
  cx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 180) * (60 * k - 30);
    k
      ? cx.lineTo(px + r * Math.cos(a), py + r * Math.sin(a))
      : cx.moveTo(px + r * Math.cos(a), py + r * Math.sin(a));
  }
  cx.closePath();
}
export function crn(px, py, r, k) {
  const a = (Math.PI / 180) * (60 * k - 30);
  return [px + r * Math.cos(a), py + r * Math.sin(a)];
}
export const EDGE = [
  [0, 1],
  [5, 0],
  [4, 5],
  [3, 4],
  [2, 3],
  [1, 2],
];
// Pseudozufall pro Feld, damit gleiche Geländearten nicht alle gleich aussehen
export function th(i, k = 0) {
  let h = (i * 374761393 + k * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const TINT = {};
function tint(c, f) {
  const k = c + f;
  if (TINT[k]) return TINT[k];
  const n = parseInt(c.slice(1), 16),
    ch = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return (TINT[k] = 'rgb(' + ch(n >> 16) + ',' + ch((n >> 8) & 255) + ',' + ch(n & 255) + ')');
}
const FOREST = [
  [
    [-9, 3],
    [0, -6],
    [9, 3],
  ],
  [
    [-10, -2],
    [2, -8],
    [10, 1],
    [-2, 7],
  ],
  [
    [-7, -5],
    [7, -4],
    [0, 6],
  ],
  [
    [-11, 4],
    [-3, -7],
    [6, -1],
    [11, 7],
    [1, 9],
  ],
];
export function deco(t, px, py, i = 0) {
  if (t === 'forest') {
    cx.fillStyle = th(i, 1) < 0.5 ? '#285a27' : '#2f6a2c';
    for (const [dx, dy] of FOREST[Math.floor(th(i, 2) * 4)]) {
      cx.beginPath();
      cx.moveTo(px + dx, py + dy - 9);
      cx.lineTo(px + dx + 7, py + dy + 5);
      cx.lineTo(px + dx - 7, py + dy + 5);
      cx.fill();
    }
  } else if (t === 'hill') {
    cx.strokeStyle = '#7a663d';
    cx.lineWidth = 2.5;
    const sh = th(i, 3) * 6 - 3;
    for (const [dx, dy] of th(i, 4) < 0.5
      ? [
          [-7 + sh, 4],
          [7 + sh, -3],
        ]
      : [
          [-8, -3 + sh / 2],
          [6, 4],
          [12, -6],
        ]) {
      cx.beginPath();
      cx.arc(px + dx, py + dy + 6, 9, Math.PI * 1.1, Math.PI * 1.9);
      cx.stroke();
    }
  } else if (t === 'mount') {
    cx.fillStyle = '#5b5754';
    if (th(i, 5) < 0.5) {
      cx.beginPath();
      cx.moveTo(px + 2, py + 11);
      cx.lineTo(px + 11, py - 5);
      cx.lineTo(px + 19, py + 11);
      cx.fillStyle = '#4e4a47';
      cx.fill();
      cx.fillStyle = '#5b5754';
    }
    cx.beginPath();
    cx.moveTo(px - 15, py + 10);
    cx.lineTo(px - 1, py - 14);
    cx.lineTo(px + 15, py + 10);
    cx.fill();
    cx.fillStyle = '#f2f2f2';
    cx.beginPath();
    cx.moveTo(px - 6, py - 6);
    cx.lineTo(px - 1, py - 14);
    cx.lineTo(px + 4, py - 6);
    cx.fill();
  } else if (t === 'desert') {
    cx.fillStyle = '#bfa862';
    for (const [dx, dy] of [
      [-8, -4],
      [6, -8],
      [2, 6],
      [-4, 9],
      [10, 4],
    ])
      cx.fillRect(px + dx, py + dy, 2.5, 2.5);
  } else if (t === 'water') {
    cx.strokeStyle = 'rgba(255,255,255,.16)';
    cx.lineWidth = 1.5;
    for (const [dx, dy] of [
      [-8, -5],
      [6, 7],
    ]) {
      cx.beginPath();
      cx.moveTo(px + dx - 6, py + dy);
      cx.quadraticCurveTo(px + dx - 3, py + dy - 3, px + dx, py + dy);
      cx.quadraticCurveTo(px + dx + 3, py + dy + 3, px + dx + 6, py + dy);
      cx.stroke();
    }
  } else if (t === 'grass' || t === 'plains') {
    cx.strokeStyle = t === 'grass' ? '#5a9442' : '#9c9d4a';
    cx.lineWidth = 1.5;
    for (const [dx, dy] of [
      [-8, -2],
      [6, 6],
      [4, -9],
    ]) {
      cx.beginPath();
      cx.moveTo(px + dx, py + dy);
      cx.lineTo(px + dx + 2, py + dy - 5);
      cx.moveTo(px + dx + 3, py + dy);
      cx.lineTo(px + dx + 5, py + dy - 4);
      cx.stroke();
    }
  }
}
export function rr(x, y, w, h, r) {
  cx.beginPath();
  cx.moveTo(x + r, y);
  cx.arcTo(x + w, y, x + w, y + h, r);
  cx.arcTo(x + w, y + h, x, y + h, r);
  cx.arcTo(x, y + h, x, y, r);
  cx.arcTo(x, y, x + w, y, r);
  cx.closePath();
}
export function hpBar(x, y, w, v) {
  cx.fillStyle = 'rgba(0,0,0,.7)';
  cx.fillRect(x - w / 2, y, w, 4);
  cx.fillStyle = v > 60 ? '#6fd08c' : v > 30 ? '#f0c75e' : '#ff5a5f';
  cx.fillRect(x - w / 2, y, (w * Math.max(0, v)) / 100, 4);
}
function drawStackBack(u, px, py, small) {
  const c = civ(u.civ),
    r = small ? R * 0.36 : R * 0.5,
    x = px + (small ? R * 0.44 : 0),
    y = py + (small ? -R * 0.42 : 0);
  for (const k of [2, 1]) {
    cx.beginPath();
    cx.arc(x + k * 3.5, y - k * 3.5, r, 0, 7);
    cx.fillStyle = c.rebel ? '#3a3a3a' : c.color;
    cx.fill();
    cx.lineWidth = 1.5;
    cx.strokeStyle = 'rgba(10,20,24,.85)';
    cx.stroke();
  }
}
function stackBadge(n, px, py, small) {
  const r = small ? R * 0.36 : R * 0.5,
    x = px + (small ? R * 0.44 : 0) + r * 0.85,
    y = py + (small ? -R * 0.42 : 0) + r * 0.55;
  cx.beginPath();
  cx.arc(x, y, 7.5, 0, 7);
  cx.fillStyle = '#fff';
  cx.fill();
  cx.lineWidth = 1.5;
  cx.strokeStyle = '#0a1418';
  cx.stroke();
  cx.fillStyle = '#0a1418';
  cx.font = '700 10px Rubik,sans-serif';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillText(n, x, y + 0.5);
}
export function drawUnit(u, px, py, small) {
  const c = civ(u.civ),
    r = small ? R * 0.36 : R * 0.5,
    x = px + (small ? R * 0.44 : 0),
    y = py + (small ? -R * 0.42 : 0);
  // Kreis in Reichsfarbe mit Silhouette der Einheit
  const col = c.rebel ? '#3a3a3a' : c.color,
    tx = c.rebel ? '#fff' : c.tx;
  cx.beginPath();
  cx.arc(x, y + 2, r, 0, 7);
  cx.fillStyle = 'rgba(0,0,0,.35)';
  cx.fill();
  cx.beginPath();
  cx.arc(x, y, r, 0, 7);
  cx.fillStyle = col;
  cx.fill();
  cx.save();
  cx.clip();
  // Händler auf dem Wasser reisen per Schiff
  const ip = iconPath(UN[u.type].trade && G.tiles[u.i].t === 'water' ? 'cog' : u.type);
  if (ip) {
    cx.translate(x - r, y - r);
    cx.scale(r / 50, r / 50);
    cx.fillStyle = tx;
    cx.fill(ip);
  } else if (ICON[u.type]) {
    // Einheiten ohne Silhouette: Strichsymbol (Raster 24)
    const k = (r * 1.25) / 24;
    cx.translate(x - 12 * k, y - 12 * k);
    cx.scale(k, k);
    cx.strokeStyle = tx;
    cx.lineWidth = 2.2;
    cx.lineCap = 'round';
    cx.lineJoin = 'round';
    cx.stroke(IP['i:' + u.type] || (IP['i:' + u.type] = new Path2D(ICON[u.type])));
  }
  cx.restore();
  cx.beginPath();
  cx.arc(x, y, r, 0, 7);
  cx.lineWidth = c.rebel ? 2.5 : 2;
  cx.strokeStyle = c.rebel ? '#ff4d4d' : 'rgba(10,20,24,.85)';
  cx.stroke();
  if (u.work) {
    cx.fillStyle = '#b08a5a';
    cx.fillRect(x + r - 5, y - r - 1, 8, 8);
  }
  if (u.sleep || (u.auto && UN[u.type].wk && !u.work)) {
    cx.fillStyle = '#fff';
    cx.font = '700 10px Rubik,sans-serif';
    cx.textAlign = 'center';
    cx.fillText(u.sleep ? 'zz' : 'A', x + r + 2, y - r + 1);
  }
  {
    const cg = G.units.filter((z) => z.ship === u.id).length;
    if (cg) {
      cx.fillStyle = '#ffd54a';
      cx.beginPath();
      cx.arc(x - r, y - r + 2, 6, 0, 7);
      cx.fill();
      cx.fillStyle = '#1b0b06';
      cx.font = '700 9px Rubik,sans-serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText(cg, x - r, y - r + 2.5);
    }
  }
  if (u.fort) {
    cx.strokeStyle = '#fff';
    cx.lineWidth = 1.5;
    cx.beginPath();
    cx.arc(x, y, r + 3, Math.PI * 1.15, Math.PI * 1.85);
    cx.stroke();
  }
  if (u.hp < 100) hpBar(x, y + r + 3, r * 1.8, u.hp);
}
// Ruine: zwei Säulenstümpfe mit Sturz – lohnt sich zu erkunden
function drawRuin(x, y) {
  cx.save();
  cx.translate(x, y);
  cx.scale(1.5, 1.5);
  x = 0;
  y = 0;
  cx.fillStyle = 'rgba(0,0,0,.35)';
  cx.beginPath();
  cx.ellipse(x, y + 1, 10, 3, 0, 0, 7);
  cx.fill();
  cx.fillStyle = '#e3d5ad';
  cx.strokeStyle = '#3b2f1e';
  cx.lineWidth = 1.3;
  cx.lineJoin = 'round';
  cx.beginPath();
  cx.rect(x - 9, y - 2.5, 18, 3);
  cx.rect(x - 7, y - 14, 4, 11.5);
  cx.moveTo(x + 3, y - 2.5);
  cx.lineTo(x + 3, y - 9);
  cx.lineTo(x + 5, y - 7.5);
  cx.lineTo(x + 7, y - 10);
  cx.lineTo(x + 7, y - 2.5);
  cx.closePath();
  cx.rect(x - 9.5, y - 17, 10, 3);
  cx.fill();
  cx.stroke();
  cx.restore();
}
export function draw() {
  if (!G || !cw) return;
  const v = visible();
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx.fillStyle = '#071418';
  cx.fillRect(0, 0, cw, ch);
  const z = view.z * dpr;
  cx.setTransform(z, 0, 0, z, -view.x * z, -view.y * z);
  G.tiles.forEach((T, i) => {
    if (!G.seen[i]) return;
    const [px, py] = hxy(i);
    hexPath(px, py, R + 0.6);
    cx.fillStyle = tint(TER[T.t].c, 0.94 + th(i) * 0.12);
    cx.fill();
    // flaches Wasser an der Küste etwas heller
    if (T.t === 'water' && nbrs(i).some((j) => G.tiles[j].t !== 'water')) {
      hexPath(px, py, R + 0.6);
      cx.fillStyle = 'rgba(150,215,235,.22)';
      cx.fill();
    }
    deco(T.t, px, py, i);
    if (T.own >= 0) {
      hexPath(px, py, R);
      cx.fillStyle = civ(T.own).color + '22';
      cx.fill();
    }
  });
  // Küstenlinie: Sandsaum an Land-Wasser-Kanten
  cx.lineCap = 'round';
  cx.strokeStyle = '#e4d49c';
  cx.lineWidth = 3;
  cx.beginPath();
  G.tiles.forEach((T, i) => {
    if (!G.seen[i] || T.t === 'water') return;
    const [px, py] = hxy(i);
    for (let k = 0; k < 6; k++) {
      const j = dirN(i, k);
      if (j < 0 || G.tiles[j].t !== 'water') continue;
      const [a, b] = EDGE[k],
        p1 = crn(px, py, R - 1, a),
        p2 = crn(px, py, R - 1, b);
      cx.moveTo(p1[0], p1[1]);
      cx.lineTo(p2[0], p2[1]);
    }
  });
  cx.stroke();
  const rivers = riverSegments(G.tiles).filter((r) => G.seen[r.i]);
  drawRivers(cx, rivers);
  G.tiles.forEach((T, i) => {
    if (!G.seen[i] || !isRoad(i)) return;
    const [px, py] = hxy(i);
    let any = false;
    for (let k = 0; k < 6; k++) {
      const j = dirN(i, k);
      if (j < 0 || !G.seen[j] || !isRoad(j)) continue;
      any = true;
      if (j < i) continue;
      const [qx, qy] = hxy(j);
      for (const [w, c] of [
        [6, '#5e4027'],
        [2.2, '#c39a64'],
      ]) {
        cx.strokeStyle = c;
        cx.lineWidth = w;
        cx.beginPath();
        cx.moveTo(px, py);
        cx.lineTo(qx, qy);
        cx.stroke();
      }
    }
    if (!any && T.road) {
      cx.fillStyle = '#8a6a40';
      cx.beginPath();
      cx.arc(px, py, 5, 0, 7);
      cx.fill();
    }
  });
  cx.lineCap = 'butt';
  // Ressourcen und Ruinen erst jetzt, damit kein Fluss sie verdeckt
  G.tiles.forEach((T, i) => {
    if (!G.seen[i]) return;
    const [px, py] = hxy(i);
    if (T.r && resVis(T.r, 0)) {
      const rs = RES[T.r],
        x = px + R * 0.42,
        y = py + R * 0.4;
      // Abzeichen in der Farbe der Ressource mit Symbol; Luxusgüter mit goldenem, strategische mit weißem Rand
      cx.fillStyle = rs.c;
      cx.beginPath();
      cx.arc(x, y, 8, 0, 7);
      cx.fill();
      cx.strokeStyle = rs.lux ? '#ffe08a' : rs.strat ? '#ffffff' : 'rgba(0,0,0,.6)';
      cx.lineWidth = rs.lux || rs.strat ? 2 : 1.5;
      cx.stroke();
      if (T.imp) {
        cx.fillStyle = '#fff';
        cx.fillRect(x - 7, y + 10, 14, 2.5);
      }
      const ic = riconPath(T.r);
      if (ic) {
        cx.save();
        cx.translate(x - 6, y - 6);
        cx.scale(0.5, 0.5);
        cx.fillStyle = rs.strat && T.r !== 'horses' ? '#fff' : '#111';
        cx.fill(ic);
        cx.restore();
      }
    }
    if (T.ruin) drawRuin(px - R * 0.12, py + R * 0.45);
  });
  G.tiles.forEach((T, i) => {
    if (!G.seen[i] || T.own < 0) return;
    const [px, py] = hxy(i);
    cx.strokeStyle = civ(T.own).color;
    cx.lineWidth = 3;
    cx.beginPath();
    for (let k = 0; k < 6; k++) {
      const j = dirN(i, k);
      if (j >= 0 && G.tiles[j].own === T.own) continue;
      const [a, b] = EDGE[k],
        p1 = crn(px, py, R - 2, a),
        p2 = crn(px, py, R - 2, b);
      cx.moveTo(p1[0], p1[1]);
      cx.lineTo(p2[0], p2[1]);
    }
    cx.stroke();
  });
  G.tiles.forEach((T, i) => {
    if (G.seen[i] && !v[i]) {
      const [px, py] = hxy(i);
      hexPath(px, py, R + 0.6);
      cx.fillStyle = 'rgba(4,12,15,.45)';
      cx.fill();
    }
  });
  if (hl && sel) {
    for (const i of hl.mv) {
      const [px, py] = hxy(i);
      hexPath(px, py, R - 3);
      cx.fillStyle = 'rgba(255,255,255,.2)';
      cx.fill();
    }
    for (const i of hl.at) {
      const [px, py] = hxy(i);
      hexPath(px, py, R - 3);
      cx.strokeStyle = '#ff4d4d';
      cx.lineWidth = 3.5;
      cx.stroke();
    }
  }
  if (hl && hl.sites)
    hl.sites.forEach((i, n) => {
      const [px, py] = hxy(i);
      hexPath(px, py, R - 4);
      cx.fillStyle = 'rgba(255,213,74,.2)';
      cx.fill();
      cx.setLineDash([6, 4]);
      cx.strokeStyle = '#ffd54a';
      cx.lineWidth = 3;
      cx.stroke();
      cx.setLineDash([]);
      cx.fillStyle = '#ffd54a';
      cx.font = '700 14px Rubik,sans-serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText('★' + (n + 1), px, py - R * 0.42);
    });
  if (sel && sel.goto != null) {
    const p = path(sel, sel.goto);
    if (p) {
      cx.setLineDash([5, 5]);
      cx.strokeStyle = '#fff';
      cx.lineWidth = 2;
      cx.beginPath();
      let [a, b] = hxy(sel.i);
      cx.moveTo(a, b);
      for (const n of p) {
        [a, b] = hxy(n);
        cx.lineTo(a, b);
      }
      cx.stroke();
      cx.setLineDash([]);
    }
  }
  for (const ct of G.cities) {
    if (!G.seen[ct.i]) continue;
    const [px, py] = hxy(ct.i),
      c = civ(ct.civ),
      s = R * 0.62;
    rr(px - s, py - s * 0.75 + 2, s * 2, s * 1.5, 6);
    cx.fillStyle = 'rgba(0,0,0,.35)';
    cx.fill();
    rr(px - s, py - s * 0.75, s * 2, s * 1.5, 6);
    cx.fillStyle = c.color;
    cx.fill();
    cx.lineWidth = ct.blds.walls ? 3.5 : 2;
    cx.strokeStyle = ct.blds.walls ? '#e8e2d0' : 'rgba(10,20,24,.9)';
    cx.stroke();
    if (Object.keys(ct.blds).some((k) => BU[k] && BU[k].w)) {
      cx.fillStyle = '#ffd54a';
      cx.strokeStyle = '#3a2a00';
      cx.lineWidth = 1.5;
      cx.beginPath();
      cx.moveTo(px - s - 5, py - s * 0.75 + 12);
      cx.lineTo(px - s + 3, py - s * 0.75 - 4);
      cx.lineTo(px - s + 11, py - s * 0.75 + 12);
      cx.closePath();
      cx.fill();
      cx.stroke();
    }
    cx.fillStyle = c.tx;
    cx.font = '700 15px Rubik,sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(ct.pop, px, py + 1);
    const nm = (ct.cap ? '★ ' : '') + ct.name;
    cx.font = '600 11px Rubik,sans-serif';
    const tw = cx.measureText(nm).width + 10;
    rr(px - tw / 2, py + R * 0.62, tw, 16, 8);
    cx.fillStyle = 'rgba(6,16,19,.85)';
    cx.fill();
    cx.fillStyle = '#fff';
    cx.fillText(nm, px, py + R * 0.62 + 8.5);
    if (ct.hp < 100) hpBar(px, py - s * 0.75 - 7, s * 2, ct.hp);
  }
  // Pro Feld nur die oberste Einheit zeichnen: die ausgewählte, sonst der Verteidiger; dazu die Stapelgröße
  const stacks = new Map();
  for (const u of G.units) {
    if (!v[u.i] || u.ship != null || u.in != null) continue;
    if (!stacks.has(u.i)) stacks.set(u.i, []);
    stacks.get(u.i).push(u);
  }
  for (const [i, us] of stacks) {
    const top = us.includes(sel) ? sel : defender(i) || us[0];
    const [px, py] = hxy(i);
    const small = !!cityAt(i);
    if (us.length > 1) drawStackBack(top, px, py, small);
    drawUnit(top, px, py, small);
    if (us.length > 1) stackBadge(us.length, px, py, small);
  }
  // eigene Spione in fremden Städten: kleines Abzeichen an der Stadt
  for (const u of G.units) {
    if (u.civ !== 0 || u.in == null || !v[u.i]) continue;
    const [px, py] = hxy(u.i),
      x = px - R * 0.5,
      y = py - R * 0.45,
      r = R * 0.26;
    cx.beginPath();
    cx.arc(x, y, r, 0, 7);
    cx.fillStyle = '#10242a';
    cx.fill();
    cx.lineWidth = 2;
    cx.strokeStyle = civ(0).color;
    cx.stroke();
    const ip = iconPath('spy');
    if (ip) {
      cx.save();
      cx.translate(x - r, y - r);
      cx.scale(r / 50, r / 50);
      cx.fillStyle = '#fff';
      cx.fill(ip);
      cx.restore();
    }
  }
  if (hl && hl.prob)
    for (const [i, w] of hl.prob) {
      const [px, py] = hxy(i),
        t = Math.round(w * 100) + ' %';
      cx.font = '700 12px Rubik,sans-serif';
      const tw = cx.measureText(t).width + 12;
      rr(px - tw / 2, py - R - 4, tw, 18, 9);
      cx.fillStyle = w >= 0.7 ? '#2f8f52' : w >= 0.4 ? '#9a7410' : '#b3343a';
      cx.fill();
      cx.strokeStyle = 'rgba(0,0,0,.5)';
      cx.lineWidth = 1;
      cx.stroke();
      cx.fillStyle = '#fff';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText(t, px, py - R + 5.5);
    }
  if (sel) {
    const [px, py] = hxy(sel.i);
    const sm = !!cityAt(sel.i);
    cx.beginPath();
    cx.arc(px + (sm ? R * 0.44 : 0), py + (sm ? -R * 0.42 : 0), (sm ? R * 0.36 : R * 0.5) + 5, 0, 7);
    cx.strokeStyle = '#fff';
    cx.lineWidth = 2.5;
    cx.stroke();
  }
  if (anims.length) {
    drawAnims();
    if (!animRun) requestAnimationFrame(animLoop);
  }
  placeGlow();
  shimmer = rivers.filter((r) => v[r.i]);
  drawShimmerLayer();
}
// Glitzern auf eigener Ebene über der Karte, damit diese nicht ständig neu gezeichnet werden muss.
// Städte, Einheiten und Abzeichen werden ausgespart.
let shimmer = [];
function drawShimmerLayer() {
  const el = $('#shimmer');
  if (!el || RM || !G) return;
  if (el.width !== cv.width || el.height !== cv.height) {
    el.width = cv.width;
    el.height = cv.height;
  }
  const g = el.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, el.width, el.height);
  const z = view.z * dpr;
  g.setTransform(z, 0, 0, z, -view.x * z, -view.y * z);
  const x0 = view.x - R,
    y0 = view.y - R,
    x1 = view.x + cw / view.z + R,
    y1 = view.y + ch / view.z + R;
  const inView = shimmer.filter((r) => {
    const [x, y] = hxy(r.i);
    return x > x0 && x < x1 && y > y0 && y < y1;
  });
  if (!inView.length) return;
  drawShimmer(g, inView, performance.now() / 1000);
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000';
  const hole = (x, y, r) => {
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };
  for (const ct of G.cities) {
    const [px, py] = hxy(ct.i);
    hole(px, py, R * 0.8);
    g.fillRect(px - R, py + R * 0.6, R * 2, 18);
  }
  for (const u of G.units) hole(...hxy(u.i), R * 0.55);
  G.tiles.forEach((T, i) => {
    const [px, py] = hxy(i);
    if (T.r && resVis(T.r, 0)) hole(px + R * 0.42, py + R * 0.4, 10);
    if (T.ruin) hole(px - R * 0.12, py + R * 0.2, 16);
  });
  g.globalCompositeOperation = 'source-over';
}
setInterval(() => {
  if (shimmer.length && !document.hidden && $('#start')?.hidden) drawShimmerLayer();
}, 90);
