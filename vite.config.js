import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// Service Worker der Web-App mit Versionsnummer ausliefern (dist/sw.js)
function serviceWorker() {
  return {
    name: 'epochen-sw',
    apply: 'build',
    generateBundle() {
      const src = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8').replace(
        '__VERSION__',
        pkg.version,
      );
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

// Baut das Spiel zu einer einzigen HTML-Datei (für den Artefakt-Link, die Web-App und Capacitor).
// Musik, Symbole, Manifest und Service Worker liegen daneben.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [viteSingleFile(), serviceWorker()],
  build: { target: 'es2020' },
  test: { environment: 'node' },
});
