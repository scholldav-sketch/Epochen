// Regeln: Ereigniskarten, Ruinen, Initiativen der KI-Herrscher und zusätzliche Siegwege.
// Reine Spiellogik – die Oberfläche zeigt Angebote aus G.offers an und ruft resolveOffer() auf.
import { BU, DIFF, PEOPLES, RES, TD, TE, TER, UN } from '../data.js';
import { dist, nbrs, ringR } from '../hex.js';
import { bestMil, happy, mkUnit } from './economy.js';
import { atWar, attitude, declareWar, dip, met, power, spare, tradeCount } from './diplomacy.js';
import { canRes, learn, polCost, techCost } from './tech.js';
import { G, SM, cityAt, citiesOf, civ, hooks, log, rnd, room } from '../state.js';

// ---------- Hilfsfunktionen ----------
const pick = (a) => a[Math.floor(rnd() * a.length)];
// Goldbeträge wachsen mit dem Fortschritt des Reiches
export function eg(c, b) {
  return Math.round((b * (1 + Object.keys(c.techs).length / 8)) / 5) * 5;
}
const dur = (n) => Math.round(n * SM());
const cap = (c) => citiesOf(c.id).find((x) => x.cap) || citiesOf(c.id)[0];
const cityById = (id) => G.cities.find((x) => x.id === id);
const offer = (o) => (G.offers = G.offers || []).push(o);
// Zeitlich begrenzte Zufriedenheit (z. B. Fest, Flüchtlinge)
export function addHap(c, n, v, turns) {
  (c.hm = c.hm || []).push({ n, v, until: G.turn + dur(turns) });
}
// Zeitlich begrenzte Haltung eines Reiches c gegenüber Reich o
export function addAtt(c, o, n, v, turns) {
  c.am = (c.am || []).filter((m) => m.until > G.turn);
  c.am.push({ o, n, v, until: G.turn + dur(turns) });
}
// Teil der Karte für den Spieler aufdecken (um einen zufälligen unbekannten Ort)
export function revealRegion(r, near) {
  const unk = G.tiles.map((T, i) => i).filter((i) => !G.seen[i] && G.tiles[i].t !== 'water');
  const pool = unk.length ? unk : G.tiles.map((T, i) => i).filter((i) => !G.seen[i]);
  if (!pool.length) return 0;
  let c = pick(pool);
  if (near != null)
    c = pool.sort((a, b) => dist(a, near) - dist(b, near))[Math.floor(rnd() * Math.min(6, pool.length))];
  let n = 0;
  for (const j of ringR(c, r))
    if (!G.seen[j]) {
      G.seen[j] = 1;
      n++;
    }
  return n;
}
function researchBoost(c, f) {
  const t = c.res || TE.map((x) => x[0]).find((id) => canRes(c, id));
  if (!t) return null;
  c.resP += Math.round(techCost(t, c) * f);
  if (c.res && c.resP >= techCost(c.res, c)) {
    c.resP -= techCost(c.res, c);
    learn(c, c.res);
  }
  return TD[t].n;
}
function freeUnits(c, type, n, at) {
  const ct = at != null ? null : cap(c);
  const base = at != null ? at : ct && ct.i;
  if (base == null) return 0;
  let k = 0;
  for (const j of [base, ...nbrs(base)]) {
    if (k >= n) break;
    if (G.tiles[j].t === 'water' || TER[G.tiles[j].t].mv >= 99) continue;
    if (!room(j, c.id)) continue;
    const u = mkUnit(c.id, type, j);
    u.mp = 0;
    G.units.push(u);
    k++;
  }
  return k;
}

