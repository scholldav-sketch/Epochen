// Tests: Ereigniskarten, Ruinen, Herrscher-Initiativen und Siegwege.
import { describe, it, expect } from 'vitest';
import { BU } from '../src/data.js';
import { G, P, civ, unitsOf } from '../src/state.js';
import { createGame, runTurn } from '../src/rules/turn.js';
import { canFound, found, happy, mkUnit } from '../src/rules/economy.js';
import { attitude } from '../src/rules/diplomacy.js';
import {
  EV,
  eraOf,
  rollEvent,
  VIC,
  addAtt,
  addHap,
  aiInitiative,
  checkPromises,
  cultGoal,
  enterRuin,
  eventView,
  iniView,
  resolveOffer,
  victoryCheck,
  wondersOf,
} from '../src/rules/events.js';

function game(pk = 'sumer', opp = 3) {
  expect(createGame(opp, 1, 1, pk)).toBe(true);
  const s = unitsOf(0).find((u) => u.type === 'settler');
  expect(canFound(s)).toBeNull();
  return found(s);
}

describe('Ruinen', () => {
  it('werden beim Spielstart verteilt, nicht neben Startplätzen', () => {
    createGame(3, 1, 1, 'sumer');
    const rs = G.tiles.map((T, i) => i).filter((i) => G.tiles[i].ruin);
    expect(rs.length).toBeGreaterThan(2);
    for (const i of rs) expect(['water', 'mount']).not.toContain(G.tiles[i].t);
  });
  it('verschwinden beim Betreten und melden eine Belohnung', () => {
    game();
    const u = unitsOf(0).find((x) => x.type === 'warrior');
    G.tiles[u.i].ruin = 1;
    G.offers = [];
    enterRuin(u, u.i);
    expect(G.tiles[u.i].ruin).toBeUndefined();
    expect(G.offers.some((o) => o.type === 'ruin' && o.d)).toBe(true);
  });
});

describe('Ereigniskarten', () => {
  it('jedes Ereignis hat Text und mindestens zwei Optionen (außer Geschenke)', () => {
    game();
    for (const id in EV) {
      expect(EV[id].opts.length).toBeGreaterThanOrEqual(2);
      expect(EV[id].t).toBeTruthy();
    }
  });
  it('Texte und Entscheidungen passen zur Epoche', () => {
    game();
    for (const id in EV) {
      const E = EV[id];
      for (let era = 0; era <= 4; era++) {
        if (E.era && (era < E.era[0] || era > E.era[1])) continue;
        // Kontext wie beim Auslösen; Platzhalter für Städte, Gebäude, Einheiten, Reiche
        const x = { era, ctn: 'Ur', g: 10, g2: 5, k: 7, b: 'granary', u: 'warrior', o: 1 };
        const v = eventView({ type: 'event', id, from: 0, x });
        expect(v.t, id + ' ' + era).toBeTruthy();
        expect(v.txt, id + ' ' + era).toBeTruthy();
        for (const op of v.opts) expect(op.l, id + ' ' + era).toBeTruthy();
      }
    }
    const pl = (era) => eventView({ type: 'event', id: 'plague', from: 0, x: { era, ctn: 'Ur', g: 10 } });
    expect(pl(0).opts[0].l).toBe('Heiler bezahlen');
    expect(pl(4).opts[0].l).not.toMatch(/Heiler/);
    expect(pl(3).t).toBe('Cholera');
    expect(eraOf(P())).toBe(0);
  });
  it('Ereignisse späterer Epochen kommen in der Antike nicht vor', () => {
    game();
    const c = P();
    for (let k = 0; k < 400; k++) {
      G.nextEv = 0;
      G.lastEv = null;
      G.offers = [];
      G.turn = 200;
      rollEvent(c);
      const o = G.offers.find((x) => x.type === 'event');
      if (o) expect(['railway', 'media']).not.toContain(o.id);
    }
  });
  it('Dürre: Speicher öffnen kostet Gold, Abwarten kostet einen Einwohner', () => {
    const ct = game();
    ct.pop = 4;
    P().gold = 500;
    const x = EV.drought.ok(P());
    x.ctn = ct.name;
    const o = { type: 'event', from: 0, id: 'drought', x };
    resolveOffer(o, 0);
    expect(P().gold).toBe(500 - x.g);
    resolveOffer(o, 1);
    expect(ct.pop).toBe(3);
  });
  it('Optionen sind gesperrt, wenn das Gold fehlt', () => {
    game();
    P().gold = 0;
    const x = EV.caravan.ok(P());
    const v = eventView({ type: 'event', from: 0, id: 'caravan', x });
    expect(v.opts[0].dis).toBe(true);
    expect(v.opts[2].dis).toBe(false);
  });
  it('zeitlich begrenzte Zufriedenheit wirkt und läuft aus', () => {
    game();
    const h0 = happy(P()).v;
    addHap(P(), 'Erntefest', 3, 5);
    expect(happy(P()).v).toBe(h0 + 3);
    G.turn += 20;
    expect(happy(P()).v).toBe(h0);
  });
  it('Ereignisse kommen im Lauf der Partie', () => {
    game();
    G.offers = [];
    let n = 0;
    for (let t = 0; t < 60; t++) {
      runTurn();
      n += (G.offers || []).filter((o) => o.type === 'event').length;
      G.offers = [];
      if (G.over) break;
    }
    expect(n).toBeGreaterThan(0);
  });
});

