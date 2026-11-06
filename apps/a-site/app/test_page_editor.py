import json
import unittest
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, build_opener

import media_processing
import server
import test_media_library as library
import test_media_processing as processing


class PageEditorFlow(unittest.TestCase):
    setUp = library.LibraryFlowTest.setUp
    tearDown = library.LibraryFlowTest.tearDown
    call = library.LibraryFlowTest.call
    data = library.LibraryFlowTest.data
    register = library.LibraryFlowTest.register
    upload = library.LibraryFlowTest.upload
    page = library.LibraryFlowTest.page

    def attach(self, page, *assets):
        return self.data(f"/api/pages/{page['id']}/attach", method='POST', body={'asset_ids': [a['id'] for a in assets]})

    def publish(self, page):
        return self.data(f"/api/pages/{page['id']}/publish", method='POST', body={})

    def history(self, page, suffix=''):
        return self.data(f"/api/pages/{page['id']}/history" + suffix)

    def rollback(self, page, revision, **kwargs):
        return self.call(f"/api/pages/{page['id']}/rollback", 'POST', {
            'revision_id': revision, 'expected_revision': self.history(page)['current_revision_id']}, **kwargs)

class PageEditorTest(PageEditorFlow):
    def test_order_validation_and_publication_are_atomic(self):
        page = self.page('Order')
        assets = [self.upload(name=f'{i}.png') for i in range(3)]
        self.attach(page, *assets)
        first = self.publish(page)
        ids = [a['id'] for a in assets]
        url = f"/api/pages/{page['id']}/order"
        for invalid in (ids[:2], [ids[0]] * 3, [*ids[:2], self.upload(client=self.other)['id']]):
            self.assertEqual(self.call(url, 'POST', {'asset_ids': invalid})[0], 409)
        changed = self.data(url, method='POST', body={'asset_ids': ids[::-1]})
        self.assertEqual([a['id'] for a in changed['assets']], ids[::-1])
        self.assertEqual(changed['published'], first['published'])
        self.assertTrue(changed['has_unpublished_changes'])
        self.assertEqual(self.call(url, 'POST', {'asset_ids': ids}, client=self.other)[0], 404)
        new = self.publish(page)
        self.assertEqual(new['published']['asset_ids'], ids[::-1])
        self.assertEqual(new['public_url'], first['public_url'])

    def test_rollback_restores_files_names_translations_and_order_but_preserves_draft_and_pause(self):
        page = self.page('Original')
        asset = self.upload(name='Original.png')
        self.attach(page, asset)
        first = self.publish(page)
        original_revision = first['current_revision_id']
        qr = self.call(f"/api/pages/{page['id']}/qr.svg")[1]
        self.upload(raw=library.NEW_PNG, path=f"/api/assets/{asset['id']}/replace")
        self.data('/api/pages/' + page['id'], method='PUT', body={'title': 'New', 'description': 'New copy', 'translations': {'en': {'title': 'English'}}})
        latest = self.publish(page)
        self.assertNotEqual(first['published']['assets'], latest['published']['assets'])
        self.data(f"/api/pages/{page['id']}/pause", method='POST', body={})
        status, raw = self.rollback(page, original_revision)
        self.assertEqual(status, 200, raw)
        rolled = json.loads(raw)
        self.assertEqual(rolled['published'], first['published'])
        self.assertEqual(rolled['title'], 'New')
        self.assertEqual(rolled['assets'][0]['current_version'], latest['assets'][0]['current_version'])
        self.assertEqual(rolled['state'], 'paused')
        self.assertEqual(qr, self.call(f"/api/pages/{page['id']}/qr.svg")[1])
        self.assertEqual(self.call('/q/' + page['slug'])[0], 410)
        self.assertEqual(self.call(f"/api/media/{asset['id']}?v={asset['current_version']}")[0], 404)
        self.data(f"/api/pages/{page['id']}/resume", method='POST', body={})
        self.assertEqual(self.call(f"/api/media/{asset['id']}?v={asset['current_version']}")[1], library.PNG)
        self.assertEqual(self.history(page)['items'][0]['action'], 'rollback')
        self.assertEqual(self.history(page)['items'][0]['source_id'], original_revision)

    def test_recycled_history_files_block_restore_without_partial_changes(self):
        page = self.page('First')
        first_asset, second_asset = self.upload(), self.upload(name='Second.png')
        self.attach(page, first_asset)
        first = self.publish(page)
        self.data(f"/api/pages/{page['id']}/assets/{first_asset['id']}", method='DELETE')
        self.attach(page, second_asset)
        current = self.publish(page)
        self.data('/api/assets/' + first_asset['id'], method='DELETE')
        self.assertFalse(self.history(page)['items'][1]['available'])
        self.assertEqual(self.rollback(page, first['current_revision_id'])[0], 409)
        self.assertEqual(self.history(page)['current_revision_id'], current['current_revision_id'])
        self.data('/api/assets/' + first_asset['id'] + '/restore', method='POST', body={})
        self.assertEqual(self.rollback(page, first['current_revision_id'])[0], 200)

    def test_history_is_scoped_paginated_and_rollback_detects_publication_race(self):
        page = self.page('History')
        self.attach(page, self.upload())
        original = self.publish(page)
        for _ in range(21):
            self.publish(page)
        history = self.history(page)
        self.assertEqual(len(history['items']), 20)
        older = self.history(page, '?before=' + str(history['next_before']))
        self.assertEqual([r['sequence'] for r in older['items']], [2, 1])
        self.assertIsNone(older['next_before'])
        self.assertEqual(self.call(f"/api/pages/{page['id']}/history", client=self.other)[0], 404)
        anon = build_opener(HTTPCookieProcessor(CookieJar()))
        self.assertEqual(self.call(f"/api/pages/{page['id']}/history", client=anon)[0], 401)
        self.assertEqual(self.call(f"/api/pages/{page['id']}/history?before=0")[0], 400)
        self.assertEqual(self.call(f"/api/pages/{page['id']}/rollback", 'POST', {'revision_id': original['current_revision_id'], 'expected_revision': original['current_revision_id']})[0], 409)
        self.assertEqual(self.rollback(page, 'missing')[0], 404)

    def test_roles_can_read_history_but_only_publishers_can_restore(self):
        page = self.page('Role boundaries')
        asset = self.upload(); self.attach(page, asset)
        first = self.publish(page)
        me = self.data('/api/me')
        for role in ('editor', 'viewer', 'admin'):
            with server.connect() as db:
                db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?', (role, me['workspace']['id'], me['id']))
            self.assertEqual(len(self.history(page)['items']) >= 1, True)
            self.assertEqual(self.call(f"/api/pages/{page['id']}/order", 'POST', {'asset_ids': [asset['id']]})[0], 403 if role == 'viewer' else 200)
            self.assertEqual(self.rollback(page, first['current_revision_id'])[0], 200 if role == 'admin' else 403)

    def test_old_publication_is_backfilled_once_without_changing_data(self):
        page = self.page('Legacy'); self.attach(page, self.upload()); self.publish(page)
        with server.connect() as db:
            original = dict(db.execute('SELECT * FROM pages WHERE id=?', (page['id'],)).fetchone())
            db.execute('DROP TABLE page_revisions')
            db.execute('ALTER TABLE page_assets DROP COLUMN cover_asset_id')
            db.execute('ALTER TABLE page_assets DROP COLUMN cover_version_id')
        server.initialize(); server.initialize()
        self.assertTrue(server.DB.with_name(server.DB.name + '.before-editor').exists())
        history = self.history(page)
        self.assertEqual(len(history['items']), 1)
        self.assertEqual(history['items'][0]['action'], 'migration')
        with server.connect() as db:
            self.assertEqual(dict(db.execute('SELECT * FROM pages WHERE id=?', (page['id'],)).fetchone()), original)
            self.assertEqual(db.execute('PRAGMA integrity_check').fetchone()[0], 'ok')
            self.assertFalse(db.execute('PRAGMA foreign_key_check').fetchall())


