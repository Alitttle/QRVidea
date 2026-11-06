/**
 * PageSectionHeader：右上角操作区使用 #actions，避免撑高标题文档流。
 * Run: node --test tests/page-section-header-actions-slot.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();

test('PageSectionHeader 含 actions 插槽与绝对定位容器', () => {
  const source = fs.readFileSync(
    path.resolve(root, 'src/components/page-section-header.vue'),
    'utf8'
  );
  assert.match(source, /<slot name="actions"/);
  assert.match(source, /page-section-header__actions/);
  assert.match(source, /page-section-header__head-wrap/);
});
