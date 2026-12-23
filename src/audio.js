// Synthetische Klänge: ein kleiner Synthesizer mit Instrumentenfarben (Leier, Glocke, Trommel,
// Metall, Chor, Flöte, Marimba, Menge) und einem erzeugten Hallraum. Keine Audiodateien.

export let actx = null;
export let sndOn = true;
let sndVol = 1;
let M = null,
  REV = null;
const last = {};

function init() {
  actx = new (window.AudioContext || window.webkitAudioContext)();
  const comp = actx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  comp.connect(actx.destination);
  M = actx.createGain();
  M.gain.value = 0.85 * sndVol;
  M.connect(comp);
  // Hallraum aus abklingendem Rauschen
  const len = actx.sampleRate * 2.4,
    ir = actx.createBuffer(2, len, actx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  const cv = actx.createConvolver();
  cv.buffer = ir;
  REV = actx.createGain();
  REV.gain.value = 0.35;
  REV.connect(cv).connect(comp);
}
const A = () => actx;
function out(node, wet) {
  node.connect(M);
  if (wet) {
    const s = A().createGain();
    s.gain.value = wet;
    node.connect(s).connect(REV);
  }
}
function env(g, t, a, d, v) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
const NB = {};
function noiseBuf(d) {
  const k = Math.round(d * 100);
  if (NB[k]) return NB[k];
  const b = A().createBuffer(1, Math.max(1, Math.floor(A().sampleRate * d)), A().sampleRate),
    x = b.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
  return (NB[k] = b);
}
const N = (n) => 440 * Math.pow(2, (n - 69) / 12);

// gezupfte Saite (Karplus-Strong)
function pluck(f, t, v = 0.3, wet = 0.4, dur = 1.6) {
  const sr = A().sampleRate,
    n = Math.round(sr / f),
    L = Math.floor(sr * dur),
    b = A().createBuffer(1, L, sr),
    x = b.getChannelData(0);
  for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
  for (let i = n; i < L; i++) x[i] = 0.497 * (x[i - n] + x[i - n + 1]);
  const s = A().createBufferSource(),
    g = A().createGain(),
    lp = A().createBiquadFilter();
  lp.frequency.value = 3200;
  s.buffer = b;
  g.gain.value = v;
  s.connect(lp).connect(g);
  out(g, wet);
  s.start(t);
}
// Glocke / Gong (Frequenzmodulation)
function bell(f, t, v = 0.18, d = 1.8, ratio = 3.5, idx = 2.2, wet = 0.5) {
  const c = A().createOscillator(),
    m = A().createOscillator(),
    mg = A().createGain(),
    g = A().createGain();
  c.frequency.value = f;
  m.frequency.value = f * ratio;
  mg.gain.setValueAtTime(f * idx, t);
  mg.gain.exponentialRampToValueAtTime(f * 0.05, t + d);
  m.connect(mg).connect(c.frequency);
  c.connect(g);
  env(g, t, 0.004, d, v);
  out(g, wet);
  c.start(t);
  m.start(t);
  c.stop(t + d + 0.1);
  m.stop(t + d + 0.1);
}
// Trommel mit Tonhöhenfall und Fellgeräusch
function drum(f, t, v = 0.7, d = 0.5, wet = 0.25) {
  const o = A().createOscillator(),
    g = A().createGain();
  o.frequency.setValueAtTime(f * 2.2, t);
  o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
  o.connect(g);
  env(g, t, 0.002, d, v);
  out(g, wet);
  o.start(t);
  o.stop(t + d + 0.05);
  const n = A().createBufferSource(),
    bp = A().createBiquadFilter(),
    ng = A().createGain();
  n.buffer = noiseBuf(0.15);
  bp.type = 'bandpass';
  bp.frequency.value = 900;
  n.connect(bp).connect(ng);
  env(ng, t, 0.001, 0.08, v * 0.35);
  out(ng, wet);
  n.start(t);
}
// klirrendes Metall (Klingen)
function metal(t, v = 0.25, wet = 0.3) {
  [2310, 3170, 4730, 5920, 7300].forEach((f, i) => {
    const o = A().createOscillator(),
      g = A().createGain();
    o.type = 'square';
    o.frequency.value = f * (0.98 + Math.random() * 0.04);
    o.connect(g);
    env(g, t, 0.001, 0.35 + i * 0.05, v * 0.08);
    out(g, wet);
    o.start(t);
    o.stop(t + 0.8);
  });
  const n = A().createBufferSource(),
    hp = A().createBiquadFilter(),
    ng = A().createGain();
  n.buffer = noiseBuf(0.3);
  hp.type = 'highpass';
  hp.frequency.value = 3000;
  n.connect(hp).connect(ng);
  env(ng, t, 0.001, 0.18, v);
  out(ng, wet);
  n.start(t);
}
// Luftzug (Schwerthieb, Glitzern)
function swish(t, d = 0.35, v = 0.25, from = 400, to = 3000) {
  const n = A().createBufferSource(),
    bp = A().createBiquadFilter(),
    g = A().createGain();
  n.buffer = noiseBuf(d + 0.1);
  bp.type = 'bandpass';
  bp.Q.value = 1.5;
  bp.frequency.setValueAtTime(from, t);
  bp.frequency.exponentialRampToValueAtTime(to, t + d);
  n.connect(bp).connect(g);
  env(g, t, d * 0.6, d * 0.5, v);
  out(g, 0.3);
  n.start(t);
}
// weiche Klangfläche
function pad(fs, t, d = 1.6, v = 0.06, wet = 0.6) {
  fs.forEach((f) =>
    [-9, 9].forEach((dt) => {
      const o = A().createOscillator(),
        g = A().createGain(),
        lp = A().createBiquadFilter();
      o.type = 'sawtooth';
      o.detune.value = dt;
      o.frequency.value = f;
      lp.frequency.value = f * 3;
      o.connect(lp).connect(g);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + d * 0.4);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      out(g, wet);
      o.start(t);
      o.stop(t + d + 0.1);
    }),
  );
}
// Chor (Vokalformanten)
function choir(fs, t, d = 2, v = 0.05, wet = 0.7) {
  fs.forEach((f) =>
    [-6, 6].forEach((dt) => {
      const o = A().createOscillator(),
        g = A().createGain(),
        s = A().createGain();
      o.type = 'sawtooth';
      o.detune.value = dt;
      o.frequency.value = f;
      for (const [fr, q] of [
        [700, 5],
        [1150, 6],
      ]) {
        const bp = A().createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = fr;
        bp.Q.value = q;
        o.connect(bp).connect(s);
      }
      s.connect(g);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + d * 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      out(g, wet);
      o.start(t);
      o.stop(t + d + 0.1);
    }),
  );
}
// Flöte mit Vibrato und Atem
function flute(f, t, d = 0.5, v = 0.12) {
  const o = A().createOscillator(),
    l = A().createOscillator(),
    lg = A().createGain(),
    g = A().createGain();
  o.type = 'sine';
  o.frequency.value = f;
  l.frequency.value = 5.5;
  lg.gain.value = f * 0.012;
  l.connect(lg).connect(o.frequency);
  o.connect(g);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + 0.06);
  g.gain.setValueAtTime(v, t + d * 0.75);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  out(g, 0.5);
  o.start(t);
  l.start(t);
  o.stop(t + d + 0.05);
  l.stop(t + d + 0.05);
  const n = A().createBufferSource(),
    bp = A().createBiquadFilter(),
    ng = A().createGain();
  n.buffer = noiseBuf(d);
  bp.type = 'bandpass';
  bp.frequency.value = f * 2;
  bp.Q.value = 4;
  n.connect(bp).connect(ng);
  env(ng, t, 0.03, d * 0.6, v * 0.25);
  out(ng, 0.4);
  n.start(t);
}
function marimba(f, t, v = 0.3) {
  [1, 3.9].forEach((r, i) => {
    const o = A().createOscillator(),
      g = A().createGain();
    o.frequency.value = f * r;
    o.connect(g);
    env(g, t, 0.002, i ? 0.12 : 0.45, v * (i ? 0.25 : 1));
    out(g, 0.3);
    o.start(t);
    o.stop(t + 0.5);
  });
}
// Menge: murmelnd oder jubelnd
function crowd(t, d = 1.2, v = 0.12, cheer = 0) {
  for (let k = 0; k < 5; k++) {
    const n = A().createBufferSource(),
      bp = A().createBiquadFilter(),
      g = A().createGain(),
      l = A().createOscillator(),
      lg = A().createGain();
    n.buffer = noiseBuf(d + 0.2);
    bp.type = 'bandpass';
    bp.Q.value = 6;
    bp.frequency.value = (cheer ? 700 : 350) + Math.random() * (cheer ? 900 : 400);
    l.frequency.value = 3 + Math.random() * 6;
    lg.gain.value = v * 0.6;
    l.connect(lg).connect(g.gain);
    n.connect(bp).connect(g);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + d * (cheer ? 0.15 : 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    out(g, 0.4);
    n.start(t);
    l.start(t);
    l.stop(t + d);
  }
}

const SOUNDS = {
  click: (t) => drum(N(84), t, 0.18, 0.05, 0.05),
  turn: (t) => {
    bell(N(45), t, 0.22, 2.2, 1.41, 1.4, 0.6);
    bell(N(57), t + 0.02, 0.08, 1.6, 2.76, 1, 0.6);
  },
  found: (t) => {
    drum(N(36), t, 0.8, 0.6);
    [48, 55, 60, 64].forEach((n, i) => pluck(N(n), t + 0.12 + i * 0.09, 0.35));
  },
  fight: (t) => {
    swish(t, 0.12, 0.2, 800, 4000);
    metal(t + 0.11, 0.28);
    drum(N(40), t + 0.12, 0.35, 0.25);
    metal(t + 0.32, 0.18);
  },
  war: (t) => {
    for (let i = 0; i < 6; i++) drum(N(40), t + i * 0.07, 0.35, 0.2);
    metal(t + 0.45, 0.3);
    metal(t + 0.6, 0.22);
    crowd(t + 0.55, 1.1, 0.13, 1);
    drum(N(33), t + 0.5, 0.9, 0.8);
  },
  wonder: (t) => {
    pad([N(48), N(55), N(64), N(67)], t, 2.6, 0.035, 0.7);
    [72, 76, 79, 84].forEach((n, i) => bell(N(n), t + 0.6 + i * 0.16, 0.07, 1.8, 3.5, 1.2, 0.6));
  },
  tech: (t) => {
    bell(N(81), t, 0.1, 1.2, 2, 1.5, 0.5);
    bell(N(88), t + 0.12, 0.09, 1.5, 2, 1.5, 0.5);
    swish(t + 0.05, 0.4, 0.05, 2000, 8000);
  },
  win: (t) => {
    [48, 55, 60, 64, 67, 72, 76, 79, 84].forEach((n, i) => pluck(N(n), t + i * 0.07, 0.25, 0.6, 2));
    crowd(t + 0.6, 1.8, 0.12, 1);
    bell(N(84), t + 0.7, 0.07, 2, 3.5, 1, 0.7);
  },
  lose: (t) => {
    choir([N(45), N(48), N(52)], t, 3, 0.05);
    drum(N(31), t + 0.1, 0.8, 1, 0.6);
  },
  capture: (t) => {
    drum(N(38), t, 0.8, 0.5);
    metal(t + 0.12, 0.22);
    crowd(t + 0.25, 1.4, 0.11, 1);
    [60, 64, 67].forEach((n, i) => pluck(N(n), t + 0.3 + i * 0.08, 0.25, 0.5));
  },
  cityLost: (t) => {
    bell(N(38), t, 0.22, 2.6, 1.41, 1.6, 0.7);
    [63, 60, 56, 51].forEach((n, i) => pluck(N(n), t + 0.3 + i * 0.22, 0.25, 0.6, 2));
  },
  built: (t) => {
    bell(N(84), t, 0.1, 0.4, 1.47, 3, 0.2);
    drum(N(60), t, 0.2, 0.08, 0.1);
    bell(N(84), t + 0.16, 0.08, 0.5, 1.47, 3, 0.2);
  },
  grow: (t) => {
    marimba(N(72), t);
    marimba(N(76), t + 0.1);
    marimba(N(79), t + 0.2);
  },
  unrest: (t) => {
    crowd(t, 1.6, 0.13);
    drum(N(33), t + 0.5, 0.5, 0.6);
    pad([N(37), N(38)], t + 0.4, 1.2, 0.04, 0.4);
  },
  peace: (t) => {
    pad([N(53), N(57), N(60)], t, 2.4, 0.03, 0.7);
    [
      [72, 0.35],
      [74, 0.35],
      [77, 0.9],
    ].forEach(([n, d], i) => flute(N(n), t + 0.25 + i * 0.33, d, 0.11));
  },
  trade: (t) => {
    for (let i = 0; i < 6; i++)
      bell(2400 + Math.random() * 1800, t + i * 0.06 + Math.random() * 0.03, 0.05, 0.35, 2.7, 1.8, 0.25);
  },
  audience: (t) => {
    [55, 59, 62, 67, 71, 74, 79].forEach((n, i) => pluck(N(n), t + i * 0.06, 0.22, 0.7, 2.2));
    pad([N(43), N(50)], t, 2, 0.025, 0.7);
  },
};

export function snd(k) {
  if (!sndOn || !SOUNDS[k]) return;
  try {
    if (!actx) init();
    if (actx.state === 'suspended') actx.resume();
    // derselbe Ton nicht mehrfach kurz hintereinander (z. B. mehrere Städte am Rundenende)
    const now = actx.currentTime;
    if (last[k] != null && now - last[k] < 0.4) return;
    last[k] = now;
    SOUNDS[k](now + 0.02);
  } catch (e) {}
}
export function setSndOn(v) {
  return (sndOn = v);
}
// Lautstärke der Klänge 0–1; 0 schaltet sie aus
export function sndVolume() {
  return sndVol;
}
export function setSndVol(v) {
  sndVol = Math.max(0, Math.min(1, v));
  sndOn = sndVol > 0;
  if (M) M.gain.value = 0.85 * sndVol;
}

// ---------- Musik: Titelstück im Hauptmenü, im Spiel Stücke je Zeitalter ----------
// Die Dateien liegen neben der Seite (public/music) und werden nicht eingebettet.
// Je Zeitalter: a = friedlich (a und c), b = angespannt (wird im Krieg bevorzugt).
const TRACKS = {
  title: 'title',
  // Urzeit: kurze Elemente (Klopfen, Rufe, Summen), dazwischen kurze Pausen
  [-1]: { a: [1, 2, 3, 4, 5, 6].map((n) => `urzeit-${n}`) },
  0: { a: ['antike-a', 'antike-c'], b: ['antike-b'] },
  1: { a: ['mittelalter-a', 'mittelalter-c'], b: ['mittelalter-b'] },
  2: { a: ['renaissance-a', 'renaissance-c'], b: ['renaissance-b'] },
  3: { a: ['industrie-a'], b: ['industrie-b'] },
  4: { a: ['moderne-a'], b: ['moderne-b'] },
};
let mus = null,
  mode = null,
  musVol = 0.5,
  musTimer = null,
  gapTimer = null,
  curKey = null,
  lastKey = null,
  unlocked = false,
  stateFn = () => ({ era: 0, war: false });
const url = (k) => `./music/${k}.mp3`;
function fadeTo(v, ms, done) {
  clearInterval(musTimer);
  if (!mus) return;
  const v0 = mus.volume,
    t0 = performance.now();
  musTimer = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    mus.volume = Math.max(0, Math.min(1, v0 + (v - v0) * k));
    if (k >= 1) {
      clearInterval(musTimer);
      if (done) done();
    }
  }, 40);
}
// Nächstes Stück im Spiel: passendes Zeitalter (sonst das nächstfrühere), im Krieg meist „b“
function pickGame() {
  const { era, war } = stateFn();
  let e = era;
  while (e > 0 && !TRACKS[e]) e--;
  const T = TRACKS[e] || TRACKS[0];
  const useB = T.b && T.b.length && (war ? Math.random() < 0.75 : Math.random() < 0.3);
  let pool = (useB ? T.b : T.a) || T.a;
  if (pool.length > 1) pool = pool.filter((k) => k !== lastKey);
  else if (pool[0] === lastKey && T.a && T.b) pool = useB ? T.a : T.b;
  return pool[Math.floor(Math.random() * pool.length)];
}
function play(k, loop) {
  try {
    if (!mus) {
      mus = new Audio();
      mus.preload = 'auto';
      mus.addEventListener('ended', () => {
        if (mode !== 'game') return;
        clearTimeout(gapTimer);
        // Pause zwischen den Stücken; in der Urzeit kürzer, weil die Elemente nur Sekunden dauern
        const [min, span] = stateFn().era < 0 ? [3000, 7000] : [15000, 25000];
        gapTimer = setTimeout(() => mode === 'game' && play(pickGame(), false), min + Math.random() * span);
      });
    }
    clearTimeout(gapTimer);
    if (curKey !== k) {
      mus.src = url(k);
      curKey = k;
    }
    lastKey = k;
    mus.loop = loop;
    // Urzeit-Elemente nicht einblenden, sonst verschwindet der erste Schlag
    const clip = k.startsWith('urzeit-');
    clearInterval(musTimer);
    mus.volume = clip ? musVol : 0;
    if (clip) mus.currentTime = 0;
    const p = mus.play();
    if (p && p.catch) p.catch(() => {});
    if (!clip) fadeTo(musVol, 1500);
  } catch (e) {}
}
function apply() {
  clearTimeout(gapTimer);
  if (hidden) return;
  if (!unlocked || !mode || musVol <= 0) {
    if (mus && !mus.paused) fadeTo(0, 800, () => mus.pause());
    return;
  }
  const want = mode === 'title' ? TRACKS.title : null;
  if (mode === 'title') {
    if (curKey === want && mus && !mus.paused) return fadeTo(musVol, 600);
    if (mus && !mus.paused) return fadeTo(0, 800, () => play(want, true));
    return play(want, true);
  }
  // Spiel: laufendes Spielstück weiterspielen, sonst neues wählen
  if (mus && !mus.paused && curKey !== TRACKS.title) return fadeTo(musVol, 600);
  if (mus && curKey && curKey !== TRACKS.title && mus.currentTime > 0 && !mus.ended) {
    const p = mus.play();
    if (p && p.catch) p.catch(() => {});
    return fadeTo(musVol, 1200);
  }
  const next = pickGame();
  if (mus && !mus.paused) return fadeTo(0, 1200, () => play(next, false));
  play(next, false);
}
// App im Hintergrund (anderer Tab, Home-Bildschirm, Bildschirm aus): Musik und Klänge anhalten
let hidden = false;
export function musicHidden(h) {
  hidden = h;
  if (h) {
    clearTimeout(gapTimer);
    clearInterval(musTimer);
    if (mus) mus.pause();
    try {
      if (actx && actx.state === 'running') actx.suspend();
    } catch (e) {}
  } else {
    try {
      if (actx && actx.state === 'suspended') actx.resume();
    } catch (e) {}
    apply();
  }
}
// 'title' im Hauptmenü, 'game' im Spiel
export function musicMode(m) {
  if (mode === m) return;
  mode = m;
  apply();
}
// Erst nach einer Berührung erlaubt der Browser Ton
export function musicUnlock() {
  if (unlocked) return;
  unlocked = true;
  apply();
}
export function setMusicState(fn) {
  stateFn = fn;
}
export function musicVol() {
  return musVol;
}
// Lautstärke 0–1; 0 schaltet die Musik aus
export function setMusicVol(v) {
  const was = musVol;
  musVol = Math.max(0, Math.min(1, v));
  if (mus && !mus.paused && musVol > 0) {
    clearInterval(musTimer);
    mus.volume = musVol;
  } else if (was <= 0 !== musVol <= 0) apply();
}
