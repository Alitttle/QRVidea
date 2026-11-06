import json
import hashlib
import sqlite3
import tempfile
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from http.cookiejar import CookieJar
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPCookieProcessor, Request, build_opener

import server

PNG = b'\x89PNG\r\n\x1a\nfirst-version'
NEW_PNG = b'\x89PNG\r\n\x1a\nsecond-version'


class QuietHandler(server.Handler):
    def log_message(self, *args):
        pass


class LibraryFlowTest(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.previous = server.DATA, server.DB
        server.DATA = Path(self.folder.name)
        server.DB = server.DATA / 'test.db'
        server.initialize()
        self.httpd = ThreadingHTTPServer(('127.0.0.1', 0), QuietHandler)
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()
        self.base = f'http://127.0.0.1:{self.httpd.server_port}'
        self.client = build_opener(HTTPCookieProcessor(CookieJar()))
        self.other = build_opener(HTTPCookieProcessor(CookieJar()))
        self.register('owner@example.test', self.client)
        self.register('other@example.test', self.other)

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        self.thread.join()
        server.DATA, server.DB = self.previous
        self.folder.cleanup()

    def call(self, path, method='GET', body=None, headers=None, client=None):
        headers = dict(headers or {})
        if isinstance(body, (dict, list)):
            body = json.dumps(body).encode()
            headers['Content-Type'] = 'application/json'
        request = Request(self.base + path, data=body, method=method, headers=headers)
        try:
            with (client or self.client).open(request) as response:
                return response.status, response.read()
        except HTTPError as error:
            return error.code, error.read()

    def data(self, path, **kwargs):
        status, raw = self.call(path, **kwargs)
        self.assertLess(status, 300, raw)
        return json.loads(raw)

    def register(self, email, client):
        self.assertEqual(self.call('/api/register', 'POST', {'email': email, 'password': 'Local-library-2026!'}, client=client)[0], 201)

    def upload(self, name='catalog.png', client=None, raw=PNG, path='/api/assets'):
        return self.data(path, method='POST', body=raw, headers={'Content-Type': 'image/png', 'X-File-Name': name}, client=client)

    def page(self, title):
        return self.data('/api/pages', method='POST', body={'title': title})

    def test_independent_library_metadata_filters_and_owner_preview(self):
        asset = self.upload()
        self.assertEqual(self.data('/api/pages'), [])
        self.assertEqual(self.call(asset['preview_url'])[1], PNG)
        self.assertEqual(self.call(asset['preview_url'], client=self.other)[0], 404)
        self.assertEqual(self.call(f"/api/media/{asset['id']}")[0], 404)
        metadata = {'name': 'Catálogo de México.png', 'category': 'Productos', 'tags': ['México', 'Oferta', 'oferta']}
        updated = self.data('/api/assets/' + asset['id'], method='PUT', body=metadata)
        self.assertEqual(updated['tags'], ['México', 'Oferta'])
        for query in ({'q': 'México'}, {'category': 'Productos'}, {'tag': 'Oferta'}, {'kind': 'image'}):
            self.assertEqual(self.data('/api/assets?' + urlencode(query))['items'][0]['id'], asset['id'])
        self.assertEqual(self.data('/api/assets?kind=video')['items'], [])
        self.assertEqual(self.data('/api/assets', client=self.other)['items'], [])
        self.assertEqual(self.call('/api/assets/' + asset['id'], 'PUT', metadata, client=self.other)[0], 404)
        self.assertEqual(self.call('/api/assets/' + asset['id'], 'PUT', {'name': '', 'tags': []})[0], 400)
        self.assertEqual(self.call('/api/assets/' + asset['id'], 'PUT', [1, 2])[0], 400)
        self.assertEqual(self.call('/api/assets/' + asset['id'], 'DELETE', client=self.other)[0], 404)

    def test_replacement_freezes_each_published_page_and_keeps_qr(self):
        asset = self.upload()
        first, second = self.page('First page'), self.page('Second page')
        for page in (first, second):
            self.data(f"/api/pages/{page['id']}/attach", method='POST', body={'asset_ids': [asset['id']]})
            self.data(f"/api/pages/{page['id']}/publish", method='POST', body={})
        qr = self.call(f"/api/pages/{first['id']}/qr.png")[1]
        old_url = f"/api/media/{asset['id']}?v={asset['current_version']}"
        replacement = self.upload(raw=NEW_PNG, path=f"/api/assets/{asset['id']}/replace")
        new_url = f"/api/media/{asset['id']}?v={replacement['current_version']}"
        self.assertNotEqual(asset['current_version'], replacement['current_version'])
        self.assertEqual(self.call(new_url)[0], 404)
        self.assertEqual(self.call(old_url)[1], PNG)
        self.assertEqual(self.call(replacement['preview_url'])[1], NEW_PNG)
        self.assertEqual(len(replacement['references']), 2)
        self.assertTrue(all(ref['requires_publish'] for ref in replacement['references']))
        self.data('/api/assets/' + asset['id'], method='PUT', body={'name': 'New name.png', 'category': '', 'tags': []})
        first_before = self.call('/q/' + first['slug'])[1]
        self.assertIn(b'catalog.png', first_before)
        self.assertNotIn(b'New name.png', first_before)
        self.data(f"/api/pages/{first['id']}/publish", method='POST', body={})
        self.assertIn(b'New name.png', self.call('/q/' + first['slug'])[1])
        self.assertIn(b'catalog.png', self.call('/q/' + second['slug'])[1])
        self.assertEqual(self.call(old_url)[1], PNG)
        self.assertEqual(self.call(new_url)[1], NEW_PNG)
        self.assertEqual(self.call(f"/api/pages/{first['id']}/qr.png")[1], qr)
        self.data(f"/api/pages/{second['id']}/publish", method='POST', body={})
        self.assertEqual(self.call(old_url)[0], 404)
        self.assertFalse(any(page['has_unpublished_changes'] for page in self.data('/api/pages')))
        wrong_type = self.call(f"/api/assets/{asset['id']}/replace", 'POST', b'%PDF-1.7 test', {'Content-Type': 'application/pdf'})
        self.assertEqual(wrong_type[0], 400)
        self.assertEqual(self.data('/api/assets/' + asset['id'])['version_count'], 2)

    def test_reference_guard_trash_restore_and_atomic_attach(self):
        asset, spare = self.upload(), self.upload('spare.png')
        foreign = self.upload('private.png', client=self.other)
        page = self.page('Reference test')
        self.assertEqual(self.call(f"/api/pages/{page['id']}/attach", 'POST', {'asset_ids': [asset['id'], foreign['id']]})[0], 404)
        self.assertEqual(self.data('/api/pages')[0]['assets'], [])
        self.data(f"/api/pages/{page['id']}/attach", method='POST', body={'asset_ids': [asset['id'], spare['id']]})
        self.assertEqual(self.call('/api/assets/' + asset['id'], 'DELETE')[0], 409)
        self.data(f"/api/pages/{page['id']}/publish", method='POST', body={})
        self.call(f"/api/pages/{page['id']}/assets/{asset['id']}", 'DELETE')
        self.assertEqual(self.call('/api/assets/' + asset['id'], 'DELETE')[0], 409)
        self.assertTrue(self.data('/api/assets/' + asset['id'])['references'][0]['in_published'])
        self.data(f"/api/pages/{page['id']}/publish", method='POST', body={})
        self.data('/api/assets/' + asset['id'], method='DELETE')
        self.assertEqual(len(self.data('/api/assets')['items']), 1)
        self.assertEqual(self.data('/api/assets?trash=1')['items'][0]['id'], asset['id'])
        self.assertEqual(self.call(asset['preview_url'])[1], PNG)
        self.assertEqual(self.call('/api/assets/' + asset['id'] + '/restore', 'POST', {}, client=self.other)[0], 404)
        self.data('/api/assets/' + asset['id'] + '/restore', method='POST', body={})
        self.assertEqual(len(self.data('/api/assets')['items']), 2)
        server.initialize()
        current_page = self.data('/api/pages')[0]
        self.assertEqual([a['id'] for a in current_page['assets']], [spare['id']])

    def test_guest_can_upload_multiple_files_to_library_and_page_and_restore(self):
        guest = build_opener(HTTPCookieProcessor(CookieJar()))
        self.data('/api/guest', method='POST', body={}, client=guest)
        gate = threading.Barrier(2)
        def upload():
            gate.wait()
            return self.call('/api/assets', 'POST', PNG, {'Content-Type': 'image/png'}, client=guest)
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda _: upload(), range(2)))
        self.assertEqual(sorted(status for status, _ in results), [201, 201])
        asset = self.data('/api/assets', client=guest)['items'][0]
        page = self.data('/api/pages', method='POST', body={'title': 'Guest page'}, client=guest)
        self.data(f"/api/pages/{page['id']}/attach", method='POST', body={'asset_ids': [asset['id']]}, client=guest)
        self.call(f"/api/pages/{page['id']}/assets/{asset['id']}", 'DELETE', client=guest)
        self.assertEqual(self.call(f"/api/pages/{page['id']}/assets", 'POST', PNG, {'Content-Type': 'image/png'}, client=guest)[0], 201)
        self.upload(raw=NEW_PNG, path=f"/api/assets/{asset['id']}/replace", client=guest)
        self.data('/api/assets/' + asset['id'], method='DELETE', client=guest)
        second = self.upload(client=guest)
        self.assertEqual(self.call('/api/assets/' + asset['id'] + '/restore', 'POST', {}, client=guest)[0], 200)
        self.assertNotEqual(second['id'], asset['id'])
        spare = self.upload(client=guest)
        self.data('/api/assets/' + spare['id'], method='DELETE', client=guest)
        self.data('/api/assets/batch', method='POST', body={'operation': 'restore', 'asset_ids': [spare['id']]}, client=guest)


    def upload_session(self, raw, **target):
        body = {'name': 'resumable.png', 'mime': 'image/png', 'size': len(raw), 'sha256': hashlib.sha256(raw).hexdigest(), **target}
        return self.data('/api/uploads', method='POST', body=body)

    def test_resumable_upload_restart_duplicate_chunks_and_completion(self):
        chunk_size = server.upload_sessions.CHUNK_SIZE
        raw = PNG + b'x' * (chunk_size * 2)
        page = self.page('Resumable page')
        session = self.upload_session(raw, page_id=page['id'])
        path = '/api/uploads/' + session['id']
        self.assertEqual(self.upload_session(raw, page_id=page['id'])['id'], session['id'])
        first = self.data(path, method='PUT', body=raw[:chunk_size], headers={'Upload-Offset': '0'})
        self.assertEqual(first['received'], chunk_size)
        self.assertEqual(self.data(path, method='PUT', body=raw[:chunk_size], headers={'Upload-Offset': '0'})['received'], chunk_size)
        self.assertEqual(self.call(path + '/complete', 'POST', {})[0], 409)
        self.assertEqual(self.call(path, 'PUT', raw[:chunk_size], {'Upload-Offset': str(chunk_size + 1)})[0], 409)
        server.initialize()
        self.assertEqual(self.data(path)['received'], chunk_size)
        for offset in range(chunk_size, len(raw), chunk_size):
            self.data(path, method='PUT', body=raw[offset:offset + chunk_size], headers={'Upload-Offset': str(offset)})
        asset = self.data(path + '/complete', method='POST', body={})
        duplicate = self.data(path + '/complete', method='POST', body={})
        self.assertEqual(asset['id'], duplicate['id'])
        self.assertEqual(self.data('/api/assets')['total'], 1)
        self.assertEqual(self.call(asset['preview_url'])[1], raw)
        self.assertEqual(self.data('/api/pages')[0]['assets'][0]['id'], asset['id'])
        self.assertEqual(self.data('/api/uploads'), [])
        replacement = self.upload_session(NEW_PNG, replace_id=asset['id'])
        replace_path = '/api/uploads/' + replacement['id']
        self.data(replace_path, method='PUT', body=NEW_PNG, headers={'Upload-Offset': '0'})
        updated = self.data(replace_path + '/complete', method='POST', body={})
        self.assertEqual(updated['id'], asset['id'])
        self.assertEqual(updated['version_count'], 2)

    def test_resumable_integrity_ownership_cancel_and_expiry(self):
        session = self.upload_session(PNG)
        path = '/api/uploads/' + session['id']
        for method, body in [('GET', None), ('PUT', PNG), ('DELETE', None)]:
            self.assertEqual(self.call(path, method, body, {'Upload-Offset': '0'}, client=self.other)[0], 404)
        self.assertEqual(self.call(path + '/complete', 'POST', {}, client=self.other)[0], 404)
        self.assertEqual(self.data('/api/uploads', client=self.other), [])
        corrupted = b'?' + PNG[1:]
        self.data(path, method='PUT', body=corrupted, headers={'Upload-Offset': '0'})
        self.assertEqual(self.call(path + '/complete', 'POST', {})[0], 400)
        self.assertEqual(self.data('/api/assets')['total'], 0)
        folder = server.DATA / 'uploads' / session['id']
        self.assertFalse(folder.exists())  # Terminal integrity failure releases bytes and reservation.
        self.assertEqual(self.call(path)[0], 404)
        session = self.upload_session(PNG)
        path = '/api/uploads/' + session['id']
        self.data(path, method='PUT', body=PNG, headers={'Upload-Offset': '0'})
        folder = server.DATA / 'uploads' / session['id']
        self.assertTrue(folder.exists())
        self.data(path, method='DELETE')
        self.assertFalse(folder.exists())
        self.assertEqual(self.call(path)[0], 404)
        session = self.upload_session(PNG)
        path = '/api/uploads/' + session['id']
        self.data(path, method='PUT', body=PNG, headers={'Upload-Offset': '0'})
        with server.connect() as db:
            db.execute('UPDATE uploads SET expires_at=? WHERE id=?', (int(time.time()) - 1, session['id']))
        self.assertEqual(self.call(path)[0], 410)
        self.upload_session(NEW_PNG)
        self.assertFalse((server.DATA / 'uploads' / session['id']).exists())
        self.assertEqual(self.call(path)[0], 404)

    def test_media_ranges_enforce_publication_and_version_access(self):
        asset = self.upload()
        private = asset['preview_url']
        public = f"/api/media/{asset['id']}?v={asset['current_version']}"
        self.assertEqual(self.call(private, headers={'Range': 'bytes=2-5'}) , (206, PNG[2:6]))
        self.assertEqual(self.call(private, headers={'Range': 'bytes=-4'}), (206, PNG[-4:]))
        self.assertEqual(self.call(private, headers={'Range': 'bytes=8-'}), (206, PNG[8:]))
        self.assertEqual(self.call(private, headers={'Range': 'bytes=0-99999'}), (206, PNG))
        for invalid in ('bytes=99999-', 'bytes=4-1', 'bytes=-0', 'bytes=0-1,4-5', 'invalid'):
            self.assertEqual(self.call(private, headers={'Range': invalid})[0], 416)
        self.assertEqual(self.call(private, headers={'Range': 'bytes=0-3'}, client=self.other)[0], 404)
        self.assertEqual(self.call(public, headers={'Range': 'bytes=0-3'})[0], 404)
        page = self.page('Media seek')
        self.data(f"/api/pages/{page['id']}/attach", method='POST', body={'asset_ids': [asset['id']]})
        self.data(f"/api/pages/{page['id']}/publish", method='POST', body={})
        self.assertEqual(self.call(public, headers={'Range': 'bytes=0-3'}), (206, PNG[:4]))
        replacement = self.upload(raw=NEW_PNG, path=f"/api/assets/{asset['id']}/replace")
        self.assertEqual(self.call(f"/api/media/{asset['id']}?v={replacement['current_version']}", headers={'Range': 'bytes=0-3'})[0], 404)
        self.data(f"/api/pages/{page['id']}/pause", method='POST', body={})
        self.assertEqual(self.call(public, headers={'Range': 'bytes=0-3'})[0], 404)

    def test_resumable_guest_normal_limits_and_target_validation(self):
        guest = build_opener(HTTPCookieProcessor(CookieJar()))
        self.data('/api/guest', method='POST', body={}, client=guest)
        body = {'name': 'trial.png', 'mime': 'image/png', 'size': len(PNG), 'sha256': hashlib.sha256(PNG).hexdigest()}
        oversized = dict(body, size=100 * 1024 * 1024 + 1)
        self.assertEqual(self.call('/api/uploads', 'POST', oversized, client=guest)[0], 400)
        foreign_page = self.page('Private page')
        self.assertEqual(self.call('/api/uploads', 'POST', dict(body, page_id=foreign_page['id']), client=guest)[0], 404)
        session = self.data('/api/uploads', method='POST', body=body, client=guest)
        self.assertLessEqual(session['expires_at'], self.data('/api/me', client=guest)['expires_at'])
        self.assertEqual(self.call('/api/uploads', 'POST', dict(body, name='second.png'), client=guest)[0], 201)
        self.assertEqual(self.call('/api/uploads', 'POST', dict(body, name='third.png'), client=guest)[0], 201)
        self.assertEqual(self.call('/api/uploads', 'POST', dict(body, name='fourth.png'), client=guest)[0], 409)
        path = '/api/uploads/' + session['id']
        self.data(path, method='PUT', body=PNG, headers={'Upload-Offset': '0'}, client=guest)
        self.upload(client=guest)
        self.assertEqual(self.call(path + '/complete', 'POST', {}, client=guest)[0], 200)
        self.assertEqual(self.data('/api/assets', client=guest)['total'], 2)

    def test_guest_files_above_ten_mb_direct_replace_and_resumable(self):
        guest = build_opener(HTTPCookieProcessor(CookieJar()))
        self.data('/api/guest', method='POST', body={}, client=guest)
        raw = PNG + b'0' * (10 * 1024 * 1024)
        asset = self.upload(raw=raw, client=guest)
        replacement = self.upload(raw=raw, path=f"/api/assets/{asset['id']}/replace", client=guest)
        self.assertEqual(replacement['size'], len(raw))
        body = {'name': 'large.png', 'mime': 'image/png', 'size': len(raw), 'sha256': hashlib.sha256(raw).hexdigest()}
        session = self.data('/api/uploads', method='POST', body=body, client=guest)
        path = '/api/uploads/' + session['id']
        for offset in range(0, len(raw), session['chunk_size']):
            self.data(path, method='PUT', body=raw[offset:offset + session['chunk_size']], headers={'Upload-Offset': str(offset)}, client=guest)
        self.assertEqual(self.call(path + '/complete', 'POST', {}, client=guest)[0], 200)
        self.assertEqual(self.data('/api/assets', client=guest)['total'], 2)


