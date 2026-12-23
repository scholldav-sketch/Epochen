// Regeln: Bewegung, Kampf, Eroberung, Arbeiter, Sicht.
import { IMP, LINES, RES, TD, TER, UN } from '../data.js';
import { dist, nbrs, ringR, Heap } from '../hex.js';
import { hasRes, isEnemy } from './diplomacy.js';
import { bestMil, fx, notForCiv, replOf, roadTurns, suggest } from './economy.js';
import { enterRuin } from './events.js';
import { infiltrate, releaseSpies } from './agents.js';
import { learn } from './tech.js';
import {
  G,
  SM,
  citiesOf,
  cityAt,
  civ,
  hooks,
  log,
  notes,
  rnd,
  room,
  unitAt,
  unitsAt,
  unitsOf,
} from '../state.js';

export function impTarget(u) {
  const c = civ(u.civ),
    T = G.tiles[u.i];
  const ok = (i) => {
    const t = G.tiles[i];
    return t.r && IMP[t.r] && !t.imp && t.own === u.civ;
  };
  if (ok(u.i)) return u.i;
  for (const n of nbrs(u.i)) if (G.tiles[n].r === 'fish' && ok(n)) return n;
  if (T.r && IMP[T.r] && !T.imp) return u.i;
  return -1;
}
export function workSpots(u) {
  const c = civ(u.civ),
    out = [];
  G.tiles.forEach((T, i) => {
    if (T.own !== u.civ || !T.r || !IMP[T.r] || T.imp || !c.techs[IMP[T.r].t]) return;
    if (G.units.some((w) => w !== u && ((w.work && w.work.i === i) || (w.auto && w.wtgt === i)))) return;
    const st = T.t === 'water' ? nbrs(i).filter((n) => passable(n)) : [i];
    for (const sp of st) {
      if (!room(sp, u.civ, u)) continue;
      out.push({ t: i, s: sp, sc: dist(u.i, sp) - (RES[T.r].lux ? 3 : 0) });
      break;
    }
  });
  return out.sort((a, b) => a.sc - b.sc);
}
export function roadTarget(u) {
  const cs = citiesOf(u.civ);
  let best = null;
  for (const a of cs) {
    const b = cs.filter((x) => x !== a).sort((x, y) => dist(x.i, a.i) - dist(y.i, a.i))[0];
    if (!b || dist(a.i, b.i) > 9) continue;
    const p = path({ i: a.i, civ: u.civ, type: 'worker', mp: 99 }, b.i);
    if (!p) continue;
    for (const t of p) {
      if (G.tiles[t].road || cityAt(t)) continue;
      if (
        G.tiles[t].own !== u.civ ||
        G.units.some((w) => w !== u && ((w.work && w.work.i === t) || w.wtgt === t))
      )
        break;
      const d = dist(u.i, t);
      if (!best || d < best.d) best = { t, d };
      break;
    }
  }
  return best ? best.t : null;
}
export function autoWork(u) {
  if (u.work) return;
  const sp = workSpots(u);
  u.wtgt = null;
  for (const o of sp.slice(0, 5)) {
    if (u.i !== o.s) {
      if (!path(u, o.s)) continue;
      moveUnit(u, o.s, false);
      u.goto = null;
    }
    u.wtgt = o.t;
    if (u.i === o.s) {
      u.work = { k: 'imp', i: o.t, left: 3 };
      u.mp = 0;
    }
    return;
  }
  const rt = roadTarget(u);
  if (rt == null) return;
  u.wtgt = rt;
  if (u.i !== rt) {
    if (!room(rt, u.civ, u)) {
      u.wtgt = null;
      return;
    }
    moveUnit(u, rt, false);
    u.goto = null;
  }
  if (u.i === rt && u.mp > 0) {
    u.work = { k: 'road', i: rt, left: roadTurns(rt, u.civ) };
    u.mp = 0;
  }
}
export function impWhy(u, i) {
  const t = G.tiles[i],
    m = IMP[t.r];
  if (t.own !== u.civ) return 'nur im eigenen Gebiet';
  if (!civ(u.civ).techs[m.t]) return 'benötigt ' + TD[m.t].n;
  return null;
}
export function passable(i) {
  return G.tiles[i].t !== 'water';
}
// Abstand jedes Wasserfeldes zum nächsten Land (einmal je Karte berechnet)
const LD = new WeakMap();
export function landDist(i) {
  let d = LD.get(G.tiles);
  if (!d) {
    d = new Int16Array(G.tiles.length).fill(99);
    const q = [];
    G.tiles.forEach((T, k) => {
      if (T.t !== 'water') {
        d[k] = 0;
        q.push(k);
      }
    });
    for (let h = 0; h < q.length; h++)
      for (const n of nbrs(q[h]))
        if (d[n] > d[q[h]] + 1) {
          d[n] = d[q[h]] + 1;
          q.push(n);
        }
    LD.set(G.tiles, d);
  }
  return d[i];
}
// Galeeren: höchstens ein Wasserfeld zwischen Schiff und Land (Abstand zum Land ≤ 2)
export function coastOk(u, i) {
  const r = UN[u.type].coast;
  return !r || G.tiles[i].t !== 'water' || landDist(i) <= r;
}
export function canEnter(u, i) {
  return UN[u.type].naval
    ? (G.tiles[i].t === 'water' && coastOk(u, i)) || (!!cityAt(i) && cityAt(i).civ === u.civ)
    : G.tiles[i].t !== 'water';
}
// Händler und Spione zählen nicht zum Stapel und teilen Felder mit anderen Reichen
function roomFor(u, i) {
  return UN[u.type].ghost ? true : room(i, u.civ);
}
// Spion darf eine fremde Stadt als Ziel betreten (unterwandern)
export function spyTarget(u, i) {
  const ct = cityAt(i);
  return !!UN[u.type].spy && !!ct && ct.civ !== u.civ && !civ(ct.civ).rebel;
}
export function canAtk(u, i) {
  return UN[u.type].s > 0 && (canEnter(u, i) || (UN[u.type].naval && !!cityAt(i)));
}
export function mcost(i) {
  return TER[G.tiles[i].t].mv;
}
export function isRoad(i) {
  return G.tiles[i].road || !!cityAt(i);
}
export function ecost(a, b, u) {
  if (isRoad(a) && isRoad(b)) return 1 / 3;
  const m = mcost(b);
  // Jäger: Wald und Hügel kosten nur 1 Bewegung
  if (u && m > 1 && UN[u.type].woods && ['forest', 'hill'].includes(G.tiles[b].t)) return 1;
  return m;
}
export function hostileAt(i, cid) {
  const c = cityAt(i);
  return unitsAt(i).some((u) => isEnemy(u.civ, cid)) || (c && isEnemy(c.civ, cid));
}
export function path(u, goal) {
  const N = G.W * G.H,
    d = new Float64Array(N).fill(Infinity),
    pv = new Int32Array(N).fill(-1);
  d[u.i] = 0;
  // A*: Schätzung = Abstand × billigster Schritt (Straße); Felder-Prüfung je Suche zwischengespeichert
  const h = (i) => dist(i, goal) / 3,
    ok = new Int8Array(N),
    open = new Heap();
  open.push(h(u.i), u.i);
  while (open.size) {
    const cur = open.pop();
    if (cur === goal) break;
    if (d[cur] === Infinity) continue;
    for (const n of nbrs(cur)) {
      if (n === goal) {
        if (!canEnter(u, n) && !(canAtk(u, n) && hostileAt(n, u.civ)) && !spyTarget(u, n)) continue;
        if (u.civ === 0 && !G.seen[n]) continue;
      } else {
        // 1 = begehbar, 2 = gesperrt
        if (!ok[n]) {
          const ct = cityAt(n);
          ok[n] =
            canEnter(u, n) && !(u.civ === 0 && !G.seen[n]) && roomFor(u, n) && !(ct && ct.civ !== u.civ)
              ? 1
              : 2;
        }
        if (ok[n] === 2) continue;
      }
      const nd = d[cur] + ecost(cur, n, u);
      if (nd < d[n]) {
        d[n] = nd;
        pv[n] = cur;
        open.push(nd + h(n), n);
      }
    }
  }
  if (d[goal] === Infinity) return null;
  const p = [];
  for (let c = goal; c !== u.i; c = pv[c]) p.unshift(c);
  return p;
}
export function reach(u) {
  const N = G.W * G.H,
    d = new Float64Array(N).fill(Infinity),
    mv = new Set(),
    at = new Set();
  d[u.i] = 0;
  const open = [u.i];
  while (open.length) {
    let b = 0;
    for (let k = 1; k < open.length; k++) if (d[open[k]] < d[open[b]]) b = k;
    const cur = open.splice(b, 1)[0];
    if (d[cur] >= u.mp - 0.01) continue;
    for (const n of nbrs(cur)) {
      if (!G.seen[n]) continue;
      if (spyTarget(u, n)) {
        mv.add(n);
        continue;
      }
      if (hostileAt(n, u.civ)) {
        if (canAtk(u, n)) at.add(n);
        continue;
      }
      if (!canEnter(u, n)) continue;
      if (cityAt(n) && cityAt(n).civ !== u.civ) continue;
      if (!roomFor(u, n)) continue;
      const nd = d[cur] + ecost(cur, n, u);
      if (nd < d[n]) {
        d[n] = nd;
        mv.add(n);
        open.push(n);
      }
    }
  }
  return { mv, at };
}
export function moveUnit(u, goal, atk) {
  if (u.i === goal) {
    u.goto = null;
    return;
  }
  const p = path(u, goal);
  if (!p) {
    u.goto = null;
    return;
  }
  u.fort = false;
  u.sleep = false;
  u.work = null;
  for (const n of p) {
    if (u.mp <= 0) break;
    if (n === goal && spyTarget(u, n)) {
      infiltrate(u, cityAt(n));
      return;
    }
    if (hostileAt(n, u.civ)) {
      if (n === goal && atk && UN[u.type].s > 0) attack(u, n);
      u.goto = null;
      return;
    }
    // fremde Städte betritt man nur als Angreifer oder Spion
    if (cityAt(n) && cityAt(n).civ !== u.civ && !UN[u.type].trade) break;
    if (!roomFor(u, n)) break;
    u.mp = Math.max(0, u.mp - ecost(u.i, n, u));
    if (u.mp < 0.01) u.mp = 0;
    u.i = n;
    u.ship = null;
    if (G.tiles[n].ruin) enterRuin(u, n);
    for (const c2 of G.units) if (c2.ship === u.id) c2.i = n;
  }
  u.goto = u.i === goal ? null : goal;
}
export function ugp(u) {
  return !!UN[u.type].gp;
}
export function cgp(ct) {
  return !!civ(ct.civ).techs.gunpowder;
}
export function uStr(u, def, oppGp) {
  const e = fx(civ(u.civ));
  let s = UN[u.type].s * (1 + (e.combat || 0) / 100) * (u.vet === 2 ? 1.4 : u.vet ? 1.2 : 1);
  if (def) {
    let b = TER[G.tiles[u.i].t].def || 0;
    if (u.fort && !UN[u.type].naval) b += 0.25;
    const ct = cityAt(u.i);
    if (ct) b += 0.5 + (ct.blds.walls ? 0.5 : 0) + (ct.blds.castle ? 0.25 : 0);
    s *= 1 + b;
    if (UN[u.type].siege) s *= 0.6;
    if (UN[u.type].dfb) s *= UN[u.type].dfb;
  }
  if (oppGp === false && UN[u.type].gp) s *= 1.25;
  if (!def && UN[u.type].atk) s *= UN[u.type].atk;
  // Jäger im Wald, Krieger mit Steinwerkzeugen
  if (UN[u.type].woods && G.tiles[u.i].t === 'forest') s *= 1.25;
  if (u.type === 'warrior' && civ(u.civ).techs.stone) s *= 7 / 6;
  return s;
}
export function cStr(ct, oppGp) {
  const c = civ(ct.civ);
  return (
    (Math.max(6, UN[bestMil(c)].s * 0.9) + ct.pop * 1.5) *
    (ct.blds.walls ? 1.5 : 1) *
    (ct.blds.castle ? 1.25 : 1) *
    (oppGp === false && cgp(ct) ? 1.25 : 1)
  );
}
export function odds(A, D) {
  const r = A / Math.max(0.1, D);
  return {
    dd: Math.min(100, Math.round(30 * Math.pow(r, 0.9))),
    da: Math.min(100, Math.round(30 / Math.pow(r, 0.9))),
  };
}
// Verteidiger eines Feldes: die stärkste Einheit des Stapels (unter Berücksichtigung der LP)
export function defender(i, a) {
  // nur Einheiten, die mit dem Angreifer verfeindet sind (Händler fremder Reiche bleiben unbehelligt)
  const us = unitsAt(i).filter((x) => !a || isEnemy(x.civ, a.civ));
  if (!us.length) return null;
  const g = a ? ugp(a) : undefined,
    sc = (x) => (UN[x.type].s ? uStr(x, true, g) * (0.5 + x.hp / 200) : -1);
  return us.reduce((b, x) => (sc(x) > sc(b) ? x : b));
}
export function defStr(i, a) {
  const g = a ? ugp(a) : undefined,
    d = defender(i, a);
  if (d) return UN[d.type].s ? uStr(d, true, g) : 0;
  const ct = cityAt(i);
  return ct ? cStr(ct, g) : 0;
}
export function winProb(u, i) {
  const d = defender(i, u),
    ct = cityAt(i);
  if ((d && !UN[d.type].s) || (!d && !ct)) return { w: 1, l: 0 };
  const w = pWin(attStr(u, i), defStr(i, u), u.hp, d ? d.hp : ct.hp);
  return { w, l: 1 - w };
}
export function attStr(u, i) {
  const d = defender(i, u),
    ct = cityAt(i);
  return uStr(u, false, d ? ugp(d) : ct ? cgp(ct) : undefined) * (UN[u.type].siege && ct ? 2 : 1);
}
export function fight(A, D, ha, hd) {
  const q = A / (A + D);
  while (ha > 0 && hd > 0) {
    if (rnd() < q) hd -= 10;
    else ha -= 10;
  }
  return { ha, hd };
}
export function pWin(A, D, ha, hd) {
  const q = A / Math.max(0.01, A + D),
    m = new Map(),
    f = (i, j) => {
      if (j <= 0) return 1;
      if (i <= 0) return 0;
      const k = i * 1000 + j;
      if (m.has(k)) return m.get(k);
      const v = q * f(i, j - 1) + (1 - q) * f(i - 1, j);
      m.set(k, v);
      return v;
    };
  return f(Math.ceil(ha / 10), Math.ceil(hd / 10));
}
export function removeUnit(u) {
  G.units = G.units.filter((x) => x !== u && x.ship !== u.id);
  hooks.unitRemoved(u);
}
export function attack(u, i) {
  const d = defender(i, u),
    ct = cityAt(i),
    ac = civ(u.civ),
    r = () => 0.8 + rnd() * 0.4;
  const me = u.civ === 0,
    them = (d && d.civ === 0) || (ct && ct.civ === 0);
  const nm = (x) => (civ(x.civ).rebel ? 'Rebellen' : civ(x.civ).name);
  u.mp = 0;
  u.fort = false;
  if (d) {
    if (!UN[d.type].s) {
      // nur zivile Einheiten auf dem Feld: alle werden vernichtet
      const all = unitsAt(i).filter((x) => isEnemy(x.civ, u.civ));
      for (const x of all) removeUnit(x);
      // Händler werden geplündert
      const tr = all.filter((x) => UN[x.type].trade).length;
      if (tr) {
        const loot = Math.round(12 * tr * SM());
        ac.gold += loot;
        log(
          u.civ,
          `${nm(u)} plündern ${tr > 1 ? tr + ' Händler' : 'einen Händler'} (${nm(d)}) und erbeuten ${loot} Gold.`,
          them,
        );
        if (them && !me) log(0, `Ein Händler wurde überfallen.`);
      }
      // nur vorrücken, wenn das Feld jetzt leer ist (friedliche Einheiten anderer Reiche bleiben stehen)
      if (!ct && canEnter(u, i) && !unitsAt(i).length) u.i = i;
      log(
        u.civ,
        all.length > 1
          ? `${nm(u)} vernichten ${all.length} zivile Einheiten (${nm(d)}).`
          : `${nm(u)} vernichten einen ${UN[d.type].n} (${nm(d)}).`,
        them,
      );
      return;
    }
    const r0 = fight(attStr(u, i), uStr(d, true, ugp(u)), u.hp, d.hp);
    r0.dmgA = u.hp - Math.max(0, r0.ha);
    r0.dmgD = d.hp - Math.max(0, r0.hd);
    u.hp = r0.ha;
    d.hp = r0.hd;
    if (me || them) hooks.snd('fight');
    if (d.hp <= 0) {
      removeUnit(d);
      reward(ac, d);
      promote(u);
      if (!ct && canEnter(u, i) && !unitsAt(i).length) {
        u.i = i;
        u.ship = null;
      }
      hooks.anim(i, '−' + r0.dmgD, '#ff6b6b');
      hooks.anim(u.i, r0.dmgA ? '−' + r0.dmgA : '', '#ffd27a');
      log(
        u.civ,
        `${UN[u.type].n} (${nm(u)}) besiegt ${UN[d.type].n} (${nm(d)}) und behält ${u.hp} LP.`,
        them || me,
      );
    } else {
      hooks.anim(d.i, '−' + r0.dmgD, '#ffd27a');
      hooks.anim(u.i, '−' + r0.dmgA, '#ff6b6b');
      removeUnit(u);
      reward(civ(d.civ), u);
      promote(d);
      log(u.civ, `${UN[u.type].n} (${nm(u)}) fällt im Angriff auf ${UN[d.type].n} (${nm(d)}).`, them || me);
    }
    return;
  }
  if (ct) {
    const h0 = ct.hp,
      a0 = u.hp,
      r0 = fight(attStr(u, i), cStr(ct, ugp(u)), u.hp, ct.hp);
    u.hp = r0.ha;
    ct.hp = Math.max(0, r0.hd);
    hooks.anim(i, '−' + (h0 - ct.hp), '#ff6b6b');
    hooks.anim(u.i, '−' + (a0 - Math.max(0, u.hp)), '#ffd27a');
    if (me || them) hooks.snd('fight');
    if (u.hp <= 0) {
      removeUnit(u);
      log(u.civ, `Angriff auf ${ct.name} abgewehrt.`, them || me);
      return;
    }
    if (UN[u.type].naval) {
      ct.hp = 0;
      log(
        u.civ,
        `Beschuss von ${ct.name}: Die Verteidigung ist gebrochen – Landtruppen können die Stadt jetzt einnehmen.`,
        them || me,
      );
      return;
    }
    conquer(u, ct);
  }
}
// Kampferfahrung: nach dem ersten Sieg Veteran (+20 %), ab vier Siegen Elite (+40 %)
export function promote(u) {
  u.xp = (u.xp || 0) + 1;
  const v = u.xp >= 4 ? 2 : 1;
  if ((u.vet || 0) < v) {
    u.vet = v;
    if (u.civ === 0) log(0, `${UN[u.type].n} ist jetzt ${v === 2 ? 'Elite (+40 %)' : 'Veteran (+20 %)'}.`);
  }
}
export function reward(c, dead) {
  const e = fx(c);
  const g = (e.goldKill || 0) + (civ(dead.civ).rebel ? 10 : 0);
  if (g && !c.rebel) c.gold += g;
}
export function conquer(u, ct) {
  const old = civ(ct.civ);
  releaseSpies(ct);
  if (civ(u.civ).rebel) {
    ct.pop = Math.max(1, ct.pop - 1);
    ct.hp = 40;
    old.gold = Math.max(0, old.gold - 25);
    log(old.id, `Rebellen plündern ${ct.name}! Einwohner und Gold verloren.`, old.id === 0);
    return;
  }
  const nc = civ(u.civ);
  // Kriegsbeute: Gold aus der Stadt und der Schatzkammer, manchmal Wissen
  const loot = Math.round(Math.min(old.gold * 0.25, 150 * SM()) + ct.pop * 6 * SM());
  old.gold = Math.max(0, old.gold - Math.min(old.gold * 0.25, 150 * SM()));
  nc.gold += loot;
  let booty = '';
  if (rnd() < 0.35) {
    const ts = Object.keys(old.techs).filter((k) => !nc.techs[k] && TD[k]);
    if (ts.length) {
      const t = ts[Math.floor(rnd() * ts.length)];
      learn(nc, t);
      booty = ` und das Wissen über ${TD[t].n}`;
    }
  }
  log(nc.id, `Kriegsbeute in ${ct.name}: ${loot} Gold${booty}.`);
  promote(u);
  ct.civ = nc.id;
  ct.auto = 0;
  ct.pop = Math.max(1, ct.pop - 1);
  ct.hp = 50;
  ct.prodP = 0;
  const wasCap = ct.cap;
  ct.cap = false;
  ct.food = 0;
  G.tiles.forEach((T) => {
    if (T.oc === ct.id) T.own = nc.id;
  });
  u.i = ct.i;
  if (fx(nc).calm) ct.calm = G.turn + Math.round(fx(nc).calm * SM());
  ct.build = nc.ai ? suggest(ct) : null;
  log(nc.id, `${nc.name} erobert ${ct.name} von ${old.name}!`, 1);
  if (wasCap) {
    const rest = citiesOf(old.id).sort((a, b) => b.pop - a.pop);
    if (rest[0]) rest[0].cap = true;
  }
  checkAlive(old);
  if (nc.id === 0) hooks.snd('capture');
  else if (old.id === 0) hooks.snd('cityLost');
  if (nc.id === 0) {
    if (ct.ocap) notes.push(`${ct.name} war eine Hauptstadt und kann nicht niedergebrannt werden.`);
    else hooks.captured(ct);
  } else if (nc.ai && !ct.ocap && ct.pop <= 2 && rnd() < 0.35) raze(ct);
}
export function raze(ct) {
  const by = civ(ct.civ);
  releaseSpies(ct);
  G.cities = G.cities.filter((x) => x !== ct);
  G.tiles.forEach((T) => {
    if (T.oc === ct.id) {
      T.oc = -1;
      T.own = -1;
    }
  });
  log(by.id, `${by.name} brennt ${ct.name} nieder.`, 1);
  hooks.cityRemoved(ct);
}
export function checkAlive(c) {
  if (citiesOf(c.id).length || unitsOf(c.id).some((u) => u.type === 'settler')) return;
  c.alive = false;
  G.units = G.units.filter((u) => u.civ !== c.id);
  log(c.id, `${c.name} ist untergegangen.`, 1);
}
export function upTo(u) {
  const c = civ(u.civ);
  for (const L0 of LINES) {
    const base = UN[u.type].repl || u.type,
      j = L0.indexOf(base);
    if (j < 0) continue;
    const L = L0.map((k) => replOf(c, k));
    let t = null;
    for (let k = j + 1; k < L.length; k++) {
      const d = UN[L[k]];
      if (notForCiv(c, L[k])) continue;
      if ((!d.t || c.techs[d.t]) && (!d.needs || hasRes(c.id, d.needs))) t = L[k];
    }
    return t;
  }
  return null;
}
export function canUp(u) {
  const t = upTo(u);
  if (!t) return null;
  const cost = Math.round((UN[t].c - UN[u.type].c) * 2 + 10),
    why =
      G.tiles[u.i].own !== u.civ
        ? 'nur im eigenen Gebiet möglich'
        : u.mp <= 0
          ? 'keine Bewegung mehr übrig'
          : civ(u.civ).gold < cost
            ? 'zu wenig Gold'
            : null;
  return { t, cost, why };
}
export function doUp(u) {
  const r = canUp(u);
  if (!r || r.why) return;
  civ(u.civ).gold -= r.cost;
  const old = UN[u.type].n;
  u.type = r.t;
  u.mp = 0;
  u.fort = false;
  if (u.civ === 0) log(0, `${old} zu ${UN[r.t].n} aufgerüstet.`);
}
export function explore(u) {
  // Bekannte Ruinen in der Nähe zuerst erkunden
  const rs = G.tiles
    .map((T, i) => i)
    .filter((i) => G.tiles[i].ruin && G.seen[i] && dist(i, u.i) <= 8 && room(i, u.civ))
    .sort((a, b) => dist(a, u.i) - dist(b, u.i));
  for (const t of rs.slice(0, 3))
    if (path(u, t)) {
      moveUnit(u, t, false);
      return;
    }
  const cand = [];
  G.tiles.forEach((T, i) => {
    if (G.seen[i] && canEnter(u, i) && room(i, u.civ) && nbrs(i).some((n) => !G.seen[n])) cand.push(i);
  });
  if (!cand.length) {
    u.auto = false;
    return;
  }
  cand.sort((a, b) => dist(a, u.i) - dist(b, u.i));
  for (const t of cand.slice(0, 6)) {
    const p = path(u, t);
    if (p) {
      moveUnit(u, t, false);
      return;
    }
  }
  u.auto = false;
}
export function visible() {
  const v = new Uint8Array(G.W * G.H);
  const dm = civ(0).techs.domest ? 1 : 0;
  for (const u of G.units)
    if (u.civ === 0)
      for (const j of ringR(
        u.i,
        (u.type === 'scout' ? 3 : 2) + (dm && (u.type === 'scout' || u.type === 'hunter') ? 1 : 0),
      ))
        v[j] = 1;
  for (const c of G.cities) if (c.civ === 0) for (const j of ringR(c.i, 2)) v[j] = 1;
  G.tiles.forEach((T, i) => {
    if (T.own === 0) v[i] = 1;
  });
  for (let i = 0; i < v.length; i++) if (v[i]) G.seen[i] = 1;
  return v;
}

// Belagerung: feindliche Kampfeinheiten direkt neben der Stadt
export function besieged(ct) {
  return nbrs(ct.i).some((n) => unitsAt(n).some((x) => UN[x.type].s > 0 && isEnemy(x.civ, ct.civ)));
}
