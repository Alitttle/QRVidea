#!/usr/bin/env python3
"""Build the 2026-11-30 hot-update payloads from the local working tree.

    python deploy/hotfix-20261130/pack.py

Produces site.tar.gz / admin.tar.gz / api.tar.gz next to this file.
The admin index.html is rewritten to the /app/ prefix because the image serves
the console from that sub-path and the source file uses root-relative URLs.
"""

from __future__ import annotations

import io
import re
import sys
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent

SITE_FILE = ROOT / "apps/a-site/app/i18n.js"
ADMIN_DIST = ROOT / "apps/b-admin/dist"
API_DIST = ROOT / "services/api/dist"

SKIP_PARTS = {"node_modules", ".vite", ".cache"}


def add_file(archive: tarfile.TarFile, path: Path, arcname: str, data: bytes | None = None) -> None:
    if data is None:
        data = path.read_bytes()
    info = tarfile.TarInfo(arcname)
    info.size = len(data)
    info.mode = 0o644
    info.mtime = int(path.stat().st_mtime) if path.exists() else 0
    archive.addfile(info, io.BytesIO(data))


def add_tree(archive: tarfile.TarFile, base: Path, prefix: str = "") -> int:
    count = 0
    for path in sorted(base.rglob("*")):
        if not path.is_file():
            continue
        if SKIP_PARTS & set(path.parts):
            continue
        relative = path.relative_to(base).as_posix()
        add_file(archive, path, prefix + relative)
        count += 1
    return count


def rewrite_admin_index(markup: str) -> str:
    # 只把根路径绝对引用改到 /app/，已经是 /app/ 或 //cdn 的保持原样。
    return re.sub(r'(?P<attr>src|href)="/(?!/|app/)', r'\g<attr>="/app/', markup)


def main() -> int:
    for path in (SITE_FILE, ADMIN_DIST / "index.html", API_DIST / "main.js"):
        if not path.exists():
            raise SystemExit("missing build input: %s" % path)

    with tarfile.open(HERE / "site.tar.gz", "w:gz") as archive:
        add_file(archive, SITE_FILE, "i18n.js")
    print("site.tar.gz   1 file")

    index_path = ADMIN_DIST / "index.html"
    index = rewrite_admin_index(index_path.read_text(encoding="utf-8"))
    with tarfile.open(HERE / "admin.tar.gz", "w:gz") as archive:
        count = 0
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

    with tarfile.open(HERE / "api.tar.gz", "w:gz") as archive:
        count = add_tree(archive, API_DIST)
    print("api.tar.gz    %d files" % count)

    for name in ("site.tar.gz", "admin.tar.gz", "api.tar.gz"):
        size = (HERE / name).stat().st_size / 1048576
        print("%-14s %.1f MiB" % (name, size))
    return 0


if __name__ == "__main__":
    sys.exit(main())
