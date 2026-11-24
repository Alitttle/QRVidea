import unittest
import account_security


class PasswordPolicyTest(unittest.TestCase):
    def test_boundaries_and_character_classes(self):
        for password in ('Aa123456', 'Aa1' + 'x' * 17, 'Aa1!中文xxxx'):
            self.assertTrue(account_security.valid_password(password), password)
        for password in ('Aa12345', 'Aa1' + 'x' * 18, 'abcdefgh1', 'ABCDEFGH1', 'Abcdefgh'):
            self.assertFalse(account_security.valid_password(password), password)


if __name__ == '__main__':
    unittest.main()
