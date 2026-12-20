// Tests der Völker: Verteilung, Spezialeinheiten/-gebäude und Fähigkeiten.
import { describe, it, expect } from 'vitest';
import { PEOPLES, PEOPLE_KEYS, UN, BU } from '../src/data.js';
import { G, P, civ, unitsOf } from '../src/state.js';
import { nbrs } from '../src/hex.js';
import { createGame } from '../src/rules/turn.js';
import {
  canBuild,
  found,
  canFound,
  cityY,
  happy,
  itemMul,
  fx,
  mvOf,
  mkUnit,
  roadTurns,
  bestMil,
} from '../src/rules/economy.js';
import { uStr, upTo } from '../src/rules/units.js';
import { techCost } from '../src/rules/tech.js';
import { attitude, declareWar, dip, peaceTerms } from '../src/rules/diplomacy.js';

function game(pk, opp = 3) {
  expect(createGame(opp, 1, 1, pk)).toBe(true);
  const s = unitsOf(0).find((u) => u.type === 'settler');
  expect(canFound(s)).toBeNull();
  return found(s);
}

describe('Völker', () => {
  it('neun Völker mit vollständigen Daten', () => {
    expect(PEOPLE_KEYS.length).toBe(9);
    for (const k of PEOPLE_KEYS) {
      const p = PEOPLES[k];
      expect(p.cn.length).toBeGreaterThanOrEqual(5);
      expect(p.L.n).toBeTruthy();
      expect(UN[p.uq] || BU[p.uq]).toBeTruthy();
    }
  });
  it('Spielerwahl wird übernommen, KI-Völker sind verschieden', () => {
    game('caral');
    expect(P().people).toBe('caral');
    expect(P().name).toBe('Caral');
    const ks = G.civs.filter((c) => !c.rebel).map((c) => c.people);
    expect(new Set(ks).size).toBe(ks.length);
  });
  it('Gegnervölker lassen sich festlegen, Doppelte werden zufällig ersetzt', () => {
    expect(createGame(3, 1, 1, 'egypt', ['sumer', 'sumer', 'rnd'])).toBe(true);
    const ks = G.civs.filter((c) => !c.rebel).map((c) => c.people);
    expect(ks[0]).toBe('egypt');
    expect(ks[1]).toBe('sumer');
    expect(new Set(ks).size).toBe(4);
  });
  it('Starttechnologien', () => {
    game('sumer');
    expect(P().techs.writing).toBe(1);
    game('minoan');
    expect(P().techs.sailing).toBe(1);
    game('shang');
    expect(P().techs.bronze).toBe(1);
  });
  it('Sumer: Tafelhaus ersetzt Bibliothek und wirkt wie sie', () => {
    const ct = game('sumer');
    expect(canBuild(ct, 'library')).toBe(false);
    expect(canBuild(ct, 'tablet')).toBe(true);
    const s0 = cityY(ct).sci;
    ct.blds.tablet = 1;
    ct.blds.library = 1;
    expect(cityY(ct).sci).toBeGreaterThan(s0);
    expect(fx(P()).sciCity).toBe(1);
  });
  it('Fremde Spezialgebäude sind gesperrt', () => {
    const ct = game('egypt');
    P().techs.writing = 1;
    expect(canBuild(ct, 'tablet')).toBe(false);
    expect(canBuild(ct, 'library')).toBe(true);
  });
  it('Ägypten: Wunderbonus, Streitwagen ohne Pferde', () => {
    const ct = game('egypt');
    const e = fx(P());
    expect(itemMul('pyramids', e, ct)).toBeCloseTo(1.2);
    P().techs.horse = 1;
    expect(canBuild(ct, 'horse')).toBe(false);
    expect(canBuild(ct, 'chariot')).toBe(true);
  });
  it('Akkad: Kompositbogen stärker im Angriff, Aufrüstung zum Schwert', () => {
    game('akkad');
    const u = mkUnit(0, 'cbow', P().id === 0 ? G.cities[0].i : 0);
    expect(uStr(u, false)).toBeCloseTo(12.5);
    P().techs.iron = 1;
    expect(upTo(mkUnit(0, 'warrior', 0))).toBe('sword');
    expect(upTo(u)).toBe('sword');
    P().techs.bronze = 1;
    P().techs.iron = 0;
    delete P().techs.iron;
    expect(upTo(mkUnit(0, 'warrior', 0))).toBe('cbow');
  });
  it('Akkad: eroberte Stadt verursacht vorerst keine Unzufriedenheit', () => {
    const ct = game('akkad');
    const h0 = happy(P()).v;
    ct.calm = G.turn + 5;
    expect(happy(P()).v).toBeGreaterThan(h0);
  });
  it('Indus: +1 Nahrung nur in Städten am Fluss', () => {
    const ct = game('indus');
    for (const T of G.tiles) delete T.rv;
    const f0 = cityY(ct).f;
    G.tiles[ct.i].rv = nbrs(ct.i)[0];
    expect(cityY(ct).f).toBe(f0 + 1);
  });
  it('Sumer: +1 Wissenschaft erst ab Größe 3', () => {
    const ct = game('sumer');
    ct.pop = 2;
    const s2 = cityY(ct).sci;
    P().people = 'egypt';
    const e2 = cityY(ct).sci;
    expect(s2).toBe(e2);
    P().people = 'sumer';
    ct.pop = 3;
    const s3 = cityY(ct).sci;
    P().people = 'egypt';
    expect(s3 - cityY(ct).sci).toBe(1);
  });
  it('Raumschiff nur mit Forschungslabor', () => {
    const ct = game('shang');
    P().techs.space = 1;
    expect(canBuild(ct, 'spaceship')).toBe(false);
    ct.blds.lab = 1;
    expect(canBuild(ct, 'spaceship')).toBe(true);
  });
  it('Indus: Nahrung, schnelle Straßen, Großes Bad', () => {
    const ct = game('indus');
    expect(roadTurns(ct.i, 0)).toBe(1);
    expect(canBuild(ct, 'granary')).toBe(false);
    P().techs.pottery = 1;
    expect(canBuild(ct, 'bath')).toBe(true);
    const h0 = happy(P()).v;
    ct.blds.bath = 1;
    ct.blds.granary = 1;
    expect(happy(P()).v).toBe(h0 + 2);
  });
  it('Minoer: Schiffe +1 Bewegung', () => {
    game('minoan');
    const s = mkUnit(0, 'mgalley', 0);
    expect(mvOf(s)).toBe(UN.mgalley.mv + 1);
  });
  it('Shang: Gebäude schneller', () => {
    const ct = game('shang');
    expect(itemMul('temple', fx(P()), ct)).toBeCloseTo(1.15);
  });
  it('Olmeken: Monument +1 Kultur', () => {
    const ct = game('olmec');
    const k0 = cityY(ct).cult;
    ct.blds.monument = 1;
    expect(cityY(ct).cult - k0).toBeCloseTo(3);
  });
  it('Hethiter: Eisen halb so teuer, Ruf bei anderen', () => {
    game('hittite');
    expect(techCost('iron', P())).toBe(Math.round(techCost('iron') * 0.5));
    const o = G.civs[1];
    expect(attitude(o, P()).items.some((x) => x[0] === 'Ruf als Vertragspartner')).toBe(true);
  });
  it('Caral: Rundplatz ersetzt Monument', () => {
    const ct = game('caral');
    expect(canBuild(ct, 'monument')).toBe(false);
    expect(canBuild(ct, 'plaza')).toBe(true);
    expect(bestMil(P())).toBe('warrior');
  });
  it('Caral: friedfertig, verachtet niemanden und nimmt Frieden sofort an', () => {
    game('egypt');
    const cr = G.civs.find((c) => c.people === 'caral') || G.civs[1];
    cr.people = 'caral';
    const at = attitude(cr, P());
    expect(at.items.some((x) => x[0] === 'Hält euch für schwach')).toBe(false);
    expect(at.items.some((x) => x[0] === 'Friedfertiges Volk')).toBe(true);
    dip(0, cr.id).met = true;
    dip(0, cr.id).war = true;
    dip(0, cr.id).since = G.turn;
    expect(peaceTerms(cr)).toEqual({ need: 0 });
  });
});
