// Sicherungsordner: Das Spiel schreibt Spielstände selbst in einen Ordner auf dem Gerät.
// Nutzt die File System Access API (Chrome und Edge am Computer, Chrome auf Android).
// Nach jeder Runde: epochen-autosicherung.json (wird überschrieben).
// Bei „Spiel speichern“: zusätzlich eine eigene Datei je Spielstand.
// Ohne diese API (iPhone, Firefox, Safari) bleibt die Datei-Sicherung als Download.

const DB = 'epochen-fs',
  STORE = 'h',
  KEY = 'dir';
export const AUTO_FILE = 'epochen-autosicherung.json';
let dir = null,
  perm = 'none'; // none | granted | prompt
let warned = false;

export function folderSupported() {
  try {
    return typeof window.showDirectoryPicker === 'function' && window.top === window;
  } catch (e) {
    return false;
  }
}
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbGet() {
  const db = await idb();
  return new Promise((res) => {
    const q = db.transaction(STORE).objectStore(STORE).get(KEY);
    q.onsuccess = () => res(q.result || null);
    q.onerror = () => res(null);
  });
}
async function idbSet(v) {
  const db = await idb();
  return new Promise((res) => {
    const t = db.transaction(STORE, 'readwrite');
    if (v) t.objectStore(STORE).put(v, KEY);
    else t.objectStore(STORE).delete(KEY);
    t.oncomplete = () => res();
    t.onerror = () => res();
  });
}
// Beim Start: gemerkten Ordner laden und Berechtigung prüfen (ohne Nachfrage)
export async function initFolder() {
  if (!folderSupported()) return;
  try {
    dir = await idbGet();
    if (dir) perm = (await dir.queryPermission({ mode: 'readwrite' })) === 'granted' ? 'granted' : 'prompt';
  } catch (e) {
    dir = null;
    perm = 'none';
  }
}
export function folderState() {
  return { ok: folderSupported(), name: dir ? dir.name || 'gewählter Ordner' : null, perm };
}
// Ordner wählen (muss aus einem Tipp heraus aufgerufen werden)
export async function chooseFolder() {
  const h = await window.showDirectoryPicker({ id: 'epochen', mode: 'readwrite', startIn: 'documents' });
  dir = h;
  perm = 'granted';
  await idbSet(h);
  return h.name;
}
// Zugriff nach Neustart erneuern (Browser fragen einmal pro Sitzung)
export async function renewFolder() {
  if (!dir) return false;
  perm = (await dir.requestPermission({ mode: 'readwrite' })) === 'granted' ? 'granted' : 'prompt';
  return perm === 'granted';
}
export async function forgetFolder() {
  dir = null;
  perm = 'none';
  await idbSet(null);
}
// Datei in den Ordner schreiben; liefert true bei Erfolg
export async function writeFile(name, data) {
  if (!dir || perm !== 'granted') return false;
  try {
    const fh = await dir.getFileHandle(name, { create: true });
    const w = await fh.createWritable();
    await w.write(data);
    await w.close();
    return true;
  } catch (e) {
    perm = 'prompt';
    return false;
  }
}
// Nach jeder Runde: automatische Sicherung. Meldet einmal, wenn der Zugriff erneuert werden muss.
export async function autoBackup(data, onNeedRenew) {
  if (!dir) return;
  if (perm !== 'granted') {
    if (!warned && onNeedRenew) onNeedRenew();
    warned = true;
    return;
  }
  await writeFile(AUTO_FILE, data);
}
// Spielstände im Ordner (neueste zuerst)
export async function listFolder() {
  if (!dir || perm !== 'granted') return [];
  const out = [];
  try {
    for await (const [name, h] of dir.entries()) {
      if (h.kind !== 'file' || !/^epochen.*\.json$/i.test(name)) continue;
      const f = await h.getFile();
      out.push({ name, t: f.lastModified, size: f.size });
    }
  } catch (e) {}
  return out.sort((a, b) => b.t - a.t);
}
export async function readFolderFile(name) {
  const h = await dir.getFileHandle(name);
  return (await h.getFile()).text();
}
// Dateiname für einen gespeicherten Spielstand
export function slotFileName(e) {
  const base = (e.name || 'spiel')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `epochen-${base}-runde-${e.turn}.json`;
}
