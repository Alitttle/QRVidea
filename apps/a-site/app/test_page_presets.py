import json
import hashlib
import re
import unittest

import page_presets
import server
import test_page_builder as builder_tests
from test_page_editor import PageEditorFlow


class PagePresetsTest(PageEditorFlow):
    doc = builder_tests.PageBuilderTest.doc
    save = builder_tests.PageBuilderTest.save
    saved = builder_tests.PageBuilderTest.saved
    create_design = builder_tests.PageBuilderTest.create_design

    def preset(self, identifier='heading-simple', **changes):
        preset = page_presets.PRESETS[identifier]
        values = {lang: {key: field['default'][lang] for key, field in preset['fields'].items()} for lang in page_presets.LANGUAGES}
        return {'id': 'preset-block', 'type': 'preset', 'preset_id': identifier, 'values': values,
                'asset_ids': [None]*preset['image_count'], 'align': 'left', 'space': 'normal', **changes}

    def test_catalogue_and_all_nine_presets_publish(self):
        self.assertEqual(len(page_presets.PRESETS), 9)
        for category in ('标题', '正文', '图片'):
            self.assertEqual(sum(p['category'] == category for p in page_presets.PRESETS.values()), 3)
        for identifier, preset in page_presets.PRESETS.items():
            self.assertLessEqual(len(preset['html'].splitlines()), 30)
            self.assertNotRegex(preset['html'], r'(?:^|[;" ])(?:min-|max-)?width:\s*\d+px')
            self.assertNotIn('scale(', preset['html'])
            self.assertNotRegex(preset['html'], r'<script|\bon\w+=')
            block = self.preset(identifier)
            status, raw = self.create_design(self.doc(block), True)
            self.assertEqual(status, 201, raw)
            page = json.loads(raw)
            html = self.call('/q/' + page['slug'])[1].decode()
            self.assertIn('data-preset-field=', html)
            self.assertIn('data-localized-text=', html)
            self.assertIn('width:100%', html)
            self.assertEqual(page['builder']['blocks'][0]['preset_id'], identifier)

    def test_style_policy_only_allows_bundled_inline_style_hashes(self):
        with self.client.open(self.base + '/pages') as response:
            policy = response.headers['Content-Security-Policy']
        self.assertIn(page_presets.STYLE_POLICY, policy)
        self.assertIn("style-src 'self';", policy)
        self.assertNotIn("'unsafe-inline'", policy.split("style-src ", 1)[1].split(";", 1)[0])
        self.assertIn("script-src 'self' 'unsafe-inline' https://www.googletagmanager.com", policy)
        self.assertNotIn("'unsafe-eval'", policy)
        self.assertEqual(policy.count("'sha256-"), len(page_presets.STYLES))
        self.assertEqual(self.call('/preset-placeholder.svg')[0], 200)

    def test_tag_manager_container_snippet_is_on_every_marketing_page(self):
        for route in ('/', '/login', '/register', '/cases', '/privacy', '/terms', '/faq', '/viewer/login'):
            with self.subTest(route=route):
                status, body = self.call(route)
                self.assertEqual(status, 200)
                markup = body.decode()
                self.assertIn('<head>\n<!-- Google Tag Manager -->', markup)
                self.assertIn('src="https://www.googletagmanager.com/gtm.js?id=GTM-NTL9H4KJ"', markup)
                self.assertIn("gtag('js', new Date());", markup)

    def test_scenario_photos_are_local_and_available_in_published_pages(self):
        manifest = json.loads((server.ROOT / 'preset-media' / 'manifest.json').read_text(encoding='utf-8'))
        self.assertEqual(len(manifest['assets']), 3)
        photos = {}
        for asset in manifest['assets']:
            url = '/preset-media/' + asset['file']
            with self.client.open(self.base + url) as response:
                self.assertEqual(response.headers['Content-Type'], 'image/webp')
                raw = response.read()
            self.assertEqual(raw[:4], b'RIFF')
            self.assertEqual(raw[8:12], b'WEBP')
            self.assertEqual(hashlib.sha256(raw).hexdigest(), asset['sha256'])
            photos[url] = raw
        for preset in page_presets.PRESETS.values():
            if not preset['image_count']: continue
            self.assertNotIn('/preset-placeholder.svg', preset['html'])
            status, raw = self.create_design(self.doc(self.preset(preset['id'])), True)
            self.assertEqual(status, 201, raw)
            public = self.call('/q/' + json.loads(raw)['slug'])[1].decode()
            urls = re.findall(r'<img[^>]+src="([^"]+)"', preset['html'])
            self.assertEqual(len(urls), preset['image_count'])
            for url in urls:
                self.assertIn(url, photos)
                self.assertIn(f'src="{url}"', public)
        self.assertEqual(self.call('/preset-media/manifest.json')[0], 404)
        self.assertEqual(self.call('/preset-media/../server.py')[0], 404)

    def test_text_escaping_frozen_layout_and_rollback(self):
        block = self.preset('text-intro')
        block['values']['es-MX']['body'] = '<img src=x onerror=alert(1)>'
        block['values']['zh-CN']['body'] = '中文正文'
        page = self.page('Escaping')
        first = self.saved(page, self.doc(block), True)
        html = self.call('/q/' + page['slug'])[1].decode()
        self.assertIn('&lt;img src=x onerror=alert(1)&gt;', html)
        self.assertNotIn('<img src=x', html)
        self.assertIn('中文正文', html)
        block['values']['es-MX']['body'] = 'New draft text'
        draft = self.saved(first, self.doc(block))
        self.assertTrue(draft['has_unpublished_changes'])
        self.assertNotIn('New draft text', self.call('/q/' + page['slug'])[1].decode())
        self.saved(draft, self.doc(block), True)
        self.assertIn('New draft text', self.call('/q/' + page['slug'])[1].decode())
        self.assertEqual(self.rollback(page, first['current_revision_id'])[0], 200)
        self.assertNotIn('New draft text', self.call('/q/' + page['slug'])[1].decode())

    def test_grid_image_references_and_published_versions(self):
        asset = self.upload()
        block = self.preset('img-grid-3', asset_ids=[asset['id']]*3)
        page = self.page('Image grid')
        first = self.saved(page, self.doc(block), True)
        self.assertEqual([row['id'] for row in first['assets']], [asset['id']])
        public = self.call('/q/' + page['slug'])[1].decode()
        self.assertEqual(public.count('src="/api/media/' + asset['id']), 3)
        self.assertIn('grid-template-columns:repeat(3,minmax(0,1fr))', public)
        self.upload(path='/api/assets/' + asset['id'] + '/replace', raw=b'\x89PNG\r\n\x1a\nnew-image')
        self.assertEqual(self.call('/q/' + page['slug'])[1].decode(), public)
        self.assertEqual(self.call(f"/api/media/{asset['id']}?v={asset['current_version']}")[0], 200)
        block['asset_ids'] = [None]*3
        draft = self.saved(first, self.doc(block))
        self.assertEqual(draft['assets'], [])
        self.assertEqual(self.call(f"/api/media/{asset['id']}?v={asset['current_version']}")[0], 200)
        self.saved(draft, self.doc(block), True)
        self.assertEqual(self.call(f"/api/media/{asset['id']}?v={asset['current_version']}")[0], 404)

    def test_untrusted_html_fields_shapes_and_missing_images_rejected_atomically(self):
        page = self.page('Keep title')
        bad = [self.preset(html='<script>alert(1)</script>'), self.preset(preset_id='unknown'), self.preset(values=[]),
               self.preset(values={'fr': {'title': 'No'}}), self.preset(values={'es-MX': {'extra': 'No'}}),
               self.preset(values={'es-MX': {'title': {'html': '<b>bad</b>'}}}),
               self.preset(values={'es-MX': {'title': 'x'*161}}), self.preset(asset_ids=['unexpected'])]
        foreign = self.upload(client=self.other)
        bad.append(self.preset('img-feature', asset_ids=[foreign['id']]))
        video = self.data('/api/assets', method='POST', body=b'\x1aE\xdf\xa3queued', headers={'Content-Type':'video/webm','X-File-Name':'Queued.webm'})
        bad.append(self.preset('img-feature', asset_ids=[video['id']]))
        deleted = self.upload()
        with server.connect() as db: db.execute("UPDATE assets SET deleted_at=CURRENT_TIMESTAMP WHERE id=?", (deleted['id'],))
        bad.append(self.preset('img-feature', asset_ids=[deleted['id']]))
        for block in bad:
            self.assertIn(self.save(page, self.doc(block), title='Must roll back')[0], (400, 404))
            current = next(item for item in self.data('/api/pages') if item['id'] == page['id'])
            self.assertIsNone(current['builder']); self.assertEqual(current['title'], 'Keep title')
            self.assertEqual(current['assets'], [])

    def test_empty_and_long_preset_text_validation(self):
        block = self.preset('text-intro'); block['values']['es-MX']['body'] = ''
        self.assertEqual(self.create_design(self.doc(block), True)[0], 400)
        block['values']['es-MX']['body'] = 'x'*4000
        self.assertEqual(self.create_design(self.doc(block))[0], 201)
        block['values']['es-MX']['body'] += 'x'
        self.assertEqual(self.create_design(self.doc(block))[0], 400)


if __name__ == '__main__': unittest.main()
