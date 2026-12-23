import { describe, expect, it } from 'vitest';
import { riverFlow, riverSegments, riverWidth } from '../src/render/river.js';
import { G } from '../src/state.js';
import { createGame } from '../src/rules/turn.js';

describe('Flüsse', () => {
  it('werden zur Mündung hin breiter und bleiben lückenlos', () => {
    for (let n = 0; n < 5; n++) {
      createGame(3, 1, 1, null, [], { size: 1, type: 'cont' });
      const { flow } = riverFlow(G.tiles);
      const segs = riverSegments(G.tiles);
      for (const s of segs) {
        for (const p of s.pts) expect(p.every(Number.isFinite)).toBe(true);
        const next = segs.find((x) => x.i === s.j);
        if (!next) continue;
        expect(flow.get(s.j)).toBeGreaterThan(flow.get(s.i));
        const a = s.pts.at(-1),
          b = next.pts[0];
        expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.01);
      }
    }
    expect(riverWidth(9)).toBeGreaterThan(riverWidth(1));
  });
});
