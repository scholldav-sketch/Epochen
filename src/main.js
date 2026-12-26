// Schriften lokal eingebettet (SIL Open Font License), damit das Spiel offline vollständig funktioniert
import { afterUpdate, initPwa, checkUpdate, installApp } from './ui/pwa.js';
import { achCheck } from './ui/achieve.js';
import { privacyModal } from './ui/legal.js';
import { backupGame, initFolder } from './ui/backup.js';
import '@fontsource/rubik/latin-400.css';
import '@fontsource/rubik/latin-500.css';
import '@fontsource/rubik/latin-700.css';
import '@fontsource/pixelify-sans/latin-500.css';
import '@fontsource/pixelify-sans/latin-700.css';
// Einstiegspunkt: verdrahtet Ereignisse und startet die Oberfläche.
import {
  musicHidden,
  musicMode,
  musicUnlock,
  musicVol,
  setMusicState,
  setMusicVol,
  setSndOn,
  setSndVol,
  snd,
  sndOn,
} from './audio.js';
import { BU, ICON, ICONF, ID, PEOPLES, PEOPLE_KEYS, TD, UN, AGG } from './data.js';
import { drawLeader } from './render/leader.js';
import heroImg from './assets/hero.webp';
document.documentElement.style.setProperty('--hero', `url(${heroImg})`);
import { leaderPic } from './render/leaderPics.js';
import { P2, P2F, center, ch, clampView, cv, cw, draw, resize, view } from './render/canvas.js';
import { anim } from './render/effects.js';
import {
  aiTrade,
  atWar,
  attitude,
  cede,
  declareWar,
  dip,
  makePeace,
  meetCheck,
  peaceTerms,
} from './rules/diplomacy.js';
import { buyCost, canBuy, canFound, found, itemCost, itemName, roadTurns, setAuto } from './rules/economy.js';
import { adopt, resPath } from './rules/tech.js';
import { routeModal, routeSet, routeStop, spyDo, spyLeave } from './ui/agents.js';
import { VICS } from './rules/events.js';
import { openModal } from './ui/modals.js';
import { rankModal } from './ui/ranking.js';
import { isHuman } from './rules/hotseat.js';
import {
  hdealAnswer,
  humanAct,
  humanAud,
  humanDealPropose,
  humanPeaceNo,
  humanPeaceYes,
  humanTrade,
  passOk,
} from './ui/hotseat.js';
import { winFor } from './rules/turn.js';
import {
  autoWork,
  doUp,
  explore,
  impTarget,
  impWhy,
  moveUnit,
  raze,
  removeUnit,
  visible,
  winProb,
} from './rules/units.js';
import { loadSave, migrate, save, saveNow, setOnSaved, setOnSaveFail } from './save.js';
import { G, P, SM, citiesOf, cityAt, civ, hooks, log, notes, room, unitAt, unitsOf } from './state.js';
import { audience, dipModal, eventResult, nextOffer } from './ui/audience.js';
import { resolveOffer } from './rules/events.js';
import { mainState, nextUnits, render, select, showNotes, toast, topbar } from './ui/hud.js';
import {
  alertStart,
  endTurn,
  newGame,
  pend,
  setDiff,
  setSpeed,
  skipStop,
  skipTurns,
  tap,
  zoomAt,
} from './ui/input.js';
import {
  closeModal,
  exportSave,
  hapModal,
  legendModal,
  peopleModal,
  victoryModal,
  finModal,
  aboutModal,
  wonderView,
  achModal,
  backupModal,
  folderForget,
  folderLoad,
  folderPick,
  folderRenew,
  slotDelete,
  slotLoad,
  slotSave,
  slotsModal,
  helpModal,
  logModal,
  menuModal,
  polModal,
  razeAsk,
  refreshModal,
  showGameOver,
  startWith,
  techModal,
} from './ui/modals.js';
import randomPic from './assets/leaders/random.webp';
import { renderTip, tutStep } from './ui/tutorial.js';
import {
  curOffer,
  diff,
  dl,
  drag,
  modalKind,
  pendWar,
  pinch,
  ptr,
  sel,
  setDl,
  setDrag,
  setOpp,
  setPendWar,
  setPinch,
  setSel,
  setModalKind,
  setSheet,
  setUndo,
  sheet,
  speed,
  undo,
} from './ui/uistate.js';
import { $ } from './util.js';

