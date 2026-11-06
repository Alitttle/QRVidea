/**
 * 页面级头部组件使用回归：避免页面改回手写标题后与设计稿不一致。
 *
 * Run: node --test tests/page-section-header-usage.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();

const files = [
  'src/pages/account/account-info.vue',
  'src/pages/account/change-password.vue',
  'src/pages/account/upgrade.vue',
  'src/pages/global-setting/video-setting.vue',
  'src/pages/global-setting/host.vue',
  'src/pages/global-setting/foolter.vue',
  'src/pages/video-column/index.vue',
  'src/pages/video-column/edit.vue',
  'src/pages/user/user-list.vue',
  'src/pages/user/user-tags.vue',
  'src/pages/user/user-detail.vue',
  'src/pages/material/index.vue',
  'src/pages/custom-page/index.vue',
  'src/pages/user-video-category/index.vue',
  'src/pages/secure-album/album-collection.vue',
  'src/pages/secure-video/video-recycle-bin/index.vue',
  'src/pages/secure-video/video-edit.vue',
  'src/pages/secure-video/video-outline-edit.vue',
  'src/pages/user-messages/collection-detail.vue',
  'src/pages/user-messages/index.vue',
  'src/pages/user-messages/detail.vue',
  'src/pages/user-messages/create.vue',
  'src/pages/user-messages/review.vue'
];

/** 与 MainContainer 同壳的 SecurePagePanel，避免路由间白底/圆角/阴影跳跃 */
const secureShellFiles = files.filter(
  (f) => f !== 'src/pages/account/upgrade.vue'
);

test('统一页面头部组件在目标页面中被使用', () => {
  files.forEach((file) => {
    const source = fs.readFileSync(path.resolve(root, file), 'utf8');
    assert.match(
      source,
      /import\s+PageSectionHeader\s+from\s+['"]@\/components\/page-section-header\.vue['"]/,
      `${file} 必须引入 PageSectionHeader`
    );
    assert.match(
      source,
      /<page-section-header[\s>]/,
      `${file} 必须使用 <page-section-header>`
    );
  });
});

test('目标页面使用 SecurePagePanel 作为内容壳（upgrade 使用 MainContainer 除外）', () => {
  secureShellFiles.forEach((file) => {
    const source = fs.readFileSync(path.resolve(root, file), 'utf8');
    assert.match(
      source,
      /import\s+SecurePagePanel\s+from\s+['"]@\/components\/secure-page-panel\.vue['"]/,
      `${file} 必须引入 SecurePagePanel`
    );
    assert.match(
      source,
      /<secure-page-panel[\s>]/,
      `${file} 必须使用 <secure-page-panel>`
    );
  });
});
