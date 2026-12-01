#!/usr/bin/env python3
"""Pack the 2026-12-01c hot update: encoding status refresh + prompt SCF apply.

    python deploy/hotfix-20261201c/pack.py

admin.tar.gz - rebuilt console (list refresh, silent background polling)
api.tar.gz   - Nest dist (SCF callback triggers the result scheduler immediately)
"""

from __future__ import annotations

import io
import re
import sys
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
ADMIN_DIST = ROOT / "apps/b-admin/dist"
API_DIST = ROOT / "services/api/dist"


def add_file(archive: tarfile.TarFile, path: Path, arcname: str, data: bytes | None = None) -> None:
    if data is None:
        data = path.read_bytes()
    info = tarfile.TarInfo(arcname)
    info.size = len(data)
    info.mode = 0o644
    info.mtime = int(path.stat().st_mtime)
    archive.addfile(info, io.BytesIO(data))


def main() -> int:
    if not (ADMIN_DIST / "index.html").is_file():
        raise SystemExit("missing %s" % (ADMIN_DIST / "index.html"))
    if not (API_DIST / "main.js").is_file():
        raise SystemExit("missing %s" % (API_DIST / "main.js"))

    index_path = ADMIN_DIST / "index.html"
    index = re.sub(
        r'(?P<attr>src|href)="/(?!/|app/)', r'\g<attr>="/app/', index_path.read_text(encoding="utf-8")
    )
    admin_count = 0
    with tarfile.open(HERE / "admin.tar.gz", "w:gz") as archive:
        for path in sorted(ADMIN_DIST.rglob("*")):
            if not path.is_file():
                continue
            relative = path.relative_to(ADMIN_DIST).as_posix()
            if relative == "index.html":
                add_file(archive, index_path, "index.html", index.encode("utf-8"))
            else:
                add_file(archive, path, relative)
            admin_count += 1
    print("admin.tar.gz  %d files" % admin_count)

    api_count = 0
    with tarfile.open(HERE / "api.tar.gz", "w:gz") as archive:
        for path in sorted(API_DIST.rglob("*")):
            if not path.is_file():
                continue
            add_file(archive, path, path.relative_to(API_DIST).as_posix())
            api_count += 1
    print("api.tar.gz    %d files" % api_count)

    for name in ("admin.tar.gz", "api.tar.gz"):
        print("%-13s %.1f MiB" % (name, (HERE / name).stat().st_size / 1048576))
    return 0


if __name__ == "__main__":
    sys.exit(main())
