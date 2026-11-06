/**
 * Translate src/intl/locales/custom_page_presets/packs/zh_CN.json
 * into the other 4 locale packs (zh_TW / en_US / ko_KR / ja_JP), preserving
 * JSON shape, item keys, HTML markup, exprSlot placeholders, brand tokens, etc.
 *
 * This file only **applies** `scripts/cp-preset-translations.json` (+ TSV + optional
 * `cp-preset-translations.d/*.json` shards) — it does not call translation APIs. To translate:
 *
 *   pnpm intl:cp-preset-generate-dict   # main or segmented runs; OPENAI_API_KEY recommended
 *   pnpm intl:cp-preset-packs           # rewrites packs/*.json from zh_CN + merged dict
 *   pnpm intl:cp-preset-missing-report  # writes cp-preset-missing-*.txt when still gaps
 *
 * - zh_TW: derived by Simplified → Traditional Chinese conversion (char + word maps).
 * - en_US / ko_KR / ja_JP: looked up in scripts/cp-preset-translations.json (and
 *   optional cp-preset-translations.tsv and cp-preset-translations.d/*.json). Missing entries fall back to zh_CN.
 *
 * Usage:
 *   node scripts/translate-custom-page-preset-packs.mjs
 *   node scripts/translate-custom-page-preset-packs.mjs --report   # list missing
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { VISIBLE_ATTRS } from './cp-preset-translate-lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PACK_DIR = path.join(ROOT, 'src/intl/locales/custom_page_presets/packs');
const SRC = path.join(PACK_DIR, 'zh_CN.json');
const DICT_TSV_PATH = path.join(__dirname, 'cp-preset-translations.tsv');
const DICT_JSON_PATH = path.join(__dirname, 'cp-preset-translations.json');
const ST_CHAR_MAP_PATH = path.join(__dirname, 'cp-preset-st-charmap.json');

/* --------------------------------------------------------------------- */
/*  Simplified → Traditional Chinese conversion                          */
/* --------------------------------------------------------------------- */

// Character-level S→T mapping, generated from the OpenCC STCharacters +
// TWVariants tables filtered to characters that actually appear in the
// custom_page_presets zh_CN pack. See scripts/cp-preset-st-charmap.json.
const ST_CHAR_MAP = JSON.parse(fs.readFileSync(ST_CHAR_MAP_PATH, 'utf8'));

// Word-level T-Chinese overrides for Taiwan/HK specific vocabulary.
// Applied after char map. Source string must already be in Traditional.
const ST_WORD_MAP = [
  // Common Taiwan-specific vocabulary
  ['視頻', '影片'],
  ['信息採集', '資訊收集'],
  ['信息', '資訊'],
  ['二維碼', '二維碼'],
  ['軟件', '軟體'],
  ['硬件', '硬體'],
  ['網絡', '網路'],
  ['打印', '列印'],
  ['鼠標', '滑鼠'],
  ['鍵盤', '鍵盤'],
  ['服務器', '伺服器'],
  ['數據庫', '資料庫'],
  ['數據', '資料'],
  ['菜單', '選單'],
  ['登錄', '登入'],
  ['註冊', '註冊'],
  ['用戶名', '使用者名稱'],
  ['用戶', '使用者'],
  ['密碼', '密碼'],
  ['設置', '設定'],
  ['默認', '預設'],
  ['頁面', '頁面'],
  ['鏈接', '連結'],
  ['鏈條', '鏈條'],
  ['模塊', '模組'],
  ['模板', '範本'],
  ['應用', '應用'],
  ['程序', '程式'],
  ['編輯', '編輯'],
  ['複製', '複製'],
  ['粘貼', '貼上'],
  ['剪切', '剪下'],
  ['撤銷', '復原'],
  ['消息', '訊息'],
  ['通知', '通知'],
  ['提示', '提示'],
  ['搜索', '搜尋'],
  ['查找', '尋找'],
  ['過濾', '篩選'],
  ['界面', '介面'],
  ['客戶', '客戶'],
  ['打卡', '簽到'],
  ['服務', '服務'],
  ['視頻', '影片'],
  ['視覺', '視覺']
];

function simplifiedToTraditional(s) {
  let out = '';
  for (const c of s) {
    out += ST_CHAR_MAP[c] || c;
  }
  for (const [a, b] of ST_WORD_MAP) {
    if (out.includes(a)) out = out.split(a).join(b);
  }
  return out;
}

/* --------------------------------------------------------------------- */
/*  HTML text-node translation                                           */
/* --------------------------------------------------------------------- */

/**
 * Walk HTML and replace each text node whose trimmed content contains
 * CJK characters. Leading/trailing whitespace inside the original text
 * node is preserved so adjacent spacing stays unchanged.
 */
