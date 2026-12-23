// Findet vergessene Importe und Tippfehler in Namen, bevor sie im Spiel abstürzen
import { describe, it, expect } from 'vitest';
import { ESLint } from 'eslint';

describe('Code-Prüfung', () => {
  it('keine undefinierten Namen in src/', async () => {
    const res = await new ESLint().lintFiles(['src/**/*.js']);
    const errs = res.flatMap((r) =>
      r.messages.map((m) => `${r.filePath.split('/src/')[1]}:${m.line} ${m.message}`),
    );
    expect(errs).toEqual([]);
  }, 60000);
});
