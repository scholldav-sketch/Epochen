// Eingabe: Tippen, Wischen, Zoomen, Rundenende.
import { snd } from '../audio.js';
import { UN } from '../data.js';
import { dist, pick } from '../hex.js';
import { center, clampView, cv, draw, fitView, view } from '../render/canvas.js';
import { atWar, meetCheck } from '../rules/diplomacy.js';
import { polAvail } from '../rules/tech.js';
import { createGame, hotEnd, runTurn } from '../rules/turn.js';
import { passScreen } from './hotseat.js';
import { canEnter, spyTarget, hostileAt, moveUnit, passable, path, visible } from '../rules/units.js';
import { save } from '../save.js';
import { G, P, cityAt, hooks, logMine, notes, unitAt, unitsAt } from '../state.js';
import { nextOffer } from './audience.js';
import { achCheck } from './achieve.js';
import { mainState, nextUnits, render, select, showNotes, toast } from './hud.js';
import {
  assignDiff,
  assignSpeed,
  diff,
  drag,
  hl,
  pinch,
  ptr,
  sel,
  setDrag,
  setPinch,
  setSel,
  setSheet,
  setUndo,
  sheet,
  speed,
  undo,
} from './uistate.js';
import { $ } from '../util.js';
import { peopleModal } from './modals.js';

export function newGame(n, d, sp, pk, op, mo) {
  if (!createGame(n, d, sp, pk, op, mo)) {
    toast('Karte konnte nicht erzeugt werden – bitte erneut versuchen.');
    return;
  }
  setSel(G.units[0]);
  setSheet({ k: 'unit' });
  $('#start').hidden = true;
  fitView();
  center(sel.i);
  render();
  save();
  if (G.hot) passScreen();
  // wer welches Volk spielt, zeigt das Herrscherbild zu Beginn (wichtig bei Zufallswahl)
  else peopleModal(true);
}
export function endTurn() {
  if (G.over) return;
  setSel(null);
  setSheet({ k: 'none' });
  setUndo([]);
  if (G.hot) {
    hotEnd();
    save();
    render();
    if (!G.over) passScreen();
    return;
  }
  runTurn();
  achCheck();
  save();
  if (G.over) {
    render();
    return;
  }
  snd('turn');
  render();
  showNotes();
  const n = nextUnits();
  if (n.length) {
    select(n[0]);
    render();
  }
  nextOffer();
}
// ---------- Runden durchspielen, bis etwas passiert (langer Druck auf „Runde beenden“) ----------
let skipping = false;
const IMPORTANT =
  /fertig|errichtet|Weltwunder|Krieg|erobert|verloren|Aufruhr|Rebell|gegründet|Achtung|Ruine|Versprechen|wächst nicht|hungert/i;