function translateHtmlTextNodes(html, translate) {
  // First handle HTML comments `<!-- ... -->` so any visible text inside
  // them is translated (the corpus uses them as section markers).
  let out = html.replace(/<!--([\s\S]*?)-->/g, (_full, body) => {
    if (!/[\u4e00-\u9fff]/.test(body)) return `<!--${body}-->`;
    const leading = body.match(/^\s*/)[0];
    const trailing = body.match(/\s*$/)[0];
    const core = body.slice(leading.length, body.length - trailing.length);
    if (!core) return `<!--${body}-->`;
    return `<!--${leading}${translate(core)}${trailing}-->`;
  });
  out = out.replace(/>([^<]+)</g, (_full, body) => {
    if (!/[\u4e00-\u9fff]/.test(body)) return `>${body}<`;
    const leading = body.match(/^\s*/)[0];
    const trailing = body.match(/\s*$/)[0];
    const core = body.slice(leading.length, body.length - trailing.length);
    if (!core) return `>${body}<`;
    const translated = translate(core);
    return `>${leading}${translated}${trailing}<`;
  });
  // Translate visible attribute values (alt, title, aria-label, data-*).
  // Attributes appear in JSON strings as `attr="value"` with escaped quotes,
  // but we operate on the unescaped html string returned by JSON.parse.
  out = out.replace(/\s([a-zA-Z][\w-]*)="([^"]*)"/g, (full, attr, value) => {
    if (!VISIBLE_ATTRS.has(attr)) return full;
    if (!/[\u4e00-\u9fff]/.test(value)) return full;
    const translated = translate(value);
    // Re-escape any double quotes that appear inside the translated string.
    return ` ${attr}="${translated.replace(/"/g, '&quot;')}"`;
  });
  return out;
}

function translatePlain(value, translate) {
  if (typeof value !== 'string' || !value) return value;
  if (!/[\u4e00-\u9fff]/.test(value)) return value;
  return translate(value);
}

/* --------------------------------------------------------------------- */
/*  Locale-specific translators                                          */
/* --------------------------------------------------------------------- */

/**
 * Translation dictionary sources (merged):
 * - cp-preset-translations.tsv (optional): columns zh_CN \\t en_US \\t ko_KR \\t ja_JP
 * - cp-preset-translations.json (optional): { "zh_CN text": { "en_US": "...", ... } }
 * JSON entries override TSV on the same zh_CN key.
 * - scripts/cp-preset-translations.d/*.json — optional shard files merged after the main JSON
 *   (same shape as main JSON; use generate script --dict-out=cp-preset-translations.d/foo.json).
 */
function loadDictTsv(tsvPath) {
  const dict = {};
  if (!fs.existsSync(tsvPath)) return dict;
  const text = fs.readFileSync(tsvPath, 'utf8');
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const cols = line.split('\t');
    if (cols.length < 1 || !cols[0]) continue;
    const [zh, en, ko, ja] = cols;
    dict[zh] = { en_US: en || '', ko_KR: ko || '', ja_JP: ja || '' };
  }
  return dict;
}

function loadDictJson(jsonPath) {
  const dict = {};
  if (!fs.existsSync(jsonPath)) return dict;
  const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return dict;
  for (const [zh, entry] of Object.entries(raw)) {
    if (!zh || typeof entry !== 'object' || entry === null) continue;
    dict[zh] = {
      en_US: typeof entry.en_US === 'string' ? entry.en_US : '',
      ko_KR: typeof entry.ko_KR === 'string' ? entry.ko_KR : '',
      ja_JP: typeof entry.ja_JP === 'string' ? entry.ja_JP : ''
    };
  }
  return dict;
}

/** Merge optional shard dicts from scripts/cp-preset-translations.d/*.json */
function loadShardDicts() {
  const shardDir = path.join(__dirname, 'cp-preset-translations.d');
  if (!fs.existsSync(shardDir)) return {};
  const merged = {};
  for (const f of fs.readdirSync(shardDir).sort()) {
    if (!f.endsWith('.json')) continue;
    const fp = path.join(shardDir, f);
    Object.assign(merged, loadDictJson(fp));
  }
  return merged;
}

const DICT = {
  ...loadDictTsv(DICT_TSV_PATH),
  ...loadDictJson(DICT_JSON_PATH),
  ...loadShardDicts()
};

/** Collapse whitespace for dictionary alias matching (text nodes often differ by padding). */
function dictAliasKey(s) {
  return typeof s === 'string' ? s.trim().replace(/\s+/g, ' ') : s;
}

/** Map normalized zh key → dict entry (same object as DICT[originalKey]). */
const DICT_BY_NORMAL = new Map();
for (const [k, entry] of Object.entries(DICT)) {
  if (!k || typeof entry !== 'object' || entry === null) continue;
  const norm = dictAliasKey(k);
  if (norm && !DICT_BY_NORMAL.has(norm)) DICT_BY_NORMAL.set(norm, entry);
}

