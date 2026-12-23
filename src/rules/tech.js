// Regeln: Forschung, Sozialpolitiken, Ideologien.
import { ID, PT, TD, TE } from '../data.js';
import { freeSpot, mkUnit } from './economy.js';
import { G, SM, SMT, citiesOf, hooks, log } from '../state.js';

// Grundkosten der Urzeit: auf Normal dauert sie etwa 18 Runden
export const UBASE = 6;
export function techCost(id, c) {
  const t = TD[id],
    k = TE.filter((x) => x[2] === t.era).findIndex((x) => x[0] === id),
    half = id === 'iron' && c && c.people === 'hittite';
  // steile Kurve über die Epochen, innerhalb einer Epoche wird jede Stufe etwas teurer
  const base = t.era < 0 ? UBASE : [19, 48, 190, 300, 440][t.era];
  return Math.round(base * (1 + 0.08 * k) * SMT() * (half ? 0.5 : 1));
}
export function preOk(c, p) {
  return p.split('|').some((x) => c.techs[x]);
}
export function canRes(c, id) {
  return !c.techs[id] && TD[id].pre.every((p) => preOk(c, p));
}
export function preTxt(c, id) {
  return TD[id].pre
    .filter((p) => !preOk(c, p))
    .map((p) =>
      p
        .split('|')
        .map((x) => TD[x].n)
        .join(' oder '),
    )
    .join(' + ');
}
export function resPath(c, id) {
  const out = [],
    v = (t) => {
      if (c.techs[t] || out.includes(t)) return;
      for (const p of TD[t].pre) {
        if (preOk(c, p) || p.split('|').some((x) => out.includes(x))) continue;
        const opts = p.split('|');
        let best = opts[0];
        if (opts.length > 1) {
          let bl = 1e9;
          for (const o of opts) {
            const l = resPath(c, o).filter((x) => !out.includes(x)).length;
            if (l < bl) {
              bl = l;
              best = o;
            }
          }
        }
        v(best);
      }
      out.push(t);
    };
  v(id);
  return out;
}
export function learn(c, id) {
  c.techs[id] = 1;
  // Urzeit-Start: mit der Sesshaftigkeit kommen die Antike-Technologien des Volkes
  if (id === 'settle' && c.ust) {
    const got = c.ust.filter((t) => !c.techs[t]);
    for (const t of got) c.techs[t] = 1;
    delete c.ust;
    if (got.length)
      log(c.id, `Sesshaft geworden: Euer Volk kennt nun auch ${got.map((t) => TD[t].n).join(' und ')}.`);
  }
  if (c.id === 0) hooks.snd('tech');
  if (c.res === id) c.res = null;
  c.q = (c.q || []).filter((t) => !c.techs[t]);
  if (!c.res) {
    const nx = c.q.find((t) => canRes(c, t));
    if (nx) {
      c.res = nx;
      c.q = c.q.filter((t) => t !== nx);
    }
  }
  if (c.id === 0) {
    log(0, `Erforscht: ${TD[id].n}`);
    if (id === 'industry') log(0, 'Ideologien sind freigeschaltet – wähle eine unter Politik.');
  }
}
export function polCost(c) {
  const n = Object.keys(c.pol).length,
    k = citiesOf(c.id).length;
  return Math.round((25 + 12 * Math.pow(n, 1.45)) * (1 + 0.2 * Math.max(0, k - 1)) * SM());
}
export function polInfo(id) {
  for (const t of PT) {
    const j = t.ps.findIndex((p) => p[0] === id);
    if (j >= 0) return { t, j, p: t.ps[j] };
  }
  for (const d of ID) {
    const j = d.ts.findIndex((p) => p[0] === id);
    if (j >= 0) return { ideo: d, j, p: d.ts[j] };
  }
}
export function polOpen(c, id) {
  if (c.pol[id]) return false;
  const f = polInfo(id);
  if (f.t) {
    if (f.t.req && !c.techs[f.t.req]) return false;
    if (f.j > 0 && !c.pol[f.t.ps[0][0]]) return false;
    return true;
  }
  return c.ideo === f.ideo.id;
}
export function allPols() {
  return [...PT.flatMap((t) => t.ps.map((p) => p[0])), ...ID.flatMap((d) => d.ts.map((p) => p[0]))];
}
export function adopt(c, id) {
  const cost = polCost(c);
  if (c.cult < cost || !polOpen(c, id)) return;
  c.cult -= cost;
  c.pol[id] = 1;
  const f = polInfo(id);
  if (c.id === 0) log(0, `Politik angenommen: ${f.p[1]}`);
  if (f.t && !c.fin[f.t.id] && f.t.ps.every((p) => c.pol[p[0]])) {
    c.fin[f.t.id] = 1;
    if (c.id === 0) log(0, `${f.t.n} vollendet: ${f.t.fin[1]}`);
    const fe = f.t.fin[0];
    if (fe.freeSettler) {
      const cap = citiesOf(c.id)[0];
      if (cap) {
        const s = freeSpot(cap.i, c.id);
        if (s >= 0) G.units.push(mkUnit(c.id, 'settler', s));
      }
    }
    if (fe.freeTech) {
      const av = TE.filter((t) => canRes(c, t[0])).sort((a, b) => techCost(a[0], c) - techCost(b[0], c));
      if (av[0]) learn(c, av[0][0]);
    }
  }
}
export function polAvail(c) {
  return c.cult >= polCost(c) && allPols().some((id) => polOpen(c, id));
}
