// Statusleiste, Bottom-Sheets, Rendern.
import { WPIC } from '../render/wonderPics.js';
import { validSite } from '../ai.js';
import { BU, ERAS, eraName, FOC, PEOPLES, FOCN, ICON, ICONF, IMP, RES, TD, TE, TER, UN } from '../data.js';
import { dist, ringR } from '../hex.js';
import { siteScore } from '../map.js';
import { draw, focusOn } from '../render/canvas.js';
import { atWar, met, resWhy } from '../rules/diplomacy.js';
import {
  buildList,
  buyCost,
  canBuy,
  canBuild,
  canFound,
  cityY,
  foodNeed,
  fx,
  happy,
  itemCost,
  itemMul,
  itemName,
  launchOf,
  mods,
  resVis,
  roadTurns,
  suggest,
  tY,
  totals,
  whyNot,
} from '../rules/economy.js';
import { canRes, polAvail, polCost, techCost } from '../rules/tech.js';
import {
  attStr,
  canUp,
  cgp,
  defStr,
  impTarget,
  impWhy,
  odds,
  reach,
  ugp,
  visible,
  winProb,
  defender,
} from '../rules/units.js';
import { G, P, citiesOf, cityAt, civ, notes, setNotes, unitAt, unitsOf, unitsAt, STACK } from '../state.js';
import { agentSheet } from './agents.js';
import { renderTip } from './tutorial.js';
import { hl, sel, setHl, setSel, setSheet, sheet, undo } from './uistate.js';
import { ySvg } from '../render/icons.js';
import { leaderPic } from '../render/leaderPics.js';
import { leadOf } from '../render/leader.js';
import { $, esc, fmt, mpf } from '../util.js';
import { UICON } from '../render/unitIcons.js';

