// Speichern, Laden, Migration alter Spielstände.
import { G } from './state.js';

export const KEY = 'epochen-proto-1';
export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(G));
  } catch (e) {}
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
  if (!g.dip) {
    g.dip = {};
    const ids = g.civs.filter((c) => !c.rebel).map((c) => c.id);
    for (const a of ids)
      for (const b of ids)
        if (a < b) g.dip[a + '-' + b] = { met: true, war: true, since: 0, until: 0, decl: {} };
  }
  g.deals = g.deals || [];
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
export const MAXSLOTS = 20;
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
// Aktuelles Spiel als neuen Spielstand ablegen; liefert den Eintrag oder wirft 'full'
export async function saveSlot(meta) {
  const list = await readIdx();
  if (list.length >= MAXSLOTS) throw new Error('full');
  const id = Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  const data = JSON.stringify(G),
    e = { ...meta, id, t: Date.now() };
  if (native()) {
    const { F, dir, enc } = await nfs();
    await F.writeFile({ path: `saves/${id}.json`, data, directory: dir, encoding: enc, recursive: true });
  } else localStorage.setItem(SK(id), data);
  list.push(e);
  try {
    await writeIdx(list);
  } catch (x) {
    if (!native()) localStorage.removeItem(SK(id));
    throw x;
  }
  return e;
}
export async function loadSlot(id) {
  try {
    if (native()) {
      const { F, dir, enc } = await nfs();
      const r = await F.readFile({ path: `saves/${id}.json`, directory: dir, encoding: enc });
      return migrate(JSON.parse(r.data));
    }
    return migrate(JSON.parse(localStorage.getItem(SK(id))));
  } catch (e) {
    return null;
  }
}
export async function deleteSlot(id) {
  const list = (await readIdx()).filter((e) => e.id !== id);
  if (native()) {
    try {
      const { F, dir } = await nfs();
      await F.deleteFile({ path: `saves/${id}.json`, directory: dir });
    } catch (e) {}
  } else localStorage.removeItem(SK(id));
  await writeIdx(list);
}
