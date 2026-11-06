/**
 * Seed es_ES locale files from en_US (structure + English copy as base).
 * Run translate-main-locale-es.mjs afterward for Spanish strings.
 *
 * Usage: node scripts/seed-es-locale.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const localeDir = path.join(root, 'src/intl/locales');

const LANG_LABELS = {
  zh_CN: 'Español',
  zh_TW: 'Español',
  en_US: 'Español',
  ko_KR: 'Español',
  ja_JP: 'Español',
  es_ES: 'Español'
};

function copyJson(src, dest) {
  fs.copyFileSync(src, dest);
  console.log(`Copied ${path.relative(root, src)} -> ${path.relative(root, dest)}`);
}

// Main locale
copyJson(path.join(localeDir, 'en_US.json'), path.join(localeDir, 'es_ES.json'));

// Custom page packs
const presetPackDir = path.join(localeDir, 'custom_page_presets/packs');
const templatePackDir = path.join(localeDir, 'custom_page_templates/packs');
copyJson(
  path.join(presetPackDir, 'en_US.json'),
  path.join(presetPackDir, 'es_ES.json')
);
copyJson(
  path.join(templatePackDir, 'en_US.json'),
  path.join(templatePackDir, 'es_ES.json')
);

// Add lang_es_ES to common_nav in every main locale
for (const locale of Object.keys(LANG_LABELS)) {
  const filePath = path.join(localeDir, `${locale}.json`);
  if (!fs.existsSync(filePath)) continue;
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  json.common_nav = {
    ...(json.common_nav ?? {}),
    lang_es_ES: LANG_LABELS[locale]
  };
  fs.writeFileSync(filePath, `${JSON.stringify(json, null, 2)}\n`);
}

console.log('Seeded es_ES locale files and lang_es_ES labels.');
