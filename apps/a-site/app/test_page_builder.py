import copy
import json
import time
import unittest
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, build_opener

import server
from test_page_editor import PageEditorFlow


class PageBuilderTest(PageEditorFlow):
    def create_design(self, doc, publish=False, client=None, **values):
        return self.call('/api/pages/builder', 'POST', {
            'title': 'New design', 'description': 'From editor', 'document': doc,
            'expected_version': 0, 'publish': publish, **values}, client=client)

    def test_direct_creation_draft_then_publish_and_direct_publish(self):
        layout = self.doc(self.block(), self.block('qr', 'qr'))
        status, raw = self.create_design(layout)
        self.assertEqual(status, 201, raw)
        draft = json.loads(raw)
        self.assertEqual(draft['builder_version'], 1)
        self.assertEqual(draft['state'], 'draft')
        self.assertEqual(self.call('/q/' + draft['slug'])[0], 404)
        published = self.saved(draft, layout, True)
        self.assertEqual(published['public_url'], draft['public_url'])
        asset = self.upload()
        status, raw = self.create_design(self.doc(self.block('photo', 'image', asset_id=asset['id'])), True)
        self.assertEqual(status, 201, raw)
        direct = json.loads(raw)
        self.assertEqual(direct['state'], 'published')
        self.assertEqual([a['id'] for a in direct['assets']], [asset['id']])
        self.assertEqual(self.call('/q/' + direct['slug'])[0], 200)

    def test_failed_direct_creation_leaves_no_page_or_attachments(self):
        before = self.data('/api/pages')
        for doc, publish, values in [
            (self.doc(), True, {}),
            (self.doc(self.block()), False, {'title': ''}),
            (self.doc(self.block()), False, {'expected_version': 3}),
            (self.doc(self.block('bad', 'image', asset_id=self.upload(client=self.other)['id'])), False, {}),
            (self.doc(self.block()), 'yes', {}),
            (self.doc(self.block()), False, {'content_type': 'album'}),
            (self.doc(*[self.block(str(i), 'text', text='x'*4000) for i in range(60)]), False, {})
        ]:
            self.assertIn(self.create_design(doc, publish, **values)[0], (400, 404, 409))
            self.assertEqual(self.data('/api/pages'), before)
        video = self.data('/api/assets', method='POST', body=b'\x1aE\xdf\xa3queued-video', headers={'Content-Type': 'video/webm', 'X-File-Name': 'Demo.webm'})
        self.assertEqual(self.create_design(self.doc(self.block('video', 'video', asset_id=video['id'])), True)[0], 409)
        self.assertEqual(self.data('/api/pages'), before)
        with server.connect() as db: self.assertEqual(db.execute('SELECT COUNT(*) FROM page_assets').fetchone()[0], 0)

    def test_direct_creation_permissions_csrf_and_guest_quota(self):
        me = self.data('/api/me'); layout = self.doc(self.block())
        self.assertEqual(self.call('/api/pages/builder', 'POST', {}, headers={'Origin': 'https://evil.test'})[0], 403)
        anon = build_opener(HTTPCookieProcessor(CookieJar()))
        self.assertEqual(self.create_design(layout, client=anon)[0], 401)
        for role in ('viewer', 'editor'):
            with server.connect() as db: db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?', (role, me['workspace']['id'], me['id']))
            self.assertEqual(self.create_design(layout, True)[0], 403)
            self.assertEqual(self.create_design(layout)[0], 403 if role == 'viewer' else 201)
        guest = build_opener(HTTPCookieProcessor(CookieJar()))
        self.data('/api/guest', method='POST', body={}, client=guest)
        self.assertEqual(self.create_design(self.doc(), True, client=guest)[0], 400)
        self.assertEqual(self.data('/api/pages', client=guest), [])
        status, raw = self.create_design(layout, True, client=guest)
        self.assertEqual(status, 201, raw)
        self.assertEqual(self.create_design(layout, client=guest)[0], 403)
        page = json.loads(raw)
        self.assertEqual(self.saved(page, layout, client=guest)['id'], page['id'])

    def doc(self, *blocks):
        return {'schema': 1, 'theme': {'surface': 'cream', 'accent': 'forest', 'width': 'narrow'}, 'blocks': list(blocks)}

    def block(self, identifier='heading', kind='heading', **values):
        return {'id': identifier, 'type': kind, 'text': 'Información útil', 'align': 'left', 'space': 'normal', **values}

    def save(self, page, doc, publish=False, client=None, version=None, **values):
        body = {'title': 'Página de productos', 'description': 'Detalles', 'translations': {'en': {'title': 'Products'}},
                'expected_version': page.get('builder_version', 0) if version is None else version, 'document': doc, **values}
        return self.call(f"/api/pages/{page['id']}/{'builder-publish' if publish else 'builder'}", 'POST', body, client=client)

    def saved(self, page, doc, publish=False, **values):
        status, body = self.save(page, doc, publish, **values)
        self.assertEqual(status, 200, body)
        return json.loads(body)

    def test_text_only_draft_publish_and_frozen_layout_with_same_qr(self):
        page = self.page('Products')
        layout = self.doc(self.block(translations={'en': 'Product information', 'zh-CN': '产品说明'}), self.block('qr', 'qr'))
        draft = self.saved(page, layout)
        self.assertEqual(self.call('/q/' + page['slug'])[0], 404)
        first = self.saved(draft, layout, True)
        qr = self.call(f"/api/pages/{page['id']}/qr.svg")[1]
        html = self.call('/q/' + page['slug'])[1].decode()
        self.assertIn('产品说明', html); self.assertIn('builder-document', html)
        self.assertIn('<svg ', html)
        layout['blocks'][0]['text'] = 'Texto nuevo'
        changed = self.saved(first, layout)
        self.assertTrue(changed['has_unpublished_changes'])
        self.assertNotIn('Texto nuevo', self.call('/q/' + page['slug'])[1].decode())
        second = self.saved(changed, layout, True)
        self.assertIn('Texto nuevo', self.call('/q/' + page['slug'])[1].decode())
        self.assertEqual(second['public_url'], first['public_url'])
        self.assertEqual(qr, self.call(f"/api/pages/{page['id']}/qr.svg")[1])
        self.assertFalse(second['has_unpublished_changes'])
        self.assertEqual(self.rollback(page, first['current_revision_id'])[0], 200)
        self.assertNotIn('Texto nuevo', self.call('/q/' + page['slug'])[1].decode())

    def test_media_selected_only_and_versions_are_immutable(self):
        page = self.page('Media'); asset = self.upload(); extra = self.upload(name='Private.png')
        self.attach(page, extra)
        layout = self.doc(self.block('photo', 'image', asset_id=asset['id']))
        first = self.saved(page, layout, True)
        self.assertEqual([row['id'] for row in first['assets']], [asset['id']])
        self.assertEqual(self.call('/api/media/' + extra['id'])[0], 404)
        original = f"/api/media/{asset['id']}?v={asset['current_version']}"
        replacement = self.upload(path='/api/assets/' + asset['id'] + '/replace', raw=b'\x89PNG\r\n\x1a\nnew')
        self.assertEqual(self.call(original)[1], b'\x89PNG\r\n\x1a\nfirst-version')
        self.assertEqual(self.call(f"/api/media/{asset['id']}?v={replacement['current_version']}")[0], 404)
        text_only = self.saved(first, self.doc(self.block()))
        self.assertEqual(text_only['assets'], [])
        self.assertEqual(self.call(original)[0], 200)
        self.saved(text_only, self.doc(self.block()), True)
        self.assertEqual(self.call(original)[0], 404)

    def test_conflicts_preserve_document_and_metadata(self):
        page = self.page('Two windows'); layout = self.doc(self.block())
        first = self.saved(page, layout)
        status, raw = self.save(page, self.doc(self.block(text='Stale')), title='Overwritten')
        self.assertEqual(status, 409, raw)
        self.assertEqual(json.loads(raw)['code'], 'builderConflict')
        self.data('/api/pages/' + page['id'], method='PUT', body={'title': 'Other window'})
        self.assertEqual(self.save(first, layout)[0], 409)
        current = next(row for row in self.data('/api/pages') if row['id'] == page['id'])
        self.assertEqual(current['title'], 'Other window')
        self.assertEqual(current['builder'], layout | {'blocks': [layout['blocks'][0] | {'translations': {}}]})

    def test_validation_no_scripts_css_foreign_or_deleted_media(self):
        page = self.page('Validation'); asset = self.upload(); foreign = self.upload(client=self.other)
        invalid = [self.doc(self.block('x', 'html')), self.doc(self.block(style='color:red')),
                   self.doc(self.block(), self.block()), self.doc(*[self.block(str(i)) for i in range(61)]),
                   self.doc(self.block('x', 'image', asset_id=foreign['id'])), self.doc(self.block('x', 'video', asset_id=asset['id']))]
        for value in invalid:
            self.assertIn(self.save(page, value)[0], (400, 404))
        for url in ('javascript:alert(1)', 'data:text/html,<script>', '//example.test', '/api/me', 'https://u:p@example.test', 'https://a.test/\nabc'):
            self.assertEqual(self.save(page, self.doc(self.block('x', 'button', url=url)))[0], 400, url)
        for theme in ({'surface': 'url(evil)', 'accent': 'forest', 'width': 'narrow'}, {'surface': 'cream', 'accent': 'forest', 'width': 'narrow', 'css': 'x'}):
            doc = self.doc(self.block()); doc['theme'] = theme
            self.assertEqual(self.save(page, doc)[0], 400)
        self.data('/api/assets/' + asset['id'], method='DELETE')
        self.assertEqual(self.save(page, self.doc(self.block('x', 'image', asset_id=asset['id'])))[0], 404)
        self.assertIsNone(next(row for row in self.data('/api/pages') if row['id'] == page['id'])['builder'])

    def test_published_customer_text_is_escaped_and_links_safe(self):
        page = self.page('Escaping')
        content = '<img src=x onerror=alert(1)>'
        layout = self.doc(self.block(text=content), self.block('button', 'button', text='Click "here"', url='https://example.test/?a=1&b=2'))
        self.saved(page, layout, True)
        public = self.call('/q/' + page['slug'])[1].decode()
        self.assertNotIn('<img src=x', public); self.assertIn('&lt;img src=x', public)
        self.assertIn('https://example.test/?a=1&amp;b=2', public)
        self.assertNotIn('onclick=', public)

    def test_roles_scope_csrf_and_atomic_failed_publish(self):
        page = self.page('Scope'); layout = self.doc(self.block())
        self.assertEqual(self.save(page, layout, client=self.other)[0], 404)
        self.assertEqual(self.call(f"/api/pages/{page['id']}/builder-qr.svg", client=self.other)[0], 404)
        anon = build_opener(HTTPCookieProcessor(CookieJar()))
        self.assertEqual(self.save(page, layout, client=anon)[0], 401)
        self.assertEqual(self.call(f"/api/pages/{page['id']}/builder", 'POST', {}, headers={'Origin': 'https://evil.test'})[0], 403)
        me = self.data('/api/me')
        for role in ('viewer', 'editor'):
            with server.connect() as db:
                db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?', (role, me['workspace']['id'], me['id']))
            self.assertEqual(self.save(page, layout, True)[0], 403)
            status, body = self.save(page, layout)
            self.assertEqual(status, 403 if role == 'viewer' else 200, body)
        with server.connect() as db:
            db.execute("UPDATE memberships SET role='owner' WHERE workspace_id=? AND user_id=?", (me['workspace']['id'], me['id']))
        current = next(row for row in self.data('/api/pages') if row['id'] == page['id'])
        self.assertEqual(self.save(current, self.doc(), True, title='Must roll back')[0], 400)
        after = next(row for row in self.data('/api/pages') if row['id'] == page['id'])
        self.assertEqual(after['builder_version'], current['builder_version'])
        self.assertEqual(after['title'], current['title'])

    def test_invalid_empty_and_oversized_drafts_and_nonpage_content(self):
        page = self.page('Limits')
        self.assertEqual(self.save(page, self.doc())[0], 200)
        updated = next(row for row in self.data('/api/pages') if row['id'] == page['id'])
        self.assertEqual(self.save(updated, self.doc(self.block(text='')) , True)[0], 400)
        self.assertEqual(self.save(updated, self.doc(self.block(text='x' * 4001)))[0], 400)
        huge = self.doc(*[self.block(str(i), 'text', text='x' * 4000) for i in range(60)])
        for _ in range(3): self.assertEqual(self.save(updated, huge)[0], 400)
        album = self.data('/api/pages', method='POST', body={'title': 'Album', 'content_type': 'album'})
        self.assertEqual(self.save(album, self.doc())[0], 400)

    def test_unprocessed_media_publish_rolls_back_document_title_and_attachments(self):
        page = self.page('Keep this draft')
        video = self.data('/api/assets', method='POST', body=b'\x1aE\xdf\xa3queued-video', headers={'Content-Type': 'video/webm', 'X-File-Name': 'Demo.webm'})
        status, raw = self.save(page, self.doc(self.block('video', 'video', asset_id=video['id'])), True, title='Not ready')
        self.assertEqual(status, 409, raw)
        current = next(row for row in self.data('/api/pages') if row['id'] == page['id'])
        self.assertEqual(current['title'], 'Keep this draft')
        self.assertEqual(current['builder_version'], page['builder_version'])
        self.assertIsNone(current['builder']); self.assertEqual(current['assets'], [])

    def test_expired_guest_cannot_edit_or_serve_published_content(self):
        guest = build_opener(HTTPCookieProcessor(CookieJar()))
        self.data('/api/guest', method='POST', body={}, client=guest)
        page = self.data('/api/pages', method='POST', body={'title': 'Guest'}, client=guest)
        layout = self.doc(self.block())
        self.assertEqual(self.save(page, layout, True, client=guest)[0], 200)
        me = self.data('/api/me', client=guest)
        with server.connect() as db: db.execute('UPDATE users SET expires_at=? WHERE id=?', (int(time.time()) - 1, me['id']))
        self.assertEqual(self.save(page, layout, client=guest)[0], 401)
        self.assertEqual(self.call('/q/' + page['slug'])[0], 410)


if __name__ == '__main__': unittest.main()
