// Automatische Tests der Spielregeln – laufen ohne Browser (npm test).
import { describe, it, expect, beforeEach } from 'vitest';
import { UN, TD } from '../src/data.js';
import { G, room, unitsAt, civ, P, citiesOf, unitsOf } from '../src/state.js';
import { createGame, runTurn } from '../src/rules/turn.js';
import { canFound, found, canBuild, happy, mkUnit, cityY, canBuy, buyCost } from '../src/rules/economy.js';
import { pWin, uStr, winProb, moveUnit, defender, attack } from '../src/rules/units.js';
import { resPath, canRes } from '../src/rules/tech.js';
import { declareWar, makePeace, atWar, dip, attitude } from '../src/rules/diplomacy.js';
import { migrate } from '../src/save.js';
import { nbrs, dist } from '../src/hex.js';

function freshGame(opp = 2, diff = 1, speed = 1) {
  expect(createGame(opp, diff, speed)).toBe(true);
  return G;
}
function foundCapital(cid = 0) {
  const s = unitsOf(cid).find((u) => u.type === 'settler');
  expect(canFound(s)).toBeNull();
  return found(s);
}

describe('Spielstart', () => {
  it('legt Reiche, Rebellen und Starteinheiten an', () => {
    freshGame(3);
    expect(G.civs.length).toBe(5);
    expect(G.civs.at(-1).rebel).toBe(true);
    for (const c of G.civs.filter((c) => !c.rebel)) {
      const s = unitsOf(c.id).find((u) => u.type === 'settler');
      expect(s).toBeTruthy();
      expect(G.tiles[s.i].t).not.toBe('water');
    }
  });
  it('alle Reiche starten im Frieden und kennen sich nicht', () => {
    freshGame(2);
    expect(atWar(0, 1)).toBe(false);
    expect(dip(0, 1).met).toBe(false);
  });
});

describe('Städte', () => {
  beforeEach(() => freshGame(2));
  it('Gründung beansprucht das Umland und sperrt Nachbarfelder', () => {
    const ct = foundCapital();
    expect(ct.cap).toBe(true);
    expect(G.tiles.filter((T) => T.oc === ct.id).length).toBeGreaterThan(5);
    const n = nbrs(ct.i)[0];
    G.tiles[n].t = 'grass'; // Gelände festlegen, damit nur der Abstand zählt
    const s = mkUnit(0, 'settler', n);
    G.units.push(s);
    expect(canFound(s)).toMatch(/Zu nah|Fremdes/);
  });
  it('eine Stadt ernährt sich am Anfang selbst', () => {
    const ct = foundCapital();
    expect(cityY(ct).s).toBeGreaterThanOrEqual(0);
  });
});

describe('Kampf', () => {
  it('gleich starke Einheiten mit vollen LP: 50 %', () => {
    expect(pWin(10, 10, 100, 100)).toBeCloseTo(0.5, 5);
  });
  it('Siegchance steigt mit der Stärke', () => {
    expect(pWin(15, 10, 100, 100)).toBeGreaterThan(pWin(12, 10, 100, 100));
    expect(pWin(30, 10, 100, 100)).toBeGreaterThan(0.99);
  });
  it('Schießpulver gibt +25 % gegen Einheiten ohne Schießpulver', () => {
    freshGame(1);
    const m = mkUnit(0, 'musket', 0);
    expect(uStr(m, false, false)).toBeCloseTo(uStr(m, false, true) * 1.25, 5);
  });
});

describe('Forschung', () => {
  beforeEach(() => freshGame(1));
  it('der Weg zur Raumfahrt ist vollständig und in gültiger Reihenfolge', () => {
    const c = P(),
      path = resPath(c, 'space');
    expect(path.at(-1)).toBe('space');
    const known = { ...c.techs };
    for (const t of path) {
      expect(TD[t].pre.every((p) => p.split('|').some((x) => known[x]))).toBe(true);
      known[t] = 1;
    }
  });
  it('Oder-Voraussetzungen kürzen den Weg ab', () => {
    const c = P();
    const full = resPath(c, 'space').length;
    Object.assign(c.techs, {
      pottery: 1,
      bronze: 1,
      iron: 1,
      masonry: 1,
      math: 1,
      construction: 1,
      gunpowder: 1,
    });
    expect(resPath(c, 'space').length).toBeLessThan(full);
  });
});

describe('Bauregeln', () => {
  beforeEach(() => freshGame(1));
  it('Reiter brauchen Pferde', () => {
    const ct = foundCapital(),
      c = P();
    c.people = 'sumer'; // Ägypten ersetzt Reiter durch Streitwagen
    c.techs.horse = 1;
    G.tiles.forEach((T) => {
      if (T.r === 'horses') T.r = null;
    });
    expect(canBuild(ct, 'horse')).toBe(false);
    const t = G.tiles.findIndex((T) => T.oc === ct.id && T.t === 'grass');
    if (t >= 0) {
      G.tiles[t].r = 'horses';
      expect(canBuild(ct, 'horse')).toBe(true);
    }
  });
  it('ein Weltwunder gibt es nur einmal', () => {
    const ct = foundCapital();
    P().techs.masonry = 1;
    P().techs.bronze = 1;
    expect(canBuild(ct, 'pyramids')).toBe(true);
    G.wonders.pyramids = 999;
    expect(canBuild(ct, 'pyramids')).toBe(false);
  });
});

