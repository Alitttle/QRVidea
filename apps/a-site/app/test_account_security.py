import time
import unittest
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, build_opener

import account_security
import server
import test_media_library as library

PASSWORD = 'Local-library-2026!'
NEW_PASSWORD = 'Nueva-clave-2026!'


class AccountSecurityTest(unittest.TestCase):
    setUp = library.LibraryFlowTest.setUp
    tearDown = library.LibraryFlowTest.tearDown
    call = library.LibraryFlowTest.call
    data = library.LibraryFlowTest.data
    register = library.LibraryFlowTest.register
    upload = library.LibraryFlowTest.upload
    page = library.LibraryFlowTest.page

    def browser(self):
        return build_opener(HTTPCookieProcessor(CookieJar()))

    def login(self, client, password=PASSWORD, email='owner@example.test'):
        return self.call('/api/login', 'POST', {'email': email, 'password': password}, client=client)

    def codes(self):
        return self.data('/api/security/recovery-codes', method='POST', body={'current_password': PASSWORD})['codes']

    def test_password_rotation_revokes_old_sessions_and_preserves_content(self):
        asset, page = self.upload(), self.page('Keep this page')
        another, stolen = self.browser(), self.browser()
        self.assertEqual(self.login(another)[0], 200)
        self.assertEqual(self.login(stolen)[0], 200)
        before = self.data('/api/security')
        current_id = next(s['id'] for s in before['sessions'] if s['current'])
        self.assertEqual(len(before['sessions']), 3)
        self.assertNotIn('token_hash', before['sessions'][0])
        self.assertEqual(self.call('/api/security/password', 'POST', {'current_password': 'wrong', 'new_password': NEW_PASSWORD})[0], 403)
        self.assertEqual(self.call('/api/security/password', 'POST', {'current_password': PASSWORD, 'new_password': 'short'})[0], 400)
        self.assertEqual(self.call('/api/security/password', 'POST', {'current_password': PASSWORD, 'new_password': PASSWORD})[0], 400)
        self.data('/api/security/password', method='POST', body={'current_password': PASSWORD, 'new_password': NEW_PASSWORD})
        after = self.data('/api/security')
        self.assertEqual(len(after['sessions']), 1)
        self.assertNotEqual(after['sessions'][0]['id'], current_id)
        self.assertEqual(self.call('/api/me', client=another)[0], 401)
        self.assertEqual(self.call('/api/me', client=stolen)[0], 401)
        self.assertEqual(self.login(another)[0], 401)
        self.assertEqual(self.login(another, NEW_PASSWORD)[0], 200)
        self.assertEqual(self.data('/api/pages')[0]['id'], page['id'])
        self.assertEqual(self.call(asset['preview_url'])[1], library.PNG)

    def test_revoke_is_scoped_and_other_sessions_stop_on_next_request(self):
        another = self.browser()
        self.assertEqual(self.login(another)[0], 200)
        other_session = next(s for s in self.data('/api/security')['sessions'] if not s['current'])
        self.assertEqual(self.call('/api/security/revoke', 'POST', {'session_id': other_session['id']}, client=self.other)[0], 404)
        current_id = next(s['id'] for s in self.data('/api/security')['sessions'] if s['current'])
        self.assertEqual(self.call('/api/security/revoke', 'POST', {'session_id': current_id})[0], 404)
        self.data('/api/security/revoke', method='POST', body={'session_id': other_session['id']})
        self.assertEqual(self.call('/api/me', client=another)[0], 401)
        self.assertEqual(self.login(another)[0], 200)
        self.data('/api/security/revoke', method='POST', body={'session_id': 'others'})
        self.assertEqual(self.call('/api/me', client=another)[0], 401)
        self.assertEqual(self.call('/api/me', client=self.other)[0], 200)

    def test_recovery_codes_are_hashed_single_use_and_account_bound(self):
        codes = self.codes()
        self.assertEqual(len(set(codes)), 8)
        overview = self.data('/api/security')
        self.assertEqual(overview['recovery_remaining'], 8)
        self.assertNotIn('codes', overview)
        with server.connect() as db:
            stored = [row['code_hash'] for row in db.execute('SELECT code_hash FROM recovery_codes')]
        self.assertTrue(all(code not in stored for code in codes))
        stranger = self.browser()
        body = {'email': 'other@example.test', 'code': codes[0], 'new_password': NEW_PASSWORD}
        self.assertEqual(self.call('/api/recover', 'POST', body, client=stranger)[0], 400)
        body['email'] = 'owner@example.test'
        self.data('/api/recover', method='POST', body=body, client=stranger)
        self.assertEqual(self.call('/api/me')[0], 401)
        self.assertEqual(self.call('/api/recover', 'POST', body, client=stranger)[0], 400)
        self.assertEqual(self.login(stranger, NEW_PASSWORD)[0], 200)
        self.assertEqual(self.data('/api/security', client=stranger)['recovery_remaining'], 7)
        # Remaining codes survive a reset, but replacing the set revokes all old codes.
        self.data('/api/security/recovery-codes', method='POST', body={'current_password': NEW_PASSWORD}, client=stranger)
        body['code'] = codes[1]
        self.assertEqual(self.call('/api/recover', 'POST', body)[0], 400)
        self.assertEqual(self.call('/api/me', client=self.other)[0], 200)

    def test_failed_attempts_persist_and_expire_without_permanent_lockout(self):
        stranger = self.browser()
        for _ in range(5):
            self.assertEqual(self.login(stranger, 'wrong')[0], 401)
        self.assertEqual(self.login(stranger)[0], 429)
        # A different account on the same development machine can still sign in.
        self.assertEqual(self.login(stranger, email='other@example.test')[0], 200)
        with server.connect() as db:
            db.execute('UPDATE security_limits SET reset_at=?', (int(time.time()) - 1,))
        self.assertEqual(self.login(stranger)[0], 200)
        for _ in range(5):
            self.assertEqual(self.call('/api/security/recovery-codes', 'POST', {'current_password': 'wrong'})[0], 403)
        self.assertEqual(self.call('/api/security/recovery-codes', 'POST', {'current_password': PASSWORD})[0], 429)
        for _ in range(5):
            self.assertEqual(self.call('/api/recover', 'POST', {'email': 'missing@example.test', 'code': 'bad', 'new_password': NEW_PASSWORD})[0], 400)
        self.assertEqual(self.call('/api/recover', 'POST', {'email': 'missing@example.test', 'code': 'bad', 'new_password': NEW_PASSWORD})[0], 429)

    def test_idle_and_absolute_expiration_guest_policy_and_request_validation(self):
        with server.connect() as db:
            db.execute("UPDATE sessions SET last_seen=? WHERE user_id=(SELECT id FROM users WHERE email='owner@example.test')", (int(time.time()) - account_security.IDLE_SECONDS - 1,))
        self.assertEqual(self.call('/api/me')[0], 401)
        self.assertEqual(self.login(self.client)[0], 200)
        with server.connect() as db:
            db.execute("UPDATE sessions SET expires_at=? WHERE user_id=(SELECT id FROM users WHERE email='owner@example.test')", (int(time.time()) - 1,))
        self.assertEqual(self.call('/api/security')[0], 401)
        self.assertEqual(self.call('/api/login', 'POST', {'email': [], 'password': {}})[0], 400)
        self.assertEqual(self.call('/api/login', 'POST', b'x' * 17000)[0], 400)
        self.assertEqual(self.call('/api/login', 'POST', {'email': 'owner@example.test', 'password': PASSWORD}, headers={'Origin': 'https://evil.example'})[0], 403)
        self.assertEqual(self.call('/api/login', 'POST', {'email': 'owner@example.test', 'password': PASSWORD}, headers={'Sec-Fetch-Site': 'cross-site'})[0], 403)
        guest = self.browser()
        self.data('/api/guest', method='POST', body={}, client=guest)
        self.assertEqual(self.call('/api/security', client=guest)[0], 403)
        self.assertEqual(self.call('/api/register', 'POST', {'email': 'new@example.test', 'password': 'short'}, client=guest)[0], 400)

    def test_viewer_can_manage_own_security_without_company_write_permission(self):
        invitation = self.data('/api/team/invitations', method='POST', body={'email': 'other@example.test', 'role': 'viewer'})
        self.data('/api/workspaces/accept', method='POST', body={'token': invitation['token']}, client=self.other)
        selected = self.data('/api/me', client=self.other)['workspace']['id']
        self.assertEqual(self.call('/api/pages', 'POST', {'title': 'No write'}, client=self.other)[0], 403)
        self.data('/api/security/password', method='POST', body={'current_password': PASSWORD, 'new_password': NEW_PASSWORD}, client=self.other)
        self.assertEqual(self.data('/api/me', client=self.other)['workspace']['id'], selected)
        self.assertEqual(self.data('/api/me', client=self.other)['workspace']['role'], 'viewer')
        self.assertEqual(self.data('/api/security')['recovery_remaining'], 0)

    def test_legacy_password_migration_and_active_session_cap(self):
        with server.connect() as db:
            db.execute("UPDATE users SET password_hash=? WHERE email='owner@example.test'", (server.password_hash('old-pass-10'),))
        self.assertEqual(self.login(self.browser(), 'old-pass-10')[0], 200)
        for _ in range(12):
            self.assertEqual(self.login(self.browser(), 'old-pass-10')[0], 200)
        with server.connect() as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM sessions WHERE user_id=(SELECT id FROM users WHERE email='owner@example.test')").fetchone()[0], 10)
            db.execute('ALTER TABLE sessions RENAME TO sessions_new')
            db.execute('CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires_at INTEGER NOT NULL,workspace_id TEXT)')
            db.execute('INSERT INTO sessions SELECT token_hash,user_id,expires_at,workspace_id FROM sessions_new')
            db.execute('DROP TABLE sessions_new')
        server.initialize()
        with server.connect() as db:
            self.assertEqual(db.execute('SELECT COUNT(*) FROM sessions WHERE id IS NOT NULL AND last_seen IS NOT NULL').fetchone()[0], 11)
            self.assertEqual(db.execute('PRAGMA integrity_check').fetchone()[0], 'ok')


if __name__ == '__main__':
    unittest.main()
