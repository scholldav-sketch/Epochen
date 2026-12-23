// Hotseat-Oberfläche: Übergabebildschirm, Bericht seit dem letzten Zug, Diplomatie zwischen Menschen.
import { snd } from '../audio.js';
import { MOTTO, PEOPLES, RES } from '../data.js';
import { leadOf } from '../render/leader.js';
import { leaderPic } from '../render/leaderPics.js';
import { atWar, declareWar, dip, inCount, makePeace, spare, tradeCount } from '../rules/diplomacy.js';
import { mail } from '../rules/hotseat.js';
import { G, P, SM, citiesOf, civ, setNotes, unitsOf } from '../state.js';
import { center, fitView } from '../render/canvas.js';
import { nextUnits, render, select, toast } from './hud.js';
import { closeModal, openModal } from './modals.js';
import { setCurOffer, setModalKind } from './uistate.js';
import { $, esc } from '../util.js';
import { nextOffer } from './audience.js';

const who = (c) => {
  const pp = PEOPLES[c.people];
  return pp ? `${pp.L.n} (${pp.adj})` : c.name;
};

// Übergabe: die Karte bleibt verdeckt, bis der nächste Mensch bereit ist
export function passScreen() {
  const c = P();
  closeModal();
  select(null);
  const pic = leaderPic(c.people, 0);
  const img = $('#passImg');
  img.hidden = !pic;
  if (pic) img.src = pic;
  img.alt = leadOf(c).n;
  $('#pass').style.setProperty('--pc', c.color);
  $('#passT').textContent = `${c.name} ist am Zug`;
  $('#passD').textContent =
    `Runde ${G.turn} · ${who(c)}. Gib das Gerät weiter – erst wenn du bereit bist, wird die Karte aufgedeckt.` +
    (G.turn <= 1 && MOTTO[c.people] ? ` „${MOTTO[c.people]}“ – ${leadOf(c).n}` : '');
  $('#pass').hidden = false;
  $('#start').hidden = true;
}
export function passing() {
  return !$('#pass').hidden;
}
export function passOk() {
  $('#pass').hidden = true;
  snd('turn');
  fitView();
  const f = citiesOf(0).find((x) => x.cap) || citiesOf(0)[0] || unitsOf(0)[0];
  if (f) center(f.i);
  const n = nextUnits();
  select(n[0] || null);
  render();
  const c = P(),
    box = [...new Set(c.inbox || [])];
  c.inbox = [];
  setNotes([]);
  if (box.length) {
    setModalKind('offer');
    openModal(
      'Seit deinem letzten Zug',
      `<ul class="inbox">${box
        .slice(-14)
        .map((m) => `<li>${esc(m)}</li>`)
        .join(
          '',
        )}</ul><div class="acts"><button class="btn pri" data-act="mclose" style="flex:1">Weiter</button></div>`,
    );
  } else nextOffer();
}

// Angebote und Nachrichten, die von einem anderen Menschen kommen
export function humanOffer(o) {
  const c = civ(o.from);
  setCurOffer(o);
  setModalKind('offer');
  snd('audience');
  let say = '',
    btn = '<button class="dopt" data-act="mclose">Weiter</button>';
  if (o.type === 'meet')
    say = `Ihr seid auf das Reich von ${who(c)} gestoßen – ein Mitspieler. Vorerst herrscht Frieden.`;
  else if (o.type === 'war') say = `${who(c)} erklärt euch den Krieg!`;
  else if (o.type === 'peace') {
    if (!atWar(0, o.from)) return nextOffer();
    say = `${who(c)} bietet euch Frieden an.`;
    btn = `<button class="dopt" data-act="offeryes">Frieden annehmen</button><button class="dopt" data-act="hpno">Ablehnen</button>`;
  } else return nextOffer();
  const pic = leaderPic(c.people, o.type === 'war' ? -1 : 0);
  openModal(
    `${leadOf(c).n} · ${c.name}`,
    `<div class="aud">${pic ? `<img class="audimg" src="${pic}" alt="${leadOf(c).n}">` : ''}<div class="dbox"><p class="say">${esc(say)}</p><div class="dopts">${btn}</div></div></div>`,
  );
}
export function humanPeaceYes(o) {
  makePeace(0, o.from);
  mail(o.from, `${P().name} hat euren Frieden angenommen.`);
  toast(`Frieden mit ${civ(o.from).name}.`, 'good');
}
export function humanPeaceNo(o) {
  mail(o.from, `${P().name} lehnt euer Friedensangebot ab.`);
}