for (const k in ICON) P2[k] = new Path2D(ICON[k]);
for (const k in ICONF) P2F[k] = new Path2D(ICONF[k]);
try {
  const sv = localStorage.getItem('epochen-sndvol');
  setSndVol(sv !== null ? +sv : localStorage.getItem('epochen-sound') === '0' ? 0 : 1);
} catch (e) {}
cv.addEventListener('pointerdown', (e) => {
  cv.setPointerCapture(e.pointerId);
  ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptr.size === 1) setDrag({ x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false });
  else if (ptr.size === 2) {
    const [a, b] = [...ptr.values()];
    setPinch({ d: Math.hypot(a.x - b.x, a.y - b.y), z: view.z });
    if (drag) drag.moved = true;
  }
});
cv.addEventListener('pointermove', (e) => {
  if (!ptr.has(e.pointerId)) return;
  ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const r = cv.getBoundingClientRect();
  if (ptr.size === 2 && pinch) {
    const [a, b] = [...ptr.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, (pinch.z * d) / pinch.d);
    return;
  }
  if (drag) {
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 7) drag.moved = true;
    if (drag.moved) {
      view.x = drag.vx - dx / view.z;
      view.y = drag.vy - dy / view.z;
      clampView();
      draw();
    }
  }
});
cv.addEventListener('pointerup', pend);
cv.addEventListener('pointercancel', pend);
cv.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const r = cv.getBoundingClientRect();
    zoomAt(e.clientX - r.left, e.clientY - r.top, view.z * (e.deltaY < 0 ? 1.12 : 0.89));
  },
  { passive: false },
);
$('#zoom').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !G || !b.dataset.z) return;
  if (b.dataset.z === 'c') {
    const t = sel ? sel.i : (citiesOf(0)[0] || unitsOf(0)[0] || {}).i;
    if (t != null) center(t);
    draw();
  } else zoomAt(cw / 2, ch / 2, view.z * +b.dataset.z);
});
// Eroberungssieg: alle Rivalen besiegt (im Hotseat auch die anderen Menschen)
function lastStanding() {
  return G.hot
    ? G.civs.filter((x) => x.alive && !x.rebel).length === 1
    : !G.civs.some((x) => x.ai && x.alive);
}
// Völker: Spieler und bis zu drei Gegner, je Zufall oder ein bestimmtes Volk.
// Gegner 2 und 3 können „Kein“ sein; Gegner 1 gibt es immer.
const pick = ['rnd', 'rnd', 'rnd', 'none'];
// Hotseat: welche Gegner-Zeilen von Menschen gespielt werden
const hum = [true, false, false, false];
function humSeats() {
  const out = [];
  let seat = 0;
  for (let i = 1; i < 4; i++) {
    if (pick[i] === 'none') continue;
    seat++;
    if (hum[i]) out.push(seat);
  }
  return out;
}
let shown = 0; // Zeile, deren Volk die Karte zeigt
const ROWS = ['Spieler', 'Gegner 1', 'Gegner 2', 'Gegner 3'];
function oppList() {
  return pick.slice(1).filter((k) => k !== 'none');
}
function cardHtml(k) {
  const p = PEOPLES[k];
  if (!p)
    return `<div data-k="rnd"><img src="${randomPic}" alt="Alle Herrscher"><b>Zufälliges Volk</b><br>Das Volk wird beim Spielstart ausgelost. Jedes Volk hat eine eigene Fähigkeit und eine besondere Einheit oder ein besonderes Gebäude.</div>`;
  const u = UN[p.uq] || BU[p.uq],
    rp = u.repl ? ' (ersetzt ' + (UN[u.repl] || BU[u.repl]).n + ')' : '';
  const pic = leaderPic(k, 0);
  return `<div data-k="${k}">${pic ? `<img src="${pic}" alt="${p.L.n}">` : `<canvas width="120" height="68" data-cv="${k}" role="img" aria-label="${p.L.n}"></canvas>`}<b>${p.L.n}</b> · ${p.n}<br><span class="hint">${p.era}</span><br><b>${p.ab}:</b> ${p.abd}<br><b>${u.n}</b>${rp}${u.d ? ': ' + u.d : ''}</div>`;
}
$('#pcard').innerHTML = ['rnd', ...PEOPLE_KEYS].map(cardHtml).join('');
$('#pcard')
  .querySelectorAll('canvas[data-cv]')
  .forEach((c) => drawLeader(c, PEOPLES[c.dataset.cv].L, 1));
