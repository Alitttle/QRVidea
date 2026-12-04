#!/usr/bin/env python3
"""Pack the admin-only 2026-12-04 hot update (mobile auth modal and generator tabs).

    python deploy/hotfix-20261201e/pack.py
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

    for name in ("admin.tar.gz",):
        print("%-13s %.1f MiB" % (name, (HERE / name).stat().st_size / 1048576))
    return 0


if __name__ == "__main__":
    sys.exit(main())