class PageCoverTest(PageEditorFlow):
    # Reuse the real short-video fixture, without inheriting unrelated test cases.
    setUpClass = classmethod(processing.RealProcessingTest.setUpClass.__func__)
    tearDownClass = classmethod(processing.RealProcessingTest.tearDownClass.__func__)

    def test_custom_cover_is_frozen_protected_scoped_and_restored(self):
        video = self.data('/api/assets', method='POST', body=self.video, headers={'Content-Type': 'video/webm', 'X-File-Name': 'Demo.webm'})
        self.assertTrue(media_processing.Worker(server.DATA, server.DB).run_once())
        page = self.page('Cover'); self.attach(page, video)
        image = self.upload(name='Cover.png'); foreign = self.upload(client=self.other)
        url = f"/api/pages/{page['id']}/cover"
        self.assertEqual(self.call(url, 'POST', {'asset_id': video['id'], 'cover_asset_id': foreign['id']})[0], 404)
        self.assertEqual(self.call(url, 'POST', {'asset_id': video['id'], 'cover_asset_id': video['id']})[0], 400)
        self.assertEqual(self.call(url, 'POST', {'asset_id': video['id']})[0], 400)
        self.data(url, method='POST', body={'asset_id': video['id'], 'cover_asset_id': image['id']})
        self.assertEqual(self.call('/api/assets/' + image['id'], 'DELETE')[0], 409)
        first = self.publish(page)
        public = f"/api/media/{image['id']}?v={image['current_version']}"
        self.assertEqual(self.call(public)[1], library.PNG)
        self.assertIn(public.replace('&', '&amp;').encode(), self.call('/q/' + page['slug'])[1])
        self.upload(raw=library.NEW_PNG, path='/api/assets/' + image['id'] + '/replace')
        self.assertEqual(self.call(public)[1], library.PNG)
        second = self.publish(page)
        self.assertEqual(second['published']['assets'][0]['cover']['version_id'], image['current_version'])
        self.data(url, method='POST', body={'asset_id': video['id'], 'cover_asset_id': None})
        self.assertEqual(self.call('/api/assets/' + image['id'], 'DELETE')[0], 409)
        automatic = self.publish(page)
        self.assertNotIn('cover', automatic['published']['assets'][0])
        self.assertEqual(self.call(public)[0], 404)
        self.assertEqual(self.rollback(page, first['current_revision_id'])[0], 200)
        self.assertEqual(self.call(public)[1], library.PNG)
