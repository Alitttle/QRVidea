/**
 * Builds the `html` field per template into each locale pack under:
 *
 *   src/intl/locales/custom_page_templates/packs/<locale>.json
 *
 * Source inputs:
 *   - src/pages/custom-page/page-templates.ts        (zh_CN HTML catalog)
 *   - scripts/cp-template-translations.d/<id>.json   (per-template zh→en/ja/ko)
 *   - scripts/cp-preset-st-charmap.json              (simplified→traditional)
 *
 * For each locale:
 *   - zh_CN: keep the source html verbatim.
 *   - zh_TW: replace every text node + allowlisted attr value via the ST charmap.
 *   - en_US / ja_JP / ko_KR: replace via the per-template dict; fall back to the
 *     zh source when a translation cell is empty so partial coverage still ships
 *     a usable template (callers can search empty cells to spot gaps).
 *
 * Existing `name` / `description` / `tags` fields stay untouched — we only
 * upsert `items[id].html` (and gracefully add new template ids).
 *
 * Usage: node scripts/build-custom-page-template-html-packs.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src/pages/custom-page/page-templates.ts');
const TRANSLATIONS_DIR = path.join(__dirname, 'cp-template-translations.d');
const ST_CHARMAP = path.join(__dirname, 'cp-preset-st-charmap.json');
const PACKS_DIR = path.join(
  ROOT,
  'src/intl/locales/custom_page_templates/packs'
);

const LOCALES = ['zh_CN', 'zh_TW', 'en_US', 'ja_JP', 'ko_KR'];

const VISIBLE_ATTRS = new Set([
  'alt',
  'title',
  'placeholder',
  'aria-label',
  'data-name',
  'data-category-name'
]);

const CJK_RE = /[\u4e00-\u9fff]/;

/**
 * Mirror of generate-templates.mjs output. We parse text only — no TS compile —
 * to keep the build hermetic.
 */
function parseTemplates(src) {
  const arrStart = src.indexOf('export const PAGE_TEMPLATES');
  if (arrStart < 0) throw new Error('PAGE_TEMPLATES export not found');
  const body = src.slice(arrStart);
  const entries = [];
  const idRe = /id:\s*'([^']+)'/g;
  let m;
  while ((m = idRe.exec(body))) {
    const id = m[1];
    const htmlStart = body.indexOf('html:', m.index);
    if (htmlStart < 0) break;
    const tickStart = body.indexOf('`', htmlStart);
    if (tickStart < 0) break;
    let i = tickStart + 1;
    while (i < body.length) {
      if (body[i] === '\\') {
        i += 2;
        continue;
      }
      if (body[i] === '`') break;
      i++;
    }
    const rawLiteral = body.slice(tickStart + 1, i);
    const html = rawLiteral.replace(/\\`/g, '`').replace(/\\\\/g, '\\');
    entries.push({ id, html });
    idRe.lastIndex = i;
  }
  return entries;
}