describe('Zufriedenheit', () => {
  it('Grundwert 5 ohne Städte auf Normal', () => {
    freshGame(1, 1);
    expect(happy(P()).v).toBe(5);
  });
  it('Städte und Einwohner kosten Zufriedenheit', () => {
    freshGame(1, 1);
    G.tiles.forEach((T) => (T.r = null)); // keine Luxusgüter, damit nur Städte und Einwohner zählen
    const before = happy(P()).v;
    const ct = foundCapital();
    ct.pop = 4;
    expect(happy(P()).v).toBeLessThan(before);
  });
});

describe('Diplomatie', () => {
  beforeEach(() => freshGame(2));
  it('Krieg erklären und Frieden schließen', () => {
    dip(0, 1).met = true;
    declareWar(0, 1);
    expect(atWar(0, 1)).toBe(true);
    expect(attitude(civ(1), P()).v).toBeLessThan(0);
    makePeace(0, 1);
    expect(atWar(0, 1)).toBe(false);
    expect(dip(0, 1).until).toBeGreaterThan(G.turn);
  });
});

describe('Rundenablauf', () => {
  it('60 Runden nur mit Computerreichen laufen ohne Fehler', () => {
    freshGame(3, 1, 0);
    P().ai = true;
    for (let i = 0; i < 60 && !G.over; i++) runTurn();
    expect(G.turn).toBeGreaterThan(30);
    expect(G.cities.length).toBeGreaterThan(3);
  });
});

describe('Speichern', () => {
  it('ein Spielstand übersteht JSON und Migration', () => {
    freshGame(2);
    foundCapital();
    const g = migrate(JSON.parse(JSON.stringify(G)));
    expect(g.cities.length).toBe(1);
    expect(g.speed).toBe(1);
    expect(migrate({ foo: 1 })).toBeNull();
  });
});

describe('Kaufen', () => {
  beforeEach(() => freshGame(1));
  it('Weltwunder und Raumschiff sind nicht käuflich, Gebäude schon', () => {
    const ct = foundCapital();
    ct.build = 'monument';
    expect(canBuy(ct)).toBe(true);
    expect(buyCost(ct)).toBeGreaterThan(0);
    ct.build = 'pyramids';
    expect(canBuy(ct)).toBe(false);
    expect(buyCost(ct)).toBe(0);
    ct.build = 'spaceship';
    expect(canBuy(ct)).toBe(false);
  });
});

describe('Stapel', () => {
  beforeEach(() => freshGame(1));
  it('bis zu fünf eigene Einheiten auf einem Feld, die sechste nicht', () => {
    const ct = foundCapital();
    const n = nbrs(ct.i)[0];
    G.tiles[n].t = 'grass';
    G.units = G.units.filter((u) => u.civ !== 0);
    for (let k = 0; k < 4; k++) G.units.push(mkUnit(0, 'warrior', n));
    const w = mkUnit(0, 'warrior', ct.i);
    G.units.push(w);
    expect(room(n, 0)).toBe(true);
    moveUnit(w, n, false);
    expect(w.i).toBe(n);
    expect(unitsAt(n).length).toBe(5);
    expect(room(n, 0)).toBe(false);
    expect(room(n, 1)).toBe(false);
    const x = mkUnit(0, 'warrior', ct.i);
    G.units.push(x);
    moveUnit(x, n, false);
    expect(x.i).toBe(ct.i);
  });
  it('Angriff trifft den stärksten Verteidiger, nur er fällt', () => {
    const ct = foundCapital();
    const n = nbrs(ct.i)[0];
    G.tiles[n].t = 'grass';
    G.units = G.units.filter((u) => u.i !== n);
    const weak = mkUnit(1, 'warrior', n),
      strong = mkUnit(1, 'spear', n),
      wk = mkUnit(1, 'worker', n);
    G.units.push(weak, strong, wk);
    expect(defender(n)).toBe(strong);
    // beide angeschlagen, damit der Ausgang praktisch sicher ist; der Speer bleibt der Stärkere
    weak.hp = 10;
    strong.hp = 20;
    expect(defender(n)).toBe(strong);
    const a = mkUnit(0, 'tank', ct.i);
    G.units.push(a);
    dip(0, 1).met = true;
    dip(0, 1).war = true;
    attack(a, n);
    expect(G.units.includes(strong)).toBe(false);
    expect(G.units.includes(weak)).toBe(true);
    expect(a.i).toBe(ct.i);
  });
});
