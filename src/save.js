// Speichern, Laden, Migration alter Spielstände.
import { PEOPLES, TE, UN } from './data.js';
import { G } from './state.js';

export const KEY = 'epochen-proto-1';
// Jedes Spiel hat einen eigenen Spielstand (G.gid). Nach jeder Runde wird er überschrieben.
// KEY hält zusätzlich das zuletzt gespielte Spiel für „Fortsetzen“.
let pending = null,
  onSaved = null;
export function newGid() {
  return Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
}
export function setOnSaved(fn) {
  onSaved = fn;
}
export function slotMeta(g) {
  const c = g.civs[0],
    pp = PEOPLES[c.people];
  // Hotseat: alle Menschen in Sitzreihenfolge
  const hs = g.hot ? g.civs.filter((x) => !x.ai && !x.rebel).sort((a, b) => a.seat - b.seat) : [];
  return {
    name: hs.length
      ? 'Hotseat: ' + hs.map((x) => (PEOPLES[x.people] ? PEOPLES[x.people].adj : x.name)).join(', ')
      : pp
        ? `${pp.adj} – ${pp.L.n}`
        : c.name,
    hum: hs.length || 1,
    turn: g.turn,
    diff: g.diff ?? 1,
    speed: g.speed ?? 0,
    over: g.over ? (g.over.win ? 'sieg' : 'niederlage') : null,
    civs: g.civs.filter((c) => !c.rebel).length,
    msize: g.map ? (g.map.size ?? 1) : 1,
    mtype: (g.map && g.map.type) || 'cont',
  };
}
// Meldung an die Oberfläche, wenn nicht gespeichert werden konnte (Speicher voll)
let onSaveFail = null;
export function setOnSaveFail(f) {
  onSaveFail = f;
}
export function save() {
  if (!G) return;
  if (!G.gid) G.gid = newGid();
  const data = JSON.stringify(G);
  // früher lag hier eine zweite vollständige Kopie; die belegte nur Speicher
  try {
    localStorage.removeItem(KEY);
  } catch (e) {}
  // Spielstand des Spiels kurz danach aktualisieren (fasst schnelle Folgen zusammen)
  clearTimeout(pending);
  const gid = G.gid,
    meta = slotMeta(G);
  pending = setTimeout(() => {
    putSlot(gid, meta, data)
      .then(() => onSaved && onSaved(gid, meta, data))
      .catch((e) => onSaveFail && onSaveFail(e));
  }, 250);
}
// Sofort speichern (z. B. „Spiel speichern“); liefert den Eintrag
export async function saveNow() {
  clearTimeout(pending);
  if (!G.gid) G.gid = newGid();
  const data = JSON.stringify(G),
    meta = slotMeta(G);
  try {
    localStorage.removeItem(KEY);
  } catch (e) {}
  const e = await putSlot(G.gid, meta, data);
  if (onSaved) await onSaved(G.gid, meta, data);
  return e;
}
export function loadSave() {
  try {
    const s = localStorage.getItem(KEY);
    if (s) {
      const g = JSON.parse(s);
      if (g && g.tiles && !g.over) return g;
    }
  } catch (e) {}
  return null;
}
export function migrate(g) {
  if (
    !g ||
    !Array.isArray(g.tiles) ||
    !Array.isArray(g.civs) ||
    !Array.isArray(g.units) ||
    !Array.isArray(g.cities) ||
    !g.W ||
    !g.H
  )
    return null;
  const cl = (t) => String(t ?? '').replace(/[<>&"']/g, '');
  g.diff = g.diff ?? 1;
  // Spielstände vor 2.5.0 begannen in der Antike: alle Urzeit-Technologien gelten als erforscht
  if (!g.uz) {
    for (const c of g.civs) if (c.techs && !c.rebel) for (const t of TE) if (t[2] < 0) c.techs[t[0]] = 1;
    g.uz = 1;
  }
  if (!g.dip) {
    g.dip = {};
    const ids = g.civs.filter((c) => !c.rebel).map((c) => c.id);
    for (const a of ids)
      for (const b of ids)
        if (a < b) g.dip[a + '-' + b] = { met: true, war: true, since: 0, until: 0, decl: {} };
  }
  g.deals = g.deals || [];
  // Schiffe können sich nicht befestigen (ältere Spielstände bereinigen)
  for (const u of g.units) if (UN[u.type] && UN[u.type].naval) u.fort = false;
  g.offers = g.offers || [];
  g.wonders = g.wonders || {};
  g.speed = g.speed ?? 0;
  g.civs.forEach((c) => {
    c.q = c.q || [];
    c.name = cl(c.name);
    if (c.names) c.names = c.names.map(cl);
    c.pol = c.pol || {};
    c.fin = c.fin || {};
    c.techs = c.techs || {};
  });
  g.cities.forEach((c) => {
    c.name = cl(c.name);
  });
  g.log = (g.log || []).map((l) => ({ t: l.t, m: cl(l.m) }));
  return g;
}

// ---------- Gespeicherte Spiele (Spielstände im Spiel, ohne Datei) ----------
// Im Browser liegen sie im localStorage, in der App (Capacitor) als Dateien im App-Speicher.
export const MAXSLOTS = 25;
const IDX = 'epochen-slots',
  SK = (id) => 'epochen-slot-' + id;
function native() {
  return !!(
    typeof window !== 'undefined' &&
    window.Capacitor &&
    window.Capacitor.isNativePlatform &&
    window.Capacitor.isNativePlatform()
  );
}
async function nfs() {
  const m = await import('@capacitor/filesystem');
  return { F: m.Filesystem, dir: m.Directory.Data, enc: m.Encoding.UTF8 };
}
async function readIdx() {
  if (native()) {
    try {
      const { F, dir, enc } = await nfs();
      const r = await F.readFile({ path: 'saves/index.json', directory: dir, encoding: enc });
      return JSON.parse(r.data) || [];
    } catch (e) {
      return [];
    }
  }
  try {
    return JSON.parse(localStorage.getItem(IDX) || '[]') || [];
  } catch (e) {
    return [];
  }
}
async function writeIdx(list) {
  const s = JSON.stringify(list);
  if (native()) {
    const { F, dir, enc } = await nfs();
    await F.writeFile({ path: 'saves/index.json', data: s, directory: dir, encoding: enc, recursive: true });
  } else localStorage.setItem(IDX, s);
}
// Liste der Spielstände, neueste zuerst
export async function listSlots() {
  return (await readIdx()).sort((a, b) => b.t - a.t);
}
// Spielstand anlegen oder überschreiben. Ist die Liste voll, fällt der älteste andere weg.
export async function putSlot(id, meta, data) {
  let list = await readIdx();
  const old = list.find((e) => e.id === id);
  const e = { ...(old || {}), ...meta, id, t: Date.now() };
  if (!old && list.length >= MAXSLOTS) {
    const drop = list.filter((x) => x.id !== id).sort((a, b) => a.t - b.t)[0];
    if (drop) {
      await removeData(drop.id);
      list = list.filter((x) => x.id !== drop.id);
    }
  }
  if (native()) {
    const { F, dir, enc } = await nfs();
    await F.writeFile({ path: `saves/${id}.json`, data, directory: dir, encoding: enc, recursive: true });
  } else {
    // Browser-Speicher (etwa 5 MB) voll: älteste andere Spielstände löschen, beendete zuerst
    for (let tries = 0; ; tries++) {
      try {
        localStorage.setItem(SK(id), data);
        break;
      } catch (err) {
        const drop = list
          .filter((x) => x.id !== id)
          .sort((a, b) => (b.over ? 1 : 0) - (a.over ? 1 : 0) || a.t - b.t)[0];
        if (!drop || tries > 30) throw err;
        await removeData(drop.id);
        list = list.filter((x) => x.id !== drop.id);
        e.freed = (e.freed || 0) + 1;
      }
    }
  }
  list = list.filter((x) => x.id !== id);
  list.push(e);
  await writeIdx(list);
  return e;
}
async function removeData(id) {
  if (native()) {
    try {
      const { F, dir } = await nfs();
      await F.deleteFile({ path: `saves/${id}.json`, directory: dir });
    } catch (e) {}
  } else localStorage.removeItem(SK(id));
}
export async function loadSlot(id) {
  try {
    if (native()) {
      const { F, dir, enc } = await nfs();
      const r = await F.readFile({ path: `saves/${id}.json`, directory: dir, encoding: enc });
      const g = migrate(JSON.parse(r.data));
      if (g) g.gid = id;
      return g;
    }
    const g = migrate(JSON.parse(localStorage.getItem(SK(id))));
    if (g) g.gid = id;
    return g;
  } catch (e) {
    return null;
  }
}
export async function deleteSlot(id) {
  const list = (await readIdx()).filter((e) => e.id !== id);
  await removeData(id);
  await writeIdx(list);
  // Gelöschtes Spiel nicht mehr unter „Fortsetzen“ anbieten
  try {
    const cur = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (cur && cur.gid === id) localStorage.removeItem(KEY);
  } catch (e) {}
}
