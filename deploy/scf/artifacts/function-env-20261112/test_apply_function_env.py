import importlib.util
import base64
from pathlib import Path
import tempfile
import unittest
from unittest import mock


spec = importlib.util.spec_from_file_location(
    'apply_function_env', str(Path(__file__).with_name('apply-function-env.py'))
)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class ApplyFunctionEnvTests(unittest.TestCase):
    def test_loads_exact_allowed_variables(self):
        values = {key: 'value-' + str(index) for index, key in enumerate(module.REQUIRED_KEYS)}
        text = ''.join('{}={}\n'.format(key, values[key]) for key in sorted(values))
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'function.env'
            path.write_text(text)
            self.assertEqual(module.load_env(path), values)

    def test_rejects_reserved_or_unknown_variables(self):
        cases = (
            'SCF_S3_ENDPOINT=https://example.test\n',
            'QRVIDEA_S3_ENDPOINT=CHANGE_ME\n',
            'QRVIDEA_S3_ENDPOINT=https://example.test\nUNKNOWN=value\n',
            'QRVIDEA_S3_ENDPOINT={}\n'.format('x' * 65),
        )
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'function.env'
            for text in cases:
                path.write_text(text)
                with self.assertRaises(RuntimeError):
                    module.load_env(path)

    def test_dry_run_reads_function_without_update(self):
        values = {key: 'value-' + str(index) for index, key in enumerate(module.REQUIRED_KEYS)}
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'function.env'
            path.write_text(''.join('{}={}\n'.format(key, values[key]) for key in sorted(values)))
            credentials = {'secret_id': 'AKIDtest', 'secret_key': 'secret', 'token': None}
            with mock.patch.object(module, 'get_function', return_value={'Environment': {'Variables': []}}) as get:
                with mock.patch('sys.argv', ['apply-function-env.py', str(path), '--dry-run']):
                    with mock.patch.object(
                        module, 'credentials_from_environment', return_value=credentials
                    ):
                        module.main()
                get.assert_called_once()

    def test_apply_merges_existing_variables_and_verifies_values(self):
        values = {key: 'new-value' for key in module.REQUIRED_KEYS}
        function = {'Environment': {'Variables': [{'Key': 'EXISTING', 'Value': 'kept'}]}}
        credentials = {'secret_id': 'AKIDtest', 'secret_key': 'secret', 'token': None}
        updated = dict(
            (row['Key'], row['Value'])
            for row in function['Environment']['Variables']
        )
        updated.update(values)
        verified = {'Environment': {'Variables': [
            {'Key': key, 'Value': value}
            for key, value in updated.items()
        ]}}
        with mock.patch.object(
            module, 'call', return_value={'RequestId': 'request-1'}
        ) as call:
            with mock.patch.object(module, 'get_function', return_value=verified):
                request_id = module.apply(function, values, credentials)
        self.assertEqual(request_id, 'request-1')
        self.assertEqual(call.call_args[0][0], 'UpdateFunctionConfiguration')
        update_variables = {
            row['Key']: row['Value']
            for row in call.call_args[0][1]['Environment']['Variables']
        }
        self.assertEqual(update_variables['EXISTING'], 'kept')
        self.assertEqual(update_variables['QRVIDEA_S3_ENDPOINT'], 'new-value')

    def test_applies_zip_with_exact_handler_and_base64_payload(self):
        credentials = {'secret_id': 'AKIDtest', 'secret_key': 'secret', 'token': None}
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'function.zip'
            path.write_bytes(b'PK-test-payload')
            with mock.patch.object(
                module, 'call', return_value={'RequestId': 'code-request'}
            ) as call:
                with mock.patch.object(
                    module, 'get_function', return_value={'Handler': 'index.main_handler'}
                ):
                    request_id = module.apply_code(path, credentials)
        self.assertEqual(request_id, 'code-request')
        self.assertEqual(call.call_args[0][0], 'UpdateFunctionCode')
        payload = call.call_args[0][1]
        self.assertEqual(payload['Handler'], 'index.main_handler')
        self.assertEqual(base64.b64decode(payload['ZipFile']), b'PK-test-payload')
        self.assertEqual(payload['Publish'], 'FALSE')

    def test_rejects_non_zip_function_code(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'function.tar'
            path.write_bytes(b'payload')
            with self.assertRaises(RuntimeError):
                module.validate_code(path)


if __name__ == '__main__':
    unittest.main()
