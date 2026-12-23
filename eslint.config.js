// Nur eine Prüfung: keine undefinierten Namen (z. B. vergessene Importe)
import globals from 'globals';
export default [
  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.browser, __APP_VERSION__: 'readonly' },
    },
    rules: { 'no-undef': 'error' },
  },
];
