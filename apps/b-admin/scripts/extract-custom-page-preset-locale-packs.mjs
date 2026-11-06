/**
 * One-off / regen: parse src/pages/custom-page/content-presets.js preset blocks
 * and emit locale packs under src/intl/locales/custom_page_presets/packs/
 * with ${...} in html replaced by __CP_EXPR_n__ and exprSlots recorded per item.
 *
 * Usage: node scripts/extract-custom-page-preset-locale-packs.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PRESETS_FILE = path.join(
  ROOT,
  'src/pages/custom-page/content-presets.js'
);
const OUT_DIR = path.join(
  ROOT,
  'src/intl/locales/custom_page_presets/packs'
);

const EXPORT_NAMES = [
  'contentPresets',
  'titlePresets',
  'imagePresets',
  'routePresets',
  'linePresets',
  'videoPresets',
  'columnPresets',
  'bottomNavPresets',
  'categoryPresets',
  'formCollectionPresets',
  'qrcodePresets'
];

function slugFromId(id) {
  return id.replace(/-/g, '_');
}

/** Parse template literal starting at opening ` after html: */
function parseTemplateLiteral(src, openBacktickPos) {
  let i = openBacktickPos + 1;
  let out = '';
  const exprSlots = [];
  while (i < src.length) {
    const ch = src[i];
    if (ch === '`') {
      return { html: out, exprSlots, end: i + 1 };
    }
    if (ch === '$' && src[i + 1] === '{') {
      let depth = 1;
      i += 2;
      let inner = '';
      while (i < src.length && depth > 0) {
        if (src[i] === '{') depth++;
        else if (src[i] === '}') depth--;
        if (depth > 0) inner += src[i];
        i++;
      }
      const slot = exprSlots.length;
      exprSlots.push(inner.trim());
      out += `__CP_EXPR_${slot}__`;
      continue;
    }
    if (ch === '\\') {
      i++;
      if (i < src.length) {
        out += src[i];
        i++;
      }
      continue;
    }
    out += ch;
    i++;
  }
  throw new Error('Unterminated template literal for html');
}

function parseStringField(block, field) {
  const re = new RegExp(
    `${field}:\\s*'((?:\\\\'|[^'])*)'`,
    'm'
  );
  const m = block.match(re);
  if (!m) return '';
  return m[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\');
}

/** Array bodies may contain `];` inside strings; anchor at the following export. */
const ARRAY_END_ANCHORS = {
  contentPresets: '\nexport const titlePresets',
  titlePresets: '\nexport const imagePresets',
  imagePresets: '\nexport const routePresets',
  routePresets: '\nexport const linePresets',
  linePresets: '\nexport const videoPresets',
  videoPresets: '\nexport const columnPresets',
  columnPresets: '\nexport const bottomNavPresets',
  bottomNavPresets: '\nexport const categoryPresets',
  categoryPresets: '\nexport const formCollectionPresets',
  formCollectionPresets: '\nexport const profilePresets',
  qrcodePresets: null
};

function extractExportArray(src, exportName) {
  const startTag = `export const ${exportName} = [`;
  const start = src.indexOf(startTag);
  if (start < 0) throw new Error(`Missing export ${exportName}`);
  const bodyStart = start + startTag.length;
  if (exportName === 'qrcodePresets') {
    const tail = src.slice(bodyStart);
    const endRel = tail.lastIndexOf('\n];');
    if (endRel < 0) throw new Error('qrcodePresets array not closed');
    return tail.slice(0, endRel);
  }
  const anchor = ARRAY_END_ANCHORS[exportName];
  const end = src.indexOf(anchor, bodyStart);
  if (end < 0) throw new Error(`Missing end anchor for ${exportName}`);
  return src.slice(bodyStart, end);
}

/** Split export array body into `{ id: ... }` blocks (html may contain `{`). */
function splitExportIntoPresetBlocks(arrayBody) {
  const parts = arrayBody.split(/\r?\n  \},\r?\n  \{/);
  return parts.map((p, idx) => {
    let block = (idx === 0 ? p : `{${p}`).trim();
    if (!block.startsWith('{')) block = `{${block}`;
    if (!block.endsWith('}')) block = `${block}\n}`;
    return block;
  });
}

function parsePresetBlock(block) {
  const idM = block.match(/id:\s*'([^']+)'/);
  if (!idM) return null;
  const id = idM[1];
  const name = parseStringField(block, 'name');
  const previewTitle = parseStringField(block, 'previewTitle');
  const previewText = parseStringField(block, 'previewText');
  const htmlKey = block.indexOf('html:');
  if (htmlKey < 0) throw new Error(`No html for ${id}`);
  const tick = block.indexOf('`', htmlKey);
  if (tick < 0) throw new Error(`No html template for ${id}`);
  const { html, exprSlots, end } = parseTemplateLiteral(block, tick);
  const rest = block.slice(tick + end - tick);
  if (rest.trim().startsWith('`'))
    throw new Error(`Unexpected tail after html for ${id}`);
  return { id, name, previewTitle, previewText, html, exprSlots };
}

function main() {
  const src = fs.readFileSync(PRESETS_FILE, 'utf8');
  const items = {};
  const manifest = {};
  for (const exportName of EXPORT_NAMES) {
    const body = extractExportArray(src, exportName);
    const blocks = splitExportIntoPresetBlocks(body);
    for (const block of blocks) {
      const row = parsePresetBlock(block);
      if (!row) continue;
      const slug = slugFromId(row.id);
      if (items[slug])
        throw new Error(`Duplicate slug ${slug} from ${row.id}`);
      items[slug] = {
        name: row.name,
        previewTitle: row.previewTitle,
        previewText: row.previewText,
        html: row.html,
        exprSlots: row.exprSlots
      };
      if (!manifest[exportName]) manifest[exportName] = [];
      manifest[exportName].push(row.id);
    }
  }

  const tabs = {
    title: '标题',
    content: '正文',
    image: '图片',
    route: '导航',
    bottomNav: '底部导航',
    line: '分割线',
    video: '视频',
    column: '专栏',
    category: '分类',
    formCollection: '信息采集',
    qrcode: '二维码'
  };

  const bracketPrefix = {
    title: '标题',
    content: '正文',
    image: '图片',
    route: '导航',
    bottomNav: '底部导航',
    line: '分割线',
    video: '视频',
    column: '专栏',
    category: '分类',
    formCollection: '信息采集',
    qrcode: '二维码'
  };

  const pack = {
    custom_page_presets: {
      tabs,
      bracket_prefix: bracketPrefix,
      items
    }
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const zhPath = path.join(OUT_DIR, 'zh_CN.json');
  fs.writeFileSync(zhPath, JSON.stringify(pack, null, 2), 'utf8');
  console.log(`Wrote ${zhPath} (${Object.keys(items).length} presets)`);

  // Other locales: start from zh_CN (TW can be post-edited; en/ko/ja copy for key parity in CI)
  const locales = ['zh_TW', 'en_US', 'ko_KR', 'ja_JP'];
  for (const loc of locales) {
    const p = path.join(OUT_DIR, `${loc}.json`);
    fs.writeFileSync(p, JSON.stringify(pack, null, 2), 'utf8');
    console.log(`Wrote ${p}`);
  }

  const manPath = path.join(
    ROOT,
    'src/pages/custom-page/content-presets-manifest.json'
  );
  fs.writeFileSync(manPath, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`Wrote ${manPath}`);
}

main();