export function isvg(k, z) {
  if (UICON[k])
    return `<svg viewBox="-2 -2 104 104" width="${z}" height="${z}" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="currentColor"/><path d="${UICON[k]}" fill="var(--icon-fg,#10242a)"/></svg>`;
  return `<svg viewBox="0 0 24 24" width="${z}" height="${z}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k]}"/>${ICONF[k] ? `<path d="${ICONF[k]}" fill="currentColor" stroke-width="1"/>` : ''}</svg>`;
}
export function attCol(v) {
  return v >= 1 ? 'var(--good)' : v >= -2 ? 'var(--mute)' : v >= -5 ? 'var(--warn)' : 'var(--bad)';
}
export function face(v) {
  const col = v <= -10 ? '#ff5a5f' : v < 0 ? '#f0c75e' : '#6fd08c',
    m = v <= -10 ? 'M6 15q4-4 8 0' : v < 0 ? 'M6 14h8' : 'M6 12q4 4 8 0';
  return `<svg width="18" height="18" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8.5" fill="${col}"/><circle cx="7" cy="8" r="1.3" fill="#0a1b20"/><circle cx="13" cy="8" r="1.3" fill="#0a1b20"/><path d="${m}" stroke="#0a1b20" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`;
}
export function topbar() {
  const c = P(),
    t = totals(c),
    h = happy(c).v,
    era = Math.max(-1, ...Object.keys(c.techs).map((k) => TD[k].era));
  const rc = c.res ? techCost(c.res, c) : 0;
  const rt = c.res ? Math.max(1, Math.ceil((rc - c.resP) / Math.max(0.1, t.s))) : 0;
  const pc = polCost(c);
  const pic = leaderPic(c.people, 0),
    pe = PEOPLES[c.people];
  $('#top').innerHTML =
    `<div class="trow"><button class="chip" data-act="rank" aria-label="Übersicht der Reiche"><span class="two"><b>${G.turn}</b><small>${eraName(era)}</small></span><span aria-hidden="true">📊</span></button>
<button class="chip" data-act="hap" aria-label="Zufriedenheit">${face(h)}<b>${h > 0 ? '+' : ''}${h}</b></button>
<button class="chip" data-act="fin" aria-label="Finanzen"><span class="d" style="background:#ffcf3a"></span><span class="two"><b>${fmt(c.gold)}</b><small style="${t.g < 0 ? 'color:var(--bad)' : ''}">${t.g >= 0 ? '+' : ''}${fmt(t.g)}</small></span></button>${(
      G.launches || []
    )
      .filter((l) => l.cid === 0 || met(0, l.cid))
      .map(
        (l) =>
          `<button class="chip launch${l.cid === 0 ? ' own' : ''}" data-act="victory" aria-label="Raumschiffstart"><span aria-hidden="true">🚀</span><b>${Math.ceil(l.left)}</b><small>${l.cid === 0 ? 'R' : civ(l.cid).name.slice(0, 8)}</small></button>`,
      )
      .join('')}
<button class="chip ruler" data-act="people" aria-label="Dein Volk: ${pe ? pe.adj : c.name}, ${leadOf(c).n}">${pic ? `<img src="${pic}" alt="">` : `<span class="d" style="background:${c.color}"></span>`}<span><b>${pe ? pe.adj : c.name}</b><small>${leadOf(c).n}</small></span></button></div>
<div class="trow"><button class="chip grow" data-act="tech"><span><span class="d" style="background:#6fc3ff;display:inline-block;margin-right:6px"></span>${c.res ? TD[c.res].n + (c.q && c.q.length ? ' → ' + TD[c.q[c.q.length - 1]].n : '') : '<span style="color:var(--acc)">Forschung wählen</span>'}</span><small>${c.res ? rt + ' R' : '+' + fmt(t.s)}</small></button>
<button class="chip grow" data-act="pol"><span><span class="d" style="background:#e07ae0;display:inline-block;margin-right:6px"></span>Kultur ${fmt(c.cult)}/${pc}</span><small>+${fmt(t.k)}</small></button></div>`;
  {
    const w = G.civs.some((o) => o.ai && o.alive && atWar(0, o.id)),
      dd = $('#dipBtn .dot');
    if (w && !dd) $('#dipBtn').insertAdjacentHTML('beforeend', '<span class="dot"></span>');
    else if (!w && dd) dd.remove();
  }
  const dot = $('#polBtn .dot');
  if (polAvail(c) && !dot) $('#polBtn').insertAdjacentHTML('beforeend', '<span class="dot"></span>');
  else if (!polAvail(c) && dot) dot.remove();
}
export function nextUnits() {
  return unitsOf(0).filter(
    (u) =>
      u.ship == null &&
      u.mp > 0 &&
      !u.fort &&
      !u.sleep &&
      u.goto == null &&
      !u.auto &&
      !u.work &&
      !u.route &&
      u.in == null &&
      !u.guard &&
      u.skip !== G.turn,
  );
}
export function mainState() {
  if (G.over) return ['Spiel beendet', 'over'];
  const c = P();
  if (!c.res && TE.some((t) => canRes(c, t[0]))) return ['Forschung wählen', 'tech'];
  if (citiesOf(0).some((ct) => !ct.build)) return ['Bauauftrag wählen', 'city'];
  const n = nextUnits();
  if (n.length) return [`Nächste Einheit (${n.length})`, 'next'];
  return ['Runde beenden', 'end'];
}
export function select(u) {
  setSel(u);
  setHl(u && u.civ === 0 && u.mp > 0 ? reach(u) : null);
  setSheet(u ? { k: 'unit' } : { k: 'none' });
}
export function siteSuggest(u) {
  const c = [],
    out = [];
  for (const i of ringR(u.i, 6)) {
    if (!G.seen[i] || !validSite(i, 0)) continue;
    c.push([i, siteScore(i) - dist(i, u.i) * 0.5]);
  }
  c.sort((a, b) => b[1] - a[1]);
  for (const [i] of c) {
    if (out.every((o) => dist(o, i) >= 3)) out.push(i);
    if (out.length === 3) break;
  }
  return out;
}
export function renderSheet() {
  const el = $('#sheet');
  let h = '';
  const X_ = `<button class="x" data-act="close" aria-label="Schließen">×</button>`;
  if (sheet.k === 'unit' && sel) {
    const u = sel,
      d = UN[u.type],
      ct = cityAt(u.i),
      acts = [],
      why = u.type === 'settler' ? canFound(u) : null,
      T = G.tiles[u.i];
    if (undo.length && undo[undo.length - 1].u === u && u.in == null)
      acts.push(`<button class="btn" data-act="undo">↶ Zug zurück</button>`);
    if (u.type === 'settler')
      acts.push(`<button class="btn pri" data-act="found" ${why ? 'disabled' : ''}>Stadt gründen</button>`);
    let iwhy = null;
    if (u.work)
      acts.push(
        `<button class="btn" data-act="cancelwork">${u.work.k === 'imp' ? IMP[G.tiles[u.work.i].r].n : 'Straße'}: noch ${u.work.left} R · abbrechen</button>`,
      );
    else if (d.wk) {
      const ti = impTarget(u);
      if (ti >= 0) {
        const m = IMP[G.tiles[ti].r];
        iwhy = impWhy(u, ti);
        acts.push(
          `<button class="btn pri" data-act="imp" ${iwhy || u.mp <= 0 ? 'disabled' : ''}>${m.n} bauen (3 R) · ${m.d}</button>`,
        );
      }
      acts.push(
        `<button class="btn" data-act="road" ${T.road || ct || u.mp <= 0 ? 'disabled' : ''}>${T.road || ct ? 'Straße vorhanden' : 'Straße bauen (' + roadTurns(u.i, u.civ) + ' R)'}</button>`,
      );
    }
    if (d.s > 0 && !d.naval)
      acts.push(`<button class="btn" data-act="fort">${u.fort ? 'Befestigt' : 'Befestigen'}</button>`);
    const up = d.s > 0 ? canUp(u) : null;
    if (up)
      acts.push(
        `<button class="btn" data-act="upgrade" ${up.why ? 'disabled' : ''}>${isvg(up.t, 22)} Aufrüsten zu ${UN[up.t].n} · ${up.cost} G</button>`,
      );
    if (d.cargo) {
      const cg = G.units.filter((x) => x.ship === u.id);
      acts.push(
        ...cg.map(
          (x) =>
            `<button class="btn pri" data-act="selu:${x.id}">${isvg(x.type, 22)} ${UN[x.type].n} ausladen</button>`,
        ),
      );
    }
    if (u.type === 'scout' || d.naval)
      acts.push(
        `<button class="btn" data-act="explore">${u.auto ? 'Erkunden beenden' : 'Automatisch erkunden'}</button>`,
      );
    if (d.wk)
      acts.push(
        `<button class="btn ${u.auto ? '' : 'pri'}" data-act="autowork">${u.auto ? 'Automatik beenden' : 'Automatisch ausbauen'}</button>`,
      );
    if ((!d.s || u.type === 'scout' || d.naval) && u.in == null && !u.route)
      acts.push(`<button class="btn" data-act="sleep">${u.sleep ? 'Aufwecken' : 'Schlafen'}</button>`);
    acts.push(`<button class="btn" data-act="skip">Warten</button>`);
    if (u.goto != null) acts.push(`<button class="btn" data-act="cancelgo">Ziel löschen</button>`);
    if (ct && ct.civ === 0) acts.push(`<button class="btn" data-act="opencity">Stadt öffnen</button>`);
    acts.push(`<button class="btn" data-act="disband">Auflösen</button>`);
    const hs = [];
    agentSheet(u, acts, hs);
    if (why) hs.push(why + '.');
    if (u.type === 'settler' && hl && hl.sites && hl.sites.length)
      hs.push(
        hl.sites[0] === u.i
          ? 'Du stehst auf dem besten Platz in der Nähe.'
          : 'Goldene Sterne: empfohlene Stadtplätze (viel Nahrung, Produktion, Luxusgüter).',
      );
    if (u.in == null && !u.route)
      hs.push(u.mp > 0 ? 'Tippe ein helles Feld zum Ziehen.' : 'Keine Bewegung mehr in dieser Runde.');
    if (hl && hl.at.size) hs.push('Zahlen über Gegnern: deine Siegchance.');
    if (up && up.why) hs.push('Aufrüsten: ' + up.why + '.');
    if (iwhy) hs.push('Ausbau: ' + iwhy + '.');
    if (u.sleep) hs.push('Schläft, bis du sie weckst oder ein Feind auftaucht.');
    if (u.auto && d.wk)
      hs.push(
        u.wtgt != null
          ? 'Arbeitet automatisch: baut Ressourcen aus, Luxusgüter zuerst.'
          : 'Automatik an, gerade gibt es nichts auszubauen. Neue Technologien schalten weitere Ausbauten frei.',
      );
    if (d.wk && !u.auto && !u.work && impTarget(u) < 0)
      hs.push(
        'Stell den Arbeiter auf eine Ressource im eigenen Gebiet (Fisch: auf ein Nachbarfeld an der Küste).',
      );
    if (d.gp) hs.push('Schießpulver: +25 % gegen Einheiten ohne Schießpulver.');
    if (d.siege) hs.push('Belagerung: doppelte Stärke gegen Städte, schwach in der Verteidigung.');
    if (d.cargo)
      hs.push(
        `Transportiert bis zu ${d.cargo} Landeinheiten: Stell eine Einheit neben das Schiff und tippe dann auf das Schiff. Ausladen: oben antippen, dann ein Landfeld.`,
      );
    if (d.naval && d.s > 4)
      hs.push('Kann Schiffe und Küstenstädte angreifen; eingenommen werden Städte von Landtruppen.');
    if (d.coast)
      hs.push(
        'Küstenschiff: höchstens ein Wasserfeld zwischen Schiff und Land. Aufs offene Meer geht es erst mit der Kogge (Navigation).',
      );
    if (u.ship != null) hs.push('An Bord: Tippe ein angrenzendes Landfeld zum Ausladen.');
    h = `<div class="sh-h"><span class="uic" style="color:${civ(u.civ).color};--icon-fg:${civ(u.civ).tx}">${isvg(u.type, 36)}</span><div><h2>${d.n}${u.vet ? (u.vet === 2 ? ' ★★' : ' ★') : ''}</h2><span>${u.vet ? (u.vet === 2 ? 'Elite +40 % · ' : 'Veteran +20 % · ') : ''}${d.s ? 'Stärke ' + d.s + ' · ' : ''}Bewegung ${mpf(u.mp)}/${d.mv} · ${u.hp} LP${T.road ? ' · auf Straße' : ''}</span></div>${X_}</div><div class="acts">${acts.join('')}</div><p class="hint">${hs.join(' ')}</p>${stackRow(u)}`;
  } else if (sheet.k === 'atk' && sel) {
    const i = sheet.i,
      d = defender(i, sel),
      ct = cityAt(i),
      A = attStr(sel, i),
      D = defStr(i, sel),
      o = odds(A, D || 0.1),
      pr = winProb(sel, i),
      tn = d
        ? `${UN[d.type].n} (${civ(d.civ).rebel ? 'Rebellen' : civ(d.civ).name})`
        : `${esc(ct.name)} (${civ(ct.civ).name})`,
      tg = d ? ugp(d) : cgp(ct),
      ex = [];
    if (UN[sel.type].gp && !tg) ex.push('Dein Schießpulver-Bonus: +25 %.');
    if (UN[sel.type].siege && ct) ex.push('Belagerungsbonus gegen Städte: ×2.');
    if (!UN[sel.type].gp && tg && (!d || UN[d.type].s))
      ex.push('Der Verteidiger hat Schießpulver: +25 % für ihn.');
    const W = Math.round(pr.w * 100),
      col = W >= 70 ? 'var(--good)' : W >= 40 ? 'var(--warn)' : 'var(--bad)';
    h = `<div class="sh-h"><span class="uic" style="color:${P().color};--icon-fg:${P().tx}">${isvg(sel.type, 36)}</span><div><h2>Angriff</h2><span>${UN[sel.type].n} gegen ${tn}</span></div>${X_}</div>
<div class="prob"><b style="color:${col}">${W} %</b><span>Chance, ${ct && !d ? 'die Stadt einzunehmen' : 'den Gegner zu vernichten'}</span></div>
<div class="pbar"><i style="width:${W}%;background:var(--good)"></i><i style="width:${100 - W}%;background:var(--bad)"></i></div>
<div class="plg"><span>Sieg ${W} %</span><span>eigene Einheit fällt ${100 - W} %</span></div>
<div class="yl" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><b>${A.toFixed(1)}</b>deine Stärke</div><div><b>${D ? D.toFixed(1) : '–'}</b>Verteidigung</div><div><b>${sel.hp} : ${d ? d.hp : ct.hp}</b>LP</div></div>
<p class="hint">Gekämpft wird in Runden, bis eine Seite fällt; jede Runde gewinnst du mit ${D ? Math.round((A / (A + D)) * 100) : 100} %. Der Sieger behält seinen Schaden. ${ex.join(' ')}${ct && !d ? ' Gewinnst du, eroberst du die Stadt.' : ''}</p>
<div class="acts"><button class="btn pri" data-act="doatk">Angreifen</button><button class="btn" data-act="close">Abbrechen</button></div>`;
  } else if (sheet.k === 'city') {
    const ct = G.cities.find((c) => c.id === sheet.id);
    if (!ct || ct.civ !== 0) {
      setSheet({ k: 'none' });
      return renderSheet();
    }
    const c = P(),
      e = fx(c),
      y = cityY(ct, e),
      hv = happy(c, e).v,
      m = mods(hv);
    const s = y.s > 0 ? y.s * m.g : y.s,
      need = foodNeed(ct.pop),
      gt = s > 0 ? Math.ceil((need - ct.food) / s) + ' R' : y.s <= 0 ? '—' : 'gestoppt';
    const k = ct.build,
      cost = itemCost(k),
      pr = y.p * m.p * (k ? itemMul(k, e, ct) : 1),
      bt = k && k !== 'wealth' ? Math.max(1, Math.ceil((cost - ct.prodP) / Math.max(0.1, pr))) : 0,
      sg = suggest(ct);
    let block = '';
    if (k === 'settler' && ct.pop < 2) block = 'Wartet auf Größe 2.';
    if (k === 'settler' && m.k === 2) block = 'Siedler sind während eines Aufruhrs blockiert.';
    const bc = buyCost(ct),
      canRaze = ct.founder != null && ct.founder !== 0 && !ct.ocap;
    const cur = !k
      ? `<div class="cur need"><b>Was soll ${esc(ct.name)} bauen?</b><p class="hint" style="margin-top:4px">Tippe unten einen Auftrag an. Empfehlung: <b style="color:var(--ink)">${itemName(sg)}</b>${ct.prodP >= 1 ? ' · ' + fmt(ct.prodP) + ' Produktion angespart' : ''}</p></div>`
      : `<div class="cur"><div class="row"><div><small style="color:var(--mute)">Produziert</small><br><b>${itemName(k)}</b> ${k === 'wealth' ? '<small style="color:var(--mute)">· 50 % der Produktion als Gold</small>' : `<small style="color:var(--mute)">· ${fmt(ct.prodP)}/${cost} · ${bt} R</small>`}</div>${canBuy(ct) ? `<button class="btn" data-act="buy" ${c.gold < bc ? 'disabled' : ''}>Kaufen ${bc} G</button>` : ''}</div>${k !== 'wealth' ? `<div class="bar"><i style="width:${Math.min(100, (ct.prodP / cost) * 100)}%"></i></div>` : ''}${k !== 'wealth' && !canBuy(ct) ? `<p class="hint">${k === 'spaceship' ? 'Das Raumschiff' : 'Ein Weltwunder'} kann nicht mit Gold gekauft werden.</p>` : ''}${block ? `<p class="hint">${block}</p>` : ''}</div>`;
    const autoBtn = `<div class="acts"><button class="btn${ct.auto ? ' pri' : ''}" data-act="cauto" aria-pressed="${!!ct.auto}">🏗️ Automatisch ausbauen: ${ct.auto ? 'an' : 'aus'}</button></div>${ct.auto ? '<p class="hint">Gebäude werden nach und nach gebaut. Einheiten und Weltwunder wählst du selbst, die Bauliste hat Vorrang.</p>' : ''}`;
    const nCities = citiesOf(0).length;
    h = `<div class="sh-h"><div><h2>${ct.cap ? '★ ' : ''}${esc(ct.name)}</h2><span>Größe ${ct.pop} · Wachstum in ${gt} · ${ct.hp} LP${ct.founder != null && ct.founder !== 0 ? ' · erobert' : ''}</span></div>${nCities > 1 ? `<button class="btn nextc" data-act="nextcity" aria-label="Nächste Stadt">Nächste Stadt ›</button>` : ''}${X_}</div>
<div class="yl"><div><b>${s >= 0 ? '+' : ''}${s.toFixed(1)}</b>${ySvg('f')}</div><div><b>${(y.p * m.p).toFixed(1)}</b>${ySvg('p')}</div><div><b>${y.g.toFixed(1)}</b>${ySvg('g')}</div><div><b>${y.sci.toFixed(1)}</b>${ySvg('s')}</div><div><b>${y.cult.toFixed(1)}</b>${ySvg('k')}</div></div>
${m.k ? `<p class="warn">${m.t} im Reich (${hv}): Wachstum ×${m.g}, Produktion ×${m.p}.</p>` : ''}${launchOf(ct) ? `<p class="warn">🚀 Startvorbereitung: noch ${Math.ceil(launchOf(ct).left)} Runden. Halte die Stadt – Belagerung verzögert den Start, eine Eroberung beendet ihn.</p>` : ''}
<div class="seg" role="group" aria-label="Fokus">${Object.keys(FOC)
      .map((f) => `<button data-act="focus:${f}" class="${ct.focus === f ? 'on' : ''}">${FOCN[f]}</button>`)
      .join('')}</div>${cur}${autoBtn}${
      ct.q && ct.q.length
        ? `<div class="queue"><small>Danach in der Bauliste:</small>${ct.q
            .map(
              (b, j) =>
                `<div class="qrow"><span>${j + 1}. ${itemName(b)}</span><button class="qb" data-act="qup:${j}" aria-label="${itemName(b)} nach oben${j === 0 ? ' – sofort bauen' : ''}">▲</button><button class="qb" data-act="qdown:${j}" aria-label="${itemName(b)} nach unten" ${j === ct.q.length - 1 ? 'disabled' : ''}>▼</button><button class="qb" data-act="qdel:${j}" aria-label="${itemName(b)} aus der Bauliste entfernen">×</button></div>`,
            )
            .join(
              '',
            )}<p class="hint" style="margin-top:4px">▲ beim ersten Eintrag: wird sofort gebaut, der aktuelle Auftrag rückt in die Liste.</p></div>`
        : ''
    }
<h4>Bauen</h4><p class="hint" style="margin:-4px 0 8px">Antippen baut sofort · <b>＋</b> setzt den Auftrag auf die Bauliste.</p><div class="opts">${buildList(
      ct,
    )
      .map((b) => {
        const cs = itemCost(b),
          t =
            b === 'wealth'
              ? ''
              : Math.max(
                  1,
                  Math.ceil(Math.max(0, cs - ct.prodP) / Math.max(0.1, y.p * m.p * itemMul(b, e, ct))),
                ) + ' R';
        const ds = UN[b]
          ? UN[b].s
            ? 'Stärke ' +
              UN[b].s +
              ' · Bew. ' +
              UN[b].mv +
              (UN[b].gp ? ' · Schießpulver' : '') +
              (UN[b].siege ? ' · ×2 gegen Städte' : '')
            : b === 'settler'
              ? 'Gründet Städte, kostet 1 Einw.'
              : b === 'worker'
                ? 'Baut Straßen und Ausbauten'
                : 'Erkundet, Bew. 3'
          : BU[b]
            ? BU[b].d
            : 'Produktion → Gold';
        const why = b !== 'wealth' && !canBuild(ct, b) ? whyNot(ct, b) || 'nicht möglich' : null;
        const oth =
          BU[b] && BU[b].w
            ? G.cities
                .filter((x) => x.civ !== 0 && x.build === b && met(0, x.civ))
                .map((x) => civ(x.civ).name)
            : [];
        const inQ = (ct.q || []).includes(b) && !UN[b];
        return `<div class="optw"><button class="opt ${b === k ? 'on' : ''}" data-act="build:${b}" ${why ? 'disabled' : ''} style="${why ? 'opacity:.5' : ''}${BU[b] && BU[b].w ? ';border-color:#a88a2a' : ''}"><b>${UN[b] ? `<span class="bic">${isvg(b, 28)}</span>` : ''}${itemName(b)}${b === sg && b !== k ? '<em class="rec">Empfehlung</em>' : ''}${inQ ? '<em class="rec">in der Bauliste</em>' : ''}</b><small>${BU[b] && BU[b].w ? 'Weltwunder · ' : ''}${why ? why + ' · ' : ''}${ds}${t && !why ? ' · ' + t : ''}${oth.length ? ' · im Bau bei ' + oth.join(', ') : ''}</small></button>${why || b === 'wealth' || inQ ? '' : `<button class="qadd" data-act="qadd:${b}" aria-label="${itemName(b)} zur Bauliste">＋</button>`}</div>`;
      })
      .join('')}</div>
${
  Object.keys(ct.blds).length
    ? `<h4>Gebäude</h4><div class="tags">${Object.keys(ct.blds)
        .filter((b) => !Object.keys(ct.blds).some((x) => BU[x] && BU[x].repl === b))
        .map((b) =>
          BU[b].w && WPIC[b]
            ? `<button class="wtag" data-act="wview:${b}" aria-label="Bild von ${BU[b].n} ansehen">🏛️ ${BU[b].n}</button>`
            : `<span>${BU[b].n}</span>`,
        )
        .join('')}</div>`
    : ''
}
${canRaze ? `<div class="acts"><button class="btn" data-act="razeask:${ct.id}">Stadt niederbrennen …</button></div>` : ''}`;
  } else if (sheet.k === 'tile') {
    const i = sheet.i,
      T = G.tiles[i],
      y = tY(i),
      ct = cityAt(i),
      u = unitAt(i),
      nU = unitsAt(i).length,
      vv = visible()[i];
    h = `<div class="sh-h"><div><h2>${ct ? esc(ct.name) : TER[T.t].n}</h2><span>${ct ? civ(ct.civ).name + ' · Größe ' + ct.pop : T.r && resVis(T.r, 0) ? RES[T.r].n + (RES[T.r].lux ? ' (Luxusgut, +4 Zufriedenheit)' : RES[T.r].strat ? ' (strategisch, ' + RES[T.r].u + ')' : '') : ''}</span></div>${X_}</div>
<p class="hint">${TER[T.t].n}${T.road ? ' mit Straße' : ''}${T.rv != null ? ' am Fluss (+1 Gold)' : ''}: ${y.f} Nahrung, ${y.p} Produktion, ${y.g} Gold${TER[T.t].def ? ' · Verteidigung +' + TER[T.t].def * 100 + ' %' : ''}${T.t !== 'water' ? ' · Bewegung ' + (T.road ? '⅓ auf Straßen' : TER[T.t].mv) : ''}${T.own >= 0 ? ' · Gebiet von ' + civ(T.own).name : ''}${T.r && IMP[T.r] && resVis(T.r, 0) ? ' · Ausbau ' + IMP[T.r].n + (T.imp ? ' vorhanden' : ' möglich (' + IMP[T.r].d + ', ab ' + TD[IMP[T.r].t].n + ')') : ''}${T.own > 0 && !civ(T.own).rebel && met(0, T.own) ? (atWar(0, T.own) ? ' · Krieg mit ' + civ(T.own).name : ' · Frieden mit ' + civ(T.own).name + ' (Angriff erst nach Kriegserklärung)') : ''}${u && vv ? ' · ' + (nU > 1 ? nU + ' Einheiten' : 'Einheit: ' + UN[u.type].n) + ' (' + (civ(u.civ).rebel ? 'Rebellen' : civ(u.civ).name) + ')' : ''}</p>`;
  }
  el.innerHTML = h;
}
// Leiste mit allen Einheiten auf demselben Feld; Tippen wählt sie aus
function stackRow(u) {
  const us = unitsAt(u.i);
  if (us.length < 2 || u.ship != null) return '';
  return `<div class="stack"><small>Auf diesem Feld (${us.length}/${STACK}):</small><div>${us
    .map(
      (x) =>
        `<button class="sti${x === u ? ' on' : ''}" data-act="pick:${x.id}" aria-label="${UN[x.type].n}, ${x.hp} LP" style="color:${civ(x.civ).color}">${isvg(x.type, 30)}<span>${UN[x.type].n.split(' ')[0]}${x.mp > 0 ? '' : ' ✓'}</span><i class="hpbar" aria-hidden="true"><i style="width:${x.hp}%;background:var(--${x.hp > 66 ? 'good' : x.hp > 33 ? 'warn' : 'bad'})"></i></i><span class="hpn">${x.hp} LP</span></button>`,
    )
    .join('')}</div></div>`;
}
let lastFocus = null;
export function render() {
  if (!G) return;
  renderTip();
  if (sel && !G.units.includes(sel)) select(null);
  if (sel) {
    setHl(sel.civ === 0 ? (sel.mp > 0 ? reach(sel) : { mv: new Set(), at: new Set() }) : null);
    if (hl) {
      if (sel.type === 'settler') hl.sites = siteSuggest(sel);
      if (hl.at.size) {
        hl.prob = new Map();
        for (const i of hl.at) hl.prob.set(i, winProb(sel, i).w);
      }
    }
  } else setHl(null);
  // Auswahl in die Mitte holen: neue Auswahl, wenn sie nicht mittig liegt; sonst nur, wenn sie an den Rand gerät
  const fk = sel ? 'u' + sel.id : sheet.k === 'city' ? 'c' + sheet.id : null,
    fi = sel ? sel.i : sheet.k === 'city' ? (G.cities.find((c) => c.id === sheet.id) || {}).i : null;
  if (fk && fi != null) focusOn(fi, fk !== lastFocus ? 0.25 : 0.12);
  lastFocus = fk;
  draw();
  topbar();
  renderSheet();
  const ms = mainState();
  $('#main').textContent = ms[0];
  // Alle Einheiten haben Befehle: Knopf hervorheben und einmal pro Runde Bescheid geben
  $('#main').classList.toggle('ready', ms[1] === 'end');
  if (ms[1] === 'end' && G.endHint !== G.turn && unitsOf(0).length) {
    G.endHint = G.turn;
    toast('Alle Einheiten haben ihre Befehle – du kannst die Runde beenden.');
  }
  $('#undoBtn').hidden = !undo.length;
}
// Farbe des Streifens: grün = gute, rot = schlechte, grau = neutrale Meldung
const BAD =
  /Krieg|empört|gebrochen|hungert|schrumpft|abgetreten|geplatzt|Rebellen|plünder|untergegangen|aufgelöst|Hinterhalt|Achtung|nieder\.|Zugriff erneuern|fehlgeschlagen|verloren|Aufruhr|Unruhe|lässt sich nicht|kein gültiger|beschädigt|Kein Zugriff|zu wenig|Räuber|greifen an|Seuche|Dürre|Brand/i;
