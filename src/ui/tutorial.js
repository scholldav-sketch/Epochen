// Tutorial-Tipps.
import { BU, UN } from '../data.js';
import { met } from '../rules/diplomacy.js';
import { canBuild } from '../rules/economy.js';
import { polAvail } from '../rules/tech.js';
import { G, P, citiesOf, unitsOf } from '../state.js';
import { $ } from '../util.js';

export const TUT = [
  [
    'found',
    () => citiesOf(0).length > 0,
    null,
    'Tippe deinen Siedler (Figur mit Bündel) an und wähle „Stadt gründen“. Goldene Sterne zeigen gute Plätze – Felder am Fluss bringen +1 Gold.',
  ],
  [
    'res',
    () => !!P().res || Object.keys(P().techs).length > 1,
    null,
    () =>
      P().techs.agri
        ? 'Wähle eine Forschung: oben auf „Forschung wählen“ tippen. Töpferei führt zu Kornspeicher, Seefahrt und Mystik (Tempel).'
        : 'Wähle eine Forschung: oben auf „Forschung wählen“ tippen. Dein Volk lebt noch in der Urzeit – Feuer, Steinwerkzeuge, Sprache und Jagd führen zur Sesshaftigkeit und damit zur Landwirtschaft.',
  ],
  [
    'build',
    () => citiesOf(0).every((c) => c.build),
    () => citiesOf(0).length > 0,
    'Lege fest, was deine Stadt bauen soll. Die markierte Empfehlung ist ein guter Start.',
  ],
  [
    'move',
    () => G.turn > 2 || unitsOf(0).some((u) => u.type === 'scout' && (u.auto || u.mp < UN.scout.mv)),
    null,
    'Erkunde die Welt: Tippe den Späher (Hand über den Augen) an und dann ein helles Feld – oder wähle „Automatisch erkunden“.',
  ],
  [
    'end',
    () => G.turn >= 3,
    null,
    'Hat eine Einheit keine Bewegung mehr, springt die Auswahl von selbst zur nächsten. Leuchtet der Knopf unten rechts, haben alle Einheiten Befehle: „Runde beenden“.',
  ],
  [
    'ruin',
    () => !!G.tutRuin || G.turn > 40,
    () => G.tiles.some((T, i) => T.ruin && G.seen[i]) && G.turn >= 2,
    'Die Säulen auf der Karte sind Ruinen. Zieh eine Einheit darauf: Sie bergen Gold, Wissen oder Krieger – manchmal aber auch einen Hinterhalt.',
  ],
  [
    'people',
    () => G.turn >= 6,
    () => citiesOf(0).length > 0 && G.turn >= 3,
    'Dein Volk hat eine eigene Fähigkeit und eine Spezialeinheit oder ein Spezialgebäude. Du findest sie unter „Diplomatie“ oben, im Technologiebaum sind sie mit ★ markiert.',
  ],
  [
    'hap',
    () => G.turn >= 9,
    () => G.turn >= 4,
    'Das Gesicht oben zeigt die Zufriedenheit des ganzen Reichs. Tippe darauf: Dort siehst du, was sie hebt und senkt.',
  ],
  [
    'worker',
    () => unitsOf(0).some((u) => u.type === 'worker') || G.turn > 60,
    () => G.turn >= 7 && !!P().techs.agri,
    'Baue einen Arbeiter (ab Landwirtschaft): Er baut Ressourcen aus – ausgebaute Luxusgüter (Abzeichen mit goldenem Rand) bringen doppelte Zufriedenheit.',
  ],
  [
    'stack',
    () => !!G.tutStack || G.turn > 45,
    () => unitsOf(0).filter((u) => UN[u.type].s > 0).length >= 2,
    'Bis zu fünf eigene Einheiten können auf einem Feld stehen. Tippe einen Stapel mehrmals an, um durchzuschalten, oder wähle im Einheitenfenster unter „Auf diesem Feld“. Bei einem Angriff verteidigt die stärkste Einheit.',
  ],
  [
    'nextcity',
    () => !!G.tutNext || G.turn > 80,
    () => citiesOf(0).length >= 2,
    'Du hast mehrere Städte: In der Stadtansicht blätterst du mit „Nächste Stadt ›“ bequem durch alle.',
  ],
  [
    'victory',
    () => !!G.tutVic || G.turn > 50,
    () => G.turn >= 14,
    'Wie gewinnst du? Unter „Menü“ → „Siegbedingungen“ siehst du die drei Siegarten und deinen Fortschritt.',
  ],
  [
    'pol',
    () => Object.keys(P().pol).length > 0,
    () => polAvail(P()),
    'Genug Kultur gesammelt! Unter „Politik“ wählst du deine erste Sozialpolitik.',
  ],
  [
    'dip',
    () => !!G.tutDip,
    () => G.civs.some((c) => c.ai && met(0, c.id)),
    'Du hast ein anderes Volk getroffen. Unter „Diplomatie“ kannst du eine Audienz halten und handeln.',
  ],
  [
    'wonder',
    () => G.turn > 60 || Object.keys(G.wonders || {}).length > 0,
    () => Object.keys(BU).some((k) => BU[k].w && citiesOf(0).some((ct) => canBuild(ct, k))),
    'Weltwunder gibt es nur einmal auf der Welt. Wer zuerst fertig ist, bekommt den Bonus – sie stehen am Ende der Bauliste.',
  ],
];
export function tutStep() {
  if (!G || !G.tut || !G.tut.on) return null;
  for (const st of TUT) {
    if (G.tut.done[st[0]]) continue;
    if (st[1]()) {
      G.tut.done[st[0]] = 1;
      continue;
    }
    if (st[2] && !st[2]()) continue;
    return st;
  }
  return null;
}
export function renderTip() {
  const el = $('#tip'),
    st = tutStep();
  if (!st) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.innerHTML = `<b>Tipp</b><span>${typeof st[3] === 'function' ? st[3]() : st[3]}</span><div><button data-act="tipnext">Verstanden</button><button data-act="tipoff">Tipps aus</button></div>`;
}
