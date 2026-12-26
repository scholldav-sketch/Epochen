// Computergegner.
import { DIFF, ID, RES, TE, UN, PEOPLES, AGG } from './data.js';
import { aiInitiative } from './rules/events.js';
import { dist, nbrs, ringR } from './hex.js';
import { siteScore } from './map.js';
import {
  atWar,
  attitude,
  declareWar,
  dip,
  inCount,
  makePeace,
  met,
  power,
  spare,
  tradeCount,
} from './rules/diplomacy.js';
import { setRoute, spyAct, spyActs, spyTurn, tradeOptions, tradeTurn } from './rules/agents.js';
import {
  bestMil,
  buyCost,
  canBuy,
  canFound,
  coastal,
  found,
  itemCost,
  mkUnit,
  suggest,
  totals,
} from './rules/economy.js';
import { adopt, allPols, canRes, polCost, polInfo, polOpen, techCost } from './rules/tech.js';
import {
  attack,
  autoWork,
  canAtk,
  canUp,
  doUp,
  hostileAt,
  moveUnit,
  passable,
  winProb,
  ecost,
  path,
  uStr,
} from './rules/units.js';
import {
  G,
  SM,
  citiesOf,
  cityAt,
  civ,
  hooks,
  log,
  rnd,
  unitAt,
  unitsOf,
  room,
  unitsAt,
  STACK,
} from './state.js';

