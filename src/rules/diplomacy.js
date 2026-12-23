// Regeln: Kontakt, Krieg und Frieden, Handel, Haltung.
import { BU, RES, UN } from '../data.js';
import { dist, nbrs, ringR } from '../hex.js';
import { happy, resVis, score, suggest } from './economy.js';
import { wondersOf } from './events.js';
import { G, P, SM, citiesOf, civ, hooks, log, rnd, unitAt, unitsOf } from '../state.js';

export function dkey(a, b) {
  return a < b ? a + '-' + b : b + '-' + a;
}
export function dip(a, b) {
  G.dip = G.dip || {};
  const k = dkey(a, b);
  return G.dip[k] || (G.dip[k] = { met: false, war: false, since: 0, until: 0, decl: {} });
}
export function atWar(a, b) {
  return a !== b && !civ(a).rebel && !civ(b).rebel && dip(a, b).war;
}
export function isEnemy(a, b) {
  return a !== b && (civ(a).rebel || civ(b).rebel || dip(a, b).war);
}
export function met(a, b) {
  return dip(a, b).met;
}
export function resCount(cid, f) {
  const m = new Map();
  G.tiles.forEach((T) => {
    if (T.own === cid && T.r && f(RES[T.r]) && resVis(T.r, cid)) {
      const o = m.get(T.r) || { n: 0, imp: false };
      o.n++;
      if (T.imp) o.imp = true;
      m.set(T.r, o);
    }
  });
  return m;
}
export function tradeCount(cid) {
  return resCount(cid, (r) => r.lux || r.strat);
}
export function hasRes(cid, r) {
  const o = resCount(cid, (x) => x.strat).get(r);
  return (o ? o.n : 0) - outCount(cid, r) + inCount(cid, r) > 0;
}
export function needOf(k) {
  return (UN[k] || BU[k] || {}).needs;
}
export function resWhy(cid, k) {
  const n = needOf(k);
  return n && !hasRes(cid, n) ? 'benötigt ' + RES[n].n : null;
}
export function luxCount(cid) {
  const m = new Map();
  G.tiles.forEach((T) => {
    if (T.own === cid && T.r && RES[T.r].lux) {
      const o = m.get(T.r) || { n: 0, imp: false };
      o.n++;
      if (T.imp) o.imp = true;
      m.set(T.r, o);
    }
  });
  return m;
}
export function dealFlows(x) {
  const f = [];
  if (x.la) f.push([x.a, x.b, x.la]);
  if (x.lb) f.push([x.b, x.a, x.lb]);
  return f;
}
export function outCount(cid, l) {
  return (G.deals || []).reduce(
    (s, x) => s + dealFlows(x).filter((f) => f[0] === cid && f[2] === l).length,
    0,
  );
}
export function inCount(cid, l) {
  return (G.deals || []).reduce(
    (s, x) => s + dealFlows(x).filter((f) => f[1] === cid && f[2] === l).length,
    0,
  );
}
export function spare(cid, l) {
  const o = tradeCount(cid).get(l);
  return o ? o.n - outCount(cid, l) : 0;
}
export function power(c) {
  let p = citiesOf(c.id).length * 4;
  for (const u of unitsOf(c.id)) if (UN[u.type].s > 4) p += (UN[u.type].s * u.hp) / 100;
  return Math.max(1, p);
}
export function attitude(c, o) {
  const it = [];
  let v = 0;
  const add = (n, x) => {
    x = Math.round(x);
    if (x && n) {
      it.push([n, x]);
      v += x;
    }
  };
  const d = dip(c.id, o.id);
  if (o.people === 'hittite') add('Ruf als Vertragspartner', 2);
  let border = false;
  for (let i = 0; i < G.tiles.length && !border; i++)
    if (G.tiles[i].own === c.id && nbrs(i).some((n) => G.tiles[n].own === o.id)) border = true;
  add('Gemeinsame Grenze', border ? -2 : 0);
  add('Siedelt zu nah', citiesOf(o.id).some((x) => citiesOf(c.id).some((y) => dist(x.i, y.i) <= 3)) ? -2 : 0);
  if (c.ideo && o.ideo)
    add(c.ideo === o.ideo ? 'Gleiche Ideologie' : 'Andere Ideologie', c.ideo === o.ideo ? 3 : -3);
  const r = power(o) / power(c);
  if (c.people === 'caral') add('Friedfertiges Volk', 2);
  else if (c.people === 'akkad')
    add(
      r > 1.5 ? 'Respektiert Eure Stärke' : r < 0.6 ? 'Verachtet Schwäche' : '',
      r > 1.5 ? 3 : r < 0.6 ? -4 : 0,
    );
  else
    add(
      r > 1.5 ? 'Respekt vor eurer Armee' : r < 0.6 ? 'Hält euch für schwach' : '',
      r > 1.5 ? 2 : r < 0.6 ? -2 : 0,
    );
  // Eigenart des Herrschers
  switch (c.people) {
    case 'sumer':
      add('Bewundert Eure Gelehrten', Object.keys(o.techs).length > Object.keys(c.techs).length ? 2 : 0);
      break;
    case 'egypt':
      add('Bewundert Eure Bauwerke', wondersOf(o.id) > 0 ? 2 : 0);
      break;
    case 'indus':
      add('Schätzt Euer zufriedenes Volk', happy(o).v >= 5 ? 2 : 0);
      break;
    case 'shang':
      add(o.wm ? 'Misstraut Kriegstreibern' : 'Ehrenhaftes Reich', o.wm ? -1 : 2);
      break;
    case 'olmec':
      add('Ehrt Eure Kultur', Object.keys(o.pol).length > Object.keys(c.pol).length ? 2 : 0);
      break;
    case 'hittite':
      add('Schätzt Eure Verträge', (G.deals || []).some((x) => x.a === o.id || x.b === o.id) ? 2 : 0);
      break;
    case 'caral':
      add(
        'Verabscheut Euren Krieg',
        G.civs.some((x) => x.id !== c.id && x.alive && !x.rebel && dip(o.id, x.id).war) ? -3 : 0,
      );
      break;
  }
  const am = new Map();
  for (const m of c.am || []) if (m.o === o.id && m.until > G.turn) am.set(m.n, (am.get(m.n) || 0) + m.v);
  for (const [n, v] of am) add(n, v);
  add('Eure Kriegserklärungen an sie', -Math.min(8, 4 * (d.decl[o.id] || 0)));
  add('Ruf als Kriegstreiber', -Math.min(3, Math.max(0, (o.wm || 0) - (d.decl[o.id] || 0))));
  const tf = c.people === 'minoan' ? 3 : 2;
  add(
    c.people === 'minoan' ? 'Handel miteinander (Minoer lieben Handel)' : 'Handel miteinander',
    Math.min(
      2 * tf,
      tf *
        (G.deals || []).filter((x) => (x.a === c.id && x.b === o.id) || (x.a === o.id && x.b === c.id))
          .length,
    ),
  );
  if (G.turn > 40 * SM()) {
    const others = G.civs.filter((x) => x.alive && !x.rebel && x !== o).map(score);
    if (others.length && score(o) > 1.25 * Math.max(...others)) add('Fürchtet Eure Vormachtstellung', -2);
  }
  if (d.gf && d.gf[o.id] > G.turn) add('Geschenke', 2);
  if (d.war) add('Im Krieg', -3);
  else if (d.met) add('Friedliche Nachbarschaft', Math.min(3, Math.floor((G.turn - d.since) / (15 * SM()))));
  return { v, items: it };
}
export function attName(v) {
  return v >= 4
    ? 'freundlich'
    : v >= 1
      ? 'wohlgesinnt'
      : v >= -2
        ? 'neutral'
        : v >= -5
          ? 'misstrauisch'
          : 'feindselig';
}
export function meetCheck() {
  for (const c of G.civs) {
    if (!c.alive || c.rebel) continue;
    const found = new Set();
    for (const p of [...unitsOf(c.id).map((u) => u.i), ...citiesOf(c.id).map((x) => x.i)])
      for (const j of ringR(p, 2)) {
        const T = G.tiles[j];
        if (T.own >= 0 && T.own !== c.id) found.add(T.own);
        const u = unitAt(j);
        if (u && u.civ !== c.id && !civ(u.civ).rebel) found.add(u.civ);
      }
    for (const o of found) {
      const d = dip(c.id, o);
      if (d.met || !civ(o).alive) continue;
      d.met = true;
      d.since = G.turn;
      d.until = G.turn + Math.round(15 * SM());
      for (const [h, x] of [
        [c.id, o],
        [o, c.id],
      ])
        if (!civ(h).ai && !civ(h).rebel) {
          log(h, `Erster Kontakt mit ${civ(x).name}! Ihr lebt im Frieden – mehr unter Diplomatie.`);
          (G.offers = G.offers || []).push({ type: 'meet', from: x, to: h });
        }
    }
  }
}
export function declareWar(a, b, why, ally) {
  const d = dip(a, b);
  if (d.war) return;
  d.war = true;
  d.since = G.turn;
  d.decl[a] = (d.decl[a] || 0) + 1;
  civ(a).wm = (civ(a).wm || 0) + 1;
  G.deals = (G.deals || []).filter((x) => !((x.a === a && x.b === b) || (x.a === b && x.b === a)));
  for (const u of G.units) if (u.civ === a || u.civ === b) u.sleep = false;
  log(a, `${civ(a).name} erklärt ${civ(b).name} den Krieg!`, met(0, a) || met(0, b) || a === 0);
  if (!civ(b).ai && !civ(b).rebel) (G.offers = G.offers || []).push({ type: 'war', from: a, to: b, why });
  if (a === 0 || b === 0) hooks.snd('war');
  if (!ally)
    for (const x of G.civs) {
      if (
        !x.ai ||
        !x.alive ||
        x.people === 'caral' ||
        x.id === a ||
        x.id === b ||
        !met(x.id, a) ||
        !met(x.id, b)
      )
        continue;
      const dx = dip(x.id, b);
      if (dx.war || G.turn < dx.until || atWar(x.id, a)) continue;
      if (
        attitude(x, civ(b)).v <= -4 &&
        attitude(x, civ(a)).v >= 0 &&
        power(x) + power(civ(a)) > power(civ(b)) * 1.4 &&
        rnd() < 0.15
      )
        declareWar(x.id, b, `Bündnis mit ${civ(a).name} gegen Euch`, 1);
    }
}
export function makePeace(a, b) {
  const d = dip(a, b);
  if (a === 0 || b === 0) hooks.snd('peace');
  d.war = false;
  d.since = G.turn;
  const pl = civ(a).people === 'hittite' || civ(b).people === 'hittite' ? 1.5 : 1;
  d.until = G.turn + Math.round(20 * SM() * pl);
  log(a, `Frieden zwischen ${civ(a).name} und ${civ(b).name}.`, a === 0 || b === 0 || met(0, a));
}
export function processDeals() {
  G.deals = (G.deals || []).filter((x) => {
    // Meldung an jeden beteiligten Menschen (im Hotseat können es zwei sein)
    const tell = (t) => {
      for (const [me, o] of [
        [x.a, x.b],
        [x.b, x.a],
      ])
        if (!civ(me).ai && !civ(me).rebel) log(me, t(civ(o).name));
    };
    if (!civ(x.a).alive || !civ(x.b).alive || atWar(x.a, x.b)) return false;
    if (x.until <= G.turn) {
      tell((n) => `Handelsvertrag mit ${n} ist ausgelaufen.`);
      return false;
    }
    for (const [f, , l] of dealFlows(x))
      if (!tradeCount(f).get(l)) {
        tell((n) => `Handel mit ${n} geplatzt: ${RES[l].n} fehlt.`);
        return false;
      }
    if (x.gpt) {
      const pay = civ(x.gpt > 0 ? x.a : x.b),
        get = civ(x.gpt > 0 ? x.b : x.a),
        g = Math.abs(x.gpt);
      if (pay.gold < g) {
        tell((n) => `Handel mit ${n} geplatzt: zu wenig Gold.`);
        return false;
      }
      pay.gold -= g;
      get.gold += g;
    }
    return true;
  });
}
export function aiTrade(ai, give, get, gpt) {
  if (atWar(ai.id, 0)) return 'ihr seid im Krieg';
  const at = attitude(ai, P()).v;
  if (at <= -3) return `${ai.name} ist ${attName(at)}`;
  if (get) {
    if (spare(ai.id, get) < 1) return 'hat nichts übrig';
    if (spare(ai.id, get) < 2 && at < 1) return 'gibt das einzige Exemplar nur Freunden';
  }
  if (give && (spare(ai.id, give) > 0 || inCount(ai.id, give) > 0)) return 'hat das schon';
  if (gpt < 0 && ai.gold < 10) return 'hat zu wenig Gold';
  return null;
}
export function peaceTerms(ai) {
  if (ai.people === 'caral') return { need: 0 }; // Caral nimmt Frieden immer sofort an
  const d = dip(ai.id, 0),
    left = d.since + Math.round(5 * SM()) - G.turn;
  if (left > 0) return { wait: left };
  const r = power(ai) / power(P());
  let need = r < 0.8 ? 0 : Math.round(((Math.min(r, 3) - 0.8) * 60 + 20) * SM());
  if (attitude(ai, P()).v <= -6) need = Math.round(need * 1.5);
  return { need };
}
export function cede(ct, ai) {
  ct.civ = ai.id;
  ct.auto = 0;
  ct.cap = false;
  ct.build = suggest(ct);
  G.tiles.forEach((T) => {
    if (T.oc === ct.id) T.own = ai.id;
  });
  G.units = G.units.filter((u) => !(u.i === ct.i && u.civ === 0));
  log(0, `${ct.name} wurde an ${ai.name} abgetreten.`);
}
