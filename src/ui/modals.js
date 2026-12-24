// Fenster: Technik, Politik, Legende, Menü, Spielende.
import { RICON, ySvg } from '../render/icons.js';
import { WPIC } from '../render/wonderPics.js';
import { achCount, achHtml } from './achieve.js';
import { MAPSIZE, MAPTYPE } from '../map.js';
import pkg from '../../package.json';
import rubikLic from '@fontsource/rubik/LICENSE?raw';
import pixLic from '@fontsource/pixelify-sans/LICENSE?raw';
import { VIC, VICS, capNeed, capitals, cultGoal, cultOf, vicOn, wondersOf } from '../rules/events.js';
import { musicVol, snd, sndOn, sndVolume } from '../audio.js';
import { UICON } from '../render/unitIcons.js';
import { leaderPic } from '../render/leaderPics.js';
import { leadOf } from '../render/leader.js';
import {
  BU,
  DIFF,
  ERAS,
  eraName,
  ICON,
  ICONF,
  ID,
  IMP,
  MOTTO,
  PEOPLES,
  PT,
  RES,
  SPEED,
  TD,
  TE,
  TER,
  UN,
  UNL,
  WIMG,
} from '../data.js';

// Freischaltungen einer Technologie für dieses Reich: Spezialeinheit/-gebäude des Volkes
// ersetzen ihren Grundtyp und werden mit ★ markiert
function unlocks(id, c) {
  const p = PEOPLES[c.people];
  let list = UNL[id].slice();
  if (p && p.uq) {
    const d = UN[p.uq] || BU[p.uq];
    if (d.repl) {
      const base = (UN[d.repl] || BU[d.repl]).n;
      list = list.filter((n) => n !== base);
    }
    if ((d.t || null) === id)
      list.unshift(`★ ${d.n}${d.repl ? ' (statt ' + (UN[d.repl] || BU[d.repl]).n + ')' : ''}`);
  }
  return list.join(', ');
}
import { center, fitView, resize } from '../render/canvas.js';
import { met } from '../rules/diplomacy.js';
import { bldMaint, cityY, fx, happy, launchTurns, mods, resVis, score, totals } from '../rules/economy.js';
import { canRes, polCost, polOpen, preTxt, resPath, techCost } from '../rules/tech.js';
import { deleteSlot, listSlots, loadSlot, migrate, newGid, save, saveNow } from '../save.js';
import {
  chooseFolder,
  folderState,
  forgetFolder,
  listFolder,
  readFolderFile,
  renewFolder,
} from './backup.js';
import { G, P, SM, citiesOf, civ, hooks, logMine, setG, unitsOf } from '../state.js';
import { audience, dipModal } from './audience.js';
import { passScreen } from './hotseat.js';
import { nextUnits, render, select, toast } from './hud.js';
import { aud, dl, modalKind, setModalKind, setUndo, undo } from './uistate.js';
import { $, esc, fmt } from '../util.js';

