/**
 * 回归：视频「生成二维码 / 分辨率设置」弹窗崩溃
 *
 * 未编码完成的视频 ext 里没有 out_br / resolution（后端 VideoExtDto 均为可选字段），
 * resolution-setting 之前直接 `props.video.ext.out_br.split(',')` →
 * TypeError: Cannot read properties of undefined (reading 'split')，
 * 而该组件在 video-list 里是同级弹窗，任何一次打开弹窗都会连带渲染它 → 整个页面报错。
 *
 * Run: node --experimental-strip-types --test --test-timeout=10000 tests/parse-csv-list.test.js
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { parseCsvList } from '../src/tools/parse-csv-list.ts';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const settingVue = fs.readFileSync(
  path.join(
    rootDir,
    '..',
    'src/pages/secure-video/resolution-setting/index.vue'
  ),
  'utf8'
);

test('parseCsvList tolerates missing / empty fields', () => {
  assert.deepEqual(parseCsvList(undefined), []);
  assert.deepEqual(parseCsvList(null), []);
  assert.deepEqual(parseCsvList(''), []);
  assert.deepEqual(parseCsvList('   '), []);
});

test('parseCsvList splits, trims and drops empty entries', () => {
  assert.deepEqual(parseCsvList('400,1000,1665'), ['400', '1000', '1665']);
  assert.deepEqual(parseCsvList('202x360,404x720,608x1080'), [
    '202x360',
    '404x720',
    '608x1080'
  ]);
  assert.deepEqual(parseCsvList(' 400 , 1000 '), ['400', '1000']);
  assert.deepEqual(parseCsvList('400,'), ['400']);
  assert.deepEqual(parseCsvList(0), ['0']);
});

test('resolution-setting reads ext lists through parseCsvList (no bare .split)', () => {
  assert.match(settingVue, /parseCsvList\(ext\?\.out_br\)/);
  assert.match(settingVue, /parseCsvList\(ext\?\.resolution\)/);
  assert.doesNotMatch(settingVue, /ext\.out_br\.split/);
  assert.doesNotMatch(settingVue, /ext\.resolution\.split/);
});

test('real un-encoded video ext no longer throws', () => {
  // 2026-10-12 本地实测那条「刚上传、还没编码」的视频 ext 形状
  const ext = {
    video_pool_id: 'xef2541332a907bf462f35b653399a02',
    uploadIp: '192.168.65.1',
    storage_type: 'ab',
    source_file:
      'vod-upload/uploadvideo/20261012/xef2541332a907bf462f35b653399a02.mp4',
    source_filesize: 41516609,
    playtime: '184.334',
    duration: '00:03:04'
  };

  // 旧写法必须抛错——守住这条回归的意图
  assert.throws(() => ext.out_br.split(','), TypeError);

  // 新写法拿到空列表，弹窗渲染成一个空列表而不是崩掉
  assert.deepEqual(parseCsvList(ext.out_br), []);
  assert.deepEqual(parseCsvList(ext.resolution), []);

  // 编码完成后的真实值仍然正常解析
  assert.deepEqual(parseCsvList('400,1000,1665'), ['400', '1000', '1665']);
});
