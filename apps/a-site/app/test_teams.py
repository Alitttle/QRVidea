import hashlib
import json
import time
import unittest
import sqlite3
import tempfile
from pathlib import Path
from contextlib import closing
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, build_opener

import server
import test_media_library as library

PNG = library.PNG


class TeamFlowTest(unittest.TestCase):
    setUp = library.LibraryFlowTest.setUp
    tearDown = library.LibraryFlowTest.tearDown
    call = library.LibraryFlowTest.call
    data = library.LibraryFlowTest.data
    register = library.LibraryFlowTest.register
    upload = library.LibraryFlowTest.upload
    page = library.LibraryFlowTest.page

    def invite(self, role='editor', email='other@example.test', client=None):
        return self.data('/api/team/invitations', method='POST', body={'email': email, 'role': role}, client=client)

    def accept(self, invite, client=None):
        return self.data('/api/workspaces/accept', method='POST', body={'token': invite['token']}, client=client or self.other)

    def test_editor_shares_content_but_cannot_publish_trash_or_manage_team(self):
        owner = self.data('/api/me')
        page, asset = self.page('Team catalog'), self.upload()
        self.data(f"/api/pages/{page['id']}/attach", method='POST', body={'asset_ids': [asset['id']]})
        self.accept(self.invite())
        self.assertEqual(self.data('/api/me', client=self.other)['workspace']['id'], owner['workspace']['id'])
        self.assertEqual(self.data('/api/pages', client=self.other)[0]['id'], page['id'])
        self.assertEqual(self.call(asset['preview_url'], client=self.other)[1], PNG)
        self.assertEqual(self.call('/api/assets/' + asset['id'], 'PUT', {'name': 'Team version', 'tags': []}, client=self.other)[0], 200)
        self.assertEqual(self.call(f"/api/pages/{page['id']}/publish", 'POST', {}, client=self.other)[0], 403)
        self.assertEqual(self.call('/api/assets/' + asset['id'], 'DELETE', client=self.other)[0], 403)
        self.assertEqual(self.call('/api/team/invitations', 'POST', {'email': 'third@example.test', 'role': 'viewer'}, client=self.other)[0], 403)
        self.data(f"/api/pages/{page['id']}/publish", method='POST', body={})
        self.assertEqual(self.call(f"/api/pages/{page['id']}/qr.png", client=self.other)[0], 200)
        member_asset = self.upload(client=self.other)
        self.assertEqual(len(self.data('/api/assets')['items']), 2)
        self.assertEqual(self.call(member_asset['preview_url'])[1], PNG)

    def test_viewer_is_read_only_and_role_revocation_takes_effect(self):
        self.accept(self.invite(role='viewer'))
        member_id = self.data('/api/me', client=self.other)['id']
        asset, page = self.upload(), self.page('Read only')
        for path, method, body in [('/api/pages', 'POST', {'title': 'No'}),
                                  ('/api/assets/' + asset['id'], 'PUT', {'name': 'No'}),
                                  ('/api/pages/' + page['id'], 'PUT', {'title': 'No'}),
                                  ('/api/uploads', 'POST', {}), ('/api/assets/' + asset['id'], 'DELETE', None)]:
            self.assertEqual(self.call(path, method, body, client=self.other)[0], 403)
        self.data('/api/team/members/' + member_id, method='PUT', body={'role': 'editor'})
        self.assertEqual(self.call('/api/pages/' + page['id'], 'PUT', {'title': 'Allowed'}, client=self.other)[0], 200)
        self.data('/api/team/members/' + member_id, method='DELETE')
        self.assertEqual(self.call(asset['preview_url'], client=self.other)[0], 404)
        self.assertEqual(self.call('/api/pages', client=self.other)[0], 403)
        # A removed member may switch to their personal workspace, but cannot regain the shared one.
        self.data('/api/workspaces/switch', method='POST', body={'workspace_id': member_id}, client=self.other)
        self.assertEqual(self.data('/api/pages', client=self.other), [])
        self.assertEqual(self.call('/api/pages', headers={'X-Workspace-ID': self.data('/api/me')['workspace']['id']}, client=self.other)[0], 403)

    def test_admin_cannot_escalate_or_remove_owner_and_invites_are_scoped(self):
        invite = self.invite(role='admin')
        self.accept(invite)
        owner, admin = self.data('/api/me'), self.data('/api/me', client=self.other)
        self.assertEqual(self.call('/api/team/members/' + owner['id'], 'DELETE', client=self.other)[0], 409)
        self.assertEqual(self.call('/api/team/members/' + owner['id'], 'PUT', {'role': 'viewer'})[0], 409)
        self.assertEqual(self.call('/api/team/invitations', 'POST', {'email': 'third@example.test', 'role': 'admin'}, client=self.other)[0], 403)
        self.assertEqual(self.call('/api/team/members/' + admin['id'], 'PUT', {'role': 'owner'})[0], 403)
        new_invite = self.invite(role='viewer', email='third@example.test', client=self.other)
        fresh = self.data('/api/workspaces', method='POST', body={'name': 'Other company'})
        self.assertEqual(self.call('/api/team/invitations/' + new_invite['id'], 'DELETE')[0], 404)
        self.assertEqual(self.data('/api/assets')['items'], [])
        self.assertEqual(self.call('/api/workspaces/switch', 'POST', {'workspace_id': fresh['workspace_id']}, client=self.other)[0], 403)

    def test_invitation_email_expiry_revoke_and_single_use(self):
        invite = self.invite()
        self.assertEqual(self.call('/api/workspaces/accept', 'POST', {'token': invite['token']})[0], 403)
        self.assertEqual(self.call('/api/team/invitations', 'POST', {'email': 'other@example.test', 'role': 'viewer'})[0], 409)
        with server.connect() as db:
            row = db.execute('SELECT * FROM invitations WHERE id=?', (invite['id'],)).fetchone()
            self.assertNotIn(invite['token'], json.dumps(dict(row)))
            db.execute('UPDATE invitations SET expires_at=? WHERE id=?', (int(time.time()) - 1, invite['id']))
        self.assertEqual(self.call('/api/workspaces/accept', 'POST', {'token': invite['token']}, client=self.other)[0], 404)
        revoked = self.invite()
        self.data('/api/team/invitations/' + revoked['id'], method='DELETE')
        self.assertEqual(self.call('/api/workspaces/accept', 'POST', {'token': revoked['token']}, client=self.other)[0], 404)
        accepted = self.invite()
        self.accept(accepted)
        self.assertEqual(self.call('/api/workspaces/accept', 'POST', {'token': accepted['token']}, client=self.other)[0], 404)
        self.assertNotIn('token_hash', json.dumps(self.data('/api/team')))

    def test_upload_tasks_stay_with_uploader_workspace_and_permissions(self):
        workspace = self.data('/api/me')['workspace']['id']
        self.accept(self.invite())
        body = {'name': 'part.png', 'mime': 'image/png', 'size': len(PNG), 'sha256': hashlib.sha256(PNG).hexdigest()}
        upload = self.data('/api/uploads', method='POST', body=body, client=self.other)
        self.assertEqual(self.call('/api/uploads/' + upload['id'])[0], 404)
        own = self.data('/api/me', client=self.other)['id']
        self.data('/api/workspaces/switch', method='POST', body={'workspace_id': own}, client=self.other)
        self.assertEqual(self.call('/api/uploads/' + upload['id'], client=self.other)[0], 404)
        self.assertEqual(self.call('/api/uploads/' + upload['id'], headers={'X-Workspace-ID': workspace}, client=self.other)[0], 200)
        self.data('/api/team/members/' + own, method='PUT', body={'role': 'viewer'})
        self.assertEqual(self.call('/api/uploads/' + upload['id'], 'PUT', PNG, {'Content-Type': 'application/octet-stream', 'Upload-Offset': '0', 'X-Workspace-ID': workspace}, client=self.other)[0], 403)
        self.assertEqual(self.call('/api/uploads/' + upload['id'] + '/complete', 'POST', {}, {'X-Workspace-ID': workspace}, client=self.other)[0], 403)

    def test_member_removal_keeps_published_content_and_audit(self):
        self.accept(self.invite(role='admin'))
        member_id = self.data('/api/me', client=self.other)['id']
        page = self.data('/api/pages', method='POST', body={'title': 'Keep printed code'}, client=self.other)
        asset = self.upload(client=self.other)
        self.data(f"/api/pages/{page['id']}/attach", method='POST', body={'asset_ids': [asset['id']]}, client=self.other)
        self.data(f"/api/pages/{page['id']}/publish", method='POST', body={}, client=self.other)
        qr = self.call(f"/api/pages/{page['id']}/qr.png")[1]
        self.data('/api/team/members/' + member_id, method='DELETE')
        self.assertEqual(self.call('/q/' + page['slug'])[0], 200)
        self.assertEqual(self.call(f"/api/media/{asset['id']}")[1], PNG)
        self.assertEqual(self.call(f"/api/pages/{page['id']}/qr.png")[1], qr)
        self.assertEqual(self.data('/api/team')['events'][0]['action'], 'member_removed')

    def test_guest_cannot_manage_team_and_demoted_admin_invites_are_revoked(self):
        guest = build_opener(HTTPCookieProcessor(CookieJar()))
        self.data('/api/guest', method='POST', body={}, client=guest)
        self.assertEqual(self.call('/api/workspaces', 'POST', {'name': 'No'}, client=guest)[0], 403)
        self.assertEqual(self.call('/api/team/invitations', 'POST', {'email': 'third@example.test', 'role': 'viewer'}, client=guest)[0], 403)
        self.accept(self.invite(role='admin'))
        member_id = self.data('/api/me', client=self.other)['id']
        invite = self.invite(role='viewer', email='third@example.test', client=self.other)
        self.data('/api/team/members/' + member_id, method='PUT', body={'role': 'editor'})
        third = build_opener(HTTPCookieProcessor(CookieJar()))
        self.register('third@example.test', third)
        self.assertEqual(self.call('/api/workspaces/accept', 'POST', {'token': invite['token']}, client=third)[0], 404)
        self.assertEqual(self.call('/api/workspaces/switch', 'POST', {'workspace_id': {'bad': 'input'}})[0], 400)


