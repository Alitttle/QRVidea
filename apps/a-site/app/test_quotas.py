import hashlib
import json
import sqlite3
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, build_opener

import server
import quotas
import test_page_editor as editor
from test_media_library import PNG, NEW_PNG


class QuotaTest(editor.PageEditorFlow):
    def usage(self, **kwargs):
        return self.data('/api/usage', **kwargs)

    def limits(self, **limits):
        current = self.usage()
        values = {key: resource['limit'] for key, resource in current['resources'].items()} | limits
        return self.data('/api/usage', method='PUT', body={'limits': values, 'revision': current['revision']})

    def session(self, raw=PNG, name='file.png', **kwargs):
        body = dict(name=name, mime='image/png', size=len(raw), sha256=hashlib.sha256(raw).hexdigest())
        return self.data('/api/uploads', method='POST', body=body | kwargs)

    def send_chunks(self, session, raw=PNG):
        self.assertEqual(self.call('/api/uploads/' + session['id'], 'PUT', raw, {'Upload-Offset': '0'})[0], 200)

    def join(self, role='editor'):
        invite = self.data('/api/team/invitations', method='POST', body={'email': 'other@example.test', 'role': role})
        self.data('/api/workspaces/accept', method='POST', body={'token': invite['token']}, client=self.other)
        return invite

    def test_default_existing_data_and_separate_derivative_counts(self):
        asset = self.upload(); self.upload(raw=NEW_PNG, path=f"/api/assets/{asset['id']}/replace")
        page = self.page('Catalog')
        self.attach(page, asset); self.attach(self.page('Same file'), asset)
        derived = server.DATA / 'derived' / asset['current_version']; derived.mkdir(parents=True)
        (derived / 'poster.jpg').write_bytes(b'poster')
        (derived / 'playback.mp4').write_bytes(b'processed')
        report = self.usage()
        self.assertTrue(report['editable']); self.assertEqual(report['revision'], 0)
        self.assertTrue(all(v['limit'] is None for v in report['resources'].values()))
        self.assertEqual(report['resources']['original_bytes']['used'], len(PNG) + len(NEW_PNG))
        self.assertEqual(report['storage']['current_bytes'], len(NEW_PNG))
        self.assertEqual(report['storage']['history_bytes'], len(PNG))
        self.assertEqual(report['storage']['derived_bytes'], 15)
        self.assertEqual(self.usage(client=self.other)['resources']['original_bytes']['used'], 0)
        self.assertEqual(self.call('/api/usage', client=build_opener())[0], 401)

    def test_upgrade_backup_preserves_old_records_and_keeps_limits_unset(self):
        asset = self.upload(); page = self.page('Before quotas'); self.attach(page, asset); self.publish(page)
        with server.connect() as db:
            rows = [tuple(r) for r in db.execute('SELECT * FROM pages')]
            db.execute('DROP TABLE workspace_quotas')
        server.initialize()
        backup = server.DB.with_name(server.DB.name + '.before-quotas')
        self.assertTrue(backup.is_file())
        with closing(sqlite3.connect(backup)) as db:
            self.assertEqual(db.execute('SELECT * FROM pages').fetchall(), rows)
            self.assertFalse(db.execute("SELECT 1 FROM sqlite_master WHERE name='workspace_quotas'").fetchone())
        with server.connect() as db:
            self.assertEqual([tuple(r) for r in db.execute('SELECT * FROM pages')], rows)
        self.assertEqual(self.usage()['resources']['original_bytes']['used'], len(PNG))
        self.assertTrue(all(r['limit'] is None for r in self.usage()['resources'].values()))
        self.assertEqual((server.DATA / asset['current_version']).read_bytes(), PNG)

    def test_each_content_type_and_archive_still_counts(self):
        self.limits(pages=1, albums=1, columns=0)
        page = self.page('Page'); album = self.data('/api/pages', method='POST', body={'title': 'Album', 'content_type': 'album'})
        for kind, code in [('page', 'errorQuotaPages'), ('album', 'errorQuotaAlbums'), ('column', 'errorQuotaColumns')]:
            status, raw = self.call('/api/pages', 'POST', {'title': 'Over', 'content_type': kind})
            self.assertEqual(status, 409); self.assertEqual(json.loads(raw)['code'], code)
        self.data(f"/api/pages/{album['id']}/archive", method='POST', body={})
        self.assertEqual(self.usage()['resources']['albums']['used'], 1)
        self.assertEqual(self.call('/api/pages', 'POST', {'title': 'Over', 'content_type': 'album'})[0], 409)
        self.assertEqual(self.call('/api/pages/' + page['id'], 'PUT', {'title': 'Still editable', 'description': ''})[0], 200)

    def test_direct_upload_replace_and_page_upload_use_same_limit(self):
        self.limits(original_bytes=len(PNG))
        page = self.page('Upload'); asset = self.upload()
        for path in ('/api/assets', f"/api/assets/{asset['id']}/replace", f"/api/pages/{page['id']}/assets"):
            status, raw = self.call(path, 'POST', PNG, {'Content-Type': 'image/png'})
            self.assertEqual(status, 409); self.assertEqual(json.loads(raw)['code'], 'errorQuotaStorage')
        self.attach(page, asset); published = self.publish(page)
        self.limits(original_bytes=0, pages=0)
        self.assertEqual(self.call('/q/' + published['slug'])[0], 200)
        self.assertEqual(self.usage()['resources']['original_bytes']['used'], len(PNG))
        self.assertEqual(self.publish(page)['slug'], published['slug'])
        self.limits(original_bytes=None)
        self.upload(raw=NEW_PNG, path=f"/api/assets/{asset['id']}/replace")

    def test_reservation_idempotency_conversion_and_cancel(self):
        self.limits(original_bytes=len(PNG)); session = self.session()
        self.assertEqual(self.session()['id'], session['id'])
        resource = self.usage()['resources']['original_bytes']
        self.assertEqual((resource['used'], resource['reserved'], resource['remaining']), (0, len(PNG), 0))
        self.assertEqual(self.call('/api/assets', 'POST', PNG, {'Content-Type': 'image/png'})[0], 409)
        self.send_chunks(session)
        self.assertEqual(self.usage()['storage']['staged_bytes'], len(PNG))
        asset = self.data('/api/uploads/' + session['id'] + '/complete', method='POST', body={})
        self.assertEqual(self.data('/api/uploads/' + session['id'] + '/complete', method='POST', body={})['id'], asset['id'])
        resource = self.usage()['resources']['original_bytes']
        self.assertEqual((resource['used'], resource['reserved']), (len(PNG), 0))
        self.limits(original_bytes=2 * len(PNG)); session = self.session(name='cancel.png')
        self.send_chunks(session)
        self.data('/api/uploads/' + session['id'], method='DELETE')
        self.assertEqual(self.usage()['resources']['original_bytes']['reserved'], 0)
        self.assertFalse((server.DATA / 'uploads' / session['id']).exists())

    def test_expiry_checksum_and_invalid_file_release_but_incomplete_keeps_reservation(self):
        self.limits(original_bytes=len(PNG)); session = self.session()
        self.assertEqual(self.call('/api/uploads/' + session['id'] + '/complete', 'POST', {})[0], 409)
        self.assertEqual(self.usage()['resources']['original_bytes']['reserved'], len(PNG))
        self.send_chunks(session, b'x' * len(PNG))
        self.assertEqual(self.call('/api/uploads/' + session['id'] + '/complete', 'POST', {})[0], 400)
        self.assertEqual(self.usage()['resources']['original_bytes']['reserved'], 0)
        session = self.session(raw=b'x' * len(PNG)); self.send_chunks(session, b'x' * len(PNG))
        self.assertEqual(self.call('/api/uploads/' + session['id'] + '/complete', 'POST', {})[0], 415)
        self.assertEqual(self.usage()['resources']['original_bytes']['reserved'], 0)
        session = self.session()
        with server.connect() as db: db.execute('UPDATE uploads SET expires_at=? WHERE id=?', (int(time.time()) - 1, session['id']))
        self.assertEqual(self.usage()['resources']['original_bytes']['reserved'], 0)
        self.assertNotEqual(self.session()['id'], session['id'])

    def test_quota_lowered_before_completion_preserves_resumable_chunks(self):
        session = self.session(); self.send_chunks(session); self.limits(original_bytes=0)
        self.assertEqual(self.call('/api/uploads/' + session['id'] + '/complete', 'POST', {})[0], 409)
        self.assertEqual(self.usage()['resources']['original_bytes']['reserved'], len(PNG))
        self.limits(original_bytes=len(PNG))
        self.assertEqual(self.call('/api/uploads/' + session['id'] + '/complete', 'POST', {})[0], 200)

    def test_history_trash_restore_and_reuse_do_not_fake_free_space(self):
        asset = self.upload(); self.upload(raw=NEW_PNG, path=f"/api/assets/{asset['id']}/replace")
        total = len(PNG) + len(NEW_PNG); self.limits(original_bytes=total)
        self.data('/api/assets/' + asset['id'], method='DELETE')
        self.assertEqual(self.usage()['storage']['trash_bytes'], total)
        self.assertEqual(self.call('/api/assets', 'POST', PNG, {'Content-Type': 'image/png'})[0], 409)
        self.data('/api/assets/' + asset['id'] + '/restore', method='POST', body={})
        self.attach(self.page('Reuse'), asset)
        self.assertEqual(self.usage()['resources']['original_bytes']['used'], total)

    def test_members_invitations_reserve_accept_and_revoke(self):
        self.limits(members=2)
        invite = self.data('/api/team/invitations', method='POST', body={'email': 'other@example.test', 'role': 'editor'})
        self.assertEqual(self.usage()['resources']['members']['reserved'], 1)
        self.assertEqual(self.call('/api/team/invitations', 'POST', {'email': 'third@example.test', 'role': 'viewer'})[0], 409)
        self.limits(members=1)
        self.assertEqual(self.call('/api/workspaces/accept', 'POST', {'token': invite['token']}, client=self.other)[0], 409)
        self.limits(members=2)
        self.data('/api/workspaces/accept', method='POST', body={'token': invite['token']}, client=self.other)
        resource = self.usage()['resources']['members']
        self.assertEqual((resource['used'], resource['reserved']), (2, 0))
        member = self.data('/api/me', client=self.other)
        self.data('/api/team/members/' + member['id'], method='DELETE')
        invite = self.data('/api/team/invitations', method='POST', body={'email': 'other@example.test', 'role': 'viewer'})
        self.data('/api/team/invitations/' + invite['id'], method='DELETE')
        self.assertEqual(self.usage()['resources']['members']['remaining'], 1)

    def test_expired_invite_is_not_reserved(self):
        self.limits(members=2)
        invite = self.data('/api/team/invitations', method='POST', body={'email': 'future@example.test', 'role': 'viewer'})
        with server.connect() as db: db.execute('UPDATE invitations SET expires_at=0 WHERE id=?', (invite['id'],))
        self.assertEqual(self.usage()['resources']['members']['reserved'], 0)
        self.join()

    def test_owner_only_validation_origin_conflict_and_workspace_isolation(self):
        self.join('admin'); current = self.usage()
        body = {'revision': current['revision'], 'limits': dict.fromkeys(quotas.KEYS)}
        self.assertFalse(self.usage(client=self.other)['editable'])
        self.assertEqual(self.call('/api/usage', 'PUT', body, client=self.other)[0], 403)
        member = self.data('/api/me', client=self.other)
        for role in ('editor', 'viewer'):
            self.data('/api/team/members/' + member['id'], method='PUT', body={'role': role})
            self.assertFalse(self.usage(client=self.other)['editable'])
            self.assertEqual(self.call('/api/usage', 'PUT', body, client=self.other)[0], 403)
        for key, value in [('pages', True), ('members', 0), ('albums', -1), ('columns', 1.5), ('pages', 1000001), ('original_bytes', 2**53)]:
            self.assertEqual(self.call('/api/usage', 'PUT', body | {'limits': body['limits'] | {key: value}})[0], 400)
        self.assertEqual(self.call('/api/usage', 'PUT', body | {'extra': 1})[0], 400)
        self.assertEqual(self.call('/api/usage', 'PUT', body, {'Origin': 'https://other.test'})[0], 403)
        self.assertEqual(self.call('/api/usage', 'PUT', b'x' * 8193)[0], 400)
        self.limits(pages=0)
        self.assertEqual(self.call('/api/usage', 'PUT', body)[0], 409)
        other_space = self.data('/api/me', client=self.other)['id']
        self.assertEqual(self.data('/api/usage', headers={'X-Workspace-ID': other_space}, client=self.other)['resources']['pages']['limit'], None)
        self.assertEqual(self.call('/api/usage', headers={'X-Workspace-ID': other_space})[0], 403)
        events = self.data('/api/team')['events']; self.assertEqual(events[0]['action'], 'quotas_updated')

    def test_concurrent_member_uploads_and_direct_upload_cannot_exceed(self):
        self.join(); self.limits(original_bytes=len(PNG))
        body = dict(name='Concurrent.png', mime='image/png', size=len(PNG), sha256=hashlib.sha256(PNG).hexdigest())
        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(lambda client: self.call('/api/uploads', 'POST', body, client=client), [self.client, self.other]))
        self.assertEqual(sorted(code for code, _ in results), [201, 409])
        self.assertEqual(self.usage()['resources']['original_bytes']['reserved'], len(PNG))
        winner = next(json.loads(raw) for code, raw in results if code == 201)
        owner = self.client if self.data('/api/uploads') else self.other
        self.data('/api/uploads/' + winner['id'], method='DELETE', client=owner)
        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(lambda client: self.call('/api/assets', 'POST', PNG, {'Content-Type': 'image/png'}, client=client), [self.client, self.other]))
        self.assertEqual(sorted(code for code, _ in results), [201, 409])
        self.assertEqual(self.usage()['resources']['original_bytes']['used'], len(PNG))

    def test_concurrent_page_and_invitation_creation(self):
        self.limits(pages=1, members=2)
        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(lambda title: self.call('/api/pages', 'POST', {'title': title}), ['A', 'B']))
        self.assertEqual(sorted(code for code, _ in results), [201, 409])
        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(lambda email: self.call('/api/team/invitations', 'POST', {'email': email, 'role': 'viewer'}), ['a@example.test', 'b@example.test']))
        self.assertEqual(sorted(code for code, _ in results), [201, 409])

    def test_guest_limits_remain_and_conversion_keeps_files(self):
        guest = build_opener(HTTPCookieProcessor(CookieJar()))
        self.data('/api/guest', method='POST', body={}, client=guest)
        report = self.usage(client=guest)
        self.assertFalse(report['editable']); self.assertEqual(report['file_limit_bytes'], 100 * 1024 ** 2)
        self.assertEqual(report['resources']['pages']['limit'], 1)
        self.assertEqual(self.call('/api/usage', 'PUT', {'limits': dict.fromkeys(quotas.KEYS), 'revision': 0}, client=guest)[0], 403)
        self.data('/api/pages', method='POST', body={'title': 'Trial'}, client=guest)
        self.assertEqual(self.call('/api/pages', 'POST', {'title': 'Second'}, client=guest)[0], 403)
        asset = self.upload(client=guest)
        self.register('converted@example.test', guest)
        self.assertTrue(self.usage(client=guest)['editable'])
        self.assertEqual(self.usage(client=guest)['resources']['original_bytes']['used'], len(PNG))


if __name__ == '__main__':
    unittest.main()
