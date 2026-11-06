/**
 * #23525 验收契约测试 —— 素材二维码 URL 拼装（admin）
 *
 * 契约来源：docs/execution-plan.md §6.2 + CONTEXT.md D2/D4（唯一真源）：
 *   - 「生成二维码」用列表项服务端下发的 `shareUrl`（= 预览页链接，不带 entry），
 *     二维码内容 = `appendQrcodeEntryParam(shareUrl)` → `{origin}/material/{id}?entry=qrcode`；
 *   - 「复制链接」复制同一个 shareUrl（**不带** entry=qrcode）；
 *   - 平台默认域名与自定义域名两种 origin 都必须支持，参数不得覆盖既有 query。
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appendQrcodeEntryParam,
  QRCODE_ENTRY_QUERY
} from '../src/utils/qrcode-entry.ts';

const parse = (url: string) => new URL(url);

test('二维码内容 = shareUrl + entry=qrcode（平台默认域）', () => {
  const shareUrl = 'https://watch.52player.net/material/mid-1';
  const qrcodeUrl = appendQrcodeEntryParam(shareUrl);

  assert.equal(
    qrcodeUrl,
    'https://watch.52player.net/material/mid-1?entry=qrcode'
  );
  assert.equal(parse(qrcodeUrl).searchParams.get('entry'), 'qrcode');
  assert.equal(parse(qrcodeUrl).pathname, '/material/mid-1');
});

test('二维码内容 = shareUrl + entry=qrcode（自定义域名）', () => {
  const qrcodeUrl = appendQrcodeEntryParam(
    'https://video.customer.com/material/11111111-1111-4111-8111-111111111111'
  );

  assert.equal(parse(qrcodeUrl).host, 'video.customer.com');
  assert.equal(
    parse(qrcodeUrl).pathname,
    '/material/11111111-1111-4111-8111-111111111111'
  );
  assert.equal(parse(qrcodeUrl).searchParams.get('entry'), 'qrcode');
});

test('shareUrl 无 entry 时，二维码 URL 与复制链接唯一的差别就是 entry=qrcode', () => {
  const shareUrl = 'https://watch.52player.net/material/mid-1';
  const qrcodeUrl = appendQrcodeEntryParam(shareUrl);

  assert.equal(qrcodeUrl.startsWith(`${shareUrl}?`), true);
  assert.equal(parse(shareUrl).searchParams.has('entry'), false);
});

test('保留 shareUrl 既有 query，不覆盖', () => {
  const qrcodeUrl = appendQrcodeEntryParam(
    'https://watch.52player.net/material/mid-1?from=wx&lang=zh_CN'
  );

  assert.equal(parse(qrcodeUrl).searchParams.get('from'), 'wx');
  assert.equal(parse(qrcodeUrl).searchParams.get('lang'), 'zh_CN');
  assert.equal(parse(qrcodeUrl).searchParams.get('entry'), 'qrcode');
});

test('重复调用幂等（只出现一个 entry 参数）', () => {
  const once = appendQrcodeEntryParam(
    'https://watch.52player.net/material/mid-1'
  );
  const twice = appendQrcodeEntryParam(once);

  assert.equal(twice, once);
  assert.equal(once.split('entry=').length - 1, 1);
});

test('video 素材 shareUrl 为空串 → 不拼出坏 URL（D1：视频走安全视频二维码）', () => {
  assert.equal(appendQrcodeEntryParam(''), '');
});

test('相对路径也支持（http 环境 / 相对 shareUrl）', () => {
  const qrcodeUrl = appendQrcodeEntryParam('/material/mid-1');

  assert.equal(qrcodeUrl, '/material/mid-1?entry=qrcode');
});

test('entry 参数常量与二维码来源标记一致', () => {
  assert.equal(QRCODE_ENTRY_QUERY.entry, 'qrcode');
});
