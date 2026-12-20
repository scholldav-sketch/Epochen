// Wacht über die Schichtung: Spiellogik darf nie Bildschirm, Zeichnen oder Ton importieren.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const LOGIC = ['data.js', 'state.js', 'hex.js', 'map.js', 'save.js', 'ai.js', 'rules'];
const FORBIDDEN = /from '(\.\.?\/)+(ui|render)\/|from '(\.\.?\/)+(audio|util|main)\.js'/;

function files(p) {
  const full = path.join('src', p);
  return fs.statSync(full).isDirectory() ? fs.readdirSync(full).map((f) => path.join(full, f)) : [full];
}

describe('Architektur', () => {
  for (const f of LOGIC.flatMap(files)) {
    it(`${f} importiert nichts aus der Oberfläche`, () => {
      expect(fs.readFileSync(f, 'utf8')).not.toMatch(FORBIDDEN);
    });
  }
  it('data.js hat keine Abhängigkeiten', () => {
    expect(fs.readFileSync('src/data.js', 'utf8')).not.toMatch(/^import /m);
  });
});
