// Kampf-Animationen.
import { R, hxy } from '../hex.js';
import { cx, draw } from './canvas.js';
import { G } from '../state.js';

export const anims = [];
export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export let animRun = false;
export function anim(i, t, c) {
  if (!t || RM || !G || !G.seen[i]) return;
  anims.push({ i, t, c, t0: performance.now() + Math.min(anims.length, 6) * 120 });
}
export function animLoop() {
  if (!anims.length) {
    animRun = false;
    return;
  }
  animRun = true;
  draw();
  requestAnimationFrame(animLoop);
}
export function drawAnims() {
  const now = performance.now();
  for (let k = anims.length - 1; k >= 0; k--) {
    const a = anims[k],
      p = (now - a.t0) / 1100;
    if (p > 1) {
      anims.splice(k, 1);
      continue;
    }
    if (p < 0) continue;
    const [px, py] = hxy(a.i);
    cx.globalAlpha = Math.max(0, 1 - p);
    if (p < 0.25) {
      cx.beginPath();
      cx.arc(px, py, R * (0.4 + p * 2), 0, 7);
      cx.strokeStyle = a.c;
      cx.lineWidth = 3;
      cx.stroke();
    }
    cx.font = '700 15px Rubik,sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.lineWidth = 3;
    cx.strokeStyle = 'rgba(0,0,0,.8)';
    cx.strokeText(a.t, px, py - R * 0.2 - p * 26);
    cx.fillStyle = a.c;
    cx.fillText(a.t, px, py - R * 0.2 - p * 26);
    cx.globalAlpha = 1;
  }
}
