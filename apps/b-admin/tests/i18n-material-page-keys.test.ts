import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const __dirname = dirname(fileURLToPath(import.meta.url));

function getNestedValue(obj: unknown, path: string): string {
  const keys = path.split('.');
  let result: unknown = obj;
  for (const key of keys) {
    if (result && typeof result === 'object' && key in result) {
      result = (result as Record<string, unknown>)[key];
    } else {
      return path;
    }
  }
  return typeof result === 'string' ? result : path;
}

test('material_page i18n keys exist in all locales', { timeout: 8000 }, () => {
  const localeFiles = ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ko_KR', 'ja_JP'];
  const keyPaths = [
    'material_page.type_video',
    'material_page.type_image',
    'material_page.type_document',
    'material_page.type_audio',
    'material_page.all_with_type',
    'material_page.upload_with_type',
    'material_page.empty_with_type',
    'material_page.search_placeholder',
    'material_page.col_material_info',
    'material_page.col_material_id',
    'material_page.col_creator',
    'material_page.col_created_at',
    'material_page.col_upload_status',
    'material_page.col_tags',
    'material_page.col_actions',
    'material_page.copy',
    'material_page.link_tags',
    'material_page.download',
    'material_page.copy_link',
    'material_page.delete',
    'material_page.move',
    'material_page.group_edit',
    'material_page.group_delete',
    'material_page.selected_count',
    'material_page.confirm_delete_named',
    'material_page.confirm_delete_batch',
    'material_page.confirm_delete_group',
    'material_page.upload_format_line',
    'material_page.tag_dialog_title',
    'material_page.qrcode_style_title',
    'material_page.status_preuploading',
    'material_page.status_success',
    'material_page.status_error',
    'material_page.status_deleted',
    'material_page.status_cancelled',
    'material_page.word_video',
    'material_page.word_asset',
    'material_page.err_group_name_exists',
    'material_page.err_group_type_required',
    'nav_sidebar.material'
  ];
  for (const locale of localeFiles) {
    const path = join(__dirname, `../src/intl/locales/${locale}.json`);
    const json = JSON.parse(readFileSync(path, 'utf8')) as Record<
      string,
      unknown
    >;
    for (const keyPath of keyPaths) {
      const value = getNestedValue(json, keyPath);
      assert.notEqual(
        value,
        keyPath,
        `Missing i18n key "${keyPath}" in locale ${locale}`
      );
    }
  }
});

test(
  'material/index.vue references expected material_page keys',
  { timeout: 8000 },
  () => {
    const vuePath = join(__dirname, '../src/pages/material/index.vue');
    const src = readFileSync(vuePath, 'utf8');

    const expectedKeys = [
      'material_page.all_with_type',
      'material_page.upload_with_type',
      'material_page.empty_with_type',
      'material_page.search_placeholder',
      'material_page.col_material_info',
      'material_page.col_material_id',
      'material_page.col_creator',
      'material_page.col_created_at',
      'material_page.col_upload_status',
      'material_page.col_tags',
      'material_page.col_actions',
      'material_page.copy',
      'material_page.link_tags',
      'material_page.download',
      'material_page.copy_link',
      'material_page.delete',
      'material_page.move',
      'material_page.group_edit',
      'material_page.group_delete',
      'material_page.selected_count',
      'material_page.confirm_delete_named',
      'material_page.confirm_delete_batch',
      'material_page.confirm_delete_group',
      'material_page.toast_delete_ok',
      'material_page.toast_delete_fail',
      'material_page.toast_batch_delete_ok',
      'material_page.toast_id_copied',
      'nav_sidebar.material'
    ];

    for (const key of expectedKeys) {
      assert.ok(
        src.includes(`'${key}'`) || src.includes(`"${key}"`),
        `material/index.vue should reference i18n key "${key}"`
      );
    }

    // Strip HTML comments before scanning for hardcoded UI Chinese in template.
    // The remaining commented-out action buttons (编辑内容/预览/生成二维码/下载/删除)
    // still live inside <!-- ... --> blocks and must not trigger this check.
    const templateMatch = src.match(/<template>([\s\S]*?)<\/template>/);
    assert.ok(templateMatch, 'should have a <template> block');
    const templateNoComments = (templateMatch?.[1] ?? '').replace(
      /<!--[\s\S]*?-->/g,
      ''
    );

    // Title strings that used to be hardcoded should now be gone.
    const bannedFragments = [
      '素材库',
      '搜索素材名称',
      '素材信息',
      '素材ID',
      '关联标签',
      '已选 '
    ];
    for (const fragment of bannedFragments) {
      assert.ok(
        !templateNoComments.includes(fragment),
        `template should not contain hardcoded "${fragment}"`
      );
    }
  }
);
