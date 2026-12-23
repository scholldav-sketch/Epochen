// Regeln: Händler (Handelswege zu Land und zur See) und Spione.
import { BU, TD, TER, UN } from '../data.js';
import { dist } from '../hex.js';
import { atWar, met } from './diplomacy.js';
import { addAtt, addHap, eraOf } from './events.js';
import { launchOf, sabotageLaunch } from './economy.js';
import { canRes, learn } from './tech.js';
import { hostileAt, isRoad, landDist, removeUnit } from './units.js';
import { G, SM, citiesOf, cityAt, civ, log, notes, rnd } from '../state.js';
import { Heap, nbrs } from '../hex.js';

const city = (id) => G.cities.find((c) => c.id === id);

// ---------- Händler ----------
// Handelswege je Stadt: 1, Markt +1, Hafen +1
export function routeCap(ct) {
  let n = 1 + (ct.blds.market ? 1 : 0) + (ct.blds.harbor ? 1 : 0);
  for (const k in ct.blds) if (BU[k] && BU[k].routes) n += BU[k].routes;
  return n;
}
export function tradersOf(ct) {
  return G.units.filter((u) => UN[u.type].trade && u.home === ct.id).length;
}
// Wasser für Händler: mit Navigation überall, mit Seefahrt nur in Küstennähe
export function seaOk(cid, i) {
  const c = civ(cid);
  if (c.techs.navigation) return true;
  return !!c.techs.sailing && landDist(i) <= 2;
}
// Kosten eines Schrittes a → b für einen Händler (Infinity = nicht möglich).
// An Bord und von Bord geht es nur in Städten (Häfen).
// Prüfungen, die nur vom Zielfeld abhängen (je Wegsuche zwischengespeichert): 1 = frei, 2 = gesperrt
function tileOk(cid, b, goal) {
  const ct = cityAt(b);
  if (hostileAt(b, cid)) return 2;
  if (ct && b !== goal && ct.civ !== cid) return 2;
  if (cid === 0 && !G.seen[b]) return 2;
  if (G.tiles[b].t === 'water' && !seaOk(cid, b)) return 2;
  return 1;
}
export function tradeStep(cid, a, b, goal, cache) {
  const A = G.tiles[a],
    B = G.tiles[b],
    wa = A.t === 'water',
    wb = B.t === 'water';
  if (cache) {
    if (!cache[b]) cache[b] = tileOk(cid, b, goal);
    if (cache[b] === 2) return Infinity;
  } else if (tileOk(cid, b, goal) === 2) return Infinity;
  const ct = cityAt(b);
  if (wb) {
    if (!wa && !cityAt(a)) return Infinity;
    return 0.5;
  }
  if (wa) return ct ? 0.5 : Infinity;
  return isRoad(a) && isRoad(b) ? 1 / 3 : TER[B.t].mv;
}
export function tradePath(cid, from, to, max = 40) {
  const N = G.W * G.H,
    d = new Float64Array(N).fill(Infinity),
    pv = new Int32Array(N).fill(-1);
  d[from] = 0;
  const open = new Heap(),
    cache = new Int8Array(N),
    h = (i) => dist(i, to) / 3;
  open.push(h(from), from);
  while (open.size) {
    const cur = open.pop();
    if (cur === to) break;
    if (d[cur] > max) continue;
    for (const n of nbrs(cur)) {
      const nd = d[cur] + tradeStep(cid, cur, n, to, cache);
      if (nd < d[n]) {
        d[n] = nd;
        pv[n] = cur;
        open.push(nd + h(n), n);
      }
    }
  }
  if (d[to] === Infinity || d[to] > max) return null;
  const p = [];
  for (let c = to; c !== from; c = pv[c]) p.unshift(c);
  return { p, cost: d[to], sea: p.some((i) => G.tiles[i].t === 'water') };
}
// Ertrag einer Fahrt zur Partnerstadt (bei der Rückkehr gibt es die Hälfte davon noch einmal)
export function tradeYield(home, dst, info) {
  const foreign = dst.civ !== home.civ;
  let y = 2 + info.cost * 0.6;
  if (foreign) y *= 1.5;
  if (info.sea) y *= 1.2;
  y *= 1 + 0.15 * eraOf(civ(home.civ));
  y *= 1 + 0.03 * dst.pop;
  return {
    me: Math.round(y),
    back: Math.round(y * 0.5),
    them: foreign ? Math.round(y * 0.5) : 0,
    sci: foreign ? Math.round(y * 0.2) : 0,
    turns: Math.max(1, Math.ceil(info.cost / UN.trader.mv)),
    sea: info.sea,
  };
}
export function homeOf(u) {
  let h = city(u.home);
  if (!h || h.civ !== u.civ) {
    const ct = cityAt(u.i);
    h = ct && ct.civ === u.civ ? ct : null;
  }
  return h;
}
// mögliche Partnerstädte, beste zuerst
export function tradeOptions(u) {
  const home = homeOf(u);
  if (!home) return [];
  const out = [];
  for (const dst of G.cities) {
    if (dst === home || civ(dst.civ).rebel) continue;
    if (dst.civ !== u.civ && (!met(u.civ, dst.civ) || atWar(u.civ, dst.civ))) continue;
    if (dist(home.i, dst.i) > 22) continue;
    const info = tradePath(u.civ, home.i, dst.i);
    if (!info) continue;
    out.push({ ct: dst, info, y: tradeYield(home, dst, info) });
  }
  return out.sort((a, b) => b.y.me + b.y.sci - (a.y.me + a.y.sci)).slice(0, 8);
}
export function setRoute(u, dstId) {
  const home = homeOf(u);
  if (!home) return false;
  const dst = city(dstId),
    info = dst && tradePath(u.civ, home.i, dst.i);
  if (!info) return false;
  u.home = home.id;
  u.route = { to: dstId, back: u.i === dst.i, y: tradeYield(home, dst, info) };
  u.goto = null;
  u.auto = false;
  u.sleep = false;
  return true;
}
export function stopRoute(u, why) {
  if (!u.route) return;
  const dst = city(u.route.to);
  u.route = null;
  if (why) log(u.civ, `Handelsweg${dst ? ' nach ' + dst.name : ''} beendet: ${why}.`);
}
// Händler eine Runde weiterziehen lassen. Gibt das eingenommene Gold zurück.
export function tradeTurn(u) {
  if (!u.route || u.mp <= 0) return 0;
  const c = civ(u.civ);
  // im Krieg in einer feindlichen Stadt festgesetzt
  const here = cityAt(u.i);
  if (here && here.civ !== u.civ && atWar(u.civ, here.civ)) {
    log(u.civ, `Euer Händler wurde in ${here.name} festgesetzt.`);
    removeUnit(u);
    return 0;
  }
  let home = homeOf(u);
  if (!home) {
    home = citiesOf(u.civ)[0];
    if (!home) return (removeUnit(u), 0);
    u.home = home.id;
  }
  const dst = city(u.route.to);
  if (!dst || dst === home) return (stopRoute(u, 'die Partnerstadt gibt es nicht mehr'), 0);
  if (dst.civ !== u.civ && (atWar(u.civ, dst.civ) || civ(dst.civ).rebel))
    return (stopRoute(u, `Krieg mit ${civ(dst.civ).name}`), 0);
  const tgt = u.route.back ? home : dst;
  const pth = tradePath(u.civ, u.i, tgt.i, 80);
  if (!pth) {
    u.stuck = (u.stuck || 0) + 1;
    if (u.stuck > 3) stopRoute(u, 'der Weg ist versperrt');
    return 0;
  }
  u.stuck = 0;
  for (const n of pth.p) {
    if (u.mp <= 0) break;
    u.mp = Math.max(0, u.mp - tradeStep(u.civ, u.i, n, tgt.i));
    if (u.mp < 0.01) u.mp = 0;
    u.i = n;
  }
  let got = 0;
  if (u.i === tgt.i) {
    const y = u.route.y || { me: 5, back: 3, them: 0, sci: 0 };
    if (!u.route.back) {
      c.gold += y.me;
      got += y.me;
      if (dst.civ !== u.civ) {
        civ(dst.civ).gold += y.them;
        if (c.res) c.resP = (c.resP || 0) + y.sci;
      }
    } else {
      c.gold += y.back;
      got += y.back;
    }
    u.route.back = !u.route.back;
    u.mp = 0;
  }
  // auf hoher See: Gefahr durch Sturm und Piraten
  if (G.tiles[u.i].t === 'water' && landDist(u.i) > 2 && rnd() < 0.02) {
    log(u.civ, 'Ein Handelsschiff ist im Sturm gesunken.');
    removeUnit(u);
  }
  return got;
}

