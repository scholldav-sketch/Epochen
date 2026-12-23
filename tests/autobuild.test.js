import { describe, expect, it } from 'vitest';
import { BU, TE } from '../src/data.js';
import { G, civ } from '../src/state.js';
import { createGame } from '../src/rules/turn.js';
import { found, fx, produce, setAuto } from '../src/rules/economy.js';

function city() {
  createGame(3, 1, 1, null, [], { size: 1, type: 'cont' });
  found(G.units.find((u) => u.civ === 0 && u.type === 'settler'));
  return G.cities.find((c) => c.civ === 0);
}
const run = (ct, n) => {
  for (let k = 0; k < n; k++) {
    ct.prodP += 1000;
    produce(ct, civ(0), fx(civ(0)), { g: 1, p: 1, k: 0 });
  }
};

describe('Automatischer Ausbau', () => {
  it('ist bei neuen Städten aus', () => {
    expect(city().auto).toBeFalsy();
  });
  it('baut Gebäude nacheinander, ohne Wunder und Raumschiff, dann Reichtum', () => {
    const ct = city();
    for (const t of TE) civ(0).techs[t[0]] = 1;
    setAuto(ct, true);
    expect(BU[ct.build]).toBeDefined();
    run(ct, 60);
    expect(Object.keys(ct.blds).length).toBeGreaterThan(8);
    expect(Object.keys(ct.blds).some((k) => BU[k].w || k === 'spaceship')).toBe(false);
    expect(ct.build).toBe('wealth');
  });
  it('kehrt nach einer selbst gewählten Einheit zu den Gebäuden zurück', () => {
    const ct = city();
    for (const t of TE) civ(0).techs[t[0]] = 1;
    setAuto(ct, true);
    ct.build = 'scout';
    run(ct, 1);
    expect(BU[ct.build]).toBeDefined();
  });
  it('die Bauliste hat Vorrang', () => {
    const ct = city();
    for (const t of TE) civ(0).techs[t[0]] = 1;
    ct.build = 'scout';
    ct.q = ['worker'];
    setAuto(ct, true);
    run(ct, 1);
    expect(ct.build).toBe('worker');
  });
});
