// Hotseat-Oberfläche: Übergabebildschirm, Bericht seit dem letzten Zug, Diplomatie zwischen Menschen.
import { snd } from '../audio.js';
import { PEOPLES } from '../data.js';
import { leadOf } from '../render/leader.js';
import { leaderPic } from '../render/leaderPics.js';
import { atWar, declareWar, dip, makePeace } from '../rules/diplomacy.js';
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
    `Runde ${G.turn} · ${who(c)}. Gib das Gerät weiter – erst wenn du bereit bist, wird die Karte aufgedeckt.`;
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
    `<div class="aud">${pic ? `<img class="audimg" src="${pic}" alt="${leadOf(c).n}">` : ''}<div class="dbox"><p class="say">${esc(msg || `${who(c)} ist ein Mitspieler. Handel zwischen Menschen gibt es noch nicht – Krieg, Frieden und Geschenke schon.`)}</p><div class="dopts">${O.join('')}</div></div>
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
