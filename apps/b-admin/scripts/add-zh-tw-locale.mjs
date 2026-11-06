import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const localeDir = path.join(root, 'src/intl/locales');

const zhCNPath = path.join(localeDir, 'zh_CN.json');
const zhTWPath = path.join(localeDir, 'zh_TW.json');
const zhCN = JSON.parse(fs.readFileSync(zhCNPath, 'utf8'));

// Initial zh_TW is seeded from zh_CN to guarantee key completeness.
const zhTW = JSON.parse(JSON.stringify(zhCN));
zhTW.common_nav = {
  ...(zhTW.common_nav ?? {}),
  lang_zh_TW: '繁體中文'
};

fs.writeFileSync(zhTWPath, JSON.stringify(zhTW, null, 2) + '\n');

const navLanguageLabels = {
  zh_CN: '繁體中文',
  en_US: '繁體中文',
  ko_KR: '繁體中文',
  ja_JP: '繁體中文',
  zh_TW: '繁體中文'
};

for (const locale of Object.keys(navLanguageLabels)) {
  const filePath = path.join(localeDir, `${locale}.json`);
  const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  json.common_nav = {
    ...(json.common_nav ?? {}),
    lang_zh_TW: navLanguageLabels[locale]
  };
  fs.writeFileSync(filePath, JSON.stringify(json, null, 2) + '\n');
}

console.log('Added zh_TW locale and language menu labels.');