// ---------- Spione ----------
export function infiltrate(u, ct) {
  u.i = ct.i;
  u.in = ct.id;
  u.t = 0;
  u.mp = 0;
  u.goto = null;
  u.guard = false;
  log(u.civ, `Euer Spion hat sich in ${ct.name} eingeschlichen.`);
}
// eigene Spione auf Abwehr in der Stadt
export function guardsIn(ct) {
  return G.units.filter((x) => x.civ === ct.civ && UN[x.type].spy && x.guard && x.i === ct.i && x.in == null)
    .length;
}
export function catchChance(u, ct) {
  return Math.min(0.4, 0.03 + 0.015 * (u.t || 0) + 0.12 * guardsIn(ct) + (ct.cap ? 0.03 : 0));
}
export function actChance(u, ct) {
  return Math.max(0.4, 0.9 - 0.25 * guardsIn(ct));
}
export function spyGold(u, ct) {
  const o = civ(ct.civ);
  // Anteil wächst mit der Zeit, gedeckelt (die KI hortet oft viel Gold)
  const t = u.t || 0;
  return Math.max(0, Math.round(Math.min(o.gold * 0.5, 5 + o.gold * 0.05 * t, (25 + 15 * t) * SM())));
}
export function stealable(u, ct) {
  const me = civ(u.civ),
    o = civ(ct.civ),
    all = Object.keys(o.techs).filter((k) => TD[k] && !me.techs[k]);
  const ok = all.filter((k) => canRes(me, k));
  return ok.length ? ok : all;
}
// Aktionen: [Schlüssel, Name, nötige Runden in der Stadt, Beschreibung]
export function spyActs(u) {
  const ct = city(u.in);
  if (!ct) return [];
  const st = stealable(u, ct);
  return [
    ['look', 'Auskundschaften', 0, 'Gebäude, Truppen und Bauvorhaben ansehen – ohne Risiko'],
    ['gold', 'Gold stehlen', 2, `etwa ${spyGold(u, ct)} Gold – je länger dein Spion bleibt, desto mehr`],
    [
      'sab',
      'Sabotage',
      3,
      launchOf(ct)
        ? `Startrampe sabotieren: der Raumschiffstart verzögert sich um ${Math.max(1, Math.round(3 * SM()))} Runden`
        : 'Das Bauvorhaben der Stadt verliert seinen ganzen Fortschritt',
    ],
    [
      'riot',
      'Unruhe stiften',
      4,
      `Das Reich ${civ(ct.civ).name} wird für ${Math.round(8 * SM())} Runden unzufriedener`,
    ],
    [
      'tech',
      'Technologie stehlen',
      6,
      st.length
        ? `eine von ${st.length} Technologien, die ihr noch nicht kennt`
        : 'Sie wissen nichts, was ihr nicht kennt',
    ],
  ].map(([k, n, t, d]) => ({ k, n, t, d, ok: (u.t || 0) >= t && (k !== 'tech' || st.length > 0) }));
}
// zurück in die nächste eigene Stadt
export function exfiltrate(u) {
  const cs = citiesOf(u.civ);
  if (!cs.length) return removeUnit(u);
  const h = cs.reduce((b, x) => (dist(x.i, u.i) < dist(b.i, u.i) ? x : b));
  u.in = null;
  u.i = h.i;
  u.t = 0;
  u.mp = 0;
}
function caught(u, ct, during) {
  const o = civ(ct.civ),
    me = civ(u.civ);
  removeUnit(u);
  log(u.civ, `Euer Spion wurde in ${ct.name} ${during ? 'auf frischer Tat ' : ''}gefasst.`);
  log(ct.civ, `In ${ct.name} wurde ein Spion aus ${me.name} gefasst!`);
  if (o.ai) addAtt(o, u.civ, 'Hat uns ausspioniert', -4, 30);
}
// Runde eines Spions: Zeit in der Stadt zählt, Entdeckungsgefahr wächst
export function spyTurn(u) {
  if (u.in == null) return;
  const ct = city(u.in);
  if (!ct || ct.civ === u.civ) {
    exfiltrate(u);
    return;
  }
  u.t = (u.t || 0) + 1;
  if (rnd() < catchChance(u, ct)) return caught(u, ct, false);
  if (u.civ === 0) {
    const nw = spyActs(u).filter((a) => a.t === u.t && a.ok);
    if (nw.length) notes.push(`Dein Spion in ${ct.name} kann jetzt: ${nw.map((a) => a.n).join(', ')}.`);
  }
}
// Aktion ausführen. Gibt einen Ergebnistext zurück.
export function spyAct(u, k) {
  const ct = city(u.in);
  const a = spyActs(u).find((x) => x.k === k);
  if (!ct || !a || !a.ok) return null;
  if (k === 'look') return 'look';
  const me = civ(u.civ),
    o = civ(ct.civ);
  if (rnd() > actChance(u, ct)) {
    caught(u, ct, true);
    return `Die Aktion ist gescheitert – euer Spion wurde in ${ct.name} gefasst.`;
  }
  // die Spur führt nicht immer zum Täter
  const known = rnd() < 0.5,
    by = known ? ` Die Spur führt nach ${me.name}.` : '';
  let r = '';
  if (k === 'gold') {
    const g = spyGold(u, ct);
    o.gold -= g;
    me.gold += g;
    r = `Euer Spion hat in ${ct.name} ${g} Gold gestohlen.`;
    log(ct.civ, `Aus der Schatzkammer von ${ct.name} wurden ${g} Gold gestohlen!${by}`);
  } else if (k === 'sab') {
    ct.prodP = 0;
    const lr = sabotageLaunch(ct);
    r = lr
      ? `Sabotage an der Startrampe in ${ct.name}: Der Raumschiffstart verzögert sich um ${lr} Runden!`
      : `Sabotage in ${ct.name}: Das Bauvorhaben fängt von vorn an.`;
    log(
      ct.civ,
      lr
        ? `Sabotage an der Startrampe in ${ct.name}! Der Start verzögert sich um ${lr} Runden.${by}`
        : `Sabotage in ${ct.name}: Das Bauvorhaben ist zerstört!${by}`,
    );
  } else if (k === 'riot') {
    addHap(o, `Unruhe in ${ct.name}`, -3, 8);
    r = `In ${ct.name} gärt es – das Reich ${o.name} ist unzufrieden.`;
    log(ct.civ, `Aufwiegler schüren Unruhe in ${ct.name}.${by}`);
  } else if (k === 'tech') {
    const st = stealable(u, ct),
      t = st[Math.floor(rnd() * st.length)];
    learn(me, t);
    r = `Euer Spion hat in ${ct.name} das Wissen über ${TD[t].n} erbeutet!`;
    log(ct.civ, `Aus ${ct.name} wurden Pläne gestohlen (${TD[t].n}).${by}`);
  }
  if (known && o.ai) addAtt(o, u.civ, 'Spionage', -3, 25);
  log(u.civ, r);
  exfiltrate(u);
  return r;
}
// Stadt erobert oder zerstört: Spione darin kehren heim
export function releaseSpies(ct) {
  for (const x of G.units.filter((x) => x.in === ct.id)) exfiltrate(x);
}
