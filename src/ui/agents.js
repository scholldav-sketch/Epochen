// Oberfläche für Händler und Spione: Knöpfe im Einheitenfenster, Wahl des Handelswegs, Spionage.
import { ySvg } from '../render/icons.js';
import { BU, UN } from '../data.js';
import {
  actChance,
  catchChance,
  exfiltrate,
  guardsIn,
  homeOf,
  routeCap,
  setRoute,
  spyAct,
  spyActs,
  stopRoute,
  tradeOptions,
  tradersOf,
} from '../rules/agents.js';
import { cityY, itemName } from '../rules/economy.js';
import { G, civ, unitsAt } from '../state.js';
import { esc } from '../util.js';
import { openModal } from './modals.js';
import { setModalKind } from './uistate.js';

const city = (id) => G.cities.find((c) => c.id === id);
const pct = (x) => Math.round(x * 100) + ' %';

// Ertrag eines Handelswegs in Worten
export function yieldTxt(y) {
  const p = [`+${y.me} Gold hin, +${y.back} zurück`];
  if (y.them) p.push(`Partner +${y.them}`);
  if (y.sci) p.push(`+${y.sci} Forschung`);
  p.push(`etwa ${y.turns} R je Strecke`);
  if (y.sea) p.push('teils per Schiff');
  return p.join(' · ');
}

// Knöpfe und Hinweise für das Einheitenfenster
export function agentSheet(u, acts, hs) {
  const d = UN[u.type];
  if (d.trade) {
    const home = homeOf(u);
    if (u.route) {
      const dst = city(u.route.to);
      acts.unshift(`<button class="btn" data-act="trstop">Handelsweg beenden</button>`);
      if (dst && home)
        hs.unshift(
          `Handelsweg ${esc(home.name)} ⇄ ${esc(dst.name)}${dst.civ !== u.civ ? ' (' + civ(dst.civ).name + ')' : ''}: ${yieldTxt(u.route.y)}. Unterwegs ${u.route.back ? 'nach Hause' : 'nach ' + esc(dst.name)}.`,
        );
    } else {
      acts.unshift(
        `<button class="btn pri" data-act="troute" ${home ? '' : 'disabled'}>Handelsweg wählen</button>`,
      );
      hs.unshift(
        home
          ? `Heimatstadt ${esc(home.name)}. Wähle eine Partnerstadt – der Händler pendelt dann von selbst. Fremde Städte bringen mehr und etwas Forschung.`
          : 'Zieh den Händler in eine eigene Stadt, um von dort einen Handelsweg zu beginnen.',
      );
    }
    return;
  }
  if (d.spy) {
    if (u.in != null) {
      const ct = city(u.in);
      if (!ct) return;
      acts.unshift(
        ...spyActs(u).map(
          (a) =>
            `<button class="btn ${a.ok && a.k !== 'look' ? 'pri' : ''}" data-act="spyact:${a.k}" ${a.ok ? '' : 'disabled'}>${a.n}${a.ok ? '' : ' · ab Runde ' + a.t}<small style="display:block;font-weight:400;opacity:.8">${esc(a.d)}</small></button>`,
        ),
        `<button class="btn" data-act="spyleave">Zurückziehen</button>`,
      );
      hs.unshift(
        `Seit ${u.t || 0} Runden unerkannt in ${esc(ct.name)} (${civ(ct.civ).name}). Gefahr, entdeckt zu werden: ${pct(catchChance(u, ct))} pro Runde – sie wächst mit jeder Runde. Erfolgschance einer Aktion: ${pct(actChance(u, ct))}. Nach einer Aktion kehrt dein Spion heim.`,
      );
      return;
    }
    const ct = G.cities.find((c) => c.i === u.i && c.civ === u.civ);
    if (ct) {
      acts.unshift(
        `<button class="btn ${u.guard ? '' : 'pri'}" data-act="spyguard">${u.guard ? 'Abwehr beenden' : 'Abwehr in ' + esc(ct.name)}</button>`,
      );
      if (u.guard)
        hs.unshift(
          `Auf Abwehr: Fremde Spione in ${esc(ct.name)} werden viel öfter entdeckt und scheitern häufiger.`,
        );
    }
    hs.unshift('Zieh den Spion in eine fremde Stadt (auch im Krieg), um sie zu unterwandern.');
  }
}

