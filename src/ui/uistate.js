// Zustand der Bedienoberfläche (Auswahl, offene Fenster).

export let sel = null;
export let sheet = { k: 'none' };
export let hl = null;
export let opp = 2;
export let diff = 1;
export let speed = 1;
export let undo = [];
export let dl = null;
export let modalKind = null;
export let pendWar = null;
export let curOffer = null;
export let aud = null;
export const ptr = new Map();
export let drag = null;
export let pinch = null;
export function setSel(v) {
  return (sel = v);
}
export function setSheet(v) {
  return (sheet = v);
}
export function setHl(v) {
  return (hl = v);
}
export function setOpp(v) {
  return (opp = v);
}
export function assignDiff(v) {
  return (diff = v);
}
export function assignSpeed(v) {
  return (speed = v);
}
export function setUndo(v) {
  return (undo = v);
}
export function setDl(v) {
  return (dl = v);
}
export function setModalKind(v) {
  return (modalKind = v);
}
export function setPendWar(v) {
  return (pendWar = v);
}
export function setCurOffer(v) {
  return (curOffer = v);
}
export function setAud(v) {
  return (aud = v);
}
export function setDrag(v) {
  return (drag = v);
}
export function setPinch(v) {
  return (pinch = v);
}