export function razeAsk(ct, fresh) {
  setModalKind('raze');
  const bl = Object.keys(ct.blds).filter((k) => BU[k] && !Object.keys(ct.blds).some((x) => BU[x].repl === k)),
    ws = bl.filter((k) => BU[k].w),
    nb = bl.filter((k) => !BU[k].w),
    y = cityY(ct),
    res = [
      ...new Set(
        G.tiles
          .filter((T) => T.oc === ct.id && T.r && resVis(T.r, 0) && (RES[T.r].lux || RES[T.r].strat))
          .map((T) => RES[T.r].n),
      ),
    ];
  openModal(
    fresh ? 'Stadt erobert' : 'Stadt niederbrennen?',
    `<p class="sub" style="color:var(--ink);font-size:16px">${fresh ? `Du hast <b>${esc(ct.name)}</b> erobert.` : `<b>${esc(ct.name)}</b> wurde von ${esc(civ(ct.founder).name)} gegründet.`} Willst du sie behalten oder niederbrennen?</p>
<div class="yl"><div><b>${ct.pop}</b>Einwohner</div><div><b>${y.f.toFixed(0)}</b>${ySvg('f')}</div><div><b>${y.p.toFixed(0)}</b>${ySvg('p')}</div><div><b>${y.g.toFixed(0)}</b>${ySvg('g')}</div><div><b>${y.sci.toFixed(0)}</b>${ySvg('s')}</div></div>
${ws.length ? `<h3>Weltwunder in dieser Stadt</h3><div class="lgg">${ws.map((k) => `<div class="lgi"><svg viewBox="0 0 44 44" aria-hidden="true"><g transform="translate(0 9.5) scale(.3667)">${WIMG[k]}</g></svg><div><b>${BU[k].n}</b><small>${BU[k].d}</small></div></div>`).join('')}</div><p class="warn">Brennst du die Stadt nieder, ${ws.length > 1 ? 'sind diese Weltwunder' : 'ist dieses Weltwunder'} für immer verloren – niemand kann ${ws.length > 1 ? 'sie' : 'es'} neu bauen.</p>` : ''}
<h4>Gebäude</h4>${nb.length ? `<div class="tags">${nb.map((k) => `<span>${BU[k].n}</span>`).join('')}</div>` : '<p class="hint">Keine Gebäude.</p>'}
${res.length ? `<h4>Ressourcen im Gebiet</h4><div class="tags">${res.map((n) => `<span>${n}</span>`).join('')}</div>` : ''}
<p class="sub">Niederbrennen löscht die Stadt mit allen Einwohnern und Gebäuden; ihr Gebiet wird wieder frei. Du verlierst die Erträge, sparst aber 2 Unzufriedenheit für die Stadt und 1 je Einwohner.</p><div class="acts"><button class="btn pri" data-act="mclose">Behalten</button><button class="btn" data-act="viewcity:${ct.id}">Stadt genauer ansehen</button><button class="btn" data-act="raze:${ct.id}">Niederbrennen</button></div>`,
  );
}
export function wImg(k, w) {
  if (WPIC[k])
    return `<img src="${WPIC[k]}" alt="${BU[k].n}" style="display:block;width:100%;max-width:${Math.max(w, 480)}px;aspect-ratio:16/9;object-fit:cover;border-radius:10px;margin:0 auto">`;
  return `<svg viewBox="0 0 120 70" width="${w}" aria-hidden="true" style="border-radius:8px;display:block;margin:0 auto">${WIMG[k] || ''}</svg>`;
}
export function legendModal() {
  setModalKind('leg');
  const H_ = (c, ex = '') =>
      `<polygon points="22,3 38.5,12.5 38.5,31.5 22,41 5.5,31.5 5.5,12.5" fill="${c}"/>${ex}`,
    rs = (k, imp) => {
      const r = RES[k],
        sh = `<circle cx="22" cy="22" r="11" fill="${r.c}" stroke="${r.lux ? '#ffe08a' : r.strat ? '#fff' : 'rgba(0,0,0,.6)'}" stroke-width="${r.lux || r.strat ? 2.2 : 1.5}"/>`;
      return (
        sh +
        (imp ? `<rect x="13" y="36" width="18" height="3" fill="#fff"/>` : '') +
        `<path d="${RICON[k]}" transform="translate(14.5 14.5) scale(.625)" fill="${r.strat && k !== 'horses' ? '#fff' : '#111'}"/>`
      );
    };
  const un = (k) =>
    `<circle cx="22" cy="22" r="16" fill="#3aa0ff" stroke="#0a1b20" stroke-width="2"/><g transform="translate(6 6) scale(.32)"><path d="${UICON[k]}" fill="#fff"/></g>`;
  const it = (svg, n, d) =>
      `<div class="lgi"><svg viewBox="0 0 44 44" aria-hidden="true">${svg}</svg><div><b>${n}</b><small>${d}</small></div></div>`,
    sec = (t, a) => `<h3>${t}</h3><div class="lgg">${a.join('')}</div>`;
  let h = sec(
    'Ressourcen',
    Object.keys(RES)
      .map((k) => {
        const r = RES[k],
          m = IMP[k];
        return it(
          rs(k),
          r.n,
          [
            r.lux
              ? 'Luxusgut: +2 Zufriedenheit, ausgebaut +4'
              : r.strat
                ? 'Strategisch: ' + r.u + (r.rev ? ' · sichtbar ab ' + TD[r.rev].n : '')
                : '',
            [
              r.f ? '+' + r.f + ' Nahrung' : '',
              r.p ? '+' + r.p + ' Produktion' : '',
              r.g ? '+' + r.g + ' Gold' : '',
            ]
              .filter(Boolean)
              .join(', '),
            m ? m.n + ': ' + m.d : '',
          ]
            .filter(Boolean)
            .join(' · '),
        );
      })
      .concat([it(rs('wine', 1), 'Ausgebaut', 'Weißer Strich: Ausbau eines Arbeiters fertig')]),
  );
  h += sec(
    'Gelände',
    Object.keys(TER)
      .map((k) => {
        const t = TER[k];
        return it(
          H_(t.c),
          t.n,
          `${t.f} Nahrung, ${t.p} Produktion, ${t.g} Gold${k === 'water' ? ' · nur für Schiffe' : ' · Bewegung ' + t.mv}${t.def ? ' · Verteidigung +' + t.def * 100 + ' %' : ''}`,
        );
      })
      .concat([
        it(
          H_(
            '#6aa84f',
            '<line x1="5" y1="22" x2="39" y2="22" stroke="#5e4027" stroke-width="6" stroke-linecap="round"/><line x1="5" y1="22" x2="39" y2="22" stroke="#c39a64" stroke-width="2.2" stroke-linecap="round"/>',
          ),
          'Straße',
          'Bewegung ⅓ zwischen Straßenfeldern, +1 Gold auf Grasland, Ebene, Wüste',
        ),
        it(
          H_(
            '#6aa84f',
            '<g transform="translate(22 30) scale(1.2)" fill="#e3d5ad" stroke="#3b2f1e" stroke-width="1.1" stroke-linejoin="round"><rect x="-9" y="-2.5" width="18" height="3"/><rect x="-7" y="-14" width="4" height="11.5"/><path d="M3 -2.5 V-9 L5 -7.5 L7 -10 V-2.5 Z"/><rect x="-9.5" y="-17" width="10" height="3"/></g>',
          ),
          'Ruine',
          'Betritt sie mit einer Einheit: Gold, Wissen, Krieger, eine Karte – oder ein Hinterhalt',
        ),
      ]),
  );
  h += sec('Karte', [
    it(
      '<rect x="8" y="10" width="28" height="22" rx="5" fill="#3aa0ff" stroke="#0a1b20" stroke-width="2"/><text x="22" y="26" text-anchor="middle" font-size="14" font-weight="700" fill="#fff" font-family="Rubik,sans-serif">3</text>',
      'Stadt',
      'Zahl = Einwohner, ★ = Hauptstadt, heller Rahmen = Stadtmauer',
    ),
    it(
      '<rect x="10" y="12" width="28" height="22" rx="5" fill="#3aa0ff" stroke="#0a1b20" stroke-width="2"/><polygon points="4,24 12,6 20,24" fill="#ffd54a" stroke="#3a2a00" stroke-width="1.5"/>',
      'Weltwunder',
      'Goldenes Dreieck an der Stadt',
    ),
    it(
      H_(
        '#6aa84f',
        '<polygon points="22,7 35,14.5 35,29.5 22,37 9,29.5 9,14.5" fill="rgba(255,213,74,.2)" stroke="#ffd54a" stroke-width="2.5" stroke-dasharray="5 3"/><text x="22" y="26" text-anchor="middle" font-size="12" fill="#ffd54a" font-family="Rubik,sans-serif">★1</text>',
      ),
      'Stadtplatz-Vorschlag',
      'Beim Siedler: beste Plätze in der Nähe',
    ),
    it(
      H_(
        '#6aa84f',
        '<polygon points="22,7 35,14.5 35,29.5 22,37 9,29.5 9,14.5" fill="none" stroke="#ff4d4d" stroke-width="3"/><rect x="9" y="2" width="26" height="13" rx="6" fill="#2f8f52"/><text x="22" y="12" text-anchor="middle" font-size="9" font-weight="700" fill="#fff" font-family="Rubik,sans-serif">73 %</text>',
      ),
      'Angriffsziel',
      'Siegchance: grün ab 70 %, gelb ab 40 %',
    ),
    it(
      H_(
        '#6aa84f',
        '<polygon points="5.5,12.5 22,3 38.5,12.5 38.5,31.5 22,41 5.5,31.5" fill="rgba(4,12,15,.45)"/>',
      ),
      'Nebel',
      'Bekannt, aber gerade nicht im Blick',
    ),
    it(
      un('galley') +
        '<circle cx="8" cy="9" r="6" fill="#ffd54a"/><text x="8" y="12" text-anchor="middle" font-size="9" font-weight="700" fill="#1b0b06" font-family="Rubik,sans-serif">2</text>',
      'Ladung',
      'Gelbe Zahl: Einheiten an Bord',
    ),
    it(
      un('worker') +
        '<text x="38" y="10" text-anchor="middle" font-size="10" font-weight="700" fill="#fff" font-family="Rubik,sans-serif">A</text>',
      'A / zz',
      'Automatik an / Einheit schläft',
    ),
  ]);
  h += sec(
    'Einheiten',
    Object.keys(UN).map((k) => {
      const d = UN[k];
      return it(
        un(k),
        d.n,
        [
          d.s ? 'Stärke ' + d.s : 'zivil',
          'Bewegung ' + d.mv,
          d.t ? TD[d.t].n : 'ab Start',
          d.needs ? 'braucht ' + RES[d.needs].n : '',
          d.gp ? 'Schießpulver' : '',
          d.siege ? '×2 gegen Städte' : '',
          d.cargo ? 'trägt ' + d.cargo : '',
        ]
          .filter(Boolean)
          .join(' · '),
      );
    }),
  );
  h += sec(
    'Weltwunder',
    Object.keys(BU)
      .filter((k) => BU[k].w)
      .map((k) => {
        const w = (G.wonders || {})[k],
          ct = w != null && G.cities.find((x) => x.id === w);
        return it(
          `<g transform="translate(0 9.5) scale(.3667)">${WIMG[k]}</g>`,
          BU[k].n,
          `${BU[k].d} · ${TD[BU[k].t].n}${w != null ? ' · gebaut' + (ct && (ct.civ === 0 || met(0, ct.civ)) ? ' von ' + civ(ct.civ).name : '') : ''}`,
        );
      }),
  );
  openModal('Legende', h);
}
export function showGameOver(win, msg) {
  snd(win ? 'win' : 'lose');
  save();
  render();
  const p = P();
  openModal(
    win ? 'Sieg!' : 'Niederlage',
    `<p class="sub" style="font-size:17px;color:var(--ink)">${msg}</p><p class="sub">Runde ${G.turn} · Punkte: ${score(p)}</p><div class="acts"><button class="btn pri" data-act="startscr">Neues Spiel</button><button class="btn" data-act="mclose">Karte ansehen</button></div>`,
  );
}
export function openModal(t, h) {
  $('#mt').textContent = t;
  $('#mbody').innerHTML = h;
  $('#modal').hidden = false;
  $('#mbody').scrollTop = 0;
}
export function closeModal() {
  $('#modal').hidden = true;
  setModalKind(null);
}
export function techModal() {
  setModalKind('tech');
  const c = P(),
    t = totals(c),
    q = c.q || [],
    goal = q.length ? q[q.length - 1] : c.res;
  let h = `<p class="sub">${fmt(t.s)} Wissenschaft pro Runde${c.resP && !c.res ? ' · ' + fmt(c.resP) + ' angespart' : ''}. Tippe eine Technologie an – auch eine gesperrte: Dann werden alle Vorstufen automatisch nacheinander erforscht.${goal ? ` Ziel: <b style="color:var(--ink)">${TD[goal].n}</b>` : ''}</p>`;
  for (let e = -1; e < 5; e++) {
    h += `<h3>${eraName(e)}</h3><div class="grid">`;
    for (const T of TE.filter((x) => x[2] === e)) {
      const id = T[0],
        cost = techCost(id, c),
        st = c.techs[id]
          ? 'done'
          : c.res === id
            ? 'cur'
            : q.includes(id)
              ? 'q'
              : canRes(c, id)
                ? 'av'
                : 'lock';
      const turns = Math.max(
        1,
        Math.ceil(Math.max(0, cost - (c.res === id || !c.res ? c.resP : 0)) / Math.max(0.1, t.s)),
      );
      const meta =
        st === 'done'
          ? 'erforscht'
          : st === 'cur'
            ? `${cost} · ${turns} R · wird erforscht`
            : st === 'q'
              ? `Warteschlange Platz ${q.indexOf(id) + 1}`
              : st === 'av'
                ? `${cost} · ${turns} R`
                : `benötigt ${preTxt(c, id)} · ${resPath(c, id).length} Schritte`;
      h += `<button class="card ${st}" data-act="res:${id}" ${st === 'done' ? 'disabled' : ''}><b>${T[1]}</b><small>${unlocks(id, c) || 'Voraussetzung für weitere Technologien'}</small><span class="meta">${meta}</span>${st === 'cur' ? `<div class="bar"><i style="width:${Math.min(100, (c.resP / cost) * 100)}%"></i></div>` : ''}</button>`;
    }
    h += '</div>';
  }
  openModal('Technologien', h);
}
export function polModal() {
  setModalKind('pol');
  const c = P(),
    cost = polCost(c),
    t = totals(c);
  let h = `<p class="sub">Kultur ${fmt(c.cult)} von ${cost} für die nächste Politik · +${fmt(t.k)} pro Runde. Jeder Baum beginnt mit seiner Eröffnung; wer alle vier nimmt, erhält den Abschlussbonus. Jede Politik und jede weitere Stadt verteuert die nächste.</p>`;
  const chip = (p) => {
    const took = !!c.pol[p[0]],
      open = polOpen(c, p[0]),
      can = open && c.cult >= cost;
    return `<button class="pol ${took ? 'took' : can ? 'can' : ''}" data-act="adopt:${p[0]}" ${can ? '' : 'disabled'}><b>${p[1]}</b><small>${p[3]}</small></button>`;
  };
  for (const tr of PT) {
    const lock = tr.req && !c.techs[tr.req];
    h += `<div class="tree"><header><b>${tr.n}</b><small>${lock ? 'benötigt ' + TD[tr.req].n : tr.d}</small></header><div class="pols">${tr.ps.map(chip).join('')}</div><div class="fin ${c.fin[tr.id] ? 'on' : ''}">Abschluss: ${tr.fin[1]}${c.fin[tr.id] ? ' ✓' : ''}</div></div>`;
  }
  h += `<h3>Ideologie</h3>`;
  if (!c.techs.industry)
    h += `<p class="sub">Wird mit der Industrialisierung verfügbar. Rivalen mit einer anderen Ideologie kosten dich dann je 2 Zufriedenheit.</p>`;
  else if (!c.ideo) {
    h += `<p class="sub">Wähle einmalig eine Ideologie. Ihre Grundsätze kosten Kultur wie Politiken.</p><div class="grid">${ID.map(
      (d) => {
        const who = G.civs.filter((o) => o.ideo === d.id && o.alive).map((o) => o.name);
        return `<div class="card"><b>${d.n}</b><small>${d.d}</small><small>${d.ts.map((p) => p[1]).join(' · ')}</small>${who.length ? `<span class="meta">gewählt von ${who.join(', ')}</span>` : ''}<button class="btn pri" data-act="ideo:${d.id}" style="margin-top:6px">Annehmen</button></div>`;
      },
    ).join('')}</div>`;
  } else {
    const d = ID.find((x) => x.id === c.ideo);
    const riv = G.civs
      .filter((o) => o.alive && !o.rebel && o.id !== 0 && o.ideo && o.ideo !== c.ideo)
      .map((o) => o.name);
    h += `<div class="tree"><header><b>${d.n}</b><small>${riv.length ? 'Druck durch ' + riv.join(', ') + ': −' + riv.length * 2 + ' Zufriedenheit' : 'Kein ideologischer Druck'}</small></header><div class="pols">${d.ts.map(chip).join('')}</div></div>`;
  }
  openModal('Politik', h);
}
export function hapModal() {
  setModalKind('hap');
  const c = P(),
    hp = happy(c),
    m = mods(hp.v),
    e = fx(c);
  const ch =
    hp.v <= -10 ? Math.round(Math.min(0.6, 0.2 + 0.03 * (-hp.v - 10)) * (1 - (e.rebel || 0) / 100) * 100) : 0;
  openModal(
    'Zufriedenheit',
    `<p class="sub">Die Zufriedenheit gilt für das ganze Reich. Aktuell: <b style="color:var(--ink)">${hp.v > 0 ? '+' : ''}${hp.v} – ${m.t}</b>${ch ? ` · Rebellengefahr ${ch} % pro Runde` : ''}</p>
<div class="tier"><div class="${m.k === 0 ? 'on good' : ''}"><b>0 und mehr</b>Normales Wachstum und volle Produktion.</div><div class="${m.k === 1 ? 'on warn' : ''}"><b>−1 bis −9</b>Wachstum ×0,5, Produktion ×0,85.</div><div class="${m.k === 2 ? 'on bad' : ''}"><b>−10 und weniger</b>Kein Wachstum, Produktion ×0,67, keine Siedler, Rebellen.</div></div>
<table class="hp">${hp.items.map(([n, v]) => `<tr><td>${n}</td><td style="color:${v > 0 ? 'var(--good)' : 'var(--bad)'}">${v > 0 ? '+' : ''}${v}</td></tr>`).join('')}<tr><td><b>Summe</b></td><td>${hp.v}</td></tr></table>
<p class="sub">Mehr Zufriedenheit: Tempel (Mystik), Kolosseum (Bauwesen), Stadion, Luxusgüter im eigenen Gebiet (Abzeichen mit goldenem Rand auf der Karte, jede Sorte +2, mit Ausbau durch einen Arbeiter +4) und Politiken wie Legalismus, Meritokratie oder Frömmigkeit.</p>`,
  );
}
export function logModal() {
  setModalKind('log');
  openModal(
    'Chronik',
    `<ul class="logl">${G.log
      .filter(logMine)
      .slice(0, 80)
      .map((l) => `<li><small>R ${l.t}</small>${l.m}</li>`)
      .join('')}</ul>`,
  );
}
// Spielhilfe: kurze Erklärung der wichtigsten Regeln (früher auf dem Startbildschirm)
export function helpModal() {
  setModalKind('help');
  openModal(
    'Spielhilfe',
    `<ul class="help"><li>Tippe eine Einheit an, dann ein helles Feld zum Ziehen. Rote Ringe zeigen mögliche Angriffe.</li><li>Bis zu <b>fünf eigene Einheiten</b> können auf einem Feld stehen. Mehrmals tippen schaltet durch den Stapel; bei einem Angriff verteidigt die stärkste Einheit.</li><li><b>Zufriedenheit</b> gilt für das ganze Reich. Jede Stadt und jeder Einwohner kostet welche; Tempel, Kolosseen, Luxusgüter und Politiken bringen sie zurück. Ein Luxusgut bringt +2, ausgebaut +4.</li><li>Unter 0 wachsen und produzieren deine Städte langsamer. Ab −10 herrscht Aufruhr: kein Wachstum, keine Siedler – und Rebellen erheben sich.</li><li><b>Kultur</b> schaltet Sozialpolitiken frei. Ab der Industrialisierung wählst du eine <b>Ideologie</b>: Freiheit, Ordnung oder Autokratie.</li><li>Goldene Sterne zeigen gute Stadtplätze, Prozentzahlen über Gegnern deine Siegchance. Arbeiter bauen Straßen und bauen Ressourcen aus (z. B. Feld auf Weizen, Bergwerk auf Gold), Einheiten lassen sich im eigenen Gebiet gegen Gold aufrüsten.</li><li><b>Diplomatie:</b> Ihr startet im Frieden. Krieg muss erklärt werden. Die Stimmung der anderen Reiche, Handel mit Luxusgütern und Friedensverhandlungen findest du unter Diplomatie.</li><li><b>Weltwunder</b> gibt es nur einmal auf der Welt. <b>Schiffe</b> bringen Einheiten über das Meer: Galeeren nur an der Küste (höchstens ein Wasserfeld vom Land entfernt), ab der Kogge (Navigation) auch übers offene Meer. <b>Pferde, Kohle und Öl</b> braucht man für Reiter, Fabriken und Panzer.</li><li><b>Bauliste:</b> In der Stadt mit <b>＋</b> mehrere Aufträge vormerken – sie werden nacheinander gebaut. <b>Runden durchspielen:</b> „Runde beenden“ lange drücken – das Spiel läuft weiter, bis etwas Wichtiges passiert.</li><li>Fünf Wege zum Sieg: <b>Herrschaft</b> über die alten Hauptstädte, <b>Kultur</b>, <b>Weltwunder</b>, das <b>Raumschiff</b> (mit Startvorbereitung, die Rivalen durch Eroberung oder Sabotage verhindern können) oder nach dem Rundenlimit die <b>Punkte</b> – siehe Menü → Siegbedingungen.</li><li><b>Ereignisse</b> verlangen ab und zu eine Entscheidung. <b>Ruinen</b> auf der Karte bergen Schätze, Wissen oder Krieger – manchmal auch einen Hinterhalt. Die anderen <b>Herrscher</b> melden sich mit Forderungen, Bitten und Angeboten; jeder hat ein eigenes Wesen (siehe Diplomatie).</li><li><b>Krieg:</b> Siegreiche Einheiten werden <b>Veteranen</b> (★, +20 %), ab vier Siegen <b>Elite</b> (★★, +40 %); eine Militärakademie bildet gleich Veteranen aus. Steht ein Feind direkt neben einer Stadt, ist sie <b>belagert</b>: Sie heilt kaum und wächst nicht. Wer eine Stadt erobert, macht <b>Kriegsbeute</b> – Gold und manchmal Wissen.</li><li><b>Gold:</b> Größere Gebäude kosten 1–2 Gold Unterhalt pro Runde, jede Einheit über der Freigrenze (Städte + 3) 1 Gold. Tippe oben auf dein Gold für die Aufstellung. Überschüssiges Gold lässt sich in der Stadt in Bauaufträge stecken.</li><li><b>Händler</b> (Währung) pendeln von selbst zwischen ihrer Heimatstadt und einer Partnerstadt und bringen bei jeder Ankunft Gold – fremde Städte mehr, dazu etwas Forschung. Mit Seefahrt reisen sie an der Küste per Schiff, mit Navigation übers Meer. Jede Stadt hat einen Handelsweg, Markt und Hafen je einen weiteren. Feinde können Händler plündern.</li><li><b>Spione</b> (Schrift) schleichen sich in fremde Städte. Je länger sie bleiben, desto mehr können sie: auskundschaften, Gold stehlen, sabotieren, Unruhe stiften, nach sechs Runden eine Technologie stehlen. Mit jeder Runde steigt aber die Gefahr, entdeckt zu werden. Ein eigener Spion auf <b>Abwehr</b> schützt eine Stadt.</li><li><b>Urzeit:</b> Standardmäßig beginnt die Partie vor der Antike. Feuer, Steinwerkzeuge, Sprache und Jagd führen zur <b>Sesshaftigkeit</b>, die die Landwirtschaft freischaltet; dann bekommt dein Volk auch seine Antike-Technologien. Wer gleich in der Antike starten will, wählt das unter „Weitere Einstellungen“.</li><li>Jedes <b>Volk</b> hat eine eigene Fähigkeit und eine Spezialeinheit oder ein Spezialgebäude (★ im Technologiebaum). <b>Flüsse</b> bringen +1 Gold.</li></ul><div class="acts"><button class="btn" data-act="leg">Legende der Symbole</button><button class="btn" data-act="mclose">Schließen</button></div>`,
  );
}
// Bild eines eigenen Weltwunders ansehen (aus der Gebäudeliste der Stadt)
export function wonderView(k) {
  setModalKind('wview');
  const ct = G.wonders && G.wonders[k] != null ? G.cities.find((x) => x.id === G.wonders[k]) : null;
  openModal(
    BU[k].n,
    `<div style="padding:4px 0 10px">${wImg(k, 480)}</div><p class="sub" style="text-align:center">${ct ? `Steht in ${esc(ct.name)}. ` : ''}${BU[k].d}</p><div class="acts"><button class="btn pri" data-act="mclose" style="flex:1">Schließen</button></div>`,
  );
}
// Erfolge über alle Partien
export function achModal() {
  setModalKind('achs');
  openModal(
    'Erfolge',
    `${achHtml()}<div class="acts"><button class="btn" data-act="mclose">Schließen</button></div>`,
  );
}
// Über das Spiel: Version, Herkunft der Bilder und Klänge, Schriftlizenzen
export function aboutModal() {
  setModalKind('help');
  openModal(
    'Über das Spiel',
    `<p class="sub"><b>Epochen</b> · Version ${pkg.version}${window.matchMedia && matchMedia('(display-mode: standalone)').matches ? ' · installierte Web-App' : ''}</p>
<div class="about">
<h3>Bilder</h3>
<p>Die Charakterporträts und ausgewählte Illustrationen dieses Spiels wurden mithilfe generativer künstlicher Intelligenz (OpenAI) auf Grundlage projektspezifischer Gestaltungsvorgaben erstellt.</p>
<p>Die Einheitensymbole beruhen auf KI-generierten Vorlagen und wurden vektorisiert und bearbeitet. Karte, Gelände, Ruinen und App-Symbol werden im Spiel gezeichnet.</p>
<h3>Musik und Klänge</h3>
<p>Die Musik wurde mithilfe generativer künstlicher Intelligenz (Suno) erstellt. Alle Spielklänge werden im Spiel synthetisch erzeugt.</p>
<h3>Programm</h3>
<p>Das Spiel wurde mit Unterstützung generativer KI (Claude, Anthropic) programmiert.</p>
<h3>Geschichte</h3>
<p>Völker, Herrscher und Ereignisse sind frei nach der Geschichte gestaltet und erheben keinen Anspruch auf historische Genauigkeit.</p>
<h3>Schriften</h3>
<p><b>Rubik</b> – Copyright 2015 The Rubik Project Authors<br><b>Pixelify Sans</b> – Copyright 2021 The Pixelify Sans Project Authors<br>Beide Schriften stehen unter der SIL Open Font License, Version 1.1.</p>
<details><summary>Lizenztext Rubik</summary><pre>${esc(rubikLic)}</pre></details>
<details><summary>Lizenztext Pixelify Sans</summary><pre>${esc(pixLic)}</pre></details>
</div>
<div class="acts"><button class="btn" data-act="privacy">Datenschutz</button><button class="btn" data-act="mclose">Schließen</button></div>`,
  );
}
// Übersicht über die drei Siegarten mit aktuellem Fortschritt
export function victoryModal() {
  setModalKind('victory');
  G.tutVic = 1;
  const p = P(),
    rivals = G.civs.filter((c) => !c.rebel && c.id !== 0),
    alive = rivals.filter((c) => c.alive),
    total = TE.length,
    mine = TE.filter((t) => p.techs[t[0]]).length,
    limit = Math.round(250 * SM()),
    nm = (c) => (met(0, c.id) ? c.name : 'Unbekanntes Reich'),
    bar = (v) => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, v * 100))}%"></i></div>`;
  // Raumschiff: wer baut gerade eines?
  const ships = G.cities.filter((ct) => ct.build === 'spaceship' && (ct.civ === 0 || met(0, ct.civ)));
  const rank = G.civs
    .filter((c) => !c.rebel && c.alive)
    .map((c) => [c, score(c)])
    .sort((a, b) => b[1] - a[1]);
  const lead = rank[0] && rank[0][0].id === 0;
  const caps = capitals(),
    need = capNeed(),
    myCaps = caps.filter((ct) => ct.civ === 0).length,
    cg = cultGoal(),
    rivalBest = (f) => {
      const r = G.civs.filter((c) => c.ai && c.alive && met(0, c.id)).sort((a, b) => f(b) - f(a))[0];
      return r ? ` · bester Rivale: ${r.name} (${f(r)})` : '';
    };
  openModal(
    'Siegbedingungen',
    `<p class="sub">${VICS.filter((v) => vicOn(v[0])).length === 5 ? 'Es gibt fünf Wege zum Sieg.' : 'In dieser Partie gelten ' + VICS.filter((v) => vicOn(v[0])).length + ' von 5 Wegen zum Sieg.'} Wer zuerst einen erreicht, gewinnt – auch ein Rivale.${vicOn('herrschaft') ? '' : ' Wer alle Rivalen besiegt, gewinnt immer.'}</p>
<div class="vic" data-v="herrschaft"><h3>⚔️ Herrschaft</h3><p>Halte ${need} der ${caps.length} ursprünglichen Hauptstädte – oder besiege alle Rivalen. Hauptstädte können nicht niedergebrannt werden.</p>
<p class="hint">${myCaps} von ${need} Hauptstädten in deiner Hand · ${rivals.length - alive.length} von ${rivals.length} Rivalen besiegt</p>${bar(myCaps / Math.max(1, need))}</div>
<div class="vic" data-v="kultur"><h3>🎭 Kultur</h3><p>Sammle im Lauf der Partie ${cg} Kulturpunkte. Monumente, Tempel, Weltwunder und Politiken helfen.</p>
<p class="hint">${cultOf(p)} von ${cg} Kultur${rivalBest(cultOf)}</p>${bar(cultOf(p) / cg)}</div>
<div class="vic" data-v="wunder"><h3>🏛️ Weltwunder</h3><p>Errichte ${VIC.wonders} der ${Object.values(BU).filter((b) => b.w).length} Weltwunder. Jedes gibt es nur einmal auf der Welt.</p>
<p class="hint">${wondersOf(0)} von ${VIC.wonders} Weltwundern${rivalBest((c) => wondersOf(c.id))}</p>${bar(wondersOf(0) / VIC.wonders)}</div>
<div class="vic" data-v="raumschiff"><h3>🚀 Wissenschaft</h3><p>Erforsche die Raumfahrt und baue das Raumschiff (nur in einer Stadt mit Forschungslabor). Danach folgen ${launchTurns()} Runden Startvorbereitung, von denen alle Reiche erfahren: Wird die Stadt erobert, scheitert der Start; Belagerung und Sabotage durch Spione verzögern ihn.</p>${(
      G.launches || []
    )
      .filter((l) => l.cid === 0 || met(0, l.cid))
      .map((l) => {
        const lc = G.cities.find((x) => x.id === l.ct);
        return `<p class="warn">🚀 ${l.cid === 0 ? 'Dein Start' : civ(l.cid).name} in ${lc ? lc.name : '?'}: noch ${Math.ceil(l.left)} Runden</p>`;
      })
      .join('')}
<p class="hint">${mine} von ${total} Technologien erforscht${p.techs.space ? ' · Raumfahrt bekannt' : ''}${ships.length ? ' · Raumschiff im Bau: ' + ships.map((ct) => (ct.civ === 0 ? ct.name + ' (du)' : nm(civ(ct.civ)))).join(', ') : ''}</p>${bar(mine / total)}</div>
<div class="vic" data-v="punkte"><h3>🏆 Punkte</h3><p>Erreicht niemand einen anderen Sieg, endet das Spiel nach Runde ${limit}. Es gewinnt das Reich mit den meisten Punkten.</p>
<p class="hint">Runde ${G.turn} von ${limit} · ${lead ? 'du führst' : 'du liegst auf Platz ' + (rank.findIndex((x) => x[0].id === 0) + 1)}</p>${bar(G.turn / limit)}
<table class="hp">${rank.map(([c, s]) => `<tr><td>${c.id === 0 ? c.name + ' (du)' : nm(c)}</td><td>${met(0, c.id) || c.id === 0 ? s : '?'}</td></tr>`).join('')}</table></div>
<div class="acts"><button class="btn" data-act="mclose">Schließen</button></div>`,
  );
  for (const [v] of VICS) if (!vicOn(v)) $('#mbody').querySelector(`[data-v="${v}"]`)?.remove();
}
export function menuModal() {
  setModalKind('menu');
  openModal(
    'Menü',
    `<p class="sub">Runde ${G.turn} · Punkte ${score(P())} · ${DIFF[G.diff ?? 1].n} · Tempo ${SPEED[G.speed ?? 0].n}. Jedes Spiel hat einen eigenen Spielstand und wird nach jeder Runde automatisch gespeichert. Unter „Spiel laden“ wechselst du zwischen deinen Spielen.</p>
<div class="acts"><button class="btn pri" data-act="slotsave">Jetzt speichern</button><button class="btn" data-act="slots">Spiel laden</button><button class="btn" data-act="backup">Sicherung</button></div>
<h3>Reiche</h3><table class="hp">${G.civs
      .filter((c) => !c.rebel)
      .map(
        (c) =>
          `<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${c.color};margin-right:8px"></span>${c.id === 0 || met(0, c.id) ? c.name : 'Unbekanntes Reich'}${c.id === 0 ? ' (du)' : ''}${c.ideo && (c.id === 0 || met(0, c.id)) ? ' · ' + ID.find((d) => d.id === c.ideo).n : ''}${c.alive ? '' : ' · untergegangen'}</td><td>${c.alive && (c.id === 0 || G.cities.some((ct) => ct.civ === c.id && G.seen[ct.i])) ? citiesOf(c.id).length + ' St.' : '?'}</td></tr>`,
      )
      .join(
        '',
      )}</table><div class="acts"><button class="btn pri" data-act="rank">📊 Übersicht</button><button class="btn" data-act="startscr">Neues Spiel</button><button class="btn" data-act="help">Spielhilfe</button><button class="btn" data-act="victory">Siegbedingungen</button><button class="btn" data-act="log">Chronik</button><button class="btn" data-act="leg">Legende</button><button class="btn" data-act="achs">Erfolge ${achCount()[0]}/${achCount()[1]}</button></div><label class="musrow"><b>Musik</b><input type="range" id="musVol" min="0" max="100" step="5" value="${Math.round(musicVol() * 100)}" aria-label="Lautstärke der Musik"><span id="musVolTxt">${musicVol() > 0 ? Math.round(musicVol() * 100) + ' %' : 'aus'}</span></label><label class="musrow"><b>Klänge</b><input type="range" id="sndVol" min="0" max="100" step="5" value="${Math.round(sndVolume() * 100)}" aria-label="Lautstärke der Klänge"><span id="sndVolTxt">${sndVolume() > 0 ? Math.round(sndVolume() * 100) + ' %' : 'aus'}</span></label><div class="acts"><button class="btn" data-act="tipon">Tutorial-Tipps: ${G.tut && G.tut.on ? 'an' : 'aus'}</button><button class="btn" data-act="about">Über das Spiel</button><button class="btn" data-act="update">🔄 Aktualisieren</button></div>`,
  );
}
function isNative() {
  return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
}
export async function exportSave() {
  const data = JSON.stringify(G),
    fn = `epochen-runde-${G.turn}.json`;
  // In der App (Capacitor): Datei im Cache ablegen und über das Teilen-Menü des Handys sichern
  if (isNative()) {
    try {
      const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
      const { Share } = await import('@capacitor/share');
      const r = await Filesystem.writeFile({
        path: fn,
        data,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({ title: 'Epochen-Spielstand', files: [r.uri] });
      toast('Spielstand bereit zum Speichern oder Teilen.');
      return;
    } catch (e) {
      if (e && /cancel/i.test(e.message || '')) return;
    }
  }
  // Web-App / Browser: normaler Download (Android und Computer: Download-Ordner), iPhone: Teilen-Menü
  if (window.top === window && !isNative()) {
    const blob = new Blob([data], { type: 'application/json' }),
      file = typeof File === 'function' ? new File([blob], fn, { type: 'application/json' }) : null;
    if (
      /iphone|ipad/i.test(navigator.userAgent) &&
      file &&
      navigator.canShare &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({ files: [file], title: 'Epochen-Spielstand' });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fn;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
    toast(`Gespeichert als ${fn} im Download-Ordner.`);
    return;
  }
  if (dl) {
    try {
      await dl.save({ filename: fn, data });
      toast('Spielstand als Datei gespeichert.');
      return;
    } catch (e) {
      if (e && e.code === 'declined') return;
    }
  }
  try {
    await navigator.clipboard.writeText(data);
    toast(
      'Download hier nicht möglich – der Spielstand liegt in der Zwischenablage. Füge ihn in eine .json-Datei ein.',
    );
  } catch (e) {
    openModal(
      'Spielstand',
      `<p class="sub">Download hier nicht möglich. Kopiere den Text in eine .json-Datei:</p><textarea readonly style="width:100%;height:220px;background:#0e2328;color:var(--ink);border:1px solid var(--line);border-radius:10px;font:12px monospace">${esc(data)}</textarea>`,
    );
  }
}
// Gespeicherte Spiele: speichern, laden, löschen – ohne Dateiauswahl
// Spiel sofort speichern (läuft sonst nach jeder Runde automatisch)
export async function slotSave() {
  try {
    const e = await saveNow();
    hooks.snd('click');
    toast(`Gespeichert: ${e.name}, Runde ${e.turn}.`);
  } catch (x) {
    toast('Speichern fehlgeschlagen – der Speicher ist voll oder gesperrt.');
  }
}
export async function slotsModal(ask) {
  setModalKind('slots');
  const list = await listSlots(),
    fs = folderState(),
    files = await listFolder();
  const when = (t) =>
    new Date(t).toLocaleString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  openModal(
    'Spiel laden',
    `${
      list.length
        ? '<p class="sub">Jedes Spiel hat einen eigenen Spielstand, der nach jeder Runde gespeichert wird.</p>'
        : '<p class="sub">Noch keine Spielstände. Jedes neue Spiel legt automatisch einen an.</p>'
    }<div class="slots">${list
      .map(
        (e) =>
          `<div class="slot${G && G.gid === e.id ? ' cur' : ''}"><div class="sl"><b>${esc(e.name)}${G && G.gid === e.id ? ' <span class="tag">aktuell</span>' : ''}${e.over ? ` <span class="tag">${e.over === 'sieg' ? 'gewonnen' : 'beendet'}</span>` : ''}</b><span class="hint">Runde ${e.turn} · ${DIFF[e.diff ?? 1].n} · Tempo ${SPEED[e.speed ?? 0].n}${e.civs ? `<br>${e.hum > 1 ? e.hum + ' Spieler, ' : ''}${e.civs} Völker · ${MAPTYPE[e.mtype] ? MAPTYPE[e.mtype].n : 'Kontinente'}, ${(MAPSIZE[e.msize ?? 1] || MAPSIZE[1]).n}` : ''}<br>${when(e.t)}</span></div><button class="btn pri" data-act="slotload:${e.id}">Laden</button>${
            ask === e.id
              ? `<button class="btn red" data-act="slotdel:${e.id}">Löschen?</button>`
              : `<button class="btn ic" data-act="slotask:${e.id}" aria-label="Löschen">🗑</button>`
          }</div>`,
      )
      .join('')}</div>
