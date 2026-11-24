import copy
import unittest
import tempfile
from pathlib import Path
import io
import tarfile
import http.client
from unittest.mock import MagicMock, patch

from deploy import patch_nginx, resolve_paths, policy_restore_command, extract_artifacts, runtime_config_differences, http_status, wait_http


class ReleaseConfigTests(unittest.TestCase):
    def test_startup_connection_reset_retries_until_service_is_ready(self):
        response = MagicMock()
        response.__enter__.return_value.status = 200
        with patch("deploy.urllib.request.urlopen", side_effect=[ConnectionResetError(), response]) as opened:
            with patch("deploy.time.sleep"):
                wait_http("http://127.0.0.1:43190/healthz")
        self.assertEqual(opened.call_count, 2)

    def test_transient_http_disconnect_is_unready_and_permanent_failure_times_out(self):
        for error in (http.client.RemoteDisconnected(), TimeoutError(), ConnectionRefusedError()):
            with patch("deploy.urllib.request.urlopen", side_effect=error):
                self.assertEqual(http_status("http://127.0.0.1:43190/healthz"), 0)
        with patch("deploy.http_status", return_value=0), patch("deploy.time.monotonic", side_effect=[0, 1, 3]), patch("deploy.time.sleep"):
            with self.assertRaises(RuntimeError):
                wait_http("http://127.0.0.1:43190/healthz", seconds=2)

    def test_runtime_comparison_accepts_only_equivalent_docker_serialization(self):
        expected = {"Cmd": None, "Entrypoint": ["node", "app.js"], "User": "",
                    "Volumes": None, "Healthcheck": None,
                    "Env": ["NODE_ENV=production", "NODE_VERSION=24.22.2"]}
        actual = {"Cmd": [], "Entrypoint": ["node", "app.js"], "User": None,
                  "Volumes": {}, "Healthcheck": {},
                  "Env": ["NODE_VERSION=24.22.2", "NODE_ENV=production"]}
        self.assertEqual(runtime_config_differences(actual, expected), [])
        actual["Entrypoint"] = ["sh"]
        actual["Env"] = ["NODE_VERSION=24.22.3", "NODE_ENV=production"]
        self.assertEqual(set(runtime_config_differences(actual, expected)), {"Entrypoint", "Env"})
        self.assertEqual(runtime_config_differences({"Volumes": {"/data": {}}}, {"Volumes": None}), ["Volumes"])

    def test_artifact_archive_accepts_root_directory_and_rejects_escape_and_links(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            archive = root / "payload.tar"
            with tarfile.open(archive, "w") as tar:
                parent = tarfile.TarInfo("patches")
                parent.type = tarfile.DIRTYPE
                parent.mode = 0o755
                tar.addfile(parent)
                file = tarfile.TarInfo("patches/api/Dockerfile")
                file.size = 4
                tar.addfile(file, io.BytesIO(b"test"))
            extract_artifacts(archive, root / "valid")
            self.assertEqual((root / "valid/patches/api/Dockerfile").read_bytes(), b"test")
            for name, kind in [("patches/../../escape", tarfile.REGTYPE), ("patches/link", tarfile.SYMTYPE)]:
                with tarfile.open(archive, "w") as tar:
                    member = tarfile.TarInfo(name)
                    member.type = kind
                    tar.addfile(member)
                with self.assertRaises(RuntimeError):
                    extract_artifacts(archive, root / "invalid")

    def test_private_and_custom_bucket_policies_use_correct_restore_commands(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for bucket in ("vod-upload", "vod-mp4"):
                (root / (bucket + ".json")).write_text("{}")
            (root / "vod-material.json").write_text('{"Version":"2012-10-17","Statement":[]}')
            command = policy_restore_command(root)
            self.assertIn("set none live/vod-upload", command)
            self.assertIn("set none live/vod-mp4", command)
            self.assertIn("set-json /backup/vod-material.json live/vod-material", command)
            (root / "vod-material.json").write_text('{"Version":"unexpected"}')
            with self.assertRaises(ValueError):
                policy_restore_command(root)

    def test_storage_patch_is_scoped_and_hls_drops_inbound_secret(self):
        original = """server {
    location ^~ /hls/ {
        proxy_pass http://127.0.0.1:43190/;
    }
    location ~ ^/(vod-upload|vod-mp4|vod-material)(/|$) {
        return 403;
    }
    location / { proxy_pass http://127.0.0.1:43165; }
}
"""
        block = "    location ~ ^/(vod-upload|vod-mp4|vod-material)(/|$) {\n        proxy_pass http://127.0.0.1:43900;\n    }"
        result = patch_nginx(original, block)
        self.assertIn('proxy_set_header X-QRVeo-Media-Internal "";', result)
        self.assertIn("proxy_pass http://127.0.0.1:43900;", result)
        self.assertIn("location / { proxy_pass http://127.0.0.1:43165; }", result)
        with self.assertRaises(ValueError):
            patch_nginx(result, block)

    def test_unexpected_gateway_config_aborts(self):
        with self.assertRaises(ValueError):
            patch_nginx("server { location / { return 200; } }", "")

    def test_new_release_preserves_original_data_and_license_paths(self):
        original = {"services": {"api": {"env_file": [".app.env"], "volumes": [
            "./license/license.json:/etc/vod-private/license.json:ro,Z", "api-logs:/data/logs"]},
            "site": {"volumes": ["site-data:/data"]}}, "volumes": {"site-data": {}, "api-logs": {}}}
        result = resolve_paths(copy.deepcopy(original))
        self.assertEqual(result["name"], "qrvidea_monorepo")
        self.assertEqual(result["services"]["site"]["volumes"], ["site-data:/data"])
        self.assertEqual(result["services"]["api"]["env_file"], ["/home/videaadmin/apps/qrvidea/releases/github-d2cfaa5-r1/.app.env"])
        self.assertTrue(result["services"]["api"]["volumes"][0].endswith("github-d2cfaa5-r1/license/license.json:/etc/vod-private/license.json:ro,Z"))
        self.assertEqual(result["volumes"], original["volumes"])


if __name__ == "__main__":
    unittest.main()