// Audienz bei einem Mitspieler (aus der Diplomatie)
export function humanAud(id, msg) {
  const c = civ(id),
    d = dip(0, id),
    p = P();
  setModalKind('aud');
  const gg = Math.round(25 * SM()),
    sent = (G.offers || []).some((o) => o.type === 'peace' && o.from === 0 && o.to === id);
  const O = [];
  const opt = (act, label, dis, sub) =>
    O.push(
      `<button class="dopt" ${act ? `data-act="${act}"` : ''} ${dis ? 'disabled' : ''}>${label}${sub ? `<small>${sub}</small>` : ''}</button>`,
    );
  if (!d.war) opt(`htrade:${id}`, 'Handel vorschlagen', false, 'Luxusgüter und Rohstoffe tauschen');
  if (d.war)
    opt(
      `hpeace:${id}`,
      'Frieden anbieten',
      sent,
      sent ? 'Angebot liegt schon vor' : 'entscheidet im eigenen Zug',
    );
  else
    opt(
      `hwar:${id}`,
      'Den Krieg erklären',
      G.turn < d.until,
      G.turn < d.until ? `Friedensvertrag gilt noch ${d.until - G.turn} Runden` : 'erfährt es im eigenen Zug',
    );
  opt(`hgift:${id}:${gg}`, `${gg} Gold schenken`, p.gold < gg, `du hast ${Math.floor(p.gold)} Gold`);
  opt('mclose', 'Zurück');
  const pic = leaderPic(c.people, 0);
  openModal(
    `${leadOf(c).n} · ${c.name}`,
    `<div class="aud">${pic ? `<img class="audimg" src="${pic}" alt="${leadOf(c).n}">` : ''}<div class="dbox"><p class="say">${esc(msg || `${who(c)} ist ein Mitspieler. Ihr könnt handeln, Gold schenken, Krieg erklären und Frieden anbieten.`)}</p><div class="dopts">${O.join('')}</div></div>
<p class="hint">${d.war ? 'Krieg seit ' + (G.turn - d.since) + ' Runden' : 'Frieden'} · ${citiesOf(id).length} ${citiesOf(id).length === 1 ? 'Stadt' : 'Städte'}</p></div>`,
  );
}
export function humanAct(k, id, g) {
  const c = civ(id),
    p = P();
  if (k === 'hwar') {
    declareWar(0, id, `Kriegserklärung von ${p.name}`);
    render();
    humanAud(id, `Ihr habt ${c.name} den Krieg erklärt.`);
  } else if (k === 'hpeace') {
    (G.offers = G.offers || []).push({ type: 'peace', from: 0, to: id, gold: 0 });
    humanAud(id, `Euer Friedensangebot geht an ${who(c)}. Die Antwort kommt nach deren Zug.`);
  } else if (k === 'hgift' && p.gold >= g) {
    p.gold -= g;
    c.gold += g;
    mail(id, `${p.name} schenkt euch ${g} Gold.`);
    render();
    humanAud(id, `${c.name} erhält ${g} Gold.`);
  }
}

// ---------- Handel zwischen Menschen ----------
// Ein Vorschlag geht als Angebot an den anderen Menschen und wird in dessen Zug angenommen oder abgelehnt.
// Felder wie bei G.deals: a = Vorschlagender gibt la, b gibt lb, gpt > 0 zahlt a an b je Runde.
const T30 = () => Math.round(30 * SM());
const dealTxt = (la, lb, g, giver, taker) =>
  [
    la ? `${giver} gibt ${RES[la].n}` : '',
    lb ? `${taker} gibt ${RES[lb].n}` : '',
    g > 0 ? `${giver} zahlt ${g} Gold pro Runde` : g < 0 ? `${taker} zahlt ${-g} Gold pro Runde` : '',
  ]
    .filter(Boolean)
    .join(', ');
