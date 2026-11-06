import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');

test('custom page creation opens a template center before the editor', () => {
  const router = read('src/router/index.ts');
  const create = read('src/pages/custom-page/create.vue');
  const sidebar = read('src/layout/components/app-nav-bar/sidebar-nav.ts');

  assert.match(
    router,
    /path: 'custom-page\/create',[\s\S]{0,220}custom-page\/create\.vue/
  );
  assert.match(
    router,
    /path: 'custom-page\/create\/editor',[\s\S]{0,220}custom-page\/editor\.vue/
  );
  assert.match(
    router,
    /path: 'demo\/pages\/templates',[\s\S]{0,220}custom-page\/create\.vue/
  );
  assert.match(
    create,
    /path: '\/secure\/custom-page\/create\/editor',[\s\S]{0,100}templateid/
  );
  assert.match(create, /function useBlank\(\)/);
  assert.match(create, /@click="useBlank"/);
  assert.match(create, /custom-page-public\/create\?blank=1/);
  assert.match(create, /PAGE_TEMPLATES\.filter/);
  assert.match(create, /template-card__action/);
  assert.match(sidebar, /path: '\/secure\/custom-page\/create'/);
});

test('authenticated editor applies the templateid route query', () => {
  const editor = read('src/pages/custom-page/editor.vue');
  assert.match(
    editor,
    /const maybeApplyGuestTemplateFromQuery = async \(\) => \{\s+if \(!editor\.value \|\| editPageLoaded\.value\) return;/
  );
  assert.match(
    editor,
    /applyPageTemplateToEditor\(template, \{\s+skipConfirm: true\s+\}\)/
  );
});

test('blank editor presents a premium empty-canvas entry with real actions', () => {
  const editor = read('src/pages/custom-page/editor.vue');
  const styles = read('src/pages/custom-page/editor.scss');

  assert.match(editor, /class="editor-empty-canvas"/);
  assert.match(editor, /@click="startBlankEditing"/);
  assert.match(editor, /@click="templateDialogVisible = true"/);
  assert.match(editor, /@click="focusPresetPanel"/);
  assert.match(editor, /function refreshCanvasEmptyState\(\)/);
  assert.match(editor, /ed\.on\('component:remove'/);
  assert.match(editor, /data-cp-blank-starter="1"/);
  assert.match(editor, /data-cp-blank-title="1"/);
  assert.match(editor, /currentEditor\.select\(titleTarget\)/);
  assert.match(styles, /\.editor-empty-canvas/);
  assert.match(styles, /--studio-blue: #0F766E/);
  assert.match(styles, /--studio-indigo: #172554/);
  assert.doesNotMatch(editor, /class="editor-guest-brand"/);
});

test('template center copy is complete in every supported locale', () => {
  const locales = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ja_JP', 'ko_KR'];
  const requiredKeys = [
    'title',
    'subtitle',
    'search_placeholder',
    'all_templates',
    'use_template',
    'blank_create',
    'blank_desc',
    'blank_canvas_title',
    'blank_canvas_hint',
    'components_library',
    'step_edit',
    'step_publish',
    'template_count',
    'empty_title',
    'manage',
    'back'
  ];

  for (const locale of locales) {
    const messages = JSON.parse(read(`src/intl/locales/${locale}.json`));
    for (const key of requiredKeys) {
      assert.equal(
        typeof messages.custom_page_create?.[key],
        'string',
        `${locale}.custom_page_create.${key}`
      );
    }
    for (const key of [
      'workspace_title',
      'workspace_desc',
      'total_pages',
      'view_templates'
    ]) {
      assert.equal(
        typeof messages.custom_page_list?.[key],
        'string',
        `${locale}.custom_page_list.${key}`
      );
    }
  }
});