class TeamMigrationTest(unittest.TestCase):
    def test_legacy_workspace_backfill_preserves_files_snapshots_and_sessions(self):
        previous = server.DATA, server.DB
        with tempfile.TemporaryDirectory() as folder:
            try:
                server.DATA = Path(folder)
                server.DB = server.DATA / 'legacy.db'
                raw_snapshot = json.dumps({'title': 'Printed', 'description': '', 'assets': [{'id': 'file', 'version_id': 'v1', 'name': 'catalog.png'}]})
                with closing(sqlite3.connect(server.DB)) as db:
                    db.executescript('''
                        CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT UNIQUE,password_hash TEXT,kind TEXT NOT NULL,expires_at INTEGER,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
                        CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT REFERENCES users(id),expires_at INTEGER);
                        CREATE TABLE pages(id TEXT PRIMARY KEY,slug TEXT UNIQUE,title TEXT,description TEXT,translations_json TEXT DEFAULT '{}',owner_id TEXT,state TEXT,published_json TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
                        CREATE TABLE assets(id TEXT PRIMARY KEY,owner_id TEXT,page_id TEXT,name TEXT,mime TEXT,kind TEXT,size INTEGER,current_version TEXT,category TEXT DEFAULT '',tags_json TEXT DEFAULT '[]',deleted_at INTEGER,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
                        CREATE TABLE asset_versions(id TEXT PRIMARY KEY,asset_id TEXT REFERENCES assets(id),mime TEXT,kind TEXT,size INTEGER,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
                        CREATE TABLE page_assets(page_id TEXT REFERENCES pages(id),asset_id TEXT REFERENCES assets(id),position INTEGER,PRIMARY KEY(page_id,asset_id));
                        INSERT INTO users(id,email,kind) VALUES('owner','legacy@example.test','registered');
                        INSERT INTO users(id,kind,expires_at,created_at) VALUES('guest','guest',1,datetime(1-3600,'unixepoch'));
                        INSERT INTO sessions VALUES('hash','owner',9999999999);
                        INSERT INTO assets(id,owner_id,page_id,name,mime,kind,size,current_version) VALUES('file','owner','page','catalog.png','image/png','image',24,'v1');
                        INSERT INTO asset_versions VALUES('v1','file','image/png','image',24,CURRENT_TIMESTAMP);
                        INSERT INTO page_assets VALUES('page','file',1);
                    ''')
                    db.execute("INSERT INTO pages(id,slug,title,description,owner_id,state,published_json) VALUES('page','printed-slug','Printed','','owner','published',?)", (raw_snapshot,))
                    db.commit()
                (server.DATA / 'v1').write_bytes(PNG)
                server.initialize()
                self.assertTrue(server.DB.with_name('legacy.db.before-teams').is_file())
                with server.connect() as db:
                    page = db.execute("SELECT * FROM pages WHERE id='page'").fetchone()
                    self.assertEqual((page['slug'], page['published_json'], page['owner_id'], page['workspace_id']), ('printed-slug', raw_snapshot, 'owner', 'owner'))
                    self.assertEqual(db.execute("SELECT workspace_id FROM assets WHERE id='file'").fetchone()[0], 'owner')
                    self.assertEqual(db.execute("SELECT workspace_id FROM sessions WHERE token_hash='hash'").fetchone()[0], 'owner')
                    self.assertEqual(db.execute('SELECT COUNT(*) FROM memberships').fetchone()[0], 2)
                    trial = db.execute("SELECT trial_started_at,expires_at FROM users WHERE id='guest'").fetchone()
                    self.assertEqual(tuple(trial), (1 - 3600, 1 - 3600 + 14 * 86400))
                    self.assertLess(trial['expires_at'], int(time.time()))
                    self.assertEqual(db.execute('PRAGMA integrity_check').fetchone()[0], 'ok')
                    self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(), [])
                self.assertEqual((server.DATA / 'v1').read_bytes(), PNG)
                server.initialize()
                with server.connect() as db:
                    self.assertEqual(db.execute('SELECT COUNT(*) FROM memberships').fetchone()[0], 2)
            finally:
                server.DATA, server.DB = previous


if __name__ == '__main__':
    unittest.main()
