// Tests: Hotseat – Platztausch, Rundenablauf, Angebote mit Empfänger.
import { describe, it, expect } from 'vitest';
import { G, civ } from '../src/state.js';
import { createGame, hotEnd, runTurn } from '../src/rules/turn.js';
import { focus, humans, swapCiv } from '../src/rules/hotseat.js';
import { declareWar, dip, dkey } from '../src/rules/diplomacy.js';
import { found } from '../src/rules/economy.js';

// Zustand, beschrieben über Sitzplätze statt Reichsnummern – muss jeden Tausch überstehen
function bySeat() {
  const s = (id) => (id >= 0 && G.civs[id] ? (G.civs[id].rebel ? 'R' : G.civs[id].seat) : id);
  const dips = {};
  for (const [k, d] of Object.entries(G.dip || {})) {
    const [a, b] = k.split('-').map((v) => s(+v));
    const decl = {};
    for (const x of Object.keys(d.decl || {})) decl[s(+x)] = d.decl[x];
    dips[[a, b].sort().join('-')] = { war: d.war, met: d.met, decl };
  }
  return {
    units: G.units.map((u) => [u.id, s(u.civ), u.i]).sort((a, b) => a[0] - b[0]),
    cities: G.cities.map((c) => [c.id, s(c.civ), s(c.founder)]),
    own: G.tiles.map((T) => s(T.own)),
    dips,
    deals: (G.deals || []).map((d) => [s(d.a), s(d.b), d.la, d.lb]),
    civs: G.civs.map((c) => [c.seat ?? 'R', c.name, c.gold]).sort(),
  };
}

describe('Hotseat', () => {
  it('legt Menschen auf den gewählten Plätzen an', () => {
    createGame(3, 1, 1, 'sumer', ['egypt', 'akkad', 'shang'], { hum: [2] });
    expect(G.hot).toBe(true);
    expect(G.civs.map((c) => !!c.ai)).toEqual([false, true, false, true, false]);
    expect(humans().map((c) => c.seat)).toEqual([0, 2]);
    expect(G.civs[2].gold).toBe(G.civs[0].gold);
  });
  it('Einzelspiel bleibt ohne Hotseat', () => {
    createGame(3, 1, 1, 'sumer', [], {});
    expect(G.hot).toBe(false);
    expect(G.civs.filter((c) => !c.ai && !c.rebel).length).toBe(1);
  });
  it('Tausch zweier Reiche ändert nichts am Spielgeschehen', () => {
    createGame(3, 1, 1, 'sumer', ['egypt', 'akkad', 'shang'], { hum: [1, 3] });
    for (const c of G.civs.filter((x) => !x.rebel)) {
      const s = G.units.find((u) => u.civ === c.id && u.type === 'settler');
      if (s) found(s);
    }
    declareWar(1, 2, '');
    dip(0, 3).met = true;
    G.deals.push({ a: 0, b: 3, la: null, lb: 'wine', gpt: 3, until: 99 });
    for (let t = 0; t < 8; t++) runTurn();
    const before = JSON.stringify(bySeat());
    swapCiv(0, 3);
    expect(G.civs[0].seat).toBe(3);
    expect(G.civs[3].seat).toBe(0);
    expect(G.civs.every((c, i) => c.id === i)).toBe(true);
    expect(JSON.stringify(bySeat())).toBe(before);
    swapCiv(1, 3);
    swapCiv(0, 1);
    expect(JSON.stringify(bySeat())).toBe(before);
    expect(Object.keys(G.dip)).toContain(dkey(0, 1));
  });
  it('Rundenablauf: jeder Mensch zieht, dann die Welt', () => {
    createGame(3, 1, 1, 'sumer', ['egypt', 'akkad', 'shang'], { hum: [1, 2] });
    const t0 = G.turn;
    expect(G.civs[0].seat).toBe(0);
    expect(hotEnd()).toBe(false);
    expect(G.civs[0].seat).toBe(1);
    expect(G.turn).toBe(t0);
    expect(hotEnd()).toBe(false);
    expect(G.civs[0].seat).toBe(2);
    expect(hotEnd()).toBe(true);
    expect(G.turn).toBe(t0 + 1);
    expect(G.civs[0].seat).toBe(0);
    // längere Partie ohne Fehler, aufgedeckte Karte bleibt beim jeweiligen Menschen
    G.civs[0].ai = false;
    for (let r = 0; r < 40 && !G.over; r++) for (let k = 0; k < 3 && !G.over; k++) hotEnd();
    expect(G.turn).toBeGreaterThan(t0 + 20);
    expect(G.seen.length).toBe(G.W * G.H);
  });
  it('Angebote erreichen den richtigen Menschen', () => {
    createGame(3, 1, 1, 'sumer', ['egypt', 'akkad', 'shang'], { hum: [2] });
    G.offers = [];
    dip(1, 2).met = true;
    declareWar(1, 2, 'Test');
    const o = G.offers.find((x) => x.type === 'war');
    expect(o.to).toBe(2);
    focus(2);
    expect(o.to).toBe(0);
    expect(civ(o.from).seat).toBe(1);
  });
  it('Nachrichten für andere Menschen landen im Postfach', () => {
    createGame(3, 1, 1, 'sumer', ['egypt', 'akkad', 'shang'], { hum: [2] });
    const seat2 = G.civs[2];
    expect(seat2.inbox && seat2.inbox.length).toBeGreaterThan(0);
  });
});

import { log, logMine } from '../src/state.js';
describe('Hotseat-Chronik', () => {
  it('zeigt jedem Menschen nur seine eigenen und öffentliche Meldungen', () => {
    createGame(3, 1, 1, 'sumer', ['egypt', 'akkad', 'shang'], { hum: [2] });
    G.log = [];
    log(0, 'geheim für Platz 0');
    log(2, 'geheim für Platz 2');
    log(1, 'nur für die KI');
    log(1, 'für alle', true);
    const mine = () => G.log.filter(logMine).map((e) => e.m);
    expect(mine()).toEqual(['für alle', 'geheim für Platz 0']);
    focus(2);
    expect(mine()).toEqual(['für alle', 'geheim für Platz 2']);
  });
});
