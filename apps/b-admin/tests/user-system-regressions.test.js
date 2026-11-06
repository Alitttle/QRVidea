import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');

test('viewer export uses the runtime API host', () => {
  const api = read('src/apis/viewer.ts');

  assert.match(api, /import \{ resolveApiHost \}/);
  assert.match(api, /const baseUrl = resolveApiHost\(\)/);
  assert.doesNotMatch(api, /const baseUrl = import\.meta\.env\.API_HOST/);
});

test('tag deletion confirmation uses viewerCount from the list API', () => {
  const page = read('src/pages/user/user-tags.vue');

  assert.match(page, /const count = Number\(row\.viewerCount \|\| 0\)/);
  assert.doesNotMatch(page, /row\.viewerToTags\?\.length/);
  assert.doesNotMatch(page, /\(row as any\)\.taggedCount/);
});

test('batch access UI honors partial success and keeps failed selections', () => {
  const page = read('src/pages/user/user-list.vue');

  assert.match(page, /result\.failed === 0/);
  assert.match(page, /viewerSelection\.value = failedIds/);
  assert.match(page, /toast_block_partial/);
  assert.match(page, /toast_unblock_partial/);
  assert.equal(
    (page.match(/const handleBatchBlock = async/g) || []).length,
    1
  );
  assert.equal(
    (page.match(/const handleBatchUnblock = async/g) || []).length,
    1
  );
});

test('add-user submission has a re-entry guard and no swallowed API error', () => {
  const popup = read('src/pages/user/components/add-user-popup.vue');

  assert.match(popup, /const submitting = ref\(false\)/);
  assert.match(popup, /if \(submitting\.value\) return/);
  assert.match(popup, /submitting\.value = true/);
  assert.doesNotMatch(popup, /验证失败，不需要额外处理/);
});

test('collection editor validates labels/options and no longer reserves 242px', () => {
  const page = read('src/pages/user-messages/create.vue');

  assert.match(page, /toast_field_label_required/);
  assert.match(page, /toast_option_required/);
  assert.doesNotMatch(page, /margin-top:\s*242px/);
  assert.match(page, /@media \(width < 1080px\)/);
});

test('new user-system copy exists in zh/es/en locales', () => {
  const locales = ['zh_CN', 'es_ES', 'en_US'].map((name) =>
    JSON.parse(read(`src/intl/locales/${name}.json`))
  );

  for (const locale of locales) {
    for (const key of [
      'toast_block_partial',
      'toast_unblock_partial'
    ]) {
      assert.equal(typeof locale.user_list[key], 'string', key);
    }
    for (const key of [
      'toast_field_label_required',
      'toast_option_required'
    ]) {
      assert.equal(typeof locale.user_messages_create[key], 'string', key);
    }
  }
});
