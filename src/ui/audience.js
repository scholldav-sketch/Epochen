import { snd } from '../audio.js';
// Diplomatie-Bildschirm und Audienzen.
import { BU, PEOPLES, POSS, RES } from '../data.js';
import { drawLeader, leadOf } from '../render/leader.js';
import { leaderPic } from '../render/leaderPics.js';
import {
  aiTrade,
  atWar,
  attName,
  attitude,
  dip,
  inCount,
  met,
  peaceTerms,
  power,
  spare,
  tradeCount,
} from '../rules/diplomacy.js';
import { eventView, iniView } from '../rules/events.js';
import { G, P, SM, citiesOf, civ } from '../state.js';
import { attCol } from './hud.js';
import { openModal, wImg } from './modals.js';
import { hdealView, humanOffer } from './hotseat.js';
import { aud, curOffer, modalKind, setAud, setCurOffer, setModalKind } from './uistate.js';
import { $, esc, fmt } from '../util.js';

export function our(l) {
  return (POSS[l] || ['unsere', 'Eure'])[0] + ' ' + RES[l].n;
}
export function your(l) {
  return (POSS[l] || ['unsere', 'Eure'])[1] + ' ' + RES[l].n;
}
// Bildstimmung: -1 feindlich, 0 neutral, 1 freundlich
export function moodOf(c, d, at) {
  if (d.war) return -1;
  if (at.v <= -5 && c.people !== 'caral') return -1;
  return at.v >= 1 ? 1 : 0;
}
export function greetText(c, d, at) {
  if (c.people === 'caral') {
    if (d.war) return 'Ihr habt Krieg in unser Tal gebracht. Wir wollen nur Frieden – reicht uns die Hand.';
    return at.v >= 4
      ? 'Willkommen, Freund! Unsere Feuer brennen, unsere Netze sind voll. Teilt mit uns.'
      : at.v >= 1
        ? 'Seid gegrüßt. Kommt, setzt Euch an unseren Platz.'
        : at.v >= -4
          ? 'Ihr seid uns fremd, doch unser Tal steht Gästen offen. Was wünscht Ihr?'
          : 'Ihr bedrängt unser Land. Trotzdem wollen wir reden statt kämpfen.';
  }
  if (d.war) return 'Ihr wagt es, uns anzusprechen, während unsere Heere marschieren?';
  const v = at.v;
  return v >= 4
    ? 'Willkommen, Freund! Was führt Euch zu uns?'
    : v >= 1
      ? 'Seid gegrüßt. Wir hören Euch gern an.'
      : v >= -2
        ? 'Ihr wünscht zu sprechen? Fasst Euch kurz.'
        : v >= -5
          ? 'Wir trauen Euch nicht. Was wollt Ihr?'
          : 'Eure Anwesenheit ist eine Beleidigung. Sprecht – und dann geht.';
}
export function audience(id, menu, say, offer) {
  snd('audience');
  menu = menu || 'main';
  setModalKind(offer ? 'offer' : 'aud');
  setAud({ id, menu });
  const c = civ(id),
    p = P(),
    d = dip(0, id),
    at = attitude(c, p),
    mood =
      menu === 'ini' && offer && offer.k === 'demand'
        ? -1
        : menu === 'ini' && offer && offer.k === 'gift'
          ? 1
          : moodOf(c, d, at);
  const O = [];
  const opt = (act, label, dis, sub) =>
    O.push(
      `<button class="dopt" ${act ? `data-act="${act}"` : ''} ${dis ? 'disabled' : ''}>${label}${sub ? `<small>${sub}</small>` : ''}</button>`,
    );
  if (menu === 'ack') opt('mclose', 'Dann soll es so sein.');
  else if (menu === 'ini') {
    const v = iniView(offer);
    say = say || v.say;
    v.opts.forEach((x, k) => opt(`evopt:${k}`, x.l, x.dis, x.dis ? 'zu wenig Gold · ' + x.s : x.s));
  } else if (menu === 'offer') {
    opt('offeryes', 'Wir nehmen an.');
    opt('mclose', 'Niemals!');
  } else if (menu === 'meet') {
    opt('mclose', 'Seid gegrüßt.');
    opt(`audm:${id}:trade`, 'Lasst uns Handel treiben.');
  } else if (menu === 'warq') {
    say = say || 'Krieg? Überlegt Euch gut, was Ihr da sagt.';
    opt(`war:${id}`, 'Ja – zu den Waffen!');
    opt(`audm:${id}:main`, 'Nein, vergesst es.');
  } else if (menu === 'trade') {
    const pl = tradeCount(0),
      mine = [...pl.keys()].filter((l) => spare(0, l) > 0),
      theirs = [...tradeCount(id).keys()].filter((l) => spare(id, l) > 0);
    const pHas = (l) => spare(0, l) > 0 || inCount(0, l) > 0,
      aHas = (l) => spare(id, l) > 0 || inCount(id, l) > 0;
    const wants = theirs.filter((l) => !pHas(l)),
      offers = mine.filter((l) => !aHas(l)).sort((a, b) => spare(0, b) - spare(0, a));
    const T30 = Math.round(30 * SM());
    const tr = (la, lb, g, label) => {
      const why = aiTrade(c, la, lb, g);
      opt(
        `deal:${id}:${la || '-'}:${lb || '-'}:${g}`,
        label,
        !!why,
        why
          ? 'lehnt ab: ' + why
          : [
              `${T30} Runden`,
              la && spare(0, la) < 2 ? 'dein einziges Exemplar' : '',
              lb ? (RES[lb].lux ? '+3 Zufriedenheit für dich' : RES[lb].u) : '',
              g < 0 ? '+3 Gold pro Runde für dich' : '',
            ]
              .filter(Boolean)
              .join(' · '),
      );
    };
    for (const lb of wants.slice(0, 3)) {
      const la = offers[0];
      if (la) tr(la, lb, 0, `Tauschen wir ${our(la)} gegen ${your(lb)}.`);
      tr(null, lb, 3, `Wir kaufen ${your(lb)} für 3 Gold pro Runde.`);
    }
    for (const la of offers.slice(0, 2)) tr(la, null, -3, `Kauft ${our(la)} für 3 Gold pro Runde.`);
    if (!wants.length && !offers.length) {
      say = say || 'Wir haben nichts, was Ihr nicht schon habt – und umgekehrt.';
    } else say = say || 'Was habt Ihr anzubieten?';
    const dl2 = (G.deals || []).filter((x) => (x.a === 0 && x.b === id) || (x.b === 0 && x.a === id));
    if (dl2.length)
      say += ` (Laufend: ${dl2.map((x) => [x.la ? 'du gibst ' + RES[x.la].n : '', x.lb ? 'du erhältst ' + RES[x.lb].n : '', x.gpt ? (x.gpt > 0 ? 'du zahlst ' : 'du erhältst ') + Math.abs(x.gpt) + ' G/R' : ''].filter(Boolean).join(', ') + ', noch ' + (x.until - G.turn) + ' R').join('; ')})`;
    opt(`audm:${id}:main`, 'Zurück.');
  } else if (d.war) {
    const t = peaceTerms(c);
    if (t.wait) opt(null, 'Lasst uns Frieden schließen.', true, `frühestens in ${t.wait} Runden`);
    else if (!t.need) opt(`peace:${id}:0`, 'Lasst uns Frieden schließen.');
    else {
      opt(
        `peace:${id}:${t.need}`,
        `Wir bieten ${t.need} Gold für den Frieden.`,
        p.gold < t.need,
        `du hast ${fmt(p.gold)} Gold`,
      );
      const ct = citiesOf(0)
        .filter((x) => !x.cap)
        .sort((a, b) => a.pop - b.pop)[0];
      if (ct) {
        const val = Math.round((ct.pop * 30 + 60) * SM());
        opt(
          `cede:${id}:${ct.id}`,
          `Nehmt ${esc(ct.name)} und lasst uns in Frieden.`,
          val < t.need,
          val < t.need ? 'reicht ihnen nicht' : '',
        );
      }
    }
    opt('mclose', 'Lebt wohl.');
  } else {
    opt(`audm:${id}:trade`, 'Lasst uns Handel treiben.');
    {
      const gg = Math.round(25 * SM()),
        act = d.gf && d.gf[0] > G.turn;
      opt(
        `gift:${id}:${gg}`,
        `Nehmt dieses Geschenk: ${gg} Gold.`,
        p.gold < gg || act,
        act
          ? `Euer letztes Geschenk wirkt noch ${d.gf[0] - G.turn} Runden`
          : `+2 Haltung für ${Math.round(30 * SM())} Runden · du hast ${fmt(p.gold)} Gold`,
      );
    }
    opt(
      `audm:${id}:warq`,
      'Wir erklären Euch den Krieg!',
      G.turn < d.until,
      G.turn < d.until ? `Friedensvertrag gilt noch ${d.until - G.turn} Runden` : '',
    );
    opt('mclose', 'Lebt wohl.');
  }
  say = say || greetText(c, d, at);
  openModal(
    `${leadOf(c).n} · ${c.name}`,
    `<div class="aud">${
      leaderPic(c.people, mood)
        ? `<img class="audimg" src="${leaderPic(c.people, mood)}" alt="${leadOf(c).n} mit zwei Wachen">`
        : `<canvas id="audcv" width="120" height="72" role="img" aria-label="${leadOf(c).n} mit zwei Wachen"></canvas>`
    }<div class="dbox"><p class="say">„${say}“</p><div class="dopts">${O.join('')}</div></div>
<p class="hint">Haltung: <b style="color:${attCol(at.v)}">${attName(at.v)} (${at.v > 0 ? '+' : ''}${at.v})</b> · ${d.war ? 'Krieg seit ' + (G.turn - d.since) + ' R' : 'Frieden'} · Militär ${fmt(power(c))} gegen deine ${fmt(power(p))}</p>${at.items.length ? `<div class="tags">${at.items.map(([n, v]) => `<span style="color:${v > 0 ? 'var(--good)' : 'var(--bad)'}">${n} ${v > 0 ? '+' : ''}${v}</span>`).join('')}</div>` : ''}</div>`,
  );
  if ($('#audcv')) drawLeader($('#audcv'), leadOf(c), mood);
}
export function dipModal() {
  setModalKind('dip');
  const p = P();
  const pp = PEOPLES[p.people];
  let h = pp
    ? `<div class="tree"><header><b>Euer Volk: ${pp.adj}</b><small>${pp.L.n}</small></header><p class="hint" style="margin:4px 0"><b>${pp.ab}:</b> ${pp.abd}</p></div>`
    : '';
  h += `<p class="sub">Ihr trefft andere Reiche, sobald sich Einheiten oder Grenzen nahekommen. Krieg muss erklärt werden; jeder Frieden gilt mindestens ${Math.round(10 * SM())} Runden.</p>`;
  for (const c of G.civs.filter((x) => x.id !== 0 && !x.rebel && !x.ai)) {
    if (!c.alive) {
      h += `<div class="tree"><header><b>${c.name}</b><small>Mitspieler · untergegangen</small></header></div>`;
      continue;
    }
    if (!met(0, c.id)) {
      h += `<div class="tree"><header><b>Mitspieler: ${c.name}</b><small>noch kein Kontakt</small></header></div>`;
      continue;
    }
    const d = dip(0, c.id);
    h += `<div class="tree"><header><b><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${c.color};margin-right:8px"></span>${c.name}</b><small>Mitspieler</small></header>
<p class="hint" style="margin-top:4px">${leadOf(c).n} · ${d.war ? '<b style="color:var(--bad)">Krieg</b> seit ' + (G.turn - d.since) + ' Runden' : 'Frieden' + (G.turn < d.until ? ' · Vertrag noch ' + (d.until - G.turn) + ' Runden' : '')} · ${citiesOf(c.id).length} ${citiesOf(c.id).length === 1 ? 'Stadt' : 'Städte'}</p><div class="acts"><button class="btn pri" data-act="aud:${c.id}">Audienz</button></div></div>`;
  }
  for (const c of G.civs.filter((x) => x.ai)) {
    if (!met(0, c.id)) {
      h += `<div class="tree"><header><b>Unbekanntes Reich</b><small>noch kein Kontakt</small></header></div>`;
      continue;
    }
    if (!c.alive) {
      h += `<div class="tree"><header><b>${c.name}</b><small>untergegangen</small></header></div>`;
      continue;
    }
    const d = dip(0, c.id),
      at = attitude(c, p);
    h += `<div class="tree"><header><b><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${c.color};margin-right:8px"></span>${c.name}</b><small style="color:${attCol(at.v)};font-weight:500">${attName(at.v)} (${at.v > 0 ? '+' : ''}${at.v})</small></header>
<p class="hint" style="margin-top:4px">${leadOf(c).n} · ${PEOPLES[c.people] ? PEOPLES[c.people].adj + ' (' + PEOPLES[c.people].ab + ') · ' : ''}${d.war ? '<b style="color:var(--bad)">Krieg</b> seit ' + (G.turn - d.since) + ' Runden' : 'Frieden' + (G.turn < d.until ? ' · Vertrag noch ' + (d.until - G.turn) + ' Runden' : '')} · ${citiesOf(c.id).length} ${citiesOf(c.id).length === 1 ? 'Stadt' : 'Städte'}</p>${PEOPLES[c.people] && PEOPLES[c.people].pers ? `<p class="hint" style="margin-top:2px"><b>Wesen:</b> ${PEOPLES[c.people].pers}</p>` : ''}<div class="acts"><button class="btn pri" data-act="aud:${c.id}">Audienz</button></div></div>`;
  }
  openModal('Diplomatie', h);
}
export function nextOffer() {
  // nur Angebote für den Menschen am Zug; Angebote an untergegangene Menschen verfallen
  G.offers = (G.offers || []).filter((x) => civ(x.to ?? 0) && civ(x.to ?? 0).alive && !civ(x.to ?? 0).ai);
  const k = G.offers.findIndex((x) => (x.to ?? 0) === 0);
  const o = k < 0 ? null : G.offers.splice(k, 1)[0];
  setCurOffer(o || null);
  if (!o) return;
  const c = civ(o.from);
  if (!c.alive) return nextOffer();
  if (o.from !== 0 && !c.ai && !c.rebel) return o.type === 'hdeal' ? hdealView(o) : humanOffer(o);
  if (o.type === 'event') return eventCard(o);
  if (o.type === 'ruin') {
    setModalKind('offer');
    snd('tech');
    openModal(
      o.t,
      `<div class="evc"><div class="evpic">${o.k === 'ambush' ? '⚠️' : '🏛️'}</div><div class="dbox"><p class="say">${esc(o.d)}</p><div class="dopts"><button class="dopt" data-act="mclose">Weiter</button></div></div></div>`,
    );
    return;
  }
  if (o.type === 'ini') {
    if (atWar(0, o.from)) return nextOffer();
    return audience(o.from, 'ini', null, o);
  }
  if (o.type === 'wonder') {
    setModalKind('offer');
    openModal(
      'Weltwunder vollendet!',
      `<div style="padding:10px 0">${wImg(o.k, 240)}</div><p class="sub" style="color:var(--ink);font-size:17px;text-align:center"><b>${BU[o.k].n}</b> steht in ${esc(o.city)}.</p><p class="sub" style="text-align:center">${BU[o.k].d}</p><div class="acts"><button class="btn pri" data-act="mclose" style="flex:1">Großartig!</button></div>`,
    );
    return;
  }
  if (o.type === 'war')
    audience(
      o.from,
      'ack',
      `Genug! ${o.why ? 'Ihr bedrängt uns (' + o.why + '). ' : ''}Unsere Heere werden über Euer Land ziehen!`,
      o,
    );
  else if (o.type === 'meet')
    audience(
      o.from,
      'meet',
      `Wir sind das Volk von ${c.name}. Möge zwischen uns Frieden herrschen – vorerst.`,
      o,
    );
  else {
    if (!atWar(0, o.from)) return nextOffer();
    audience(
      o.from,
      'offer',
      `Dieser Krieg bringt beiden Völkern nur Leid. Lasst uns Frieden schließen${o.gold ? ` – wir zahlen Euch ${o.gold} Gold` : ''}.`,
      o,
    );
  }
}

// Ereigniskarte: Bild, Text und Entscheidungen
export function eventCard(o) {
  setModalKind('offer');
  snd('audience');
  const v = eventView(o);
  openModal(
    v.t,
    `<div class="evc"><div class="evpic">${v.ic}</div><div class="dbox"><p class="say">${esc(v.txt)}</p><div class="dopts">${v.opts
      .map(
        (x, k) =>
          `<button class="dopt" data-act="evopt:${k}" ${x.dis ? 'disabled' : ''}>${esc(x.l)}<small>${x.dis ? 'zu wenig Gold · ' : ''}${esc(x.s)}</small></button>`,
      )
      .join('')}</div></div></div>`,
  );
}
export function eventResult(o, txt) {
  setModalKind('offer');
  const v = eventView(o);
  openModal(
    v.t,
    `<div class="evc"><div class="evpic">${v.ic}</div><div class="dbox"><p class="say">${esc(txt)}</p><div class="dopts"><button class="dopt" data-act="mclose">Weiter</button></div></div></div>`,
  );
}
