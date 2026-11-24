import copy
import importlib.util
import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('stage_review', Path(__file__).with_name('stage-review.py'))
stage = importlib.util.module_from_spec(spec)
spec.loader.exec_module(stage)


class ReviewDeploymentTests(unittest.TestCase):
    def test_preserves_all_live_images_and_sensitive_environment_without_rotation(self):
        config = {'services': {'api': {'image': 'old', 'env_file': ['old.env']}, 'admin': {}, 'site': {}}}
        current = {name: {'Image': 'sha256:' + name, 'Config': {'Env': ['SECRET=test$dollar', 'VOD_ENCODER_BACKEND=scf', 'SCF_DISPATCH_MODE=pull']}}
                   for name in config['services']}
        original = copy.deepcopy(config)
        result = stage.pinned_config(config, current, {'api': 'new-api', 'admin': 'new-admin'})
        self.assertEqual(result['services']['site']['image'], 'sha256:site')
        self.assertEqual(result['services']['api']['environment']['SECRET'], 'test$$dollar')
        self.assertEqual(result['services']['api']['environment']['SCF_DISPATCH_MODE'], 'pull')
        self.assertEqual(result['services']['api']['environment']['QRVIDEA_MODERATION_ENABLED'], 'false')
        self.assertNotIn('QRVIDEA_MODERATION_ENABLED', result['services']['admin']['environment'])
        self.assertNotIn('env_file', result['services']['api'])
        self.assertEqual(config, original)

    def test_rollback_keeps_original_environment_including_absent_moderation_flag(self):
        current = {'api': {'Image': 'old', 'Config': {'Env': ['A=B']}}}
        result = stage.pinned_config({'services': {'api': {}}}, current)
        self.assertEqual(result['services']['api']['environment'], {'A': 'B'})

    def test_refuses_mounts_that_would_hide_image_updates(self):
        for path in ['/', '/data', '/data/cuplayer-mexico-server', '/data/cuplayer-mexico-server/dist', '/data/cuplayer-mexico-server/dist/config']:
            with self.assertRaises(RuntimeError):
                stage.not_mounted({'Mounts': [{'Destination': path}]}, '/data/cuplayer-mexico-server/dist')
        stage.not_mounted({'Mounts': [{'Destination': '/data/cuplayer-mexico-server/logs'}]}, '/data/cuplayer-mexico-server/dist')

    def test_archive_rejects_traversal_links_and_wrong_roots(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'payload.tar.gz'
            for name, link in [('dist/../../outside', False), ('/dist/main.js', False), ('other/main.js', False), ('dist/main.js', True)]:
                with tarfile.open(str(path), 'w:gz') as archive:
                    info = tarfile.TarInfo(name)
                    if link:
                        info.type = tarfile.SYMTYPE; info.linkname = '/etc/passwd'
                        archive.addfile(info)
                    else:
                        info.size = 1; archive.addfile(info, io.BytesIO(b'x'))
                with self.assertRaises(RuntimeError): stage.validate_archive(path, 'dist')
            with tarfile.open(str(path), 'w:gz') as archive:
                info = tarfile.TarInfo('dist/main.js'); info.size = 1
                archive.addfile(info, io.BytesIO(b'x'))
            stage.validate_archive(path, 'dist')

    def test_only_target_project_and_explicit_profiles_are_used(self):
        args = stage.compose_args([Path('/safe/config.json')])
        self.assertIn('qrvidea_monorepo', args)
        self.assertEqual(args[-4:], ['--profile', 'maintenance', '--profile', 'encode'])


if __name__ == '__main__':
    unittest.main()
