import json
import os
import unittest
from unittest.mock import patch

import account_security
import server
import test_account_security as security


class RegistrationPolicyTest(unittest.TestCase):
    setUp = security.AccountSecurityTest.setUp
    tearDown = security.AccountSecurityTest.tearDown
    call = security.AccountSecurityTest.call
    data = security.AccountSecurityTest.data
    register = security.AccountSecurityTest.register
    browser = security.AccountSecurityTest.browser
    page = security.AccountSecurityTest.page

    def test_new_password_bounds_and_email_errors(self):
        for length in (7, 21):
            code, raw = self.call('/api/register', 'POST', {'email': f'bad-{length}@example.test', 'password': 'a' * length})
            self.assertEqual(code, 400)
            self.assertEqual(json.loads(raw)['code'], 'errorPasswordPolicy')
        code, raw = self.call('/api/register', 'POST', {'email': 'not-an-email', 'password': 'Abcdefg8'})
        self.assertEqual(code, 400)
        self.assertEqual(json.loads(raw)['code'], 'errorTeamEmail')
        for length in (8, 16, 20):
            client = self.browser()
            body = {'email': f'valid-{length}@example.test', 'password': 'a' * length}
            self.assertEqual(self.call('/api/register', 'POST', body, client=client)[0], 201)
            self.assertEqual(self.data('/api/me', client=client)['workspace']['role'], 'owner')
            self.assertEqual(self.call('/api/login', 'POST', body, client=client)[0], 200)
        for length in (7, 21):
            self.assertFalse(account_security.valid_password('a' * length))

    def test_lan_public_url_does_not_block_same_origin_loopback_registration(self):
        port = self.httpd.server_port
        public = f'http://10.20.30.40:{port}'
        with patch.dict(os.environ, {'QRVEO_PUBLIC_BASE_URL': public}):
            for index, host in enumerate((f'127.0.0.1:{port}', f'localhost:{port}', f'10.20.30.40:{port}')):
                body = {'email': f'origin-{index}@example.test', 'password': 'SixteenChars1234'}
                headers = {'Host': host, 'Origin': 'http://' + host, 'Sec-Fetch-Site': 'same-origin'}
                self.assertEqual(self.call('/api/register', 'POST', body, headers=headers, client=self.browser())[0], 201, host)
            for headers in [
                {'Host': f'127.0.0.1:{port}', 'Origin': 'https://evil.example'},
                {'Host': f'127.0.0.1:{port}', 'Origin': f'http://localhost:{port}'},
                {'Host': f'localhost:{port+1}', 'Origin': f'http://localhost:{port+1}'},
                {'Host': 'evil.example', 'Origin': 'http://evil.example'},
                {'Host': f'127.0.0.1:{port}', 'Origin': self.base, 'Sec-Fetch-Site': 'cross-site'},
                {'Host': '[invalid', 'Origin': 'http://evil.example'},
            ]:
                code, raw = self.call('/api/register', 'POST', {'email': 'blocked@example.test', 'password': 'Abcdefg8'}, headers=headers)
                self.assertEqual(code, 403, headers)
                self.assertEqual(json.loads(raw)['code'], 'errorRequestOrigin')

    def test_trial_conversion_keeps_content_and_uses_new_password(self):
        client = self.browser()
        self.data('/api/guest', method='POST', body={}, client=client)
        page = self.data('/api/pages', method='POST', body={'title': 'Trial work'}, client=client)
        body = {'email': 'trial-converted@example.test', 'password': 'Eight123'}
        self.assertEqual(self.call('/api/register', 'POST', body, client=client)[0], 201)
        self.assertEqual(self.data('/api/me', client=client)['kind'], 'registered')
        self.assertIn(page['id'], [p['id'] for p in self.data('/api/pages', client=client)])

    def test_existing_long_password_login_reauthentication_and_rotation(self):
        old = 'Legacy passphrase with more than twenty characters'
        with server.connect() as db:
            db.execute("UPDATE users SET password_hash=? WHERE email='owner@example.test'", (server.password_hash(old),))
        self.assertEqual(self.call('/api/login', 'POST', {'email': 'owner@example.test', 'password': old})[0], 200)
        for new in ('a' * 7, 'a' * 21):
            self.assertEqual(self.call('/api/security/password', 'POST', {'current_password': old, 'new_password': new})[0], 400)
        self.data('/api/security/password', method='POST', body={'current_password': old, 'new_password': 'Newpass8'})
        self.assertEqual(self.call('/api/login', 'POST', {'email': 'owner@example.test', 'password': 'Newpass8'})[0], 200)


if __name__ == '__main__':
    unittest.main()