${
  files.length
    ? `<h3>Im Sicherungsordner „${esc(fs.name)}“</h3><div class="slots">${files
        .slice(0, 12)
        .map(
          (f) =>
            `<div class="slot"><div class="sl"><b>${esc(
              f.name
                .replace(/\.json$/, '')
                .replace(/^epochen-?/, '')
                .replace(/-[a-z0-9]{8,}$/, '')
                .replace(/-/g, ' ') || f.name,
            )}</b><span class="hint">${when(f.t)}</span></div><button class="btn pri" data-act="fload:${encodeURIComponent(f.name)}">Laden</button></div>`,
        )
        .join('')}</div>`
    : ''
}
<div class="acts"><button class="btn" data-act="backup">Sicherung &amp; Dateien</button></div>
<div class="acts"><button class="btn" data-act="mclose">Schließen</button></div>`,
  );
}
// Sicherung: Ordner auf dem Gerät, Datei-Export und -Import
export function backupModal() {
  setModalKind('backup');
  const fs = folderState(),
    android = /android/i.test(navigator.userAgent);
  let h;
  if (fs.ok) {
    h = fs.name
      ? `<p class="sub">Sicherungsordner: <b>${esc(fs.name)}</b> · ${
          fs.perm === 'granted'
            ? 'aktiv ✓'
            : '<span style="color:var(--acc)">Zugriff muss erneuert werden</span>'
        }</p>
