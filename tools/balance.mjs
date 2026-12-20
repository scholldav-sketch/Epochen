// Balance-Simulation: KI-gegen-KI-Partien mit Kennzahlen je Reich.
// Aufruf: node tools/balance.mjs <anzahl> <startSeed> <ausgabe.jsonl> [diff] [speed]
import { writeFileSync, appendFileSync } from 'node:fs';
import { G, citiesOf } from '../src/state.js';
import { createGame, runTurn } from '../src/rules/turn.js';
import { score } from '../src/rules/economy.js';
import { PEOPLE_KEYS } from '../src/data.js';
import { eventView, iniView, resolveOffer } from '../src/rules/events.js';
// PLAYER=1: Platz 0 wird von der KI gespielt, bekommt aber die Spielerwerte des Schwierigkeitsgrads
// (kein KI-Produktions-/Forschungsfaktor, Zufriedenheitsbonus des Spielers)
const PLAYER = process.env.PLAYER === '1';

const [N = 10, seed0 = 1, out = 'bal.jsonl', diffArg, speedArg] = process.argv.slice(2);
writeFileSync(out, '');
// eigener Zufallsgenerator, damit Läufe reproduzierbar sind
let s = +seed0;
Math.random = () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const TYPES = ['cont', 'isl', 'pan'];
for (let g = 0; g < +N; g++) {
  const t0 = Date.now();
  const gi = +seed0 * 1000 + g;
  // Völker reihum verteilen, damit jedes gleich oft und auf jedem Platz vorkommt
  const order = [...PEOPLE_KEYS].sort(() => Math.random() - 0.5).slice(0, 4);
  const mo = { size: 1, type: TYPES[g % 3] };
  const diff = diffArg != null ? +diffArg : 1,
    speed = speedArg != null ? +speedArg : 1;
  createGame(3, diff, speed, order[0], order.slice(1), mo);
  G.civs[0].ai = true; // Spielerplatz ebenfalls von der KI gespielt
  if (PLAYER) G.civs[0].simPlayer = true;
  // Die KI-Civs sehen die ganze Karte; damit Platz 0 vergleichbar ist, wird auch für ihn alles aufgedeckt
  G.seen = G.tiles.map(() => 1);
  const civs = G.civs.filter((c) => !c.rebel);
  const st = civs.map((c) => ({
    id: c.id,
    people: c.people,
    snap: {},
    warTurns: 0,
    wars: 0,
    capt: 0,
    lost: 0,
    deadAt: null,
    peakCities: 0,
  }));
  let prevOwner = new Map(),
    prevWar = new Map(),
    winner = null,
    how = null,
    rebelsMax = 0;
  const limit = 2000;
  for (let t = 0; t < limit; t++) {
    runTurn();
    // Ereignisse und Herrscher-Initiativen für Platz 0 zufällig beantworten
    for (const o of G.offers || [])
      if (o.type === 'event' || o.type === 'ini') {
        const v = o.type === 'event' ? eventView(o) : iniView(o);
        const ok = v.opts.map((x, k) => [x, k]).filter(([x]) => !x.dis);
        if (ok.length) resolveOffer(o, ok[Math.floor(Math.random() * ok.length)][1]);
      }
    G.offers = [];
    if (G.over) {
      if (G.over.how && G.over.how !== 'punkte' && G.over.cid != null) {
        winner = G.over.cid;
        how = G.over.how;
        break;
      }
      if (G.over.how === 'punkte') {
        const best = civs.filter((c) => c.alive).sort((a, b) => score(b) - score(a))[0];
        winner = best.id;
        how = 'punkte';
        break;
      }
      G.over = null; // Untergang des Spielerplatzes oder Eroberung: selbst auswerten
    }
    for (const x of st) {
      const c = G.civs[x.id];
      if (!c.alive && x.deadAt == null) x.deadAt = G.turn;
      if (c.war) x.warTurns++;
      x.peakCities = Math.max(x.peakCities, citiesOf(c.id).length);
      for (const T of [50, 100, 150, 200, 300]) if (G.turn === T) x.snap[T] = snap(c);
    }
    for (const ct of G.cities) {
      const p = prevOwner.get(ct.id);
      if (p != null && p !== ct.civ) {
        const a = st.find((x) => x.id === ct.civ),
          b = st.find((x) => x.id === p);
        if (a) a.capt++;
        if (b) b.lost++;
      }
    }
    prevOwner = new Map(G.cities.map((c) => [c.id, c.civ]));
    for (const k in G.dip) {
      const d = G.dip[k],
        was = prevWar.get(k);
      if (d.war && !was) {
        const [a, b] = k.split('-').map(Number);
        for (const x of st) if (x.id === a || x.id === b) x.wars++;
      }
      prevWar.set(k, !!d.war);
    }
    rebelsMax = Math.max(rebelsMax, G.units.filter((u) => u.civ === G.reb).length);
    const alive = civs.filter((c) => c.alive);
    if (alive.length === 1) {
      winner = alive[0].id;
      how = 'eroberung';
      break;
    }
  }
  const res = {
    g: gi,
    map: mo.type,
    diff,
    speed,
    player: PLAYER,
    turns: G.turn,
    winner: winner != null ? G.civs[winner].people : null,
    how,
    rebelsMax,
    ms: Date.now() - t0,
    civs: st.map((x) => {
      const c = G.civs[x.id];
      return { ...x, slot: x.id, end: snap(c), alive: c.alive, score: score(c) };
    }),
  };
  appendFileSync(out, JSON.stringify(res) + '\n');
  console.log(`${gi} ${mo.type} T${G.turn} ${res.winner} ${how} ${res.ms}ms`);
}
function snap(c) {
  const cs = citiesOf(c.id);
  return {
    cities: cs.length,
    pop: cs.reduce((a, b) => a + b.pop, 0),
    techs: Object.keys(c.techs || {}).length,
    gold: Math.round(c.gold || 0),
    wonders: Object.values(G.wonders || {}).filter((v) => cs.some((ct) => ct.id === v)).length,
    units: G.units.filter((u) => u.civ === c.id).length,
    score: score(c),
    trees: Object.keys(c.fin || {}).length,
    cultT: Math.round(c.cultT || 0),
    caps: G.cities.filter((x) => x.ocap && x.civ === c.id).length,
    pols: Object.keys(c.pol || {}).length,
  };
}