const GOOD =
  /fertig|errichtet|vollendet|wächst|Erforscht|Frieden|vereinbart|angenommen|aufgerüstet|gekauft|Erfolg|Gespeichert|geladen|gewählt|installiert|Schatz|Ruine erkundet|Geschenk|freigeschaltet|Sieg|Erster Kontakt|abgewehrt|erneuert/i;
export function toneOf(m) {
  const me = G && G.civs ? P().name : null;
  // Eroberungen und Weltwunder: gut, wenn wir es sind, sonst schlecht
  if (/erobert/.test(m)) return me && m.startsWith(me + ' ') ? 'good' : 'bad';
  if (/^Weltwunder:/.test(m)) return me && m.startsWith(`Weltwunder: ${me} `) ? 'good' : 'bad';
  if (/fällt im Angriff/.test(m)) return 'neutral';
  if (BAD.test(m)) return 'bad';
  if (GOOD.test(m)) return 'good';
  return 'neutral';
}
export function toast(m, tone) {
  const t = document.createElement('div');
  t.className = 'tst ' + (tone || toneOf(m));
  t.textContent = m;
  t.onclick = () => t.remove();
  $('#toast').appendChild(t);
  setTimeout(() => t.remove(), 3800);
  while ($('#toast').children.length > 3) $('#toast').firstChild.remove();
}
export function showNotes() {
  const n = [...new Set(notes)];
  setNotes([]);
  n.slice(-3).forEach((m) => toast(m));
}
