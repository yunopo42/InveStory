// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // Metro, model dosyalarını yalnızca sabit yazılmış `require` ile paketler.
    files: ['**/models/manifest.ts'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    // `primitive` bir ekran bileşeni değil, three nesnesidir.
    files: ['**/features/village/world/*.tsx'],
    rules: { 'react/no-unknown-property': 'off' },
  },
  {
    // Deno'da çalışır: paketi `npm:` ile, dosyayı uzantısıyla ister.
    files: ['**/functions/*/index.ts'],
    rules: { 'import/no-unresolved': 'off' },
  },
  {
    ignores: ['dist/*'],
  },
]);