export function humanTrade(id, msg) {
  const c = civ(id);
  setModalKind('aud');
  const has = (cid, l) => spare(cid, l) > 0 || inCount(cid, l) > 0;
  const mine = [...tradeCount(0).keys()].filter((l) => spare(0, l) > 0 && !has(id, l)),
    theirs = [...tradeCount(id).keys()].filter((l) => spare(id, l) > 0 && !has(0, l));
  const O = [];
  const sent = (G.offers || []).filter((o) => o.type === 'hdeal' && o.from === 0 && o.to === id).length;
  const opt = (la, lb, g, label) =>
    O.push(
      `<button class="dopt" data-act="hdeal:${id}:${la || '-'}:${lb || '-'}:${g}" ${sent ? 'disabled' : ''}>${label}<small>${T30()} Runden${lb && RES[lb].lux ? ' · +3 Zufriedenheit für dich' : ''}</small></button>`,
    );
  for (const lb of theirs.slice(0, 3)) {
    for (const la of mine.slice(0, 2)) opt(la, lb, 0, `${RES[la].n} gegen ${RES[lb].n} tauschen`);
    opt(null, lb, 3, `${RES[lb].n} für 3 Gold pro Runde kaufen`);
  }
  for (const la of mine.slice(0, 2)) opt(la, null, -3, `${RES[la].n} für 3 Gold pro Runde verkaufen`);
  const run = (G.deals || []).filter((x) => (x.a === 0 && x.b === id) || (x.b === 0 && x.a === id));
  let say =
    msg ||
    (sent
      ? 'Ein Vorschlag liegt schon bei deinem Mitspieler. Die Antwort kommt nach seinem Zug.'
      : O.length
        ? 'Was willst du vorschlagen? Dein Mitspieler entscheidet in seinem Zug.'
        : 'Ihr habt nichts, was der andere nicht schon hat.');
  if (run.length)
    say += ` Laufend: ${run.map((x) => dealTxt(x.la, x.lb, x.gpt, civ(x.a).name, civ(x.b).name) + ', noch ' + (x.until - G.turn) + ' Runden').join('; ')}.`;
  O.push(`<button class="dopt" data-act="aud:${id}">Zurück</button>`);
  const pic = leaderPic(c.people, 0);
  openModal(
    `Handel · ${c.name}`,
    `<div class="aud">${pic ? `<img class="audimg" src="${pic}" alt="${leadOf(c).n}">` : ''}<div class="dbox"><p class="say">${esc(say)}</p><div class="dopts">${O.join('')}</div></div></div>`,
  );
}
export function humanDealPropose(id, la, lb, g) {
  (G.offers = G.offers || []).push({ type: 'hdeal', from: 0, to: id, la, lb, gpt: g });
  humanTrade(id, `Dein Vorschlag (${dealTxt(la, lb, g, P().name, civ(id).name)}) geht an ${who(civ(id))}.`);
}
// eingehender Vorschlag im Zug des Empfängers
export function hdealView(o) {
  const c = civ(o.from);
  setCurOffer(o);
  setModalKind('offer');
  snd('audience');
  const ok = (!o.la || spare(o.from, o.la) > 0) && (!o.lb || spare(0, o.lb) > 0);
  const pic = leaderPic(c.people, 1);
  const btn = ok
    ? `<button class="dopt" data-act="hdyes">Annehmen</button><button class="dopt" data-act="hdno">Ablehnen</button>`
    : `<button class="dopt" data-act="hdno">Weiter</button>`;
  openModal(
    `${leadOf(c).n} · ${c.name}`,
    `<div class="aud">${pic ? `<img class="audimg" src="${pic}" alt="${leadOf(c).n}">` : ''}<div class="dbox"><p class="say">${esc(
      `${who(c)} schlägt einen Handel für ${T30()} Runden vor: ${dealTxt(o.la, o.lb, o.gpt, c.name, P().name)}.` +
        (ok ? '' : ' Die Waren sind inzwischen nicht mehr verfügbar.'),
    )}</p><div class="dopts">${btn}</div></div></div>`,
  );
}
export function hdealAnswer(o, yes) {
  const ok = (!o.la || spare(o.from, o.la) > 0) && (!o.lb || spare(0, o.lb) > 0) && !atWar(0, o.from);
  if (yes && ok) {
    G.deals.push({ a: o.from, b: 0, la: o.la, lb: o.lb, gpt: o.gpt, until: G.turn + T30() });
    snd('trade');
    mail(o.from, `${P().name} nimmt euren Handel an.`);
    toast(`Handel mit ${civ(o.from).name} vereinbart.`, 'good');
  } else mail(o.from, `${P().name} lehnt euren Handelsvorschlag ab.`);
}
