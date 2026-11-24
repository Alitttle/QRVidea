import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest import mock

spec = importlib.util.spec_from_file_location('stage_pull', str(Path(__file__).with_name('stage-pull.py')))
stage_pull = importlib.util.module_from_spec(spec)
spec.loader.exec_module(stage_pull)


class PullStageTests(unittest.TestCase):
    def test_function_variables_exclude_storage_and_cam_keys(self):
        env = stage_pull.function_environment({'SCF_CALLBACK_SECRET': 'a' * 64,
            'RUSTFS_SECRET_KEY': 'private', 'TENCENT_SECRET_KEY': 'private'})
        self.assertEqual(len(env), 8)
        self.assertEqual(env['QRVIDEA_STORAGE_MODE'], 'presigned')
        self.assertNotIn('private', env.values())

    def test_invalid_secret_fails_closed(self):
        for secret in ('', 'CHANGE_ME', 'A' * 64):
            with self.assertRaises(RuntimeError):
                stage_pull.function_environment({'SCF_CALLBACK_SECRET': secret})

    def test_secret_export_refuses_existing_path(self):
        with tempfile.TemporaryDirectory() as directory, mock.patch.object(stage_pull.os, 'chown', create=True):
            path = Path(directory) / 'function.env'
            stage_pull.write_function_environment(path, {'KEY': 'value'}, 1, 1)
            self.assertEqual(path.read_text(), 'KEY=value\n')
            with self.assertRaises(FileExistsError):
                stage_pull.write_function_environment(path, {'KEY': 'replacement'}, 1, 1)
            self.assertEqual(path.read_text(), 'KEY=value\n')


if __name__ == '__main__':
    unittest.main()
