/**
 * @polyv/vue-components useConfigProvider globalLang must match vd() keys (zh_CN, zh_TW, en, ja, ko).
 * Hyphens like zh-CN break $t lookup → pagination size labels become blank.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const appVue = fs.readFileSync(path.join(process.cwd(), 'src/App.vue'), 'utf8');

test('App.vue passes vue-components locale keys with underscore', () => {
  assert.match(appVue, /return\s+'zh_CN'/);
  assert.match(appVue, /return\s+'zh_TW'/);
  assert.doesNotMatch(appVue, /globalLang[\s\S]*return\s+'zh-CN'/);
  assert.doesNotMatch(appVue, /globalLang[\s\S]*return\s+'zh-TW'/);
});

test('App.vue reads language via storeToRefs so polyv/vue-components locale follows UI lang', () => {
  assert.match(appVue, /import\s+\{\s*storeToRefs\s*\}\s+from\s+['"]pinia['"]/);
  assert.match(
    appVue,
    /const\s+\{\s*language\s*\}\s*=\s*storeToRefs\(\s*systemSettingStore\s*\)/
  );
  assert.doesNotMatch(
    appVue,
    /const\s+\{\s*language\s*\}\s*=\s*systemSettingStore\s*;/
  );
});
