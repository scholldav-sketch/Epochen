// Regeln: Spielstart, Rundenablauf, Spielende.
import { aiTurn, rebelTurn } from '../ai.js';
import { DIFF, IMP, PEOPLES, PEOPLE_KEYS, RES, UN } from '../data.js';
import { dist, nbrs } from '../hex.js';
import { genMap, pickStarts, MAPSIZE } from '../map.js';
import { isEnemy, meetCheck, processDeals } from './diplomacy.js';
import { happy, mkUnit, mvOf, score, upkeep } from './economy.js';
import { polAvail } from './tech.js';
import { placeRuins, rollEvent, victoryCheck, victoryWarnings } from './events.js';
import { autoWork, checkAlive, explore, moveUnit, visible } from './units.js';
import { G, P, SM, citiesOf, hooks, log, notes, setG, unitsOf } from '../state.js';

export function createGame(n, d, sp, pk, op, mo) {
  mo = mo || {};
  const MS = MAPSIZE[mo.size ?? 1] || MAPSIZE[1];
  d = d ?? 1;
  sp = sp ?? 1;
  // Völker verteilen: Spieler wählt (oder Zufall), KI zieht aus dem Rest
  // Gegner: gewählte Völker übernehmen (ohne Doppelte), Rest zufällig auffüllen
  const want = [pk, ...(op || [])].slice(0, n + 1);
  const picks = [];
  for (const k of want) picks.push(PEOPLES[k] && !picks.includes(k) ? k : null);
  while (picks.length < n + 1) picks.push(null);
  const pool = PEOPLE_KEYS.filter((k) => !picks.includes(k)).sort(() => Math.random() - 0.5);
  for (let i = 0; i < picks.length; i++) if (!picks[i]) picks[i] = pool.pop();
  for (let tries = 0; tries < 20; tries++) {
    setG({
      W: MS.W,
      H: MS.H,
      map: { size: mo.size ?? 1, type: mo.type || 'cont' },
      // Zufallsereignisse und Ruinen: 0 = aus/keine, 1 = selten/wenige, 2 = normal, 3 = häufig/viele
      opt: { ev: mo.ev ?? 2, ru: mo.ru ?? 2 },
      turn: 1,
      tiles: [],
      civs: [],
      cities: [],
      units: [],
      nid: 1,
      log: [],
      seen: [],
      over: null,
      diff: d,
      speed: sp,
      dip: {},
      deals: [],
      offers: [],
      wonders: {},
    });
    genMap(Math.floor(Math.random() * 1e9), mo.type || 'cont');
    const st = pickStarts(n + 1);
    if (st.length < n + 1) continue;
    for (let k = 0; k <= n; k++) {
      const d = PEOPLES[picks[k]],
        techs = { agri: 1 };
      for (const t of d.start || []) techs[t] = 1;
      G.civs.push({
        id: k,
        people: picks[k],
        name: d.n,
        color: d.c,
        tx: d.tx,
        names: d.cn,
        ni: 0,
        ai: k > 0,
        alive: true,
        gold: k ? 10 : 15,
        techs,
        res: null,
        resP: 0,
        cult: 0,
        pol: {},
        fin: {},
        ideo: null,
        rcd: 0,
        war: false,
        q: [],
      });
    }
    G.civs.push({
      id: n + 1,
      name: 'Rebellen',
      color: '#141414',
      tx: '#ff6b6b',
      rebel: true,
      alive: true,
      pol: {},
      fin: {},
      techs: {},
      gold: 0,
    });
    G.reb = n + 1;
    st.forEach((s, k) => {
      G.units.push(mkUnit(k, 'settler', s));
      const fr = nbrs(s).filter((j) => !['water'].includes(G.tiles[j].t));
      if (fr[0] != null) G.units.push(mkUnit(k, 'warrior', fr[0]));
      if (fr[1] != null) G.units.push(mkUnit(k, 'scout', fr[1]));
      if (k > 0 && DIFF[d].extra && fr[2] != null) G.units.push(mkUnit(k, 'warrior', fr[2]));
    });
    placeRuins(st);
    G.seen = new Array(G.W * G.H).fill(0);
    visible();
    log(0, 'Dein Volk sucht einen Ort für seine erste Stadt.');
    return true;
  }
  return false;
}
export function runTurn() {
  for (const c of G.civs) if (c.ai && c.alive) aiTurn(c);
  rebelTurn();
  meetCheck();
  for (const c of G.civs)
    if (c.alive && !c.rebel) {
      upkeep(c);
      if (G.over) break;
    }
  processDeals();
  if (G.over) return;
  const vc = victoryCheck();
  if (vc)
    return finishGame(
      vc.cid === 0,
      vc.cid === 0 ? vc.msg : `${G.civs[vc.cid].name} gewinnt: ${vc.msg}`,
      vc.how,
      vc.cid,
    );
  victoryWarnings();
  G.turn++;
  for (const u of G.units) u.mp = mvOf(u);
  for (const c of G.civs) if (c.alive && !c.rebel && c.ai) checkAlive(c);
  for (const u of G.units)
    if (u.work) {
      u.work.left--;
      if (u.work.left > 0) u.mp = 0;
      else {
        const w = u.work,
          ti = w.i ?? u.i,
          T = G.tiles[ti];
        if (w.k === 'imp') {
          T.imp = 1;
          if (u.civ === 0)
            log(
              0,
              `${IMP[T.r].n} auf ${RES[T.r].n} fertig: ${IMP[T.r].d}${RES[T.r].lux ? ', Luxusgut zählt jetzt +4' : ''}.`,
            );
        } else {
          T.road = 1;
          if (u.civ === 0) log(0, 'Straße fertiggestellt.');
        }
        u.work = null;
        u.wtgt = null;
      }
    }
  for (const u of unitsOf(0)) {
    if (u.work) continue;
    if (u.auto && UN[u.type].wk) {
      autoWork(u);
      visible();
    } else if (u.goto != null) moveUnit(u, u.goto, false);
    else if (u.auto) {
      explore(u);
      visible();
    }
  }
  for (const u of unitsOf(0))
    if (u.sleep && G.units.some((x) => isEnemy(x.civ, 0) && dist(x.i, u.i) <= 2 && visible()[x.i])) {
      u.sleep = false;
      notes.push(`${UN[u.type].n} wacht auf: Feind in der Nähe!`);
    }
  const p = P();
  if (!citiesOf(0).length && !unitsOf(0).some((u) => u.type === 'settler'))
    return finishGame(false, 'Dein Reich ist untergegangen.');
  if (!G.civs.some((c) => c.ai && c.alive))
    return finishGame(true, 'Alle Rivalen sind besiegt. Eroberungssieg!', 'herrschaft', 0);
  if (G.turn > Math.round(250 * SM()))
    return finishGame(
      score(p) >= Math.max(...G.civs.filter((c) => c.ai && c.alive).map(score)),
      'Die Zeit ist abgelaufen – entschieden wird nach Punkten.',
      'punkte',
    );
  const h = happy(p).v;
  if (h < 0)
    notes.push(
      h <= -10
        ? `Aufruhr im Reich (${h})! Kein Wachstum, Rebellen drohen.`
        : `Dein Volk ist unzufrieden (${h}). Wachstum und Produktion sinken.`,
    );
  if (polAvail(p)) notes.push('Genug Kultur für eine neue Politik.');
  meetCheck();
  if (p.alive) rollEvent(p);
}
export function finishGame(win, msg, how, cid) {
  G.over = { win, msg, how, cid };
  hooks.gameOver(win, msg);
}
