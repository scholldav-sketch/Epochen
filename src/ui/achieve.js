// Erfolge: bleiben über alle Partien gespeichert (localStorage), werden nach jeder Runde und bei Spielende geprüft.
import { snd } from '../audio.js';
import { BU, PEOPLES, PEOPLE_KEYS } from '../data.js';
import { atWar } from '../rules/diplomacy.js';
import { G, P, SM, citiesOf } from '../state.js';
import { esc } from '../util.js';
import { toast } from './hud.js';

const KEY = 'epochen-erfolge';
const WAYS = ['herrschaft', 'kultur', 'wunder', 'raumschiff', 'punkte'];
const won = () => G.over && G.over.win;
const how = () => G.over && G.over.how;
// id, Titel, Beschreibung, Prüfung (im Spiel) – Fortschritt optional
export const ACH = [
  ['sieg', '🏆', 'Erster Sieg', 'Gewinne eine Partie.', () => won()],
  [
    'herrschaft',
    '⚔️',
    'Herrscher der Hauptstädte',
    'Gewinne durch Herrschaft.',
    () => won() && how() === 'herrschaft',
  ],
  ['kultur', '🎭', 'Leuchtende Kultur', 'Gewinne durch Kultur.', () => won() && how() === 'kultur'],
  ['wunder', '🏛️', 'Wunder der Welt', 'Gewinne durch Weltwunder.', () => won() && how() === 'wunder'],
  [
    'raumschiff',
    '🚀',
    'Zu den Sternen',
    'Gewinne mit dem Raumschiff.',
    () => won() && how() === 'raumschiff',
  ],
  ['punkte', '📜', 'Chronist', 'Gewinne nach Punkten.', () => won() && how() === 'punkte'],
  [
    'allewege',
    '🌟',
    'Fünf Wege',
    'Gewinne auf allen fünf Siegwegen.',
    null,
    (d) => [WAYS.filter((w) => d[w]).length, 5],
  ],
  [
    'allevoelker',
    '🌍',
    'Alle Völker',
    'Gewinne mit jedem der neun Völker.',
    null,
    (d) => [PEOPLE_KEYS.filter((k) => d['v_' + k]).length, PEOPLE_KEYS.length],
  ],
  ['schwer', '👑', 'Meisterstratege', 'Gewinne auf der Schwierigkeit „Schwer“.', () => won() && G.diff === 2],
  ['episch', '⏳', 'Lange Geschichte', 'Gewinne im Tempo „Episch“.', () => won() && G.speed === 2],
  [
    'blitz',
    '⚡',
    'Blitzsieg',
    'Gewinne vor Runde 120 (im Tempo Schnell; länger bei langsamerem Tempo).',
    () => won() && G.turn < 120 * SM(),
  ],
  [
    'frieden',
    '🕊️',
    'Ewiger Frieden',
    'Gewinne mit Caral, ohne je im Krieg gewesen zu sein.',
    () => won() && P().people === 'caral' && !G.everWar,
  ],
  [
    'olmeken',
    '🗿',
    'Steinerne Köpfe',
    'Gewinne den Wundersieg mit den Olmeken.',
    () => won() && how() === 'wunder' && P().people === 'olmec',
  ],
  [
    'insel',
    '🏝️',
    'Inselreich',
    'Gewinne auf einer Inselkarte.',
    () => won() && G.map && G.map.type === 'isl',
  ],
  ['grossreich', '🏙️', 'Großreich', 'Besitze zehn Städte gleichzeitig.', () => citiesOf(0).length >= 10],
  [
    'baumeister',
    '🔨',
    'Baumeister',
    'Errichte fünf Weltwunder in einer Partie.',
    () =>
      Object.entries(G.wonders || {}).filter(([k, id]) => {
        const c = G.cities.find((x) => x.id === id);
        return c && c.civ === 0 && c.blds[k] && BU[k];
      }).length >= 5,
  ],
  [
    'eroberer',
    '🏰',
    'Eroberer',
    'Erobere die ursprüngliche Hauptstadt eines anderen Reiches.',
    () => G.cities.some((c) => c.ocap && c.civ === 0 && c.founder != null && c.founder !== 0),
  ],
  ['schatz', '💎', 'Schatzsucher', 'Erkunde acht Ruinen in einer Partie.', () => (G.ruinN || 0) >= 8],
];
function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch (e) {
    return {};
  }
}
function store(d) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch (e) {}
}
// Nach jeder Runde und bei Spielende aufrufen
export function achCheck() {
  if (!G || G.hot) return;
  if (G.civs.some((c) => c.id !== 0 && c.alive && !c.rebel && atWar(0, c.id))) G.everWar = 1;
  const d = load(),
    neu = [];
  if (won()) {
    if (WAYS.includes(how())) d[how()] = d[how()] || Date.now();
    d['v_' + P().people] = d['v_' + P().people] || Date.now();
  }
  for (const [id, , n, , test, prog] of ACH) {
    if (d['a_' + id]) continue;
    let ok = false;
    if (test) ok = !!test();
    else if (prog) {
      const [a, b] = prog(d);
      ok = a >= b;
    }
    if (ok) {
      d['a_' + id] = { t: Date.now(), p: P().people };
      neu.push(n);
    }
  }
  store(d);
  if (neu.length) {
    snd('wonder');
    neu.forEach((n, j) => setTimeout(() => toast(`🏆 Erfolg freigeschaltet: ${n}`), j * 1800));
  }
}
export function achCount() {
  const d = load();
  return [ACH.filter((a) => d['a_' + a[0]]).length, ACH.length];
}
export function achHtml() {
  const d = load();
  const [n, all] = achCount();
  return `<p class="sub">${n} von ${all} Erfolgen freigeschaltet. Erfolge gelten für alle Partien auf diesem Gerät.</p><div class="achs">${ACH.map(
    ([id, ic, t, ds, , prog]) => {
      const g = d['a_' + id],
        pr = prog ? prog(d) : null;
      return `<div class="ach${g ? ' on' : ''}"><span class="ai">${ic}</span><div><b>${esc(t)}</b><small>${esc(ds)}${pr && !g ? ` · ${pr[0]}/${pr[1]}` : ''}${g ? ` · ${new Date(g.t).toLocaleDateString('de-DE')}${g.p && PEOPLES[g.p] ? ' mit ' + PEOPLES[g.p].adj : ''}` : ''}</small></div></div>`;
    },
  ).join('')}</div>`;
}
