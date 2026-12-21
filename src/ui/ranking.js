// Übersicht: Rangliste aller Reiche nach Militär, Kultur, Gold, Forschung usw.
import { met, power } from '../rules/diplomacy.js';
import { score } from '../rules/economy.js';
import { cultOf, wondersOf } from '../rules/events.js';
import { G, citiesOf } from '../state.js';
import { openModal } from './modals.js';
import { setModalKind } from './uistate.js';
import { fmt } from '../util.js';

const CAT = [
  ['score', '🏆', 'Punkte', (c) => score(c)],
  ['mil', '⚔️', 'Militär', (c) => Math.round(power(c))],
  ['cult', '🎭', 'Kultur', (c) => cultOf(c)],
  ['gold', '💰', 'Gold', (c) => Math.floor(c.gold || 0)],
  ['tech', '🔬', 'Forschung', (c) => Object.keys(c.techs || {}).length],
  ['cities', '🏙️', 'Städte', (c) => citiesOf(c.id).length],
  ['pop', '👥', 'Einwohner', (c) => citiesOf(c.id).reduce((s, x) => s + x.pop, 0)],
  ['won', '🏛️', 'Weltwunder', (c) => wondersOf(c.id)],
];
const NOTE = {
  score: 'Gesamtwertung aus Städten, Einwohnern, Forschung, Wundern und Kultur.',
  mil: 'Kampfkraft aller Einheiten (nach Lebenspunkten) plus ein Grundwert je Stadt.',
  cult: 'Kultur, die im ganzen Spiel gesammelt wurde – zählt für den Kultursieg.',
  gold: 'Gold in der Schatzkammer.',
  tech: 'Erforschte Technologien.',
  cities: 'Anzahl der Städte.',
  pop: 'Einwohner aller Städte zusammen.',
  won: 'Weltwunder im eigenen Besitz.',
};
let cur = 'score';

export function rankModal(k) {
  if (k) cur = k;
  setModalKind('rank');
  const civs = G.civs.filter((c) => !c.rebel && c.alive);
  const known = (c) => c.id === 0 || met(0, c.id);
  const place = (f, c) => civs.filter((x) => f(x) > f(c)).length + 1;
  const me = G.civs[0];
  const chips = CAT.map(
    ([id, ic, n, f]) =>
      `<button class="rk${id === cur ? ' on' : ''}" data-act="rank:${id}" aria-pressed="${id === cur}"><span>${ic}</span><b>${n}</b><small>Platz ${place(f, me)} von ${civs.length}</small></button>`,
  ).join('');
  const [, ic, nm, f] = CAT.find((x) => x[0] === cur);
  const rows = civs.map((c) => [c, f(c)]).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map((r) => r[1]));
  const list = rows
    .map(([c, v], i) => {
      const k = known(c),
        col = k ? c.color : '#5d6f73';
      return `<div class="rrow${c.id === 0 ? ' me' : ''}"><span class="rp">${i + 1}.</span><span class="rn"><span class="rd" style="background:${col}"></span>${k ? c.name : 'Unbekanntes Reich'}${c.id === 0 ? ' (du)' : ''}</span><b>${fmt(v)}</b><span class="rb"><i style="width:${Math.max(2, (v / max) * 100)}%;background:${col}"></i></span></div>`;
    })
    .join('');
  openModal(
    'Übersicht',
    `<div class="rks">${chips}</div><h3>${ic} ${nm}</h3><p class="hint">${NOTE[cur]}</p><div class="rlist">${list}</div><div class="acts"><button class="btn" data-act="mclose">Schließen</button></div>`,
  );
}
