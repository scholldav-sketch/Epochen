// Tests: Unterhalt, Kriegsbeute, Veteranen, Belagerung, neue Gebäude, Tempo.
import { describe, it, expect, afterEach } from 'vitest';
import { G, P, civ, setRnd, unitsOf } from '../src/state.js';
import { createGame } from '../src/rules/turn.js';
import { canBuild, canFound, cityY, found, happy, itemCost, mkUnit, upkeepOf } from '../src/rules/economy.js';
import { attack, besieged, promote, uStr } from '../src/rules/units.js';
import { declareWar } from '../src/rules/diplomacy.js';
import { techCost } from '../src/rules/tech.js';
import { TE } from '../src/data.js';
import { nbrs } from '../src/hex.js';

afterEach(() => setRnd(null));
function capital(cid) {
  const s = unitsOf(cid).find((u) => u.type === 'settler');
  expect(canFound(s)).toBeNull();
  return found(s);
}

describe('Tempo und Technologien', () => {
  it('49 Technologien (9 davon Urzeit), Episch verlangsamt die Forschung stärker als Einheiten', () => {
    expect(TE.length).toBe(49);
    createGame(2, 1, 0);
    const t0 = techCost('rifling'),
      u0 = itemCost('rifle');
    createGame(2, 1, 2);
    expect(techCost('rifling') / t0).toBeGreaterThan(itemCost('rifle') / u0 + 0.4);
  });
});

describe('Unterhalt', () => {
  it('Gebäude und zusätzliche Einheiten kosten Gold', () => {
    createGame(1, 1, 1, 'sumer', ['egypt']);
    const a = capital(0);
    expect(upkeepOf(P()).all).toBe(0);
    a.blds.library = 1;
    a.blds.university = 1;
    expect(upkeepOf(P()).blds).toBe(1);
    for (let k = 0; k < 6; k++) G.units.push(mkUnit(0, 'warrior', a.i));
    expect(upkeepOf(P()).units).toBeGreaterThan(0);
  });
  it('neue Gebäude wirken: Kathedrale bringt Zufriedenheit, Burg braucht Mauer', () => {
    createGame(1, 1, 1, 'sumer', ['egypt']);
    const a = capital(0);
    const h0 = happy(P()).v;
    a.blds.cathedral = 1;
    expect(happy(P()).v).toBe(h0 + 3);
    const f0 = cityY(a).f;
    a.blds.aqueduct = 1;
    expect(cityY(a).f).toBeGreaterThan(f0);
    P().techs.feudal = 1;
    expect(canBuild(a, 'castle')).toBe(false);
    a.blds.walls = 1;
    expect(canBuild(a, 'castle')).toBe(true);
  });
});

describe('Krieg', () => {
  it('Sieger werden Veteranen und Elite', () => {
    createGame(1, 1, 1);
    const u = mkUnit(0, 'sword', 0);
    G.units.push(u);
    const s0 = uStr(u, false);
    promote(u);
    expect(u.vet).toBe(1);
    expect(uStr(u, false)).toBeCloseTo(s0 * 1.2);
    for (let k = 0; k < 3; k++) promote(u);
    expect(u.vet).toBe(2);
  });
  it('Eroberung bringt Kriegsbeute, Belagerung wird erkannt', () => {
    createGame(1, 1, 1, 'sumer', ['egypt']);
    const b = capital(1);
    declareWar(0, 1, '');
    G.units = G.units.filter((x) => x.civ !== 1);
    const n = nbrs(b.i).find((x) => G.tiles[x].t !== 'water');
    const t = mkUnit(0, 'tank', n);
    G.units.push(t);
    expect(besieged(b)).toBe(true);
    civ(1).gold = 200;
    const g0 = P().gold;
    b.hp = 1;
    setRnd(() => 0.01);
    attack(t, b.i);
    expect(b.civ).toBe(0);
    expect(P().gold).toBeGreaterThan(g0);
  });
});
