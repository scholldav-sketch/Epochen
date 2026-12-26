// Regeln: Spielstart, Rundenablauf, Spielende.
import { aiTurn, rebelTurn } from '../ai.js';
import { DIFF, IMP, LINES, PEOPLES, PEOPLE_KEYS, RES, TE, UN, USTART } from '../data.js';
import { dist, nbrs } from '../hex.js';
import { genMap, pickStarts, MAPSIZE } from '../map.js';
import { isEnemy, meetCheck, processDeals } from './diplomacy.js';
import { happy, mkUnit, mvOf, score, upkeep, launchTick } from './economy.js';
import { polAvail } from './tech.js';
import { placeRuins, rollEvent, vicOn, victoryCheck, victoryWarnings } from './events.js';
import { autoWork, checkAlive, explore, moveUnit, visible } from './units.js';
import { G, P, SM, citiesOf, civ, hooks, log, notes, setG, setNotes, unitsOf } from '../state.js';
import { focus, humans } from './hotseat.js';
import { spyTurn, tradeTurn } from './agents.js';

export function createGame(n, d, sp, pk, op, mo) {
  mo = mo || {};
  // Hotseat: Plätze (1..n), die ebenfalls von Menschen gespielt werden
  const hum = (mo.hum || []).filter((k) => k > 0 && k <= n);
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
      // vic: Siegbedingungen an/aus; era: Startzeitalter (0–4); res: Ressourcen 0 wenig, 1 normal, 2 viel
      opt: {
        ev: mo.ev ?? 2,
        ru: mo.ru ?? 2,
        vic: mo.vic || null,
        era: mo.era || 0,
        res: mo.res ?? 1,
        agg: mo.agg ?? 1,
      },
      hot: hum.length > 0,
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
      uz: 1,
    });
    genMap(Math.floor(Math.random() * 1e9), mo.type || 'cont', mo.res ?? 1);
    const st = pickStarts(n + 1);
    if (st.length < n + 1) continue;
    for (let k = 0; k <= n; k++) {
      const d = PEOPLES[picks[k]],
        uz = (mo.era || 0) < 0,
        techs = uz ? {} : { agri: 1 };
      // Urzeit-Start: eine Urzeit-Technologie, die Antike-Technologien des Volkes folgen mit der Sesshaftigkeit
      if (uz) techs[USTART[picks[k]] || 'fire'] = 1;
      else for (const t of d.start || []) techs[t] = 1;
      // späteres Startzeitalter: alles Wissen der früheren Epochen
      for (const t of TE) if (t[2] < (mo.era || 0)) techs[t[0]] = 1;
      G.civs.push({
        id: k,
        people: picks[k],
        name: d.n,
        color: d.c,
        tx: d.tx,
        names: d.cn,
        ni: 0,
        seat: k,
        ai: k > 0 && !hum.includes(k),
        alive: true,
        gold: (k > 0 && !hum.includes(k) ? 10 : 15) + 60 * Math.max(0, mo.era || 0),
        techs,
        ...(uz && d.start && d.start.length ? { ust: [...d.start] } : {}),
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
    const era = Math.max(0, mo.era || 0);
    st.forEach((s, k) => {
      G.units.push(mkUnit(k, 'settler', s));
      const fr = nbrs(s).filter((j) => !['water'].includes(G.tiles[j].t));
      // beste Fußtruppe, die das Reich zu Beginn kennt
      const foot = LINES[0].filter((u) => !UN[u].t || G.civs[k].techs[UN[u].t]).pop() || 'warrior';
      if (fr[0] != null) G.units.push(mkUnit(k, era ? foot : 'warrior', fr[0]));
      // an der Küste fehlen oft Nachbarfelder: dann aufs Startfeld (bis zu 5 Einheiten dürfen dort stehen)
      if (era) G.units.push(mkUnit(k, 'settler', fr[3] ?? s));
      if (era) G.units.push(mkUnit(k, 'worker', fr[4] ?? s));
      if (fr[1] != null) G.units.push(mkUnit(k, 'scout', fr[1]));
      if (G.civs[k].ai && DIFF[d].extra && fr[2] != null)
        G.units.push(mkUnit(k, era ? foot : 'warrior', fr[2]));
    });
    placeRuins(st);
    G.seen = new Array(G.W * G.H).fill(0);
    visible();
    for (const c of G.civs)
      if (!c.ai && !c.rebel) log(c.id, 'Dein Volk sucht einen Ort für seine erste Stadt.');
    return true;
  }
  return false;
}
export function runTurn() {
  worldTurn();
  if (!G.over) humanPhase();
}
// Hotseat: der Mensch auf Platz 0 beendet seinen Zug. Gibt zurück, ob eine neue Runde begonnen hat.
export function hotEnd() {
  setNotes([]);
  const cur = G.civs[0],
    nx = humans().find((h) => h.seat > cur.seat);
  if (nx) {
    focus(nx.id);
    visible();
    return false;
  }
  let hs = humans();
  focus(hs[0].id);
  worldTurn();
  if (G.over) return true;
  for (const h of humans()) {
    focus(h.id);
    visible();
    humanPhase();
    if (G.over) return true;
  }
  hs = humans();
  if (hs.length) focus(hs[0].id);
  // Hinweise des ersten Menschen ebenfalls ins Postfach, damit sie nach der Übergabe erscheinen
  if (notes.length) G.civs[0].inbox = (G.civs[0].inbox || []).concat(notes);
  setNotes([]);
  visible();
  return true;
}
// Sieg eines Reiches: im Hotseat kommt ein siegreicher Mensch auf Platz 0
export function winFor(cid, msg, how) {
  if (G.hot && !civ(cid).ai) {
    focus(cid);
    return finishGame(true, `${G.civs[0].name} gewinnt: ${msg}`, how, 0);
  }
  return finishGame(cid === 0, cid === 0 ? msg : `${G.civs[cid].name} gewinnt: ${msg}`, how, cid);
}
// Die Welt zieht: KI, Rebellen, Wirtschaft aller Reiche, Verträge, Sieg, nächste Runde
export function worldTurn() {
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
  if (vc) return winFor(vc.cid, vc.msg, vc.how);
  const lc = launchTick();
  if (lc != null) return winFor(lc, 'Das Raumschiff hat abgehoben. Wissenschaftssieg!', 'raumschiff');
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
  if (G.hot) {
    const alive = G.civs.filter((c) => c.alive && !c.rebel);
    if (alive.length === 1)
      return winFor(alive[0].id, 'Alle Rivalen sind besiegt. Eroberungssieg!', 'herrschaft');
    if (vicOn('punkte') && G.turn > Math.round(250 * SM())) {
      const best = alive.reduce((b, c) => (score(c) > score(b) ? c : b), alive[0]);
      return winFor(best.id, 'Die Zeit ist abgelaufen – entschieden wurde nach Punkten.', 'punkte');
    }
  }
}
// Was nach der Weltrunde für den Menschen auf Platz 0 geschieht
export function humanPhase() {
  // Händler ziehen ihre Wege, Spione warten in fremden Städten
  let tg = 0;
  for (const u of unitsOf(0)) {
    if (u.route) tg += tradeTurn(u);
    else if (u.in != null) spyTurn(u);
  }
  if (tg) notes.push(`Handel: +${tg} Gold`);
  for (const u of unitsOf(0)) {
    if (u.work || u.route || u.in != null) continue;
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
  if (!citiesOf(0).length && !unitsOf(0).some((u) => u.type === 'settler')) {
    if (!G.hot) return finishGame(false, 'Dein Reich ist untergegangen.');
    p.alive = false;
    G.units = G.units.filter((u) => u.civ !== 0);
    log(0, `${p.name} ist untergegangen.`, 1);
    if (!humans().length) return finishGame(false, 'Alle Reiche der Spieler sind untergegangen.');
    return;
  }
  if (G.hot) {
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
    return;
  }
  if (!G.civs.some((c) => c.ai && c.alive))
    return finishGame(true, 'Alle Rivalen sind besiegt. Eroberungssieg!', 'herrschaft', 0);
  if (vicOn('punkte') && G.turn > Math.round(250 * SM()))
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
