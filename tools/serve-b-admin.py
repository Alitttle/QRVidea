#!/usr/bin/env python3
"""Serve the local B admin build from this repository."""

from __future__ import annotations

import json
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parents[1]
DIST_DIR = REPO_ROOT / "apps" / "b-admin" / "dist"
PORT = int(os.getenv("QRVEO_B_ADMIN_PORT", "8090"))
PUBLIC_HOST = os.getenv("QRVEO_PUBLIC_HOST", "127.0.0.1")
API_HOST = os.getenv(
    "QRVEO_B_API_URL", f"http://{PUBLIC_HOST}:30015"
)
OFFICIAL_SITE_URL = os.getenv(
    "QRVEO_OFFICIAL_SITE_URL", f"http://{PUBLIC_HOST}:8765"
)
AUTH_COOKIE_DOMAIN = os.getenv("QRVEO_AUTH_COOKIE_DOMAIN", "").strip()
AUTH_COOKIE_SAME_SITE = os.getenv(
    "QRVEO_AUTH_COOKIE_SAMESITE", "Lax"
).strip()
if AUTH_COOKIE_SAME_SITE not in ("Lax", "Strict", "None"):
    AUTH_COOKIE_SAME_SITE = "Lax"

RUNTIME = {
    "apiHost": API_HOST,
    "playerScriptUrl": f"http://{PUBLIC_HOST}:30088/vod-player.min.js",
    "watchDomain": f"http://{PUBLIC_HOST}:30112",
    "adminDomain": f"http://{PUBLIC_HOST}:{PORT}",
    "vodHlsDomain": f"http://{PUBLIC_HOST}:30090",
    "rustfsPublicEndpoint": f"http://{PUBLIC_HOST}:30900",
    "authCookieDomain": AUTH_COOKIE_DOMAIN,
    "authCookieSameSite": AUTH_COOKIE_SAME_SITE,
    "officialSiteUrl": OFFICIAL_SITE_URL,
}


class AdminHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIST_DIR), **kwargs)

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def do_GET(self) -> None:
        path = self.path.split("?", 1)[0]
        if path in ("/", "/index.html"):
            source = (DIST_DIR / "index.html").read_text(encoding="utf-8")
            runtime_script = (
                "<script>window.__VOD_PRIVATE__="
                + json.dumps(RUNTIME, separators=(",", ":"))
                + ";</script>"
            )
            body = source.replace("<head>", f"<head>{runtime_script}", 1)
            data = body.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        super().do_GET()

    def log_message(self, fmt: str, *args: object) -> None:
        print(f"{self.address_string()} - {fmt % args}", flush=True)


if __name__ == "__main__":
    if not (DIST_DIR / "index.html").is_file():
        raise SystemExit(
            "B admin build not found. Run `pnpm run build:private` in apps/b-admin."
        )
    os.chdir(DIST_DIR)
    server = ThreadingHTTPServer(("127.0.0.1", PORT), AdminHandler)
    print(f"B admin listening on http://127.0.0.1:{PORT}/", flush=True)
    server.serve_forever()
