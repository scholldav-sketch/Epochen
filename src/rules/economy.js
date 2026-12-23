// Regeln: Städte, Erträge, Zufriedenheit, Bauen.
import { spawnRebels } from '../ai.js';
import { BU, DIFF, FOC, ID, IMP, LINES, PEOPLES, PT, RES, TD, TE, TER, UN } from '../data.js';
import { dist, nbrs, ringR } from '../hex.js';
import { dealFlows, hasRes, luxCount, met, resWhy } from './diplomacy.js';
import { canRes, learn, techCost } from './tech.js';
import { checkPromises } from './events.js';
import { finishGame, winFor } from './turn.js';
import { besieged, removeUnit } from './units.js';
import { routeCap, tradersOf } from './agents.js';
import { G, SM, SMB, SMU, citiesOf, cityAt, civ, hooks, log, rnd, unitAt, unitsOf, room } from '../state.js';

export function resVis(r, cid) {
  return !RES[r].rev || (cid >= 0 && !!civ(cid).techs[RES[r].rev]);
}
export function coastal(ct) {
  return nbrs(ct.i).some((n) => G.tiles[n].t === 'water');
}
export function hasW(cid, k) {
  return G.cities.some((ct) => ct.civ === cid && ct.blds[k]);
}
// Völker: Stammdaten, Ersatz von Grundeinheiten/-gebäuden
// Stadt am Fluss: auf oder neben einem Flussfeld
export function riverCity(ct) {
  return G.tiles[ct.i].rv != null || nbrs(ct.i).some((j) => G.tiles[j].rv != null);
}
export function people(c) {
  return (c && PEOPLES[c.people]) || null;
}
export function replOf(c, k) {
  const p = people(c);
  if (!p || !p.uq) return k;
  const d = UN[p.uq] || BU[p.uq];
  return d.repl === k ? p.uq : k;
}
export function notForCiv(c, k) {
  const d = UN[k] || BU[k];
  if (!d) return false;
  if (d.only && (!c || c.people !== d.only)) return true;
  return replOf(c, k) !== k;
}
export function dealsOf(cid) {
  return (G.deals || []).filter((x) => x.a === cid || x.b === cid).length;
}
function shipBonus(cid) {
  const c = civ(cid);
  return (hasW(cid, 'lighthouse') ? 1 : 0) + ((people(c) && people(c).fx.shipMv) || 0);
}
export function mvOf(u) {
  return UN[u.type].mv + (UN[u.type].naval ? shipBonus(u.civ) : 0);
}
export function tY(i) {
  const T = G.tiles[i],
    b = TER[T.t],
    r = T.r && resVis(T.r, T.own) ? RES[T.r] : {};
  return {
    f: b.f + (r.f || 0),
    p: b.p + (r.p || 0),
    g:
      b.g +
      (r.g || 0) +
      (T.road && ['grass', 'plains', 'desert'].includes(T.t) ? 1 : 0) +
      (T.rv != null ? 1 : 0) +
      (T.imp && IMP[T.r] ? IMP[T.r].g || 0 : 0),
    ...(T.imp && IMP[T.r]
      ? { f: b.f + (r.f || 0) + (IMP[T.r].f || 0), p: b.p + (r.p || 0) + (IMP[T.r].p || 0) }
      : {}),
  };
}
export function roadTurns(i, cid) {
  if (cid != null && fx(civ(cid)).roadFast) return 1;
  return { forest: 3, hill: 3, mount: 4 }[G.tiles[i].t] || 2;
}
export function mkUnit(c, type, i) {
  return {
    id: G.nid++,
    civ: c,
    type,
    i,
    hp: 100,
    mp: UN[type].mv + (UN[type].naval && G.cities ? shipBonus(c) : 0),
    fort: false,
    goto: null,
    auto: false,
    skip: 0,
  };
}
export function fx(c) {
  const e = {},
    add = (o) => {
      for (const k in o) e[k] = (e[k] || 0) + o[k];
    };
  for (const t of PT) {
    for (const p of t.ps) if (c.pol[p[0]]) add(p[2]);
    if (c.fin[t.id]) add(t.fin[0]);
  }
  if (c.ideo) {
    for (const p of ID.find((d) => d.id === c.ideo).ts) if (c.pol[p[0]]) add(p[2]);
  }
  const pp = people(c);
  if (pp) add(pp.fx);
  return e;
}
export function happy(c, e) {
  e = e || fx(c);
  const cs = citiesOf(c.id),
    items = [];
  let pos = 0,
    neg = 0;
  const add = (n, v) => {
    v = Math.round(v);
    if (!v) return;
    items.push([n, v]);
    if (v > 0) pos += v;
    else neg -= v;
  };
  add('Grundwert', 5);
  if (c.id === 0) add('Schwierigkeitsgrad', DIFF[G.diff ?? 1].hap);
  add('Politiken', e.hap || 0);
  add('Politiken je Stadt', (e.hapCity || 0) * cs.length);
  let tem = 0,
    col = 0,
    sta = 0,
    lib = 0,
    pop = 0;
  let calm = 0,
    bath = 0,
    plaza = 0;
  const bhap = [];
  for (const ct of cs) {
    if (ct.calm > G.turn) {
      calm++;
      continue;
    }
    pop += ct.pop;
    if (ct.blds.temple) tem++;
    if (ct.blds.colosseum) col++;
    if (ct.blds.stadium) sta++;
    if (ct.blds.library) lib++;
    if (ct.blds.bath) bath++;
    if (ct.blds.plaza) plaza++;
    for (const k in ct.blds) if (BU[k] && BU[k].hap) bhap.push([BU[k].n, BU[k].hap]);
  }
  {
    const m = new Map();
    for (const [n, v] of bhap) m.set(n, (m.get(n) || 0) + v);
    for (const [n, v] of m) add(n, v);
  }
  add('Tempel', tem * (2 + (e.templeHap || 0) + (hasW(c.id, 'dome') ? 2 : 0)));
  add(
    'Weltwunder',
    (hasW(c.id, 'gardens') ? cs.length : 0) +
      (hasW(c.id, 'oracle') ? 2 : 0) +
      (hasW(c.id, 'liberty') ? 3 : 0),
  );
  add('Kolosseen', col * 3);
  add('Große Bäder', bath * 2);
  add('Rundplätze', plaza);
  add('Stadien', sta * 4);
  add('Bibliotheken (Humanismus)', lib * (e.libHap || 0));
  const own = luxCount(c.id);
  for (const x of G.deals || [])
    for (const [f, , l] of dealFlows(x)) if (f === c.id && own.has(l)) own.get(l).n--;
  const inc = new Set();
  for (const x of G.deals || [])
    for (const [, t, l] of dealFlows(x))
      if (t === c.id && RES[l].lux && !(own.has(l) && own.get(l).n > 0)) inc.add(l);
  const li = [...own].filter((x) => x[1].n > 0 && x[1].imp),
    lr = [...own].filter((x) => x[1].n > 0 && !x[1].imp);
  add(
    'Luxusgüter ausgebaut' + (li.length ? ' (' + li.map((x) => RES[x[0]].n).join(', ') + ')' : ''),
    li.length * 4,
  );
  add(
    'Luxusgüter ohne Ausbau' + (lr.length ? ' (' + lr.map((x) => RES[x[0]].n).join(', ') + ')' : ''),
    lr.length * 2,
  );
  add(
    'Luxusgüter aus Handel' + (inc.size ? ' (' + [...inc].map((x) => RES[x].n).join(', ') + ')' : ''),
    inc.size * 3,
  );
  for (const m of c.hm || []) if (m.until > G.turn) add(m.n, m.v);
  add('Städte (je −2)', -(cs.length - calm) * 2);
  add('Einwohner (je −1)', -pop * (1 - (e.unhappyPop || 0) / 100));
  if (c.ideo) {
    const n = G.civs.filter(
      (o) => o.alive && !o.rebel && o.id !== c.id && o.ideo && o.ideo !== c.ideo,
    ).length;
    add('Ideologischer Druck', -2 * n);
  }
  return { v: pos - neg, items };
}
export function mods(v) {
  return v <= -10
    ? { g: 0, p: 0.67, t: 'Aufruhr', k: 2 }
    : v < 0
      ? { g: 0.5, p: 0.85, t: 'Unzufrieden', k: 1 }
      : { g: 1, p: 1, t: 'Zufrieden', k: 0 };
}
export function foodNeed(p) {
  return Math.round((10 + p * 5) * SM());
}
export function cityY(ct, e) {
  e = e || fx(civ(ct.civ));
  const w = FOC[ct.focus],
    own = [];
  G.tiles.forEach((T, i) => {
    if (T.oc === ct.id && i !== ct.i) {
      const u = unitAt(i);
      if (!u || u.civ === ct.civ) own.push(i);
    }
  });
  const sc = (i) => {
    const y = tY(i);
    return y.f * w[0] + y.p * w[1] + y.g * w[2];
  };
  own.sort((a, b) => sc(b) - sc(a));
  const worked = own.slice(0, ct.pop);
  const cy = tY(ct.i);
  let f = Math.max(2, cy.f) + 1,
    p = Math.max(1, cy.p) + 1,
    g = cy.g + 1;
  for (const i of worked) {
    const y = tY(i);
    f += y.f;
    p += y.p;
    g += y.g;
  }
  const B = ct.blds;
  const wat = worked.filter((i) => G.tiles[i].t === 'water').length;
  if (B.harbor) f += wat;
  f += wat * (e.waterFood || 0) + (e.foodCity && riverCity(ct) ? e.foodCity : 0);
  if (e.riverFood)
    f +=
      e.riverFood *
      worked.filter((i) => G.tiles[i].rv != null && ['desert', 'plains'].includes(G.tiles[i].t)).length;
  if (e.coastGold && coastal(ct)) g += e.coastGold;
  if (ct.cap && e.dealFood) f += e.dealFood * dealsOf(ct.civ);
  if (B.ironforge) p += 1;
  if (B.colossus) g += 3;
  if (B.granary) f += 2;
  if (B.workshop) p += 1;
  if (B.market) g += 1;
  // allgemeine Gebäudewirkungen (Felder f, p, g, sci, cult, pp, gp, sp in BU)
  let xpp = 0,
    xgp = 0,
    xsp = 0,
    xsci = 0,
    xcult = 0;
  for (const k in B) {
    const b = BU[k];
    if (!b) continue;
    f += b.f || 0;
    p += b.p || 0;
    g += b.g || 0;
    xsci += b.sci || 0;
    xcult += b.cult || 0;
    xpp += (b.pp || 0) / 100;
    xgp += (b.gp || 0) / 100;
    xsp += (b.sp || 0) / 100;
  }
  p += e.prodCity || 0;
  g += e.goldCity || 0;
  // Urzeit: Sprache und Höhlenmalerei in der Hauptstadt, Jagd bei bewirtschaftetem Wald
  {
    const tk = civ(ct.civ).techs || {};
    if (ct.cap && tk.speech) xsci += 1;
    if (ct.cap && tk.cavepaint) xcult += 1;
    if (tk.hunting && worked.some((i) => G.tiles[i].t === 'forest')) f += 1;
  }
  let sci =
    1 +
    ct.pop +
    (B.library ? 2 : 0) +
    (B.greatlib ? 3 : 0) +
    (e.sciCity && ct.pop >= 3 ? e.sciCity : 0) +
    (ct.cap ? 2 : 0) +
    xsci;
  let cult =
    G.tiles.filter((T) => T.oc === ct.id && T.imp && T.r === 'wine').length +
    1 +
    (ct.cap ? 2 + (e.cultCap || 0) : 0) +
    (B.monument ? 2 + (e.monCult || 0) : 0) +
    (B.tablet || B.oraclehouse ? 1 : 0) +
    (e.cultWonder ? e.cultWonder * Object.keys(B).filter((k) => BU[k] && BU[k].w).length : 0) +
    (B.temple ? 1 : 0) +
    (B.oracle ? 3 : 0) +
    (e.cultCity || 0) +
    xcult;
  const wD = hasW(ct.civ, 'dam'),
    wL = hasW(ct.civ, 'liberty');
  const pc = (k, b) => 1 + (e[k] || 0) / 100 + b;
  f *= pc('food', 0);
  p *= pc(
    'prod',
    (B.workshop ? 0.25 : 0) + (B.factory ? 0.5 : 0) + (B.pyramids ? 0.25 : 0) + (wD ? 0.25 : 0) + xpp,
  );
  g *= pc('gold', (B.market ? 0.5 : 0) + (B.bank ? 0.3 : 0) + xgp);
  sci *= pc(
    'sci',
    (B.library ? 0.5 : 0) + (B.university ? 0.5 : 0) + (B.lab ? 0.5 : 0) + (B.observatory ? 0.5 : 0) + xsp,
  );
  cult *= pc('cult', wL ? 0.25 : 0);
  // simPlayer: nur für die Balance-Simulation – Spielerplatz ohne KI-Schwierigkeitsfaktor
  if (civ(ct.civ).ai && !civ(ct.civ).simPlayer) {
    const am = DIFF[G.diff ?? 1].ai;
    p *= am;
    sci *= am;
  }
  return { f, p, g, sci, cult, s: f - ct.pop * 2, worked };
}
export function itemCost(k) {
  return Math.round(UN[k] ? UN[k].c * SMU() : BU[k] ? BU[k].c * SMB() : 0);
}
export function itemMul(k, e, ct) {
  let m = 1;
  if (k === 'spaceship' && ct && hasW(ct.civ, 'apollo')) m += 1;
  if (UN[k]) {
    m += (e.unitProd || 0) / 100;
    if (UN[k].s > 4 && ct && ct.blds.barracks) m += 0.25;
    if (UN[k].mtd && ct && ct.blds.stable) m += 0.25;
    if (k === 'settler') m += (e.settlerProd || 0) / 100;
    if (k === 'sword' && ct && ct.blds.ironforge) m += 0.5;
  } else if (BU[k]) m += ((e.bldProd || 0) + (BU[k].w ? e.wonderProd || 0 : 0)) / 100;
  return m;
}
export function bestMil(c) {
  let b = 'warrior';
  for (const k in UN)
    if (
      !UN[k].siege &&
      !UN[k].naval &&
      !notForCiv(c, k) &&
      (!UN[k].needs || hasRes(c.id, UN[k].needs)) &&
      UN[k].s > UN[b].s &&
      (!UN[k].t || c.techs[UN[k].t])
    )
      b = k;
  return b;
}
// Grund, warum etwas (noch) nicht gebaut werden kann – für die Anzeige
export function whyNot(ct, k) {
  const r = resWhy(ct.civ, k);
  if (r) return r;
  if (k === 'spaceship' && !ct.blds.lab) return 'benötigt ein Forschungslabor in dieser Stadt';
  if (k === 'spaceship' && (G.launches || []).some((l) => l.cid === ct.civ))
    return 'euer Raumschiff wird bereits auf den Start vorbereitet';
  if (k === 'spaceship' && G.opt && G.opt.vic && G.opt.vic.raumschiff === false)
    return 'Wissenschaftssieg ist in dieser Partie abgeschaltet';
  if (BU[k] && BU[k].needB && !ct.blds[BU[k].needB]) return 'benötigt ' + BU[BU[k].needB].n;
  if (k === 'trader' && tradersOf(ct) >= routeCap(ct))
    return `alle ${routeCap(ct)} Handelswege belegt – Markt und Hafen geben je einen weiteren`;
  return '';
}
export function canBuild(ct, k) {
  const c = civ(ct.civ);
  if (k === 'wealth') return true;
  if (notForCiv(c, k)) return false;
  if (resWhy(c.id, k)) return false;
  if (k === 'trader' && tradersOf(ct) >= routeCap(ct)) return false;
  if (UN[k]) return (!UN[k].t || !!c.techs[UN[k].t]) && (!UN[k].naval || coastal(ct));
  const b = BU[k];
  if (!b || ct.blds[k]) return false;
  if (b.t && !c.techs[b.t]) return false;
  if (b.coast && !coastal(ct)) return false;
  if (b.needB && !ct.blds[b.needB]) return false;
  if (b.w && (G.wonders || {})[k] != null) return false;
  if (b.w && G.cities.some((x) => x.civ === c.id && x !== ct && x.build === k)) return false;
  if (k === 'spaceship' && (G.launches || []).some((l) => l.cid === c.id)) return false;
  if (k === 'spaceship' && G.cities.some((x) => x.civ === c.id && x !== ct && x.build === 'spaceship'))
    return false;
  if (k === 'spaceship' && !ct.blds.lab) return false;
  if (k === 'spaceship' && G.opt && G.opt.vic && G.opt.vic.raumschiff === false) return false;
  return true;
}
export function buildList(ct) {
  const c = civ(ct.civ),
    mil = [];
  for (const L of LINES) {
    let best = null,
      ok = null;
    for (const k0 of L) {
      const k = replOf(c, k0),
        d = UN[k];
      if ((!d.t || c.techs[d.t]) && (!d.naval || coastal(ct))) {
        best = k;
        if (canBuild(ct, k)) ok = k;
      }
    }
    if (ok) mil.push(ok);
    if (best && best !== ok) mil.push(best);
  }
  const bl = Object.keys(BU).filter(
    (k) =>
      canBuild(ct, k) || (!notForCiv(c, k) && !ct.blds[k] && (!BU[k].t || c.techs[BU[k].t]) && whyNot(ct, k)),
  );
  return [
    'settler',
    'worker',
    'scout',
    ...(c.techs.currency ? ['trader'] : []),
    ...(c.techs.writing ? ['spy'] : []),
    ...mil,
    ...bl.filter((k) => !BU[k].w),
    ...bl.filter((k) => BU[k].w),
    'wealth',
  ];
}
export function itemName(k) {
  return !k ? '—' : k === 'wealth' ? 'Reichtum' : (UN[k] || BU[k]).n;
}
export function suggest(ct) {
  const c = civ(ct.civ),
    e = fx(c),
    h = happy(c, e).v,
    cs = citiesOf(c.id),
    mil = unitsOf(c.id).filter((u) => UN[u.type].s > 4).length;
  const settlers =
      unitsOf(c.id).filter((u) => u.type === 'settler').length +
      G.cities.filter((x) => x.civ === c.id && x !== ct && x.build === 'settler').length,
    bm = bestMil(c);
  if (!unitAt(ct.i) && mil < cs.length) return bm;
  if (h < 1)
    for (const k0 of ['hearth', 'ancestors', 'bath', 'temple', 'plaza', 'colosseum', 'stadium']) {
      const k = replOf(c, k0);
      if (canBuild(ct, k)) return k;
    }
  if (
    unitsOf(c.id).filter((u) => u.type === 'worker').length +
      G.cities.filter((x) => x.civ === c.id && x !== ct && x.build === 'worker').length <
      Math.ceil(cs.length / 2) &&
    G.tiles.some((T) => T.own === c.id && T.r && IMP[T.r] && !T.imp && c.techs[IMP[T.r].t])
  )
    return 'worker';
  if (cs.length < (c.ai ? 6 : 5) && settlers < 1 && ct.pop >= 2 && h >= 0) return 'settler';
  // Startrampe: eigene verteidigen, gegen fremde Spione ausbilden
  if (c.ai && (G.launches || []).some((l) => l.ct === ct.id)) {
    const m = bestMil(c);
    if (m && canBuild(ct, m)) return m;
  }
  if (
    c.ai &&
    (G.launches || []).some((l) => l.cid !== c.id && met(c.id, l.cid)) &&
    canBuild(ct, 'spy') &&
    unitsOf(c.id).filter((u) => UN[u.type].spy).length < 3 &&
    rnd() < 0.5
  )
    return 'spy';
  // Händler und Spione der KI
  if (c.ai && !c.war && cs.length >= 2 && rnd() < 0.08 && canBuild(ct, 'trader')) return 'trader';
  if (
    c.ai &&
    cs.length >= 3 &&
    rnd() < 0.06 &&
    canBuild(ct, 'spy') &&
    unitsOf(c.id).filter((u) => UN[u.type].spy).length < Math.ceil(cs.length / 4) &&
    G.civs.some((o) => o.id !== c.id && o.alive && !o.rebel && met(c.id, o.id))
  )
    return 'spy';
  // Urzeit: Jäger als Erkunder und Wächter, ab und zu ein Einbaum an der Küste
  if (
    c.ai &&
    G.turn < 120 &&
    rnd() < 0.05 &&
    canBuild(ct, 'hunter') &&
    !unitsOf(c.id).some((u) => u.type === 'hunter')
  )
    return 'hunter';
  if (
    c.ai &&
    coastal(ct) &&
    rnd() < 0.03 &&
    canBuild(ct, 'canoe') &&
    !unitsOf(c.id).some((u) => UN[u.type].naval)
  )
    return 'canoe';
  if (c.ai && c.war && coastal(ct) && rnd() < 0.12) {
    const nv = ['destroyer', 'frigate', 'cog'].find((k) => canBuild(ct, k));
    if (nv) return nv;
  }
  if (c.ai && !c.war && rnd() < 0.25) {
    const ws = Object.keys(BU).filter((k) => BU[k].w && canBuild(ct, k));
    if (ws.length && cityY(ct, e).p >= 4) return ws[Math.floor(rnd() * ws.length)];
  }
  if (c.ai && mil < cs.length * (G.turn > 80 ? 2.2 : 1.5)) {
    const sg = c.war && LINES[2].filter((k) => canBuild(ct, k)).pop();
    return sg && rnd() < 0.3 ? sg : bm;
  }
  for (const k0 of [
    'hearth',
    'monument',
    'ancestors',
    'granary',
    'library',
    'market',
    'temple',
    'barracks',
    'ironforge',
    'workshop',
    'walls',
    'university',
    'colosseum',
    'bank',
    'factory',
    'lab',
    'stadium',
    'spaceship',
  ]) {
    const k = replOf(c, k0);
    if (canBuild(ct, k)) return k;
  }
  return c.ai ? bm : 'wealth';
}
export function spotFor(ct, k) {
  if (UN[k] && UN[k].ghost) return ct.i;
  if (UN[k] && UN[k].naval) {
    for (const n of nbrs(ct.i)) if (G.tiles[n].t === 'water' && room(n, ct.civ)) return n;
    return -1;
  }
  return freeSpot(ct.i, ct.civ);
}
export function freeSpot(i, cid) {
  if (room(i, cid)) return i;
  for (const n of nbrs(i)) if (G.tiles[n].t !== 'water' && room(n, cid) && !cityAt(n)) return n;
  return -1;
}
// Weltwunder und Raumschiff lassen sich nicht mit Gold kaufen
export function canBuy(ct) {
  const k = ct.build;
  return !!k && k !== 'wealth' && k !== 'spaceship' && !(BU[k] && BU[k].w);
}
export function buyCost(ct) {
  const c = civ(ct.civ),
    k = ct.build;
  if (!canBuy(ct)) return 0;
  const rem = Math.max(0, itemCost(k) - ct.prodP);
  return Math.round((rem * 2.2 + 10) * (1 - (fx(c).buyCost || 0) / 100));
}
// Bauliste: nächsten gültigen Auftrag nehmen (bereits Gebautes und Unmögliches überspringen)
export function nextQueued(ct) {
  while (ct.q && ct.q.length) {
    const k = ct.q.shift();
    if (k === 'wealth' || canBuild(ct, k)) return k;
  }
  return null;
}
// Automatischer Ausbau: nächstes sinnvolles Gebäude. Keine Weltwunder, Einheiten oder Raumschiff.
export function autoPick(ct) {
  const c = civ(ct.civ),
    ok = (k) => BU[k] && !BU[k].w && k !== 'spaceship' && canBuild(ct, k),
    first = (list) => list.map((k) => replOf(c, k)).find(ok);
  return (
    (happy(c, fx(c)).v < 1 &&
      first(['hearth', 'ancestors', 'temple', 'colosseum', 'cathedral', 'theater', 'stadium'])) ||
    first(['hearth', 'monument', 'ancestors', 'granary', 'library', 'market', 'temple']) ||
    Object.keys(BU)
      .filter(ok)
      .sort((a, b) => BU[a].c - BU[b].c)[0] ||
    null
  );
}
// Ein- und Ausschalten; eine untätige Stadt beginnt sofort
export function setAuto(ct, on) {
  ct.auto = on ? 1 : 0;
  if (on && (!ct.build || ct.build === 'wealth')) ct.build = nextQueued(ct) || autoPick(ct) || 'wealth';
}
export function produce(ct, c, e, m) {
  let k = ct.build;
  if (k && !UN[k] && k !== 'wealth' && !canBuild(ct, k)) k = ct.build = null;
  if (!k && !c.ai && ct.q && ct.q.length) k = ct.build = nextQueued(ct);
  // Automatik: auch aus „Reichtum“ zurück, sobald wieder ein Gebäude möglich ist
  if (ct.auto && !c.ai && (!k || k === 'wealth')) k = ct.build = autoPick(ct) || 'wealth';
  const y = cityY(ct, e);
  if (!k) {
    if (c.ai) k = ct.build = suggest(ct);
    else {
      ct.prodP += y.p * m.p;
      return;
    }
  }
  if (k === 'wealth') {
    c.gold += y.p * m.p * 0.5;
    return;
  }
  ct.prodP += y.p * m.p * itemMul(k, e, ct);
  const cost = itemCost(k);
  if (ct.prodP < cost) return;
  if (UN[k]) {
    if (k === 'settler' && (ct.pop < 2 || m.k === 2)) {
      ct.prodP = Math.min(ct.prodP, cost);
      return;
    }
    const sp = spotFor(ct, k);
    if (sp < 0) return;
    ct.prodP -= cost;
    if (k === 'settler') ct.pop--;
    const nu = mkUnit(c.id, k, sp);
    if (UN[k].trade) nu.home = ct.id;
    if (ct.blds.academy && UN[k].s > 0 && !UN[k].naval) nu.vet = 1;
    G.units.push(nu);
    if (c.id === 0) hooks.snd('built');
    if (c.id === 0) log(0, `${ct.name}: ${UN[k].n} fertig`);
    if (c.ai) ct.build = suggest(ct);
    else if (ct.q && ct.q.length) ct.build = nextQueued(ct) || k;
    // Automatik: nach einer Einheit geht es mit Gebäuden weiter
    if (ct.auto && !c.ai && !(ct.q && ct.q.length) && ct.build === k) ct.build = autoPick(ct) || 'wealth';
  } else {
    ct.prodP -= cost;
    ct.blds[k] = 1;
    if (BU[k].repl) ct.blds[BU[k].repl] = 1;
    if (BU[k].w) {
      G.wonders = G.wonders || {};
      G.wonders[k] = ct.id;
      for (const x of G.cities) if (x !== ct && x.build === k) x.build = civ(x.civ).ai ? null : null;
      log(c.id, `Weltwunder: ${c.name} vollendet ${BU[k].n} in ${ct.name}!`, met(0, c.id) || c.id === 0);
      if (k === 'greatlib') {
        const av = TE.filter((t) => canRes(c, t[0])).sort((a, b) => techCost(a[0], c) - techCost(b[0], c));
        if (av[0]) learn(c, av[0][0]);
      }
      if (!c.ai) {
        (G.offers = G.offers || []).push({ type: 'wonder', from: c.id, to: c.id, k, city: ct.name });
        hooks.snd('wonder');
      }
    }
    if (c.id === 0) log(0, `${ct.name}: ${BU[k].n} errichtet`);
    if (k === 'spaceship') {
      // kein sofortiger Sieg: die Startvorbereitung beginnt, alle Reiche erfahren davon
      delete ct.blds.spaceship;
      startLaunch(c, ct);
      ct.build = c.ai ? suggest(ct) : null;
      return;
    }
    if (c.ai) ct.build = suggest(ct);
    else {
      ct.build = nextQueued(ct) || (ct.auto ? autoPick(ct) || 'wealth' : null);
      if (!ct.build) log(0, `${ct.name}: Was soll als Nächstes gebaut werden?`);
    }
  }
}
export function canFound(u) {
  if (u.type !== 'settler') return 'Nur Siedler';
  const T = G.tiles[u.i];
  if (T.t === 'water' || T.t === 'mount') return 'Ungeeignetes Gelände';
  if (G.cities.some((c) => dist(c.i, u.i) < 3)) return 'Zu nah an einer anderen Stadt';
  if (T.own !== -1 && T.own !== u.civ) return 'Fremdes Gebiet';
  return null;
}
export function found(u) {
  const c = civ(u.civ),
    name = c.names[c.ni % c.names.length] + (c.ni >= c.names.length ? ' II' : '');
  c.ni++;
  const ct = {
    id: G.nid++,
    civ: c.id,
    name,
    i: u.i,
    pop: 1,
    food: 0,
    prodP: 0,
    build: null,
    blds: {},
    focus: 'bal',
    hp: 100,
    cap: !citiesOf(c.id).length,
    founder: c.id,
  };
  ct.ocap = ct.cap;
  // ab der Antike gegründete Städte haben die Urzeit-Gebäude schon
  if (c.techs.settle) for (const k of ['hearth', 'ancestors']) if (BU[k] && c.techs[BU[k].t]) ct.blds[k] = 1;
  G.cities.push(ct);
  checkPromises(ct);
  for (const j of ringR(u.i, 2)) {
    const T = G.tiles[j];
    if (T.own === -1) {
      T.own = c.id;
      T.oc = ct.id;
    }
  }
  G.tiles[u.i].own = c.id;
  G.tiles[u.i].oc = ct.id;
  removeUnit(u);
  ct.build = c.ai ? suggest(ct) : null;
  log(c.id, c.id === 0 ? `${name} wurde gegründet.` : `${c.name} gründet ${name}.`, 0);
  return ct;
}
export function upkeep(c) {
  const e = fx(c),
    h = happy(c, e),
    m = mods(h.v);
  let sci = 0,
    cult = 0,
    gold = 0;
  for (const ct of citiesOf(c.id)) {
    const y = cityY(ct, e);
    gold += y.g;
    sci += y.sci;
    cult += y.cult;
    let s = y.s;
    if (s > 0) s *= m.g;
    ct.food += s;
    const need = foodNeed(ct.pop);
    if (ct.food >= need) {
      ct.pop++;
      if (ct.civ === 0) hooks.snd('grow');
      ct.food = ct.blds.granary ? need * 0.3 : 0;
      if (c.id === 0) log(0, `${ct.name} wächst auf Größe ${ct.pop}.`);
    } else if (ct.food < 0) {
      if (ct.pop > 1) {
        ct.pop--;
        if (c.id === 0) log(0, `${ct.name} hungert und schrumpft.`);
      }
      ct.food = 0;
    }
    produce(ct, c, e, m);
    if (G.over) return;
    // belagerte Städte heilen kaum und wachsen nicht
    const sg = besieged(ct);
    ct.hp = Math.min(100, ct.hp + (sg ? 3 : 15));
    if (sg) {
      ct.food = Math.min(ct.food, foodNeed(ct.pop) * 0.5);
      if (c.id === 0 && ct.siegeT !== G.turn - 1)
        log(0, `${ct.name} wird belagert: kaum Heilung, kein Wachstum.`);
      ct.siegeT = G.turn;
    }
    grow(ct, y.cult);
  }
  const us = unitsOf(c.id),
    up = upkeepOf(c).all;
  c.gold += gold - up + (e.dealGold || 0) * dealsOf(c.id);
  if (c.gold < 0) {
    const v = us.filter((u) => u.type !== 'settler').pop();
    if (v) {
      removeUnit(v);
      log(c.id, `Leere Staatskasse: ${UN[v.type].n} aufgelöst.`, c.id === 0);
    }
    c.gold = 0;
  }
  c.cult += cult;
  c.cultT = (c.cultT || 0) + cult;
  c.resP += sci;
  if (c.res && c.resP >= techCost(c.res, c)) {
    c.resP -= techCost(c.res, c);
    learn(c, c.res);
  }
  for (const u of us) {
    const T = G.tiles[u.i];
    u.hp = Math.min(100, u.hp + (cityAt(u.i) ? 25 : T.own === c.id ? 15 : 10));
  }
  if (c.rcd > 0) c.rcd--;
  else if (h.v <= -10) {
    const ch = Math.min(0.6, 0.2 + 0.03 * (-h.v - 10)) * (1 - (e.rebel || 0) / 100);
    if (rnd() < ch) {
      spawnRebels(c, h.v);
      c.rcd = 3;
    }
  }
}
export function grow(ct, cu) {
  ct.cs = (ct.cs || 0) + cu;
  ct.bx = ct.bx || 0;
  const need = Math.round((10 + ct.bx * 12) * SM() * (fx(civ(ct.civ)).borderFast ? 0.6 : 1));
  if (ct.cs < need) return;
  const cand = ringR(ct.i, 3).filter(
    (i) => G.tiles[i].own === -1 && nbrs(i).some((n) => G.tiles[n].oc === ct.id),
  );
  if (!cand.length) return;
  const sc = (i) => {
    const T = G.tiles[i],
      y = tY(i);
    return (
      (T.r ? (RES[T.r].lux ? 6 : RES[T.r].strat ? 4 : 3) : 0) + y.f + y.p + y.g * 0.5 - dist(i, ct.i) * 0.5
    );
  };
  cand.sort((a, b) => sc(b) - sc(a));
  const t = cand[0];
  G.tiles[t].own = ct.civ;
  G.tiles[t].oc = ct.id;
  ct.cs -= need;
  ct.bx++;
  if (ct.civ === 0) log(0, `Die Grenzen von ${ct.name} wachsen.`);
}
// Unterhalt: größere Gebäude kosten 1–2 Gold, Einheiten über der Freigrenze je 1 Gold
export function bldMaint(k) {
  const b = BU[k];
  if (!b || b.w || k === 'spaceship') return 0;
  return b.c < 60 ? 0 : b.c < 120 ? 1 : 2;
}
export function upkeepOf(c) {
  const cs = citiesOf(c.id),
    us = unitsOf(c.id),
    free = cs.length + 3,
    per = 1;
  let b = 0;
  for (const ct of cs)
    for (const k in ct.blds) {
      // Ersatzgebäude setzen auch das Grundgebäude: nur einmal zählen
      if (Object.keys(ct.blds).some((x) => BU[x] && BU[x].repl === k)) continue;
      b += bldMaint(k);
    }
  const dm = DIFF[G.diff ?? 1].maint ?? 1,
    blds = Math.round(b * (c.ai ? dm : 1)),
    units = Math.max(0, us.length - free) * per;
  return { blds, units, all: blds + units, free };
}
export function totals(c) {
  const e = fx(c),
    m = mods(happy(c, e).v);
  let g = 0,
    s = 0,
    k = 0;
  for (const ct of citiesOf(c.id)) {
    const y = cityY(ct, e);
    g += ct.build === 'wealth' ? y.g + y.p * m.p * 0.5 : y.g;
    s += y.sci;
    k += y.cult;
  }
  const u = upkeepOf(c);
  return { g: g - u.all + (e.dealGold || 0) * dealsOf(c.id), s, k, up: u.all, gross: g, upk: u };
}
export function score(c) {
  let s = 0;
  for (const ct of citiesOf(c.id)) s += 4 + ct.pop * 2;
  return s + Object.keys(c.techs).length * 5 + Object.keys(c.pol).length * 3;
}