<p class="hint">Jedes Spiel hat dort eine eigene Datei (z. B. <b>epochen-sumerer-kubaba-….json</b>), die nach jeder Runde aktualisiert wird. Unter „Spiel laden“ erscheinen die Dateien aus dem Ordner.</p>
<div class="acts">${fs.perm !== 'granted' ? '<button class="btn pri" data-act="folderrenew">Zugriff erneuern</button>' : ''}<button class="btn" data-act="folderpick">Anderen Ordner wählen</button><button class="btn" data-act="folderforget">Ordner nicht mehr nutzen</button></div>`
      : `<p class="sub">Wähle einen Ordner – danach legt das Spiel nach jeder Runde automatisch eine Sicherung dort ab, ohne Nachfrage.</p>${
          android
            ? '<p class="hint">Auf Android: Lege im Ordner <b>Download</b> einen Unterordner <b>Epochen</b> an und wähle diesen. Den Download-Ordner selbst lässt Android nicht zu.</p>'
            : '<p class="hint">Am Computer zum Beispiel einen Ordner „Epochen“ in Dokumente oder in einem Cloud-Ordner (OneDrive, Dropbox, iCloud Drive) – dann ist die Sicherung auch gleich auf anderen Geräten.</p>'
        }<div class="acts"><button class="btn pri" data-act="folderpick">Ordner wählen</button></div>`;
  } else
    h = `<p class="sub">Dieser Browser kann nicht selbst in einen Ordner schreiben${/iphone|ipad/i.test(navigator.userAgent) ? ' (Safari auf dem iPhone erlaubt das nicht)' : ''}. Deine Spielstände bleiben im Spiel gespeichert. Für eine Sicherung außerhalb: „Als Datei exportieren“.</p>`;
  openModal(
    'Sicherung',
    `${h}<h3>Datei</h3><p class="hint">Zum Übertragen auf ein anderes Gerät oder als zusätzliche Sicherung.</p><div class="acts">${G ? '<button class="btn" data-act="export">Als Datei exportieren</button>' : ''}<button class="btn" data-act="import">Aus Datei laden</button></div>
