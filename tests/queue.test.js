// Tests: Bauliste und automatische Arbeiter.
import { describe, it, expect } from 'vitest';
import { BU } from '../src/data.js';
import { G, P, unitsOf } from '../src/state.js';
import { createGame } from '../src/rules/turn.js';
import { canFound, found, fx, mkUnit, nextQueued, produce } from '../src/rules/economy.js';

function city() {
  expect(createGame(2, 1, 1, 'sumer')).toBe(true);
  const s = unitsOf(0).find((u) => u.type === 'settler');
  expect(canFound(s)).toBeNull();
  return found(s);
}
const M = { p: 1, g: 1, k: 0 };

describe('Bauliste', () => {
  it('nach einem Gebäude kommt der nächste Auftrag aus der Liste', () => {
    const ct = city();
    if (BU.barracks.t) P().techs[BU.barracks.t] = 1;
    ct.build = 'monument';
    ct.q = ['barracks', 'warrior'];
    ct.prodP = 999;
    produce(ct, P(), fx(P()), M);
    expect(ct.blds.monument).toBe(1);
    expect(ct.build).toBe('barracks');
    expect(ct.q).toEqual(['warrior']);
  });
  it('überspringt bereits gebaute oder unmögliche Aufträge', () => {
    const ct = city();
    ct.blds.monument = 1;
    ct.q = ['monument', 'warrior'];
    expect(nextQueued(ct)).toBe('warrior');
  });
  it('ohne Liste wartet die Stadt wie bisher auf einen Auftrag', () => {
    const ct = city();
    ct.build = 'monument';
    ct.prodP = 999;
    produce(ct, P(), fx(P()), M);
    expect(ct.build).toBeNull();
  });
  it('nach einer Einheit geht es mit der Liste weiter, sonst wird die Einheit wiederholt', () => {
    const ct = city();
    ct.build = 'warrior';
    ct.prodP = 999;
    produce(ct, P(), fx(P()), M);
    expect(ct.build).toBe('warrior');
    ct.q = ['monument'];
    ct.prodP = 999;
    produce(ct, P(), fx(P()), M);
    expect(ct.build).toBe('monument');
  });
});
describe('Arbeiter', () => {
  it('neue Arbeiter des Spielers bauen automatisch, außer abgeschaltet', () => {
    city();
    expect(mkUnit(0, 'worker', 0).auto).toBe(true);
    expect(mkUnit(1, 'worker', 0).auto).toBe(false);
    G.autoW = false;
    expect(mkUnit(0, 'worker', 0).auto).toBe(false);
  });
});
