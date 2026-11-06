import csv
import io
import json
import secrets
import time
import unittest
from http.cookiejar import CookieJar
from urllib.request import build_opener, HTTPCookieProcessor

import columns
import server
import test_albums
import test_page_editor as editor
import test_media_processing as processing


class ColumnTest(editor.PageEditorFlow):
    setUpClass = classmethod(processing.RealProcessingTest.setUpClass.__func__)
    tearDownClass = classmethod(processing.RealProcessingTest.tearDownClass.__func__)
    upload_video = test_albums.AlbumTest.upload_video
    change = test_albums.AlbumTest.change

    def column(self, title='Productos y contacto'):
        return self.data('/api/pages', method='POST', body={'title': title, 'content_type': 'column'})

    def enable(self, page, **changes):
        form = dict(columns.DEFAULT, enabled=True, notice='Usaremos estos datos para responder tu consulta. Contacto: equipo@example.test.') | changes
        return self.change(page, 'column-settings', form)

    def ready(self):
        page = self.column(); self.attach(page, self.upload_video()); self.enable(page)
        return self.publish(page)

    def response_body(self, page, **changes):
        return {'revision_id': page['current_revision_id'], 'request_id': secrets.token_urlsafe(18),
                'answers': {'name': 'Ángela 客户', 'email': 'cliente@example.test', 'message': 'Información de productos'}, 'consent': True} | changes

    def submit(self, page, body=None, **kwargs):
        return self.call('/api/public/' + page['slug'] + '/responses', 'POST', body or self.response_body(page), **kwargs)

    def records(self, page, query='', **kwargs):
        return self.data(f"/api/pages/{page['id']}/responses" + query, **kwargs)

    def test_column_creation_video_restriction_and_guest_rules(self):
        page = self.column(); video, image = self.upload_video(), self.upload()
        self.assertEqual(page['column_settings'], columns.DEFAULT)
        self.assertEqual(self.call(f"/api/pages/{page['id']}/attach", 'POST', {'asset_ids': [video['id'], image['id']]})[0], 400)
        self.assertEqual(self.data('/api/pages')[0]['assets'], [])
        self.assertEqual(self.call(f"/api/pages/{page['id']}/assets", 'POST', editor.library.PNG, {'Content-Type': 'image/png'})[0], 400)
        guest = build_opener(HTTPCookieProcessor(CookieJar())); self.data('/api/guest', method='POST', body={}, client=guest)
        self.assertEqual(self.call('/api/pages', 'POST', {'title': 'No', 'content_type': 'column'}, client=guest)[0], 403)
        self.assertEqual(self.call('/api/pages', 'POST', {'title': 'Trial'}, client=guest)[0], 201)
        self.attach(page, video); published = self.publish(page)
        self.assertEqual(self.data('/api/assets/' + video['id'])['references'][0]['content_type'], 'column')
        self.assertNotIn(b'column-contact-form', self.call('/q/' + page['slug'])[1])
        self.assertEqual(self.submit(published)[0], 404)
        normal = self.page('Normal'); self.assertEqual(self.call(f"/api/pages/{normal['id']}/column-settings", 'POST', columns.DEFAULT)[0], 400)

    def test_form_settings_validate_atomically_and_require_notice(self):
        page = self.column(); valid = self.enable(page)['column_settings']
        invalid = [dict(valid, enabled=1), dict(valid, notice=' '), dict(valid, title='x' * 121),
                   dict(valid, notice='x' * 1001), dict(valid, notice='bad\x00'), dict(valid, fields=[]),
                   dict(valid, fields=[{'key': 'password', 'required': True}]),
                   dict(valid, fields=[{'key': 'email', 'required': 1}]),
                   dict(valid, fields=[{'key': 'email', 'required': True}] * 2), dict(valid, extra='unsafe')]
        for body in invalid:
            self.assertEqual(self.call(f"/api/pages/{page['id']}/column-settings", 'POST', body)[0], 400)
            self.assertEqual(self.data('/api/pages')[0]['column_settings'], valid)
        self.assertEqual(self.call(f"/api/pages/{page['id']}/column-settings", 'POST', valid, client=self.other)[0], 404)

    def test_public_submission_validation_idempotency_and_no_public_contact_leak(self):
        page = self.ready(); body = self.response_body(page)
        anon = build_opener(HTTPCookieProcessor(CookieJar()))
        for changes, status in [({'consent': False}, 400), ({'consent': 1}, 400), ({'revision_id': 'old'}, 409),
                                ({'request_id': 'short'}, 400), ({'answers': {'email': 'wrong'}}, 400),
                                ({'answers': {'email': 'ok@example.test', 'password': 'secret'}}, 400),
                                ({'answers': {'email': ['ok@example.test']}}, 400),
                                ({'answers': {'email': 'ok@example.test', 'message': 'x' * 2001}}, 400),
                                ({'answers': {'email': 'ok@example.test', 'name': '\x01'}}, 400)]:
            self.assertEqual(self.submit(page, body | changes, client=anon)[0], status)
        self.assertEqual(self.submit(page, body, client=anon, headers={'Origin': 'http://untrusted.example'})[0], 403)
        self.assertEqual(self.submit(page, body, client=anon)[0], 200)
        self.assertEqual(self.submit(page, body, client=anon)[0], 200)
        self.assertEqual(self.submit(page, body | {'answers': body['answers'] | {'name': 'Changed'}}, client=anon)[0], 409)
        records = self.records(page)
        self.assertEqual(records['total'], 1)
        self.assertEqual(records['items'][0]['answers'], body['answers'])
        self.assertEqual(records['items'][0]['form']['notice'], page['column_settings']['notice'])
        self.assertNotIn(b'cliente@example.test', self.call('/q/' + page['slug'], client=anon)[1])
        self.assertEqual(self.call(f"/api/pages/{page['id']}/responses", client=anon)[0], 401)
        self.assertEqual(self.call('/api/me', client=anon)[0], 401)
        self.assertEqual(self.call('/api/public/' + page['slug'] + '/responses', 'POST', b'x' * 32769)[0], 400)

    def test_published_form_freezes_draft_pause_and_rollback_without_changing_qr(self):
        first = self.ready(); qr = self.call(f"/api/pages/{first['id']}/qr.svg")[1]
        self.change(first, 'column-settings', columns.DEFAULT)
        self.assertIn(b'column-contact-form', self.call('/q/' + first['slug'])[1])
        self.assertEqual(self.submit(first)[0], 200)
        second = self.publish(first)
        self.assertNotIn(b'column-contact-form', self.call('/q/' + first['slug'])[1])
        self.assertEqual(self.submit(second)[0], 404)
        self.assertEqual(self.rollback(first, first['current_revision_id'])[0], 200)
        restored = self.data('/api/pages')[0]
        self.assertFalse(restored['column_settings']['enabled'])
        self.assertTrue(restored['published']['column_settings']['enabled'])
        self.assertTrue(restored['has_unpublished_changes'])
        self.assertEqual(self.submit(first)[0], 409)
        self.assertEqual(self.submit(restored)[0], 200)
        self.change(restored, 'pause')
        self.assertEqual(self.submit(restored)[0], 404)
        self.assertEqual(self.call('/q/' + restored['slug'])[0], 410)
        asset = restored['published']['assets'][0]
        self.assertEqual(self.call(f"/api/media/{asset['id']}?v={asset['version_id']}")[0], 404)
        self.assertEqual(self.records(restored)['total'], 2)
        self.change(restored, 'resume'); self.assertEqual(self.submit(restored)[0], 200)
        self.assertEqual(self.call(f"/api/pages/{first['id']}/qr.svg")[1], qr)

    def test_response_scope_roles_status_and_delete(self):
        page = self.ready(); self.assertEqual(self.submit(page)[0], 200)
        response_id = self.records(page)['items'][0]['id']; other = self.column('Other')
        url = f"/api/pages/{page['id']}/responses"
        action_url = f"/api/pages/{page['id']}/response-action"
        self.assertEqual(self.call(url, client=self.other)[0], 404)
        self.assertEqual(self.call(action_url, 'POST', {'id': response_id, 'action': 'delete'}, client=self.other)[0], 404)
        self.assertEqual(self.call(f"/api/pages/{other['id']}/response-action", 'POST', {'id': response_id, 'action': 'delete'})[0], 404)
        me = self.data('/api/me')
        for role in ('viewer', 'editor', 'admin'):
            with server.connect() as db:
                db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?', (role, me['workspace']['id'], me['id']))
            code = 200 if role == 'admin' else 403
            self.assertEqual(self.call(url)[0], code)
            self.assertEqual(self.call(url + '.csv')[0], code)
            self.assertEqual(self.call(action_url, 'POST', {'id': response_id, 'action': 'contacted'})[0], code)
            self.assertEqual(self.call(f"/api/pages/{page['id']}/column-settings", 'POST', columns.DEFAULT)[0], 403 if role == 'viewer' else 200)
        self.assertEqual(self.records(page)['items'][0]['status'], 'contacted')
        self.assertEqual(self.call(action_url, 'POST', {'id': response_id, 'action': 'new'})[0], 200)
        self.assertEqual(self.call(action_url, 'POST', {'id': response_id, 'action': 'delete'})[0], 200)
        self.assertEqual(self.records(page)['total'], 0)
        self.assertEqual(self.call(action_url, 'POST', {'id': response_id, 'action': 'delete'})[0], 404)

    def test_search_pagination_csv_freezes_notice_and_escapes_formula_cells(self):
        page = self.ready(); body = self.response_body(page, answers={'name': '=1+1', 'email': 'one@example.test', 'message': '<script>中文</script>'})
        self.assertEqual(self.submit(page, body)[0], 200)
        template = self.records(page)['items'][0]
        with server.connect() as db:
            for index in range(60):
                answers = {'name': f'Ángela {index}', 'email': f'{index}@example.test'}
                db.execute('''INSERT INTO column_responses(page_id,revision_id,request_id,title,form_json,answers_json,search_text,consent_at)
                    VALUES(?,?,?,?,?,?,?,?)''', (page['id'], page['current_revision_id'], f'fixture-{index}', page['title'], json.dumps(template['form']), json.dumps(answers), '\n'.join(answers.values()).casefold(), int(time.time())))
        first = self.records(page); self.assertEqual(len(first['items']), 50); self.assertEqual(first['total'], 61)
        second = self.records(page, '?before=' + str(first['next_before']))
        self.assertEqual(len(second['items']), 11)
        self.assertFalse(set(r['id'] for r in first['items']) & set(r['id'] for r in second['items']))
        self.assertEqual(self.records(page, '?search=%C3%81NGELA')['total'], 60)
        self.assertEqual(self.records(page, '?search=%E4%B8%AD%E6%96%87')['total'], 1)
        self.assertEqual(self.records(page, '?search=email')['total'], 0)
        status, raw = self.call(f"/api/pages/{page['id']}/responses.csv?search=%3D1%2B1")
        self.assertEqual(status, 200)
        rows = list(csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))))
        self.assertEqual(len(rows), 1); self.assertEqual(rows[0]['name'], "'=1+1")
        self.assertEqual(rows[0]['message'], '<script>中文</script>')
        self.assertEqual(rows[0]['collection_notice'], template['form']['notice'])
        for query in ('?before=0', '?before=bad', '?status=approved'):
            self.assertEqual(self.call(f"/api/pages/{page['id']}/responses" + query)[0], 400)

    def test_submission_rate_limit_survives_initialization_and_allows_idempotent_retry(self):
        page = self.ready(); first = self.response_body(page)
        self.assertEqual(self.submit(page, first)[0], 200)
        for _ in range(9): self.assertEqual(self.submit(page)[0], 200)
        self.assertEqual(self.submit(page)[0], 429)
        self.assertEqual(self.submit(page, first)[0], 200)
        server.initialize(); self.assertEqual(self.submit(page)[0], 429)
        with server.connect() as db:
            db.execute("UPDATE security_limits SET reset_at=? WHERE key LIKE 'column:%'", (int(time.time()) - 1,))
        self.assertEqual(self.submit(page)[0], 200)
        self.assertEqual(self.records(page)['total'], 11)

    def test_local_response_capacity_rejects_new_records_but_accepts_retry(self):
        page = self.ready(); original = self.response_body(page)
        self.assertEqual(self.submit(page, original)[0], 200)
        with server.connect() as db:
            row = dict(db.execute('SELECT * FROM column_responses WHERE page_id=?', (page['id'],)).fetchone())
            fields = ['page_id', 'revision_id', 'request_id', 'title', 'form_json', 'answers_json', 'search_text', 'consent_at']
            db.executemany('INSERT INTO column_responses(' + ','.join(fields) + ') VALUES(?,?,?,?,?,?,?,?)',
                           [tuple((row | {'request_id': f'capacity-{i}'})[key] for key in fields) for i in range(4999)])
        self.assertEqual(self.submit(page)[0], 409)
        self.assertEqual(self.submit(page, original)[0], 200)
        self.assertEqual(self.records(page)['total'], 5000)

    def test_legacy_migration_keeps_public_snapshots_files_and_existing_fields(self):
        page = self.page('Original'); asset = self.upload(); self.attach(page, asset); original = self.publish(page)
        with server.connect() as db:
            raw = db.execute('SELECT published_json FROM pages WHERE id=?', (page['id'],)).fetchone()[0]
            db.execute('DROP TABLE column_responses'); db.execute('ALTER TABLE pages DROP COLUMN column_settings_json')
        server.initialize(); server.initialize()
        upgraded = self.data('/api/pages')[0]
        self.assertEqual(upgraded['published'], original['published'])
        self.assertFalse(upgraded['has_unpublished_changes'])
        self.assertTrue(server.DB.with_name(server.DB.name + '.before-columns').exists())
        self.assertEqual((server.DATA / asset['current_version']).read_bytes(), editor.library.PNG)
        with server.connect() as db:
            self.assertEqual(db.execute('SELECT published_json FROM pages WHERE id=?', (page['id'],)).fetchone()[0], raw)
            self.assertEqual(db.execute('PRAGMA integrity_check').fetchone()[0], 'ok')
            self.assertFalse(db.execute('PRAGMA foreign_key_check').fetchall())
