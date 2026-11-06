/**
 * 视频回收站与列表组件：标题区外置后的结构约束。
 * Run: node --test tests/video-recycle-bin-header.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();

test('video-list 支持 hidePageTitleRow 并向外同步 total-change', () => {
  const source = fs.readFileSync(
    path.resolve(root, 'src/pages/secure-video/components/video-list.vue'),
    'utf8'
  );
  assert.match(source, /hidePageTitleRow/, '应定义 hidePageTitleRow');
  assert.match(source, /total-change/, '应 emit total-change');
  assert.match(
    source,
    /video-list-container--embedded/,
    '嵌入模式应有独立 class'
  );
});

test('video-list 无封面时仅展示占位 div，不渲染 img 避免裂图', () => {
  const source = fs.readFileSync(
    path.resolve(root, 'src/pages/secure-video/components/video-list.vue'),
    'utf8'
  );
  assert.match(
    source,
    /v-if="getVideoCover\(rowData\)"/,
    '封面为空时不应渲染 img'
  );
  assert.match(
    source,
    /\.video-thumbnail[\s\S]*background:\s*#E2E8F0/,
    '占位 div 应有默认背景色'
  );
});

test('视频回收站页使用 SecurePagePanel + PageSectionHeader + hide-page-title-row', () => {
  const source = fs.readFileSync(
    path.resolve(root, 'src/pages/secure-video/video-recycle-bin/index.vue'),
    'utf8'
  );
  assert.match(source, /PageSectionHeader/);
  assert.match(source, /SecurePagePanel/);
  assert.match(source, /hide-page-title-row/);
  assert.match(source, /@total-change/);
  assert.match(source, /video_list\.recycle_list_title/);
  assert.match(source, /video_list\.recycle_restore/);
  assert.match(source, /video_list\.recycle_permanent_delete/);
});