function decodeEntities(s) {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function encodeAttr(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Map one zh source string to a target locale via dict + fallback.
 * Empty translations (missing en/ja/ko) preserve the zh string so the page
 * still renders (and a CJK-detector test can name what's left to translate).
 */
function lookup(zh, locale, dict) {
  if (locale === 'zh_CN') return zh;
  if (locale === 'zh_TW') return zh; // handled separately via charmap
  const row = dict[zh];
  if (!row) return zh;
  const v = row[locale];
  return typeof v === 'string' && v.trim() ? v : zh;
}

function applyCharmap(s, charMap) {
  let out = '';
  for (const c of s) out += charMap[c] || c;
  return out;
}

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
  ['設置', '設定']
];

function toTraditional(s, charMap) {
  let out = applyCharmap(s, charMap);
  for (const [a, b] of ST_WORD_MAP) {
    if (out.includes(a)) out = out.split(a).join(b);
  }
  return out;
}

/**
 * Transform every zh text node + allowlisted attribute value of `html` via
 * `replacer(zh)`. Only zh-bearing tokens are touched; tag structure / styles /
 * non-Chinese text are preserved byte-for-byte.
 */
function transformHtml(html, replacer) {
  // Comments first (they would otherwise feed into the text-node pass).
  let out = html.replace(/<!--([\s\S]*?)-->/g, (_full, body) => {
    if (!CJK_RE.test(body)) return _full;
    const leading = body.match(/^\s*/)[0];
    const trailing = body.match(/\s*$/)[0];
    const core = body.slice(leading.length, body.length - trailing.length);
    const translated = replacer(decodeEntities(core)) ?? core;
    return `<!--${leading}${translated}${trailing}-->`;
  });
  // Text nodes between > and <.
  out = out.replace(/>([^<]+)</g, (_full, text) => {
    if (!CJK_RE.test(text)) return _full;
    const leading = text.match(/^\s*/)[0];
    const trailing = text.match(/\s*$/)[0];
    const core = text.slice(leading.length, text.length - trailing.length);
    if (!core) return _full;
    const translated = replacer(decodeEntities(core)) ?? core;
    return `>${leading}${translated}${trailing}<`;
  });
  // Allowlisted attribute values.
  out = out.replace(/(\s)([a-zA-Z][\w-]*)="([^"]*)"/g, (full, ws, attr, value) => {
    if (!VISIBLE_ATTRS.has(attr)) return full;
    if (!CJK_RE.test(value)) return full;
    const decoded = decodeEntities(value);
    const translated = replacer(decoded);
    if (typeof translated !== 'string' || translated === decoded) return full;
    return `${ws}${attr}="${encodeAttr(translated)}"`;
  });
  return out;
}

function loadTranslationsForTemplate(id) {
  const p = path.join(TRANSLATIONS_DIR, `${id}.json`);
  if (!fs.existsSync(p)) return {};
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    throw new Error(`bad JSON: ${p}: ${e.message}`);
  }
}

function loadPack(locale) {
  const p = path.join(PACKS_DIR, `${locale}.json`);
  if (!fs.existsSync(p)) {
    return { custom_page_templates: { items: {} } };
  }
  try {
    const j = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (!j.custom_page_templates) j.custom_page_templates = { items: {} };
    if (!j.custom_page_templates.items) j.custom_page_templates.items = {};
    return j;
  } catch (e) {
    throw new Error(`bad pack JSON: ${p}: ${e.message}`);
  }
}

function writePack(locale, pack) {
  const p = path.join(PACKS_DIR, `${locale}.json`);
  fs.writeFileSync(p, `${JSON.stringify(pack, null, 2)}\n`, 'utf8');
}

function main() {
  if (!fs.existsSync(SRC)) {
    throw new Error(`source not found: ${SRC}`);
  }
  const charMap = JSON.parse(fs.readFileSync(ST_CHARMAP, 'utf8'));
  const src = fs.readFileSync(SRC, 'utf8');
  const templates = parseTemplates(src);

  const packs = Object.fromEntries(LOCALES.map((l) => [l, loadPack(l)]));

  let missing = 0;
  for (const { id, html } of templates) {
    const dict = loadTranslationsForTemplate(id);
    for (const locale of LOCALES) {
      let nextHtml;
      if (locale === 'zh_CN') {
        nextHtml = html;
      } else if (locale === 'zh_TW') {
        nextHtml = transformHtml(html, (zh) => toTraditional(zh, charMap));
      } else {
        nextHtml = transformHtml(html, (zh) => {
          const out = lookup(zh, locale, dict);
          if (out === zh && CJK_RE.test(zh)) missing++;
          return out;
        });
      }
      const items = packs[locale].custom_page_templates.items;
      const prev = items[id] || {};
      items[id] = { ...prev, html: nextHtml };
    }
  }

  for (const locale of LOCALES) {
    writePack(locale, packs[locale]);
  }

  console.log(
    `✓ Wrote html for ${templates.length} templates × ${LOCALES.length} locales`
  );
  if (missing > 0) {
    console.log(
      `  ⚠ ${missing} cell(s) without en/ja/ko translation — pack still ships zh as fallback (search empty values in scripts/cp-template-translations.d/)`
    );
  }
}

main();