<div class="acts"><button class="btn" data-act="mclose">Schließen</button></div>`,
  );
}
export async function folderPick() {
  try {
    const n = await chooseFolder();
    toast(n ? `Sicherungsordner „${n}“ gewählt.` : 'Sicherungsordner gewählt.');
    if (G) await saveNow();
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    toast('Dieser Ordner lässt sich nicht verwenden – bitte einen anderen wählen.');
  }
  backupModal();
}
export async function folderRenew() {
  const ok = await renewFolder();
  toast(ok ? 'Zugriff auf den Sicherungsordner erneuert.' : 'Kein Zugriff auf den Ordner.');
  if (ok && G) await saveNow();
  if (modalKind === 'backup') backupModal();
}
export async function folderForget() {
  await forgetFolder();
  backupModal();
}
export async function folderLoad(name) {
  try {
    const g = migrate(JSON.parse(await readFolderFile(decodeURIComponent(name))));
    if (!g) return toast('Diese Datei ist kein gültiger Spielstand.');
    if (!g.gid) g.gid = newGid();
    startWith(g);
    save();
    toast('Spielstand geladen.');
  } catch (e) {
    toast('Die Datei lässt sich nicht lesen.');
  }
}
export async function slotLoad(id) {
  const g = await loadSlot(id);
  if (!g) return toast('Dieser Spielstand ist beschädigt.');
  startWith(g);
  save();
  toast('Spielstand geladen.');
}
export async function slotDelete(id) {
  await deleteSlot(id);
  slotsModal();
}
export function startWith(g) {
  setG(g);
  setUndo([]);
  closeModal();
  $('#start').hidden = true;
  resize();
  fitView();
  const f = citiesOf(0)[0] || unitsOf(0)[0];
  if (f) center(f.i);
  const n = nextUnits();
  select(n[0] || null);
  render();
  if (G.hot && !G.over) passScreen();
}
export function refreshModal() {
  if (modalKind === 'tech') techModal();
  else if (modalKind === 'pol') polModal();
  else if (modalKind === 'dip') dipModal();
  else if (modalKind === 'aud' && aud) audience(aud.id, aud.menu);
}

// Finanzen: Einnahmen und Unterhalt
export function finModal() {
  setModalKind('fin');
  const c = P(),
    t = totals(c),
    u = t.upk,
    cs = citiesOf(c.id);
  const rows = cs
    .map((ct) => {
      const y = cityY(ct);
      let m = 0;
      for (const k in ct.blds) m += bldMaint(k);
      return `<tr><td>${esc(ct.name)}</td><td>+${fmt(y.g)}</td><td>${m ? '−' + m : '0'}</td></tr>`;
    })
    .join('');
  const deals = t.g - (t.gross - u.all);
  openModal(
    'Finanzen',
    `<p class="sub">Schatzkammer ${fmt(c.gold)} Gold · ${t.g >= 0 ? '+' : ''}${fmt(t.g)} pro Runde</p>