function showCard() {
  const k = pick[shown] === 'none' ? pick[0] : pick[shown];
  [...$('#pcard').children].forEach((d) => d.classList.toggle('on', d.dataset.k === k));
}
$('#oppP').innerHTML = ROWS.map(
  (n, i) =>
    `<label><span data-ol="${i}">${n}</span><select data-oi="${i}">${i >= 2 ? '<option value="none">Kein</option>' : ''}<option value="rnd">Zufall</option>${PEOPLE_KEYS.map(
      (k) => `<option value="${k}">${PEOPLES[k].adj} – ${PEOPLES[k].L.n}</option>`,
    ).join(
      '',
    )}</select>${i ? `<button type="button" class="hsw" data-hs="${i}" aria-pressed="false">🤖 KI</button>` : ''}</label>`,
).join('');
function showPick() {
  $('#oppP')
    .querySelectorAll('select')
    .forEach((s) => {
      s.value = pick[+s.dataset.oi];
      s.classList.toggle('off', s.value === 'none');
    });
  // Beschriftung und KI/Mensch-Schalter
  const any = humSeats().length > 0;
  let pn = 1;
  $('#oppP')
    .querySelectorAll('[data-ol]')
    .forEach((sp) => {
      const i = +sp.dataset.ol;
      if (i === 0) sp.textContent = any ? 'Spieler 1' : 'Spieler';
      else if (hum[i] && pick[i] !== 'none') sp.textContent = `Spieler ${++pn}`;
      else sp.textContent = `Gegner ${i}`;
    });
  $('#oppP')
    .querySelectorAll('.hsw')
    .forEach((b) => {
      const i = +b.dataset.hs;
      b.hidden = pick[i] === 'none';
      b.classList.toggle('on', hum[i]);
      b.setAttribute('aria-pressed', String(hum[i]));
      b.textContent = hum[i] ? '👤 Mensch' : '🤖 KI';
    });
  setOpp(oppList().length);
  showCard();
}
$('#oppP').addEventListener('click', (e) => {
  const b = e.target.closest('.hsw');
  if (!b) return;
  e.preventDefault();
  const i = +b.dataset.hs;
  hum[i] = !hum[i];
  showPick();
});
$('#oppP').addEventListener('change', (e) => {
  const s = e.target.closest('select');
  if (!s) return;
  shown = +s.dataset.oi;
  pick[shown] = s.value;
  showPick();
});
$('#oppP').addEventListener('focusin', (e) => {
  const s = e.target.closest('select');
  if (!s || s.value === 'none') return;
  shown = +s.dataset.oi;
  showCard();
});
showPick();
setSpeed(1);
// Kartenoptionen
const mapOpt = {
  size: 1,
  type: 'cont',
  ev: 2,
  ru: 2,
  era: -1,
  res: 1,
  agg: 1,
  vic: { herrschaft: true, kultur: true, wunder: true, raumschiff: true, punkte: true },
};
// Weitere Einstellungen: eigenes Fenster
const ADV = [
  // Startzeitalter: Wert = Knopf − 1 (Urzeit ist intern Epoche −1)
  [
    'era',
    'Startzeitalter',
    ['Urzeit', 'Antike', 'Mittelalter', 'Renaissance', 'Industrie', 'Moderne'],
    -1,
    -1,
  ],
  ['res', 'Ressourcen', ['Wenig', 'Normal', 'Viel'], 1],
  ['agg', 'Aggressivität der Gegner', AGG.map((a) => a.n), 1],
  ['ev', 'Zufallsereignisse', ['Aus', 'Selten', 'Normal', 'Häufig'], 2],
  ['ru', 'Ruinen', ['Keine', 'Wenige', 'Normal', 'Viele'], 2],
];
function advSummary() {
  const p = ADV.filter(([k, , , d]) => mapOpt[k] !== d).map(
    ([k, n, o, , off = 0]) => `${n}: ${o[mapOpt[k] - off]}`,
  );
  const off = VICS.filter(([k]) => !mapOpt.vic[k]).map(([, n]) => n.replace(/^\S+ /, ''));
  if (off.length) p.push('ohne ' + off.join(', '));
  $('#advSum').textContent = p.length ? p.join(' · ') : 'Standard';
}
function advModal() {
  setModalKind('adv');
  const seg = ([k, n, o, , off = 0]) =>
    `<div class="lbl">${n}</div><div class="seg${o.length > 4 ? ' wrap' : ''}${k === 'agg' ? ' pairs' : ''}">${o.map((t, i) => `<button data-act="advset:${k}:${i + off}" class="${mapOpt[k] === i + off ? 'on' : ''}" aria-pressed="${mapOpt[k] === i + off}">${t}</button>`).join('')}</div>`;
  openModal(
    'Weitere Einstellungen',
    `${seg(ADV[0])}<p class="hint">In der Urzeit beginnt jedes Volk ohne Landwirtschaft und mit einer Urzeit-Technologie; seine Antike-Technologien folgen mit der Sesshaftigkeit. Ein späteres Zeitalter beginnt mit allem Wissen der früheren Epochen, mehr Gold, einem zweiten Siedler und einem Arbeiter.</p>${ADV.slice(1).map(seg).join('')}
<div class="lbl">Siegbedingungen</div><div class="vchips">${VICS.map(([k, n]) => `<button class="vchip${mapOpt.vic[k] ? ' on' : ''}" data-act="advvic:${k}" aria-pressed="${mapOpt.vic[k]}">${n}</button>`).join('')}</div>
<p class="hint">Abgewählte Siege zählen in dieser Partie nicht. Wer alle Rivalen besiegt, gewinnt immer. Ohne Punktesieg gibt es kein Rundenlimit.</p>
<div class="acts"><button class="btn" data-act="advreset">Standard</button><button class="btn pri" data-act="mclose" style="flex:1">Fertig</button></div>`,
  );
}
function showMapOpt() {
  advSummary();
  [...$('#msize').children].forEach((x) => x.classList.toggle('on', +x.dataset.n === mapOpt.size));
  [...$('#mtype').children].forEach((x) => x.classList.toggle('on', x.dataset.n === mapOpt.type));
}
$('#msize').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) mapOpt.size = +b.dataset.n;
  showMapOpt();
});
$('#mtype').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) mapOpt.type = b.dataset.n;
  showMapOpt();
});
showMapOpt();
$('#speed').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) setSpeed(+b.dataset.n);
});
setDiff(1);
$('#diff').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) setDiff(+b.dataset.n);
});
$('#fileIn').addEventListener('change', (e) => {
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    let g = null;
    try {
      g = migrate(JSON.parse(r.result));
    } catch (x) {}
    if (!g) {
      if (G) toast('Diese Datei ist kein gültiger Spielstand.');
      else alertStart('Diese Datei ist kein gültiger Spielstand.');
      return;
    }
    startWith(g);
    save();
    toast('Spielstand geladen.');
  };
  r.readAsText(f);
});
try {
  if (window.claude && typeof window.claude.use === 'function')
    window.claude
      .use('downloads')
      .then((x) => {
        setDl(x);
      })
      .catch(() => {});
} catch (e) {}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#modal').hidden) closeModal();
});
// Musik-Regler im Menü
document.addEventListener('input', (e) => {
  if (e.target.id === 'sndVol') {
    const v = +e.target.value / 100;
    setSndVol(v);
    try {
      localStorage.setItem('epochen-sndvol', String(v));
    } catch (x) {}
    $('#sndVolTxt').textContent = v > 0 ? Math.round(v * 100) + ' %' : 'aus';
    clearTimeout(window.__sndT);
    window.__sndT = setTimeout(() => snd('click'), 150);
    return;
  }
  if (e.target.id !== 'musVol') return;
  const v = +e.target.value / 100;
  setMusicVol(v);
  try {
    localStorage.setItem('epochen-music', String(v));
  } catch (x) {}
  $('#musVolTxt').textContent = v > 0 ? Math.round(v * 100) + ' %' : 'aus';
  muteIcon();
});
$('#modal').addEventListener('click', (e) => {
  if (e.target.id === 'modal') closeModal();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const parts = b.dataset.act.split(':'),
    [a, arg] = parts;
  if (
    !G &&
    ![
      'new',
      'cont',
      'import',
      'achs',
      'privacy',
      'musictog',
      'slots',
      'slotload',
      'slotask',
      'slotdel',
      'mclose',
      'backup',
      'folderpick',
      'folderrenew',
      'folderforget',
      'fload',
      'install',
      'update',
      'adv',
      'advset',
      'advvic',
      'advreset',
    ].includes(a)
  )
    return;
  const c = G && P();
  switch (a) {
    case 'new':
      newGame(oppList().length, diff, speed, pick[0] === 'rnd' ? null : pick[0], oppList(), {
        ...mapOpt,
        vic: { ...mapOpt.vic },
        hum: humSeats(),
      });
      G.tut = { on: $('#tutChk').checked, done: {} };
      render();
      hooks.snd('click');
      break;
    case 'cont': {
      const g = migrate(loadSave());
      if (g) startWith(g);
      break;
    }
    case 'import':
      $('#fileIn').value = '';
      $('#fileIn').click();
      break;
    case 'export':
      exportSave();
      break;
    case 'musictog': {
      // Schalter auf dem Startbildschirm: Musik aus / wieder an
      const v = musicVol() > 0 ? 0 : +(localStorage.getItem('epochen-music-last') || 0.5) || 0.5;
      if (musicVol() > 0) localStorage.setItem('epochen-music-last', String(musicVol()));
      setMusicVol(v);
      localStorage.setItem('epochen-music', String(v));
      muteIcon();
      break;
    }
    case 'backup':
      backupModal();
      break;
    case 'folderpick':
      folderPick();
      break;
    case 'folderrenew':
      folderRenew();
      break;
    case 'folderforget':
      folderForget();
      break;
    case 'fload':
      folderLoad(arg);
      break;
    case 'install':
      installApp();
      break;
    case 'update':
      checkUpdate();
      break;
    case 'slotsave':
      slotSave();
      break;
    case 'slots':
      slotsModal();
      break;
    case 'slotload':
      slotLoad(arg);
      break;
    case 'slotask':
      slotsModal(arg);
      break;
    case 'slotdel':
      slotDelete(arg);
      break;
    case 'startscr':
      closeModal();
      $('#start').hidden = false;
      break;
    case 'wview':
      if (BU[arg] && BU[arg].w) wonderView(arg);
      break;
    case 'privacy':
      privacyModal();
      break;
    case 'achs':
      achModal();
      break;
    case 'skipstop':
      skipStop();
      break;
    case 'main': {
      if (longFired) {
        longFired = false;
        break;
      }
      const [, k] = mainState();
      if (k === 'tech') techModal();
      else if (k === 'next') {
        const n = nextUnits();
        const j = n.indexOf(sel);
        const u = n[(j + 1) % n.length];
        select(u);
        center(u.i);
        render();
      } else if (k === 'end') endTurn();
      else if (k === 'city') {
        const ct = citiesOf(0).find((x) => !x.build);
        select(null);
        setSheet({ k: 'city', id: ct.id });
        center(ct.i);
        render();
      }
      break;
    }
    case 'tech':
      techModal();
      break;
    case 'pol':
      polModal();
      break;
    case 'hap':
      hapModal();
      break;
    case 'log':
      logModal();
      break;
    case 'menu':
      menuModal();
      break;
    case 'mclose': {
      const wo = modalKind === 'offer';
      closeModal();
      if (wo) nextOffer();
      break;
    }
    case 'dip':
      setPendWar(null);
      dipModal();
      break;
    case 'warask':
      setPendWar(+arg);
      dipModal();
      break;
    case 'warno':
      setPendWar(null);
      dipModal();
      break;
    case 'leg':
      legendModal();
      break;
    case 'victory':
      victoryModal();
      break;
    case 'rank':
      rankModal(arg);
      break;
    case 'adv':
      advModal();
      break;
    case 'advset':
      mapOpt[arg] = +parts[2];
      showMapOpt();
      advModal();
      break;
    case 'advvic':
      mapOpt.vic[arg] = !mapOpt.vic[arg];
      showMapOpt();
      advModal();
      break;
    case 'advreset':
      Object.assign(mapOpt, { ev: 2, ru: 2, era: -1, res: 1, agg: 1 });
      for (const [k] of VICS) mapOpt.vic[k] = true;
      showMapOpt();
      advModal();
      break;
    case 'fin':
      finModal();
      break;
    case 'help':
      helpModal();
      break;
    case 'about':
      aboutModal();
      break;
    case 'sound':
      setSndOn(!sndOn);
      try {
        localStorage.setItem('epochen-sound', sndOn ? '1' : '0');
      } catch (x) {}
      if (sndOn) hooks.snd('click');
      menuModal();
      break;
    case 'tipnext': {
      const st = tutStep();
      if (st) G.tut.done[st[0]] = 1;
      renderTip();
      break;
    }
    case 'tipoff':
      G.tut.on = false;
      renderTip();
      break;
    case 'tipon':
      G.tut = G.tut || { on: false, done: {} };
      G.tut.on = !G.tut.on;
      renderTip();
      menuModal();
      break;
    case 'selu': {
      const x = G.units.find((z) => z.id === +arg);
      if (x) {
        select(x);
      }
      render();
      break;
    }
    case 'gift': {
      const ai = civ(+arg),
        g = +parts[2],
        d = dip(0, ai.id);
      if (c.gold >= g && !(d.gf && d.gf[0] > G.turn)) {
        c.gold -= g;
        ai.gold += g;
        d.gf = d.gf || {};
        d.gf[0] = G.turn + Math.round(30 * SM());
        render();
        audience(ai.id, 'main', 'Wir nehmen Euer Geschenk dankend an. Das werden wir nicht vergessen.');
      }
      break;
    }
    case 'aud':
      G.tutDip = 1;
      if (isHuman(+arg)) humanAud(+arg);
      else audience(+arg);
      break;
    case 'passok':
      passOk();
      break;
    case 'hwar':
    case 'hpeace':
    case 'hgift':
      humanAct(a, +arg, +parts[2]);
      save();
      break;
    case 'htrade':
      humanTrade(+arg);
      break;
    case 'hdeal':
      humanDealPropose(
        +arg,
        parts[2] === '-' ? null : parts[2],
        parts[3] === '-' ? null : parts[3],
        +parts[4],
      );
      save();
      break;
    case 'hdyes':
    case 'hdno':
      if (curOffer) hdealAnswer(curOffer, a === 'hdyes');
      closeModal();
      render();
      nextOffer();
      save();
      break;
    case 'hpno': {
      if (curOffer) humanPeaceNo(curOffer);
      closeModal();
      nextOffer();
      break;
    }
    case 'audm':
      audience(+arg, parts[2]);
      break;
    case 'war':
      declareWar(0, +arg);
      G.offers = G.offers.filter((x) => !(x.type === 'war' && (x.to ?? 0) === 0));
      render();
      audience(+arg, 'main', 'Dann sprechen die Waffen! Ihr werdet das bereuen.');
      showNotes();
      break;
    case 'deal': {
      const ai = civ(+arg),
        la = parts[2] === '-' ? null : parts[2],
        lb = parts[3] === '-' ? null : parts[3],
        g = +parts[4];
      const ok = !aiTrade(ai, la, lb, g);
      if (ok) {
        G.deals.push({ a: 0, b: ai.id, la, lb, gpt: g, until: G.turn + Math.round(30 * SM()) });
        hooks.snd('trade');
        log(0, `Handel mit ${ai.name} vereinbart.`);
      }
      render();
      audience(
        ai.id,
        'trade',
        ok ? 'Abgemacht. Unsere Händler machen sich auf den Weg.' : 'Darauf lassen wir uns nicht ein.',
      );
      break;
    }
    case 'peace': {
      const ai = civ(+arg),
        g = +parts[2],
        t = peaceTerms(ai);
      const ok = !t.wait && t.need <= g && c.gold >= g;
      if (ok) {
        c.gold -= g;
        ai.gold += g;
        makePeace(0, ai.id);
      }
      render();
      audience(ai.id, 'main', ok ? 'So sei es. Möge der Frieden halten.' : 'Das genügt uns nicht.');
      showNotes();
      break;
    }
    case 'cede': {
      const ai = civ(+arg),
        ct = G.cities.find((x) => x.id === +parts[2]),
        t = peaceTerms(ai);
      const ok = ct && !t.wait && Math.round((ct.pop * 30 + 60) * SM()) >= t.need;
      if (ok) {
        cede(ct, ai);
        makePeace(0, ai.id);
      }
      render();
      audience(
        ai.id,
        'main',
        ok ? 'Eine weise Entscheidung. Der Frieden ist besiegelt.' : 'Das genügt uns nicht.',
      );
      showNotes();
      break;
    }
    case 'evopt': {
      const o = curOffer;
      if (!o) break;
      const r = resolveOffer(o, +arg);
      render();
      if (o.type === 'ini') audience(o.from, 'ack', r, o);
      else eventResult(o, r);
      showNotes();
      save();
      break;
    }
    case 'offeryes': {
      const o = curOffer;
      if (o && o.type === 'peace' && isHuman(o.from)) {
        if (atWar(0, o.from)) humanPeaceYes(o);
        closeModal();
        render();
        nextOffer();
        save();
        break;
      }
      if (o && o.type === 'peace' && atWar(0, o.from)) {
        makePeace(0, o.from);
        const g = Math.min(o.gold, Math.max(0, civ(o.from).gold));
        civ(o.from).gold -= g;
        c.gold += g;
      }
      render();
      if (o) audience(o.from, 'ack', 'So sei es. Möge der Frieden halten.', o);
      showNotes();
      break;
    }
    case 'res': {
      const pth = resPath(c, arg);
      c.res = pth[0];
      c.q = pth.slice(1);
      if (pth.length > 1) {
        refreshModal();
        topbar();
        $('#main').textContent = mainState()[0];
      } else {
        closeModal();
        render();
      }
      break;
    }
    case 'adopt':
      adopt(c, arg);
      render();
      refreshModal();
      showNotes();
      break;
    case 'ideo':
      c.ideo = arg;
      log(0, `Dein Reich nimmt die Ideologie ${ID.find((d) => d.id === arg).n} an.`);
      render();
      refreshModal();
      break;
    case 'nextcity': {
      // durch die eigenen Städte blättern und die Karte mitführen
      const cs = citiesOf(0).sort((a, b) => a.id - b.id);
      const k = cs.findIndex((x) => x.id === sheet.id);
      const nx = cs[(k + 1) % cs.length];
      G.tutNext = 1;
      if (nx) {
        setSheet({ k: 'city', id: nx.id });
        center(nx.i);
        render();
      }
      break;
    }
    case 'pick': {
      const u = G.units.find((x) => x.id === +arg);
      G.tutStack = 1;
      if (u) {
        select(u);
        render();
      }
      break;
    }
    case 'close':
      select(null);
      setSheet({ k: 'none' });
      render();
      break;
    case 'found':
      if (sel && !canFound(sel)) {
        setUndo([]);
        hooks.snd('found');
        const ct = found(sel);
        select(null);
        setSheet({ k: 'city', id: ct.id });
        render();
        showNotes();
      }
      break;
    case 'fort':
      if (sel && UN[sel.type].naval) break;
      if (sel) {
        sel.fort = !sel.fort;
        sel.goto = null;
        const n = nextUnits();
        select(n.find((u) => u !== sel) || sel);
        if (sel) center(sel.i);
        render();
      }
      break;
    case 'skip':
      if (sel) {
        sel.skip = G.turn;
        const n = nextUnits();
        select(n[0] || null);
        if (sel) center(sel.i);
        render();
      }
      break;
    case 'sleep':
      if (sel) {
        sel.sleep = !sel.sleep;
        sel.goto = null;
        if (sel.sleep) {
          const n = nextUnits();
          select(n[0] || null);
          if (sel) center(sel.i);
        }
        render();
      }
      break;
    case 'autowork':
      if (sel) {
        sel.auto = !sel.auto;
        sel.sleep = false;
        setUndo([]);
        if (sel.auto) {
          autoWork(sel);
          visible();
          const n = nextUnits();
          select(n[0] || null);
          if (sel) center(sel.i);
        } else sel.wtgt = null;
        render();
      }
      break;
    case 'troute':
      if (sel) routeModal(sel);
      break;
    case 'trset':
      if (sel && routeSet(sel, +arg)) {
        closeModal();
        toast(`Handelsweg eingerichtet – der Händler pendelt jetzt von selbst.`, 'good');
        const n = nextUnits();
        select(n[0] || null);
        render();
        save();
      }
      break;
    case 'trstop':
      if (sel) {
        routeStop(sel);
        render();
        save();
      }
      break;
    case 'spyact':
      if (sel) {
        const u = sel;
        spyDo(u, arg);
        if (!G.units.includes(u) || u.in == null) select(null);
        render();
        save();
      }
      break;
    case 'spyleave':
      if (sel) {
        spyLeave(sel);
        select(sel);
        render();
        save();
      }
      break;
    case 'spyguard':
      if (sel) {
        sel.guard = !sel.guard;
        if (sel.guard) {
          const n = nextUnits();
          select(n[0] || null);
        }
        render();
        save();
      }
      break;
    case 'explore':
      if (sel) {
        sel.auto = !sel.auto;
        if (sel.auto) {
          explore(sel);
          visible();
        }
        const n = nextUnits();
        select(n[0] || null);
        render();
      }
      break;
    case 'cancelgo':
      if (sel) {
        sel.goto = null;
        render();
      }
      break;
    case 'disband':
      // erst nachfragen: eine aufgelöste Einheit ist verloren
      if (sel) {
        setModalKind('disband');
        openModal(
          'Einheit auflösen?',
          `<p class="sub">${UN[sel.type].n}${sel.vet ? ' (' + (sel.vet > 1 ? 'Elite' : 'Veteran') + ')' : ''} wird aufgelöst und ist dann verloren. Das lässt sich nicht rückgängig machen.</p><div class="acts"><button class="btn bad" data-act="disbandok" style="flex:1">Auflösen</button><button class="btn" data-act="mclose" style="flex:1">Behalten</button></div>`,
        );
      }
      break;
    case 'disbandok':
      closeModal();
      if (sel && G.units.includes(sel)) {
        setUndo(undo.filter((x) => x.u !== sel));
        removeUnit(sel);
        render();
      }
      break;
    case 'people':
      peopleModal(false);
      break;
    case 'undo': {
      const s0 = undo.pop();
      setUndo([]);
      if (s0 && G.units.includes(s0.u) && room(s0.i, 0, s0.u)) {
        Object.assign(s0.u, {
          i: s0.i,
          mp: s0.mp,
          fort: s0.fort,
          goto: s0.goto,
          auto: s0.auto,
          work: s0.work,
          sleep: s0.sleep,
        });
        if (s0.seen) G.seen = s0.seen;
        select(s0.u);
        center(s0.u.i);
      }
      render();
      break;
    }
    case 'imp':
      if (sel && UN[sel.type].wk) {
        const ti = impTarget(sel);
        if (ti >= 0 && !impWhy(sel, ti)) {
          setUndo([]);
          sel.work = { k: 'imp', i: ti, left: 3 };
          sel.mp = 0;
          sel.goto = null;
          const n = nextUnits();
          select(n[0] || null);
          if (sel) center(sel.i);
          render();
        }
      }
      break;
    case 'road':
      if (sel && UN[sel.type].wk && !G.tiles[sel.i].road && !cityAt(sel.i)) {
        setUndo([]);
        sel.work = { k: 'road', i: sel.i, left: roadTurns(sel.i, sel.civ) };
        sel.mp = 0;
        sel.goto = null;
        const n = nextUnits();
        select(n[0] || null);
        if (sel) center(sel.i);
        render();
      }
      break;
    case 'cancelwork':
      if (sel) {
        sel.work = null;
        render();
      }
      break;
    case 'upgrade':
      if (sel) {
        setUndo([]);
        doUp(sel);
        render();
      }
      break;
    case 'viewcity': {
      const ct = G.cities.find((x) => x.id === +arg);
      closeModal();
      if (ct) {
        select(null);
        setSheet({ k: 'city', id: ct.id });
        center(ct.i);
        render();
        notes.push(
          ct.ocap
            ? 'Ehemalige Hauptstädte können nicht niedergebrannt werden.'
            : 'Niederbrennen kannst du jederzeit unten im Stadtmenü.',
        );
        showNotes();
      }
      break;
    }
    case 'razeask': {
      const ct = G.cities.find((x) => x.id === +arg);
      if (ct) razeAsk(ct, false);
      break;
    }
    case 'raze': {
      const ct = G.cities.find((x) => x.id === +arg);
      if (ct && ct.civ === 0 && !ct.ocap) {
        raze(ct);
        closeModal();
        render();
        showNotes();
        if (lastStanding()) winFor(0, 'Alle Rivalen sind besiegt. Eroberungssieg!', 'herrschaft');
        achCheck();
      }
      break;
    }
    case 'opencity': {
      const ct = sel && cityAt(sel.i);
      if (ct) {
        select(null);
        setSheet({ k: 'city', id: ct.id });
        render();
      }
      break;
    }
    case 'doatk':
      if (sel && sheet.k === 'atk') {
        setUndo([]);
        const u = sel;
        moveUnit(u, sheet.i, true);
        setSheet({ k: 'none' });
        if (G.units.includes(u)) select(u);
        else select(null);
        render();
        showNotes();
        if (lastStanding()) winFor(0, 'Alle Rivalen sind besiegt. Eroberungssieg!', 'herrschaft');
        achCheck();
      }
      break;
    case 'build': {
      const ct = G.cities.find((x) => x.id === sheet.id);
      if (ct) {
        ct.build = arg;
        if (ct.q) ct.q = ct.q.filter((b) => b !== arg || UN[b]);
        render();
      }
      break;
    }
    case 'qadd': {
      // Auftrag vormerken; ist gerade nichts im Bau, wird er sofort begonnen
      const ct = G.cities.find((x) => x.id === sheet.id);
      if (ct) {
        if (!ct.build) ct.build = arg;
        else (ct.q = ct.q || []).push(arg);
        hooks.snd('click');
        render();
      }
      break;
    }
    case 'qup':
    case 'qdown': {
      // Reihenfolge der Bauliste ändern; ganz nach oben = sofort bauen
      const ct = G.cities.find((x) => x.id === sheet.id);
      const j = +arg;
      if (ct && ct.q && ct.q[j] != null) {
        if (a === 'qup' && j === 0) {
          const cur = ct.build;
          ct.build = ct.q.shift();
          if (cur) ct.q.unshift(cur);
        } else {
          const k = a === 'qup' ? j - 1 : j + 1;
          if (k >= 0 && k < ct.q.length) [ct.q[j], ct.q[k]] = [ct.q[k], ct.q[j]];
        }
        render();
      }
      break;
    }
    case 'qdel': {
      const ct = G.cities.find((x) => x.id === sheet.id);
      if (ct && ct.q) {
        ct.q.splice(+arg, 1);
        render();
      }
      break;
    }
    case 'cauto': {
      const ct = G.cities.find((x) => x.id === sheet.id);
      if (ct) {
        setAuto(ct, !ct.auto);
        hooks.snd('click');
        render();
      }
      break;
    }
    case 'focus': {
      const ct = G.cities.find((x) => x.id === sheet.id);
      if (ct) {
        ct.focus = arg;
        render();
      }
      break;
    }
    case 'buy': {
      const ct = G.cities.find((x) => x.id === sheet.id);
      if (ct && canBuy(ct)) {
        const bc = buyCost(ct);
        if (c.gold >= bc) {
          c.gold -= bc;
          ct.prodP = Math.max(ct.prodP, itemCost(ct.build));
          log(0, `${itemName(ct.build)} in ${ct.name} gekauft – fertig zur nächsten Runde.`);
          render();
        }
      }
      break;
    }
  }
});
new ResizeObserver(() => {
  resize();
  if (G) {
    clampView();
    draw();
  }
}).observe(cv);
hooks.unitRemoved = (u) => {
  if (sel === u) {
    setSel(null);
    if (sheet.k === 'unit' || sheet.k === 'atk') setSheet({ k: 'none' });
  }
};
hooks.snd = snd;
hooks.anim = anim;
hooks.captured = (ct) => setTimeout(() => razeAsk(ct, true), 0);
hooks.gameOver = showGameOver;
hooks.cityRemoved = (ct) => {
  if (sheet.k === 'city' && sheet.id === ct.id) setSheet({ k: 'none' });
};
window.__E = {
  get G() {
    return G;
  },
  endTurn,
  newGame,
  tap,
  P,
  winProb,
  get sel() {
    return sel;
  },
  render,
  declareWar,
  attitude,
  meetCheck,
  dip,
  nextOffer,
};
// Musik: Titelstück im Hauptmenü, im Spiel Stücke je Zeitalter
function muteIcon() {
  const on = musicVol() > 0;
  $('#muteBtn').textContent = on ? '🔊' : '🔇';
  $('#muteBtn').setAttribute('aria-label', on ? 'Musik aus' : 'Musik an');
}
try {
  const v = localStorage.getItem('epochen-music');
  if (v !== null) setMusicVol(+v);
} catch (e) {}
muteIcon();
const musState = () => {
  if (!G) return { era: 0, war: false };
  const c = P();
  return {
    era: c.techs.settle ? Math.max(0, ...Object.keys(c.techs).map((k) => (TD[k] ? TD[k].era : 0))) : -1,
    war: G.civs.some((x) => x.id !== 0 && x.alive && atWar(0, x.id)),
  };
};
setMusicState(musState);
window.__E.musState = musState;
window.__E.toast = toast;
window.__E.select = select;
window.__E.view = view;
window.__E.center = center;
const unlock = () => musicUnlock();
document.addEventListener('pointerdown', unlock, { capture: true });
document.addEventListener('keydown', unlock, { capture: true });
const vis = () => musicHidden(document.visibilityState === 'hidden');
document.addEventListener('visibilitychange', vis);
window.addEventListener('pagehide', () => musicHidden(true));
window.addEventListener('pageshow', vis);
const syncMode = () => musicMode($('#start').hidden ? 'game' : 'title');
syncMode();
new MutationObserver(syncMode).observe($('#start'), { attributes: true, attributeFilter: ['hidden'] });
// Web-App, Sicherungsordner, Versionsnummer
$('#verTxt').textContent = 'Version ' + __APP_VERSION__;
initPwa({
  // läuft gerade eine Partie? Dann wird ein Update erst eingespielt, wenn die App im Hintergrund ist
  inGame: () => $('#start').hidden && !!(G && G.tiles && !G.over),
  save: async () => {
    await saveNow();
    return G.gid;
  },
});
afterUpdate((id) => slotLoad(id));
initFolder();
// Jeder gespeicherte Spielstand geht auch in den Sicherungsordner (falls gewählt)
setOnSaveFail(() =>
  toast(
    'Speichern fehlgeschlagen: Der Speicher ist voll. Lösche alte Spielstände oder sichere das Spiel als Datei (Menü → Sicherung).',
    'bad',
  ),
);
setOnSaved((gid, meta, data) =>
  backupGame(gid, meta, data, () => toast('Sicherungsordner: Zugriff erneuern unter Menü → Sicherung.')),
);
// Langer Druck auf „Runde beenden“: Runden durchspielen, bis etwas passiert
let longFired = false,
  longT = null;
$('#main').addEventListener('pointerdown', () => {
  longFired = false;
  if (!G || mainState()[1] !== 'end') return;
  clearTimeout(longT);
  longT = setTimeout(() => {
    longFired = true;
    if (navigator.vibrate) navigator.vibrate(20);
    skipTurns();
  }, 550);
});
for (const ev of ['pointerup', 'pointerleave', 'pointercancel'])
  $('#main').addEventListener(ev, () => clearTimeout(longT));
$('#main').addEventListener('contextmenu', (e) => e.preventDefault());