// ---------- Ereigniskarten ----------
// ok(c) liefert den Kontext (oder null, wenn das Ereignis gerade nicht passt).
// Jede Option: l = Beschriftung, s = Folge, need = benötigtes Gold, go = Wirkung (Rückgabe: Ergebnistext)
export const EV = {
  drought: {
    t: 'Dürre',
    ic: '🌾',
    ok(c) {
      const cs = citiesOf(c.id).filter((x) => x.pop >= 3);
      return cs.length ? { ct: pick(cs).id, g: eg(c, 30) } : null;
    },
    txt: (x) =>
      `Seit Wochen fällt kein Regen über ${x.ctn}. Die Felder verdorren, die Menschen sorgen sich um die nächste Ernte.`,
    opts: [
      {
        l: 'Die Kornspeicher öffnen',
        s: (x) => `−${x.g} Gold`,
        need: (x) => x.g,
        go: (c, x) => {
          c.gold -= x.g;
          return `Das Korn aus den Speichern rettet ${x.ctn} über den Sommer.`;
        },
      },
      {
        l: 'Abwarten und hoffen',
        s: (x) => `${x.ctn} verliert 1 Einwohner`,
        go: (c, x, ct) => {
          ct.pop = Math.max(1, ct.pop - 1);
          ct.food = 0;
          return `Der Hunger fordert Opfer. ${x.ctn} schrumpft.`;
        },
      },
    ],
  },
  refugees: {
    t: 'Flüchtlinge',
    ic: '🧳',
    ok(c) {
      const cs = citiesOf(c.id).sort((a, b) => a.pop - b.pop);
      return cs.length ? { ct: cs[0].id } : null;
    },
    txt: () =>
      'Menschen aus einem fernen, vom Krieg zerrissenen Land stehen an euren Grenzen. Sie bitten um Aufnahme.',
    opts: [
      {
        l: 'Sie in der Stadt aufnehmen',
        s: (x) => `+1 Einwohner in ${x.ctn}, −2 Zufriedenheit für ${dur(10)} Runden`,
        go: (c, x, ct) => {
          ct.pop++;
          addHap(c, 'Flüchtlinge aufgenommen', -2, 10);
          return `${x.ctn} wächst um die Neuankömmlinge – doch nicht alle sind begeistert.`;
        },
      },
      {
        l: 'Als Arbeiter ansiedeln',
        s: () => 'Ein kostenloser Arbeiter',
        go: (c, x, ct) => {
          freeUnits(c, 'worker', 1, ct.i);
          return 'Die Flüchtlinge bauen Straßen und bestellen Felder für euch.';
        },
      },
      {
        l: 'Sie abweisen',
        s: () => 'Keine Folgen',
        go: () => 'Die Flüchtlinge ziehen weiter.',
      },
    ],
  },
  caravan: {
    t: 'Händlerkarawane',
    ic: '🐫',
    ok: (c) => (cap(c) ? { g: eg(c, 25) } : null),
    txt: () =>
      'Eine Karawane aus unbekannten Ländern erreicht eure Hauptstadt. Die Händler bieten Karten und seltene Waren an.',
    opts: [
      {
        l: 'Karten kaufen',
        s: (x) => `−${x.g} Gold, deckt fremde Gebiete auf`,
        need: (x) => x.g,
        go: (c, x) => {
          c.gold -= x.g;
          for (let k = 0; k < 3; k++) revealRegion(3);
          return 'Die Karten zeigen Küsten und Länder, die ihr noch nie gesehen habt.';
        },
      },
      {
        l: 'Seltene Waren kaufen',
        s: (x) => `−${x.g} Gold, +3 Zufriedenheit für ${dur(12)} Runden`,
        need: (x) => x.g,
        go: (c, x) => {
          c.gold -= x.g;
          addHap(c, 'Seltene Waren', 3, 12);
          return 'Gewürze und Stoffe füllen die Märkte. Das Volk ist entzückt.';
        },
      },
      { l: 'Weiterziehen lassen', s: () => 'Keine Folgen', go: () => 'Die Karawane zieht weiter.' },
    ],
  },
  scholar: {
    t: 'Wandernder Gelehrter',
    ic: '📜',
    ok: (c) => (TE.some((t) => canRes(c, t[0])) ? { g: eg(c, 35) } : null),
    txt: () =>
      'Ein Gelehrter aus der Fremde bietet an, euren Schreibern sein Wissen zu lehren – gegen gute Bezahlung.',
    opts: [
      {
        l: 'Ihn am Hof aufnehmen',
        s: (x) => `−${x.g} Gold, große Forschungshilfe`,
        need: (x) => x.g,
        go: (c, x) => {
          c.gold -= x.g;
          const t = researchBoost(c, 0.5);
          return t
            ? `Der Gelehrte bringt die Forschung an ${t} weit voran.`
            : 'Der Gelehrte lehrt eure Schreiber.';
        },
      },
      { l: 'Ihn wegschicken', s: () => 'Keine Folgen', go: () => 'Der Gelehrte zieht zum nächsten Hof.' },
    ],
  },
  plague: {
    t: 'Seuche',
    ic: '🦠',
    ok(c) {
      if (G.turn < dur(40)) return null;
      const cs = citiesOf(c.id).filter((x) => x.pop >= 5);
      return cs.length ? { ct: cs.sort((a, b) => b.pop - a.pop)[0].id, g: eg(c, 40) } : null;
    },
    txt: (x) => `In den engen Gassen von ${x.ctn} breitet sich eine Krankheit aus.`,
    opts: [
      {
        l: 'Heiler bezahlen',
        s: (x) => `−${x.g} Gold`,
        need: (x) => x.g,
        go: (c, x) => {
          c.gold -= x.g;
          return `Die Heiler dämmen die Seuche in ${x.ctn} ein.`;
        },
      },
      {
        l: 'Die Stadt abriegeln',
        s: (x) => `Bauvorhaben in ${x.ctn} verliert seinen Fortschritt`,
        go: (c, x, ct) => {
          ct.prodP = 0;
          return `Die Werkstätten von ${x.ctn} stehen still, doch die Seuche bleibt eingeschlossen.`;
        },
      },
      {
        l: 'Nichts tun',
        s: (x) => `${x.ctn} verliert 2 Einwohner`,
        go: (c, x, ct) => {
          ct.pop = Math.max(1, ct.pop - 2);
          return `Die Seuche wütet in ${x.ctn}.`;
        },
      },
    ],
  },
  fire: {
    t: 'Großbrand',
    ic: '🔥',
    ok(c) {
      const cs = citiesOf(c.id).filter((x) => Object.keys(x.blds).some((k) => BU[k] && !BU[k].w));
      if (!cs.length) return null;
      const ct = pick(cs),
        b = pick(Object.keys(ct.blds).filter((k) => BU[k] && !BU[k].w));
      return { ct: ct.id, b, g: eg(c, 30) };
    },
    txt: (x) => `Ein Feuer bricht in ${x.ctn} aus und greift auf das Gebäude „${BU[x.b].n}“ über.`,
    opts: [
      {
        l: 'Sofort wiederaufbauen',
        s: (x) => `−${x.g} Gold`,
        need: (x) => x.g,
        go: (c, x) => {
          c.gold -= x.g;
          return `${BU[x.b].n} in ${x.ctn} ist bald wieder aufgebaut.`;
        },
      },
      {
        l: 'Die Ruine aufgeben',
        s: (x) => `${BU[x.b].n} geht verloren`,
        go: (c, x, ct) => {
          delete ct.blds[x.b];
          return `${BU[x.b].n} in ${x.ctn} ist abgebrannt.`;
        },
      },
    ],
  },
  harvest: {
    t: 'Reiche Ernte',
    ic: '🌽',
    ok: (c) => (citiesOf(c.id).length ? {} : null),
    txt: () => 'Die Götter meinen es gut: Die Ernte fällt so reich aus wie seit Generationen nicht.',
    opts: [
      {
        l: 'Ein Erntefest feiern',
        s: () => `+3 Zufriedenheit für ${dur(10)} Runden`,
        go: (c) => {
          addHap(c, 'Erntefest', 3, 10);
          return 'Tagelang wird in allen Städten getanzt und gefeiert.';
        },
      },
      {
        l: 'Vorräte anlegen',
        s: () => 'Alle Städte wachsen schneller',
        go: (c) => {
          for (const ct of citiesOf(c.id)) ct.food += 6 + ct.pop * 2;
          return 'Die Speicher sind bis unter das Dach gefüllt.';
        },
      },
    ],
  },
  mercs: {
    t: 'Söldner',
    ic: '⚔️',
    ok: (c) => (G.turn >= dur(15) && cap(c) ? { u: bestMil(c), g: eg(c, 40) } : null),
    txt: (x) => `Ein Trupp erfahrener Kämpfer (${UN[x.u].n}) bietet euch seine Dienste an.`,
    opts: [
      {
        l: 'Anwerben',
        s: (x) => `−${x.g} Gold, 2 × ${UN[x.u].n} in der Hauptstadt`,
        need: (x) => x.g,
        go: (c, x) => {
          c.gold -= x.g;
          const n = freeUnits(c, x.u, 2);
          return n
            ? 'Die Söldner schwören euch die Treue.'
            : 'Die Söldner finden keinen Platz und ziehen ab.';
        },
      },
      { l: 'Ablehnen', s: () => 'Keine Folgen', go: () => 'Die Söldner suchen sich einen anderen Herrn.' },
    ],
  },
  prophet: {
    t: 'Ein Prophet',
    ic: '✨',
    ok: (c) => ({ g: eg(c, 30), k: Math.round(polCost(c) * 0.4) }),
    txt: () => 'Ein Prophet predigt auf den Plätzen eurer Städte. Die Menschen strömen ihm zu.',
    opts: [
      {
        l: 'Ihn predigen lassen',
        s: (x) => `+${x.k} Kultur`,
        go: (c, x) => {
          c.cult += x.k;
          return 'Seine Lehren inspirieren Künstler und Denker.';
        },
      },
      {
        l: 'Ihm einen Tempel stiften',
        s: (x) => `−${x.g} Gold, +2 Zufriedenheit für ${dur(20)} Runden`,
        need: (x) => x.g,
        go: (c, x) => {
          c.gold -= x.g;
          addHap(c, 'Tempel des Propheten', 2, 20);
          return 'Der neue Tempel wird zum Pilgerort.';
        },
      },
      { l: 'Ihn vertreiben', s: () => 'Keine Folgen', go: () => 'Der Prophet zieht in die Wüste.' },
    ],
  },
  border: {
    t: 'Grenzstreit',
    ic: '🚩',
    ok(c) {
      const os = G.civs.filter(
        (o) =>
          o.ai &&
          o.alive &&
          met(c.id, o.id) &&
          !atWar(c.id, o.id) &&
          G.tiles.some((T, i) => T.own === c.id && nbrs(i).some((n) => G.tiles[n].own === o.id)),
      );
      return os.length ? { o: pick(os).id, g: eg(c, 25) } : null;
    },
    txt: (x) => `Hirten aus ${civ(x.o).name} und euren Dörfern streiten um Weideland an der Grenze.`,
    opts: [
      {
        l: 'Entschädigung zahlen',
        s: (x) => `−${x.g} Gold, ${civ(x.o).name} wird freundlicher`,
        need: (x) => x.g,
        go: (c, x) => {
          c.gold -= x.g;
          addAtt(civ(x.o), c.id, 'Großzügig im Grenzstreit', 3, 30);
          return `${civ(x.o).name} nimmt die Entschädigung dankbar an.`;
        },
      },
      {
        l: 'Hart bleiben',
        s: (x) => `+2 Zufriedenheit für ${dur(10)} Runden, ${civ(x.o).name} wird verärgert`,
        go: (c, x) => {
          addHap(c, 'Stolz im Grenzstreit', 2, 10);
          addAtt(civ(x.o), c.id, 'Unnachgiebig im Grenzstreit', -3, 30);
          return `Euer Volk jubelt. ${civ(x.o).name} ist verstimmt.`;
        },
      },
    ],
  },
  goldvein: {
    t: 'Goldader',
    ic: '💰',
    ok(c) {
      const cs = citiesOf(c.id).filter((ct) =>
        ringR(ct.i, 2).some((j) => ['hill', 'mount'].includes(G.tiles[j].t)),
      );
      return cs.length ? { ct: pick(cs).id, g: eg(c, 50), g2: eg(c, 20) } : null;
    },
    txt: (x) => `In den Hügeln bei ${x.ctn} wurde eine Goldader entdeckt.`,
    opts: [
      {
        l: 'Mit aller Kraft abbauen',
        s: (x) => `+${x.g} Gold, −2 Zufriedenheit für ${dur(10)} Runden`,
        go: (c, x) => {
          c.gold += x.g;
          addHap(c, 'Harte Arbeit in den Minen', -2, 10);
          return 'Das Gold fließt – die Arbeiter murren.';
        },
      },
      {
        l: 'Vorsichtig abbauen',
        s: (x) => `+${x.g2} Gold`,
        go: (c, x) => {
          c.gold += x.g2;
          return 'Die Ader bringt einen bescheidenen Gewinn.';
        },
      },
    ],
  },
  artist: {
    t: 'Festspiele',
    ic: '🎭',
    ok: (c) => (citiesOf(c.id).length >= 2 ? { g: eg(c, 30), k: Math.round(polCost(c) * 0.6) } : null),
    txt: () => 'Dichter, Sänger und Bildhauer bitten euch, große Festspiele auszurichten.',
    opts: [
      {
        l: 'Festspiele ausrichten',
        s: (x) => `−${x.g} Gold, +${x.k} Kultur`,
        need: (x) => x.g,
        go: (c, x) => {
          c.cult += x.k;
          c.gold -= x.g;
          return 'Die Festspiele werden noch lange besungen.';
        },
      },
      { l: 'Kein Geld für Spiele', s: () => 'Keine Folgen', go: () => 'Die Künstler ziehen enttäuscht ab.' },
    ],
  },
  unrest: {
    t: 'Unruhe',
    ic: '📢',
    ok(c) {
      if (happy(c).v >= 0) return null;
      const cs = citiesOf(c.id).sort((a, b) => b.pop - a.pop);
      return cs.length ? { ct: cs[0].id, g: eg(c, 30) } : null;
    },
    txt: (x) => `Auf dem Marktplatz von ${x.ctn} versammelt sich eine wütende Menge.`,
    opts: [
      {
        l: 'Zugeständnisse machen',
        s: (x) => `−${x.g} Gold, +3 Zufriedenheit für ${dur(10)} Runden`,
        need: (x) => x.g,
        go: (c, x) => {
          c.gold -= x.g;
          addHap(c, 'Zugeständnisse', 3, 10);
          return 'Die Menge zerstreut sich zufrieden.';
        },
      },
      {
        l: 'Hart durchgreifen',
        s: (x) => `+1 Zufriedenheit für ${dur(10)} Runden, Bauvorhaben in ${x.ctn} verliert Fortschritt`,
        go: (c, x, ct) => {
          ct.prodP = 0;
          addHap(c, 'Ordnung wiederhergestellt', 1, 10);
          return `Die Wachen räumen den Platz. In ${x.ctn} ruht die Arbeit.`;
        },
      },
    ],
  },
  omen: {
    t: 'Himmelszeichen',
    ic: '☄️',
    ok: () => ({}),
    txt: () => 'Ein Schweifstern zieht über den Nachthimmel. Das Volk fragt, was er bedeutet.',
    opts: [
      {
        l: 'Die Priester deuten es als Segen',
        s: () => `+2 Zufriedenheit für ${dur(12)} Runden`,
        go: (c) => {
          addHap(c, 'Gutes Omen', 2, 12);
          return 'Das Volk sieht der Zukunft voller Zuversicht entgegen.';
        },
      },
      {
        l: 'Die Sterndeuter beobachten ihn',
        s: () => 'Forschungshilfe',
        go: (c) => {
          const t = researchBoost(c, 0.25);
          return t ? `Die Beobachtungen helfen bei ${t}.` : 'Die Sterndeuter füllen viele Tafeln.';
        },
      },
    ],
  },
  explorer: {
    t: 'Heimkehrender Entdecker',
    ic: '🧭',
    ok: (c) => (G.turn < dur(120) && G.seen.some((s) => !s) ? { g: eg(c, 20) } : null),
    txt: () => 'Ein Entdecker kehrt von einer langen Reise zurück und erzählt von fernen Ländern.',
    opts: [
      {
        l: 'Eine Expedition finanzieren',
        s: (x) => `−${x.g} Gold, deckt große Gebiete auf`,
        need: (x) => x.g,
        go: (c, x) => {
          c.gold -= x.g;
          for (let k = 0; k < 4; k++) revealRegion(4);
          return 'Die Expedition kartiert weite Gebiete.';
        },
      },
      {
        l: 'Seinen Bericht aufschreiben',
        s: () => 'Deckt ein Gebiet auf',
        go: () => {
          revealRegion(3);
          return 'Seine Erzählungen füllen eine Karte.';
        },
      },
    ],
  },
};
function ctxNames(x) {
  if (x.ct != null) {
    const ct = cityById(x.ct);
    x.ctn = ct ? ct.name : 'eurer Stadt';
  }
  return x;
}
// Ein Ereignis für den Spieler auslösen (alle paar Runden)
// Abstand zwischen Ereignissen je nach Einstellung (selten / normal / häufig)
const EVF = [0, 1.8, 1, 0.55];
export function rollEvent(c) {
  const lv = G.opt ? G.opt.ev : 2;
  if (!lv) return;
  if (G.turn < dur(10)) return;
  // im Hotseat hat jeder Mensch seinen eigenen Ereignis-Takt
  const H = G.hot ? c : G;
  if (H.nextEv == null) H.nextEv = G.turn + dur((4 + rnd() * 6) * EVF[lv]);
  if (G.turn < H.nextEv) return;
  G.evN = G.evN || {};
  const cand = [];
  for (const id in EV) {
    if (id === G.lastEv) continue;
    const x = EV[id].ok(c);
    if (x) cand.push([id, x, 1 / (1 + (G.evN[id] || 0))]);
  }
  if (!cand.length) return;
  let r = rnd() * cand.reduce((s, x) => s + x[2], 0),
    sel = cand[0];
  for (const x of cand)
    if ((r -= x[2]) <= 0) {
      sel = x;
      break;
    }
  G.evN[sel[0]] = (G.evN[sel[0]] || 0) + 1;
  G.lastEv = sel[0];
  H.nextEv = G.turn + dur((7 + rnd() * 5) * EVF[lv]);
  offer({ type: 'event', from: c.id, id: sel[0], x: ctxNames(sel[1]) });
}

