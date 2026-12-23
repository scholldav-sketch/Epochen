// Hotseat: mehrere Menschen spielen abwechselnd auf einem Gerät.
// Das ganze Spiel ist darauf gebaut, dass der Mensch am Zug auf Platz 0 sitzt. Beim Spielerwechsel
// werden deshalb zwei Reiche vollständig getauscht (alle Verweise auf ihre Nummern), sodass immer
// der Mensch am Zug Platz 0 hat. Im Einzelspiel wird nie getauscht.
import { G, notes, setNotes } from '../state.js';

// alle Felder, die eine Reichsnummer enthalten
export function swapCiv(a, b) {
  if (a === b) return;
  const m = (x) => (x === a ? b : x === b ? a : x);
  const mk = (o) => {
    if (!o) return o;
    const r = {};
    for (const k of Object.keys(o)) r[/^\d+$/.test(k) ? m(+k) : k] = o[k];
    return r;
  };
  const ca = G.civs[a],
    cb = G.civs[b];
  G.civs[a] = cb;
  G.civs[b] = ca;
  cb.id = a;
  ca.id = b;
  for (const c of G.civs) if (c.am) for (const x of c.am) if (x.o != null) x.o = m(x.o);
  for (const u of G.units) {
    u.civ = m(u.civ);
    if (u.vs != null) u.vs = m(u.vs);
  }
  for (const c of G.cities) {
    c.civ = m(c.civ);
    if (c.founder != null) c.founder = m(c.founder);
  }
  for (const T of G.tiles) if (T.own >= 0) T.own = m(T.own);
  const nd = {};
  for (const [k, d] of Object.entries(G.dip || {})) {
    const [x, y] = k.split('-').map((v) => m(+v));
    d.decl = mk(d.decl) || {};
    if (d.prom) d.prom = mk(d.prom);
    nd[x < y ? x + '-' + y : y + '-' + x] = d;
  }
  G.dip = nd;
  for (const d of G.deals || []) {
    d.a = m(d.a);
    d.b = m(d.b);
  }
  for (const o of G.offers || []) {
    o.from = m(o.from);
    o.to = m(o.to ?? 0);
    if (o.x && typeof o.x.o === 'number') o.x.o = m(o.x.o);
    if (o.x && typeof o.x.z === 'number') o.x.z = m(o.x.z);
  }
  if (G.vw) {
    const v = {};
    for (const k of Object.keys(G.vw)) v[k.replace(/^\d+/, (n) => m(+n))] = G.vw[k];
    G.vw = v;
  }
  if (G.over && G.over.cid != null) G.over.cid = m(G.over.cid);
  for (const l of G.launches || []) l.cid = m(l.cid);
}

// lebende Menschen in Sitzreihenfolge
export function humans() {
  return G.civs.filter((c) => !c.ai && !c.rebel && c.alive).sort((x, y) => x.seat - y.seat);
}
export function isHuman(id) {
  const c = G.civs[id];
  return !!c && !c.ai && !c.rebel;
}

// Den Menschen mit Nummer id auf Platz 0 holen. Seine aufgedeckte Karte zieht mit um.
export function focus(id) {
  if (!id) return;
  for (const o of G.offers || []) o.to = o.to ?? 0;
  const a = G.civs[0],
    b = G.civs[id];
  a.seen = G.seen;
  G.seen = b.seen || new Array(G.W * G.H).fill(0);
  delete b.seen;
  // Hinweise der Runde gehören dem bisherigen Menschen
  if (notes.length) a.inbox = (a.inbox || []).concat(notes);
  setNotes([]);
  swapCiv(0, id);
}

// Nachrichten für einen Menschen merken, der gerade nicht am Zug ist
export function mail(id, m) {
  const c = G.civs[id];
  if (!c || c.ai || c.rebel) return;
  (c.inbox = c.inbox || []).push(m);
  if (c.inbox.length > 40) c.inbox.splice(0, c.inbox.length - 40);
}
