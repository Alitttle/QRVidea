import importlib.util
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock


spec = importlib.util.spec_from_file_location('verification', Path(__file__).with_name('add-verification.py'))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class VerificationTests(unittest.TestCase):
    def test_preserves_every_existing_byte(self):
        for newline in (b'\n', b'\r\n'):
            page = b'<!doctype html>' + newline + b'<head><meta charset="utf-8"><title>QRVidea</title></head><body>Hola</body>'
            updated = module.add_tag(page)
            self.assertEqual(updated.replace(newline + module.TAG, b'', 1), page)
            self.assertLess(updated.index(b'charset'), updated.index(module.TAG))
            self.assertLess(updated.index(module.TAG), updated.index(b'</head>'))

    def test_idempotent(self):
        updated = module.add_tag(b'<head></head><body></body>')
        self.assertEqual(module.add_tag(updated), updated)

    def test_conflicting_tag_refused(self):
        with self.assertRaises(ValueError):
            module.add_tag(b'<head><meta name="google-site-verification" content="other"></head>')

    def test_bad_structure_refused(self):
        for page in (b'<body>only</body>', b'<head></head><head></head>'):
            with self.assertRaises(ValueError):
                module.add_tag(page)

    def test_http_probe_uses_working_header_and_direct_connection(self):
        opener = mock.MagicMock()
        response = opener.open.return_value.__enter__.return_value
        response.status = 200
        response.read.return_value = b'<head></head>'
        with mock.patch.object(module.urllib.request, 'build_opener', return_value=opener) as build:
            self.assertEqual(module.fetch_page('https://videa.qrveo.com/'), b'<head></head>')
        handler = build.call_args[0][0]
        self.assertEqual(handler.proxies, {})
        request = opener.open.call_args[0][0]
        self.assertEqual(request.get_header('User-agent'),
                         'Mozilla/5.0 (compatible; QRVidea-Deployment-Check/1.0)')
        self.assertEqual(opener.open.call_args[1]['timeout'], 20)

    def test_failed_public_check_restores_homepage_and_compose(self):
        original = b'<head><meta charset="utf-8"></head><body>keep content</body>'
        live_copies = []
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder).resolve()
            release = base / 'releases/r1'
            release.mkdir(parents=True)
            config_path = release / 'compose.release.json'
            raw = b'{"services":{"site":{"image":"old-site","environment":{"KEEP":"unchanged"}}}}'
            config_path.write_bytes(raw)
            info = {'Mounts': [], 'Image': 'sha256:old', 'Config': {
                'Image': 'old-site', 'Labels': {
                    'com.docker.compose.project.config_files': str(config_path)}}}

            def fake_run(*args, **kwargs):
                if args[1] == 'ps':
                    return b'container1\n'
                if args[1] == 'inspect':
                    return json.dumps([info]).encode()
                if args[1] == 'cp':
                    if args[2].startswith('container1:'):
                        Path(args[3]).write_bytes(original)
                    else:
                        live_copies.append(Path(args[2]).read_bytes())
                    return b''
                if args[1] == 'run':
                    return hashlib.sha256(module.add_tag(original)).hexdigest().encode()
                if args[1] == 'build':
                    self.assertEqual(kwargs['env']['DOCKER_BUILDKIT'], '0')
                    return b''
                raise AssertionError(args)

            with mock.patch.object(module, 'BASE', base), \
                    mock.patch.object(module.os, 'geteuid', return_value=0, create=True), \
                    mock.patch.object(module.os, 'chown', create=True), \
                    mock.patch.object(module, 'run', side_effect=fake_run), \
                    mock.patch.object(module, 'fetch_page', side_effect=[
                        original, original, module.add_tag(original), OSError('offline')]):
                with self.assertRaisesRegex(OSError, 'offline'):
                    module.main()
            self.assertEqual(config_path.read_bytes(), raw)
            self.assertEqual(live_copies, [module.add_tag(original), original])


if __name__ == '__main__':
    unittest.main()
