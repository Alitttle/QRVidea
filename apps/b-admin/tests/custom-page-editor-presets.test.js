/**
 * Requires Node.js 22+ for TypeScript import (strip types).
 * Run: node --experimental-strip-types --test tests/custom-page-editor-presets.test.js
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

import {
  buildBlockPresetsForChat,
  DEFAULT_PRESET_TAB,
  DEFAULT_THEME_ID,
  PRESET_GROUPS,
  PRESET_TAB_KEYS,
  THEMES,
  createThemeCssRule,
  createThemeStyle,
  findPresetThemeIdByTokens,
  inferThemeIdFromCss,
  parseThemeTokensFromCss
} from '../src/pages/custom-page/editor-presets.ts';
import { qrcodePresets } from '../src/pages/custom-page/content-presets.ts';
import { buildBottomNavRuntimeScript } from '../src/pages/custom-page/plugins/buttom-nav-templates.ts';
import { BOTTOM_NAV_LLM_STRUCTURE_GUIDE } from '../src/pages/custom-page/tools/bottom-nav-llm-guide.ts';
import { PRESET_LLM_DESIGN_GUIDE } from '../src/pages/custom-page/tools/preset-llm-design-guide.ts';

test('DEFAULT_PRESET_TAB is video for Super QR editor sidebar', () => {
  assert.equal(DEFAULT_PRESET_TAB, 'video');
  assert.ok(PRESET_TAB_KEYS.includes(DEFAULT_PRESET_TAB));
  const editorSrc = readFileSync(
    join(__dirname, '../src/pages/custom-page/editor.vue'),
    'utf8'
  );
  assert.ok(
    editorSrc.includes('ref<PresetTabKey>(DEFAULT_PRESET_TAB)'),
    'editor.vue should initialize activePresetTab from DEFAULT_PRESET_TAB'
  );
  assert.ok(
    !editorSrc.includes('ref<PresetTabKey>(PRESET_TAB_KEYS[0])'),
    'editor.vue should not default to PRESET_TAB_KEYS[0]'
  );
});

test('BOTTOM_NAV_LLM_STRUCTURE_GUIDE documents page-container and bottom-nav', () => {
  assert.ok(BOTTOM_NAV_LLM_STRUCTURE_GUIDE.includes('page-container'));
  assert.ok(
    BOTTOM_NAV_LLM_STRUCTURE_GUIDE.includes('data-gjs-type="bottom-nav"')
  );
  assert.ok(BOTTOM_NAV_LLM_STRUCTURE_GUIDE.includes('data-pages'));
  assert.ok(BOTTOM_NAV_LLM_STRUCTURE_GUIDE.includes('只改某一两个 Tab'));
});

test('PRESET_LLM_DESIGN_GUIDE stresses placeholders and theme variables', () => {
  assert.ok(PRESET_LLM_DESIGN_GUIDE.includes('占位'));
  assert.ok(PRESET_LLM_DESIGN_GUIDE.includes('--cp-theme-primary'));
  assert.ok(PRESET_LLM_DESIGN_GUIDE.includes('custom-page-preset-section'));
  assert.ok(PRESET_LLM_DESIGN_GUIDE.includes('原样保留'));
});

function nestedGet(obj, path) {
  const keys = path.split('.');
  let cur = obj;
  for (const k of keys) {
    if (cur && typeof cur === 'object' && k in cur) cur = cur[k];
    else return path;
  }
  return typeof cur === 'string' ? cur : path;
}

function mockTFromZhPack() {
  const pack = JSON.parse(
    readFileSync(
      join(
        __dirname,
        '../src/intl/locales/custom_page_presets/packs/zh_CN.json'
      ),
      'utf8'
    )
  );
  return (key) => nestedGet(pack, key);
}

test('BLOCK_PRESETS_FOR_CHAT aggregates all sidebar block presets with html', () => {
  const t = mockTFromZhPack();
  const BLOCK_PRESETS_FOR_CHAT = buildBlockPresetsForChat(t);
  assert.ok(BLOCK_PRESETS_FOR_CHAT.length > PRESET_GROUPS.content.length);
  assert.ok(BLOCK_PRESETS_FOR_CHAT.some((p) => p.id.startsWith('title-')));
  assert.ok(BLOCK_PRESETS_FOR_CHAT.some((p) => p.id.startsWith('content-')));
  assert.ok(BLOCK_PRESETS_FOR_CHAT.every((p) => p.html && p.html.length > 0));
  assert.ok(
    BLOCK_PRESETS_FOR_CHAT.some((p) => p.previewText.startsWith('[标题]'))
  );
  assert.ok(
    BLOCK_PRESETS_FOR_CHAT.some((p) => p.previewText.startsWith('[正文]'))
  );
});

test('preset tabs expose the expected sidebar categories', () => {
  assert.deepEqual(
    [...PRESET_TAB_KEYS],
    [
      'title',
      'content',
      'image',
      'route',
      'bottomNav',
      'line',
      'video',
      'column',
      'category',
      'formCollection',
      'qrcode'
    ]
  );
});

test('preset groups provide at least two presets for non-theme tabs', () => {
  const keys = [
    'title',
    'content',
    'image',
    'route',
    'bottomNav',
    'line',
    'video',
    'column',
    'category',
    'formCollection'
  ];
  for (const key of keys) {
    assert.ok(
      PRESET_GROUPS[key].length >= 2,
      `${key} should provide at least two presets`
    );
  }
});

test('bottom navigation presets avoid profile-only pages', () => {
  for (const preset of PRESET_GROUPS.bottomNav) {
    assert.doesNotMatch(preset.html, /page-profile/);
    assert.doesNotMatch(preset.html, />我的</);
    assert.match(preset.html, /page-contact/);
  }
});

test('theme helpers serialize css variables and canvas background', () => {
  const style = createThemeStyle(THEMES[0]);
  const cssRule = createThemeCssRule(THEMES[0]);

  assert.match(style, /--cp-theme-primary:/);
  assert.match(style, /--cp-theme-canvas-bg:/);
  assert.equal(cssRule['background-color'], 'var(--cp-theme-canvas-bg)');
  assert.equal(cssRule['--cp-theme-primary'], THEMES[0].primary);
});

test('inferThemeIdFromCss matches saved theme tokens', () => {
  const css = `body { ${createThemeStyle(THEMES[2])}; }`;

  assert.equal(inferThemeIdFromCss(css), THEMES[2].id);
  assert.equal(inferThemeIdFromCss('body { color: #333; }'), DEFAULT_THEME_ID);
});

test('parseThemeTokensFromCss reads variables and matches presets', () => {
  const css = `body { ${createThemeStyle(THEMES[1])}; }`;
  const tokens = parseThemeTokensFromCss(css);

  assert.ok(tokens);
  assert.equal(findPresetThemeIdByTokens(tokens), THEMES[1].id);
});

test('parseThemeTokensFromCss returns null without primary variable', () => {
  assert.equal(parseThemeTokensFromCss('body { color: red; }'), null);
});

test('bottom nav runtime script normalizes active tab on init', () => {
  const script = buildBottomNavRuntimeScript();
  assert.match(script, /function syncActiveState/);
  assert.match(script, /syncActiveState\(navItems, initialActivePageId\)/);
  assert.match(
    script,
    /classList\.toggle\('active', itemTarget === activePageId\)/
  );
});

test('qrcode-05 sell points are plain-text rows (GrapesJS text type)', () => {
  const preset = qrcodePresets.find((p) => p.id === 'qrcode-05');
  assert.ok(preset, 'qrcode-05 preset exists');
  assert.match(preset.html, /class="[^"]*desc-edit desc1/);
  assert.match(preset.html, /• 1 对 1 答疑/);
  assert.doesNotMatch(
    preset.html,
    /<span class="style-background"[^>]*><\/span>1 对 1 答疑/
  );
});