describe('Herrscher', () => {
  it('Haltung berücksichtigt Ereignisse und Eigenarten', () => {
    game();
    const o = G.civs[1];
    const v0 = attitude(o, P()).v;
    addAtt(o, 0, 'Geschenk', 3, 20);
    expect(attitude(o, P()).v).toBe(v0 + 3);
  });
  it('Forderung: Zahlen kostet Gold, Ablehnen verschlechtert die Haltung', () => {
    game();
    const o = G.civs[1];
    P().gold = 200;
    const off = { type: 'ini', from: o.id, k: 'demand', x: { g: 40 } };
    expect(iniView(off).opts.length).toBe(2);
    resolveOffer(off, 0);
    expect(P().gold).toBe(160);
    const v0 = attitude(o, P()).v;
    G.turn = 1; // vor der Kriegsschwelle: kein Krieg
    resolveOffer(off, 1);
    expect(attitude(o, P()).v).toBeLessThan(v0);
  });
  it('gebrochenes Versprechen wird bestraft', () => {
    game();
    const o = G.civs[1];
    const s = unitsOf(1).find((u) => u.type === 'settler');
    const oc = found(s);
    resolveOffer({ type: 'ini', from: 1, k: 'border', x: {} }, 0);
    const v0 = attitude(o, P()).v;
    checkPromises({ civ: 0, i: oc.i });
    expect(attitude(o, P()).v).toBeLessThanOrEqual(v0 - 6);
  });
  it('KI meldet sich von selbst', () => {
    game();
    const o = G.civs[1];
    const d = (G.dip['0-1'] = G.dip['0-1'] || { met: true, war: false, since: 0, until: 0, decl: {} });
    d.met = true;
    o.gold = 500;
    o.am = [{ o: 0, n: 'Freunde', v: 10, until: 999 }];
    G.turn = 40;
    G.offers = [];
    for (let k = 0; k < 400 && !G.offers.length; k++) {
      o.iniT = 0;
      G.iniG = 0;
      aiInitiative(o);
    }
    expect(G.offers.some((x) => x.type === 'ini' && x.from === 1)).toBe(true);
  });
});

describe('Siegwege', () => {
  it('Kultursieg bei genug gesammelter Kultur', () => {
    game();
    expect(victoryCheck()).toBeNull();
    P().cultT = cultGoal();
    expect(victoryCheck()).toMatchObject({ cid: 0, how: 'kultur' });
  });
  it('Wundersieg bei genug Weltwundern', () => {
    const ct = game();
    const ws = Object.keys(BU)
      .filter((k) => BU[k].w)
      .slice(0, VIC.wonders);
    G.wonders = {};
    for (const k of ws) {
      ct.blds[k] = 1;
      G.wonders[k] = ct.id;
    }
    expect(wondersOf(0)).toBe(VIC.wonders);
    expect(victoryCheck()).toMatchObject({ cid: 0, how: 'wunder' });
  });
  it('Herrschaft: ursprüngliche Hauptstädte halten', () => {
    game('sumer', 2);
    for (const c of G.civs.filter((x) => x.ai)) {
      const s = unitsOf(c.id).find((u) => u.type === 'settler');
      found(s);
    }
    G.turn = 100;
    expect(victoryCheck()).toBeNull();
    for (const ct of G.cities) ct.civ = 0;
    expect(victoryCheck()).toMatchObject({ cid: 0, how: 'herrschaft' });
  });
  it('Spielende speichert Art und Gewinner', () => {
    game();
    civ(1).cultT = cultGoal();
    runTurn();
    expect(G.over).toMatchObject({ win: false, how: 'kultur', cid: 1 });
  });
  it('Ruinen erkunden auch fremde Einheiten ohne Meldung', () => {
    game();
    const i = unitsOf(1)[0].i;
    const u = mkUnit(1, 'scout', i);
    G.tiles[i].ruin = 1;
    G.offers = [];
    enterRuin(u, i);
    expect(G.tiles[i].ruin).toBeUndefined();
    expect(G.offers.length).toBe(0);
  });
});

describe('Einstellungen', () => {
  it('ohne Ruinen werden keine verteilt, viele ergeben mehr als normal', () => {
    createGame(3, 1, 1, 'sumer', null, { ru: 0 });
    expect(G.tiles.filter((t) => t.ruin).length).toBe(0);
    let n2 = 0,
      n3 = 0;
    for (let k = 0; k < 4; k++) {
      createGame(3, 1, 1, 'sumer', null, { ru: 2 });
      n2 += G.tiles.filter((t) => t.ruin).length;
      createGame(3, 1, 1, 'sumer', null, { ru: 3 });
      n3 += G.tiles.filter((t) => t.ruin).length;
    }
    expect(n3).toBeGreaterThan(n2);
  });
  it('Zufallsereignisse aus: keine Ereignisse', () => {
    createGame(3, 1, 1, 'sumer', null, { ev: 0 });
    G.offers = [];
    for (let t = 0; t < 60 && !G.over; t++) {
      runTurn();
      expect((G.offers || []).some((o) => o.type === 'event')).toBe(false);
      G.offers = [];
    }
  });
});