// Wahl der Partnerstadt
export function routeModal(u) {
  setModalKind('route');
  const home = homeOf(u),
    os = tradeOptions(u);
  const used = home ? tradersOf(home) : 0;
  const rows = os
    .map(
      (o) =>
        `<button class="card av" data-act="trset:${o.ct.id}"><b>${esc(o.ct.name)}</b><small>${o.ct.civ === u.civ ? 'eigene Stadt' : civ(o.ct.civ).name} · ${o.ct.pop} Einw.</small><span class="meta">${yieldTxt(o.y)}</span></button>`,
    )
    .join('');
  openModal(
    'Handelsweg wählen',
    `<p class="sub">Von ${home ? esc(home.name) : '—'} aus (Handelswege dieser Stadt: ${used}/${home ? routeCap(home) : 1}). Der Händler pendelt von selbst hin und zurück. Im Krieg können Feinde ihn überfallen; auf hoher See drohen Stürme.</p>${
      os.length
        ? `<div class="grid">${rows}</div>`
        : '<p class="hint">Keine erreichbare Partnerstadt. Fremde Städte müssen bekannt sein und dürfen nicht im Krieg mit dir liegen. Übers Wasser geht es erst mit Seefahrt (Küste) oder Navigation (offenes Meer).</p>'
    }<div class="acts"><button class="btn" data-act="mclose">Abbrechen</button></div>`,
  );
}
export function routeSet(u, id) {
  return setRoute(u, id);
}
export function routeStop(u) {
  stopRoute(u);
}

// Spionage ausführen; Auskundschaften zeigt die Stadt
export function spyDo(u, k) {
  if (k === 'look') return lookModal(u);
  const r = spyAct(u, k);
  if (r) {
    setModalKind('spy');
    openModal(
      'Spionage',
      `<p>${esc(r)}</p><div class="acts"><button class="btn pri" data-act="mclose">Weiter</button></div>`,
    );
  }
  return r;
}
function lookModal(u) {
  const ct = city(u.in);
  if (!ct) return;
  setModalKind('spy');
  const o = civ(ct.civ),
    y = cityY(ct),
    bl = Object.keys(ct.blds)
      .filter((k) => BU[k])
      .map((k) => BU[k].n),
    us = unitsAt(ct.i).filter((x) => x.civ === ct.civ);
  openModal(
    `${esc(ct.name)} ausgekundschaftet`,
    `<p class="sub">${o.name} · ${ct.pop} Einwohner · Schatzkammer des Reiches: ${Math.floor(o.gold)} Gold</p>
<div class="yl" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div><b>${Math.round(y.f)}</b>${ySvg('f')}</div><div><b>${Math.round(y.p)}</b>${ySvg('p')}</div><div><b>${Math.round(y.g)}</b>${ySvg('g')}</div></div>
<p><b>Baut gerade:</b> ${esc(itemName(ct.build))}${ct.build ? ` (${Math.floor(ct.prodP)} angespart)` : ''}</p>
<p><b>Gebäude:</b> ${bl.length ? esc(bl.join(', ')) : 'keine'}</p>
<p><b>Truppen in der Stadt:</b> ${us.length ? esc(us.map((x) => UN[x.type].n).join(', ')) : 'keine'}</p>
<p><b>Abwehr:</b> ${guardsIn(ct) ? guardsIn(ct) + ' Spion(e) auf Abwehr' : 'keine erkennbar'}</p>
<div class="acts"><button class="btn pri" data-act="mclose">Weiter</button></div>`,
  );
}
export function spyLeave(u) {
  exfiltrate(u);
}