const missing = { en_US: new Set(), ko_KR: new Set(), ja_JP: new Set() };

function lookup(lang, src) {
  const candidates = [src, dictAliasKey(src)];
  let entry;
  for (const c of candidates) {
    if (DICT[c]) {
      entry = DICT[c];
      break;
    }
  }
  if (!entry) {
    const norm = dictAliasKey(src);
    entry = DICT_BY_NORMAL.get(norm);
  }
  if (!entry) {
    missing[lang].add(src);
    return src; // fallback to zh_CN string
  }
  const value = entry[lang];
  if (!value) {
    missing[lang].add(src);
    return src;
  }
  return value;
}

const TRANSLATORS = {
  zh_TW: simplifiedToTraditional,
  en_US: (s) => lookup('en_US', s),
  ko_KR: (s) => lookup('ko_KR', s),
  ja_JP: (s) => lookup('ja_JP', s)
};

/* --------------------------------------------------------------------- */
/*  Main                                                                  */
/* --------------------------------------------------------------------- */

function translateItem(item, translate) {
  return {
    name: translatePlain(item.name, translate),
    previewTitle: translatePlain(item.previewTitle, translate),
    previewText: translatePlain(item.previewText, translate),
    html: translateHtmlTextNodes(item.html, translate),
    exprSlots: item.exprSlots
  };
}

function translatePack(srcPack, translate) {
  const items = srcPack.custom_page_presets.items;
  const outItems = {};
  for (const id of Object.keys(items)) {
    outItems[id] = translateItem(items[id], translate);
  }
  return {
    custom_page_presets: {
      tabs: srcPack.custom_page_presets.tabs,
      bracket_prefix: srcPack.custom_page_presets.bracket_prefix,
      items: outItems
    }
  };
}

function preserveLocaleSpecificTabs(pack, locale) {
  // Keep the tab / bracket_prefix labels already maintained in the patch
  // script (translate-only-the-items style). If the pack doesn't have them
  // yet, fall back to zh_CN values from the source.
  const existingPath = path.join(PACK_DIR, `${locale}.json`);
  if (fs.existsSync(existingPath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(existingPath, 'utf8'));
      const e = existing.custom_page_presets || {};
      if (e.tabs) pack.custom_page_presets.tabs = e.tabs;
      if (e.bracket_prefix) pack.custom_page_presets.bracket_prefix = e.bracket_prefix;
    } catch {
      // ignore
    }
  }
}

const TAB_OVERRIDES = {
  zh_TW: {
    title: '標題',
    content: '正文',
    image: '圖片',
    route: '導航',
    bottomNav: '底部導航',
    line: '分割線',
    video: '影片',
    column: '專欄',
    category: '分類',
    formCollection: '資訊收集',
    qrcode: '二維碼'
  },
  en_US: {
    title: 'Title',
    content: 'Body',
    image: 'Images',
    route: 'Navigation',
    bottomNav: 'Bottom nav',
    line: 'Dividers',
    video: 'Video',
    column: 'Column',
    category: 'Categories',
    formCollection: 'Forms',
    qrcode: 'QR code'
  },
  ko_KR: {
    title: '제목',
    content: '본문',
    image: '이미지',
    route: '내비게이션',
    bottomNav: '하단 내비',
    line: '구분선',
    video: '동영상',
    column: '칼럼',
    category: '분류',
    formCollection: '정보 수집',
    qrcode: 'QR 코드'
  },
  ja_JP: {
    title: 'タイトル',
    content: '本文',
    image: '画像',
    route: 'ナビ',
    bottomNav: '下部ナビ',
    line: '区切り線',
    video: '動画',
    column: 'コラム',
    category: '分類',
    formCollection: 'フォーム',
    qrcode: 'QRコード'
  }
};

function main() {
  const src = JSON.parse(fs.readFileSync(SRC, 'utf8'));
  const locales = ['zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
  for (const loc of locales) {
    const translate = TRANSLATORS[loc];
    const out = translatePack(src, translate);
    out.custom_page_presets.tabs = { ...TAB_OVERRIDES[loc] };
    out.custom_page_presets.bracket_prefix = { ...TAB_OVERRIDES[loc] };
    const p = path.join(PACK_DIR, `${loc}.json`);
    fs.writeFileSync(p, JSON.stringify(out, null, 2), 'utf8');
    console.log(
      `wrote ${loc} (${Object.keys(out.custom_page_presets.items).length} items)`
    );
  }

  const report = process.argv.includes('--report');
  for (const loc of ['en_US', 'ko_KR', 'ja_JP']) {
    const m = [...missing[loc]];
    console.log(`missing ${loc}: ${m.length}`);
    if (report && m.length) {
      const dump = path.join(__dirname, `cp-preset-missing-${loc}.txt`);
      fs.writeFileSync(dump, m.join('\n'), 'utf8');
      console.log(`  → ${dump}`);
    }
  }
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) main();
