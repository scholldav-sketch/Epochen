// Web-App: Service Worker (offline spielen, Updates), Installation, dauerhafter Speicher.
import { $ } from '../util.js';
import { toast } from './hud.js';

let deferred = null;
const standalone = () =>
  (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
const native = () =>
  !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const topLevel = () => {
  try {
    return window.top === window;
  } catch (e) {
    return false;
  }
};

export function initPwa() {
  if (native() || !topLevel()) return;
  // Speicher als dauerhaft markieren, damit der Browser Spielstände nicht aufräumt
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } catch (e) {}
  // Installationsknopf (Android, Chrome und Edge am Computer)
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    $('#installBtn').hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    $('#installBtn').hidden = true;
    toast('Epochen ist installiert – du findest es jetzt bei deinen Apps.');
  });
  // iPhone und iPad: Hinweis auf „Zum Home-Bildschirm“
  if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone()) $('#iosHint').hidden = false;
  // Service Worker
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        const offer = (w) => {
          if (!w || !navigator.serviceWorker.controller) return;
          const b = $('#updBar');
          b.hidden = false;
          b.onclick = () => w.postMessage('skipWaiting');
        };
        if (reg.waiting) offer(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          if (w)
            w.addEventListener('statechange', () => {
              if (w.state === 'installed') offer(w);
            });
        });
        // regelmäßig nach Updates sehen
        setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
      })
      .catch(() => {});
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloaded) return;
      reloaded = true;
      location.reload();
    });
  }
}
export async function installApp() {
  if (!deferred) return;
  deferred.prompt();
  try {
    await deferred.userChoice;
  } catch (e) {}
  deferred = null;
  $('#installBtn').hidden = true;
}