// ---------- Ruinen ----------
// Anzahl der Ruinen je nach Einstellung (keine / wenige / normal / viele)
const RUF = [0, 0.5, 1, 1.8];
export function placeRuins(starts) {
  const land = G.tiles.map((T, i) => i).filter((i) => !['water', 'mount'].includes(G.tiles[i].t));
  const want = Math.round((land.length / 26) * RUF[G.opt ? G.opt.ru : 2]),
    put = [];
  for (const i of land.sort(() => rnd() - 0.5)) {
    if (put.length >= want) break;
    if (starts.some((s) => dist(s, i) <= 3) || put.some((p) => dist(p, i) <= 3)) continue;
    G.tiles[i].ruin = 1;
    put.push(i);
  }
}
const RUIN = [
  ['gold', 30],
  ['tech', 15],
  ['unit', 14],
  ['map', 14],
  ['pop', 10],
  ['cult', 7],
  ['ambush', 10],
];
export function enterRuin(u, i) {
  const T = G.tiles[i];
  if (!T.ruin) return;
  const c = civ(u.civ);
  if (c.rebel) return;
  delete T.ruin;
  const ok = {
    tech: TE.some((t) => canRes(c, t[0])),
    pop: citiesOf(c.id).length > 0,
    map: c.id === 0 && G.seen.some((s) => !s),
    ambush: G.turn > dur(8),
  };
  const pool = RUIN.filter(([k]) => ok[k] !== false);
  let r = rnd() * pool.reduce((s, x) => s + x[1], 0),
    k = pool[0][0];
  for (const [kk, w] of pool)
    if ((r -= w) <= 0) {
      k = kk;
      break;
    }
  let t, d;
  if (k === 'gold') {
    const g = eg(c, 20 + Math.round(rnd() * 25));
    c.gold += g;
    t = 'Schatz gefunden';
    d = `In der Ruine liegt ein vergessener Schatz: ${g} Gold.`;
  } else if (k === 'tech') {
    const av = TE.filter((x) => canRes(c, x[0])).sort((a, b) => techCost(a[0], c) - techCost(b[0], c));
    learn(c, av[0][0]);
    t = 'Alte Schriften';
    d = `Tontafeln in der Ruine lehren euch ${TD[av[0][0]].n}.`;
  } else if (k === 'unit') {
    const ut = bestMil(c);
    freeUnits(c, ut, 1, i);
    t = 'Krieger schließen sich an';
    d = `Die Bewohner der Ruine schließen sich euch an: ein ${UN[ut].n}.`;
  } else if (k === 'map') {
    for (const j of ringR(i, 5)) G.seen[j] = 1;
    revealRegion(3, i);
    t = 'Alte Karte';
    d = 'Eine in Stein geritzte Karte zeigt die Umgebung.';
  } else if (k === 'pop') {
    const ct = citiesOf(c.id).sort((a, b) => dist(a.i, i) - dist(b.i, i))[0];
    ct.pop++;
    t = 'Siedler';
    d = `Die Menschen der Ruine ziehen nach ${ct.name} (+1 Einwohner).`;
  } else if (k === 'cult') {
    const v = Math.round(polCost(c) * 0.5);
    c.cult += v;
    t = 'Heiligtum';
    d = `Ein altes Heiligtum inspiriert euer Volk: +${v} Kultur.`;
  } else {
    let n = 0;
    for (const j of nbrs(i)) {
      if (n >= 2) break;
      if (
        G.tiles[j].t === 'water' ||
        TER[G.tiles[j].t].mv >= 99 ||
        G.units.some((x) => x.i === j) ||
        cityAt(j)
      )
        continue;
      G.units.push(mkUnit(G.reb, G.turn > dur(70) ? 'spear' : 'warrior', j));
      n++;
    }
    t = 'Hinterhalt!';
    d = n ? 'Die Ruine war ein Lager von Räubern – sie greifen an!' : 'Die Ruine ist verlassen.';
  }
  if (!c.ai) {
    G.tutRuin = 1;
    G.ruinN = (G.ruinN || 0) + 1;
    offer({ type: 'ruin', from: c.id, to: c.id, k, t, d });
    log(c.id, `Ruine erkundet: ${d}`);
  }
}

