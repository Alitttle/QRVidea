#!/usr/bin/env python3
"""Pack the api-only 2026-12-01b hot update.

    python deploy/hotfix-20261201b/pack.py
"""

from __future__ import annotations

import io
import sys
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
API_DIST = ROOT / "services/api/dist"


def main() -> int:
    if not (API_DIST / "main.js").is_file():
        raise SystemExit("missing %s" % (API_DIST / "main.js"))
    count = 0
    with tarfile.open(HERE / "api.tar.gz", "w:gz") as archive:
        for path in sorted(API_DIST.rglob("*")):
            if not path.is_file():
                continue
            relative = path.relative_to(API_DIST).as_posix()
            data = path.read_bytes()
            info = tarfile.TarInfo(relative)
            info.size = len(data)
            info.mode = 0o644
            info.mtime = int(path.stat().st_mtime)
            archive.addfile(info, io.BytesIO(data))
            count += 1
    print("api.tar.gz   %d files  %.1f MiB" % (count, (HERE / "api.tar.gz").stat().st_size / 1048576))
    return 0


if __name__ == "__main__":
    sys.exit(main())