// ---------- Raumschiffstart mit Countdown ----------
// Dauer: 10 Runden auf Schnell, länger bei langsamerem Tempo. Belagerung halbiert den Fortschritt,
// Sabotage durch Spione wirft ihn zurück, wird die Stadt erobert oder zerstört, scheitert der Start.
export function launchTurns() {
  return Math.round(10 * SM());
}
export function launchOf(ct) {
  return (G.launches || []).find((l) => l.ct === ct.id);
}
export function startLaunch(c, ct) {
  const n = launchTurns();
  (G.launches = G.launches || []).push({ cid: c.id, ct: ct.id, left: n, total: n });
  hooks.snd('wonder');
  log(
    c.id,
    `${ct.name}: Das Raumschiff steht auf der Startrampe! Noch ${n} Runden Startvorbereitung – halte die Stadt.`,
  );
  for (const o of G.civs)
    if (o.id !== c.id && o.alive && !o.rebel)
      log(
        o.id,
        `${c.name} bereitet in ${ct.name} den Start eines Raumschiffs vor! In ${n} Runden hebt es ab – erobere oder sabotiere die Stadt, um den Start zu verhindern.`,
      );
}
// eine Runde Startvorbereitung; gibt den Sieger zurück, falls eine Rakete abhebt
export function launchTick() {
  for (const l of [...(G.launches || [])]) {
    const ct = G.cities.find((x) => x.id === l.ct);
    if (!ct || ct.civ !== l.cid || !civ(l.cid).alive) {
      G.launches = G.launches.filter((x) => x !== l);
      const nm = ct ? ct.name : 'der Stadt';
      for (const o of G.civs)
        if (o.alive && !o.rebel)
          log(
            o.id,
            `Der Raumschiffstart von ${civ(l.cid).name} in ${nm} ist gescheitert – die Stadt ist gefallen.`,
          );
      continue;
    }
    const sg = besieged(ct);
    l.left = Math.max(0, l.left - (sg ? 0.5 : 1));
    if (l.left <= 0) return l.cid;
    if (Math.ceil(l.left) === 3 || (sg && l.cid === 0 && l.sg !== G.turn - 1))
      log(
        l.cid,
        `${ct.name}: noch ${Math.ceil(l.left)} Runden bis zum Start${sg ? ' – die Belagerung verzögert die Vorbereitung' : ''}.`,
      );
    if (sg) l.sg = G.turn;
  }
  return null;
}
// Sabotage eines Spions in der Startstadt
export function sabotageLaunch(ct) {
  const l = launchOf(ct);
  if (!l) return 0;
  const add = Math.max(1, Math.round(3 * SM()));
  l.left = Math.min(l.total, l.left + add);
  return add;
}