// ---------- Initiativen der KI-Herrscher ----------
// Neigungen je Volk: Gewicht der Initiativen
const INI_W = {
  sumer: { demand: 0.7, ally: 1, trade: 1, gift: 1, border: 1 },
  egypt: { demand: 1, ally: 1, trade: 0.8, gift: 0.8, border: 1.3 },
  akkad: { demand: 2, ally: 1.4, trade: 0.6, gift: 0.5, border: 1.2 },
  indus: { demand: 0.5, ally: 0.7, trade: 1.6, gift: 1.2, border: 1 },
  minoan: { demand: 0.6, ally: 0.8, trade: 2, gift: 1.2, border: 0.8 },
  shang: { demand: 1.2, ally: 1.3, trade: 0.8, gift: 0.8, border: 1.2 },
  olmec: { demand: 0.8, ally: 1, trade: 1, gift: 1, border: 1.4 },
  hittite: { demand: 1, ally: 1.2, trade: 1.2, gift: 1, border: 1 },
  caral: { demand: 0, ally: 0, trade: 1.2, gift: 2, border: 1 },
};
function iniOptions(c, p) {
  const at = attitude(c, p).v,
    r = power(c) / power(p),
    W = INI_W[c.people] || INI_W.sumer,
    d = dip(c.id, p.id),
    out = [];
  const gd = G.diff ?? 1;
  if (r >= 1.3 && at <= 1 && G.turn >= DIFF[gd].war * SM() * 0.6)
    out.push(['demand', W.demand, { g: Math.max(eg(c, 15), Math.min(eg(c, 50), Math.round(p.gold * 0.5))) }]);
  const foes = G.civs.filter(
    (z) =>
      z.alive &&
      !z.rebel &&
      z.id !== p.id &&
      z.id !== c.id &&
      atWar(c.id, z.id) &&
      met(p.id, z.id) &&
      !atWar(p.id, z.id),
  );
  if (foes.length && at >= 0 && G.turn >= dip(p.id, foes[0].id).until)
    out.push(['ally', W.ally * 1.5, { z: pick(foes).id, g: eg(c, 35) }]);
  const mine = [...tradeCount(p.id).keys()].filter(
    (l) => RES[l].lux && spare(p.id, l) > 0 && !tradeCount(c.id).get(l),
  );
  const dealt = (G.deals || []).some((x) => (x.a === p.id && x.b === c.id) || (x.a === c.id && x.b === p.id));
  if (mine.length && !dealt && at >= -2 && c.gold >= 20)
    out.push(['trade', W.trade, { l: pick(mine), gpt: Math.max(2, Math.round(eg(c, 2))) }]);
  if ((at >= 4 || (c.people === 'caral' && at >= 2)) && c.gold >= eg(c, 20))
    out.push(['gift', W.gift * 0.7, { g: eg(c, 20) }]);
  const close = citiesOf(p.id).some((x) => citiesOf(c.id).some((y) => dist(x.i, y.i) <= 4));
  if (close && at <= 2 && !(d.prom && d.prom[c.id] > G.turn) && !(c.warnT > G.turn))
    out.push(['border', W.border, {}]);
  return out.filter((x) => x[1] > 0);
}
export function aiInitiative(c) {
  // Ziel: der Mensch (im Hotseat ein zufälliger bekannter Mensch ohne Krieg)
  const ps = G.civs.filter((h) => !h.ai && !h.rebel && h.alive && met(c.id, h.id) && !atWar(c.id, h.id));
  const p = ps[Math.floor(rnd() * ps.length)];
  if (!p) return;
  if (G.turn < dur(12) || G.turn < (c.iniT || 0) || G.turn < (G.iniG || 0)) return;
  if ((G.offers || []).some((o) => o.from === c.id)) return;
  if (rnd() > 0.15) return;
  const opts = iniOptions(c, p);
  if (!opts.length) return;
  let r = rnd() * opts.reduce((s, x) => s + x[1], 0),
    sel = opts[0];
  for (const x of opts)
    if ((r -= x[1]) <= 0) {
      sel = x;
      break;
    }
  c.iniT = G.turn + dur(10 + rnd() * 8);
  G.iniG = G.turn + dur(3);
  if (sel[0] === 'border') c.warnT = G.turn + dur(40);
  offer({ type: 'ini', from: c.id, to: p.id, k: sel[0], x: sel[2] });
}
// Text und Optionen einer Initiative für den Audienz-Bildschirm
export function iniView(o) {
  const c = civ(o.from),
    x = o.x,
    p = civ(0);
  const L = (l, s, need) => ({ l, s, dis: need != null && p.gold < need });
  switch (o.k) {
    case 'demand':
      return {
        say:
          c.people === 'akkad'
            ? `Die Welt gehört den Starken. Zahlt uns ${x.g} Gold als Tribut – oder Akkad holt es sich selbst.`
            : `Unser Heer ist größer als Eures. Wir verlangen ${x.g} Gold – als Zeichen Eures guten Willens.`,
        opts: [
          L('Wir zahlen.', `−${x.g} Gold, ${c.name} wird freundlicher`, x.g),
          L('Niemals!', 'Haltung sinkt, Krieg ist möglich'),
        ],
      };
    case 'ally':
      return {
        say: `Wir führen Krieg gegen ${civ(x.z).name}. Steht uns bei – erklärt ihnen den Krieg, und wir zahlen Euch ${x.g} Gold.`,
        opts: [
          L(
            `Wir ziehen mit Euch gegen ${civ(x.z).name}!`,
            `+${x.g} Gold, Krieg mit ${civ(x.z).name}, ${c.name} wird freundlicher`,
          ),
          L('Wir halten uns heraus.', 'Haltung sinkt leicht'),
        ],
      };
    case 'trade':
      return {
        say: `Man erzählt sich von Eurem Vorrat an ${RES[x.l].n}. Wir bieten ${x.gpt} Gold pro Runde dafür.`,
        opts: [
          L('Abgemacht.', `+${x.gpt} Gold pro Runde für ${dur(30)} Runden, Ihr gebt ${RES[x.l].n}`),
          L('Kein Interesse.', 'Keine Folgen'),
        ],
      };
    case 'gift':
      return {
        say:
          c.people === 'caral'
            ? `Unsere Netze waren voll in diesem Jahr. Nehmt ${x.g} Gold als Zeichen unserer Freundschaft.`
            : `Als Zeichen unserer Freundschaft schicken wir Euch ${x.g} Gold.`,
        opts: [L('Habt Dank, Freunde!', `+${x.g} Gold`)],
      };
    case 'border':
      return {
        say: 'Eure Siedler kommen unseren Städten zu nahe. Versprecht uns, dass Ihr keine neuen Städte in unserer Nähe gründet.',
        opts: [
          L('Wir versprechen es.', `${c.name} wird freundlicher – brecht Ihr das Versprechen, wird es teuer`),
          L('Wir siedeln, wo wir wollen.', 'Haltung sinkt'),
        ],
      };
  }
  return { say: '', opts: [] };
}
function resolveIni(o, k) {
  const c = civ(o.from),
    x = o.x,
    p = civ(0);
  switch (o.k) {
    case 'demand':
      if (k === 0 && p.gold >= x.g) {
        p.gold -= x.g;
        c.gold += x.g;
        addAtt(c, 0, 'Tribut erhalten', 2, 25);
        return 'Eine weise Entscheidung. Möge es dabei bleiben.';
      }
      addAtt(c, 0, 'Forderung abgelehnt', -3, 30);
      if (
        G.turn >= DIFF[G.diff ?? 1].war * SM() &&
        rnd() < 0.25 + ((PEOPLES[c.people] || {}).aggr || 0) * 0.3
      ) {
        declareWar(c.id, 0, 'Ihr habt unsere Forderung abgelehnt');
        return 'Dann holen wir es uns mit Gewalt!';
      }
      return 'Das werdet Ihr noch bereuen.';
    case 'ally':
      if (k === 0) {
        if (!atWar(0, x.z)) declareWar(0, x.z, null, 1);
        p.gold += x.g;
        c.gold = Math.max(0, c.gold - x.g);
        addAtt(c, 0, 'Waffenbrüder', 4, 40);
        return 'Gemeinsam werden wir siegen!';
      }
      addAtt(c, 0, 'Hilfe verweigert', -1, 15);
      return 'Wir werden uns daran erinnern.';
    case 'trade':
      if (k === 0 && spare(0, x.l) > 0) {
        G.deals.push({ a: 0, b: c.id, la: x.l, lb: null, gpt: -x.gpt, until: G.turn + dur(30) });
        hooks.snd('trade');
        return 'Ein gutes Geschäft für beide Seiten.';
      }
      return 'Wie Ihr wollt.';
    case 'gift':
      p.gold += x.g;
      c.gold = Math.max(0, c.gold - x.g);
      addAtt(c, 0, 'Geschenk gemacht', 1, 20);
      return 'Möge unsere Freundschaft lange währen.';
    case 'border': {
      const d = dip(c.id, 0);
      if (k === 0) {
        d.prom = d.prom || {};
        d.prom[c.id] = G.turn + dur(40);
        addAtt(c, 0, 'Versprechen gegeben', 1, 40);
        return 'Wir werden sehen, ob Ihr Wort haltet.';
      }
      addAtt(c, 0, 'Missachtet unsere Grenzen', -3, 30);
      return 'Dann seid gewarnt.';
    }
  }
  return '';
}
// Spieler gründet eine Stadt: gebrochene Versprechen prüfen
export function checkPromises(ct) {
  if (ct.civ !== 0) return;
  for (const c of G.civs) {
    if (!c.ai || !c.alive) continue;
    const d = dip(c.id, 0);
    if (!(d.prom && d.prom[c.id] > G.turn)) continue;
    if (!citiesOf(c.id).some((y) => dist(y.i, ct.i) <= 4)) continue;
    d.prom[c.id] = 0;
    addAtt(c, 0, 'Gebrochenes Versprechen', -6, 50);
    log(0, `${c.name} ist empört: Ihr habt Euer Versprechen gebrochen!`, 1);
  }
}

