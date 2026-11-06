import json
import sys
import tempfile
import threading
import time
import unittest
from http.cookiejar import CookieJar
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import HTTPCookieProcessor, Request, build_opener

sys.path.insert(0, str(Path(__file__).resolve().parent))
import server


class ProductFlowTest(unittest.TestCase):
    def test_publish_maintains_qr_target_and_snapshot(self):
        with tempfile.TemporaryDirectory() as folder:
            server.DATA = Path(folder)
            server.DB = server.DATA / "test.db"
            server.initialize()
            with server.connect() as db:
                db.execute("INSERT INTO pages(id,slug,title,description) VALUES('legacy','legacy','Earlier local page','')")
            httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
            thread = threading.Thread(target=httpd.serve_forever, daemon=True)
            thread.start()
            base = f"http://127.0.0.1:{httpd.server_port}"
            client = build_opener(HTTPCookieProcessor(CookieJar()))

            def call(path, method="GET", body=None, headers=None, opener=client):
                request = Request(base + path, data=body, method=method, headers=headers or {})
                try:
                    with opener.open(request) as response:
                        return response.status, response.read()
                except HTTPError as error:
                    return error.code, error.read()

            try:
                self.assertEqual(call("/api/pages")[0], 401)
                self.assertEqual(call("/api/guest", "POST", b"{}")[0], 200)
                guest = json.loads(call("/api/me")[1])
                self.assertEqual(guest["kind"], "guest")
                self.assertAlmostEqual(guest["expires_at"] - time.time(), 14 * 24 * 60 * 60, delta=5)
                self.assertEqual(json.loads(call("/api/pages")[1]), [])
                translations = {"en": {"title": "Test video", "description": "First version"}, "zh-CN": {"title": "测试视频", "description": "第一版"}}
                status, raw = call("/api/pages", "POST", json.dumps({"title": "Video de prueba", "description": "Primera versión", "translations": translations}).encode())
                self.assertEqual(status, 201)
                page = json.loads(raw)
                page_id = page["id"]
                slug = page["slug"]
                self.assertEqual(call("/api/pages", "POST", json.dumps({"title": "Second page"}).encode())[0], 403)
                self.assertEqual(call(f"/q/{slug}")[0], 404)
                large = b"\x89PNG\r\n\x1a\n" + b"x" * (10 * 1024 * 1024)
                self.assertEqual(call(f"/api/pages/{page_id}/assets", "POST", large, {"Content-Type": "image/png", "X-File-Name": "large.png"})[0], 201)
                status, raw = call(f"/api/pages/{page_id}/assets", "POST", b"\x89PNG\r\n\x1a\nimage", {"Content-Type": "image/png", "X-File-Name": "imagen.png"})
                self.assertEqual(status, 201)
                asset_id = json.loads(raw)["id"]
                self.assertEqual(call(f"/api/pages/{page_id}/assets", "POST", b"\x89PNG\r\n\x1a\nsecond", {"Content-Type": "image/png", "X-File-Name": "second.png"})[0], 201)
                self.assertEqual(call(f"/api/media/{asset_id}")[0], 404)
                self.assertEqual(call(f"/api/pages/{page_id}/publish", "POST", b"{}")[0], 200)
                self.assertIn(b"Video de prueba", call(f"/q/{slug}")[1])
                self.assertIn("Test video".encode(), call(f"/q/{slug}")[1])
                self.assertIn("测试视频".encode(), call(f"/q/{slug}")[1])
                self.assertEqual(call(f"/api/media/{asset_id}")[0], 200)
                png = call(f"/api/pages/{page_id}/qr.png")[1]
                svg = call(f"/api/pages/{page_id}/qr.svg")[1]
                self.assertTrue(png.startswith(b"\x89PNG\r\n\x1a\n"))
                self.assertIn(b"<svg", svg)
                self.assertIn(b"<svg", call(f"/api/pages/{page_id}/qr-preview.svg")[1])
                self.assertEqual(call(f"/api/pages/{page_id}", "PUT", json.dumps({"title": "Nueva versión", "description": "Editada", "translations": {"en": {"title": "New version"}}}).encode())[0], 200)
                self.assertIn(b"Video de prueba", call(f"/q/{slug}")[1])
                self.assertIn(b"Test video", call(f"/q/{slug}")[1])
                self.assertEqual(call(f"/api/pages/{page_id}/publish", "POST", b"{}")[0], 200)
                self.assertIn(b"Nueva versi", call(f"/q/{slug}")[1])
                self.assertIn(b"New version", call(f"/q/{slug}")[1])
                self.assertEqual(call(f"/api/pages/{page_id}/qr.png")[1], png)
                other = build_opener(HTTPCookieProcessor(CookieJar()))
                self.assertEqual(call(f"/api/pages/{page_id}/qr.png", opener=other)[0], 401)
                with server.connect() as db:
                    db.execute("UPDATE users SET expires_at=? WHERE id=?", (int(time.time()) - 1, guest["id"]))
                self.assertEqual(call(f"/q/{slug}")[0], 410)
                self.assertEqual(call(f"/api/media/{asset_id}")[0], 404)
                self.assertEqual(call("/api/pages")[0], 401)
                with server.connect() as db:
                    db.execute("UPDATE users SET expires_at=? WHERE id=?", (guest["expires_at"], guest["id"]))
                self.assertEqual(call("/api/register", "POST", json.dumps({"email": "team@example.com", "password": "correct-horse-123"}).encode())[0], 201)
                self.assertEqual(json.loads(call("/api/me")[1])["kind"], "registered")
                self.assertEqual(len(json.loads(call("/api/pages")[1])), 2)
                self.assertEqual(call("/api/register", "POST", json.dumps({"email": "other@example.com", "password": "correct-horse-456"}).encode(), opener=other)[0], 201)
                self.assertEqual(json.loads(call("/api/pages", opener=other)[1]), [])
                self.assertEqual(call(f"/api/pages/{page_id}/qr.png", opener=other)[0], 404)
                self.assertEqual(call(f"/api/pages/{page_id}/pause", "POST", b"{}")[0], 200)
                self.assertEqual(call(f"/q/{slug}")[0], 410)
                self.assertEqual(call(f"/api/pages/{page_id}/resume", "POST", b"{}")[0], 200)
                self.assertEqual(call(f"/q/{slug}")[0], 200)
                self.assertEqual(call("/api/logout", "POST", b"{}")[0], 200)
                self.assertEqual(call("/api/me")[0], 401)
                self.assertEqual(call("/api/login", "POST", json.dumps({"email": "team@example.com", "password": "correct-horse-123"}).encode())[0], 200)
                self.assertEqual(len(json.loads(call("/api/pages")[1])), 2)
            finally:
                httpd.shutdown()
                httpd.server_close()
                thread.join()


if __name__ == "__main__":
    unittest.main()
