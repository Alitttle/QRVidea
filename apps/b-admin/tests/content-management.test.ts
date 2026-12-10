import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { parseLegacyShareId } from '../src/utils/legacy-share-id.ts';
import {
  contentRow,
  videoRow,
  materialRow,
  mergeContentRows
} from '../src/pages/content/content-rows.ts';

test('only older share IDs and same-site older QR URLs can supply an import', () => {
  const origin = 'https://example.com';
  const remote = 'v-' + '1'.repeat(32);
  const local = 'shmif20t7pv8cpxy';
  assert.equal(parseLegacyShareId(`${origin}/app/#/tools/share/${remote}`, origin), remote);
  assert.equal(parseLegacyShareId(`#/tools/share/${local}?from=old-qr`, origin), local);
  assert.equal(parseLegacyShareId(remote, origin), remote);
  assert.equal(parseLegacyShareId(`https://other.test/app/#/tools/share/${remote}`, origin), '');
  assert.equal(parseLegacyShareId(`javascript:#/tools/share/${remote}`, origin), '');
  assert.equal(parseLegacyShareId(`${origin}/app/#/tools/share/c-${'1'.repeat(32)}`, origin), '');
});

test('all five generator types appear with persistent share URLs and bigint timestamps', () => {
  const mediaSource =
    'https://example.com/backend-api/media/content/c-test/source';
  for (const type of ['video', 'image', 'audio', 'file', 'link'] as const) {
    const row = contentRow(
      {
        id: 'c-test',
        type,
        name: 'Test',
        mime: '',
        size: '100' as any,
        createdAt: '123' as any,
        url: 'https://example.com',
        status: 'active'
      },
      'https://example.com/app/',
      mediaSource
    );
    assert.equal(row.type, type);
    assert.equal(row.size, 100);
    assert.equal(row.createdAt, 123);
    assert.deepEqual(
      row.thumbnail,
      type === 'image'
        ? { image: mediaSource }
        : type === 'video'
          ? { video: mediaSource }
          : undefined
    );
    assert.equal(
      row.url,
      type === 'link'
        ? 'https://example.com'
        : 'https://example.com/app/#/tools/share/c-test'
    );
  }
});
test('merging old and new uploads preserves identity, publication rules and upload ordering', () => {
  const pending = videoRow(
    {
      video_pool_id: 'same',
      title: 'pending',
      status: 50,
      ptime: '300'
    } as any,
    'https://example.com/video',
    { image: '/legacy-poster.png' }
  );
  const photo = materialRow({
    materialId: 'same',
    type: 'image',
    originalFilename: 'photo',
    fileSize: 20,
    ptime: '2026-12-10T00:00:00Z',
    shareUrl: 'https://example.com/photo',
    fileUrl: '/preview'
  } as any);
  const rows = mergeContentRows([pending, photo, pending]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].source, 'material');
  assert.deepEqual(rows[0].thumbnail, { image: '/preview' });
  assert.deepEqual(rows[1].thumbnail, { image: '/legacy-poster.png' });
  assert.equal(rows[1].shareable, false);
  assert.equal(
    videoRow({ ...{ video_pool_id: 'p', status: 61 } } as any, '/published')
      .shareable,
    true
  );
  assert.equal(
    materialRow({ materialId: 'pdf', type: 'pdf' } as any).type,
    'file'
  );
});
test('Chinese, Spanish and English name the same content destinations and all locales cover the new page', () => {
  for (const locale of ['zh_CN', 'zh_TW', 'en_US', 'es_ES', 'ja_JP', 'ko_KR']) {
    const pack = JSON.parse(
      fs.readFileSync(`src/intl/locales/${locale}.json`, 'utf8')
    );
    for (const key of [
      'video',
      'image',
      'audio',
      'file',
      'link',
      'restore',
      'purge',
      'saved_link',
      'legacy_import',
      'legacy_unavailable'
    ])
      assert.ok(pack.content_page[key], `${locale}:${key}`);
    assert.ok(pack.nav_sidebar.quick_create, locale);
    assert.doesNotMatch(pack.nav_sidebar.video_group, /视频|Video QR|影片/);
  }
  const router = fs.readFileSync('src/router/index.ts', 'utf8');
  const secureRoutes = router.slice(router.indexOf("path: '/secure'"));
  assert.match(secureRoutes, /path: 'video',[\s\S]*?pages\/content\/index.vue/);
  assert.match(secureRoutes, /path: 'video-recycle-bin',[\s\S]*?trash: true/);
  assert.match(
    secureRoutes,
    /path: 'video-library',[\s\S]*?pages\/secure-video\/index.vue/
  );
  assert.match(
    secureRoutes,
    /path: 'video-trash-library',[\s\S]*?pages\/secure-video\/video-recycle-bin\/index.vue/
  );
});
