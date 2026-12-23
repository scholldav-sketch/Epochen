// Urzeit: Technologien vor der Antike, Urzeit-Start, alte Spielstände
import { describe, it, expect } from 'vitest';
import { G, P, unitsOf } from '../src/state.js';
import { createGame } from '../src/rules/turn.js';
import { canRes, learn, techCost } from '../src/rules/tech.js';
import { cityY, found } from '../src/rules/economy.js';
import { migrate } from '../src/save.js';
import { ecost, uStr } from '../src/rules/units.js';
import { PEOPLES, TD, TE, USTART, eraName } from '../src/data.js';

const urz = (o = {}) => createGame(2, 1, 1, 'sumer', ['egypt', 'akkad'], { era: -1, ...o });

describe('Urzeit', () => {
  it('neun Urzeit-Technologien, Sesshaftigkeit führt zur Landwirtschaft', () => {
    const u = TE.filter((t) => t[2] < 0).map((t) => t[0]);
    expect(u.length).toBe(9);
    expect(TD.agri.pre).toEqual(['settle']);
    expect(eraName(-1)).toBe('Urzeit');
    // jede Voraussetzung existiert
    for (const t of TE) for (const p of t[3]) for (const x of p.split('|')) expect(TD[x]).toBeTruthy();
  });
  it('Urzeit-Start: ohne Landwirtschaft, mit der Urzeit-Technologie des Volkes', () => {
    urz();
    const c = P();
    expect(c.techs.agri).toBeFalsy();
    expect(c.techs[USTART.sumer]).toBe(1);
    expect(Object.keys(c.techs).length).toBe(1);
    expect(canRes(c, 'agri')).toBe(false);
    expect(techCost('fire', c)).toBeLessThan(techCost('agri', c));
  });
  it('mit der Sesshaftigkeit kommen die Antike-Technologien des Volkes', () => {
    urz();
    const c = P();
    for (const t of PEOPLES.sumer.start) expect(c.techs[t]).toBeFalsy();
    learn(c, 'settle');
    for (const t of PEOPLES.sumer.start) expect(c.techs[t]).toBe(1);
    expect(canRes(c, 'agri')).toBe(true);
  });
  it('Antike-Start: alle Urzeit-Technologien sind bekannt', () => {
    createGame(2, 1, 1, 'sumer', ['egypt', 'akkad'], { era: 0 });
    for (const t of TE) if (t[2] < 0) expect(P().techs[t[0]]).toBe(1);
    expect(P().techs.agri).toBe(1);
  });
  it('alte Spielstände bekommen die Urzeit-Technologien', () => {
    createGame(2, 1, 1, 'sumer', ['egypt', 'akkad'], { era: 0 });
    const g = JSON.parse(JSON.stringify(G));
    delete g.uz;
    for (const c of g.civs) for (const t of TE) if (t[2] < 0) delete c.techs[t[0]];
    const m = migrate(g);
    expect(m.civs[0].techs.fire).toBe(1);
    expect(m.civs[0].techs.settle).toBe(1);
  });
  it('Wirkungen: Sprache und Höhlenmalerei in der Hauptstadt, Jäger im Wald, Krieger mit Steinwerkzeugen', () => {
    urz();
    const c = P();
    const ct = found(unitsOf(0).find((u) => u.type === 'settler'));
    c.techs = { fire: 1 };
    const y0 = cityY(ct);
    c.techs.speech = 1;
    c.techs.cavepaint = 1;
    const y1 = cityY(ct);
    expect(y1.sci).toBeGreaterThan(y0.sci);
    expect(y1.cult).toBeGreaterThan(y0.cult);
    const w = unitsOf(0).find((u) => u.type === 'warrior');
    const s0 = uStr(w, false);
    c.techs.stone = 1;
    expect(uStr(w, false)).toBeGreaterThan(s0);
    const f = G.tiles.findIndex((T) => T.t === 'forest');
    expect(ecost(f, f, { type: 'hunter' })).toBe(1);
    expect(ecost(f, f, { type: 'warrior' })).toBe(2);
  });
});

import { canBuild } from '../src/rules/economy.js';
describe('Urzeit 2.6', () => {
  it('Arbeiter erst mit Landwirtschaft', () => {
    urz();
    const ct = found(unitsOf(0).find((u) => u.type === 'settler'));
    expect(canBuild(ct, 'worker')).toBe(false);
    learn(P(), 'settle');
    learn(P(), 'agri');
    expect(canBuild(ct, 'worker')).toBe(true);
  });
  it('ab der Antike gegründete Städte haben Feuerstelle und Ahnenplatz', () => {
    urz();
    const c = P();
    const s = unitsOf(0).find((u) => u.type === 'settler');
    const ct0 = found(s);
    expect(ct0.blds.hearth).toBeFalsy();
    for (const t of ['fire', 'stone', 'speech', 'hunting', 'burial', 'settle']) learn(c, t);
    const s2 = { ...s, i: G.tiles.findIndex((T, i) => T.t === 'grass' && !G.cities.some((x) => x.i === i)) };
    G.units.push(s2);
    const ct = found(s2);
    expect(ct.blds.hearth).toBe(1);
    expect(ct.blds.ancestors).toBe(1);
  });
});