export function aiAiTrade(c, o) {
  if (rnd() > 0.12 || attitude(c, o).v < 0 || attitude(o, c).v < 0) return;
  const T30 = Math.round(30 * SM()),
    cH = (l) => spare(c.id, l) > 0 || inCount(c.id, l) > 0,
    oH = (l) => spare(o.id, l) > 0 || inCount(o.id, l) > 0;
  const give = [...tradeCount(c.id).keys()].filter((l) => spare(c.id, l) > 0 && !oH(l)),
    get = [...tradeCount(o.id).keys()].filter((l) => spare(o.id, l) > 1 && !cH(l));
  if (give.length && get.length) {
    G.deals.push({ a: c.id, b: o.id, la: give[0], lb: get[0], gpt: 0, until: G.turn + T30 });
    return;
  }
  const need = get.find(
    (l) =>
      RES[l].strat &&
      TE.some((t) => c.techs[t[0]] && Object.values(UN).some((x) => x.needs === l && x.t === t[0])),
  );
  if (need && c.gold > 40)
    G.deals.push({ a: c.id, b: o.id, la: null, lb: need, gpt: 3, until: G.turn + T30 });
}
export function aiDiplo(c) {
  const lv = AGG[G.opt?.agg ?? 1];
  for (const o of G.civs) {
    if (o === c || !o.alive || o.rebel || !met(c.id, o.id)) continue;
    const d = dip(c.id, o.id),
      r = power(c) / power(o);
    if (o.ai && !d.war) aiAiTrade(c, o);
    if (d.war) {
      const wt = G.turn - d.since,
        tired = wt > 15 * SM();
      if (wt < Math.round(5 * SM()) && c.people !== 'caral') continue;
      if (c.people === 'caral' && o.ai) {
        makePeace(c.id, o.id);
        continue;
      }
      if (o.ai) {
        if (((r < 1.2 && 1 / r < 1.5) || tired) && rnd() < (tired ? 0.15 : 0.08) * lv.peace)
          makePeace(c.id, o.id);
      } else if (
        (c.people === 'caral' || r < 0.7 || (tired && r < 1.6)) &&
        !(G.offers || []).some((x) => x.from === c.id) &&
        rnd() < (tired ? 0.15 : 0.2) * lv.peace
      )
        (G.offers = G.offers || []).push({
          type: 'peace',
          from: c.id,
          to: o.id,
          gold: r < 0.4 ? Math.round(40 * SM()) : 0,
        });
    } else {
      if (c.people === 'caral' || G.turn < d.until || G.turn < DIFF[G.diff ?? 1].war * SM() * lv.start)
        continue;
      const at = attitude(c, o),
        gd = G.diff ?? 1,
        ag = (PEOPLES[c.people] && PEOPLES[c.people].aggr) || 0; // Persönlichkeit: Angriffslust
      if (
        at.v <= [-7, -5, -4][gd] + Math.round(ag * 3) + lv.at &&
        r >= [1.8, 1.5, 1.3][gd] - ag * 0.3 + lv.r &&
        !G.civs.some((x) => x !== c && !x.rebel && x.alive && atWar(c.id, x.id)) &&
        rnd() < [0.03, 0.05, 0.08][gd] * (1 + ag) * lv.p
      )
        declareWar(
          c.id,
          o.id,
          at.items
            .filter((x) => x[1] < 0)
            .map((x) => x[0])
            .join(', '),
        );
      // Ehrgeiz: ein deutlich stärkerer Nachbar greift auch ohne Groll nach Land
      else if (
        lv.greed &&
        at.v <= 1 + Math.round(ag * 2) + lv.at &&
        r >= [2.0, 1.7, 1.45][gd] - ag * 0.3 + lv.r &&
        citiesOf(o.id).some((x) => citiesOf(c.id).some((y) => dist(x.i, y.i) <= 8)) &&
        !G.civs.some((x) => x !== c && !x.rebel && x.alive && atWar(c.id, x.id)) &&
        rnd() < [0.015, 0.03, 0.05][gd] * (1 + ag) * lv.p
      )
        declareWar(c.id, o.id, 'Gier nach eurem Land');
    }
  }
}
export function spawnRebels(c, v) {
  const cs = citiesOf(c.id);
  if (!cs.length) return;
  const ct = cs[Math.floor(rnd() * cs.length)];
  const sp = ringR(ct.i, 2).filter((j) => passable(j) && !unitAt(j) && !cityAt(j));
  if (!sp.length) return;
  if (c.id === 0) hooks.snd('unrest');
  const n = v <= -16 ? 2 : 1,
    t = bestMil(c);
  for (let k = 0; k < n && k < sp.length; k++) {
    const u = mkUnit(G.reb, t, sp[k]);
    u.vs = c.id;
    G.units.push(u);
  }
  log(
    c.id,
    `Aufruhr! ${n > 1 ? 'Rebellen erheben' : 'Ein Rebellentrupp erhebt'} sich bei ${ct.name}.`,
    c.id === 0,
  );
}
export function rebelTurn() {
  for (const u of unitsOf(G.reb)) {
    if (!G.units.includes(u)) continue;
    const adj = nbrs(u.i).filter((n) => {
      const d = unitAt(n);
      return d && d.civ !== G.reb;
    });
    if (adj.length) {
      attack(u, adj[0]);
      continue;
    }
    let cs = citiesOf(u.vs);
    if (!cs.length) cs = G.cities;
    const t = cs.slice().sort((a, b) => dist(a.i, u.i) - dist(b.i, u.i))[0];
    if (t) moveUnit(u, t.i, true);
  }
}
export function validSite(i, cid) {
  const T = G.tiles[i];
  if (T.t === 'water' || T.t === 'mount') return false;
  if (T.own !== -1 && T.own !== cid) return false;
  if (G.cities.some((c) => dist(c.i, i) < 3)) return false;
  const u = unitAt(i);
  return !u || u.civ === cid;
}
export function aiSettler(c, u) {
  if (!citiesOf(c.id).length && !canFound(u)) {
    found(u);
    return;
  }
  if (u.tgt == null || !validSite(u.tgt, c.id)) {
    let best = null,
      bs = -1e9;
    for (const i of ringR(u.i, 9)) {
      if (!validSite(i, c.id)) continue;
      const s = siteScore(i) - dist(i, u.i) * 0.9;
      if (s > bs) {
        bs = s;
        best = i;
      }
    }
    u.tgt = best;
  }
  if (u.tgt == null) {
    if (!canFound(u)) found(u);
    return;
  }
  if (u.i !== u.tgt) {
    moveUnit(u, u.tgt, false);
    if (u.goto == null && u.i !== u.tgt) u.tgt = null;
  }
  if (G.units.includes(u) && u.i === u.tgt && !canFound(u)) found(u);
}
export function aiTarget(c) {
  const cap = citiesOf(c.id).find((x) => x.cap) || citiesOf(c.id)[0];
  if (!cap) return null;
  // eine feindliche Startrampe hat Vorrang vor allem anderen
  const lt = G.cities.find((ct) => atWar(c.id, ct.civ) && (G.launches || []).some((l) => l.ct === ct.id));
  const t =
    lt || G.cities.filter((ct) => atWar(c.id, ct.civ)).sort((a, b) => dist(a.i, cap.i) - dist(b.i, cap.i))[0];
  if (!t) return null;
  if (c.tgtId !== t.id) {
    c.tgtId = t.id;
    c.go = false;
  }
  const st = citiesOf(c.id).sort((a, b) => dist(a.i, t.i) - dist(b.i, t.i))[0];
  return { city: t, stage: st ? st.i : cap.i };
}
export function aiNaval(c, u) {
  for (const n of nbrs(u.i)) {
    if (!hostileAt(n, c.id) || !canAtk(u, n)) continue;
    if (winProb(u, n).w >= 0.6) {
      attack(u, n);
      return;
    }
  }
  if (u.hp < 60) {
    u.fort = true;
    return;
  }
  if (c.war && UN[u.type].s > 4) {
    const t = G.cities
      .filter((ct) => atWar(c.id, ct.civ) && coastal(ct))
      .sort((a, b) => dist(a.i, u.i) - dist(b.i, u.i))[0];
    if (t) {
      const w = nbrs(t.i)
        .filter((n) => G.tiles[n].t === 'water' && room(n, c.id))
        .sort((a, b) => dist(a, u.i) - dist(b, u.i))[0];
      if (w != null) {
        moveUnit(u, w, false);
        u.goto = null;
        return;
      }
    }
  }
  const home = citiesOf(c.id).filter(coastal)[0];
  if (home && dist(u.i, home.i) > 3) {
    const w = nbrs(home.i).find((n) => G.tiles[n].t === 'water' && room(n, c.id));
    if (w != null) {
      moveUnit(u, w, false);
      u.goto = null;
      return;
    }
  }
  u.fort = true;
}
// Besatzung einer Stadt: die besten Verteidiger bleiben (im Krieg zwei, sonst einer), der Rest darf ausrücken
function isGarrison(c, u) {
  const ct = cityAt(u.i);
  if (!ct || ct.civ !== c.id) return false;
  const gar = unitsAt(u.i)
    .filter((x) => x.civ === c.id && UN[x.type].s > 0 && !UN[x.type].naval)
    .sort((a, b) => uStr(b, true) - uStr(a, true));
  return gar.indexOf(u) < (c.war ? 2 : 1);
}
// Sammelpunkt vor der Bereitstellungsstadt, Richtung Ziel: dort bildet die Armee einen Stapel
function rallyTile(c, tg) {
  if (c.rally && c.rally.t === tg.city.id && room(c.rally.i, c.id)) return c.rally.i;
  const cand = [tg.stage, ...nbrs(tg.stage)].filter(
    (n) => passable(n) && room(n, c.id) && (!cityAt(n) || cityAt(n).civ === c.id),
  );
  if (!cand.length) return tg.stage;
  cand.sort((a, b) => dist(a, tg.city.i) - dist(b, tg.city.i));
  c.rally = { t: tg.city.id, i: cand[0] };
  return cand[0];
}
// Ein Stapel zieht geschlossen: so weit, wie die langsamste Einheit kommt; am Ziel greifen die
// besten Angreifer an, der beste Verteidiger hält sich zurück, solange andere angreifen können
function groupMarch(c, u, tg) {
  const grp = unitsAt(u.i).filter((x) => x.civ === c.id && UN[x.type].s > 0 && !UN[x.type].naval && x.mp > 0);
  for (const x of grp) x.gt = G.turn;
  const goal = tg.city.i;
  if (dist(u.i, goal) === 1) {
    const def = grp.reduce((b, x) => (uStr(x, true) > uStr(b, true) ? x : b), grp[0]);
    const atk = grp
      .filter((x) => x !== def || grp.length === 1)
      .sort((a, b) => winProb(b, goal).w - winProb(a, goal).w);
    for (const x of atk) {
      if (!G.units.includes(x) || x.mp <= 0) continue;
      const ct = cityAt(goal);
      if (ct && ct.civ === c.id) break;
      if (winProb(x, goal).w >= 0.3 || (ct && ct.hp < 40)) attack(x, goal);
    }
    for (const x of grp) if (G.units.includes(x) && x.mp > 0 && x.i === u.i) x.fort = true;
    return;
  }
  const p = path(u, goal);
  if (!p) {
    moveUnit(u, goal, true);
    return;
  }
  const mp = Math.min(...grp.map((x) => x.mp));
  let spent = 0,
    cur = u.i,
    dest = u.i;
  for (const n of p) {
    if (hostileAt(n, c.id) || n === goal) break;
    if (unitsAt(n).filter((x) => x.civ === c.id).length + grp.length > STACK) break;
    spent += ecost(cur, n, u);
    if (spent > mp + 0.01) break;
    cur = n;
    dest = n;
  }
  if (dest === u.i) {
    moveUnit(u, goal, true);
    return;
  }
  for (const x of grp) moveUnit(x, dest, false);
}
// Händler: besten Handelsweg wählen und pendeln
function aiTrader(c, u) {
  if (!u.route) {
    const o = tradeOptions(u);
    if (!o.length || !setRoute(u, o[0].ct.id)) return;
  }
  tradeTurn(u);
}
// Spion: Stadt eines Reiches mit mehr Wissen unterwandern, warten, dann zuschlagen
function aiSpy(c, u) {
  if (u.in != null) {
    spyTurn(u);
    if (!G.units.includes(u) || u.in == null) return;
    const acts = spyActs(u),
      ok = (k) => acts.find((a) => a.k === k && a.ok);
    const ct = G.cities.find((x) => x.id === u.in),
      o = civ(ct.civ);
    if ((G.launches || []).some((l) => l.ct === ct.id) && ok('sab')) spyAct(u, 'sab');
    else if (ok('tech')) spyAct(u, 'tech');
    else if (u.t >= 3 && o.gold > 80 && rnd() < 0.35) spyAct(u, 'gold');
    else if (u.t >= 9) spyAct(u, ok('gold') && o.gold > 30 ? 'gold' : 'sab');
    return;
  }
  // eigene Startrampe bewachen, fremde unterwandern
  const own = (G.launches || []).find((l) => l.cid === c.id),
    rival = (G.launches || []).find((l) => l.cid !== c.id && met(c.id, l.cid));
  if (own && !rival) {
    const oc = G.cities.find((x) => x.id === own.ct);
    if (oc && u.i === oc.i) u.guard = true;
    else if (oc) moveUnit(u, oc.i, false);
    return;
  }
  if (rival && u.tgt !== rival.ct) u.tgt = rival.ct;
  const tg = G.cities.find((x) => x.id === u.tgt);
  if (!tg || tg.civ === c.id || civ(tg.civ).rebel) {
    const cs = G.cities
      .filter((x) => x.civ !== c.id && !civ(x.civ).rebel && met(c.id, x.civ))
      .map((x) => ({
        x,
        v:
          Object.keys(civ(x.civ).techs).filter((k) => !c.techs[k]).length * 3 -
          dist(x.i, u.i) * 0.4 +
          (civ(x.civ).ai ? 0 : 2),
      }))
      .sort((a, b) => b.v - a.v);
    if (!cs.length) return;
    u.tgt = cs[0].x.id;
  }
  const t2 = G.cities.find((x) => x.id === u.tgt);
  moveUnit(u, t2.i, false);
  if (u.goto == null && u.in == null && u.i !== t2.i) u.tgt = null;
}
export function aiUnit(c, u) {
  if (u.gt === G.turn) return;
  if (UN[u.type].trade) return aiTrader(c, u);
  if (UN[u.type].spy) return aiSpy(c, u);
  if (u.type === 'settler') return aiSettler(c, u);
  if (UN[u.type].wk) {
    autoWork(u);
    return;
  }
  if (UN[u.type].naval) return aiNaval(c, u);
  if (u.type === 'scout') {
    // Ruinen in der Nähe gezielt ansteuern
    let rb = -1;
    for (const j of ringR(u.i, 5))
      if (G.tiles[j].ruin && room(j, c.id) && (rb < 0 || dist(j, u.i) < dist(rb, u.i))) rb = j;
    if (rb >= 0) {
      moveUnit(u, rb, false);
      if (u.mp <= 0) return;
    }
    for (let k = 0; k < 3 && u.mp > 0; k++) {
      const ns = nbrs(u.i).filter((n) => passable(n) && room(n, c.id) && !cityAt(n));
      if (!ns.length) break;
      moveUnit(u, ns[Math.floor(rnd() * ns.length)], false);
    }
    return;
  }
  {
    const r = canUp(u);
    if (r && !r.why && c.gold > r.cost + 40) {
      doUp(u);
      return;
    }
  }
  for (const n of nbrs(u.i)) {
    if (!hostileAt(n, c.id)) continue;
    const e = unitAt(n),
      w = winProb(u, n).w;
    if (w >= 0.6 || (e && civ(e.civ).rebel && w >= 0.4)) {
      attack(u, n);
      return;
    }
  }
  const here = cityAt(u.i);
  if (here && here.civ === c.id && (isGarrison(c, u) || !(c.war && c.people !== 'caral'))) {
    u.fort = true;
    return;
  }
  const empty = citiesOf(c.id)
    .filter((ct) => !unitAt(ct.i))
    .sort((a, b) => dist(a.i, u.i) - dist(b.i, u.i))[0];
  if (empty) {
    moveUnit(u, empty.i, false);
    return;
  }
  const rb = unitsOf(G.reb)
    .filter((x) => dist(x.i, u.i) <= 5)
    .sort((a, b) => dist(a.i, u.i) - dist(b.i, u.i))[0];
  if (rb) {
    moveUnit(u, rb.i, true);
    return;
  }
  if (u.hp < 60) {
    u.fort = true;
    return;
  }
  if (c.war && c.people !== 'caral') {
    const tg = aiTarget(c);
    if (tg) {
      const army = unitsOf(c.id).filter((x) => UN[x.type].s > 4 && !UN[x.type].naval && !isGarrison(c, x));
      const rp = rallyTile(c, tg);
      const near = army.filter((x) => dist(x.i, rp) <= 1).length;
      if (!c.go && army.length >= 3 && near >= Math.min(STACK - 1, army.length)) c.go = true;
      if (c.go && army.length < 2) c.go = false;
      if (c.go) {
        groupMarch(c, u, tg);
        return;
      }
      // sammeln: auf den Sammelpunkt ziehen, dort einen Stapel bilden
      if (u.i !== rp) {
        moveUnit(u, rp, false);
        if (u.i !== rp && dist(u.i, rp) <= 1) u.fort = true;
        return;
      }
      u.fort = true;
      return;
    }
  }
  const cap = citiesOf(c.id).find((x) => x.cap) || citiesOf(c.id)[0];
  if (cap && dist(u.i, cap.i) > 3) {
    moveUnit(u, cap.i, false);
    return;
  }
  u.fort = true;
}
// Gold ausgeben statt horten: über einer Rücklage Bauaufträge kaufen (im Krieg zuerst Truppen)
function aiBuy(c) {
  const cs = citiesOf(c.id),
    reserve = Math.round((40 + 15 * cs.length) * SM());
  if (totals(c).g <= 0) return;
  for (let n = 0; n < (c.gold > reserve * 3 ? 5 : 2) && c.gold > reserve; n++) {
    const war = G.civs.some((o) => o !== c && o.alive && !o.rebel && atWar(c.id, o.id));
    const cand = cs
      .filter((ct) => canBuy(ct) && ct.prodP < itemCost(ct.build))
      .map((ct) => ({ ct, cost: buyCost(ct), mil: !!(UN[ct.build] && UN[ct.build].s > 0) }))
      .filter((x) => x.cost > 0 && c.gold - x.cost >= reserve * 0.5)
      .sort((a, b) => (war ? b.mil - a.mil : 0) || a.cost - b.cost);
    if (!cand.length) return;
    const x = cand[0];
    c.gold -= x.cost;
    x.ct.prodP = Math.max(x.ct.prodP, itemCost(x.ct.build));
  }
}
// Warnung an Menschen: ein unfreundlicher Nachbar rüstet stark auf
function armsWatch(c) {
  if (G.turn % 10) return;
  const pw = power(c),
    prev = c.pw0 || pw;
  c.pw0 = pw;
  if (pw < prev * 1.35) return;
  for (const h of G.civs)
    if (!h.ai && !h.rebel && h.alive && met(c.id, h.id) && !atWar(c.id, h.id) && attitude(c, h).v <= -2)
      log(h.id, `Achtung: ${c.name} rüstet stark auf – und ist euch nicht wohlgesinnt.`);
}
// Raumschiffstart eines Rivalen: Krieg erklären, wenn es Aussicht gibt, ihn zu verhindern
function launchWatch(c) {
  for (const l of G.launches || []) {
    if (l.cid === c.id || !met(c.id, l.cid) || atWar(c.id, l.cid)) continue;
    const ct = G.cities.find((x) => x.id === l.ct);
    if (!ct) continue;
    const near = citiesOf(c.id).some((x) => dist(x.i, ct.i) <= 14),
      r = power(c) / Math.max(1, power(civ(l.cid)));
    const d = dip(c.id, l.cid);
    if (near && r >= 0.7 && G.turn >= d.until && rnd() < 0.3)
      declareWar(c.id, l.cid, 'Euer Raumschiff darf nicht starten');
  }
}
export function aiTurn(c) {
  aiDiplo(c);
  launchWatch(c);
  armsWatch(c);
  aiInitiative(c);
  if (!c.res) {
    const av = TE.filter((t) => canRes(c, t[0])).sort((a, b) => techCost(a[0], c) - techCost(b[0], c));
    if (av.length) c.res = av[Math.floor(rnd() * Math.min(2, av.length))][0];
  }
  if (c.techs.industry && !c.ideo) {
    c.ideo = ID[Math.floor(rnd() * 3)].id;
    log(c.id, `${c.name} wendet sich der Ideologie ${ID.find((d) => d.id === c.ideo).n} zu.`, 1);
  }
  for (let g = 0; g < 3 && c.cult >= polCost(c); g++) {
    const av = allPols().filter((id) => polOpen(c, id));
    if (!av.length) break;
    const pref = av.filter((id) => polInfo(id).j > 0 || polInfo(id).ideo);
    const pool = pref.length && rnd() < 0.6 ? pref : av;
    adopt(c, pool[Math.floor(rnd() * pool.length)]);
  }
  for (const ct of citiesOf(c.id)) if (!ct.build) ct.build = suggest(ct);
  aiBuy(c);
  const mil = unitsOf(c.id).filter((u) => UN[u.type].s > 4).length;
  c.war =
    G.civs.some((o) => !o.rebel && o.alive && atWar(c.id, o.id)) && mil + 1 >= citiesOf(c.id).length + 2;
  for (const u of unitsOf(c.id)) {
    if (G.units.includes(u) && u.mp > 0) aiUnit(c, u);
  }
}
