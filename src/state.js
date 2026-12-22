// Spielzustand G, Ereignis-Hooks und Zugriffsfunktionen.
import { SPEED, UN } from './data.js';

export function SM() {
  return SPEED[G.speed ?? 0].m;
}
// getrennte Tempofaktoren: Forschung, Einheiten, Gebäude
export function SMT() {
  const s = SPEED[G.speed ?? 0];
  return s.t ?? s.m;
}
export function SMU() {
  const s = SPEED[G.speed ?? 0];
  return s.u ?? s.m;
}
export function SMB() {
  const s = SPEED[G.speed ?? 0];
  return s.b ?? s.m;
}
export const hooks = {
  cityRemoved() {},
  unitRemoved() {},
  anim() {},
  snd() {},
  captured() {},
  gameOver() {},
};
export let G = null;
export let notes = [];
export let rnd = Math.random;
// für Tests: Zufall festlegen
export function setRnd(f) {
  rnd = f || Math.random;
}
export function idx(x, y) {
  return y * G.W + x;
}
export function X(i) {
  return i % G.W;
}
export function Y(i) {
  return Math.floor(i / G.W);
}
export function civ(id) {
  return G.civs[id];
}
export function P() {
  return G.civs[0];
}
export function citiesOf(id) {
  return G.cities.filter((c) => c.civ === id);
}
export function unitsOf(id) {
  return G.units.filter((u) => u.civ === id);
}
// Spione in einer fremden Stadt (u.in = Stadt) stehen nicht auf der Karte
export function unitAt(i) {
  return G.units.find((u) => u.i === i && u.ship == null && u.in == null);
}
// Stapel: bis zu STACK Einheiten desselben Reiches pro Feld (eingeschiffte zählen nicht)
export const STACK = 5;
export function unitsAt(i) {
  return G.units.filter((u) => u.i === i && u.ship == null && u.in == null);
}
// Händler und Spione (ghost) zählen nicht und blockieren niemanden
export function room(i, cid, except) {
  const us = unitsAt(i).filter((u) => u !== except && !UN[u.type].ghost);
  return us.length < STACK && us.every((u) => u.civ === cid);
}
export function cityAt(i) {
  return G.cities.find((c) => c.i === i);
}
export function log(cid, m, imp) {
  G.log.unshift({ t: G.turn, m });
  if (G.log.length > 150) G.log.length = 150;
  if (!G.hot) {
    if (cid === 0 || imp) notes.push(m);
    return;
  }
  // Hotseat: jeder Mensch bekommt seine Nachrichten; wer nicht am Zug ist, ins Postfach
  for (const c of G.civs) {
    if (c.ai || c.rebel || !c.alive || (c.id !== cid && !imp)) continue;
    if (c.id === 0) notes.push(m);
    else (c.inbox = c.inbox || []).push(m);
  }
}
export function setG(v) {
  return (G = v);
}
export function setNotes(v) {
  return (notes = v);
}
