import hashlib
import importlib.util
from pathlib import Path
import unittest
from unittest import mock

spec = importlib.util.spec_from_file_location('recovery', Path(__file__).with_name('recover-super-admin.py'))
recovery = importlib.util.module_from_spec(spec)
spec.loader.exec_module(recovery)


class RecoveryTests(unittest.TestCase):
    def test_hash_matches_backend_parameters(self):
        salt = '01' * 16
        expected = hashlib.pbkdf2_hmac('sha256', b'TestOnlyExample9', bytes.fromhex(salt), 310000, 32).hex()
        self.assertEqual(recovery.password_hash('TestOnlyExample9', salt), expected)

    def test_conditional_update_preserves_account_and_active_state(self):
        query = recovery.reset_query('admin-id', 'a'*64, 'b'*32, 'c'*64, 'd'*32)
        self.assertIn("WHERE admin_id='admin-id' AND password='", query)
        self.assertIn('AND is_active=1', query)
        self.assertNotIn('INSERT', query)
        self.assertNotIn('SET is_active', query)

    def test_injection_and_unexpected_credential_formats_refused(self):
        for admin_id, old_hash in [("a'; DELETE FROM super_admin;--", 'a'*64), ('admin', 'wrong')]:
            with self.assertRaises(ValueError):
                recovery.reset_query(admin_id, old_hash, 'b'*32, 'c'*64, 'd'*32)

    def test_default_mode_lists_without_resetting(self):
        with mock.patch('sys.argv', ['recover-super-admin.py']), \
                mock.patch.object(recovery.os, 'geteuid', return_value=0, create=True), \
                mock.patch.object(recovery, 'find_container', side_effect=['mysql','api']), \
                mock.patch.object(recovery, 'docker', return_value='cuplayer'), \
                mock.patch.object(recovery, 'sql', return_value='admin\t1\n') as sql, \
                mock.patch.object(recovery.getpass, 'getpass') as password:
            recovery.main()
        self.assertEqual(sql.call_count, 1)
        self.assertTrue(sql.call_args[0][2].startswith('SELECT username,is_active'))
        password.assert_not_called()


if __name__ == '__main__':
    unittest.main()
