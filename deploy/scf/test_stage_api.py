import copy
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

spec = importlib.util.spec_from_file_location('stage_api', str(Path(__file__).with_name('stage-api.py')))
stage_api = importlib.util.module_from_spec(spec)
spec.loader.exec_module(stage_api)


class StageTests(unittest.TestCase):
    def test_only_api_changes_and_dollar_values_are_literal(self):
        source = {'services': {'api': {'image': 'old', 'environment': {'OLD': 'value'},
            'env_file': ['old.env'], 'volumes': ['logs:/data']}, 'front': {'image': 'untouched'}}}
        snapshot = copy.deepcopy(source)
        changed = stage_api.api_config(source, 'new', {'SECRET': 'a$b', 'VERSION': '$LATEST'})
        self.assertEqual(source, snapshot)
        self.assertEqual(changed['services']['front'], source['services']['front'])
        self.assertEqual(changed['services']['api']['environment']['SECRET'], 'a$$b')
        self.assertEqual(changed['services']['api']['environment']['VERSION'], '$$LATEST')
        self.assertEqual(changed['services']['api']['volumes'], ['logs:/data'])
        self.assertNotIn('env_file', changed['services']['api'])

    def test_checksum_rejects_changed_payload(self):
        with tempfile.TemporaryDirectory() as directory, mock.patch.object(stage_api, 'INCOMING', Path(directory)):
            root = Path(directory)
            (root / 'payload').write_bytes(b'original')
            (root / 'SHA256SUMS').write_text(hashlib.sha256(b'original').hexdigest() + '  payload\n')
            stage_api.verify_upload()
            (root / 'payload').write_bytes(b'modified')
            with self.assertRaises(RuntimeError):
                stage_api.verify_upload()

    def test_checksum_rejects_parent_paths(self):
        with tempfile.TemporaryDirectory() as directory, mock.patch.object(stage_api, 'INCOMING', Path(directory)):
            (Path(directory) / 'SHA256SUMS').write_text('0  ../outside\n')
            with self.assertRaises(RuntimeError):
                stage_api.verify_upload()

    def baseline(self):
        return {'api': {'Id': 'api-old', 'Image': stage_api.EXPECTED_API, 'State': {'Running': True},
            'Config': {'Env': ['JWT_SECRET=test-only', 'VOD_ENCODER_BACKEND=legacy']}},
            'front': {'Id': 'front-stable', 'State': {'Running': True}}}

    def test_refuses_changed_api_or_running_workers(self):
        for change in ('image', 'worker'):
            with tempfile.TemporaryDirectory() as directory, mock.patch.object(stage_api, 'verify_upload'), \
                    mock.patch.object(stage_api, 'TARGET', Path(directory) / 'release'):
                baseline = self.baseline()
                if change == 'image':
                    baseline['api']['Image'] = 'unexpected'
                else:
                    baseline['encoder-worker'] = {'State': {'Running': True}}
                helpers = mock.Mock()
                helpers.inspect_project.return_value = baseline
                with self.assertRaises(RuntimeError):
                    stage_api.stage(helpers)
                helpers.assemble_runtime_artifacts.assert_not_called()
                helpers.compose.assert_not_called()

    def exercise_stage(self, callback=401, replace_front=False, preserve=False):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            baseline = self.baseline()
            if preserve:
                baseline['api']['Config']['Env'].append('SCF_CALLBACK_SECRET=' + 'a' * 64)
            after = copy.deepcopy(baseline)
            after['api']['Image'] = 'new-image'
            if replace_front:
                after['front']['Id'] = 'unexpected-front'
            config = root / 'active.json'
            config.write_text(json.dumps({'services': {'api': {'image': 'old'}}}))
            helpers = mock.Mock()
            helpers.inspect_project.side_effect = [baseline, after]
            helpers.assemble_runtime_artifacts.return_value = [{'service': 'api', 'assembled_id': 'new-image'}]
            with mock.patch.object(stage_api, 'verify_upload'), mock.patch.object(stage_api, 'ACTIVE', config), \
                    mock.patch.object(stage_api, 'TARGET', root / 'release'), \
                    mock.patch.object(stage_api, 'callback_status', return_value=callback), \
                    mock.patch.object(stage_api, 'rollback') as rollback:
                if callback != 401 or replace_front:
                    with self.assertRaises(RuntimeError):
                        stage_api.stage(helpers)
                    rollback.assert_called_once_with(helpers)
                else:
                    stage_api.stage(helpers, preserve_callback_secret=preserve)
                    rollback.assert_not_called()
                    state = helpers.write_json.call_args[0][1]
                    self.assertEqual(state['status'], 'API_STAGED')
                    self.assertFalse(state['scf_enabled'])
                    api_env = next(call[0][1] for call in helpers.write_json.call_args_list
                        if call[0][0].name == 'api-environment.private.json')
                    self.assertEqual(api_env['JWT_SECRET'], 'test-only')
                    self.assertEqual(api_env['VOD_ENCODER_BACKEND'], 'legacy')
                    self.assertEqual(len(api_env['SCF_CALLBACK_SECRET']), 64)
                    if preserve:
                        self.assertEqual(api_env['SCF_CALLBACK_SECRET'], 'a' * 64)

    def test_pull_migration_preserves_existing_secret(self):
        self.exercise_stage(preserve=True)

    def test_pull_migration_refuses_missing_secret_before_build(self):
        with tempfile.TemporaryDirectory() as directory, mock.patch.object(stage_api, 'verify_upload'), \
                mock.patch.object(stage_api, 'TARGET', Path(directory) / 'release'):
            helpers = mock.Mock()
            helpers.inspect_project.return_value = self.baseline()
            with self.assertRaises(RuntimeError):
                stage_api.stage(helpers, preserve_callback_secret=True)
            helpers.assemble_runtime_artifacts.assert_not_called()
            helpers.compose.assert_not_called()

    def test_stage_keeps_encoding_legacy(self):
        self.exercise_stage()

    def test_bad_callback_causes_rollback(self):
        self.exercise_stage(callback=404)

    def test_unexpected_other_service_change_causes_rollback(self):
        self.exercise_stage(replace_front=True)


if __name__ == '__main__':
    unittest.main()