<table class="hp"><tr><td><b>Stadt</b></td><td><b>Gold</b></td><td><b>Unterhalt</b></td></tr>${rows}</table>
<div class="yl" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><b>+${fmt(t.gross)}</b>Einnahmen</div><div><b>−${u.blds}</b>Gebäude</div><div><b>−${u.units}</b>Einheiten</div></div>
<p class="hint">Größere Gebäude kosten 1–2 Gold Unterhalt pro Runde, Weltwunder nichts. ${u.free} Einheiten sind frei (Städte + 3), jede weitere kostet 1 Gold.${deals ? ' Verträge: ' + (deals > 0 ? '+' : '') + fmt(deals) + '.' : ''} Händler bringen Gold bei jeder Ankunft dazu. Überschüssiges Gold kannst du in der Stadt für den Kauf von Bauaufträgen nutzen. Wird die Kasse leer, lösen sich Einheiten auf.</p>
<div class="acts"><button class="btn" data-act="mclose">Schließen</button></div>`,
  );
}

// Dein Volk: Herrscherbild, Wahlspruch, Fähigkeit – zu Beginn jeder Partie und über die Kopfleiste
export function peopleModal(intro) {
  const c = P(),
    pe = PEOPLES[c.people],
    L = leadOf(c),
    pic = leaderPic(c.people, intro ? 1 : 0);
  setModalKind('people');
  if (!pe) return openModal(c.name, `<p class="sub">${L.n}</p>`);
  const uq = pe.uq ? UN[pe.uq] || BU[pe.uq] : null;
  openModal(
    intro ? `Du führst ${pe.adj === 'Ägypter' ? 'die Ägypter' : 'die ' + pe.adj}` : pe.adj,
    `${pic ? `<img class="leadimg" src="${pic}" alt="${L.n}">` : ''}
<div class="motto" style="--pc:${c.color}"><p>„${MOTTO[c.people] || ''}“</p><small>– ${L.n}, Herrscher${/Königin|Fu Hao|Kubaba/.test(L.n) ? 'in' : ''} von ${pe.n}</small></div>
<p class="sub">${pe.era}</p>
<div class="lgi"><div><b>${pe.ab}</b><small>${pe.abd}</small></div></div>
${uq ? `<div class="lgi"><div><b>★ ${uq.n}</b><small>${uq.d || 'Nur für dieses Volk'}</small></div></div>` : ''}
<div class="lgi"><div><b>Eigenart</b><small>${pe.pers}</small></div></div>
<div class="acts"><button class="btn pri" data-act="mclose" style="flex:1">${intro ? 'Auf geht’s' : 'Schließen'}</button></div>`,
  );
}
