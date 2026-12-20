// Service Worker der Web-App: macht Epochen offline spielbar.
// Wird beim Bauen mit Versionsnummer versehen (vite.config.js) und als dist/sw.js ausgeliefert.
// - Spiel (index.html), Manifest und Symbole: beim Installieren vorab gespeichert.
// - Neue Version: index.html wird zuerst aus dem Netz geholt, sonst aus dem Speicher.
// - Musik: beim ersten Abspielen gespeichert; Teilanfragen (Range) werden aus dem Speicher bedient.
const VERSION = '__VERSION__';
const CORE = 'epochen-core-' + VERSION;
const MUSIC = 'epochen-music-1';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CORE).then((c) => c.addAll(FILES)));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) =>
        Promise.all(
          ks.filter((k) => k.startsWith('epochen-core-') && k !== CORE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') self.skipWaiting();
});

async function rangeFrom(res, range) {
  const buf = await res.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range || '');
  const size = buf.byteLength;
  let a = m && m[1] ? +m[1] : 0,
    b = m && m[2] ? +m[2] : size - 1;
  if (m && !m[1] && m[2]) {
    a = size - +m[2];
    b = size - 1;
  }
  b = Math.min(b, size - 1);
  return new Response(buf.slice(a, b + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${a}-${b}/${size}`,
      'Content-Length': String(b - a + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // Musik: aus dem Speicher, sonst laden und ablegen
  if (url.pathname.includes('/music/')) {
    e.respondWith(
      (async () => {
        const c = await caches.open(MUSIC);
        const key = url.origin + url.pathname;
        let hit = await c.match(key);
        if (!hit) {
          const full = await fetch(key);
          if (!full.ok) return full;
          await c.put(key, full.clone());
          hit = full;
        }
        const range = req.headers.get('range');
        return range ? rangeFrom(hit, range) : hit;
      })(),
    );
    return;
  }
  // Seite: zuerst Netz (für Updates), sonst Speicher
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    e.respondWith(
      fetch(req)
        .then((r) => {
          const copy = r.clone();
          caches.open(CORE).then((c) => c.put('./index.html', copy));
          return r;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }
  // Übrige Dateien (Symbole, Manifest): Speicher, sonst Netz
  e.respondWith(caches.match(req).then((r) => r || fetch(req)));
});
