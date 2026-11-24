import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('save_credentials', str(Path(__file__).with_name('save-invoke-credentials.py')))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class CredentialTests(unittest.TestCase):
    def test_save_does_not_overwrite_existing_credentials(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            module.save_credentials('AKID' + 'x' * 20, 'fixture-' * 4, root)
            file = root / 'invoke-credentials.private.json'
            content = file.read_bytes()
            with self.assertRaises(RuntimeError):
                module.save_credentials('AKID' + 'y' * 20, 'other-fixture-' * 4, root)
            self.assertEqual(file.read_bytes(), content)
            self.assertNotIn('VOD_ENCODER_BACKEND', json.loads(content))
            self.assertEqual([item.name for item in root.iterdir()], [file.name])

    def test_rejects_blank_short_or_multiline_credentials(self):
        for key in ('', 'short', 'test-secret-with\nnewline'):
            with tempfile.TemporaryDirectory() as directory:
                root = Path(directory)
                with self.assertRaises(ValueError):
                    module.save_credentials('AKID' + 'x' * 20, key, root)
                self.assertEqual(list(root.iterdir()), [])


if __name__ == '__main__':
    unittest.main()
