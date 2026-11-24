import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

spec = importlib.util.spec_from_file_location('activation', str(Path(__file__).with_name('activate-pull.py')))
activation = importlib.util.module_from_spec(spec)
spec.loader.exec_module(activation)


class ActivationTests(unittest.TestCase):
    def test_preserves_existing_credentials_and_only_selects_pull(self):
        env = {'VOD_ENCODER_BACKEND': 'legacy', 'SCF_CALLBACK_SECRET': 'a' * 64, 'JWT_SECRET': 'fixture'}
        result = activation.enabled_environment(env, 'a' * 64)
        self.assertEqual(result['JWT_SECRET'], 'fixture')
        self.assertEqual(result['SCF_CALLBACK_SECRET'], env['SCF_CALLBACK_SECRET'])
        self.assertEqual(result['VOD_ENCODER_BACKEND'], 'scf')
        self.assertEqual(result['SCF_DISPATCH_MODE'], 'pull')
        self.assertEqual(result['SCF_MAX_CONCURRENT'], '1')
        self.assertEqual(env['VOD_ENCODER_BACKEND'], 'legacy')
        self.assertNotIn('SCF_SECRET_KEY', result)

    def test_changed_secret_or_backend_fails_closed(self):
        for env in ({}, {'VOD_ENCODER_BACKEND': 'scf', 'SCF_CALLBACK_SECRET': 'a' * 64},
                    {'SCF_CALLBACK_SECRET': 'b' * 64}):
            with self.assertRaises(RuntimeError):
                activation.enabled_environment(env, 'a' * 64)

    def exercise(self, status=401, changed_image=False):
        with tempfile.TemporaryDirectory() as directory, mock.patch.object(activation, 'TARGET', Path(directory)):
            root = Path(directory)
            for name, data in {'state.json': {'status': 'API_STAGED', 'scf_enabled': False, 'image_id': 'image'},
                    'api-environment.private.json': {'SCF_CALLBACK_SECRET': 'a' * 64},
                    'compose.release.json': {'services': {'api': {'image': 'image'}}}}.items():
                (root / name).write_text(json.dumps(data))
            current = {'api': {'Image': 'image', 'State': {'Running': True}, 'Config': {'Env':
                ['VOD_ENCODER_BACKEND=legacy', 'SCF_CALLBACK_SECRET=' + 'a' * 64]}}, 'front': {'Id': 'stable'}}
            helpers, stage, pull = mock.Mock(), mock.Mock(), mock.Mock()
            after = dict(current, api=dict(current['api'], Image='wrong' if changed_image else 'image'))
            helpers.inspect_project.side_effect = [current, after]
            stage.callback_status.return_value = status
            pull.pull_status.return_value = 401
            with mock.patch.object(activation, 'restore') as restore:
                if status != 401 or changed_image:
                    with self.assertRaises(RuntimeError):
                        activation.enable(helpers, stage, pull)
                    restore.assert_called_once_with(helpers)
                else:
                    activation.enable(helpers, stage, pull)
                    restore.assert_not_called()
                    self.assertEqual(helpers.write_json.call_args[0][1]['status'], 'SCF_PULL_ENABLED')

    def test_healthy_api_switch(self):
        self.exercise()

    def test_bad_auth_probe_restores_previous_configuration(self):
        self.exercise(status=200)

    def test_unexpected_image_change_restores_previous_configuration(self):
        self.exercise(changed_image=True)


if __name__ == '__main__':
    unittest.main()
