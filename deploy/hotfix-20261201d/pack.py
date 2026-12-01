#!/usr/bin/env python3
"""Build the 2026-12-01d hot-update payloads.

    python deploy/hotfix-20261201/pack.py

site.tar.gz  - the six a-site files touched by the mobile layout and localized auth flows
admin.tar.gz - rebuilt console dist, index.html rewritten to the /app/ prefix
"""

from __future__ import annotations

import io
import re
import sys
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent

SITE_ROOT = ROOT / "apps/a-site/app"
SITE_FILES = (
    "i18n.js",
    "welcome.html",
    "welcome.js",
    "backend.js",
    "solutions.html",
    "faq/index.html",
)
ADMIN_DIST = ROOT / "apps/b-admin/dist"


def add_file(archive: tarfile.TarFile, path: Path, arcname: str, data: bytes | None = None) -> None:
    if data is None:
        data = path.read_bytes()
    info = tarfile.TarInfo(arcname)
    info.size = len(data)
    info.mode = 0o644
    info.mtime = int(path.stat().st_mtime)
    archive.addfile(info, io.BytesIO(data))


def rewrite_admin_index(markup: str) -> str:
    return re.sub(r'(?P<attr>src|href)="/(?!/|app/)', r'\g<attr>="/app/', markup)


def main() -> int:
    missing = [name for name in SITE_FILES if not (SITE_ROOT / name).is_file()]
    if missing:
        raise SystemExit("missing site files: %s" % ", ".join(missing))
    if not (ADMIN_DIST / "index.html").is_file():
        raise SystemExit("missing %s" % (ADMIN_DIST / "index.html"))

    with tarfile.open(HERE / "site.tar.gz", "w:gz") as archive:
        for name in SITE_FILES:
            add_file(archive, SITE_ROOT / name, name)
    print("site.tar.gz   %d files" % len(SITE_FILES))

    index_path = ADMIN_DIST / "index.html"
    index = rewrite_admin_index(index_path.read_text(encoding="utf-8"))
    count = 0
    with tarfile.open(HERE / "admin.tar.gz", "w:gz") as archive:
        for path in sorted(ADMIN_DIST.rglob("*")):
            if not path.is_file():
                continue
            relative = path.relative_to(ADMIN_DIST).as_posix()
            if relative == "index.html":
                add_file(archive, index_path, "index.html", index.encode("utf-8"))
            else:
                add_file(archive, path, relative)
            count += 1
    print("admin.tar.gz  %d files" % count)

    for name in ("site.tar.gz", "admin.tar.gz"):
        print("%-13s %.1f MiB" % (name, (HERE / name).stat().st_size / 1048576))
    return 0


if __name__ == "__main__":
    sys.exit(main())