class LegacyMigrationTest(unittest.TestCase):
    def test_existing_published_files_and_removed_drafts_survive_upgrade(self):
        previous = server.DATA, server.DB
        with tempfile.TemporaryDirectory() as folder:
            try:
                server.DATA = Path(folder)
                server.DB = server.DATA / 'old.db'
                snapshot = json.dumps({'title': 'Existing page', 'description': '', 'asset_ids': ['old-file']})
                with closing(sqlite3.connect(server.DB)) as db:
                    db.executescript("""
                        CREATE TABLE pages(id TEXT PRIMARY KEY,slug TEXT UNIQUE,title TEXT,description TEXT,state TEXT,published_json TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
                        CREATE TABLE assets(id TEXT PRIMARY KEY,page_id TEXT NOT NULL REFERENCES pages(id),name TEXT,mime TEXT,kind TEXT,size INTEGER,removed INTEGER DEFAULT 0,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
                    """)
                    db.execute("INSERT INTO pages(id,slug,title,description,state,published_json) VALUES('old-page','stable-slug','Existing page','','published',?)", (snapshot,))
                    db.execute("INSERT INTO assets(id,page_id,name,mime,kind,size,removed) VALUES('old-file','old-page','old.png','image/png','image',?,1)", (len(PNG),))
                    db.commit()
                (server.DATA / 'old-file').write_bytes(PNG)
                server.initialize()
                self.assertTrue(server.DB.with_name('old.db.before-library').exists())
                with server.connect() as db:
                    media = server.media_library.public_version(db, 'old-file')
                    self.assertEqual(media['id'], 'old-file')
                    self.assertEqual(media['asset_id'], 'old-file')
                    self.assertEqual(media['size'], len(PNG))
                    page = db.execute("SELECT * FROM pages WHERE id='old-page'").fetchone()
                    self.assertEqual(page['slug'], 'stable-slug')
                    self.assertEqual(server.media_library.draft_assets(db, 'old-page'), [])
                    self.assertEqual(json.loads(page['published_json'])['assets'][0]['name'], 'old.png')
                server.initialize()
                self.assertEqual((server.DATA / 'old-file').read_bytes(), PNG)
            finally:
                server.DATA, server.DB = previous


if __name__ == '__main__':
    unittest.main()
