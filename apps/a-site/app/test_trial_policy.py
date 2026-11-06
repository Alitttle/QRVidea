import hashlib
import sqlite3
import time
import unittest
from contextlib import closing
from http.cookiejar import CookieJar
from urllib.request import HTTPCookieProcessor, Request, build_opener
from unittest.mock import patch

import account_security
import server
import test_media_library as library
import trial_policy


class TrialPolicyTest(unittest.TestCase):
    setUp = library.LibraryFlowTest.setUp
    tearDown = library.LibraryFlowTest.tearDown
    call = library.LibraryFlowTest.call
    data = library.LibraryFlowTest.data
    register = library.LibraryFlowTest.register

    def guest(self):
        jar = CookieJar()
        client = build_opener(HTTPCookieProcessor(jar))
        self.data('/api/guest', method='POST', body={}, client=client)
        return client, jar, self.data('/api/me', client=client)

    def test_fixed_fourteen_days_cookie_and_no_restart_on_repeat(self):
        client, jar, user = self.guest()
        with server.connect() as db:
            record = db.execute('SELECT * FROM users WHERE id=?', (user['id'],)).fetchone()
            self.assertEqual(record['expires_at'] - record['trial_started_at'], 14 * 86400)
            # A day has passed. Re-entering the trial must not start another fourteen days.
            deadline = int(time.time()) + 13 * 86400
            db.execute('UPDATE users SET expires_at=?,trial_started_at=? WHERE id=?',
                       (deadline, deadline - trial_policy.SECONDS, user['id']))
        self.data('/api/guest', method='POST', body={}, client=client)
        with client.open(Request(self.base + '/api/me')) as response:
            cookie = response.headers['Set-Cookie']
            self.assertIn('HttpOnly', cookie)
            self.assertIn('SameSite=Strict', cookie)
            remaining = int(cookie.split('Max-Age=')[1].split(';')[0])
            self.assertAlmostEqual(remaining, 13 * 86400, delta=3)
        current = self.data('/api/me', client=client)
        self.assertEqual((current['id'], current['expires_at']), (user['id'], deadline))
        self.assertAlmostEqual(next(iter(jar)).expires, deadline, delta=3)
        server.initialize()
        self.assertEqual(self.data('/api/me', client=client)['expires_at'], deadline)

    def test_guest_survives_idle_cleanup_but_registered_idle_still_expires(self):
        client, _, user = self.guest()
        old = int(time.time()) - account_security.IDLE_SECONDS - 30
        with server.connect() as db:
            db.execute('UPDATE sessions SET last_seen=?', (old,))
        # Creating another session also runs the global session cleanup.
        self.register('cleanup@example.test', build_opener(HTTPCookieProcessor(CookieJar())))
        self.assertEqual(self.call('/api/me', client=self.client)[0], 401)
        self.assertEqual(self.data('/api/me', client=client)['id'], user['id'])

    def test_exact_deadline_blocks_admin_qr_and_media_and_upgrade_keeps_content(self):
        client, jar, user = self.guest()
        page = self.data('/api/pages', method='POST', body={'title': 'Trial'}, client=client)
        asset = self.data('/api/pages/' + page['id'] + '/assets', method='POST',
                          body=library.PNG, headers={'Content-Type': 'image/png', 'X-File-Name': 'trial.png'}, client=client)
        self.data('/api/pages/' + page['id'] + '/publish', method='POST', body={}, client=client)
        self.assertEqual(self.call('/q/' + page['slug'])[0], 200)
        token = next(iter(jar)).value
        boundary = int(time.time())
        with server.connect() as db:
            db.execute('UPDATE users SET expires_at=? WHERE id=?', (boundary, user['id']))
        with patch('server.time.time', return_value=boundary):
            self.assertEqual(self.call('/api/me', client=client)[0], 401)
            self.assertEqual(self.call('/q/' + page['slug'])[0], 410)
            self.assertEqual(self.call('/api/media/' + asset['id'])[0], 404)
            self.assertEqual(self.call('/api/pages/' + page['id'] + '/qr.png', client=client)[0], 401)
        server.initialize()
        with server.connect() as db:
            self.assertEqual(db.execute('SELECT expires_at FROM users WHERE id=?', (user['id'],)).fetchone()[0], boundary)
            db.execute('UPDATE users SET expires_at=? WHERE id=?', (boundary + 86400, user['id']))
        self.register('upgrade@example.test', client)
        upgraded = self.data('/api/me', client=client)
        self.assertEqual((upgraded['id'], upgraded['kind'], upgraded['expires_at']), (user['id'], 'registered', None))
        self.assertEqual(self.call('/q/' + page['slug'])[0], 200)
        self.assertEqual(self.data('/api/pages', client=client)[0]['slug'], page['slug'])
        # Upgrade revokes the old anonymous cookie.
        with server.connect() as db:
            self.assertIsNone(db.execute('SELECT 1 FROM sessions WHERE token_hash=?', (hashlib.sha256(token.encode()).hexdigest(),)).fetchone())

    def test_legacy_migration_uses_original_start_and_is_idempotent(self):
        now = int(time.time())
        for identity, age in (('old-active', 2 * 86400), ('old-expired', 15 * 86400)):
            started = now - age
            with server.connect() as db:
                db.execute("INSERT INTO users(id,kind,expires_at,created_at) VALUES(?,'guest',?,datetime(?,'unixepoch'))",
                           (identity, started + 3600, started))
                db.execute('INSERT INTO sessions(token_hash,user_id,expires_at,id,created_at,last_seen) VALUES(?,?,?,?,?,?)',
                           (identity, identity, started + 3600, identity, started, started))
        server.initialize()
        with server.connect() as db:
            registered_before = [tuple(row) for row in db.execute("SELECT id,expires_at FROM users WHERE kind='registered'")]
            for identity, age in (('old-active', 2 * 86400), ('old-expired', 15 * 86400)):
                row = db.execute('SELECT trial_started_at,expires_at FROM users WHERE id=?', (identity,)).fetchone()
                self.assertEqual(tuple(row), (now - age, now - age + 14 * 86400))
                self.assertEqual(db.execute('SELECT expires_at FROM sessions WHERE user_id=?', (identity,)).fetchone()[0], row['expires_at'])
        server.initialize()
        with server.connect() as db:
            self.assertEqual(db.execute("SELECT expires_at FROM users WHERE id='old-active'").fetchone()[0], now + 12 * 86400)
            self.assertEqual([tuple(row) for row in db.execute("SELECT id,expires_at FROM users WHERE kind='registered'")], registered_before)

    def test_missing_anonymous_cookie_cannot_recover_previous_identity(self):
        _, _, first = self.guest()
        _, _, second = self.guest()
        self.assertNotEqual(first['id'], second['id'])

    def test_old_schema_is_backed_up_before_migration(self):
        previous_db = server.DB
        server.DB = server.DATA / 'legacy.db'
        started = int(time.time()) - 86400
        try:
            with closing(sqlite3.connect(server.DB)) as db, db:
                db.execute('CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT UNIQUE,password_hash TEXT,kind TEXT NOT NULL,expires_at INTEGER,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)')
                db.execute("INSERT INTO users(id,kind,expires_at,created_at) VALUES('legacy','guest',?,datetime(?,'unixepoch'))",
                           (started + 3600, started))
            server.initialize()
            with closing(sqlite3.connect(str(server.DB) + '.before-trial-14days')) as backup:
                self.assertNotIn('trial_started_at', {row[1] for row in backup.execute('PRAGMA table_info(users)')})
                self.assertEqual(backup.execute('SELECT expires_at FROM users').fetchone()[0], started + 3600)
            with server.connect() as db:
                self.assertEqual(db.execute('SELECT expires_at FROM users').fetchone()[0], started + 14 * 86400)
        finally:
            server.DB = previous_db


if __name__ == '__main__':
    unittest.main()
