// Tests: Küstenschiffe, Händler und Spione.
import { describe, it, expect, afterEach } from 'vitest';
import { G, P, civ, setRnd, unitsAt, unitsOf } from '../src/state.js';
import { createGame } from '../src/rules/turn.js';
import { canBuild, canFound, found, mkUnit } from '../src/rules/economy.js';
import { attack, canEnter, landDist, moveUnit } from '../src/rules/units.js';
import { declareWar, dip } from '../src/rules/diplomacy.js';
import {
  catchChance,
  routeCap,
  setRoute,
  spyAct,
  spyActs,
  tradeOptions,
  tradeTurn,
  tradersOf,
} from '../src/rules/agents.js';
import { dist, nbrs } from '../src/hex.js';

afterEach(() => setRnd(null));

function capital(cid) {
  const s = unitsOf(cid).find((u) => u.type === 'settler');
  expect(canFound(s)).toBeNull();
  return found(s);
}
// zweite eigene Stadt in 4–7 Feldern Abstand
function secondCity(cid, a) {
  for (let i = 0; i < G.tiles.length; i++) {
    const d = dist(i, a.i);
    if (d < 4 || d > 7 || G.tiles[i].t === 'water') continue;
    const s = mkUnit(cid, 'settler', i);
    G.units.push(s);
    if (!canFound(s)) return found(s);
    G.units = G.units.filter((x) => x !== s);
  }
  return null;
}
function setup() {
  expect(createGame(1, 1, 1, 'sumer', ['egypt'], { type: 'pan', size: 1 })).toBe(true);
  const a = capital(0),
    b = capital(1);
  G.seen.fill(1);
  dip(0, 1).met = true;
  P().techs.currency = 1;
  return { a, b };
}

describe('Schiffe', () => {
  it('Galeeren bleiben in Küstennähe, die Kogge fährt aufs offene Meer', () => {
    expect(createGame(2, 1, 1, null, [], { type: 'cont', size: 2 })).toBe(true);
    const far = G.tiles.findIndex((T, i) => T.t === 'water' && landDist(i) >= 3);
    const near = G.tiles.findIndex((T, i) => T.t === 'water' && landDist(i) === 2);
    expect(far).toBeGreaterThanOrEqual(0);
    const g = mkUnit(0, 'galley', near),
      k = mkUnit(0, 'cog', near);
    expect(canEnter(g, near)).toBe(true);
    expect(canEnter(g, far)).toBe(false);
    expect(canEnter(k, far)).toBe(true);
  });
});

describe('Händler', () => {
  it('pendeln zwischen zwei Städten und bringen Gold', () => {
    const { a } = setup();
    const b2 = secondCity(0, a);
    expect(b2).toBeTruthy();
    const u = mkUnit(0, 'trader', a.i);
    u.home = a.id;
    G.units.push(u);
    const opts = tradeOptions(u);
    expect(opts.some((o) => o.ct === b2)).toBe(true);
    expect(setRoute(u, b2.id)).toBe(true);
    const g0 = P().gold;
    let arrived = 0;
    for (let t = 0; t < 20; t++) {
      u.mp = 2;
      if (tradeTurn(u) > 0) arrived++;
    }
    expect(arrived).toBeGreaterThanOrEqual(2);
    expect(P().gold).toBeGreaterThan(g0);
  });
  it('Handelswege je Stadt sind begrenzt', () => {
    const { a } = setup();
    expect(routeCap(a)).toBe(1);
    expect(canBuild(a, 'trader')).toBe(true);
    const u = mkUnit(0, 'trader', a.i);
    u.home = a.id;
    G.units.push(u);
    expect(tradersOf(a)).toBe(1);
    expect(canBuild(a, 'trader')).toBe(false);
    a.blds.market = 1;
    expect(canBuild(a, 'trader')).toBe(true);
  });
  it('Krieg beendet den Handelsweg, Feinde plündern Händler', () => {
    const { a, b } = setup();
    const u = mkUnit(0, 'trader', a.i);
    u.home = a.id;
    G.units.push(u);
    const o = tradeOptions(u).find((x) => x.ct === b);
    if (o) {
      expect(setRoute(u, b.id)).toBe(true);
      declareWar(1, 0, '');
      u.mp = 2;
      tradeTurn(u);
      expect(u.route).toBe(null);
    } else declareWar(1, 0, '');
    // Händler draußen, feindlicher Krieger daneben
    G.units = G.units.filter((x) => x === u || x.civ !== 0);
    const out = nbrs(a.i).find((n) => G.tiles[n].t !== 'water' && !unitsAt(n).length);
    u.i = out;
    const w = mkUnit(
      1,
      'warrior',
      nbrs(out).find((n) => G.tiles[n].t !== 'water' && n !== a.i),
    );
    G.units.push(w);
    const g1 = civ(1).gold;
    attack(w, out);
    expect(G.units.includes(u)).toBe(false);
    expect(civ(1).gold).toBeGreaterThan(g1);
  });
});

describe('Spione', () => {
  it('schleichen sich ein, warten und stehlen Gold', () => {
    const { a, b } = setup();
    P().techs.writing = 1;
    const n = nbrs(b.i).find((x) => G.tiles[x].t !== 'water');
    const s = mkUnit(0, 'spy', n);
    G.units.push(s);
    moveUnit(s, b.i, false);
    expect(s.in).toBe(b.id);
    expect(unitsAt(b.i).includes(s)).toBe(false);
    expect(spyActs(s).find((x) => x.k === 'gold').ok).toBe(false);
    s.t = 3;
    expect(spyActs(s).find((x) => x.k === 'gold').ok).toBe(true);
    civ(1).gold = 200;
    const g0 = P().gold;
    setRnd(() => 0.5);
    spyAct(s, 'gold');
    expect(P().gold).toBeGreaterThan(g0);
    expect(civ(1).gold).toBeLessThan(200);
    expect(s.in).toBe(null);
    expect(s.i).toBe(a.i);
  });
  it('Abwehr erhöht die Gefahr, entdeckt zu werden', () => {
    const { b } = setup();
    const s = mkUnit(0, 'spy', b.i);
    s.in = b.id;
    s.t = 2;
    G.units.push(s);
    const p0 = catchChance(s, b);
    const g = mkUnit(1, 'spy', b.i);
    g.guard = true;
    G.units.push(g);
    expect(catchChance(s, b)).toBeGreaterThan(p0);
  });
  it('Technologie stehlen erst nach sechs Runden', () => {
    const { b } = setup();
    civ(1).techs.masonry = 1;
    delete P().techs.masonry;
    const s = mkUnit(0, 'spy', b.i);
    s.in = b.id;
    s.t = 5;
    G.units.push(s);
    expect(spyActs(s).find((x) => x.k === 'tech').ok).toBe(false);
    s.t = 6;
    expect(spyActs(s).find((x) => x.k === 'tech').ok).toBe(true);
  });
});
