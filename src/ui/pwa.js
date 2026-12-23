// Web-App: Service Worker (offline spielen, Updates), Installation, dauerhafter Speicher.
import { $ } from '../util.js';
import { toast } from './hud.js';
import { closeModal, openModal } from './modals.js';
import { setModalKind } from './uistate.js';

let deferred = null,
  swReg = null,
  hooks = { inGame: () => false, save: async () => null };
const RESUME = 'epochen-resume',
  UPDATED = 'epochen-updated';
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

// Automatische Updates: Eine neue Version wird im Hintergrund geladen und eingespielt, sobald es niemanden stört –
// sofort im Hauptmenü, während einer Partie erst, wenn die App in den Hintergrund geht (vorher wird gespeichert,
// nach dem Neustart geht es im selben Spielstand weiter). Der Knopf in der Leiste spielt sie sofort ein.
let waitingW = null,
  applying = false;
async function applyUpdate(w) {
  if (applying || !w) return;
  applying = true;
  try {
    if (hooks.inGame()) {
      const id = await hooks.save();
      if (id) sessionStorage.setItem(RESUME, id);
    }
    sessionStorage.setItem(UPDATED, '1');
  } catch (e) {}
  w.postMessage('skipWaiting');
  // falls der Wechsel ausbleibt, trotzdem neu laden
  setTimeout(() => location.reload(), 2500);
}
function quietMoment() {
  return !hooks.inGame() && $('#modal').hidden;
}
function onWaiting(w) {
  if (!w || !navigator.serviceWorker.controller) return;
  waitingW = w;
  if (quietMoment()) return applyUpdate(w);
  const b = $('#updBar');
  b.hidden = false;
  b.onclick = () => applyUpdate(w);
}
// Nach einem automatischen Update: Hinweis zeigen und den gespeicherten Spielstand wieder öffnen
export function afterUpdate(resume) {
  let id = null,
    upd = false;
  try {
    id = sessionStorage.getItem(RESUME);
    upd = !!sessionStorage.getItem(UPDATED);
    sessionStorage.removeItem(RESUME);
    sessionStorage.removeItem(UPDATED);
  } catch (e) {}
  const ver = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '';
  if (id) resume(id);
  if (upd) setTimeout(() => toast(`Epochen wurde auf Version ${ver} aktualisiert.`, 'good'), id ? 900 : 300);
}
export function initPwa(h) {
  if (h) hooks = { ...hooks, ...h };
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
    setTimeout(() => askInstall('prompt'), 1500);
  });
  window.addEventListener('appinstalled', () => {
    $('#installBtn').hidden = true;
    toast('Epochen ist installiert – du findest es jetzt bei deinen Apps.');
  });
  // iPhone und iPad: Hinweis auf „Zum Home-Bildschirm“
  if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone()) {
    $('#iosHint').hidden = false;
    setTimeout(() => askInstall('ios'), 1500);
  }
  // Service Worker
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        swReg = reg;
        const offer = onWaiting;
        if (reg.waiting) offer(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          if (w)
            w.addEventListener('statechange', () => {
              if (w.state === 'installed') offer(w);
            });
        });
        // nach Updates sehen: beim Start, stündlich und immer, wenn die App wieder in den Vordergrund kommt
        // (auf dem iPhone wird eine installierte Web-App oft nur fortgesetzt, nicht neu gestartet)
        const look = () => reg.update().catch(() => {});
        setInterval(look, 60 * 60 * 1000);
        let last = Date.now();
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'hidden') {
            // ein wartendes Update einspielen, solange niemand hinschaut
            if (waitingW) applyUpdate(waitingW);
          } else if (Date.now() - last > 60 * 1000) {
            last = Date.now();
            look();
          }
        });
        // zurück im Hauptmenü: wartendes Update gleich einspielen
        new MutationObserver(() => {
          if (waitingW && quietMoment()) applyUpdate(waitingW);
        }).observe($('#start'), { attributes: true, attributeFilter: ['hidden'] });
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
  if (!$('#modal').hidden) closeModal();
  if (!deferred) return;
  deferred.prompt();
  try {
    await deferred.userChoice;
  } catch (e) {}
  deferred = null;
  $('#installBtn').hidden = true;
}

// Beim ersten Besuch von selbst anbieten, das Spiel zu installieren (höchstens dreimal, mit Pausen).
// Ganz automatisch geht es nicht: Browser verlangen die Zustimmung, auf dem iPhone den Weg über „Teilen“.
const ASK = 'epochen-install-ask';
function askInstall(kind) {
  if (standalone() || !$('#start') || $('#start').hidden || !$('#modal').hidden) return;
  let st = { n: 0, t: 0 };
  try {
    st = JSON.parse(localStorage.getItem(ASK) || '{}') || st;
  } catch (e) {}
  if ((st.n || 0) >= 3 || Date.now() - (st.t || 0) < 3 * 864e5) return;
  try {
    localStorage.setItem(ASK, JSON.stringify({ n: (st.n || 0) + 1, t: Date.now() }));
  } catch (e) {}
  const ios = kind === 'ios';
  const share =
    '<svg width="18" height="22" viewBox="0 0 18 22" aria-label="Teilen-Symbol" style="vertical-align:-4px"><path d="M9 1v13M4.5 5.5 9 1l4.5 4.5M3 9H1.5v11.5h15V9H15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  setModalKind('install');
  openModal(
    'Epochen als App',
    `<p class="sub">Installiert startet Epochen wie eine normale App vom Home-Bildschirm – im Vollbild, auch ohne Internet, und deine Spielstände bleiben sicher gespeichert.</p>${
      ios
        ? `<ol class="help"><li>Unten in Safari auf <b>Teilen</b> ${share} tippen.</li><li><b>„Zum Home-Bildschirm“</b> wählen (evtl. etwas nach unten scrollen).</li><li>Oben rechts auf <b>„Hinzufügen“</b> tippen.</li></ol><div class="acts"><button class="btn pri" data-act="mclose" style="flex:1">Verstanden</button></div>`
        : `<div class="acts"><button class="btn pri" data-act="install" id="instNow" style="flex:1">📲 Jetzt installieren</button><button class="btn" data-act="mclose">Später</button></div>`
    }`,
  );
}

// Knopf „Aktualisieren“: nach einer neuen Version suchen und sie sofort laden
export async function checkUpdate() {
  const ver = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '';
  if (!swReg || !navigator.serviceWorker || !navigator.serviceWorker.controller) {
    // ohne Service Worker (Artefakt, App, erster Besuch): einfach neu laden
    if (native() || !topLevel()) return toast(`Du spielst Version ${ver}.`);
    return location.reload();
  }
  toast('Suche nach einer neuen Version …');
  const take = (w) => {
    toast('Neue Version gefunden – wird geladen.', 'good');
    applyUpdate(w);
  };
  try {
    await swReg.update();
  } catch (e) {
    return toast('Keine Verbindung – versuch es später noch einmal.', 'bad');
  }
  if (swReg.waiting) return take(swReg.waiting);
  const w = swReg.installing;
  if (w) {
    w.addEventListener('statechange', () => {
      if (w.state === 'installed') take(w);
    });
    return;
  }
  toast(`Du hast schon die neueste Version (${ver}).`);
}
