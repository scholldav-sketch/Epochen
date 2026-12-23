// Tests: Startoptionen – Startzeitalter, Ressourcen, abschaltbare Siegbedingungen.
import { describe, it, expect } from 'vitest';
import { G, P, unitsOf } from '../src/state.js';
import { createGame } from '../src/rules/turn.js';
import { canBuild, canFound, found } from '../src/rules/economy.js';
import { vicOn, victoryCheck } from '../src/rules/events.js';
import { TE } from '../src/data.js';

describe('Startoptionen', () => {
  it('späteres Startzeitalter bringt Wissen, Gold und Einheiten', () => {
    createGame(2, 1, 1, 'sumer', [], { era: 2 });
    const c = P();
    for (const t of TE.filter((t) => t[2] < 2)) expect(c.techs[t[0]]).toBe(1);
    expect(TE.filter((t) => t[2] >= 2).some((t) => c.techs[t[0]])).toBe(false);
    expect(c.gold).toBeGreaterThan(100);
    const us = unitsOf(0).map((u) => u.type);
    expect(us.filter((t) => t === 'settler').length).toBe(2);
    expect(us).toContain('worker');
    expect(us).not.toContain('warrior');
  });
  it('Ressourcenmenge wirkt auf die Karte', () => {
    const count = (res) => {
      let n = 0;
      for (let k = 0; k < 4; k++) {
        createGame(2, 1, 1, null, [], { res, size: 1 });
        n += G.tiles.filter((T) => T.r).length;
      }
      return n;
    };
    expect(count(2)).toBeGreaterThan(count(0) * 1.5);
  });
  it('abgewählte Siege zählen nicht, Raumschiff ist dann nicht baubar', () => {
    createGame(2, 1, 1, 'sumer', [], { vic: { kultur: false, raumschiff: false } });
    expect(vicOn('kultur')).toBe(false);
    expect(vicOn('wunder')).toBe(true);
    const s = unitsOf(0).find((u) => u.type === 'settler');
    expect(canFound(s)).toBeNull();
    const ct = found(s);
    P().cultT = 1e9;
    expect(victoryCheck()).toBe(null);
    P().techs.space = 1;
    ct.blds.lab = 1;
    expect(canBuild(ct, 'spaceship')).toBe(false);
    createGame(2, 1, 1, 'sumer', []);
    expect(vicOn('kultur')).toBe(true);
  });
});

import { launchTick, launchTurns, startLaunch } from '../src/rules/economy.js';
import { sabotageLaunch } from '../src/rules/economy.js';
import { SPEED } from '../src/data.js';
describe('Raumschiffstart mit Countdown', () => {
  it('dauert 10 Runden auf Schnell, länger auf Normal und Episch', () => {
    createGame(2, 1, 0);
    expect(launchTurns()).toBe(10);
    createGame(2, 1, 1);
    expect(launchTurns()).toBe(Math.round(10 * SPEED[1].m));
    createGame(2, 1, 2);
    expect(launchTurns()).toBe(25);
  });
  it('startet erst nach dem Countdown, Sabotage verzögert, Eroberung bricht ab', () => {
    createGame(2, 1, 0, 'sumer', []);
    const s = unitsOf(0).find((u) => u.type === 'settler');
    const ct = found(s);
    startLaunch(P(), ct);
    for (let k = 0; k < 9; k++) expect(launchTick()).toBe(null);
    expect(sabotageLaunch(ct)).toBeGreaterThan(0);
    let n = 0;
    while (launchTick() == null && n < 20) n++;
    expect(n).toBeGreaterThan(1);
    // neuer Start, dann geht die Stadt verloren
    G.launches = [];
    startLaunch(P(), ct);
    ct.civ = 1;
    expect(launchTick()).toBe(null);
    expect(G.launches.length).toBe(0);
  });
});