function enemyNear() {
  const vis = visible(),
    mine = [
      ...G.cities.filter((c) => c.civ === 0).map((c) => c.i),
      ...G.units.filter((u) => u.civ === 0).map((u) => u.i),
    ];
  return G.units.some((u) => {
    if (u.civ === 0 || !vis[u.i] || !UN[u.type].s) return false;
    const c = G.civs[u.civ];
    if (!c.rebel && !atWar(0, u.civ)) return false;
    return mine.some((j) => dist(j, u.i) <= 3);
  });
}
function stopReason(log0) {
  if (G.over) return 'Das Spiel ist zu Ende.';
  if (!$('#modal').hidden) return '';
  const k = mainState()[1];
  if (k === 'tech') return 'Neue Forschung wählen.';
  if (k === 'city') return 'Eine Stadt braucht einen Bauauftrag.';
  if (k === 'next') return 'Einheiten warten auf Befehle.';
  const fresh = [];
  for (const e of G.log) {
    if (e === log0) break;
    if (logMine(e)) fresh.push(e.m);
  }
  const hit = fresh.find((m) => IMPORTANT.test(m));
  if (hit) return hit;
  if (polAvail(P())) return 'Genug Kultur für eine neue Politik.';
  if (enemyNear()) return 'Feindliche Einheiten in der Nähe!';
  return null;
}
export function skipStop() {
  skipping = false;
}
export async function skipTurns(max = 30) {
  if (skipping || G.over || G.hot || mainState()[1] !== 'end') return;
  skipping = true;
  const bar = $('#skipBar');
  bar.hidden = false;
  let n = 0,
    why = null;
  while (skipping && n < max) {
    const log0 = G.log[0];
    bar.textContent = `Runde ${G.turn + 1} läuft … (tippen zum Anhalten)`;
    endTurn();
    n++;
    why = stopReason(log0);
    if (why !== null) break;
    await new Promise((r) => setTimeout(r, 380));
  }
  skipping = false;
  bar.hidden = true;
  if (why) toast(`${n} ${n === 1 ? 'Runde' : 'Runden'} gespielt · ${why}`);
  else if (n >= max) toast(`${n} Runden gespielt.`);
}
export function mv(u, i) {
  setTimeout(() => {
    meetCheck();
    showNotes();
    if ($('#modal').hidden) nextOffer();
  }, 0);
  const s0 = {
    u,
    i: u.i,
    mp: u.mp,
    fort: u.fort,
    goto: u.goto,
    auto: u.auto,
    work: u.work,
    sleep: u.sleep,
    seen: G.seen.slice(),
  };
  u.auto = false;
  moveUnit(u, i, false);
  if (u.i !== s0.i || u.goto !== s0.goto) undo.push(s0);
  u.skip = 0;
  select(u);
  // Rundenende-Komfort: Hat die Einheit keine Bewegung mehr, kurz danach zur nächsten springen
  if (u.mp <= 0 || u.goto != null) {
    setTimeout(() => {
      if (sel !== u || G.over || !$('#modal').hidden) return;
      const n = nextUnits().filter((x) => x !== u);
      if (!n.length) return render();
      select(n[0]);
      center(n[0].i);
      render();
    }, 450);
  }
}
export function tap(i) {
  if (i < 0 || G.over) return;
  const u = unitAt(i),
    ct = cityAt(i),
    vv = visible()[i];
  if (
    sel &&
    sel.civ === 0 &&
    u &&
    u.civ === 0 &&
    u !== sel &&
    UN[u.type].cargo &&
    !UN[sel.type].naval &&
    sel.mp > 0 &&
    sel.ship == null &&
    dist(sel.i, i) === 1
  ) {
    if (G.units.filter((x) => x.ship === u.id).length < UN[u.type].cargo) {
      setUndo([]);
      sel.ship = u.id;
      sel.i = u.i;
      sel.mp = 0;
      sel.goto = null;
      sel.fort = false;
      notes.push(`${UN[sel.type].n} ist an Bord der ${UN[u.type].n}.`);
      hooks.snd('click');
      select(u);
      showNotes();
      return render();
    }
    notes.push('Das Schiff ist voll.');
    showNotes();
  }
  const own = unitsAt(i).filter((x) => x.civ === 0);
  if (own.length) {
    // Auf einen eigenen Stapel ziehen, wenn er in Reichweite ist und Platz hat
    if (sel && sel.civ === 0 && !own.includes(sel) && sel.mp > 0 && hl && hl.mv && hl.mv.has(i)) {
      mv(sel, i);
      return render();
    }
    // Erneutes Tippen wechselt durch den Stapel, danach öffnet sich die Stadt
    if (own.includes(sel)) {
      if (own.length > 1) G.tutStack = 1;
      const k = own.indexOf(sel);
      if (k < own.length - 1) select(own[k + 1]);
      else if (ct && ct.civ === 0) {
        select(null);
        setSheet({ k: 'city', id: ct.id });
      } else select(own[0]);
    } else select(own.find((x) => x.mp > 0 && !x.sleep && !x.fort && !x.work) || own[0]);
    return render();
  }
  // Spion: in eine fremde Stadt einschleichen
  if (sel && sel.civ === 0 && sel.mp > 0 && sel.in == null && spyTarget(sel, i) && path(sel, i)) {
    mv(sel, i);
    return render();
  }
  // eigener Spion in einer fremden Stadt: antippen wählt ihn aus
  if (ct && ct.civ !== 0) {
    const sp = G.units.find((x) => x.civ === 0 && x.in === ct.id);
    if (sp) {
      select(sp);
      return render();
    }
  }
  if (sel && sel.civ === 0 && sel.mp > 0 && G.seen[i]) {
    if (hostileAt(i, 0) && vv && UN[sel.type].s > 0) {
      if (hl && hl.at.has(i)) {
        setSheet({ k: 'atk', i });
        return render();
      }
      if (path(sel, i)) {
        mv(sel, i);
        return render();
      }
    } else if (
      canEnter(sel, i) &&
      !hostileAt(i, 0) &&
      !(unitAt(i) && unitAt(i).civ !== 0) &&
      !(cityAt(i) && cityAt(i).civ !== 0)
    ) {
      mv(sel, i);
      return render();
    }
  }
  if (ct && ct.civ === 0) {
    select(null);
    setSheet({ k: 'city', id: ct.id });
    return render();
  }
  if (G.seen[i]) {
    select(null);
    setSheet({ k: 'tile', i });
    render();
  }
}
export function zoomAt(sx, sy, nz) {
  if (!isFinite(nz)) return;
  nz = Math.max(0.45, Math.min(2.6, nz));
  const wx = sx / view.z + view.x,
    wy = sy / view.z + view.y;
  view.z = nz;
  view.x = wx - sx / nz;
  view.y = wy - sy / nz;
  clampView();
  draw();
}
export function pend(e) {
  if (!ptr.has(e.pointerId)) return;
  ptr.delete(e.pointerId);
  if (ptr.size < 2) setPinch(null);
  if (ptr.size === 0) {
    if (drag && !drag.moved && e.type === 'pointerup' && G) {
      const r = cv.getBoundingClientRect();
      tap(pick((e.clientX - r.left) / view.z + view.x, (e.clientY - r.top) / view.z + view.y));
    }
    setDrag(null);
  } else if (drag) {
    const [a] = [...ptr.values()];
    setDrag({ x: a.x, y: a.y, vx: view.x, vy: view.y, moved: true });
  }
}
export function setSpeed(n) {
  assignSpeed(n);
  [...$('#speed').children].forEach((x) => x.classList.toggle('on', +x.dataset.n === n));
}
export function setDiff(n) {
  assignDiff(n);
  [...$('#diff').children].forEach((x) => x.classList.toggle('on', +x.dataset.n === n));
}
export function alertStart(m) {
  $('#startMsg').textContent = m;
}
