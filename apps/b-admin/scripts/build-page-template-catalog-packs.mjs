/**
 * Builds src/intl/locales/custom_page_templates/packs/{zh_CN,en_US,zh_TW,ja_JP,ko_KR}.json
 * from scripts/page-template-catalog-zh-source.json + locale-specific item maps.
 *
 * - zh_CN: Simplified Chinese (source metadata).
 * - en_US: English from page-template-catalog-en-items.json (must cover every template id).
 * - zh_TW: Simplified → Traditional using scripts/cp-preset-st-charmap.json + word tweaks.
 * - ja_JP: page-template-catalog-ja-items.json (must cover every id; same shape as en).
 * - ko_KR: page-template-catalog-ko-items.json (must cover every id; same shape as en).
 *
 * Usage: node scripts/build-page-template-catalog-packs.mjs
 *
 * Preview note: template cards render `tpl.html` (mini HTML) in the picker. Any
 * Chinese (or other) text inside those snippets or linked raster images is
 * independent of these JSON strings; only name/description/tags are localized here.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ZH_SRC = path.join(__dirname, 'page-template-catalog-zh-source.json');
const EN_SRC = path.join(__dirname, 'page-template-catalog-en-items.json');
const JA_SRC = path.join(__dirname, 'page-template-catalog-ja-items.json');
const KO_SRC = path.join(__dirname, 'page-template-catalog-ko-items.json');
const ST_CHAR_MAP_PATH = path.join(__dirname, 'cp-preset-st-charmap.json');
const OUT_DIR = path.join(
  ROOT,
  'src/intl/locales/custom_page_templates/packs'
);

const ST_WORD_MAP = [
  ['視頻', '影片'],
  ['信息採集', '資訊收集'],
  ['信息', '資訊'],
  ['軟件', '軟體'],
  ['網絡', '網路'],
  ['數據', '資料'],
  ['鏈接', '連結'],
  ['模塊', '模組'],
  ['模板', '範本'],
  ['搜索', '搜尋'],
  ['界面', '介面'],
  ['登錄', '登入'],
  ['默認', '預設'],
  ['設置', '設定'],
  ['視頻', '影片']
];

function simplifiedToTraditional(s, charMap) {
  let out = '';
  for (const c of s) {
    out += charMap[c] || c;
  }
  for (const [a, b] of ST_WORD_MAP) {
    if (out.includes(a)) out = out.split(a).join(b);
  }
  return out;
}

function mapItemStrings(item, fn) {
  return {
    name: fn(item.name),
    description: fn(item.description),
    tags: item.tags.map((t) => fn(t))
  };
}

function wrapPack(items) {
  return { custom_page_templates: { items } };
}

function main() {
  const zhArr = JSON.parse(fs.readFileSync(ZH_SRC, 'utf8'));
  const enMap = JSON.parse(fs.readFileSync(EN_SRC, 'utf8'));
  const charMap = JSON.parse(fs.readFileSync(ST_CHAR_MAP_PATH, 'utf8'));

  const zhItems = {};
  for (const row of zhArr) {
    zhItems[row.id] = {
      name: row.name,
      description: row.description,
      tags: row.tags
    };
  }

  const enItems = {};
  for (const id of Object.keys(zhItems)) {
    const en = enMap[id];
    if (!en || !en.name || !en.description || !Array.isArray(en.tags)) {
      throw new Error(`Missing English catalog entry for template id: ${id}`);
    }
    enItems[id] = {
      name: en.name,
      description: en.description,
      tags: en.tags
    };
  }

  const jaMap = JSON.parse(fs.readFileSync(JA_SRC, 'utf8'));
  const jaItems = {};
  for (const id of Object.keys(zhItems)) {
    const ja = jaMap[id];
    if (!ja || !ja.name || !ja.description || !Array.isArray(ja.tags)) {
      throw new Error(`Missing Japanese catalog entry for template id: ${id}`);
    }
    jaItems[id] = {
      name: ja.name,
      description: ja.description,
      tags: ja.tags
    };
  }

  const koMap = JSON.parse(fs.readFileSync(KO_SRC, 'utf8'));
  const koItems = {};
  for (const id of Object.keys(zhItems)) {
    const ko = koMap[id];
    if (!ko || !ko.name || !ko.description || !Array.isArray(ko.tags)) {
      throw new Error(`Missing Korean catalog entry for template id: ${id}`);
    }
    koItems[id] = {
      name: ko.name,
      description: ko.description,
      tags: ko.tags
    };
  }

  const twItems = {};
  for (const id of Object.keys(zhItems)) {
    twItems[id] = mapItemStrings(zhItems[id], (s) =>
      simplifiedToTraditional(s, charMap)
    );
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const write = (locale, items) => {
    fs.writeFileSync(
      path.join(OUT_DIR, `${locale}.json`),
      `${JSON.stringify(wrapPack(items), null, 2)}\n`,
      'utf8'
    );
  };

  write('zh_CN', zhItems);
  write('en_US', enItems);
  write('zh_TW', twItems);
  write('ja_JP', jaItems);
  write('ko_KR', koItems);
}

main();