// ---------- Ereignisse und Initiativen auflösen ----------
// Optionen eines Ereignisses mit Folgetext; dis = nicht bezahlbar
export function eventView(o) {
  const E = EV[o.id],
    c = civ(o.from),
    x = o.x;
  return {
    t: E.t,
    ic: E.ic,
    txt: E.txt(x, c),
    opts: E.opts.map((op) => ({ l: op.l, s: op.s(x, c), dis: op.need ? c.gold < op.need(x) : false })),
  };
}
export function resolveOffer(o, k) {
  if (o.type === 'ini') return resolveIni(o, k);
  if (o.type !== 'event') return '';
  const E = EV[o.id],
    c = civ(o.from),
    op = E.opts[k] || E.opts[E.opts.length - 1];
  const ct = o.x.ct != null ? cityById(o.x.ct) : null;
  if (o.x.ct != null && (!ct || ct.civ !== c.id)) return 'Die Lage hat sich inzwischen von selbst erledigt.';
  if (op.need && c.gold < op.need(o.x)) return 'Dafür fehlt das Gold.';
  return op.go(c, o.x, ct);
}

// ---------- Siegwege ----------
export const VIC = { cult: 3000, wonders: 7 };
// Kultursieg: gesammelte Kultur über die ganze Partie
export function cultGoal() {
  return Math.round(VIC.cult * SM());
}
export function cultOf(c) {
  return Math.round(c.cultT || 0);
}
// Herrschaft: so viele ursprüngliche Hauptstädte muss ein Reich halten
export function capNeed() {
  const n = capitals().length;
  return n >= 4 ? n - 1 : n;
}
export function wondersOf(cid) {
  return Object.entries(G.wonders || {}).filter(([k, id]) => {
    const ct = cityById(id);
    return ct && ct.civ === cid && ct.blds[k];
  }).length;
}
export function treesOf(c) {
  return Object.keys(c.fin || {}).length;
}
// Ursprüngliche Hauptstädte: wem gehören sie?
export function capitals() {
  return G.cities.filter((ct) => ct.ocap);
}
// Liefert { cid, how, msg } wenn ein Reich gewonnen hat
export function victoryCheck() {
  const civs = G.civs.filter((c) => c.alive && !c.rebel);
  const caps = capitals();
  if (caps.length >= 2 && G.turn > dur(20) && civs.every((c) => c.ni > 0)) {
    const need = capNeed();
    for (const c of civs)
      if (caps.filter((ct) => ct.civ === c.id).length >= need)
        return {
          cid: c.id,
          how: 'herrschaft',
          msg: `${need} der ${caps.length} ursprünglichen Hauptstädte unter einer Herrschaft. Herrschaftssieg!`,
        };
  }
  for (const c of civs) {
    if (cultOf(c) >= cultGoal())
      return { cid: c.id, how: 'kultur', msg: 'Das kulturelle Erbe überstrahlt die Welt. Kultursieg!' };
    if (wondersOf(c.id) >= VIC.wonders)
      return { cid: c.id, how: 'wunder', msg: `${VIC.wonders} Weltwunder errichtet. Wundersieg!` };
  }
  return null;
}
// Warnungen, wenn ein Rivale kurz vor einem Sieg steht
export function victoryWarnings() {
  G.vw = G.vw || {};
  for (const c of G.civs) {
    if (!c.ai || !c.alive) continue;
    const k1 = c.id + 'c',
      k2 = c.id + 'w';
    if (!G.vw[k1] && cultOf(c) >= cultGoal() * 0.85) {
      G.vw[k1] = 1;
      log(0, `Achtung: ${met(0, c.id) ? c.name : 'Ein unbekanntes Reich'} steht kurz vor dem Kultursieg!`, 1);
    }
    if (!G.vw[k2] && wondersOf(c.id) >= VIC.wonders - 1) {
      G.vw[k2] = 1;
      log(
        0,
        `Achtung: ${met(0, c.id) ? c.name : 'Ein unbekanntes Reich'} fehlt nur noch ein Weltwunder zum Wundersieg!`,
        1,
      );
    }
  }
}
