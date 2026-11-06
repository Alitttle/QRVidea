"""HTTP acceptance tests for independent audience identities and protected columns."""
import html
import json
import re
import time
from http.cookiejar import CookieJar
from urllib.request import build_opener, HTTPCookieProcessor

import server
import test_albums
import test_columns
import test_page_editor as editor


class ViewerTest(editor.PageEditorFlow):
    setUpClass = classmethod(test_albums.AlbumTest.setUpClass.__func__)
    tearDownClass = classmethod(test_albums.AlbumTest.tearDownClass.__func__)
    upload_video = test_albums.AlbumTest.upload_video
    change = test_albums.AlbumTest.change
    column = test_columns.ColumnTest.column

    def audience(self, email='cliente@example.test'):
        client = build_opener(HTTPCookieProcessor(CookieJar()))
        self.assertEqual(self.call('/api/viewer/register', 'POST', {'email': email, 'password': 'Audience-local-2026!'}, client=client)[0], 201)
        return client

    def ready(self, mode='approval'):
        page = self.column(); video = self.upload_video(); self.attach(page, video)
        self.change(page, 'viewer-settings', {'mode': mode})
        return self.publish(page), video

    def state(self, page, client):
        return self.data('/api/viewer/columns/' + page['slug'], client=client)

    def act(self, page, client, action='apply', body=None):
        return self.call('/api/viewer/columns/' + page['slug'] + '/' + action, 'POST',
                         body if body is not None else {'message': 'Quiero ver la capacitación 中文', 'consent': True}, client=client)

    def records(self, page, **kwargs):
        return self.data(f"/api/pages/{page['id']}/viewer-requests", **kwargs)

    def decision(self, page, row, action='approve', reason='', **kwargs):
        return self.call(f"/api/pages/{page['id']}/viewer-review", 'POST',
                         {'id': row['id'], 'version': row['version'], 'action': action, 'reason': reason}, **kwargs)

    def approve(self, page, client):
        self.assertEqual(self.act(page, client)[0], 200)
        self.assertEqual(self.decision(page, self.records(page)['items'][0])[0], 200)

    def test_identity_is_independent_sessions_expire_logout_and_csrf(self):
        client = self.audience('OWNER@example.test')
        identity = self.data('/api/viewer/me', client=client)['viewer']
        self.assertEqual(identity['email'], 'owner@example.test'); self.assertFalse(identity['email_verified'])
        self.assertEqual(self.call('/api/me', client=client)[0], 401)
        self.assertEqual(self.call('/api/pages', client=client)[0], 401)
        self.assertIsNone(self.data('/api/viewer/me')['viewer'])
        with server.connect() as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM users').fetchone()[0], 2)
            row = db.execute('SELECT * FROM viewer_sessions').fetchone()
            self.assertEqual(len(row['token_hash']), 64)
            self.assertAlmostEqual(row['expires_at'], time.time() + 86400, delta=5)
        self.assertEqual(self.call('/api/viewer/logout', 'POST', {}, {'Origin': 'https://foreign.test'}, client=client)[0], 403)
        self.assertIsNotNone(self.data('/api/viewer/me', client=client)['viewer'])
        self.assertEqual(self.call('/api/viewer/logout', 'POST', {}, client=client)[0], 200)
        self.assertIsNone(self.data('/api/viewer/me', client=client)['viewer'])
        self.assertEqual(self.call('/api/viewer/login', 'POST', {'email': 'owner@example.test', 'password': 'Audience-local-2026!'}, client=client)[0], 200)
        with server.connect() as db: db.execute('UPDATE viewer_sessions SET expires_at=0')
        self.assertEqual(self.call('/api/viewer/library', client=client)[0], 401)

    def test_viewer_login_limits_persist_and_credentials_are_bounded(self):
        client = self.audience()
        bad = {'email': 'cliente@example.test', 'password': 'wrong'}
        for _ in range(5): self.assertEqual(self.call('/api/viewer/login', 'POST', bad, client=client)[0], 401)
        server.initialize()
        self.assertEqual(self.call('/api/viewer/login', 'POST', bad, client=client)[0], 429)
        self.assertEqual(self.call('/api/viewer/register', 'POST', {'email': 'bad', 'password': 'short'}, client=client)[0], 400)
        self.assertEqual(self.call('/api/viewer/register', 'POST', {'email': [], 'password': 'x'}, client=client)[0], 400)
        self.assertEqual(self.call('/api/viewer/register', 'POST', b'x' * 8193, client=client)[0], 400)

    def test_public_default_legacy_snapshot_and_registered_gate(self):
        page, video = self.ready('public'); anon = build_opener()
        with server.connect() as db:
            legacy = dict(page['published']); legacy.pop('viewer_mode')
            db.execute('UPDATE pages SET published_json=? WHERE id=?', (json.dumps(legacy), page['id']))
        self.assertFalse(self.data('/api/pages')[0]['has_unpublished_changes'])
        self.assertEqual(self.call('/q/' + page['slug'], client=anon)[0], 200)
        self.change(page, 'viewer-settings', {'mode': 'registered'})
        self.assertEqual(self.call('/q/' + page['slug'], client=anon)[0], 200)
        self.publish(page)
        code, body = self.call('/q/' + page['slug'], client=anon)
        self.assertEqual(code, 403); self.assertNotIn(b'/api/media/', body)
        self.assertEqual(self.call('/q/' + page['slug'])[0], 200)
        self.assertEqual(self.call('/q/' + page['slug'], client=self.other)[0], 403)
        client = self.audience()
        self.assertEqual(self.call('/q/' + page['slug'], client=client)[0], 200)
        self.assertEqual(self.act(page, client)[0], 409)

    def test_application_review_rejection_reapply_conflict_revoke_and_audit(self):
        page, video = self.ready(); client = self.audience()
        self.assertEqual(self.act(page, build_opener())[0], 401)
        for body in ({'message': '', 'consent': False}, {'message': '', 'consent': 1}, {'message': 'x'*501, 'consent': True}):
            self.assertEqual(self.act(page, client, body=body)[0], 400)
        self.assertEqual(self.act(page, client)[0], 200); self.assertEqual(self.act(page, client)[0], 200)
        first = self.records(page)['items'][0]; self.assertEqual(first['version'], 1)
        self.assertFalse(self.state(page, client)['allowed'])
        self.assertEqual(self.decision(page, first, 'reject')[0], 400)
        self.assertEqual(self.decision(page, first, 'reject', 'Solo clientes')[0], 200)
        self.assertEqual(self.state(page, client)['request']['reason'], 'Solo clientes')
        self.assertEqual(self.act(page, client)[0], 200)
        self.assertEqual(self.decision(page, first)[0], 409)
        second = self.records(page)['items'][0]
        self.assertEqual(self.decision(page, second)[0], 200)
        self.assertTrue(self.state(page, client)['allowed'])
        self.assertEqual(self.act(page, client)[0], 200)  # retry cannot undo approval
        self.assertEqual(self.act(page, client, 'withdraw', {})[0], 409)
        approved = self.records(page)['items'][0]
        self.assertEqual(self.decision(page, approved, 'revoke', 'Acceso finalizado')[0], 200)
        self.assertFalse(self.state(page, client)['allowed'])
        self.assertEqual(self.call('/q/' + page['slug'], client=client)[0], 403)
        self.assertEqual([e['action'] for e in self.records(page)['items'][0]['events']], ['revoked','approved','pending','rejected','pending'])
        self.assertEqual(self.records(page)['items'][0]['events'][0]['actor'], 'owner@example.test')
        self.assertEqual(self.act(page, client)[0], 200)
        self.assertEqual(self.act(page, client, 'withdraw', {})[0], 200)
        self.assertEqual(self.state(page, client)['request']['state'], 'withdrawn')

    def test_media_original_transcode_posters_cover_range_and_context_enforced(self):
        page, video = self.ready(); client = self.audience(); cover = self.upload()
        self.change(page, 'cover', {'asset_id': video['id'], 'cover_asset_id': cover['id']}); self.publish(page)
        urls = [f"/api/media/{video['id']}?v={video['current_version']}" + suffix for suffix in ('', '&variant=playback', '&variant=poster')]
        urls.append(f"/api/media/{cover['id']}?v={cover['current_version']}")
        for url in urls:
            for who in (build_opener(), client, self.other): self.assertEqual(self.call(url, client=who, headers={'Range':'bytes=0-7'})[0], 404)
        self.approve(page, client)
        for url in urls:
            self.assertEqual(self.call(url + '&page=' + page['slug'], client=client, headers={'Range':'bytes=0-7'})[0], 206)
            self.assertEqual(self.call(url + '&page=unknown', client=client)[0], 404)
        markup = self.call('/q/' + page['slug'], client=client)[1]
        self.assertIn(('&amp;page=' + page['slug']).encode(), markup)
        self.assertEqual(self.call(video['preview_url'], client=client)[0], 401)
        self.decision(page, self.records(page)['items'][0], 'revoke', 'Fin')
        for url in urls: self.assertEqual(self.call(url, client=client)[0], 404)
        # A file independently published in a public page remains public there.
        normal = self.page('Public reuse'); self.attach(normal, video); self.publish(normal)
        self.assertEqual(self.call(urls[0], client=client)[0], 200)
        self.assertEqual(self.call(urls[0] + '&page=' + page['slug'], client=client)[0], 404)

    def test_manager_role_scope_pagination_and_review_race(self):
        page, video = self.ready(); client = self.audience(); self.act(page, client)
        first = self.records(page)['items'][0]; foreign = self.column('Other')
        for changes in ({'id': 2**100}, {'id': 0}, {'version': -1}, {'version': True}):
            self.assertEqual(self.call(f"/api/pages/{page['id']}/viewer-review", 'POST',
                             {'id':first['id'],'version':first['version'],'action':'approve','reason':''} | changes)[0],400)
        self.assertEqual(self.decision(foreign, first)[0], 404)
        self.assertEqual(self.decision(page, first, client=self.other)[0], 404)
        self.assertEqual(self.call(f"/api/pages/{page['id']}/viewer-requests", client=self.other)[0], 404)
        me = self.data('/api/me')
        for role in ('viewer', 'editor', 'admin'):
            with server.connect() as db: db.execute('UPDATE memberships SET role=? WHERE workspace_id=? AND user_id=?', (role, me['workspace']['id'], me['id']))
            self.assertEqual(self.call(f"/api/pages/{page['id']}/viewer-requests")[0], 200 if role == 'admin' else 403)
            if role != 'admin': self.assertEqual(self.decision(page, first)[0], 403)
        self.assertEqual(self.decision(page, first)[0], 200)
        self.assertEqual(self.decision(page, first)[0], 409)
        with server.connect() as db:
            for i in range(55):
                db.execute('INSERT INTO viewers VALUES(?,?,?,?)', (str(i), f'filter{i}@example.test', 'fixture-not-login', 1))
                db.execute("INSERT INTO viewer_requests(page_id,viewer_id,state,message,consent_at,updated_at) VALUES(?,?,'pending','',1,1)", (page['id'],str(i)))
        one = self.records(page)
        two = self.data(f"/api/pages/{page['id']}/viewer-requests?before={one['next_before']}")
        self.assertEqual((len(one['items']),len(two['items']),one['total']), (50,6,56))
        self.assertFalse({r['id'] for r in one['items']} & {r['id'] for r in two['items']})
        for query in ('?state=bad','?before=0','?before=oops'):
            self.assertEqual(self.call(f"/api/pages/{page['id']}/viewer-requests" + query)[0], 400)

    def test_subscription_is_a_bookmark_not_a_grant_and_private_library_isolated(self):
        page, video = self.ready(); client = self.audience(); other = self.audience('second@example.test')
        self.assertEqual(self.act(page, client, 'subscription', {'subscribed': True})[0], 403)
        self.approve(page, client)
        for _ in range(2): self.assertEqual(self.act(page, client, 'subscription', {'subscribed': True})[0], 200)
        self.assertEqual(len(self.data('/api/viewer/library', client=client)), 1)
        self.assertEqual(self.data('/api/viewer/library', client=other), [])
        self.decision(page, self.records(page)['items'][0], 'revoke', 'Fin')
        item = self.data('/api/viewer/library', client=client)[0]
        self.assertTrue(item['subscribed']); self.assertFalse(item['allowed'])
        self.change(page, 'pause')
        item = self.data('/api/viewer/library', client=client)[0]
        self.assertTrue(item['unavailable']); self.assertNotIn('title', item)
        self.assertEqual(self.call('/api/viewer/unsubscribe', 'POST', {'slug':page['slug']}, client=client)[0], 200)
        with server.connect() as db: self.assertEqual(db.execute('SELECT COUNT(*) FROM viewer_subscriptions').fetchone()[0], 0)

    def test_old_playback_tokens_and_contact_form_do_not_bypass_revocation(self):
        page, video = self.ready(); client = self.audience(); self.approve(page, client)
        test_columns.ColumnTest.enable(self, page); page = self.publish(page)
        body = self.call('/q/' + page['slug'], client=client)[1]
        token = html.unescape(re.search(rb'<meta name="qrveo-playback" content="([^"]+)"', body)[1].decode())
        report = {'token': token,'asset_id': video['id'],'version_id': video['current_version'],'seq':1,'started':True,'watched_ms':0,'completed':False,'error':False}
        url = '/api/public/' + page['slug']
        self.assertEqual(self.call(url + '/playback','POST', report, client=client)[0], 200)
        self.decision(page, self.records(page)['items'][0], 'revoke','Fin')
        self.assertEqual(self.call(url + '/playback','POST', report, client=client)[0], 403)
        self.assertEqual(self.call(url + '/responses','POST',test_columns.ColumnTest.response_body(self,page),client=client)[0],403)

    def test_application_rate_limit_survives_restart_and_retries_are_idempotent(self):
        page, video = self.ready(); client = self.audience()
        for _ in range(5):
            self.assertEqual(self.act(page, client)[0],200)
            self.assertEqual(self.act(page, client)[0],200)
            self.assertEqual(self.act(page, client,'withdraw',{})[0],200)
        server.initialize()
        self.assertEqual(self.act(page,client)[0],429)

    def test_publish_pause_and_rollback_preserve_qr_and_draft_viewing_mode(self):
        page, video = self.ready('public'); anon = build_opener(); qr = self.call(f"/api/pages/{page['id']}/qr.svg")[1]
        self.change(page,'viewer-settings',{'mode':'approval'}); self.publish(page)
        self.assertEqual(self.call('/q/' + page['slug'],client=anon)[0],403)
        self.assertEqual(self.rollback(page,page['current_revision_id'])[0],200)
        rolled = self.data('/api/pages')[0]
        self.assertEqual(rolled['viewer_mode'],'approval'); self.assertEqual(rolled['published']['viewer_mode'],'public')
        self.assertTrue(rolled['has_unpublished_changes'])
        self.assertEqual(self.call('/q/' + page['slug'],client=anon)[0],200)
        self.assertEqual(self.call(f"/api/pages/{page['id']}/qr.svg")[1],qr)
        self.change(page,'pause'); self.assertEqual(self.call('/q/' + page['slug'],client=anon)[0],410)
