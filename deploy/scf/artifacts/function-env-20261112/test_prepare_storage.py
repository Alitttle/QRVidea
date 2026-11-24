import importlib.util
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest import mock

spec = importlib.util.spec_from_file_location('prepare_storage', str(Path(__file__).with_name('prepare-storage.py')))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class StorageTests(unittest.TestCase):
    def test_policy_allows_only_source_read_and_result_write(self):
        statements = module.policy()['Statement']
        grants = {(action, resource) for row in statements for action in row['Action'] for resource in row['Resource']}
        self.assertEqual(grants, {('s3:GetObject', 'arn:aws:s3:::vod-upload/*'),
                                  ('s3:PutObject', 'arn:aws:s3:::vod-mp4/*')})
        self.assertTrue(all(row['Effect'] == 'Allow' for row in statements))

    def test_retry_reuses_identity_instead_of_rotating_secret(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            before = module.identity(root)
            self.assertEqual(module.identity(root), before)
            path = root / 'storage-identity.private.json'
            if os.name != 'nt':
                self.assertEqual(path.stat().st_mode & 0o777, 0o600)

    def test_invalid_stored_identity_is_not_overwritten(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            path = root / 'storage-identity.private.json'
            module.private_write(path, '{"accessKey":"unexpected","secretKey":"unexpected"}')
            before = path.read_bytes()
            with self.assertRaises(RuntimeError):
                module.identity(root)
            self.assertEqual(path.read_bytes(), before)

    def test_function_export_uses_api_callback_and_never_root_credentials(self):
        account = {'accessKey': 'dedicated-user', 'secretKey': 'dedicated-secret'}
        api = {'SCF_CALLBACK_SECRET': 'a' * 64, 'RUSTFS_ACCESS_KEY': 'root-user', 'RUSTFS_SECRET_KEY': 'root-secret'}
        exported = module.function_environment(api, account)
        self.assertEqual(exported['QRVIDEA_CALLBACK_SECRET'], api['SCF_CALLBACK_SECRET'])
        self.assertEqual(exported['QRVIDEA_S3_ACCESS_KEY'], 'dedicated-user')
        self.assertEqual(exported['QRVIDEA_S3_SECRET_KEY'], 'dedicated-secret')
        self.assertTrue(all(key.startswith('QRVIDEA_') for key in exported))
        self.assertNotIn('root-user', exported.values())
        self.assertNotIn('root-secret', exported.values())
        example = Path(__file__).parents[2] / 'services/scf-transcoder/scf.env.example'
        if not example.exists():
            example = Path(__file__).with_name('scf.env.example')
        keys = {line.split('=', 1)[0] for line in example.read_text().splitlines() if line and not line.startswith('#')}
        self.assertEqual(set(exported), keys)

    def test_missing_callback_or_changed_buckets_prevents_export(self):
        for api in ({}, {'SCF_CALLBACK_SECRET': 'short'},
                    {'SCF_CALLBACK_SECRET': 'a' * 64, 'RUSTFS_BUCKET_VIDEO': 'other'}):
            with self.assertRaises(RuntimeError):
                module.function_environment(api, {'accessKey': 'user', 'secretKey': 'secret'})

    def test_env_file_rejects_newline_and_nul_injection(self):
        for value in ('secret\nEXTRA=unsafe', 'secret\rEXTRA=unsafe', 'secret\x00'):
            with self.assertRaises(RuntimeError):
                module.env_text({'KEY': value})

    def test_env_file_rejects_values_over_scf_limit(self):
        with self.assertRaises(RuntimeError):
            module.env_text({'KEY': 'x' * 65})

    def test_failed_or_incomplete_probe_never_exports_ready_environment(self):
        for output in (b'FAILED_STAGE=public_put\n', b''):
            with tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                incoming = root / 'incoming'
                incoming.mkdir()
                env = {'SCF_CALLBACK_SECRET': 'a' * 64, 'RUSTFS_ACCESS_KEY': 'root-user', 'RUSTFS_SECRET_KEY': 'root-secret'}
                runner = mock.Mock(return_value=subprocess.CompletedProcess([], 0, output))
                with mock.patch.object(module, 'read_api_environment', return_value=env):
                    with self.assertRaises(RuntimeError):
                        module.prepare(root, incoming, runner)
                self.assertFalse((incoming / 'private').exists())
                self.assertFalse((root / 'storage-receipt.json').exists())
                argv = runner.call_args[0][0]
                self.assertNotIn('root-user', argv)
                self.assertNotIn('root-secret', argv)
                self.assertFalse(any(path.name.startswith('scf-storage-') for path in root.iterdir()))


if __name__ == '__main__':
    unittest.main()
