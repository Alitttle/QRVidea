/**
 * Extracts every Simplified Chinese text node + visible attribute value from
 * src/pages/custom-page/page-templates.ts (the auto-generated zh_CN catalog of
 * mini-page templates) and seeds one translation skeleton per template under:
 *
 *   scripts/cp-template-translations.d/<template-id>.json
 *
 * File shape mirrors scripts/cp-preset-translations.d/*.json:
 *
 *   {
 *     "<zh source>": { "en_US": "", "ja_JP": "", "ko_KR": "" },
 *     ...
 *   }
 *
 * Existing translations are preserved (this script never overwrites filled-in
 * values). Strings that no longer appear in the current zh_CN HTML are dropped.
 *
 * Usage: node scripts/extract-page-template-html-strings.mjs
 *
 * Companion runtime: scripts/build-custom-page-template-html-packs.mjs reads
 * the same .d directory + an ST charmap to emit the html field per locale into
 * src/intl/locales/custom_page_templates/packs/<locale>.json.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src/pages/custom-page/page-templates.ts');
const OUT_DIR = path.join(__dirname, 'cp-template-translations.d');

const CJK_RE = /[\u4e00-\u9fff]/;

/** Same allowlist as cp-preset-translate-lib for consistency. */
const VISIBLE_ATTRS = new Set([
  'alt',
  'title',
  'placeholder',
  'aria-label',
  'data-name',
  'data-category-name'
]);

/**
 * Stream PAGE_TEMPLATES entries straight from page-templates.ts text.
 * Each entry's html literal is a backtick template literal that never
 * contains a literal backtick (escaped to \` by generate-templates.mjs).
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

/**
 * Pull translatable zh strings (text nodes + allowlisted attrs + HTML comments
 * that contain CJK) from a single template html blob. Output is an ordered
 * de-duped array (first-seen order, longer strings come naturally before their
 * substrings since the HTML is walked top-down).
 */
function collectFromTemplateHtml(html) {
  const seen = new Set();
  const ordered = [];
  const push = (raw) => {
    if (typeof raw !== 'string') return;
    const v = decodeEntities(raw).trim();
    if (!v || !CJK_RE.test(v)) return;
    if (seen.has(v)) return;
    seen.add(v);
    ordered.push(v);
  };

  // HTML comments — strip <!-- ... --> markers, keep CJK bodies.
  html.replace(/<!--([\s\S]*?)-->/g, (_full, comment) => {
    if (CJK_RE.test(comment)) push(comment);
    return '';
  });
  // Text nodes — everything between > and <.
  html.replace(/>([^<]+)</g, (_full, text) => {
    if (CJK_RE.test(text)) push(text);
    return '';
  });
  // Allowlisted attributes whose value contains CJK.
  html.replace(/\s([a-zA-Z][\w-]*)="([^"]*)"/g, (_full, attr, value) => {
    if (!VISIBLE_ATTRS.has(attr)) return '';
    if (CJK_RE.test(value)) push(value);
    return '';
  });

  return ordered;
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

function loadExistingSkeleton(p) {
  if (!fs.existsSync(p)) return {};
  try {
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

function emptySlot() {
  return { en_US: '', ja_JP: '', ko_KR: '' };
}

function mergeSkeleton(existing, zhStrings) {
  const next = {};
  for (const zh of zhStrings) {
    const prev = existing[zh];
    next[zh] =
      prev && typeof prev === 'object' && !Array.isArray(prev)
        ? {
            en_US: typeof prev.en_US === 'string' ? prev.en_US : '',
            ja_JP: typeof prev.ja_JP === 'string' ? prev.ja_JP : '',
            ko_KR: typeof prev.ko_KR === 'string' ? prev.ko_KR : ''
          }
        : emptySlot();
  }
  return next;
}

function stableJsonStringify(obj) {
  return `${JSON.stringify(obj, null, 2)}\n`;
}

function main() {
  if (!fs.existsSync(SRC)) {
    throw new Error(`source not found: ${SRC}`);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const src = fs.readFileSync(SRC, 'utf8');
  const templates = parseTemplates(src);
  let total = 0;
  let writes = 0;
  let preserved = 0;
  for (const { id, html } of templates) {
    const zhStrings = collectFromTemplateHtml(html);
    total += zhStrings.length;
    const dst = path.join(OUT_DIR, `${id}.json`);
    const existing = loadExistingSkeleton(dst);
    const merged = mergeSkeleton(existing, zhStrings);
    for (const zh of Object.keys(merged)) {
      const cur = merged[zh];
      if (cur.en_US || cur.ja_JP || cur.ko_KR) preserved++;
    }
    const next = stableJsonStringify(merged);
    const prevSerialized = fs.existsSync(dst)
      ? fs.readFileSync(dst, 'utf8')
      : null;
    if (prevSerialized !== next) {
      fs.writeFileSync(dst, next, 'utf8');
      writes++;
    }
  }
  console.log(
    `✓ Templates ${templates.length} · zh strings ${total} · files updated ${writes} · preserved entries ${preserved}`
  );
  console.log(`  Out dir: ${path.relative(ROOT, OUT_DIR)}`);
}

main();
