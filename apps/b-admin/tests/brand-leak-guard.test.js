/**
 * 品牌防回归守卫：站内不得出现第三方厂商（酷播云 / cuplayer 站点域名）的
 * 品牌文案、外链与技术支持信息。素材托管域名作为已知技术债单独核对。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const CWD = process.cwd();
const SRC = path.join(CWD, 'src');
const NL = String.fromCharCode(10);
const BANNED = ['酷播', 'cuplayer.com', 'CuPlayer'];

const walk = (dir, exts, acc) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, exts, acc);
    else if (exts.some((ext) => entry.name.endsWith(ext))) acc.push(full);
  }
  return acc;
};

const read = (p) => fs.readFileSync(p, 'utf8');
const rel = (p) => path.relative(CWD, p).split(path.sep).join('/');
const hits = (text) => BANNED.filter((word) => text.includes(word));

const collectStrings = (node, trail, out) => {
  if (typeof node === 'string') {
    if (hits(node).length) out.push(trail + ' -> ' + hits(node).join(', '));
    return;
  }
  if (node && typeof node === 'object') {
    for (const key of Object.keys(node)) {
      collectStrings(node[key], trail ? trail + '.' + key : key, out);
    }
  }
};

const templateSection = (vue) => {
  const start = vue.indexOf('<template');
  const end = vue.lastIndexOf('</template>');
  return start < 0 || end < 0 ? '' : vue.slice(start, end);
};

test('locale copy carries no third-party vendor brand', () => {
  const bad = [];
  const files = walk(path.join(SRC, 'intl'), ['.json'], []);
  for (const file of files) {
    const out = [];
    collectStrings(JSON.parse(read(file)), '', out);
    if (out.length) bad.push(rel(file) + out.join(' | '));
  }
  assert.deepEqual(bad, [], '语言包里仍存在厂商品牌文案或站点域名');
});

test('vue templates carry no third-party vendor brand', () => {
  const bad = [];
  const files = walk(SRC, ['.vue'], []);
  for (const file of files) {
    const found = hits(templateSection(read(file)));
    if (found.length) bad.push(rel(file) + ': ' + found.join(', '));
  }
  assert.deepEqual(bad, [], '模板中仍存在厂商品牌文案或外链');
});

test('no new window opens a vendor site', () => {
  const bad = [];
  const files = walk(SRC, ['.vue', '.ts'], []);
  for (const file of files) {
    const lines = read(file).split(NL);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.indexOf('window.open') < 0) continue;
      if (line.indexOf('cuplayer') >= 0 || line.indexOf('polyv.com') >= 0) {
        bad.push(rel(file) + ':' + (i + 1));
      }
    }
  }
  assert.deepEqual(bad, [], '仍有新窗口直接打开厂商站点');
});

test('support entry is gated by the own-channel config', () => {
  const files = ['src/layout/components/top-nav-bar.vue', 'src/layout/components/app-header-nav.vue'];
  for (const file of files) {
    const text = read(path.join(CWD, file));
    assert.ok(text.indexOf('HAS_SUPPORT_CHANNEL') >= 0, file + ': support entry must be config-gated');
    assert.ok(text.indexOf('SUPPORT_CHANNEL_URL') >= 0, file + ': support entry must use the configured channel');
    assert.ok(text.indexOf('cuplayer') < 0, file + ': must not hardcode a vendor url');
  }
});

test('share-page footer falls back to own brand only', () => {
  const brand = read(path.join(SRC, 'constants/brand.ts'));
  assert.ok(brand.indexOf('SUPPORT_FOOTER_TEXT') >= 0);
  assert.ok(brand.indexOf('QRVidea') >= 0);
  assert.ok(brand.includes('resolveOfficialSiteUrl'));
  assert.ok(brand.includes('window.location.origin'));
  const footer = read(path.join(SRC, 'utils/share-page-footer.ts'));
  assert.ok(footer.indexOf('constants/brand') >= 0, 'footer must reuse brand constants');
  assert.ok(footer.indexOf('sanitizeSharePageFooterText') >= 0, 'footer must sanitize vendor copy');
  assert.ok(footer.indexOf('sanitizeSharePageFooterUrl') >= 0, 'footer must sanitize vendor links');
});

test('vendor asset hosting stays inside the known-debt list', () => {
  const expected = new Set([
    'src/intl/locales/custom_page_presets/packs/en_US.json',
    'src/intl/locales/custom_page_presets/packs/es_ES.json',
    'src/intl/locales/custom_page_presets/packs/ja_JP.json',
    'src/intl/locales/custom_page_presets/packs/ko_KR.json',
    'src/intl/locales/custom_page_presets/packs/zh_CN.json',
    'src/intl/locales/custom_page_presets/packs/zh_TW.json',
    'src/intl/locales/custom_page_templates/packs/en_US.json',
    'src/intl/locales/custom_page_templates/packs/es_ES.json',
    'src/intl/locales/custom_page_templates/packs/ja_JP.json',
    'src/intl/locales/custom_page_templates/packs/ko_KR.json',
    'src/intl/locales/custom_page_templates/packs/zh_CN.json',
    'src/intl/locales/custom_page_templates/packs/zh_TW.json',
    'src/pages/custom-page/page-templates.ts',
    'src/pages/user/components/import-user-dialog.vue',
    'src/tools/common.ts',
  ]);
  const seen = [];
  const files = walk(SRC, ['.vue', '.ts', '.json'], []);
  for (const file of files) {
    const text = read(file);
    if (text.indexOf('cuplayer-material') >= 0 || text.indexOf('material.cuplayer.net') >= 0) {
      seen.push(rel(file));
    }
  }
  const extra = seen.filter((f) => !expected.has(f));
  assert.deepEqual(extra, [], '新增了厂商素材托管引用，应迁移到自有 CDN');
});
